/** @type {import('next').NextConfig} */
const nextConfig = {
  // ── Required for Docker / Digital Ocean deployment ────────────────────────
  // Produces a self-contained build in .next/standalone that runs with: node server.js
  output: 'standalone',
  serverExternalPackages: ['@whiskeysockets/baileys', 'pino', 'sharp'],

  // ── Security headers ──────────────────────────────────────────────────────
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options',    value: 'nosniff' },
          { key: 'X-Frame-Options',            value: 'DENY' },
          { key: 'X-XSS-Protection',           value: '1; mode=block' },
          { key: 'Referrer-Policy',            value: 'strict-origin-when-cross-origin' },
          { key: 'Strict-Transport-Security',  value: 'max-age=63072000; includeSubDomains; preload' },
          { key: 'Permissions-Policy',         value: 'camera=(self), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
