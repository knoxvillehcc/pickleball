// HCC Dashboard — Next.js 16 Proxy (formerly Middleware)
// NOTE: In Next.js 16, middleware.js is deprecated -> renamed to proxy.js
// Function export must be named 'proxy' not 'middleware'

import { NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

const COOKIE_NAME = 'hcc_access';

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('CRITICAL SECURITY ERROR: JWT_SECRET environment variable is not configured.');
    }
    return new TextEncoder().encode('dev-only-local-secret-never-use-in-prod');
  }
  return new TextEncoder().encode(secret);
}

async function verifyToken(token) {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    return payload;
  } catch {
    return null;
  }
}

// ── Routes that skip auth entirely ────────────────────────────────────────────
const PUBLIC_PREFIXES = [
  '/login', '/access-denied', '/register',
  '/api/auth/login', '/api/auth/logout', '/api/health',
  // Public registration, payment & webhook endpoints
  '/api/pickleball/register', '/api/pickleball/webhook',
  '/api/pickleball/settings', '/api/pickleball/payment-link',
  '/api/indiafest/register', '/api/indiafest/settings',
  '/api/indiafest/sponsor/register', '/api/indiafest/sponsor/settings',
  '/api/led-ads/register', '/api/led-ads/settings', '/api/led-ads/upload',
  '/api/navratri/vendors/register', '/api/navratri/vendors/settings',
  '/api/stripe/webhook',
  // Navratri public routes
  '/navratri-2026',                    // Public registration page
  '/navratri-aarti',                   // Public Aarti bidding page
  '/navratri/scanner',                 // Staff scanner (has own PIN auth)
  '/navratri/pickup',                  // Staff pickup (has own PIN auth)
  '/api/navratri/verify',              // OTP verify (public)
  '/api/navratri/checkout',            // Stripe checkout (public)
  '/api/navratri/webhook',             // Stripe webhook
  '/api/navratri/events',              // Event info (public read)
  '/api/navratri/tickets',             // Ticket lookup (public)
  '/api/navratri/scanner',             // Scanner auth + validate
  '/api/navratri/pickup',              // Pickup lookup + confirm
  '/api/navratri/aarti/days',          // Public read for days & bids
  '/api/navratri/aarti/bid',           // Public bidding OTP flows
  '/privacy',                          // Privacy policy (must be public for A2P compliance)
  '/_next', '/favicon',
];

function isPublic(pathname) {
  if (pathname === '/') return true;
  return PUBLIC_PREFIXES.some(
    p => pathname === p || pathname.startsWith(p + '/') || pathname.startsWith(p + '?')
  );
}

// ── Map pathname -> page slug (for permission check) ──────────────────────────
function getPageSlug(pathname) {
  if (pathname === '/')                              return 'dashboard';
  if (pathname.startsWith('/api/dry-run'))           return 'dashboard';
  if (pathname.startsWith('/api/execute'))           return 'dashboard';
  if (pathname.startsWith('/reports/pnl'))           return 'pnl';
  if (pathname.startsWith('/api/pnl'))               return 'pnl';
  if (pathname.startsWith('/reports/monthly'))       return 'monthly';
  if (pathname.startsWith('/reports/stripe'))        return 'stripe';
  if (pathname.startsWith('/api/stripe'))            return 'stripe';
  if (pathname.startsWith('/reports'))               return 'reports';
  if (pathname.startsWith('/api/reports'))           return 'reports';
  if (pathname.startsWith('/accounting/expenses'))   return 'expenses';
  if (pathname.startsWith('/api/accounting/expenses')) return 'expenses';
  if (pathname.startsWith('/banner'))                return 'banner';
  if (pathname.startsWith('/api/banner'))            return 'banner';
  if (pathname.startsWith('/pickleball'))            return 'pickleball';
  if (pathname.startsWith('/api/pickleball'))        return 'pickleball';
  if (pathname.startsWith('/led-ads'))               return 'led_ads';
  if (pathname.startsWith('/api/led-ads'))           return 'led_ads';
  if (pathname.startsWith('/event-publisher'))       return 'event_publisher';
  if (pathname.startsWith('/api/event-publisher'))   return 'event_publisher';
  if (pathname.startsWith('/indiafest/sponsors'))    return 'sponsors';
  if (pathname.startsWith('/indiafest'))             return 'indiafest';
  if (pathname.startsWith('/api/indiafest'))         return 'indiafest';
  if (pathname.startsWith('/navratri/aarti'))        return 'navratri_aarti';
  if (pathname.startsWith('/admin/navratri-aarti'))  return 'navratri_aarti';
  if (pathname.startsWith('/api/navratri/aarti'))    return 'navratri_aarti';
  if (pathname.startsWith('/navratri/vendors'))      return 'navratri_vendors';
  if (pathname.startsWith('/api/navratri/vendors'))  return 'navratri_vendors';
  if (pathname.startsWith('/navratri'))              return 'navratri';
  if (pathname.startsWith('/api/navratri'))          return 'navratri';
  if (pathname.startsWith('/settings/users'))        return 'users';
  if (pathname.startsWith('/api/auth/users'))        return 'users';
  if (pathname.startsWith('/api/auth/activity'))     return 'users';
  if (pathname.startsWith('/settings'))              return 'settings';
  if (pathname.startsWith('/api/settings'))          return 'settings';
  if (pathname.startsWith('/api/test-connection'))   return 'settings';
  return null;
}

