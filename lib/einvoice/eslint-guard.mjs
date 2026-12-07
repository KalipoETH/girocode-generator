/**
 * Datenschutz-Guard für lib/einvoice/**: Der E-Rechnungs-Code darf keine Daten senden.
 * Verboten sind Netzwerk-APIs (fetch, XMLHttpRequest, navigator.sendBeacon, WebSocket,
 * EventSource) und Analytics-Importe. Einzige Ausnahme ist assets.browser.ts, das die
 * eigenen Fonts und das ICC-Profil per GET lädt (dort bleibt nur der Analytics-Import verboten).
 * Eingebunden in eslint.config.mjs; belegt durch scripts/einvoice/lint-guard.test.ts.
 */
const NETWORK_MESSAGE =
  'lib/einvoice darf keine Netzwerkzugriffe enthalten (Rechnungsdaten bleiben im Browser). Ausnahme: assets.browser.ts.';
const ANALYTICS_MESSAGE = 'lib/einvoice darf keine Analytics einbinden (keine Rechnungsdaten an Analytics).';

const restrictedImports = [
  'error',
  {
    paths: [{ name: '@vercel/analytics', message: ANALYTICS_MESSAGE }],
    patterns: [{ group: ['@vercel/analytics/*', '@vercel/speed-insights', '@vercel/speed-insights/*'], message: ANALYTICS_MESSAGE }],
  },
];

const globalObjects = ['window', 'globalThis', 'self'];
const networkGlobals = ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource'];

export const einvoiceGuard = [
  {
    files: ['lib/einvoice/**/*.{ts,tsx,js,mjs}'],
    rules: {
      'no-restricted-imports': restrictedImports,
      'no-restricted-globals': ['error', ...networkGlobals.map((name) => ({ name, message: NETWORK_MESSAGE }))],
      'no-restricted-properties': [
        'error',
        { property: 'sendBeacon', message: NETWORK_MESSAGE },
        ...globalObjects.flatMap((object) => networkGlobals.map((property) => ({ object, property, message: NETWORK_MESSAGE }))),
      ],
    },
  },
  {
    // lädt ausschließlich eigene statische Assets (Fonts, ICC) per GET ohne Rechnungsdaten
    files: ['lib/einvoice/assets.browser.ts'],
    rules: {
      'no-restricted-globals': 'off',
      'no-restricted-properties': ['error', { property: 'sendBeacon', message: NETWORK_MESSAGE }],
    },
  },
];
