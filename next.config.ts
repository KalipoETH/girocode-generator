import type { NextConfig } from "next";

const banks = [
  'sparkasse',
  'volksbank',
  'deutsche-bank',
  'commerzbank',
  'ing',
  'dkb',
  'postbank',
  'targobank',
  'n26',
  'comdirect',
];

const bankRedirects = banks.flatMap((bank) =>
  ['en', 'fr', 'es'].map((locale) => ({
    source: `/${locale}/${bank}`,
    destination: `/${bank}`,
    permanent: true,
  }))
);

const itIrrelevantBanks = [
  'sparkasse',
  'volksbank',
  'deutsche-bank',
  'commerzbank',
  'ing',
  'dkb',
  'postbank',
  'targobank',
  'n26',
  'comdirect',
  'hamburger-sparkasse',
  'berliner-sparkasse',
  'sparkasse-koeln-bonn',
  'ostsaechsische-sparkasse',
  'kreissparkasse',
  'volksbank-raiffeisenbank',
  'stadtsparkasse',
  'hypovereinsbank',
  'santander',
  'bawag',
  'volksbank-oesterreich',
  'hypo-oesterreich',
  'oberbank',
  'bks-bank',
  'bank-austria',
  'raiffeisen-oesterreich',
  'zuercher-kantonalbank',
  'credit-suisse-ubs',
  'cantonal-banks',
  'ing-diba',
];

const itBankRedirects = itIrrelevantBanks.map((bank) => ({
  source: `/it/${bank}`,
  destination: bank === 'ing-diba' ? '/ing' : `/${bank}`,
  permanent: true,
}));

const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(self), microphone=(), geolocation=(), payment=()',
  },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload',
  },
  { key: 'X-DNS-Prefetch-Control', value: 'on' },
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://api.producthunt.com",
      "font-src 'self'",
      "connect-src 'self' https://api.resend.com",
      "media-src 'self'",
      "worker-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; '),
  },
];

// /e-rechnung-erstellen: Die Rechnung entsteht im Browser. connect-src erlaubt dort nur die
// eigene Herkunft (Chunks, Fonts, ICC, Vercel-Statistik unter /_vercel), keinen fremden Host.
// Gilt für den direkten Seitenaufruf; bei einer Navigation innerhalb der App bleibt die CSP
// des zuerst geladenen Dokuments aktiv.
const einvoiceCsp = securityHeaders
  .filter((h) => h.key === 'Content-Security-Policy')
  .map((h) => ({ key: h.key, value: h.value.replace(/connect-src [^;]+/, "connect-src 'self'") }));

// Entwickler-API (lib/api): öffentlich nur unter api.girocodegenerator.com/v1/*. Dort wird alles
// außer /v1/* und /openapi.json auf die 404-Route der API umgeleitet. Auf der Hauptdomain liefern
// die Pfade /api/v1/* in Produktion 404 (Host-Prüfung in lib/api/privacy.ts).
const API_HOST = { type: 'host' as const, value: 'api.girocodegenerator.com' };

const nextConfig: NextConfig = {
  typescript: { ignoreBuildErrors: true },

  // Fonts und ICC-Profil für die serverseitige PDF-/GiroCode-Erzeugung der API mitbündeln
  outputFileTracingIncludes: {
    '/api/v1/**': ['./lib/einvoice/assets/*.ttf', './lib/einvoice/assets/*.icc'],
  },

  // Remove X-Powered-By header to reduce response size & avoid fingerprinting
  poweredByHeader: false,

  // Brotli/gzip compression for all responses
  compress: true,

  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'api.producthunt.com',
        pathname: '/widgets/**',
      },
    ],
    // Serve AVIF first (smaller), fall back to WebP
    formats: ['image/avif', 'image/webp'],
    // Cache optimised images for 1 year on Vercel Edge
    minimumCacheTTL: 31536000,
  },

  // Tree-shake heavy packages so only used exports are bundled
  experimental: {
    optimizePackageImports: [
      '@pdfme/ui',
      '@pdfme/generator',
      '@pdfme/schemas',
      '@pdfme/common',
      'pdf-lib',
      'qrcode',
      'jszip',
    ],
  },

  async headers() {
    return [
      // Security headers for every route
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
      // Strengere CSP für das E-Rechnungs-Formular (späterer Eintrag überschreibt denselben Header)
      {
        source: '/e-rechnung-erstellen',
        headers: einvoiceCsp,
      },
      // Long-lived immutable cache for hashed static assets
      {
        source: '/:all*(svg|jpg|jpeg|png|gif|ico|css|js)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      // Service Worker: kein Cache, damit Updates sofort ankommen
      {
        source: '/sw.js',
        headers: [
          { key: 'Content-Type', value: 'application/javascript' },
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
      // Web App Manifest
      {
        source: '/manifest.json',
        headers: [
          { key: 'Content-Type', value: 'application/manifest+json' },
          { key: 'Cache-Control', value: 'public, max-age=86400' },
        ],
      },
    ];
  },

  async redirects() {
    return [
      // www → non-www (canonical domain)
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www.girocodegenerator.com' }],
        destination: 'https://girocodegenerator.com/:path*',
        permanent: true,
      },
      // /ing-diba → /ing (308 Permanent Redirect)
      {
        source: '/ing-diba',
        destination: '/ing',
        permanent: true,
      },
      ...bankRedirects,
      ...itBankRedirects,
    ];
  },

  async rewrites() {
    return {
      beforeFiles: [
        { source: '/v1/:path*', has: [API_HOST], destination: '/api/v1/:path*' },
        { source: '/openapi.json', has: [API_HOST], destination: '/api/v1/openapi.json' },
        { source: '/:path((?!v1(?:/|$)|openapi\\.json$|api/v1(?:/|$)).*)', has: [API_HOST], destination: '/api/v1/not-found' },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