function hasAccess(allowedPages, slug) {
  if (!allowedPages) return false;
  let pages = [];
  try {
    pages = Array.isArray(allowedPages) ? allowedPages : JSON.parse(allowedPages);
  } catch {
    pages = [];
  }
  const isStripe = slug === 'stripe' || slug === 'bank-statement';
  return (
    pages.includes('*') ||
    pages.includes(slug) ||
    pages.includes(`${slug}:edit`) ||
    pages.includes(`${slug}:view`) ||
    (isStripe && (
      pages.includes('stripe') ||
      pages.includes('bank-statement') ||
      pages.includes('stripe:edit') ||
      pages.includes('bank-statement:edit') ||
      pages.includes('stripe:view') ||
      pages.includes('bank-statement:view')
    )) ||
    ((slug === 'navratri_vendors' || slug === 'navratri_aarti') &&
      (pages.includes('navratri') || pages.includes('navratri:edit') || pages.includes('navratri:view')))
  );
}

// ── Next.js 16: exported function MUST be named 'proxy' ──────────────────────
export async function proxy(request) {
  const { pathname } = request.nextUrl;

  if (isPublic(pathname)) return NextResponse.next();

  const token = request.cookies.get(COOKIE_NAME)?.value;

  if (!token) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Unauthorized — please log in' }, { status: 401 });
    }
    const url = new URL('/login', request.url);
    url.searchParams.set('redirect', pathname);
    return NextResponse.redirect(url);
  }

  const payload = await verifyToken(token);
  if (!payload) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Session expired' }, { status: 401 });
    }
    const url = new URL('/login', request.url);
    url.searchParams.set('expired', '1');
    return NextResponse.redirect(url);
  }

  // ── Page & API permission check ─────────────────────────────────────────────
  if (payload.role === 'super_admin') {
    const headers = new Headers(request.headers);
    headers.set('x-user-email',        payload.email || '');
    headers.set('x-user-role',         'super_admin');
    headers.set('x-user-allowed-pages', '["*"]');
    return NextResponse.next({ request: { headers } });
  }

  const slug = getPageSlug(pathname);
  if (slug && pathname !== '/') {
    const allowed = hasAccess(payload.allowedPages, slug);
    if (!allowed) {
      if (pathname.startsWith('/api/')) {
        return NextResponse.json({ error: 'Access denied to this resource' }, { status: 403 });
      }
      return NextResponse.redirect(new URL('/access-denied', request.url));
    }
  }

  const headers = new Headers(request.headers);
  headers.set('x-user-email',        payload.email || '');
  headers.set('x-user-role',         payload.role  || 'staff');
  headers.set('x-user-allowed-pages', JSON.stringify(payload.allowedPages || []));
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|privacy|.*\\.png$).*)',
  ],
};

export { proxy as middleware };
export default proxy;
