/**
 * Datenschutz-Guard für die Entwickler-API (app/api/v1/**, lib/api/**, lib/qrSvg.ts):
 * kein console.* und kein direktes process.stdout/stderr – geloggt wird nur über
 * lib/api/log.ts mit festen Feldern. Keine Analytics. Eingebunden in eslint.config.mjs;
 * belegt durch scripts/api/lint-guard.test.ts.
 */
const LOG_MESSAGE = 'API-Code darf nicht direkt loggen (keine Bodys/Inhalte). Nur lib/api/log.ts verwenden.';
const ANALYTICS_MESSAGE = 'API-Code darf keine Analytics einbinden.';

export const apiGuard = [
  {
    files: ['app/api/v1/**/*.{ts,tsx,js,mjs}', 'lib/api/**/*.{ts,tsx,js,mjs}', 'lib/qrSvg.ts'],
    rules: {
      'no-console': 'error',
      'no-restricted-properties': [
        'error',
        { object: 'process', property: 'stdout', message: LOG_MESSAGE },
        { object: 'process', property: 'stderr', message: LOG_MESSAGE },
      ],
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: '@vercel/analytics', message: ANALYTICS_MESSAGE }],
          patterns: [{ group: ['@vercel/analytics/*', '@vercel/speed-insights', '@vercel/speed-insights/*'], message: ANALYTICS_MESSAGE }],
        },
      ],
    },
  },
  {
    // der einzige Logger (feste Felder, siehe log.ts)
    files: ['lib/api/log.ts'],
    rules: { 'no-restricted-properties': 'off' },
  },
];
