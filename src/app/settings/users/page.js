'use client';
import Icon from '@/components/Icon';
import { useState, useEffect, useCallback } from 'react';

// ── HCC Pages that can be assigned ───────────────────────────────────────────
const HCC_PAGES = [
  { key: 'dashboard',       label: 'Dashboard',           desc: 'Main overview dashboard' },
  { key: 'reports',         label: 'Membership',           desc: 'Member reports & data' },
  { key: 'monthly',         label: 'Monthly Report',       desc: 'Monthly activity report' },
  { key: 'bank-statement',  label: 'Bank Statement',       desc: 'Stripe, Cash/Check, Invoices & Full Report' },
  { key: 'banner',          label: 'Banner In',            desc: 'Banner management' },
  { key: 'pickleball',      label: 'Pickleball',           desc: 'Tournament registrations' },
  { key: 'indiafest',       label: 'India Fest 2026',      desc: 'Vendor booth registrations' },
  { key: 'navratri',        label: 'Navratri 2026',        desc: 'Navratri ticketing, orders & check-in' },
  { key: 'navratri_vendors',label: 'Navratri Vendors',     desc: 'Vendor booth reservations, reports & refunds' },
  { key: 'navratri_aarti',  label: 'Daily Maha Aarti',     desc: 'Daily Maha Aarti bidding, winner management & iPad payment reconciliation' },
  { key: 'led_ads',         label: 'LED Screen Ads',       desc: 'LED advertisement registrations' },
  { key: 'event_publisher', label: 'Event Flyers & Website', desc: 'Design temple flyers, edit timings/sponsors & publish to knoxvillemandir.org' },
  { key: 'whatsapp_connect',label: 'WhatsApp Device & Broadcast', desc: 'Connect/disconnect WhatsApp QR device, manage WhatsApp groups & post announcements' },
  { key: 'expenses',        label: 'Expenses & Accounts', desc: 'Enter and manage event expenses & utility bills' },
  { key: 'settings',        label: 'Settings',             desc: 'App settings' },
];

// ── HCC P&L granular permissions ─────────────────────────────────────────────
const PNL_PERMISSIONS = [
  { key: 'pnl',                label: 'View HCC P&L',                desc: 'Access P&L page — category-level summary and totals' },
  { key: 'pnl-product-detail', label: 'View Product-Level Details',  desc: 'Expand categories to see individual product rows' },
  { key: 'pnl-invoice-detail', label: 'View Invoice-Level Details',  desc: 'Expand products to see individual invoice lines' },
  { key: 'pnl-export',         label: 'Export HCC P&L',              desc: 'Download Excel, CSV, and PDF reports' },
  { key: 'pnl-costs',          label: 'View Costs & Profit',         desc: 'See COGS, unit cost, gross profit, and margin (sensitive)' },
  { key: 'pnl-refresh',        label: 'Refresh Odoo Data',           desc: 'Trigger live sync from Odoo' },
  { key: 'pnl-settings',       label: 'Manage P&L Settings',         desc: 'Change defaults, exclusions, cache, and comparison settings' },
];

// ── Membership page restriction ───────────────────────────────────────────────
// Unlike the permissions above, this one REMOVES abilities: the user can view and search
// the Membership page but cannot export PDFs or run the Odoo sync.
const MEMBERSHIP_RESTRICTION = {
  key: 'reports-view-only',
  label: 'Membership: View & Search Only',
  desc: 'Can view and search members, but cannot export PDFs or sync from Odoo. Ignored for Full Access users.',
};

const ROLE_COLORS = {
  super_admin: { bg: 'rgba(255,153,51,0.12)', border: 'rgba(255,153,51,0.25)', text: 'var(--accent)' },
  staff:       { bg: 'rgba(139,30,63,0.12)', border: 'rgba(139,30,63,0.25)',  text: 'var(--maroon)' },
};

const C = {
  bg:     'var(--bg-primary)',
  card:   'var(--bg-card)',
  border: 'var(--border)',
  gold:   'var(--accent)',
  text:   'var(--text-primary)',
  muted:  'var(--text-secondary)',
  green:  'var(--text-success)',
  red:    'var(--text-error)',
  indigo: 'var(--accent)',
};

// ── Toast ─────────────────────────────────────────────────────────────────────
function Toast({ toast }) {
  if (!toast) return null;
  const isErr = toast.type === 'error';
  return (
    <div style={{
      position: 'fixed', top: '20px', right: '20px', zIndex: 100,
      padding: '12px 18px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '10px',
      background: isErr ? 'rgba(127,29,29,0.95)' : 'var(--bg-modal)',
      border: `1px solid ${isErr ? 'rgba(239,68,68,0.4)' : 'var(--border-modal)'}`,
      color: isErr ? 'var(--text-error)' : 'var(--text-success)', fontSize: '14px', fontWeight: '600',
      boxShadow: '0 8px 32px var(--shadow-color)',
    }}>
      {isErr ? <Icon name="alert" /> : <Icon name="check" />} {toast.msg}
    </div>
  );
}

