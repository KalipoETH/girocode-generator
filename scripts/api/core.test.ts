/**
 * Unit-Tests der API-Bausteine ohne Server: Host-Prüfung (Produktion/Preview), Schlüssel,
 * Sprache, Pfade, withPrivacy (Query → 400, Fehler → 500 ohne Meldung im Log).
 * Aufruf: node --import ./scripts/einvoice/register.mjs --test scripts/api/core.test.ts
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.API_KEY_PEPPER = 'unit-test-pepper-0123456789abcdef0123456789';

const { apiHostAllowed, apiBaseUrl } = await import('../../lib/api/config');
const { generateKey, keyMode, keyPrefix, hmacHex } = await import('../../lib/api/keys');
const { localeFrom } = await import('../../lib/api/problem');
const { joinPath } = await import('../../lib/api/issues');
const { withPrivacy } = await import('../../lib/api/privacy');

function withEnv<T>(env: Record<string, string | undefined>, fn: () => T): T {
  const old: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(env)) {
    old[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    return fn();
  } finally {
    for (const [k, v] of Object.entries(old)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

test('Host: Produktion nur api.girocodegenerator.com, Hauptdomain und vercel.app → nein', () => {
  withEnv({ VERCEL_ENV: 'production' }, () => {
    assert.equal(apiHostAllowed('api.girocodegenerator.com'), true);
    assert.equal(apiHostAllowed('girocodegenerator.com'), false);
    assert.equal(apiHostAllowed('www.girocodegenerator.com'), false);
    assert.equal(apiHostAllowed('girocode-pdf.vercel.app'), false);
    assert.equal(apiHostAllowed('localhost:3000'), false);
    assert.equal(apiHostAllowed(null), false);
  });
});

test('Host: Preview/lokal zusätzlich *.vercel.app und localhost, Hauptdomain weiterhin nein', () => {
  withEnv({ VERCEL_ENV: 'preview' }, () => {
    assert.equal(apiHostAllowed('girocode-abc123-kalipos-projects.vercel.app'), true);
    assert.equal(apiHostAllowed('localhost:3100'), true);
    assert.equal(apiHostAllowed('girocodegenerator.com'), false);
  });
});

test('Magic-Link-Basis passend zum Host', () => {
  assert.equal(apiBaseUrl('http://x/api/v1/signup', 'api.girocodegenerator.com'), 'https://api.girocodegenerator.com/v1');
  assert.equal(apiBaseUrl('https://preview.vercel.app/api/v1/signup', 'preview.vercel.app'), 'https://preview.vercel.app/api/v1');
});

test('Schlüssel: Format, Modus, Präfix, HMAC (Domänentrennung)', () => {
  const live = generateKey('live');
  const test2 = generateKey('test');
  assert.match(live, /^gcg_live_[0-9A-Za-z]{43}$/);
  assert.equal(keyMode(live), 'live');
  assert.equal(keyMode(test2), 'test');
  assert.equal(keyMode('gcg_live_kurz'), null);
  assert.equal(keyMode(`${live}x`), null);
  assert.equal(keyPrefix(live).length, 13);
  assert.notEqual(generateKey('live'), live);
  assert.match(hmacHex('key', live), /^[0-9a-f]{64}$/);
  assert.notEqual(hmacHex('key', live), hmacHex('token', live));
});

test('Accept-Language → de/en/fr/es/it, Standard de', () => {
  assert.equal(localeFrom(null), 'de');
  assert.equal(localeFrom('en-US,en;q=0.9'), 'en');
  assert.equal(localeFrom('nl-NL, fr;q=0.8, en;q=0.5'), 'fr');
  assert.equal(localeFrom('ja'), 'de');
  assert.equal(localeFrom('en;q=0, it'), 'it');
});

test('Pfade wie validate.ts: invoice.lines[1].quantity', () => {
  assert.equal(joinPath(['invoice', 'lines', 1, 'quantity']), 'invoice.lines[1].quantity');
  assert.equal(joinPath(['name']), 'name');
});

/** stdout während fn mitschneiden. */
async function captureStdout(fn: () => Promise<void>): Promise<string> {
  const write = process.stdout.write.bind(process.stdout);
  let out = '';
  process.stdout.write = ((chunk: string | Uint8Array) => {
    out += typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString();
    return true;
  }) as typeof process.stdout.write;
  try {
    await fn();
  } finally {
    process.stdout.write = write;
  }
  return out;
}

test('withPrivacy: Query → 400, Fehler → 500 ohne Meldung, Log nur feste Felder', async () => {
  const SECRET = 'Kanarie-Unit-Q9';
  const handler = withPrivacy('probe', async () => {
    throw new TypeError(`kaputt: ${SECRET}`);
  });
  let res400: Response | undefined;
  let res500: Response | undefined;
  const out = await captureStdout(async () => {
    res400 = await handler(new Request(`http://localhost/api/v1/x?iban=${SECRET}`, { headers: { host: 'localhost' } }));
    res500 = await handler(new Request('http://localhost/api/v1/x', { method: 'POST', body: SECRET, headers: { host: 'localhost' } }));
  });
  assert.equal(res400?.status, 400);
  assert.equal(res500?.status, 500);
  const body = await res500?.text();
  assert.ok(!body?.includes(SECRET));
  assert.match(res500?.headers.get('cache-control') ?? '', /no-store/);
  assert.ok(!out.includes(SECRET), out);
  const entries = out.trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(entries.length, 2);
  assert.equal(entries[1].error, 'TypeError');
  for (const e of entries) assert.deepEqual(Object.keys(e).filter((k) => e[k] !== undefined).every((k) => ['t', 'api', 'rid', 'route', 'status', 'ms', 'problem', 'key', 'error'].includes(k)), true);
});

test('withPrivacy: Hauptdomain in Produktion → 404', async () => {
  const handler = withPrivacy('probe', async () => new Response('ok'));
  const prev = process.env.VERCEL_ENV;
  process.env.VERCEL_ENV = 'production';
  try {
    let res: Response | undefined;
    await captureStdout(async () => {
      res = await handler(new Request('https://girocodegenerator.com/api/v1/girocode', { headers: { host: 'girocodegenerator.com' } }));
    });
    assert.equal(res?.status, 404);
  } finally {
    if (prev === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = prev;
  }
});
