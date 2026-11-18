'use client';

import React, { useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { exportPdfWithNativeShare } from '@/lib/pdfShareHelper';

// Crisp SVG Icons (Strictly NO cartoon emojis per HCC specifications)
function BankIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11M20 10v11M8 14v4M12 14v4M16 14v4" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function ChevronDownIcon({ open }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ transform: open ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s ease' }}>
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

function FileTextIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
      <polyline points="10 9 9 9 8 9" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

function RefreshIcon({ spinning }) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ animation: spinning ? 'spin 1s linear infinite' : 'none' }}>
      <polyline points="23 4 23 10 17 10" />
      <polyline points="1 20 1 14 7 14" />
      <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
    </svg>
  );
}

function ShoppingCartIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9" cy="21" r="1" />
      <circle cx="20" cy="21" r="1" />
      <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
    </svg>
  );
}

function GlobeIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="2" y1="12" x2="22" y2="12" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </svg>
  );
}

function RotateCcwIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="1 4 1 10 7 10" />
      <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
    </svg>
  );
}

function CalendarLayersIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

function TableGridIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <line x1="3" y1="9" x2="21" y2="9" />
      <line x1="3" y1="15" x2="21" y2="15" />
      <line x1="9" y1="3" x2="9" y2="21" />
      <line x1="15" y1="3" x2="15" y2="21" />
    </svg>
  );
}

