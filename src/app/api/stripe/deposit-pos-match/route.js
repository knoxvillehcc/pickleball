/**
 * ═══════════════════════════════════════════════════════════════════
 * Stripe Deposit Against POS Daily Close Report API
 * ═══════════════════════════════════════════════════════════════════
 *
 * GET /api/stripe/deposit-pos-match?start=YYYY-MM-DD&end=YYYY-MM-DD
 *
 * Hierarchy:
 * 1. Stripe Payout (Bank Deposit)
 * 2. Daily Close Report (CC) Breakdown per Payout:
 *    - Maps every POS charge to its Odoo POS Session (Daily Close Report Date & Total CC)
 *    - Separates POS Daily Close (CC) vs Online / Invoice Stripe (CC)
 *    - Flags split sessions when Stripe's 7:00 PM EST (00:00 UTC) cutoff splits a POS Daily Close across 2 payouts
 * 3. Daily Close Reconciliation Sheet (Excel-style side-by-side ledger):
 *    - Date | POS Session | Cash | Check | POS Daily Close (CC) | Online / Invoice (CC) | Total Stripe CC Gross
 *    - Where This Day's CC Was Deposited (Payout Date & Net)
 *    - Stripe Bank Deposit Arriving on This Date & Which Daily Close(s) Combined Into It
 * 4. POS Product Sales & Individual Register Receipts + Online Transactions & Refunds
 *
 * Strictly follows HCC standard: MM-DD-YYYY dates, no cartoon emojis.
 * ═══════════════════════════════════════════════════════════════════
 */

import { NextResponse } from 'next/server';
import { getCredentials, odooAuth, odooCall } from '@/lib/odooClient';
import { getSessionAndPermissions } from '@/lib/auth';
import Stripe from 'stripe';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

function fmtDate(isoDateStr) {
  if (!isoDateStr) return '';
  const parts = isoDateStr.split('T')[0].split('-');
  if (parts.length === 3) {
    return `${parts[1]}-${parts[2]}-${parts[0]}`;
  }
  return isoDateStr;
}