// ── Manage Access Modal ───────────────────────────────────────────────────────
function ManageAccessModal({ targetUser, onClose, onSave, onToast }) {
  const currentPages = Array.isArray(targetUser.allowed_pages)
    ? targetUser.allowed_pages
    : (typeof targetUser.allowed_pages === 'string' ? JSON.parse(targetUser.allowed_pages) : []);

  const isAll = currentPages.includes('*');
  const [allAccess, setAllAccess] = useState(isAll);

  // Map of pageKey -> 'edit' | 'view'
  const [pageModes, setPageModes] = useState(() => {
    const modes = {};
    if (isAll) {
      HCC_PAGES.forEach(p => { modes[p.key] = 'edit'; });
    } else {
      HCC_PAGES.forEach(p => {
        if (currentPages.includes(`${p.key}:view`)) {
          modes[p.key] = 'view';
        } else if (currentPages.includes(`${p.key}:edit`) || currentPages.includes(p.key)) {
          modes[p.key] = 'edit';
        }
      });
    }
    return modes;
  });

  // Non-page permissions (e.g. pnl permissions, reports-view-only)
  const [extraPerms, setExtraPerms] = useState(() => {
    if (isAll) return [];
    return currentPages.filter(k => !HCC_PAGES.some(p => k === p.key || k === `${p.key}:edit` || k === `${p.key}:view`));
  });

  const [saving, setSaving] = useState(false);

  const togglePage = (key) => {
    setPageModes(prev => {
      const next = { ...prev };
      if (next[key]) {
        delete next[key];
      } else {
        next[key] = 'edit'; // Default to Edit when newly checked
      }
      return next;
    });
  };

  const setPageMode = (key, mode) => {
    setPageModes(prev => ({ ...prev, [key]: mode }));
  };

  const setAllPagesTo = (mode) => {
    const next = {};
    HCC_PAGES.forEach(p => { next[p.key] = mode; });
    setPageModes(next);
  };

  const clearAllPages = () => setPageModes({});

  const toggleExtra = (key) => {
    setExtraPerms(prev => prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]);
  };

  const handleSave = async () => {
    setSaving(true);
    let pages = [];
    if (allAccess) {
      pages = ['*'];
    } else {
      HCC_PAGES.forEach(p => {
        const mode = pageModes[p.key];
        if (mode === 'view') {
          pages.push(`${p.key}:view`);
        } else if (mode === 'edit') {
          pages.push(`${p.key}:edit`);
        }
      });
      pages.push(...extraPerms);
    }

    const res = await fetch(`/api/auth/users/${targetUser.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ allowedPages: pages }),
    });
    if (res.ok) {
      onToast(`Access updated for ${targetUser.email}`);
      onSave({ ...targetUser, allowed_pages: pages });
      onClose();
    } else {
      onToast('Failed to update access', 'error');
    }
    setSaving(false);
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 50, display: 'flex',
      alignItems: 'center', justifyContent: 'center',
      background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)', padding: '16px',
    }}>
      <div style={{
        background: 'var(--bg-modal)', border: `1px solid var(--border-modal)`,
        borderRadius: '14px', width: '100%', maxWidth: '580px',
        boxShadow: '0 24px 80px var(--shadow-color)', maxHeight: 'calc(100dvh - 32px)', display: 'flex', flexDirection: 'column', overflow: 'hidden',
      }}>
        {/* Header */}
        <div style={{ padding: '24px 28px 20px', borderBottom: `1px solid var(--border)`, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: '700', color: C.text }}>Manage Page Access</h2>
            <p style={{ margin: '4px 0 0', fontSize: '13px', color: C.muted }}>Configure per-page Edit vs View-Only access for <strong>{targetUser.email}</strong></p>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: C.muted, cursor: 'pointer', fontSize: '20px', padding: '0 4px' }}>✕</button>
        </div>

        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain' }}>
          {/* All Access Toggle */}
          <div style={{ padding: '20px 28px 0' }}>
            <label style={{
              display: 'flex', alignItems: 'center', gap: '14px', cursor: 'pointer',
              background: allAccess ? 'rgba(244,164,11,0.08)' : 'var(--bg-input)',
              border: `1px solid ${allAccess ? 'rgba(244,164,11,0.25)' : 'var(--border)'}`,
              borderRadius: '12px', padding: '14px 16px',
            }}>
              <input
                type="checkbox"
                checked={allAccess}
                onChange={e => {
                  setAllAccess(e.target.checked);
                  if (e.target.checked) {
                    const full = {};
                    HCC_PAGES.forEach(p => { full[p.key] = 'edit'; });
                    setPageModes(full);
                  }
                }}
                style={{ width: '18px', height: '18px', accentColor: C.gold, cursor: 'pointer' }}
              />
              <div>
                <div style={{ fontWeight: '700', fontSize: '14px', color: allAccess ? C.gold : C.text }}>
                  Full Access (Super Admin equivalent)
                </div>
                <div style={{ fontSize: '12px', color: C.muted, marginTop: '2px' }}>
                  Grant full write & edit access to all current and future pages
                </div>
              </div>
            </label>
          </div>

          {/* Individual Pages */}
          <div style={{ padding: '16px 28px', display: 'flex', flexDirection: 'column', gap: '8px', opacity: allAccess ? 0.5 : 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ fontSize: '11px', fontWeight: '700', color: C.muted, textTransform: 'uppercase', letterSpacing: '0.6px' }}>
                Individual Page Access ({Object.keys(pageModes).length}/{HCC_PAGES.length} assigned)
              </div>
              {!allAccess && (
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => setAllPagesTo('edit')}
                    style={{
                      fontSize: '11px', fontWeight: '700', padding: '3px 8px', borderRadius: '6px',
                      background: 'rgba(129,140,248,0.12)', border: '1px solid rgba(129,140,248,0.25)',
                      color: 'var(--accent)', cursor: 'pointer',
                    }}
                  >
                    All Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setAllPagesTo('view')}
                    style={{
                      fontSize: '11px', fontWeight: '700', padding: '3px 8px', borderRadius: '6px',
                      background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.25)',
                      color: '#D97706', cursor: 'pointer',
                    }}
                  >
                    All View Only
                  </button>
                  <button
                    type="button"
                    onClick={clearAllPages}
                    style={{
                      fontSize: '11px', fontWeight: '600', padding: '3px 8px', borderRadius: '6px',
                      background: 'var(--bg-input)', border: '1px solid var(--border)',
                      color: 'var(--text-muted)', cursor: 'pointer',
                    }}
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>

            {HCC_PAGES.map(page => {
              const mode = pageModes[page.key]; // 'edit' | 'view' | undefined
              const on = !!mode;
              return (
                <div key={page.key} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px',
                  background: on ? (mode === 'view' ? 'rgba(245,158,11,0.06)' : 'rgba(129,140,248,0.06)') : 'var(--bg-input)',
                  border: `1px solid ${on ? (mode === 'view' ? 'rgba(245,158,11,0.3)' : 'rgba(129,140,248,0.25)') : 'var(--border)'}`,
                  borderRadius: '10px', padding: '10px 14px', transition: 'all 0.15s',
                }}>
                  <label style={{
                    display: 'flex', alignItems: 'center', gap: '12px', flex: 1, cursor: allAccess ? 'default' : 'pointer', margin: 0,
                  }}>
                    <input
                      type="checkbox"
                      checked={on}
                      disabled={allAccess}
                      onChange={() => togglePage(page.key)}
                      style={{ width: '16px', height: '16px', accentColor: C.indigo, cursor: allAccess ? 'default' : 'pointer' }}
                    />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '13px', fontWeight: '600', color: on ? C.text : C.muted }}>{page.label}</div>
                      <div style={{ fontSize: '11px', color: C.muted }}>{page.desc}</div>
                    </div>
                  </label>

                  {on && !allAccess && (
                    <div style={{
                      display: 'inline-flex', background: 'var(--bg-card)', border: '1px solid var(--border)',
                      borderRadius: '8px', padding: '2px', gap: '2px', flexShrink: 0,
                    }}>
                      <button
                        type="button"
                        onClick={() => setPageMode(page.key, 'view')}
                        title="View Only: Can inspect records and download PDF/CSV reports. Cannot add, edit, delete, or change status."
                        style={{
                          padding: '4px 9px', borderRadius: '6px', border: 'none', fontSize: '11px',
                          fontWeight: mode === 'view' ? '700' : '500', cursor: 'pointer',
                          background: mode === 'view' ? '#F59E0B' : 'transparent',
                          color: mode === 'view' ? '#000000' : 'var(--text-secondary)',
                          display: 'flex', alignItems: 'center', gap: '4px', transition: 'all 0.15s',
                        }}
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                        View Only
                      </button>
                      <button
                        type="button"
                        onClick={() => setPageMode(page.key, 'edit')}
                        title="Edit (Full): Can add, edit, delete, refund, and manage records."
                        style={{
                          padding: '4px 9px', borderRadius: '6px', border: 'none', fontSize: '11px',
                          fontWeight: mode === 'edit' ? '700' : '500', cursor: 'pointer',
                          background: mode === 'edit' ? 'var(--accent)' : 'transparent',
                          color: mode === 'edit' ? '#FFFFFF' : 'var(--text-secondary)',
                          display: 'flex', alignItems: 'center', gap: '4px', transition: 'all 0.15s',
                        }}
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                        Edit (Full)
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* HCC P&L Permissions */}
          <div style={{ padding: '0 28px 16px', opacity: allAccess ? 0.5 : 1 }}>
            <div style={{
              fontSize: '11px', fontWeight: '700', color: 'var(--accent)',
              textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '8px',
              display: 'flex', alignItems: 'center', gap: '8px',
            }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" x2="18" y1="20" y2="10"/><line x1="12" x2="12" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="14"/><rect x="2" y="2" width="20" height="20" rx="2"/></svg>
              HCC P&L Permissions
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {PNL_PERMISSIONS.map(perm => {
                const on = extraPerms.includes(perm.key);
                const isSensitive = perm.key === 'pnl-costs' || perm.key === 'pnl-settings';
                return (
                  <label key={perm.key} style={{
                    display: 'flex', alignItems: 'center', gap: '12px', cursor: allAccess ? 'default' : 'pointer',
                    background: on ? (isSensitive ? 'rgba(245,158,11,0.08)' : 'rgba(129,140,248,0.08)') : 'var(--bg-input)',
                    border: `1px solid ${on ? (isSensitive ? 'rgba(245,158,11,0.3)' : 'rgba(129,140,248,0.25)') : 'var(--border)'}`,
                    borderRadius: '10px', padding: '10px 14px', transition: 'all 0.15s',
                  }}>
                    <input
                      type="checkbox"
                      checked={on}
                      disabled={allAccess}
                      onChange={() => toggleExtra(perm.key)}
                      style={{ width: '16px', height: '16px', accentColor: isSensitive ? '#F59E0B' : C.indigo, cursor: allAccess ? 'default' : 'pointer' }}
                    />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '13px', fontWeight: '600', color: on ? C.text : C.muted, display: 'flex', alignItems: 'center', gap: 6 }}>
                        {perm.label}
                        {isSensitive && <span style={{ fontSize: '10px', background: 'rgba(245,158,11,0.15)', color: '#D97706', padding: '1px 6px', borderRadius: '9999px', fontWeight: 700 }}>SENSITIVE</span>}
                      </div>
                      <div style={{ fontSize: '11px', color: C.muted }}>{perm.desc}</div>
                    </div>
                    {on && <span style={{ fontSize: '11px', fontWeight: '700', color: isSensitive ? '#D97706' : C.indigo, background: isSensitive ? 'rgba(245,158,11,0.12)' : 'rgba(129,140,248,0.15)', padding: '2px 8px', borderRadius: '14px' }}>✓ On</span>}
                  </label>
                );
              })}
            </div>
          </div>

          {/* Membership page restriction */}
          <div style={{ padding: '0 28px 16px', opacity: allAccess ? 0.5 : 1 }}>
            <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '8px' }}>
              Membership Page Restriction
            </div>
            {(() => {
              const perm = MEMBERSHIP_RESTRICTION;
              const on = extraPerms.includes(perm.key);
              return (
                <label style={{
                  display: 'flex', alignItems: 'center', gap: '12px', cursor: allAccess ? 'default' : 'pointer',
                  background: on ? 'rgba(245,158,11,0.08)' : 'var(--bg-input)',
                  border: `1px solid ${on ? 'rgba(245,158,11,0.3)' : 'var(--border)'}`,
                  borderRadius: '10px', padding: '10px 14px', transition: 'all 0.15s',
                }}>
                  <input
                    type="checkbox"
                    checked={on}
                    disabled={allAccess}
                    onChange={() => toggleExtra(perm.key)}
                    style={{ width: '16px', height: '16px', accentColor: '#F59E0B', cursor: allAccess ? 'default' : 'pointer' }}
                  />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '13px', fontWeight: '600', color: on ? C.text : C.muted }}>{perm.label}</div>
                    <div style={{ fontSize: '11px', color: C.muted }}>{perm.desc}</div>
                  </div>
                  {on && <span style={{ fontSize: '11px', fontWeight: '700', color: '#D97706', background: 'rgba(245,158,11,0.12)', padding: '2px 8px', borderRadius: '14px' }}>✓ On</span>}
                </label>
              );
            })()}
          </div>

        </div>
        {/* Footer */}
        <div style={{ padding: '16px 28px 24px', borderTop: `1px solid var(--border)`, display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
          <button onClick={onClose} style={btnStyle('var(--bg-button-secondary)', 'var(--border-button-secondary)', 'var(--text-button-secondary)')}>Cancel</button>
          <button onClick={handleSave} disabled={saving} style={btnStyle('var(--accent)', 'transparent', 'white', true)}>
            {saving ? 'Saving…' : 'Save Access'}
          </button>
        </div>
      </div>
    </div>
  );
}


// ── Reset PIN Modal ───────────────────────────────────────────────────────────
function ResetPinModal({ targetUser, onClose, onToast }) {
  const [pin,   setPin]   = useState('');
  const [saving,setSaving]= useState(false);

  const handleReset = async () => {
    if (pin.length !== 6 || !/^\d{6}$/.test(pin)) { onToast('PIN must be exactly 6 digits', 'error'); return; }
    setSaving(true);
    const res = await fetch(`/api/auth/users/${targetUser.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin }),
    });
    if (res.ok) { onToast('PIN reset successfully'); onClose(); }
    else        { onToast('Failed to reset PIN', 'error'); }
    setSaving(false);
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)', padding: '16px',
    }}>
      <div style={{ background: 'var(--bg-modal)', border: `1px solid var(--border-modal)`, borderRadius: '14px', padding: '20px 22px', width: '100%', maxWidth: '360px' }}>
        <h3 style={{ margin: '0 0 6px', fontSize: '18px', fontWeight: '700', color: C.text }}>Reset PIN</h3>
        <p style={{ margin: '0 0 20px', fontSize: '13px', color: C.muted }}>{targetUser.email}</p>
        <input
          type="text" inputMode="numeric" maxLength={6} value={pin}
          onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
          placeholder="New 6-digit PIN"
          style={{
            width: '100%', padding: '14px', borderRadius: '12px', marginBottom: '16px',
            background: 'var(--bg-input)', border: `1px solid var(--border)`,
            color: C.text, fontSize: '24px', textAlign: 'center', letterSpacing: '8px',
            outline: 'none', boxSizing: 'border-box',
          }}
        />
        <div style={{ display: 'flex', gap: '10px' }}>
          <button onClick={onClose} style={{ ...btnStyle('var(--bg-button-secondary)', 'var(--border-button-secondary)', 'var(--text-button-secondary)'), flex: 1 }}>Cancel</button>
          <button onClick={handleReset} disabled={saving || pin.length !== 6} style={{ ...btnStyle('var(--accent)', 'transparent', 'white', true), flex: 1, opacity: pin.length !== 6 ? 0.5 : 1 }}>
            {saving ? 'Resetting…' : 'Reset PIN'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Edit User Modal ──────────────────────────────────────────────────────────
function EditUserModal({ targetUser, onClose, onSave, onToast }) {
  const [name,  setName]  = useState(targetUser.name || '');
  const [email, setEmail] = useState(targetUser.email || '');
  const [role,  setRole]  = useState(targetUser.role || 'staff');
  const [saving,setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!email.includes('@')) { onToast('Enter a valid email address', 'error'); return; }
    setSaving(true);
    
    try {
      const res = await fetch(`/api/auth/users/${targetUser.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, role }),
      });
      const data = await res.json();
      if (res.ok) {
        onToast('User details updated successfully');
        onSave(data.user);
        onClose();
      } else {
        onToast(data.error || 'Failed to update details', 'error');
      }
    } catch (err) {
      onToast('Network error updating details', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)', padding: '16px',
    }}>
      <div style={{ background: 'var(--bg-modal)', border: `1px solid var(--border-modal)`, borderRadius: '14px', width: '100%', maxWidth: '400px' }}>
        <div style={{ padding: '24px 28px 20px', borderBottom: `1px solid var(--border)`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0, fontSize: '18px', fontWeight: '700', color: C.text }}>Edit User Details</h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: C.muted, cursor: 'pointer', fontSize: '20px' }}>✕</button>
        </div>

        <form onSubmit={handleSave} style={{ padding: '20px 28px 24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={labelStyle}>Name</label>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. John Doe" required style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>Email Address</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="user@example.com" required style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>Role</label>
            <select value={role} onChange={e => setRole(e.target.value)} style={{ ...inputStyle, cursor: 'pointer' }}>
              <option value="staff">Staff</option>
              <option value="super_admin">Super Admin</option>
            </select>
          </div>

          <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
            <button type="button" onClick={onClose} style={{ ...btnStyle('var(--bg-button-secondary)', 'var(--border-button-secondary)', 'var(--text-button-secondary)'), flex: 1 }}>Cancel</button>
            <button type="submit" disabled={saving || !name || !email} style={{ ...btnStyle('var(--accent)', 'transparent', 'white', true), flex: 1, opacity: (!name || !email) ? 0.5 : 1 }}>
              {saving ? 'Save Changes' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Add User Modal ────────────────────────────────────────────────────────────
function AddUserModal({ onClose, onCreated, onToast }) {
  const [form, setForm] = useState({ email: '', pin: '', name: '', role: 'staff' });
  const [saving, setSaving] = useState(false);
  const [allAccess, setAllAccess] = useState(false);
  const [pageModes, setPageModes] = useState({});

  const togglePage = (key) => {
    setPageModes(prev => {
      const next = { ...prev };
      if (next[key]) delete next[key];
      else next[key] = 'edit';
      return next;
    });
  };

  const setPageMode = (key, mode) => {
    setPageModes(prev => ({ ...prev, [key]: mode }));
  };

  const setAllPagesTo = (mode) => {
    const next = {};
    HCC_PAGES.forEach(p => { next[p.key] = mode; });
    setPageModes(next);
  };

  const clearAllPages = () => setPageModes({});

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(form.pin)) { onToast('PIN must be 6 digits', 'error'); return; }
    setSaving(true);

    let allowedPages = [];
    if (allAccess) {
      allowedPages = ['*'];
    } else {
      HCC_PAGES.forEach(p => {
        const mode = pageModes[p.key];
        if (mode === 'view') allowedPages.push(`${p.key}:view`);
        else if (mode === 'edit') allowedPages.push(`${p.key}:edit`);
      });
    }

    const res = await fetch('/api/auth/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, allowedPages }),
    });
    const data = await res.json();
    if (res.ok) { onToast('User created'); onCreated(data.user); onClose(); }
    else        { onToast(data.error || 'Failed to create user', 'error'); }
    setSaving(false);
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)', padding: '16px',
    }}>
      <div style={{ background: 'var(--bg-modal)', border: `1px solid var(--border-modal)`, borderRadius: '14px', width: '100%', maxWidth: '520px', maxHeight: '90vh', overflowY: 'auto' }}>
        <div style={{ padding: '24px 28px 20px', borderBottom: `1px solid var(--border)`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: '700', color: C.text }}>Add New User</h2>
            <p style={{ margin: '4px 0 0', fontSize: '13px', color: C.muted }}>Assign staff credentials and per-page permissions</p>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: C.muted, cursor: 'pointer', fontSize: '20px' }}>✕</button>
        </div>

        <form onSubmit={handleCreate} style={{ padding: '20px 28px 24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={labelStyle}>Name</label>
            <input value={form.name} onChange={e => setForm(f => ({...f, name: e.target.value}))} placeholder="e.g. Sarah Jones" required style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>Email</label>
            <input type="email" value={form.email} onChange={e => setForm(f => ({...f, email: e.target.value}))} placeholder="user@example.com" required style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>PIN (6 digits)</label>
            <input type="text" inputMode="numeric" maxLength={6} value={form.pin}
              onChange={e => setForm(f => ({...f, pin: e.target.value.replace(/\D/g,'').slice(0,6)}))}
              placeholder="123456" required style={{ ...inputStyle, textAlign: 'center', letterSpacing: '6px', fontSize: '20px' }} />
          </div>
          <div>
            <label style={labelStyle}>Role</label>
            <select value={form.role} onChange={e => setForm(f => ({...f, role: e.target.value}))} style={{ ...inputStyle, cursor: 'pointer' }}>
              <option value="staff">Staff (Custom Page Permissions)</option>
              <option value="super_admin">Super Admin (Full Access to Everything)</option>
            </select>
          </div>

          {/* Page Access */}
          <div>
            <label style={labelStyle}>Page Access</label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer',
              background: allAccess ? 'rgba(244,164,11,0.08)' : 'var(--bg-input)',
              border: `1px solid ${allAccess ? 'rgba(244,164,11,0.25)' : 'var(--border)'}`,
              borderRadius: '10px', padding: '10px 12px', marginBottom: '8px' }}>
              <input type="checkbox" checked={allAccess} onChange={e => {
                setAllAccess(e.target.checked);
                if (e.target.checked) {
                  const full = {};
                  HCC_PAGES.forEach(p => { full[p.key] = 'edit'; });
                  setPageModes(full);
                }
              }}
                style={{ width:'16px',height:'16px',accentColor:C.gold,cursor:'pointer' }} />
              <span style={{ fontSize: '13px', fontWeight: '700', color: allAccess ? C.gold : C.muted }}><Icon name="crown" /> All pages (Full Access)</span>
            </label>

            {!allAccess && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px', marginBottom: '8px' }}>
                <button
                  type="button"
                  onClick={() => setAllPagesTo('edit')}
                  style={{
                    fontSize: '11px', fontWeight: '700', padding: '3px 8px', borderRadius: '6px',
                    background: 'rgba(129,140,248,0.12)', border: '1px solid rgba(129,140,248,0.25)',
                    color: 'var(--accent)', cursor: 'pointer',
                  }}
                >
                  All Edit
                </button>
                <button
                  type="button"
                  onClick={() => setAllPagesTo('view')}
                  style={{
                    fontSize: '11px', fontWeight: '700', padding: '3px 8px', borderRadius: '6px',
                    background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.25)',
                    color: '#D97706', cursor: 'pointer',
                  }}
                >
                  All View Only
                </button>
                <button
                  type="button"
                  onClick={clearAllPages}
                  style={{
                    fontSize: '11px', fontWeight: '600', padding: '3px 8px', borderRadius: '6px',
                    background: 'var(--bg-input)', border: '1px solid var(--border)',
                    color: 'var(--text-muted)', cursor: 'pointer',
                  }}
                >
                  Clear
                </button>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', opacity: allAccess ? 0.5 : 1 }}>
              {HCC_PAGES.map(page => {
                const mode = pageModes[page.key];
                const on = !!mode;
                return (
                  <div key={page.key} style={{
                    display:'flex',alignItems:'center',justifyContent:'space-between',gap:'10px',
                    background: on ? (mode === 'view' ? 'rgba(245,158,11,0.06)' : 'rgba(129,140,248,0.08)') : 'var(--bg-input)',
                    border:`1px solid ${on ? (mode === 'view' ? 'rgba(245,158,11,0.3)' : 'rgba(129,140,248,0.2)') : 'var(--border)'}`,
                    borderRadius:'8px',padding:'8px 12px'
                  }}>
                    <label style={{ display:'flex',alignItems:'center',gap:'10px',flex:1,cursor:allAccess?'default':'pointer',margin:0 }}>
                      <input type="checkbox" checked={on} disabled={allAccess} onChange={() => togglePage(page.key)}
                        style={{ width:'15px',height:'15px',accentColor:C.indigo,cursor:allAccess?'default':'pointer' }} />
                      <span style={{ fontSize:'13px',fontWeight:'600',color:on?C.text:C.muted }}>{page.label}</span>
                    </label>

                    {on && !allAccess && (
                      <div style={{
                        display: 'inline-flex', background: 'var(--bg-card)', border: '1px solid var(--border)',
                        borderRadius: '6px', padding: '1px', gap: '2px', flexShrink: 0,
                      }}>
                        <button
                          type="button"
                          onClick={() => setPageMode(page.key, 'view')}
                          style={{
                            padding: '3px 8px', borderRadius: '5px', border: 'none', fontSize: '10px',
                            fontWeight: mode === 'view' ? '700' : '500', cursor: 'pointer',
                            background: mode === 'view' ? '#F59E0B' : 'transparent',
                            color: mode === 'view' ? '#000000' : 'var(--text-secondary)',
                            display: 'flex', alignItems: 'center', gap: '3px',
                          }}
                        >
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() => setPageMode(page.key, 'edit')}
                          style={{
                            padding: '3px 8px', borderRadius: '5px', border: 'none', fontSize: '10px',
                            fontWeight: mode === 'edit' ? '700' : '500', cursor: 'pointer',
                            background: mode === 'edit' ? 'var(--accent)' : 'transparent',
                            color: mode === 'edit' ? '#FFFFFF' : 'var(--text-secondary)',
                            display: 'flex', alignItems: 'center', gap: '3px',
                          }}
                        >
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                          Edit
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', paddingTop: '4px' }}>
            <button type="button" onClick={onClose} style={{ ...btnStyle('var(--bg-button-secondary)', 'var(--border-button-secondary)', 'var(--text-button-secondary)'), flex: 1 }}>Cancel</button>
            <button type="submit" disabled={saving} style={{ ...btnStyle('var(--accent)', 'transparent', 'white', true), flex: 1 }}>
              {saving ? 'Creating…' : '+ Create User'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}


// ── Shared style helpers ──────────────────────────────────────────────────────
const labelStyle = { display: 'block', fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.6px', marginBottom: '6px' };
const inputStyle = { width: '100%', padding: '12px 14px', borderRadius: '10px', background: 'var(--bg-input)', border: `1px solid var(--border)`, color: 'var(--text-primary)', fontSize: '14px', outline: 'none', boxSizing: 'border-box', fontFamily: 'var(--font-sans)' };
function btnStyle(bg, borderColor, color, bold = false) {
  return { padding: '11px 20px', borderRadius: '10px', border: `1px solid ${borderColor}`, background: bg, color, fontSize: '13px', fontWeight: bold ? '800' : '600', cursor: 'pointer', fontFamily: 'var(--font-sans)', transition: 'all 0.15s' };
}

// ── Main Users Page ───────────────────────────────────────────────────────────
export default function UsersPage() {
  const [users,        setUsers]        = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [toast,        setToast]        = useState(null);
  const [showAdd,      setShowAdd]      = useState(false);
  const [managingUser, setManagingUser] = useState(null);
  const [resetPinUser, setResetPinUser] = useState(null);
  const [editingUser, setEditingUser] = useState(null);
  const [me,           setMe]           = useState(null);

  const showToast = (msg, type = 'success') => { setToast({ msg, type }); setTimeout(() => setToast(null), 3500); };

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    const res = await fetch('/api/auth/users');
    if (res.ok) { const d = await res.json(); setUsers(d.users || []); }
    setLoading(false);
  }, []);
  // Tabs: 'users' | 'activity'
  const [activeTab,    setActiveTab]    = useState('users');
  const [activity,     setActivity]     = useState([]);
  const [actLoading,   setActLoading]   = useState(false);
  const [actSearch,    setActSearch]    = useState('');
  const [actLimit,     setActLimit]     = useState('100');
  const [tableMissing, setTableMissing] = useState(false);

  const fetchActivity = useCallback(async () => {
    setActLoading(true);
    try {
      const params = new URLSearchParams({ limit: actLimit, search: actSearch });
      const res = await fetch('/api/auth/activity?' + params.toString());
      if (res.ok) {
        const d = await res.json();
        setActivity(d.activity || []);
        setTableMissing(!!d.tableMissing);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setActLoading(false);
    }
  }, [actLimit, actSearch]);

  useEffect(() => {
    fetch('/api/auth/me').then(r => r.json()).then(d => setMe(d.user)).catch(() => {});
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    if (activeTab === 'activity') {
      fetchActivity();
    }
  }, [activeTab, fetchActivity]);

  const handleDelete = async (user) => {
    if (!confirm(`Delete ${user.email}? This cannot be undone.`)) return;
    const res = await fetch(`/api/auth/users/${user.id}`, { method: 'DELETE' });
    if (res.ok) { showToast('User deleted'); setUsers(u => u.filter(x => x.id !== user.id)); }
    else        { const d = await res.json(); showToast(d.error || 'Delete failed', 'error'); }
  };

  const handleToggleActive = async (user) => {
    const res = await fetch(`/api/auth/users/${user.id}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: !user.active }),
    });
    if (res.ok) {
      setUsers(us => us.map(u => u.id === user.id ? { ...u, active: !u.active } : u));
      showToast(`User ${!user.active ? 'activated' : 'deactivated'}`);
    }
  };

  const isSA = me?.role === 'super_admin';

  return (
    <div style={{ fontFamily: 'var(--font-sans)' }}>
      <Toast toast={toast} />

      {showAdd      && <AddUserModal onClose={() => setShowAdd(false)} onCreated={u => setUsers(us => [...us, u])} onToast={showToast} />}
      {editingUser  && <EditUserModal targetUser={editingUser} onClose={() => setEditingUser(null)} onSave={updated => setUsers(us => us.map(u => u.id === updated.id ? updated : u))} onToast={showToast} />}
      {managingUser && <ManageAccessModal targetUser={managingUser} onClose={() => setManagingUser(null)} onSave={updated => setUsers(us => us.map(u => u.id === updated.id ? updated : u))} onToast={showToast} />}
      {resetPinUser && <ResetPinModal targetUser={resetPinUser} onClose={() => setResetPinUser(null)} onToast={showToast} />}

      {/* Page Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '28px', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{ width: '44px', height: '44px', borderRadius: '14px', background: 'var(--accent-glow)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px' }}><Icon name="users" /></div>
          <div>
            <h1 style={{ margin: 0, fontSize: '22px', fontWeight: '700', color: 'var(--text-primary)', letterSpacing: '-0.5px' }}>User Management</h1>
            <p style={{ margin: '2px 0 0', fontSize: '13px', color: C.muted, fontWeight: '500' }}>{users.length} user{users.length !== 1 ? 's' : ''} registered</p>
          </div>
        </div>
        {isSA && (
          <button onClick={() => setShowAdd(true)} style={{
            display: 'flex', alignItems: 'center', gap: '8px', padding: '11px 20px', borderRadius: '12px', border: 'none', cursor: 'pointer',
            background: 'var(--accent)', color: 'white', fontSize: '14px', fontWeight: '700', fontFamily: 'inherit',
            boxShadow: '0 4px 12px var(--accent-glow)',
          }}>
            + Add User
          </button>
        )}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '8px', borderBottom: '1px solid var(--border)', marginBottom: '24px' }}>
        <button
          onClick={() => setActiveTab('users')}
          style={{
            padding: '12px 20px',
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'users' ? '2.5px solid var(--accent)' : '2.5px solid transparent',
            color: activeTab === 'users' ? 'var(--text-primary)' : 'var(--text-secondary)',
            fontWeight: '700',
            fontSize: '14px',
            cursor: 'pointer',
            transition: 'all 0.15s',
          }}
        >
          Active Users
        </button>
        <button
          onClick={() => setActiveTab('activity')}
          style={{
            padding: '12px 20px',
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'activity' ? '2.5px solid var(--accent)' : '2.5px solid transparent',
            color: activeTab === 'activity' ? 'var(--text-primary)' : 'var(--text-secondary)',
            fontWeight: '700',
            fontSize: '14px',
            cursor: 'pointer',
            transition: 'all 0.15s',
          }}
        >
          Login Activity Logs
        </button>
      </div>

      {activeTab === 'users' ? (
        /* Users Table */
        loading ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '200px', color: C.muted }}>
            <div style={{ width: '28px', height: '28px', border: '2px solid var(--accent)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }}/>
          </div>
        ) : (
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: '14px', overflow: 'hidden', boxShadow: 'var(--shadow)' }}>
            <div className="table-responsive">
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
              <thead>
                <tr style={{ backgroundColor: 'var(--bg-table-header)', borderBottom: `1px solid ${C.border}` }}>
                  {['User', 'Role', 'Page Access', 'Status', 'Joined', isSA ? 'Actions' : ''].map((h, i) => (
                    <th key={i} style={{ padding: '16px 20px', textAlign: i >= 4 ? 'center' : 'left', fontSize: '11px', fontWeight: '700', color: 'var(--text-table-header)', textTransform: 'uppercase', letterSpacing: '1px', whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {users.map(u => {
                  const roleColor = ROLE_COLORS[u.role] || ROLE_COLORS.staff;
                  const pages = Array.isArray(u.allowed_pages) ? u.allowed_pages : (typeof u.allowed_pages === 'string' ? JSON.parse(u.allowed_pages) : []);
                  const isFullAccess = pages.includes('*');
                  return (
                    <tr key={u.id} style={{ borderBottom: `1px solid var(--border-table)`, transition: 'background 0.15s' }}
                      onMouseEnter={e => e.currentTarget.style.background = 'var(--accent-glow)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                      {/* User */}
                      <td style={{ padding: '16px 20px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'var(--accent-glow)', border: '1.5px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px', fontWeight: '700', color: 'var(--accent)', flexShrink: 0 }}>
                            {(u.name || u.email)[0].toUpperCase()}
                          </div>
                          <div>
                            <div style={{ fontWeight: '700', color: 'var(--text-primary)' }}>{u.name || '—'}</div>
                            <div style={{ fontSize: '12px', color: C.muted, fontWeight: '500' }}>{u.email}</div>
                          </div>
                        </div>
                      </td>
                      {/* Role */}
                      <td style={{ padding: '16px 20px' }}>
                        <span style={{ display: 'inline-block', padding: '4px 10px', borderRadius: '14px', fontSize: '12px', fontWeight: '700', background: roleColor.bg, border: `1px solid ${roleColor.border}`, color: roleColor.text }}>
                          {u.role === 'super_admin' ? 'Super Admin' : 'Staff'}
                        </span>
                      </td>
                      {/* Pages */}
                      <td style={{ padding: '16px 20px', maxWidth: '260px' }}>
                        {isFullAccess ? (
                          <span style={{
                            display: 'inline-flex', alignItems: 'center', gap: '6px',
                            fontSize: '12px', fontWeight: '700', color: C.gold,
                            background: 'rgba(244,164,11,0.12)', padding: '4px 10px', borderRadius: '12px',
                            border: '1px solid rgba(244,164,11,0.25)',
                          }}>
                            <Icon name="crown" /> All Pages (Full Admin)
                          </span>
                        ) : (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                            {pages.length === 0 ? (
                              <span style={{ fontSize: '12px', color: C.muted }}>No access</span>
                            ) : pages.map(pk => {
                              const isView = pk.endsWith(':view');
                              const cleanKey = pk.replace(/:(view|edit)$/, '');
                              const page = HCC_PAGES.find(p => p.key === cleanKey) ||
                                           PNL_PERMISSIONS.find(p => p.key === cleanKey) ||
                                           (cleanKey === MEMBERSHIP_RESTRICTION.key ? MEMBERSHIP_RESTRICTION : null);
                              const label = page?.label || cleanKey;

                              if (isView) {
                                return (
                                  <span key={pk} style={{
                                    display: 'inline-flex', alignItems: 'center', gap: '4px',
                                    fontSize: '11px', fontWeight: '600', padding: '2px 8px', borderRadius: '14px',
                                    background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.3)', color: '#D97706',
                                  }}>
                                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                                    {label} · View Only
                                  </span>
                                );
                              }

                              return (
                                <span key={pk} style={{
                                  display: 'inline-flex', alignItems: 'center', gap: '4px',
                                  fontSize: '11px', fontWeight: '600', padding: '2px 8px', borderRadius: '14px',
                                  background: 'rgba(129,140,248,0.12)', border: '1px solid rgba(129,140,248,0.2)', color: C.indigo,
                                }}>
                                  {label}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </td>
                      {/* Status */}
                      <td style={{ padding: '16px 20px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <div style={{ width: '7px', height: '7px', borderRadius: '50%', background: u.active ? C.green : 'var(--text-muted)', boxShadow: u.active ? `0 0 6px ${C.green}` : 'none' }}/>
                          <span style={{ fontSize: '13px', color: u.active ? C.green : 'var(--text-muted)', fontWeight: '600' }}>{u.active ? 'Active' : 'Inactive'}</span>
                        </div>
                      </td>
                      {/* Joined */}
                      <td style={{ padding: '16px 20px', textAlign: 'center', fontSize: '12px', color: 'var(--text-muted)' }}>
                        {new Date(u.created_at).toLocaleDateString()}
                      </td>
                      {/* Actions */}
                      {isSA && (
                        <td style={{ padding: '16px 20px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                            <ActionBtn onClick={() => setEditingUser(u)} color="var(--text-primary)" bg="var(--bg-button-secondary)" label="Edit" />
                            <ActionBtn onClick={() => setManagingUser(u)} color="var(--accent)" bg="rgba(129,140,248,0.08)" label="Access" />
                            <ActionBtn onClick={() => setResetPinUser(u)} color="var(--text-secondary)" bg="var(--bg-button-secondary)" label="PIN" />
                            {u.role !== 'super_admin' && (
                              <ActionBtn onClick={() => handleToggleActive(u)} color={u.active ? '#D97706' : C.green} bg={u.active ? 'rgba(245,158,11,0.1)' : 'rgba(16,185,129,0.1)'} label={u.active ? 'Disable' : '▶ Enable'} />
                            )}
                            {String(u.id) !== String(me?.id) && u.role !== 'super_admin' && (
                              <ActionBtn onClick={() => handleDelete(u)} color="#FC8181" bg="rgba(239,68,68,0.1)" label="Delete" />
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
            {users.length === 0 && (
              <div style={{ padding: '60px', textAlign: 'center', color: C.muted }}>No users yet. Click + Add User to create one.</div>
            )}
          </div>
        )
      ) : (
        /* Activity Logs UI */
        tableMissing ? (
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: '14px', padding: '40px 28px', textAlign: 'center' }}>
            <h3 style={{ margin: 0, color: 'var(--text-primary)', fontSize: '18px' }}><Icon name="alert" />Setup Required</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px', margin: '10px 0 20px', lineHeight: '1.6' }}>
              The activity logging table `hcc_login_activity` does not exist in your database yet. Run this script in your Supabase SQL Editor:
            </p>
            <pre style={{
              background: 'var(--bg-input)', padding: '16px', borderRadius: '10px',
              border: '1px solid var(--border)', fontSize: '12px', fontFamily: 'monospace',
              color: 'var(--text-muted)', textAlign: 'left', overflowX: 'auto', whiteSpace: 'pre',
            }}>
{`CREATE TABLE IF NOT EXISTS public.hcc_login_activity (
  id          BIGSERIAL    PRIMARY KEY,
  email       TEXT         NOT NULL,
  name        TEXT         NOT NULL,
  status      TEXT         NOT NULL CHECK (status IN ('success', 'failed')),
  reason      TEXT         NOT NULL DEFAULT '',
  ip_address  TEXT         NOT NULL,
  user_agent  TEXT         NOT NULL,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_login_activity_email ON public.hcc_login_activity(email);
CREATE INDEX IF NOT EXISTS idx_login_activity_status ON public.hcc_login_activity(status);
CREATE INDEX IF NOT EXISTS idx_login_activity_created_at ON public.hcc_login_activity(created_at DESC);

ALTER TABLE public.hcc_login_activity ENABLE ROW LEVEL SECURITY;`}
            </pre>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Filters */}
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                type="text"
                placeholder="Search email, name, IP, status..."
                value={actSearch}
                onChange={e => setActSearch(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && fetchActivity()}
                style={{ ...inputStyle, flex: 1, minWidth: '200px' }}
              />
              <select
                value={actLimit}
                onChange={e => setActLimit(e.target.value)}
                style={{ ...inputStyle, width: '120px', cursor: 'pointer' }}
              >
                <option value="50">Last 50</option>
                <option value="100">Last 100</option>
                <option value="250">Last 250</option>
                <option value="500">Last 500</option>
              </select>
              <button
                onClick={fetchActivity}
                disabled={actLoading}
                style={{ ...btnStyle('var(--accent)', 'transparent', 'white', true) }}
              >
                {actLoading ? 'Loading...' : 'Refresh'}
              </button>
            </div>

            {/* Table */}
            <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: '14px', overflow: 'hidden' }}>
              <div className="table-responsive">
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ backgroundColor: 'var(--bg-table-header)', borderBottom: `1px solid ${C.border}` }}>
                      {['User / Email', 'Status', 'IP Address', 'Details', 'Time'].map((h, i) => (
                        <th key={i} style={{ padding: '14px 20px', textAlign: 'left', fontSize: '11px', fontWeight: '700', color: 'var(--text-table-header)', textTransform: 'uppercase', letterSpacing: '1px', whiteSpace: 'nowrap' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {activity.map((row) => {
                      const isSuccess = row.status === 'success';
                      return (
                        <tr key={row.id} style={{ borderBottom: `1px solid var(--border-table)` }}>
                          <td style={{ padding: '14px 20px' }}>
                            <div style={{ fontWeight: '700', color: 'var(--text-primary)' }}>{row.name || '—'}</div>
                            <div style={{ fontSize: '12px', color: C.muted }}>{row.email}</div>
                          </td>
                          <td style={{ padding: '14px 20px' }}>
                            <span style={{
                              display: 'inline-block', padding: '3px 8px', borderRadius: '12px', fontSize: '11px', fontWeight: '700',
                              backgroundColor: isSuccess ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)',
                              color: isSuccess ? 'var(--text-success)' : 'var(--text-error)',
                              border: `1px solid ${isSuccess ? 'rgba(16,185,129,0.25)' : 'rgba(239,68,68,0.25)'}`
                            }}>
                              {isSuccess ? 'SUCCESS' : `FAILED (${row.reason || 'unknown'})`}
                            </span>
                          </td>
                          <td style={{ padding: '14px 20px', fontFamily: 'monospace', color: 'var(--text-secondary)' }}>
                            {row.ip_address}
                          </td>
                          <td style={{ padding: '14px 20px', color: C.muted, fontSize: '12px', maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={row.user_agent}>
                            {row.user_agent}
                          </td>
                          <td style={{ padding: '14px 20px', color: 'var(--text-muted)' }}>
                            {new Date(row.created_at).toLocaleString()}
                          </td>
                        </tr>
                      );
                    })}
                    {activity.length === 0 && !actLoading && (
                      <tr><td colSpan={5} style={{ padding: '60px', textAlign: 'center', color: C.muted }}>No login activity records found.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )
      )}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } } @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800;900&display=swap');`}</style>
    </div>
  );
}

function ActionBtn({ onClick, color, bg, label }) {
  return (
    <button onClick={onClick} style={{
      padding: '6px 12px', borderRadius: '8px', border: `1px solid var(--border)`,
      background: bg, color, fontSize: '12px', fontWeight: '700', cursor: 'pointer', fontFamily: 'var(--font-sans)',
      whiteSpace: 'nowrap', transition: 'all 0.15s',
    }}>{label}</button>
  );
}