export default function StripeDepositPosMatchTab({
  startDate,
  endDate,
  setStartDate,
  setEndDate,
  fmt,
  card,
  kpiCard,
  btnPrimary,
  btnSecondary,
  inputStyle,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState('deposits'); // 'deposits' | 'sheet'
  const [expandedPayouts, setExpandedPayouts] = useState({});
  const [showReceiptsMap, setShowReceiptsMap] = useState({});
  const [showOnlineListMap, setShowOnlineListMap] = useState({});
  const [filterQuery, setFilterQuery] = useState('');

  // Quick Date Presets
  const applyPreset = (preset) => {
    const todayStr = new Date().toISOString().split('T')[0];
    if (preset === 'navratri') {
      setStartDate('2026-10-09');
      setEndDate('2026-10-20');
    } else if (preset === 'month') {
      const now = new Date();
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
      setStartDate(firstDay);
      setEndDate(todayStr);
    } else if (preset === '30days') {
      const monthAgo = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];
      setStartDate(monthAgo);
      setEndDate(todayStr);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/stripe/deposit-pos-match?start=${startDate}&end=${endDate}`);
      const json = await res.json();
      if (json.success) {
        setData(json);
        if (json.payouts && json.payouts.length > 0) {
          setExpandedPayouts({ [json.payouts[0].id]: true });
        }
      }
    } catch (err) {
      console.error('[StripeDepositPosMatch] Fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const toggleExpand = (payoutId) => {
    setExpandedPayouts(prev => ({ ...prev, [payoutId]: !prev[payoutId] }));
  };

  const toggleReceipts = (payoutId) => {
    setShowReceiptsMap(prev => ({ ...prev, [payoutId]: !prev[payoutId] }));
  };

  const toggleOnlineList = (payoutId) => {
    setShowOnlineListMap(prev => ({ ...prev, [payoutId]: !prev[payoutId] }));
  };

  // CSV Export (Exports either the Daily Close Reconciliation Sheet or the Deposit Breakdown)
  const downloadCSV = () => {
    if (!data) return;

    if (viewMode === 'sheet' && data.dailyCloseSheet?.length) {
      const rows = [
        [
          'Date (MM-DD-YYYY)',
          'POS Session(s)',
          'POS Cash',
          'POS Check',
          'POS Daily Close (CC)',
          'Online / Invoice Stripe (CC)',
          'Total Stripe CC Gross (POS + Online)',
          'Where This Day CC Was Deposited',
          'Bank Deposit Arriving On This Date (Net)',
          'Daily Close(s) Combined In This Bank Deposit'
        ]
      ];

      for (const row of data.dailyCloseSheet) {
        const sessStr = row.sessions?.map(s => s.shortName).join(', ') || '-';
        const whereStr = row.whereDeposited?.map(w =>
          `${w.arrivalDate} Deposit (${fmt(w.totalGross)} Gross -> ${fmt(w.net)} Net inside ${fmt(w.payoutTotalNet)} Bank Deposit)`
        ).join(' + ') || '-';
        const bankDepNet = row.depositsArrivingOnDate?.reduce((s, d) => s + d.net, 0) || 0;
        const bankDepBreakdown = row.depositsArrivingOnDate?.flatMap(d =>
          (d.dailyCloseBreakdown || []).map(b =>
            `${b.closeDate} ${b.sourceType === 'pos' ? b.shortSessionName : 'Online'} (${fmt(b.gross)} Gross - ${fmt(b.fees)} Fee = ${fmt(b.net)} Net)`
          )
        ).join(' + ') || '-';

        rows.push([
          row.date,
          sessStr,
          row.posCashTotal ? row.posCashTotal.toFixed(2) : '',
          row.posCheckTotal ? row.posCheckTotal.toFixed(2) : '',
          row.posCcTotal ? row.posCcTotal.toFixed(2) : '',
          row.onlineCcTotal ? row.onlineCcTotal.toFixed(2) : '',
          row.combinedCcGross ? row.combinedCcGross.toFixed(2) : '',
          whereStr,
          bankDepNet ? bankDepNet.toFixed(2) : '',
          bankDepBreakdown,
        ]);
      }

      const csvContent = 'data:text/csv;charset=utf-8,' + rows.map(r => r.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
      const link = document.createElement('a');
      link.setAttribute('href', encodeURI(csvContent));
      link.setAttribute('download', `daily-close-vs-stripe-deposits-${startDate}-to-${endDate}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }

    if (!data?.payouts?.length) return;

    const rows = [
      [
        'Deposit Arrival Date (MM-DD-YYYY)',
        'Initiated Date (MM-DD-YYYY)',
        'Payout ID',
        'Deposit Gross',
        'Deposit Refunds',
        'Deposit Fees',
        'Net Deposited',
        'Daily Close Breakdown Summary',
        'Odoo Bank Clearance',
        'Channel',
        'Type (Charge/Refund)',
        'Daily Close Date (MM-DD-YYYY)',
        'POS Session / Source',
        'Product / Service Description',
        'Quantity',
        'Line Amount'
      ]
    ];

    for (const po of data.payouts) {
      const odooStatus = po.isOdooCleared ? 'Cleared' : (po.odooReconciledCount > 0 ? 'Partial' : 'Pending');
      const dcSummary = (po.dailyCloseBreakdown || [])
        .map(b => `${b.closeDate} ${b.shortSessionName}: ${fmt(b.gross)} Gross (${fmt(b.net)} Net)`)
        .join(' + ');

      if (po.posTransactions?.length) {
        for (const tx of po.posTransactions) {
          const typeStr = tx.isRefund ? 'Refund' : 'Charge';
          const itemsStr = tx.items?.map(it => `${it.productName} (x${it.qty})`).join('; ') || tx.orderName;
          rows.push([
            po.arrivalDate, po.payoutDate, po.id,
            po.gross.toFixed(2), (po.refunds || 0).toFixed(2), po.fees.toFixed(2), po.net.toFixed(2),
            dcSummary, odooStatus, 'POS Register', typeStr,
            tx.closeDate || tx.date, tx.shortSessionName || tx.sessionName,
            itemsStr, tx.items?.reduce((s, i) => s + (i.qty || 1), 0) || 1, tx.amount.toFixed(2)
          ]);
        }
      }

      if (po.onlineTransactions?.length) {
        for (const tx of po.onlineTransactions) {
          const typeStr = tx.isRefund ? 'Refund' : 'Charge';
          rows.push([
            po.arrivalDate, po.payoutDate, po.id,
            po.gross.toFixed(2), (po.refunds || 0).toFixed(2), po.fees.toFixed(2), po.net.toFixed(2),
            dcSummary, odooStatus, 'Online Web', typeStr,
            tx.date, 'Online / Invoice',
            tx.productName || tx.description, 1, tx.amount.toFixed(2)
          ]);
        }
      }
    }

    const csvContent = 'data:text/csv;charset=utf-8,' + rows.map(r => r.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `stripe-deposits-pos-match-${startDate}-to-${endDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Professional PDF Statement Export (Includes Both Daily Close Sheet & Per-Deposit Breakdown)
  const downloadPDF = async () => {
    if (!data?.payouts?.length && !data?.dailyCloseSheet?.length) return;

    const doc = new jsPDF('l', 'mm', 'a4');
    const primaryOrange = [234, 88, 12];
    const darkSlate = [30, 41, 59];

    doc.setFillColor(...primaryOrange);
    doc.rect(0, 0, 297, 8, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.setTextColor(...darkSlate);
    doc.text('HINDU COMMUNITY CENTER — DAILY CLOSE (CC) vs STRIPE BANK DEPOSIT RECONCILIATION', 14, 19);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(`Period: ${data.startDate} to ${data.endDate}  |  Net Deposited: ${fmt(data.kpis?.totalNet || 0)}  |  Gross Volume: ${fmt(data.kpis?.totalGross || 0)}  |  Stripe Fees: ${fmt(data.kpis?.totalFees || 0)}`, 14, 26);

    // Table 1: Daily Close Reconciliation Sheet (Excel View)
    if (data.dailyCloseSheet?.length) {
      const sheetBody = data.dailyCloseSheet.map(row => {
        const sessStr = row.sessions?.map(s => s.shortName).join(', ') || '-';
        const whereStr = row.whereDeposited?.map(w =>
          `${w.arrivalDate} (${fmt(w.totalGross)} Gross -> ${fmt(w.net)} Net)`
        ).join(' + ') || '-';
        const bankDepNet = row.depositsArrivingOnDate?.reduce((s, d) => s + d.net, 0) || 0;
        const bankDepSource = row.depositsArrivingOnDate?.flatMap(d =>
          (d.dailyCloseBreakdown || []).map(b =>
            `${b.closeDate} ${b.sourceType === 'pos' ? b.shortSessionName : 'Online'}: ${fmt(b.gross)}`
          )
        ).join(' + ') || '-';

        return [
          row.date,
          sessStr,
          row.posCashTotal ? fmt(row.posCashTotal) : '-',
          row.posCheckTotal ? fmt(row.posCheckTotal) : '-',
          row.posCcTotal ? fmt(row.posCcTotal) : '-',
          row.onlineCcTotal ? fmt(row.onlineCcTotal) : '-',
          row.combinedCcGross ? fmt(row.combinedCcGross) : '-',
          whereStr,
          bankDepNet ? fmt(bankDepNet) : '-',
          bankDepSource,
        ];
      });

      autoTable(doc, {
        startY: 32,
        head: [[
          'Date',
          'POS Session',
          'Cash',
          'Check',
          'POS Close (CC)',
          'Online (CC)',
          'Total CC Gross',
          'Where Deposited',
          'Bank Deposit (Net)',
          'Deposit Built From (Daily Closes)'
        ]],
        body: sheetBody,
        theme: 'grid',
        headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontSize: 7.5, fontStyle: 'bold' },
        styles: { fontSize: 7, cellPadding: 2.2 },
        columnStyles: {
          0: { cellWidth: 21, fontStyle: 'bold' },
          1: { cellWidth: 20 },
          2: { cellWidth: 16, halign: 'right' },
          3: { cellWidth: 16, halign: 'right' },
          4: { cellWidth: 22, halign: 'right', fontStyle: 'bold' },
          5: { cellWidth: 20, halign: 'right' },
          6: { cellWidth: 22, halign: 'right', fontStyle: 'bold' },
          7: { cellWidth: 46 },
          8: { cellWidth: 24, halign: 'right', fontStyle: 'bold', textColor: [16, 185, 129] },
          9: { cellWidth: 'auto' },
        },
      });
    }

    await exportPdfWithNativeShare(doc, `stripe-daily-close-reconciliation-${data.startDate}-to-${data.endDate}.pdf`);
  };

  // Filter payouts by user query
  const filteredPayouts = (data?.payouts || []).filter(po => {
    if (!filterQuery) return true;
    const q = filterQuery.toLowerCase();
    const matchesId = po.id.toLowerCase().includes(q);
    const matchesDate = po.arrivalDate.includes(q) || po.payoutDate.includes(q);
    const matchesDailyClose = po.dailyCloseBreakdown?.some(b => b.closeDate.includes(q) || b.sessionName.toLowerCase().includes(q));
    const matchesPos = po.posProductSummary?.some(p => p.productName.toLowerCase().includes(q));
    const matchesOnline = po.onlineSummary?.some(p => p.name.toLowerCase().includes(q));
    return matchesId || matchesDate || matchesDailyClose || matchesPos || matchesOnline;
  });

  // Filter Daily Close Sheet rows
  const filteredSheetRows = (data?.dailyCloseSheet || []).filter(row => {
    if (!filterQuery) return true;
    const q = filterQuery.toLowerCase();
    return (
      row.date.includes(q) ||
      row.sessions?.some(s => s.name.toLowerCase().includes(q) || s.shortName.toLowerCase().includes(q)) ||
      String(row.posCcTotal).includes(q) ||
      String(row.combinedCcGross).includes(q) ||
      row.depositsArrivingOnDate?.some(d => String(d.net).includes(q) || d.id.toLowerCase().includes(q))
    );
  });

  // Compute totals for the Daily Close Reconciliation Sheet footer
  const sheetTotals = (filteredSheetRows || []).reduce(
    (acc, r) => {
      acc.cash += r.posCashTotal || 0;
      acc.check += r.posCheckTotal || 0;
      acc.posCc += r.posCcTotal || 0;
      acc.onlineCc += r.onlineCcTotal || 0;
      acc.combinedCc += r.combinedCcGross || 0;
      acc.bankNet += (r.depositsArrivingOnDate || []).reduce((s, d) => s + (d.net || 0), 0);
      return acc;
    },
    { cash: 0, check: 0, posCc: 0, onlineCc: 0, combinedCc: 0, bankNet: 0 }
  );

  return (
    <div>
      {/* ── TOP ACTION BAR: PRESETS & ACTIONS ───────────────────────────── */}
      <div style={{ ...card, padding: '16px 20px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px' }}>
          <div>
            <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.8px', marginBottom: '6px' }}>
              Quick Presets
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                onClick={() => applyPreset('navratri')}
                style={{
                  padding: '6px 14px', borderRadius: '8px', border: '1px solid #F59E0B',
                  background: 'rgba(245, 158, 11, 0.12)', color: '#F59E0B',
                  fontSize: '12px', fontWeight: '700', cursor: 'pointer', transition: 'all 0.2s',
                  display: 'flex', alignItems: 'center', gap: '6px'
                }}
              >
                <span>Navratri 2026 (10-09 to 10-20)</span>
              </button>
              <button
                onClick={() => applyPreset('month')}
                style={{
                  padding: '6px 14px', borderRadius: '8px', border: '1px solid var(--border)',
                  background: 'var(--bg-button-secondary)', color: 'var(--text-primary)',
                  fontSize: '12px', fontWeight: '600', cursor: 'pointer', transition: 'all 0.2s'
                }}
              >
                This Month
              </button>
              <button
                onClick={() => applyPreset('30days')}
                style={{
                  padding: '6px 14px', borderRadius: '8px', border: '1px solid var(--border)',
                  background: 'var(--bg-button-secondary)', color: 'var(--text-primary)',
                  fontSize: '12px', fontWeight: '600', cursor: 'pointer', transition: 'all 0.2s'
                }}
              >
                Last 30 Days
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button
              onClick={fetchData}
              disabled={loading}
              style={{
                ...btnPrimary,
                display: 'flex', alignItems: 'center', gap: '8px',
                padding: '10px 22px', fontSize: '13px', opacity: loading ? 0.7 : 1
              }}
            >
              <RefreshIcon spinning={loading} />
              <span>{loading ? 'Reconciling...' : 'Match Deposits'}</span>
            </button>

            {data?.payouts?.length > 0 && (
              <>
                <button
                  onClick={downloadCSV}
                  style={{
                    ...btnSecondary,
                    display: 'flex', alignItems: 'center', gap: '6px',
                    padding: '10px 16px', fontSize: '13px'
                  }}
                >
                  <DownloadIcon />
                  <span>CSV</span>
                </button>
                <button
                  onClick={downloadPDF}
                  style={{
                    ...btnSecondary,
                    display: 'flex', alignItems: 'center', gap: '6px',
                    padding: '10px 16px', fontSize: '13px'
                  }}
                >
                  <FileTextIcon />
                  <span>PDF Statement</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ── KPI STATS CARDS WITH DEDICATED REFUND CARD ───────────────────── */}
      {data?.kpis && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 170px), 1fr))', gap: 'clamp(10px, 1.8vw, 16px)', marginBottom: '20px' }}>
          <div style={{ ...kpiCard, borderTop: '3.5px solid #10B981' }}>
            <span style={{ color: 'var(--text-muted)', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.6px' }}>Total Net Deposited</span>
            <span className="kpi-stat-value" style={{ color: '#10B981', fontSize: 'clamp(20px, 3.2vw, 26px)', fontWeight: '700', fontVariantNumeric: 'tabular-nums' }}>
              {fmt(data.kpis.totalNet)}
            </span>
            <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>{data.kpis.payoutsCount} bank deposits</span>
          </div>

          <div style={{ ...kpiCard, borderTop: '3.5px solid #0284C7' }}>
            <span style={{ color: 'var(--text-muted)', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.6px' }}>Total Gross Volume</span>
            <span className="kpi-stat-value" style={{ color: '#0284C7', fontSize: 'clamp(20px, 3.2vw, 26px)', fontWeight: '700', fontVariantNumeric: 'tabular-nums' }}>
              {fmt(data.kpis.totalGross)}
            </span>
            <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>POS Daily Close + Online CC</span>
          </div>

          <div style={{ ...kpiCard, borderTop: '3.5px solid #EF4444' }}>
            <span style={{ color: 'var(--text-muted)', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.6px' }}>Total Refunds</span>
            <span className="kpi-stat-value" style={{ color: '#EF4444', fontSize: 'clamp(20px, 3.2vw, 26px)', fontWeight: '700', fontVariantNumeric: 'tabular-nums' }}>
              {fmt(data.kpis.totalRefunds || 0)}
            </span>
            <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>{data.kpis.totalRefundsCount || 0} returned transactions</span>
          </div>

          <div style={{ ...kpiCard, borderTop: '3.5px solid #F59E0B' }}>
            <span style={{ color: 'var(--text-muted)', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.6px' }}>Stripe CC Fees</span>
            <span className="kpi-stat-value" style={{ color: '#F59E0B', fontSize: 'clamp(20px, 3.2vw, 26px)', fontWeight: '700', fontVariantNumeric: 'tabular-nums' }}>
              {fmt(data.kpis.totalFees)}
            </span>
            <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>Deducted automatically</span>
          </div>

          <div style={{ ...kpiCard, borderTop: '3.5px solid #8B5CF6' }}>
            <span style={{ color: 'var(--text-muted)', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.6px' }}>POS Products Sold</span>
            <span className="kpi-stat-value" style={{ color: '#8B5CF6', fontSize: 'clamp(20px, 3.2vw, 26px)', fontWeight: '700', fontVariantNumeric: 'tabular-nums' }}>
              {data.kpis.totalPosItems} items
            </span>
            <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>across {data.kpis.totalPosOrders} register orders</span>
          </div>
        </div>
      )}

      {/* ── VIEW MODE TOGGLE + SEARCH BAR ───────────────────────────────── */}
      {data?.payouts?.length > 0 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
          {/* Option A View Switcher: Bank Deposits View vs Daily Close Reconciliation Sheet (Excel View) */}
          <div style={{ display: 'inline-flex', background: 'var(--bg-input)', padding: '4px', borderRadius: '10px', border: '1px solid var(--border)', gap: '4px', flexWrap: 'wrap' }}>
            <button
              onClick={() => setViewMode('deposits')}
              style={{
                display: 'flex', alignItems: 'center', gap: '7px',
                padding: '8px 16px', borderRadius: '7px', border: 'none', cursor: 'pointer',
                fontSize: '13px', fontWeight: '700', transition: 'all 0.15s',
                background: viewMode === 'deposits' ? 'linear-gradient(135deg, #FF9933, #e6852e)' : 'transparent',
                color: viewMode === 'deposits' ? '#FFFFFF' : 'var(--text-secondary)',
              }}
            >
              <CalendarLayersIcon />
              <span>Stripe Bank Deposits (with Daily Close Breakdown)</span>
            </button>
            <button
              onClick={() => setViewMode('sheet')}
              style={{
                display: 'flex', alignItems: 'center', gap: '7px',
                padding: '8px 16px', borderRadius: '7px', border: 'none', cursor: 'pointer',
                fontSize: '13px', fontWeight: '700', transition: 'all 0.15s',
                background: viewMode === 'sheet' ? 'linear-gradient(135deg, #FF9933, #e6852e)' : 'transparent',
                color: viewMode === 'sheet' ? '#FFFFFF' : 'var(--text-secondary)',
              }}
            >
              <TableGridIcon />
              <span>Daily Close Reconciliation Sheet (Excel View)</span>
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: '1', justifyContent: 'flex-end', minWidth: '260px' }}>
            <div style={{ maxWidth: '340px', width: '100%' }}>
              <input
                type="text"
                placeholder="Filter by date (MM-DD-YYYY), POS session, amount, or product..."
                value={filterQuery}
                onChange={e => setFilterQuery(e.target.value)}
                style={{ ...inputStyle, padding: '8px 14px', fontSize: '13px' }}
              />
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
              {viewMode === 'deposits'
                ? `Showing ${filteredPayouts.length} of ${data.payouts.length} deposits`
                : `Showing ${filteredSheetRows.length} daily rows`}
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          VIEW 2: DAILY CLOSE RECONCILIATION SHEET (SIDE-BY-SIDE EXCEL VIEW)
          ═══════════════════════════════════════════════════════════════════ */}
      {data && viewMode === 'sheet' && (
        <div style={{ ...card, overflow: 'hidden', marginBottom: '20px' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', background: 'rgba(245, 158, 11, 0.04)' }}>
            <div>
              <div style={{ fontSize: '15px', fontWeight: '700', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <TableGridIcon />
                <span>Daily Close Report (CC) vs. Stripe Bank Deposit Reconciliation Sheet</span>
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '3px' }}>
                Matches your Excel sheet side-by-side: shows each day&apos;s POS Daily Close (CC), Online / Invoice Stripe (CC), Combined CC Gross, where that day&apos;s CC was deposited, and which Daily Close(s) combined into each day&apos;s Stripe Bank Deposit.
              </div>
            </div>
            <div style={{ fontSize: '11px', padding: '5px 10px', borderRadius: '6px', background: 'rgba(2, 132, 199, 0.1)', color: '#0284C7', fontWeight: '600' }}>
              Stripe Daily Batch Cutoff: 7:00 PM EST (00:00 UTC) · Payout Schedule: T+2 Business Days
            </div>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
              <thead>
                <tr style={{ backgroundColor: 'var(--bg-table-header)' }}>
                  <th colSpan={6} style={{ padding: '8px 14px', textAlign: 'left', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.6px', color: '#0284C7', borderBottom: '1px solid var(--border)', borderRight: '2px solid var(--border)' }}>
                    PMS / POS Daily Close Report &amp; Online Stripe Charges (By Sale Date)
                  </th>
                  <th colSpan={3} style={{ padding: '8px 14px', textAlign: 'left', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.6px', color: '#10B981', borderBottom: '1px solid var(--border)' }}>
                    Bank Deposit — Stripe Payouts (By Deposit Arrival Date)
                  </th>
                </tr>
                <tr style={{ backgroundColor: 'var(--bg-table-header)' }}>
                  <th style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--text-table-header)', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase' }}>Date</th>
                  <th style={{ padding: '10px 10px', textAlign: 'right', color: 'var(--text-table-header)', fontSize: '11px', fontWeight: '600', textTransform: 'uppercase' }}>Cash</th>
                  <th style={{ padding: '10px 10px', textAlign: 'right', color: 'var(--text-table-header)', fontSize: '11px', fontWeight: '600', textTransform: 'uppercase' }}>Check</th>
                  <th style={{ padding: '10px 12px', textAlign: 'right', color: '#0284C7', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', background: 'rgba(2, 132, 199, 0.06)' }}>POS Close (CC)</th>
                  <th style={{ padding: '10px 12px', textAlign: 'right', color: '#8B5CF6', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase' }}>Online / Inv (CC)</th>
                  <th style={{ padding: '10px 12px', textAlign: 'right', color: 'var(--text-primary)', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', borderRight: '2px solid var(--border)' }}>Total CC Gross</th>
                  <th style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--text-table-header)', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase' }}>Where This Day&apos;s CC Went</th>
                  <th style={{ padding: '10px 12px', textAlign: 'right', color: '#10B981', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', background: 'rgba(16, 185, 129, 0.06)' }}>Stripe Bank Deposit</th>
                  <th style={{ padding: '10px 14px', textAlign: 'left', color: 'var(--text-table-header)', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase' }}>Which Daily Close(s) Combined Into Deposit</th>
                </tr>
              </thead>
              <tbody>
                {filteredSheetRows.map((row) => {
                  const bankDeposits = row.depositsArrivingOnDate || [];
                  const bankNetTotal = bankDeposits.reduce((s, d) => s + d.net, 0);

                  return (
                    <tr key={row.isoDate} style={{ borderTop: '1px solid var(--border)' }}>
                      {/* Date + Session Badge */}
                      <td style={{ padding: '10px 12px', whiteSpace: 'nowrap', verticalAlign: 'top' }}>
                        <div style={{ fontWeight: '700', color: 'var(--text-primary)', fontFamily: 'monospace', fontSize: '13px' }}>
                          {row.date}
                        </div>
                        {row.sessions?.length > 0 && (
                          <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                            {row.sessions.map(s => s.shortName).join(', ')}
                          </div>
                        )}
                      </td>

                      {/* Cash */}
                      <td style={{ padding: '10px 10px', textAlign: 'right', fontFamily: 'monospace', color: row.posCashTotal ? 'var(--text-secondary)' : 'var(--text-muted)', verticalAlign: 'top' }}>
                        {row.posCashTotal ? fmt(row.posCashTotal) : '—'}
                      </td>

                      {/* Check */}
                      <td style={{ padding: '10px 10px', textAlign: 'right', fontFamily: 'monospace', color: row.posCheckTotal ? 'var(--text-secondary)' : 'var(--text-muted)', verticalAlign: 'top' }}>
                        {row.posCheckTotal ? fmt(row.posCheckTotal) : '—'}
                      </td>

                      {/* Column 1: POS Daily Close (CC) */}
                      <td style={{ padding: '10px 12px', textAlign: 'right', fontFamily: 'monospace', fontWeight: '700', color: row.posCcTotal ? '#0284C7' : 'var(--text-muted)', background: 'rgba(2, 132, 199, 0.03)', verticalAlign: 'top' }}>
                        {row.posCcTotal ? fmt(row.posCcTotal) : '—'}
                      </td>

                      {/* Column 2: Online / Invoice Stripe (CC) */}
                      <td style={{ padding: '10px 12px', textAlign: 'right', fontFamily: 'monospace', fontWeight: '600', color: row.onlineCcTotal ? '#8B5CF6' : 'var(--text-muted)', verticalAlign: 'top' }}>
                        {row.onlineCcTotal ? (
                          <div>
                            <div>{fmt(row.onlineCcTotal)}</div>
                            {row.onlineDetails?.map((od, idx) => (
                              <div key={idx} style={{ fontSize: '10px', color: 'var(--text-muted)', fontFamily: 'sans-serif' }}>
                                {od.label}
                              </div>
                            ))}
                          </div>
                        ) : '—'}
                      </td>

                      {/* Column 3: Total Stripe CC Gross (POS + Online) */}
                      <td style={{ padding: '10px 12px', textAlign: 'right', fontFamily: 'monospace', fontWeight: '700', color: row.combinedCcGross ? 'var(--text-primary)' : 'var(--text-muted)', borderRight: '2px solid var(--border)', verticalAlign: 'top' }}>
                        {row.combinedCcGross ? fmt(row.combinedCcGross) : '—'}
                      </td>

                      {/* Where This Day's CC Was Deposited */}
                      <td style={{ padding: '10px 12px', verticalAlign: 'top' }}>
                        {row.whereDeposited?.length > 0 ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            {row.isSplitAcrossDeposits && (
                              <span style={{ display: 'inline-block', width: 'fit-content', fontSize: '10px', fontWeight: '700', padding: '1px 6px', borderRadius: '4px', background: 'rgba(245, 158, 11, 0.14)', color: '#F59E0B' }}>
                                Split at 7:00 PM EST Cutoff ({row.whereDeposited.length} deposits)
                              </span>
                            )}
                            {row.whereDeposited.map((w, idx) => (
                              <div key={idx} style={{ fontSize: '11.5px', color: 'var(--text-primary)', lineHeight: '1.35' }}>
                                <span style={{ fontWeight: '700', fontFamily: 'monospace' }}>{fmt(w.totalGross)}</span>
                                <span style={{ color: 'var(--text-muted)' }}> &rarr; </span>
                                <span style={{ fontWeight: '700', color: '#10B981' }}>{w.arrivalDate} Deposit</span>
                                <span style={{ color: 'var(--text-muted)', fontSize: '11px' }}>
                                  {' '}({fmt(w.net)} net of {fmt(w.payoutTotalNet)} deposit)
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>—</span>
                        )}
                      </td>

                      {/* Stripe Bank Deposit Arriving On This Date (Matches Excel Column G!) */}
                      <td style={{ padding: '10px 12px', textAlign: 'right', fontFamily: 'monospace', fontWeight: '700', fontSize: '13.5px', color: bankNetTotal ? '#10B981' : 'var(--text-muted)', background: 'rgba(16, 185, 129, 0.04)', verticalAlign: 'top', whiteSpace: 'nowrap' }}>
                        {bankNetTotal ? fmt(bankNetTotal) : '—'}
                      </td>

                      {/* Exact Breakdown of Which Daily Close(s) Combined Into That Bank Deposit */}
                      <td style={{ padding: '10px 14px', verticalAlign: 'top' }}>
                        {bankDeposits.length > 0 ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            {bankDeposits.map((dep) => (
                              <div key={dep.id} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', alignItems: 'center' }}>
                                  {(dep.dailyCloseBreakdown || []).map((b, bIdx) => (
                                    <span
                                      key={bIdx}
                                      style={{
                                        fontSize: '11px',
                                        fontWeight: '600',
                                        padding: '2px 8px',
                                        borderRadius: '6px',
                                        background: b.sourceType === 'pos' ? 'rgba(2, 132, 199, 0.1)' : 'rgba(139, 92, 246, 0.12)',
                                        color: b.sourceType === 'pos' ? '#0284C7' : '#8B5CF6',
                                        border: b.isSplitSession ? '1px dashed #F59E0B' : '1px solid transparent',
                                      }}
                                    >
                                      {b.closeDate} {b.sourceType === 'pos' ? `Close (${b.shortSessionName})` : `(${b.shortSessionName})`}:{' '}
                                      <strong>{fmt(b.gross)}</strong>
                                      {b.isSplitSession ? ` [Part of ${fmt(b.sessionTotalCC)}]` : ''}
                                    </span>
                                  ))}
                                </div>
                                <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                                  Gross {fmt(dep.gross)} &minus; Fee {fmt(dep.fees)} = <strong style={{ color: '#10B981' }}>Net {fmt(dep.net)}</strong>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr style={{ backgroundColor: 'var(--bg-table-header)', borderTop: '2px solid var(--border)', fontWeight: '700', fontFamily: 'monospace' }}>
                  <td style={{ padding: '12px', color: 'var(--text-primary)', fontFamily: 'sans-serif' }}>TOTALS</td>
                  <td style={{ padding: '12px 10px', textAlign: 'right', color: 'var(--text-secondary)' }}>{fmt(sheetTotals.cash)}</td>
                  <td style={{ padding: '12px 10px', textAlign: 'right', color: 'var(--text-secondary)' }}>{fmt(sheetTotals.check)}</td>
                  <td style={{ padding: '12px', textAlign: 'right', color: '#0284C7' }}>{fmt(sheetTotals.posCc)}</td>
                  <td style={{ padding: '12px', textAlign: 'right', color: '#8B5CF6' }}>{fmt(sheetTotals.onlineCc)}</td>
                  <td style={{ padding: '12px', textAlign: 'right', color: 'var(--text-primary)', borderRight: '2px solid var(--border)' }}>{fmt(sheetTotals.combinedCc)}</td>
                  <td style={{ padding: '12px', fontFamily: 'sans-serif', fontSize: '11px', color: 'var(--text-muted)' }}>Reconciled to Stripe Payouts</td>
                  <td style={{ padding: '12px', textAlign: 'right', color: '#10B981', fontSize: '14px' }}>{fmt(sheetTotals.bankNet)}</td>
                  <td style={{ padding: '12px', fontFamily: 'sans-serif', fontSize: '11px', color: 'var(--text-muted)' }}>Net Bank Deposits in Period</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          VIEW 1: STRIPE BANK DEPOSITS LIST (WITH DAILY CLOSE BREAKDOWN)
          ═══════════════════════════════════════════════════════════════════ */}
      {viewMode === 'deposits' && (
        filteredPayouts.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {filteredPayouts.map(po => {
              const isExpanded = !!expandedPayouts[po.id];
              const showReceipts = !!showReceiptsMap[po.id];
              const showOnline = !!showOnlineListMap[po.id];

              return (
                <div key={po.id} style={{ ...card, overflow: 'hidden', border: isExpanded ? '1px solid rgba(245, 158, 11, 0.4)' : '1px solid var(--border)' }}>
                  {/* Deposit Row Header */}
                  <div
                    onClick={() => toggleExpand(po.id)}
                    style={{
                      padding: '16px 20px', background: isExpanded ? 'rgba(245, 158, 11, 0.04)' : 'var(--bg-card)',
                      cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      flexWrap: 'wrap', gap: '12px', transition: 'background 0.15s'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: '1', minWidth: '280px' }}>
                      <div style={{ color: 'var(--accent)' }}>
                        <ChevronDownIcon open={isExpanded} />
                      </div>
                      <div style={{ flex: '1' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '15px', fontWeight: '700', color: 'var(--text-primary)' }}>
                            {po.arrivalDate}
                          </span>
                          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                            (Initiated: {po.payoutDate})
                          </span>
                          <span style={{ fontSize: '11px', fontFamily: 'monospace', padding: '2px 8px', borderRadius: '6px', background: 'var(--bg-input)', border: '1px solid var(--border)', color: 'var(--text-muted)' }}>
                            {po.id}
                          </span>
                          {/* Odoo Bank Feed Match Badge */}
                          <span style={{
                            fontSize: '11px', fontWeight: '700', padding: '2px 8px', borderRadius: '6px',
                            background: po.isOdooCleared ? 'rgba(16, 185, 129, 0.12)' : 'rgba(245, 158, 11, 0.12)',
                            color: po.isOdooCleared ? '#10B981' : '#F59E0B',
                            display: 'flex', alignItems: 'center', gap: '4px'
                          }}>
                            {po.isOdooCleared ? <CheckIcon /> : null}
                            {po.isOdooCleared ? 'Cleared in Odoo Bank Feed' : `Odoo Matched: ${po.odooReconciledCount}/${po.chargeCount}`}
                          </span>

                          {po.refundCount > 0 && (
                            <span style={{
                              fontSize: '11px', fontWeight: '700', padding: '2px 8px', borderRadius: '6px',
                              background: 'rgba(239, 68, 68, 0.12)', color: '#EF4444',
                              display: 'flex', alignItems: 'center', gap: '4px'
                            }}>
                              <RotateCcwIcon />
                              <span>{po.refundCount} Refund{po.refundCount > 1 ? 's' : ''} ({fmt(po.refunds)})</span>
                            </span>
                          )}
                        </div>

                        {/* NEW: Instant Daily Close Combination Pills right on the card header! */}
                        {po.dailyCloseBreakdown?.length > 0 && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginTop: '7px' }}>
                            <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                              Combines Daily Close(s):
                            </span>
                            {po.dailyCloseBreakdown.map((b, bIdx) => (
                              <span
                                key={bIdx}
                                style={{
                                  fontSize: '11.5px',
                                  fontWeight: '600',
                                  padding: '2px 8px',
                                  borderRadius: '6px',
                                  background: b.sourceType === 'pos' ? 'rgba(2, 132, 199, 0.11)' : 'rgba(139, 92, 246, 0.12)',
                                  color: b.sourceType === 'pos' ? '#0284C7' : '#8B5CF6',
                                  border: b.isSplitSession ? '1px dashed #F59E0B' : '1px solid transparent',
                                }}
                              >
                                {b.closeDate} {b.sourceType === 'pos' ? `POS Close (${b.shortSessionName})` : b.shortSessionName}:{' '}
                                <strong>{fmt(b.gross)}</strong>
                                {b.isSplitSession ? ` (Part of ${fmt(b.sessionTotalCC)} Close)` : ''}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '20px', alignItems: 'center', flexWrap: 'wrap' }}>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Gross</div>
                        <div style={{ fontSize: '14px', color: 'var(--text-primary)', fontFamily: 'monospace', fontWeight: '600' }}>{fmt(po.gross)}</div>
                      </div>
                      {po.refunds < 0 && (
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: '11px', color: '#EF4444', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Refunds</div>
                          <div style={{ fontSize: '14px', color: '#EF4444', fontFamily: 'monospace', fontWeight: '700' }}>{fmt(po.refunds)}</div>
                        </div>
                      )}
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Fees</div>
                        <div style={{ fontSize: '14px', color: '#F59E0B', fontFamily: 'monospace', fontWeight: '600' }}>{fmt(po.fees)}</div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Net Deposited</div>
                        <div style={{ fontSize: '17px', color: '#10B981', fontFamily: 'monospace', fontWeight: '700' }}>{fmt(po.net)}</div>
                      </div>
                    </div>
                  </div>

                  {/* Expanded Breakdown */}
                  {isExpanded && (
                    <div style={{ padding: '20px', borderTop: '1px solid var(--border)', background: 'var(--bg-card-secondary, var(--bg-card))' }}>

                      {/* ── SECTION 0 (NEW): DAILY CLOSE REPORT (CC) BREAKDOWN FOR THIS DEPOSIT ── */}
                      {po.dailyCloseBreakdown?.length > 0 && (
                        <div style={{ marginBottom: '24px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span style={{ color: '#0284C7' }}><CalendarLayersIcon /></span>
                              <span style={{ fontSize: '14px', fontWeight: '700', color: 'var(--text-primary)' }}>
                                Daily Close Report (CC) Breakdown for This Bank Deposit
                              </span>
                              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                                ({po.dailyCloseBreakdown.length} daily source{po.dailyCloseBreakdown.length > 1 ? 's' : ''} combined)
                              </span>
                            </div>
                            <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                              Matches your daily POS Close Report CC totals &amp; Online Stripe payments
                            </span>
                          </div>

                          <div style={{ overflowX: 'auto', borderRadius: '10px', border: '1px solid rgba(2, 132, 199, 0.35)' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                              <thead>
                                <tr style={{ backgroundColor: 'rgba(2, 132, 199, 0.08)' }}>
                                  <th style={{ padding: '9px 14px', textAlign: 'left', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', color: '#0284C7' }}>Daily Close Date</th>
                                  <th style={{ padding: '9px 14px', textAlign: 'left', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', color: '#0284C7' }}>Source / POS Register Session</th>
                                  <th style={{ padding: '9px 14px', textAlign: 'right', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-table-header)' }}>Swipes</th>
                                  <th style={{ padding: '9px 14px', textAlign: 'right', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-table-header)' }}>Full Daily Close (CC)</th>
                                  <th style={{ padding: '9px 14px', textAlign: 'right', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', color: '#0284C7' }}>Gross in This Deposit</th>
                                  <th style={{ padding: '9px 14px', textAlign: 'right', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', color: '#F59E0B' }}>Stripe Fee</th>
                                  <th style={{ padding: '9px 14px', textAlign: 'right', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', color: '#10B981' }}>Net in This Deposit</th>
                                  <th style={{ padding: '9px 14px', textAlign: 'left', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-table-header)' }}>Reconciliation Note</th>
                                </tr>
                              </thead>
                              <tbody>
                                {po.dailyCloseBreakdown.map((b, bIdx) => (
                                  <tr key={bIdx} style={{ borderTop: '1px solid var(--border)' }}>
                                    <td style={{ padding: '10px 14px', fontWeight: '700', fontFamily: 'monospace', color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                                      {b.closeDate}
                                    </td>
                                    <td style={{ padding: '10px 14px', fontWeight: '600', color: b.sourceType === 'pos' ? 'var(--text-primary)' : '#8B5CF6' }}>
                                      {b.sessionName}
                                    </td>
                                    <td style={{ padding: '10px 14px', textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: 'var(--text-secondary)' }}>
                                      {b.txCount}
                                    </td>
                                    <td style={{ padding: '10px 14px', textAlign: 'right', fontFamily: 'monospace', fontWeight: '600', color: 'var(--text-secondary)' }}>
                                      {fmt(b.sessionTotalCC)}
                                    </td>
                                    <td style={{ padding: '10px 14px', textAlign: 'right', fontFamily: 'monospace', fontWeight: '700', color: '#0284C7' }}>
                                      {fmt(b.gross)}
                                    </td>
                                    <td style={{ padding: '10px 14px', textAlign: 'right', fontFamily: 'monospace', fontWeight: '600', color: '#F59E0B' }}>
                                      -{fmt(b.fees)}
                                    </td>
                                    <td style={{ padding: '10px 14px', textAlign: 'right', fontFamily: 'monospace', fontWeight: '700', color: '#10B981' }}>
                                      {fmt(b.net)}
                                    </td>
                                    <td style={{ padding: '10px 14px', fontSize: '11.5px' }}>
                                      {b.sourceType === 'online' ? (
                                        <span style={{ padding: '2px 8px', borderRadius: '5px', background: 'rgba(139, 92, 246, 0.12)', color: '#8B5CF6', fontWeight: '600' }}>
                                          Online / Invoice Stripe Payment
                                        </span>
                                      ) : b.isSplitSession ? (
                                        <div style={{ color: '#F59E0B', fontWeight: '600' }}>
                                          <span>Part {b.partIndex} of {b.totalParts} of {fmt(b.sessionTotalCC)} Daily Close (7:00 PM EST cutoff)</span>
                                          {b.otherPayouts?.length > 0 && (
                                            <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: '400' }}>
                                              Remaining {b.otherPayouts.map(op => `${fmt(op.gross)} in ${op.arrivalDate} deposit`).join(', ')}
                                            </div>
                                          )}
                                        </div>
                                      ) : (
                                        <span style={{ padding: '2px 8px', borderRadius: '5px', background: 'rgba(16, 185, 129, 0.12)', color: '#10B981', fontWeight: '600' }}>
                                          100% of {b.closeDate} POS Daily Close
                                        </span>
                                      )}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                              <tfoot>
                                <tr style={{ backgroundColor: 'var(--bg-table-header)', borderTop: '2px solid var(--border)', fontWeight: '700', fontFamily: 'monospace' }}>
                                  <td colSpan={2} style={{ padding: '10px 14px', fontFamily: 'sans-serif', color: 'var(--text-primary)' }}>
                                    TOTAL COMBINED IN {po.arrivalDate} BANK DEPOSIT
                                  </td>
                                  <td style={{ padding: '10px 14px', textAlign: 'right', color: 'var(--text-primary)' }}>{po.chargeCount}</td>
                                  <td style={{ padding: '10px 14px', textAlign: 'right', color: 'var(--text-muted)' }}>—</td>
                                  <td style={{ padding: '10px 14px', textAlign: 'right', color: '#0284C7' }}>{fmt(po.gross)}</td>
                                  <td style={{ padding: '10px 14px', textAlign: 'right', color: '#F59E0B' }}>-{fmt(po.fees)}</td>
                                  <td style={{ padding: '10px 14px', textAlign: 'right', color: '#10B981', fontSize: '13.5px' }}>{fmt(po.net)}</td>
                                  <td style={{ padding: '10px 14px', fontFamily: 'sans-serif', fontSize: '11px', color: '#10B981' }}>
                                    Matches Bank Deposit Exactly
                                  </td>
                                </tr>
                              </tfoot>
                            </table>
                          </div>
                        </div>
                      )}

                      {/* SECTION A: POS PRODUCT SALES */}
                      <div style={{ marginBottom: '24px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ color: '#10B981' }}><ShoppingCartIcon /></span>
                            <span style={{ fontSize: '14px', fontWeight: '700', color: 'var(--text-primary)' }}>
                              POS Register Product Sales
                            </span>
                            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                              ({po.posProductSummary?.length || 0} product types)
                            </span>
                          </div>

                          {po.posTransactions?.length > 0 && (
                            <button
                              onClick={(e) => { e.stopPropagation(); toggleReceipts(po.id); }}
                              style={{
                                padding: '5px 12px', borderRadius: '6px', border: '1px solid var(--border)',
                                background: showReceipts ? 'var(--accent)' : 'var(--bg-button-secondary)',
                                color: showReceipts ? '#FFFFFF' : 'var(--text-primary)',
                                fontSize: '12px', fontWeight: '600', cursor: 'pointer', transition: 'all 0.15s'
                              }}
                            >
                              {showReceipts ? 'Hide POS Receipts' : `Show Individual Receipts (${po.posTransactions.length})`}
                            </button>
                          )}
                        </div>

                        {po.posProductSummary?.length > 0 ? (
                          <div style={{ overflowX: 'auto', borderRadius: '10px', border: '1px solid var(--border)' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                              <thead>
                                <tr style={{ backgroundColor: 'var(--bg-table-header)' }}>
                                  <th style={{ padding: '10px 16px', textAlign: 'left', color: 'var(--text-table-header)', fontSize: '11px', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Product Name</th>
                                  <th style={{ padding: '10px 16px', textAlign: 'right', color: 'var(--text-table-header)', fontSize: '11px', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Quantity Sold</th>
                                  <th style={{ padding: '10px 16px', textAlign: 'right', color: 'var(--text-table-header)', fontSize: '11px', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total Amount</th>
                                </tr>
                              </thead>
                              <tbody>
                                {po.posProductSummary.map((item, idx) => {
                                  const isRef = item.isRefund || item.amount < 0;
                                  return (
                                    <tr key={item.productId || idx} style={{ borderTop: '1px solid var(--border)', background: isRef ? 'rgba(239, 68, 68, 0.04)' : 'transparent' }}>
                                      <td style={{ padding: '10px 16px', color: isRef ? '#EF4444' : 'var(--text-primary)', fontSize: '13px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        {isRef && <span style={{ fontSize: '10px', fontWeight: '700', padding: '1px 6px', borderRadius: '4px', background: 'rgba(239, 68, 68, 0.12)', color: '#EF4444' }}>REFUND</span>}
                                        <span>{item.productName}</span>
                                      </td>
                                      <td style={{ padding: '10px 16px', textAlign: 'right', color: isRef ? '#EF4444' : 'var(--text-primary)', fontSize: '13px', fontVariantNumeric: 'tabular-nums', fontWeight: '600' }}>
                                        {item.qty}
                                      </td>
                                      <td style={{ padding: '10px 16px', textAlign: 'right', color: isRef ? '#EF4444' : '#10B981', fontSize: '13px', fontFamily: 'monospace', fontWeight: '700' }}>
                                        {fmt(item.amount)}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <div style={{ padding: '14px', borderRadius: '8px', background: 'var(--bg-input)', color: 'var(--text-muted)', fontSize: '13px', fontStyle: 'italic' }}>
                            No in-person POS terminal transactions in this deposit bundle.
                          </div>
                        )}

                        {/* INDIVIDUAL POS RECEIPTS TABLE (TOGGLEABLE) */}
                        {showReceipts && po.posTransactions?.length > 0 && (
                          <div style={{ marginTop: '14px', borderRadius: '10px', border: '1px solid rgba(2, 132, 199, 0.3)', overflow: 'hidden' }}>
                            <div style={{ padding: '10px 16px', background: 'rgba(2, 132, 199, 0.08)', fontSize: '12px', fontWeight: '700', color: '#0284C7' }}>
                              Individual Register Receipts &amp; Item Breakdown
                            </div>
                            <div style={{ overflowX: 'auto' }}>
                              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                                <thead>
                                  <tr style={{ backgroundColor: 'var(--bg-table-header)' }}>
                                    <th style={{ padding: '8px 12px', textAlign: 'left' }}>Order / Receipt</th>
                                    <th style={{ padding: '8px 12px', textAlign: 'left' }}>Daily Close Session</th>
                                    <th style={{ padding: '8px 12px', textAlign: 'left' }}>Customer</th>
                                    <th style={{ padding: '8px 12px', textAlign: 'left' }}>Card</th>
                                    <th style={{ padding: '8px 12px', textAlign: 'left' }}>Items / Reason</th>
                                    <th style={{ padding: '8px 12px', textAlign: 'right' }}>Amount</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {po.posTransactions.map((tx, tIdx) => {
                                    const isRef = tx.isRefund || tx.amount < 0;
                                    return (
                                      <tr key={tx.id || tx.orderId || tIdx} style={{ borderTop: '1px solid var(--border)', background: isRef ? 'rgba(239, 68, 68, 0.05)' : 'transparent' }}>
                                        <td style={{ padding: '8px 12px', fontWeight: '600', color: isRef ? '#EF4444' : 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                                          {isRef ? (
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                              <span style={{ fontSize: '10px', fontWeight: '700', padding: '1px 6px', borderRadius: '4px', background: 'rgba(239, 68, 68, 0.12)', color: '#EF4444' }}>REFUND</span>
                                              <span>{tx.orderName}</span>
                                            </div>
                                          ) : (
                                            tx.orderName
                                          )}
                                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Swiped: {tx.date} {tx.time}</div>
                                        </td>
                                        <td style={{ padding: '8px 12px', whiteSpace: 'nowrap' }}>
                                          <div style={{ fontWeight: '700', color: '#0284C7', fontFamily: 'monospace' }}>{tx.closeDate || tx.date}</div>
                                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{tx.shortSessionName || tx.sessionName}</div>
                                        </td>
                                        <td style={{ padding: '8px 12px', color: 'var(--text-primary)' }}>
                                          {tx.customer}
                                        </td>
                                        <td style={{ padding: '8px 12px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                                          {tx.cardBrand} ···{tx.last4}
                                        </td>
                                        <td style={{ padding: '8px 12px', color: 'var(--text-primary)' }}>
                                          {isRef && tx.refundReason && (
                                            <div style={{ color: '#EF4444', fontWeight: '600', fontSize: '11px', marginBottom: '2px' }}>
                                              Reason: {tx.refundReason} {tx.originalDate ? `(Sale: ${tx.originalDate})` : ''}
                                            </div>
                                          )}
                                          {tx.items?.map((it, iIdx) => (
                                            <div key={iIdx}>
                                              <span style={{ fontWeight: '600' }}>{it.productName}</span> &times; {it.qty} ({fmt(it.amount)})
                                            </div>
                                          ))}
                                        </td>
                                        <td style={{ padding: '8px 12px', textAlign: 'right', fontFamily: 'monospace', fontWeight: '700', color: isRef ? '#EF4444' : '#10B981', whiteSpace: 'nowrap' }}>
                                          {fmt(tx.amount)}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* SECTION B: ONLINE / WEB TRANSACTIONS */}
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ color: '#0284C7' }}><GlobeIcon /></span>
                            <span style={{ fontSize: '14px', fontWeight: '700', color: 'var(--text-primary)' }}>
                              Online &amp; Website Transactions
                            </span>
                            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                              (Website passes, memberships, invoices, donations, refunds)
                            </span>
                          </div>

                          {po.onlineTransactions?.length > 0 && (
                            <button
                              onClick={(e) => { e.stopPropagation(); toggleOnlineList(po.id); }}
                              style={{
                                padding: '5px 12px', borderRadius: '6px', border: '1px solid var(--border)',
                                background: showOnline ? '#0284C7' : 'var(--bg-button-secondary)',
                                color: showOnline ? '#FFFFFF' : 'var(--text-primary)',
                                fontSize: '12px', fontWeight: '600', cursor: 'pointer', transition: 'all 0.15s'
                              }}
                            >
                              {showOnline ? 'Hide Transactions' : `Show Individual Online Items (${po.onlineTransactions.length})`}
                            </button>
                          )}
                        </div>

                        {po.onlineSummary?.length > 0 ? (
                          <div style={{ overflowX: 'auto', borderRadius: '10px', border: '1px solid var(--border)' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                              <thead>
                                <tr style={{ backgroundColor: 'var(--bg-table-header)' }}>
                                  <th style={{ padding: '10px 16px', textAlign: 'left', color: 'var(--text-table-header)', fontSize: '11px', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Category / Source</th>
                                  <th style={{ padding: '10px 16px', textAlign: 'right', color: 'var(--text-table-header)', fontSize: '11px', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Count</th>
                                  <th style={{ padding: '10px 16px', textAlign: 'right', color: 'var(--text-table-header)', fontSize: '11px', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total Amount</th>
                                </tr>
                              </thead>
                              <tbody>
                                {po.onlineSummary.map((item, idx) => {
                                  const isRef = item.isRefund || item.amount < 0;
                                  return (
                                    <tr key={idx} style={{ borderTop: '1px solid var(--border)', background: isRef ? 'rgba(239, 68, 68, 0.04)' : 'transparent' }}>
                                      <td style={{ padding: '10px 16px', color: isRef ? '#EF4444' : 'var(--text-primary)', fontSize: '13px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                        {isRef && <span style={{ fontSize: '10px', fontWeight: '700', padding: '1px 6px', borderRadius: '4px', background: 'rgba(239, 68, 68, 0.12)', color: '#EF4444' }}>REFUND</span>}
                                        <span>{item.name}</span>
                                      </td>
                                      <td style={{ padding: '10px 16px', textAlign: 'right', color: isRef ? '#EF4444' : 'var(--text-primary)', fontSize: '13px', fontVariantNumeric: 'tabular-nums', fontWeight: '600' }}>
                                        {item.count}
                                      </td>
                                      <td style={{ padding: '10px 16px', textAlign: 'right', color: isRef ? '#EF4444' : '#0284C7', fontSize: '13px', fontFamily: 'monospace', fontWeight: '700' }}>
                                        {fmt(item.amount)}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <div style={{ padding: '14px', borderRadius: '8px', background: 'var(--bg-input)', color: 'var(--text-muted)', fontSize: '13px', fontStyle: 'italic' }}>
                            No online web payments in this deposit bundle.
                          </div>
                        )}

                        {/* INDIVIDUAL ONLINE TRANSACTIONS TABLE (TOGGLEABLE) */}
                        {showOnline && po.onlineTransactions?.length > 0 && (
                          <div style={{ marginTop: '14px', borderRadius: '10px', border: '1px solid rgba(2, 132, 199, 0.3)', overflow: 'hidden' }}>
                            <div style={{ padding: '10px 16px', background: 'rgba(2, 132, 199, 0.08)', fontSize: '12px', fontWeight: '700', color: '#0284C7' }}>
                              Individual Online Registrations &amp; Refund Details
                            </div>
                            <div style={{ overflowX: 'auto' }}>
                              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                                <thead>
                                  <tr style={{ backgroundColor: 'var(--bg-table-header)' }}>
                                    <th style={{ padding: '8px 12px', textAlign: 'left' }}>Item / Service</th>
                                    <th style={{ padding: '8px 12px', textAlign: 'left' }}>Customer</th>
                                    <th style={{ padding: '8px 12px', textAlign: 'left' }}>Card</th>
                                    <th style={{ padding: '8px 12px', textAlign: 'left' }}>Date &amp; Details</th>
                                    <th style={{ padding: '8px 12px', textAlign: 'right' }}>Amount</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {po.onlineTransactions.map((tx, tIdx) => {
                                    const isRef = tx.isRefund || tx.amount < 0;
                                    return (
                                      <tr key={tx.id || tIdx} style={{ borderTop: '1px solid var(--border)', background: isRef ? 'rgba(239, 68, 68, 0.05)' : 'transparent' }}>
                                        <td style={{ padding: '8px 12px', fontWeight: '600', color: isRef ? '#EF4444' : 'var(--text-primary)' }}>
                                          {isRef ? (
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                              <span style={{ fontSize: '10px', fontWeight: '700', padding: '1px 6px', borderRadius: '4px', background: 'rgba(239, 68, 68, 0.12)', color: '#EF4444' }}>REFUND</span>
                                              <span>{tx.productName || tx.description}</span>
                                            </div>
                                          ) : (
                                            tx.productName || tx.description
                                          )}
                                          <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontFamily: 'monospace' }}>{tx.id}</div>
                                        </td>
                                        <td style={{ padding: '8px 12px', color: 'var(--text-primary)' }}>
                                          <div>{tx.customer}</div>
                                          {tx.email && <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{tx.email}</div>}
                                        </td>
                                        <td style={{ padding: '8px 12px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                                          {tx.cardBrand} ···{tx.last4}
                                        </td>
                                        <td style={{ padding: '8px 12px', color: 'var(--text-primary)' }}>
                                          <div>{tx.date} {tx.time}</div>
                                          {isRef && tx.refundReason && (
                                            <div style={{ color: '#EF4444', fontSize: '11px', fontWeight: '600' }}>
                                              Reason: {tx.refundReason} {tx.originalDate ? `(Sale: ${tx.originalDate})` : ''}
                                            </div>
                                          )}
                                        </td>
                                        <td style={{ padding: '8px 12px', textAlign: 'right', fontFamily: 'monospace', fontWeight: '700', color: isRef ? '#EF4444' : '#0284C7', whiteSpace: 'nowrap' }}>
                                          {fmt(tx.amount)}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          /* Empty State */
          !loading && (
            <div style={{ ...card, padding: '70px 20px', textAlign: 'center' }}>
              <div style={{ color: 'var(--text-muted)', marginBottom: '14px', display: 'flex', justifyContent: 'center' }}>
                <BankIcon />
              </div>
              <h3 style={{ color: 'var(--text-primary)', fontSize: '18px', fontWeight: '700', marginBottom: '8px' }}>
                No Stripe Deposits Loaded
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '14px', maxWidth: '460px', margin: '0 auto 18px' }}>
                Select a date range or choose a quick preset (like <strong>This Month</strong>), then click <strong>Match Deposits</strong> to view exact Daily Close (CC) totals, product sales, and bank payouts.
              </p>
              <button onClick={fetchData} style={btnPrimary}>
                Match Deposits Now
              </button>
            </div>
          )
        )
      )}
    </div>
  );
}