function isoToMmDdYyyy(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${m}-${d}-${y}`;
}

function estIsoDateFromUnix(unixSec) {
  if (!unixSec) return '';
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(unixSec * 1000));
  const m = parts.find(p => p.type === 'month')?.value;
  const d = parts.find(p => p.type === 'day')?.value;
  const y = parts.find(p => p.type === 'year')?.value;
  return `${y}-${m}-${d}`;
}

function estIsoDateFromOdooUtc(odooDtStr) {
  if (!odooDtStr) return '';
  const utcIso = odooDtStr.includes('T') ? odooDtStr : odooDtStr.replace(' ', 'T') + 'Z';
  const unixSec = Math.floor(new Date(utcIso).getTime() / 1000);
  return estIsoDateFromUnix(unixSec);
}

function fmtEstDateFromUnix(unixSec) {
  const iso = estIsoDateFromUnix(unixSec);
  return isoToMmDdYyyy(iso);
}

function fmtUtcDateFromUnix(unixSec) {
  if (!unixSec) return '';
  const d = new Date(unixSec * 1000);
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const y = d.getUTCFullYear();
  return `${m}-${day}-${y}`;
}

function utcIsoDateFromUnix(unixSec) {
  if (!unixSec) return '';
  const d = new Date(unixSec * 1000);
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const y = d.getUTCFullYear();
  return `${y}-${m}-${day}`;
}

function shortSessionLabel(name) {
  if (!name) return 'POS';
  const match = name.match(/(POS\/\d+)/i);
  if (match) return match[1].toUpperCase();
  return name.replace('Hindu Community Center ', '');
}

export async function GET(request) {
  const auth = await getSessionAndPermissions('stripe');
  if (!auth.success) {
    return NextResponse.json({ error: auth.error }, { status: auth.status || 403 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const start = searchParams.get('start');
    const end = searchParams.get('end');

    if (!start || !end) {
      return NextResponse.json({ success: false, error: 'Start and end date required' }, { status: 400 });
    }

    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

    // Query payouts starting slightly before `start` and up to `end + 7 days`
    // so we capture both:
    //  (a) payouts arriving between `start` and `end`, and
    //  (b) payouts arriving a few days after `end` that hold POS daily closes from `start..end`
    const queryStartTs = Math.floor(new Date(`${start}T00:00:00Z`).getTime() / 1000) - 5 * 86400;
    const queryEndTs = Math.floor(new Date(`${end}T23:59:59Z`).getTime() / 1000) + 7 * 86400;

    const payoutsList = await stripe.payouts.list({
      created: { gte: queryStartTs, lte: queryEndTs },
      limit: 100,
    });

    const allPayouts = payoutsList.data;

    // Connect to Odoo and pre-fetch all POS sessions, POS payments, orders, and lines in the window
    let creds = null, uid = null;
    try {
      creds = await getCredentials();
      uid = await odooAuth(creds);
    } catch (err) {
      console.warn('[deposit-pos-match] Odoo authentication skipped:', err.message);
    }

    const odooWindowStart = new Date(new Date(`${start}T00:00:00Z`).getTime() - 10 * 86400000).toISOString().split('T')[0];
    const odooWindowEnd = new Date(new Date(`${end}T23:59:59Z`).getTime() + 7 * 86400000).toISOString().split('T')[0];

    const sessionMap = {};       // sessionId -> session details + computed closeDate & totals
    const piToPaymentMap = {};   // transaction_id (pi_xxx or ch_xxx) -> pos.payment
    const orderMap = {};         // orderId -> pos.order
    const orderLinesMap = {};    // orderId -> [pos.order.line]

    if (creds && uid) {
      try {
        const allPayments = await odooCall(creds, uid, 'pos.payment', 'search_read', [
          [['payment_date', '>=', `${odooWindowStart} 00:00:00`], ['payment_date', '<=', `${odooWindowEnd} 23:59:59`]]
        ], {
          fields: ['id', 'pos_order_id', 'payment_method_id', 'amount', 'transaction_id', 'payment_date', 'session_id', 'card_type', 'cardholder_name'],
          order: 'payment_date asc',
        });

        const sessionIds = [...new Set(allPayments.map(p => p.session_id?.[0]).filter(Boolean))];
        // Also fetch any sessions started in the date range that had 0 payments or cash-only
        const extraSessions = await odooCall(creds, uid, 'pos.session', 'search_read', [
          [['start_at', '>=', `${odooWindowStart} 00:00:00`], ['start_at', '<=', `${odooWindowEnd} 23:59:59`]]
        ], { fields: ['id', 'name', 'config_id', 'start_at', 'stop_at', 'state', 'order_count'] });

        const allSessionIds = [...new Set([...sessionIds, ...extraSessions.map(s => s.id)])];
        const sessionsData = allSessionIds.length > 0
          ? await odooCall(creds, uid, 'pos.session', 'read', [allSessionIds], {
              fields: ['id', 'name', 'config_id', 'start_at', 'stop_at', 'state', 'order_count']
            })
          : [];

        for (const s of sessionsData) {
          sessionMap[s.id] = {
            ...s,
            shortName: shortSessionLabel(s.name),
            ccTotal: 0,
            cashTotal: 0,
            checkTotal: 0,
            ccCount: 0,
            lastPaymentIsoDate: '',
            lastCcPaymentIsoDate: '',
            closeIsoDate: '',
            closeDate: '',
          };
        }

        for (const p of allPayments) {
          const sid = p.session_id?.[0];
          const methodName = (p.payment_method_id?.[1] || '').toLowerCase();
          const payIsoDate = estIsoDateFromOdooUtc(p.payment_date);

          if (sid && sessionMap[sid]) {
            if (!sessionMap[sid].lastPaymentIsoDate || payIsoDate > sessionMap[sid].lastPaymentIsoDate) {
              sessionMap[sid].lastPaymentIsoDate = payIsoDate;
            }
            if (methodName.includes('credit') || methodName.includes('card') || methodName.includes('stripe')) {
              sessionMap[sid].ccTotal += p.amount || 0;
              sessionMap[sid].ccCount += 1;
              if (!sessionMap[sid].lastCcPaymentIsoDate || payIsoDate > sessionMap[sid].lastCcPaymentIsoDate) {
                sessionMap[sid].lastCcPaymentIsoDate = payIsoDate;
              }
            } else if (methodName.includes('cash')) {
              sessionMap[sid].cashTotal += p.amount || 0;
            } else if (methodName.includes('check') || methodName.includes('cheque')) {
              sessionMap[sid].checkTotal += p.amount || 0;
            }
          }

          if (p.transaction_id) {
            piToPaymentMap[p.transaction_id] = p;
          }
        }

        // Compute the Daily Close Report date for each session:
        // Uses lastCcPaymentIsoDate (or lastPaymentIsoDate) in EST so a session left open overnight and closed the next morning stays on its actual sales day
        for (const s of Object.values(sessionMap)) {
          const fallbackIso = s.stop_at ? estIsoDateFromOdooUtc(s.stop_at) : estIsoDateFromOdooUtc(s.start_at);
          s.closeIsoDate = s.lastCcPaymentIsoDate || s.lastPaymentIsoDate || fallbackIso;
          s.closeDate = isoToMmDdYyyy(s.closeIsoDate);
          s.ccTotal = Math.round(s.ccTotal * 100) / 100;
          s.cashTotal = Math.round(s.cashTotal * 100) / 100;
          s.checkTotal = Math.round(s.checkTotal * 100) / 100;
        }

        // Pre-fetch all POS orders and lines for card payments
        const ccOrderIds = [...new Set(
          allPayments
            .filter(p => {
              const m = (p.payment_method_id?.[1] || '').toLowerCase();
              return m.includes('credit') || m.includes('card') || m.includes('stripe') || p.transaction_id;
            })
            .map(p => p.pos_order_id?.[0])
            .filter(Boolean)
        )];

        for (let i = 0; i < ccOrderIds.length; i += 200) {
          const batchIds = ccOrderIds.slice(i, i + 200);
          const orders = await odooCall(creds, uid, 'pos.order', 'read', [batchIds], {
            fields: ['id', 'name', 'pos_reference', 'partner_id', 'date_order', 'session_id', 'lines']
          });
          orders.forEach(o => { orderMap[o.id] = o; });

          const lineIds = orders.flatMap(o => o.lines || []);
          if (lineIds.length > 0) {
            const lines = await odooCall(creds, uid, 'pos.order.line', 'read', [lineIds], {
              fields: ['id', 'order_id', 'product_id', 'qty', 'price_unit', 'price_subtotal_incl']
            });
            lines.forEach(l => {
              const oid = l.order_id[0];
              orderLinesMap[oid] = orderLinesMap[oid] || [];
              orderLinesMap[oid].push(l);
            });
          }
        }
      } catch (err) {
        console.warn('[deposit-pos-match] Pre-fetch POS sessions/payments warning:', err.message);
      }
    }

    // Track where each POS session's CC charges and each day's Online CC charges get deposited
    // sessionToPayoutsMap[sessionId] = [{ payoutId, arrivalDate, arrivalIsoDate, gross, fees, net, txCount }]
    const sessionToPayoutsMap = {};
    // onlineDayToPayoutsMap[isoDate] = { totalGross, totalFees, totalNet, count, details: [], payouts: {} }
    const onlineDayToPayoutsMap = {};

    const processedPayoutsAll = [];

    for (const po of allPayouts) {
      const arrivalIsoDate = utcIsoDateFromUnix(po.arrival_date);
      const createdIsoDate = estIsoDateFromUnix(po.created);
      const arrivalDate = fmtUtcDateFromUnix(po.arrival_date);
      const payoutDate = fmtEstDateFromUnix(po.created);
      const netAmount = po.amount / 100;

      const bTxns = await stripe.balanceTransactions.list({
        payout: po.id,
        limit: 100,
      });

      const chargeTxns = bTxns.data.filter(t => t.type === 'charge' || t.type === 'payment');
      const refundTxns = bTxns.data.filter(t => t.type === 'refund');

      const grossAmount = chargeTxns.reduce((s, t) => s + (t.amount / 100), 0);
      const refundAmount = refundTxns.reduce((s, t) => s + (t.amount / 100), 0);
      const feeAmount = bTxns.data.reduce((s, t) => s + (t.fee / 100), 0);

      const chargeIds = chargeTxns.map(t => t.source);
      const chargeDetails = [];
      const piIds = [];

      for (let i = 0; i < chargeIds.length; i += 25) {
        const batch = chargeIds.slice(i, i + 25);
        const fetched = await Promise.all(
          batch.map(cid => stripe.charges.retrieve(cid).catch(() => null))
        );
        for (const ch of fetched) {
          if (!ch) continue;
          chargeDetails.push(ch);
          if (ch.payment_intent) {
            piIds.push(typeof ch.payment_intent === 'object' ? ch.payment_intent.id : ch.payment_intent);
          }
        }
      }

      const refundDetails = [];
      for (const rt of refundTxns) {
        try {
          const ref = await stripe.refunds.retrieve(rt.source, {
            expand: ['charge', 'charge.payment_intent'],
          });
          if (ref) {
            refundDetails.push({ ref, balanceTxn: rt });
            const ch = ref.charge;
            const pi = ch?.payment_intent?.id || ch?.payment_intent;
            if (pi && !piIds.includes(pi)) piIds.push(pi);
          }
        } catch (err) {
          console.warn('[deposit-pos-match] Failed to retrieve refund:', rt.source, err.message);
        }
      }

      // Fallback lookup if any transaction_id wasn't in our date pre-fetch
      const missingPis = piIds.filter(pi => !piToPaymentMap[pi]);
      if (creds && uid && missingPis.length > 0) {
        try {
          const extraPay = await odooCall(creds, uid, 'pos.payment', 'search_read', [
            [['transaction_id', 'in', missingPis]]
          ], { fields: ['id', 'pos_order_id', 'payment_method_id', 'amount', 'transaction_id', 'payment_date', 'session_id', 'card_type', 'cardholder_name'] });
          for (const ep of extraPay) {
            if (ep.transaction_id) piToPaymentMap[ep.transaction_id] = ep;
          }
          const extraOrderIds = [...new Set(extraPay.map(p => p.pos_order_id?.[0]).filter(id => id && !orderMap[id]))];
          if (extraOrderIds.length > 0) {
            const orders = await odooCall(creds, uid, 'pos.order', 'read', [extraOrderIds], {
              fields: ['id', 'name', 'pos_reference', 'partner_id', 'date_order', 'session_id', 'lines']
            });
            orders.forEach(o => { orderMap[o.id] = o; });
            const lineIds = orders.flatMap(o => o.lines || []);
            if (lineIds.length > 0) {
              const lines = await odooCall(creds, uid, 'pos.order.line', 'read', [lineIds], {
                fields: ['id', 'order_id', 'product_id', 'qty', 'price_unit', 'price_subtotal_incl']
              });
              lines.forEach(l => {
                const oid = l.order_id[0];
                orderLinesMap[oid] = orderLinesMap[oid] || [];
                orderLinesMap[oid].push(l);
              });
            }
          }
        } catch (err) {
          // ignore
        }
      }

      // Check Odoo Bank Statement lines for this payout / charges (only for payouts in user range)
      const isInUserRange = (arrivalIsoDate >= start && arrivalIsoDate <= end) || (createdIsoDate >= start && createdIsoDate <= end);
      const bankLinesMap = {};
      if (creds && uid && isInUserRange && chargeIds.length > 0) {
        try {
          const chargeRefQueries = chargeIds.map(c => `Stripe ${c}`);
          const bsl = await odooCall(creds, uid, 'account.bank.statement.line', 'search_read', [
            ['|', ['payment_ref', 'in', chargeRefQueries], ['payment_ref', 'ilike', po.id]]
          ], { fields: ['id', 'payment_ref', 'amount', 'is_reconciled', 'move_id'] });
          bsl.forEach(b => { bankLinesMap[b.payment_ref] = b; });
        } catch (err) {
          // ignore
        }
      }

      const posProductTotals = {};
      const posTransactions = [];
      const onlineSummaryMap = {};
      const onlineTransactions = [];
      const dailyCloseGroupMap = {}; // key -> { sourceType, sessionId, sessionName, shortSessionName, closeIsoDate, closeDate, sessionTotalCC, gross, fees, net, txCount }

      let odooReconciledCharges = 0;
      let poPosItemsCount = 0;
      let poPosOrdersCount = 0;

      // A. Process standard successful charges
      for (const ch of chargeDetails) {
        const bTxn = chargeTxns.find(t => t.source === ch.id);
        const chGross = ch.amount / 100;
        const chFee = bTxn ? bTxn.fee / 100 : 0;
        const chNet = chGross - chFee;
        const chEstIsoDate = estIsoDateFromUnix(ch.created);
        const chEstDate = isoToMmDdYyyy(chEstIsoDate);
        const chEstTime = new Date(ch.created * 1000).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', timeZone: 'America/New_York' });

        const bslMatch = bankLinesMap[`Stripe ${ch.id}`];
        if (bslMatch && bslMatch.is_reconciled) odooReconciledCharges++;

        const chPi = typeof ch.payment_intent === 'object' ? ch.payment_intent?.id : ch.payment_intent;
        const posPay = piToPaymentMap[chPi] || piToPaymentMap[ch.id];

        if (posPay && orderMap[posPay.pos_order_id[0]]) {
          const ord = orderMap[posPay.pos_order_id[0]];
          const oLines = orderLinesMap[ord.id] || [];
          const sid = ord.session_id ? ord.session_id[0] : (posPay.session_id ? posPay.session_id[0] : 0);
          const sess = sessionMap[sid];
          const closeIsoDate = sess?.closeIsoDate || chEstIsoDate;
          const closeDate = sess?.closeDate || chEstDate;
          const sName = sess?.name || (ord.session_id ? ord.session_id[1] : 'POS Register');
          const sShort = sess?.shortName || shortSessionLabel(sName);
          const sTotalCC = sess?.ccTotal || chGross;

          // Group into dailyCloseGroupMap by POS session
          const gKey = `pos_${sid || closeIsoDate}`;
          if (!dailyCloseGroupMap[gKey]) {
            dailyCloseGroupMap[gKey] = {
              key: gKey,
              sourceType: 'pos',
              sessionId: sid,
              sessionName: sName,
              shortSessionName: sShort,
              closeIsoDate,
              closeDate,
              sessionTotalCC: sTotalCC,
              gross: 0,
              fees: 0,
              net: 0,
              txCount: 0,
            };
          }
          dailyCloseGroupMap[gKey].gross += chGross;
          dailyCloseGroupMap[gKey].fees += chFee;
          dailyCloseGroupMap[gKey].net += chNet;
          dailyCloseGroupMap[gKey].txCount += 1;

          const itemDetails = [];
          for (const l of oLines) {
            const pId = l.product_id ? l.product_id[0] : 0;
            const pName = l.product_id ? l.product_id[1] : 'Unidentified Product';
            const qty = l.qty || 1;
            const lineAmt = l.price_subtotal_incl || 0;

            posProductTotals[pId] = posProductTotals[pId] || { productId: pId, productName: pName, qty: 0, amount: 0 };
            posProductTotals[pId].qty += qty;
            posProductTotals[pId].amount += lineAmt;
            poPosItemsCount += qty;

            itemDetails.push({
              productName: pName,
              qty,
              amount: lineAmt,
            });
          }

          poPosOrdersCount++;
          posTransactions.push({
            id: ch.id,
            isRefund: false,
            type: 'charge',
            orderId: ord.id,
            orderName: ord.name,
            sessionName: sName,
            shortSessionName: sShort,
            closeDate,
            customer: ord.partner_id ? ord.partner_id[1] : (ch.billing_details?.name || 'Walk-in Guest'),
            cardBrand: (ch.payment_method_details?.card?.brand || posPay.card_type || 'card').toUpperCase(),
            last4: ch.payment_method_details?.card?.last4 || '••••',
            amount: chGross,
            fee: chFee,
            net: chNet,
            date: chEstDate,
            time: chEstTime,
            items: itemDetails,
            isReconciled: !!(bslMatch?.is_reconciled),
          });
        } else {
          let desc = ch.description || 'Online Web Transaction';
          if (desc.startsWith('Order #')) desc = 'Online Festival / Event Order';
          else if (/^S\d{4,}/i.test(desc)) desc = `Membership / Donor Order (${desc})`;
          else if (/^INV\//i.test(desc)) desc = `Odoo Invoice (${desc})`;

          onlineSummaryMap[desc] = onlineSummaryMap[desc] || { name: desc, count: 0, amount: 0 };
          onlineSummaryMap[desc].count += 1;
          onlineSummaryMap[desc].amount += chGross;

          // Group into dailyCloseGroupMap by Online EST Date
          const gKey = `online_${chEstIsoDate}`;
          if (!dailyCloseGroupMap[gKey]) {
            dailyCloseGroupMap[gKey] = {
              key: gKey,
              sourceType: 'online',
              sessionId: null,
              sessionName: `Online / Invoice (${ch.description || 'Web'})`,
              shortSessionName: ch.description && /^INV\//i.test(ch.description) ? ch.description : 'Online / Web',
              closeIsoDate: chEstIsoDate,
              closeDate: chEstDate,
              sessionTotalCC: 0,
              gross: 0,
              fees: 0,
              net: 0,
              txCount: 0,
            };
          }
          dailyCloseGroupMap[gKey].gross += chGross;
          dailyCloseGroupMap[gKey].fees += chFee;
          dailyCloseGroupMap[gKey].net += chNet;
          dailyCloseGroupMap[gKey].txCount += 1;
          dailyCloseGroupMap[gKey].sessionTotalCC += chGross;

          // Track online day -> payout mapping for Daily Close Reconciliation Sheet
          if (!onlineDayToPayoutsMap[chEstIsoDate]) {
            onlineDayToPayoutsMap[chEstIsoDate] = {
              totalGross: 0,
              totalFees: 0,
              totalNet: 0,
              count: 0,
              details: [],
              payouts: {},
            };
          }
          onlineDayToPayoutsMap[chEstIsoDate].totalGross += chGross;
          onlineDayToPayoutsMap[chEstIsoDate].totalFees += chFee;
          onlineDayToPayoutsMap[chEstIsoDate].totalNet += chNet;
          onlineDayToPayoutsMap[chEstIsoDate].count += 1;
          onlineDayToPayoutsMap[chEstIsoDate].details.push({
            label: ch.description || 'Online Web',
            amount: chGross,
            customer: ch.billing_details?.name || 'Online Donor',
          });
          if (!onlineDayToPayoutsMap[chEstIsoDate].payouts[po.id]) {
            onlineDayToPayoutsMap[chEstIsoDate].payouts[po.id] = {
              payoutId: po.id,
              arrivalDate,
              arrivalIsoDate,
              payoutTotalNet: netAmount,
              payoutTotalGross: grossAmount,
              gross: 0,
              fees: 0,
              net: 0,
              txCount: 0,
            };
          }
          onlineDayToPayoutsMap[chEstIsoDate].payouts[po.id].gross += chGross;
          onlineDayToPayoutsMap[chEstIsoDate].payouts[po.id].fees += chFee;
          onlineDayToPayoutsMap[chEstIsoDate].payouts[po.id].net += chNet;
          onlineDayToPayoutsMap[chEstIsoDate].payouts[po.id].txCount += 1;

          onlineTransactions.push({
            id: ch.id,
            isRefund: false,
            type: 'charge',
            customer: ch.billing_details?.name || 'Online Donor',
            email: ch.billing_details?.email || ch.receipt_email || '',
            description: desc,
            productName: desc,
            cardBrand: (ch.payment_method_details?.card?.brand || 'card').toUpperCase(),
            last4: ch.payment_method_details?.card?.last4 || '••••',
            amount: chGross,
            fee: chFee,
            net: chNet,
            date: chEstDate,
            time: chEstTime,
            isReconciled: !!(bslMatch?.is_reconciled),
          });
        }
      }

      // B. Process Refunds
      for (const { ref, balanceTxn } of refundDetails) {
        const refAmount = -(ref.amount / 100);
        const refFee = balanceTxn ? balanceTxn.fee / 100 : 0;
        const refNet = refAmount - refFee;
        const refDate = fmtEstDateFromUnix(ref.created);
        const refTime = new Date(ref.created * 1000).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', timeZone: 'America/New_York' });
        const refReason = ref.reason ? (ref.reason.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())) : 'Requested by Customer';

        const ch = ref.charge;
        const chPi = ch?.payment_intent?.id || ch?.payment_intent;
        const origDate = ch?.created ? fmtEstDateFromUnix(ch.created) : '';

        const posPay = piToPaymentMap[chPi] || piToPaymentMap[ch?.id];

        if (posPay && orderMap[posPay.pos_order_id[0]]) {
          const ord = orderMap[posPay.pos_order_id[0]];
          const oLines = orderLinesMap[ord.id] || [];

          const itemDetails = [];
          for (const l of oLines) {
            const pId = l.product_id ? l.product_id[0] : 0;
            const pName = l.product_id ? l.product_id[1] : 'Refunded Product';
            const qty = -(Math.abs(l.qty || 1));
            const lineAmt = -(Math.abs(l.price_subtotal_incl || 0));

            posProductTotals[`ref_${pId}`] = posProductTotals[`ref_${pId}`] || { productId: pId, productName: `[REFUND] ${pName}`, qty: 0, amount: 0, isRefund: true };
            posProductTotals[`ref_${pId}`].qty += qty;
            posProductTotals[`ref_${pId}`].amount += lineAmt;

            itemDetails.push({
              productName: `[REFUND] ${pName}`,
              qty,
              amount: lineAmt,
            });
          }

          posTransactions.push({
            id: ref.id,
            isRefund: true,
            type: 'refund',
            refundReason: refReason,
            originalDate: origDate,
            orderId: ord.id,
            orderName: `REFUND: ${ord.name}`,
            sessionName: ord.session_id ? ord.session_id[1] : 'POS Register',
            customer: ord.partner_id ? ord.partner_id[1] : (ch?.billing_details?.name || 'Customer'),
            cardBrand: (ch?.payment_method_details?.card?.brand || posPay.card_type || 'card').toUpperCase(),
            last4: ch?.payment_method_details?.card?.last4 || '••••',
            amount: refAmount,
            fee: refFee,
            net: refNet,
            date: refDate,
            time: refTime,
            items: itemDetails,
            isReconciled: false,
          });
        } else {
          let resolvedProduct = ch?.description || 'Refunded Online Transaction';
          if (chPi) {
            try {
              const sess = await stripe.checkout.sessions.list({ payment_intent: chPi, expand: ['data.line_items'] });
              if (sess.data[0]?.line_items?.data?.length) {
                resolvedProduct = sess.data[0].line_items.data.map(i => i.description || i.price?.product).join(', ');
              }
            } catch (sessErr) {
              // ignore
            }
          }
          if (creds && uid && resolvedProduct.match(/^S\d{4,}/i)) {
            const soName = resolvedProduct.match(/^S\d{4,}/i)[0];
            try {
              const soList = await odooCall(creds, uid, 'sale.order', 'search_read', [[['name', '=', soName]]], { fields: ['order_line'] });
              if (soList.length > 0 && soList[0].order_line?.length) {
                const soLines = await odooCall(creds, uid, 'sale.order.line', 'read', [soList[0].order_line], ['name', 'product_id']);
                if (soLines.length > 0) {
                  resolvedProduct = soLines.map(sl => sl.product_id ? sl.product_id[1] : sl.name).join(', ');
                }
              }
            } catch (soErr) {
              // ignore
            }
          }

          const desc = `[REFUND] ${resolvedProduct}`;
          onlineSummaryMap[desc] = onlineSummaryMap[desc] || { name: desc, count: 0, amount: 0, isRefund: true };
          onlineSummaryMap[desc].count += 1;
          onlineSummaryMap[desc].amount += refAmount;

          onlineTransactions.push({
            id: ref.id,
            isRefund: true,
            type: 'refund',
            refundReason: refReason,
            originalDate: origDate,
            customer: ch?.billing_details?.name || ch?.receipt_email || 'Customer',
            email: ch?.billing_details?.email || ch?.receipt_email || '',
            description: desc,
            productName: resolvedProduct,
            cardBrand: (ch?.payment_method_details?.card?.brand || 'card').toUpperCase(),
            last4: ch?.payment_method_details?.card?.last4 || '••••',
            amount: refAmount,
            fee: refFee,
            net: refNet,
            date: refDate,
            time: refTime,
            isReconciled: false,
          });
        }
      }

      // Record session -> payout links for split session detection
      const dailyCloseBreakdown = Object.values(dailyCloseGroupMap)
        .map(g => ({
          ...g,
          gross: Math.round(g.gross * 100) / 100,
          fees: Math.round(g.fees * 100) / 100,
          net: Math.round(g.net * 100) / 100,
          sessionTotalCC: Math.round(g.sessionTotalCC * 100) / 100,
        }))
        .sort((a, b) => a.closeIsoDate.localeCompare(b.closeIsoDate) || (a.sourceType === 'pos' ? -1 : 1));

      for (const g of dailyCloseBreakdown) {
        if (g.sourceType === 'pos' && g.sessionId) {
          sessionToPayoutsMap[g.sessionId] = sessionToPayoutsMap[g.sessionId] || [];
          sessionToPayoutsMap[g.sessionId].push({
            payoutId: po.id,
            arrivalDate,
            arrivalIsoDate,
            payoutDate,
            gross: g.gross,
            fees: g.fees,
            net: g.net,
            txCount: g.txCount,
            payoutTotalNet: netAmount,
            payoutTotalGross: grossAmount,
          });
        }
      }

      const posSummary = Object.values(posProductTotals).sort((a, b) => b.amount - a.amount);
      const onlineSummary = Object.values(onlineSummaryMap).sort((a, b) => b.amount - a.amount);

      processedPayoutsAll.push({
        id: po.id,
        payoutDate,
        arrivalDate,
        arrivalIsoDate,
        createdIsoDate,
        isInUserRange,
        status: po.status,
        destination: po.destination ? `Bank ••••${po.destination.slice(-4)}` : 'HCC Bank',
        gross: Math.round(grossAmount * 100) / 100,
        refunds: Math.round(refundAmount * 100) / 100,
        fees: Math.round(feeAmount * 100) / 100,
        net: Math.round(netAmount * 100) / 100,
        chargeCount: chargeTxns.length,
        refundCount: refundTxns.length,
        odooReconciledCount: odooReconciledCharges,
        isOdooCleared: odooReconciledCharges > 0 && odooReconciledCharges >= chargeTxns.length,
        dailyCloseBreakdown,
        posProductSummary: posSummary,
        posTransactions,
        onlineSummary,
        onlineTransactions,
        poPosItemsCount,
        poPosOrdersCount,
      });
    }

    // Annotate split sessions on each payout's dailyCloseBreakdown
    for (const po of processedPayoutsAll) {
      for (const g of po.dailyCloseBreakdown) {
        if (g.sourceType === 'pos' && g.sessionId) {
          const allPayoutsForSess = (sessionToPayoutsMap[g.sessionId] || []).sort((a, b) => a.arrivalIsoDate.localeCompare(b.arrivalIsoDate));
          const isSplit = allPayoutsForSess.length > 1 || Math.abs(g.sessionTotalCC - g.gross) > 0.01;
          g.isSplitSession = isSplit;
          if (isSplit) {
            const partIndex = allPayoutsForSess.findIndex(x => x.payoutId === po.id) + 1;
            const totalParts = allPayoutsForSess.length;
            const otherParts = allPayoutsForSess.filter(x => x.payoutId !== po.id);
            g.partIndex = partIndex;
            g.totalParts = totalParts;
            g.otherPayouts = otherParts;
          }
        }
      }
    }

    // Filter payouts to user's selected [start, end] range
    const matchedPayouts = processedPayoutsAll.filter(p => p.isInUserRange);

    let grandGross = 0;
    let grandRefunds = 0;
    let grandFees = 0;
    let grandNet = 0;
    let grandPosOrdersCount = 0;
    let grandPosItemsCount = 0;
    let grandRefundsCount = 0;

    for (const p of matchedPayouts) {
      grandGross += p.gross;
      grandRefunds += p.refunds;
      grandFees += p.fees;
      grandNet += p.net;
      grandPosOrdersCount += p.poPosOrdersCount;
      grandPosItemsCount += p.poPosItemsCount;
      grandRefundsCount += p.refundCount;
    }

    // Build the Daily Close Reconciliation Sheet (Excel-style side-by-side ledger for start..end)
    const allDatesSet = new Set();
    let curDt = new Date(`${start}T12:00:00Z`);
    const endDt = new Date(`${end}T12:00:00Z`);
    while (curDt <= endDt) {
      allDatesSet.add(curDt.toISOString().split('T')[0]);
      curDt = new Date(curDt.getTime() + 86400000);
    }

    const dailyCloseSheet = [];
    const sortedIsoDates = [...allDatesSet].sort();

    for (const isoDate of sortedIsoDates) {
      const mmDdYyyy = isoToMmDdYyyy(isoDate);

      // 1. All POS sessions whose Daily Close Report belongs to `isoDate`
      const daySessions = Object.values(sessionMap)
        .filter(s => s.closeIsoDate === isoDate && (s.ccTotal > 0 || s.cashTotal > 0 || s.checkTotal > 0 || s.order_count > 0))
        .sort((a, b) => a.id - b.id);

      const posCashTotal = Math.round(daySessions.reduce((sum, s) => sum + s.cashTotal, 0) * 100) / 100;
      const posCheckTotal = Math.round(daySessions.reduce((sum, s) => sum + s.checkTotal, 0) * 100) / 100;
      const posCcTotal = Math.round(daySessions.reduce((sum, s) => sum + s.ccTotal, 0) * 100) / 100;

      // 2. Online / Invoice Stripe charges on `isoDate`
      const onlineDay = onlineDayToPayoutsMap[isoDate];
      const onlineCcTotal = onlineDay ? Math.round(onlineDay.totalGross * 100) / 100 : 0;
      const onlineDetails = onlineDay ? onlineDay.details : [];

      // 3. Combined Stripe CC Gross for `isoDate` (POS Daily Close CC + Online/Invoice CC)
      const combinedCcGross = Math.round((posCcTotal + onlineCcTotal) * 100) / 100;

      // 4. Which Stripe Bank Deposit(s) received this day's CC charges
      const depositAllocMap = {};
      for (const s of daySessions) {
        const sPayouts = sessionToPayoutsMap[s.id] || [];
        for (const sp of sPayouts) {
          if (!depositAllocMap[sp.payoutId]) {
            depositAllocMap[sp.payoutId] = {
              payoutId: sp.payoutId,
              arrivalDate: sp.arrivalDate,
              arrivalIsoDate: sp.arrivalIsoDate,
              posGross: 0,
              onlineGross: 0,
              totalGross: 0,
              fees: 0,
              net: 0,
              payoutTotalNet: sp.payoutTotalNet,
              payoutTotalGross: sp.payoutTotalGross,
            };
          }
          depositAllocMap[sp.payoutId].posGross += sp.gross;
          depositAllocMap[sp.payoutId].totalGross += sp.gross;
          depositAllocMap[sp.payoutId].fees += sp.fees;
          depositAllocMap[sp.payoutId].net += sp.net;
        }
      }
      if (onlineDay) {
        for (const op of Object.values(onlineDay.payouts)) {
          if (!depositAllocMap[op.payoutId]) {
            depositAllocMap[op.payoutId] = {
              payoutId: op.payoutId,
              arrivalDate: op.arrivalDate,
              arrivalIsoDate: op.arrivalIsoDate,
              posGross: 0,
              onlineGross: 0,
              totalGross: 0,
              fees: 0,
              net: 0,
              payoutTotalNet: op.payoutTotalNet,
              payoutTotalGross: op.payoutTotalGross,
            };
          }
          depositAllocMap[op.payoutId].onlineGross += op.gross;
          depositAllocMap[op.payoutId].totalGross += op.gross;
          depositAllocMap[op.payoutId].fees += op.fees;
          depositAllocMap[op.payoutId].net += op.net;
        }
      }

      const whereDeposited = Object.values(depositAllocMap)
        .map(d => ({
          ...d,
          posGross: Math.round(d.posGross * 100) / 100,
          onlineGross: Math.round(d.onlineGross * 100) / 100,
          totalGross: Math.round(d.totalGross * 100) / 100,
          fees: Math.round(d.fees * 100) / 100,
          net: Math.round(d.net * 100) / 100,
        }))
        .sort((a, b) => a.arrivalIsoDate.localeCompare(b.arrivalIsoDate));

      // 5. Stripe Bank Deposit(s) arriving at the bank on `isoDate` (Right column of user's Excel sheet!)
      const depositsArrivingOnDate = processedPayoutsAll
        .filter(p => p.arrivalIsoDate === isoDate)
        .map(p => ({
          id: p.id,
          arrivalDate: p.arrivalDate,
          payoutDate: p.payoutDate,
          gross: p.gross,
          fees: p.fees,
          refunds: p.refunds,
          net: p.net,
          chargeCount: p.chargeCount,
          dailyCloseBreakdown: p.dailyCloseBreakdown,
        }));

      if (daySessions.length > 0 || onlineCcTotal > 0 || depositsArrivingOnDate.length > 0) {
        dailyCloseSheet.push({
          date: mmDdYyyy,
          isoDate,
          sessions: daySessions.map(s => ({
            id: s.id,
            name: s.name,
            shortName: s.shortName,
            ccTotal: s.ccTotal,
            cashTotal: s.cashTotal,
            checkTotal: s.checkTotal,
          })),
          posCashTotal,
          posCheckTotal,
          posCcTotal,
          onlineCcTotal,
          onlineDetails,
          combinedCcGross,
          whereDeposited,
          isSplitAcrossDeposits: whereDeposited.length > 1,
          depositsArrivingOnDate,
        });
      }
    }

    return NextResponse.json({
      success: true,
      startDate: fmtDate(start),
      endDate: fmtDate(end),
      kpis: {
        totalNet: Math.round(grandNet * 100) / 100,
        totalGross: Math.round(grandGross * 100) / 100,
        totalRefunds: Math.round(grandRefunds * 100) / 100,
        totalFees: Math.round(grandFees * 100) / 100,
        payoutsCount: matchedPayouts.length,
        totalPosOrders: grandPosOrdersCount,
        totalPosItems: grandPosItemsCount,
        totalRefundsCount: grandRefundsCount,
      },
      payouts: matchedPayouts,
      dailyCloseSheet,
    });
  } catch (error) {
    console.error('[deposit-pos-match] API Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
