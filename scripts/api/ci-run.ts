/**
 * CI-Prüfung der Entwickler-API gegen einen laufenden Produktions-Build (`next start`).
 *
 *  1. Anmeldung per Magic Link (Outbox-Datei) → live-/test-Schlüssel
 *  2. Alle Fixtures über POST /v1/einvoice (ZUGFeRD + XRechnung) → out/einvoice/api/
 *     (danach dieselbe Validierung wie Option A: KoSIT, Schematron, XSD, veraPDF, Mustang)
 *     XML byte-gleich zur direkten Erzeugung (lib/einvoice, wie scripts/einvoice/generate.ts)
 *  3. GiroCode: PNG mit zxing lesen, Inhalt = EPC-Erzeuger
 *  4. Vertragstest: jede JSON-Antwort gegen /openapi.json (ajv, JSON Schema 2020-12)
 *  5. Kanarien-Test: eindeutige Eingabewerte über alle Erfolgs- und Fehlerpfade; danach
 *     dürfen sie weder im Server-Log noch in Redis noch in Postgres vorkommen
 *
 * Umgebung: API_BASE (z. B. http://localhost:3100/api/v1), API_MAIL_OUTBOX, API_SERVER_LOG,
 * DATABASE_URL, UPSTASH_REDIS_REST_URL/TOKEN. Ohne DATABASE_URL/Redis (lokal mit
 * API_STORE=memory) werden die Schritte mit Speicherzugriff übersprungen und gemeldet.
 * Ergebnis: out/api/report.md (+ Exit-Code 1 bei Fehlern).
 */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Redis } from '@upstash/redis';
import pg from 'pg';
import sharp from 'sharp';
import { buildXRechnungCii, buildZugferdPdf } from '../../lib/einvoice/zugferd';
import { tryBuildEPC } from '../../lib/girocode';
import type { EInvoice, EInvoiceAssets } from '../../lib/einvoice/model';
import { fixtures } from '../einvoice/fixtures';

const root = process.cwd();
const BASE = process.env.API_BASE ?? 'http://localhost:3100/api/v1';
const OUTBOX = process.env.API_MAIL_OUTBOX ?? '';
const SERVER_LOG = process.env.API_SERVER_LOG ?? '';
const outDir = join(root, 'out/einvoice/api');
const reportDir = join(root, 'out/api');
mkdirSync(outDir, { recursive: true });
mkdirSync(reportDir, { recursive: true });

const lines: string[] = [];
let failures = 0;
const log = (s: string) => {
  lines.push(s);
  console.log(s);
};
function check(ok: boolean, what: string) {
  if (!ok) failures++;
  log(`${ok ? 'OK  ' : 'FAIL'} ${what}`);
}

// ── Speicherzugriff (nur CI) ──────────────────────────────────────────────────
const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
const redis = redisUrl && redisToken ? new Redis({ url: redisUrl, token: redisToken, automaticDeserialization: false, enableTelemetry: false }) : null;
const db = process.env.DATABASE_URL ? new pg.Client({ connectionString: process.env.DATABASE_URL }) : null;
if (db) await db.connect();

// ── Vertragstest ──────────────────────────────────────────────────────────────
const openapiRes = await fetch(`${BASE}/openapi.json`);
const openapi = (await openapiRes.json()) as {
  paths: Record<string, Record<string, { responses: Record<string, { content?: Record<string, { schema?: unknown }> }> }>>;
};
check(openapiRes.status === 200, 'GET /openapi.json liefert 200');
const requireCjs = createRequire(import.meta.url);
const Ajv2020 = requireCjs('ajv/dist/2020').default;
const addFormats = requireCjs('ajv-formats').default;
const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats(ajv);
ajv.addSchema(openapi as object, 'openapi.json');
let contractChecks = 0;

interface Call {
  status: number;
  type: string;
  body: Buffer;
  headers: Headers;
  json?: Record<string, unknown>;
}

/** Request + Vertragstest der Antwort. `path` ist der OpenAPI-Pfad (ohne /v1). */
async function call(
  method: string,
  path: string,
  init: { body?: string | Buffer; headers?: Record<string, string>; query?: string; noRetry?: boolean } = {},
): Promise<Call> {
  let res: Response;
  for (;;) {
    res = await fetch(`${BASE}${path}${init.query ?? ''}`, { method, headers: init.headers, body: init.body as BodyInit | undefined });
    // Rate-Limit (30/min ohne Guthaben) gilt auch für die CI: warten statt die Grenze zu lockern
    if (res.status !== 429 || init.noRetry) break;
    await res.arrayBuffer();
    await new Promise((r) => setTimeout(r, (Number(res.headers.get('retry-after') ?? '5') + 1) * 1000));
  }
  const body = Buffer.from(await res.arrayBuffer());
  const type = (res.headers.get('content-type') ?? '').split(';')[0].trim();
  const out: Call = { status: res.status, type, body, headers: res.headers };
  if (type.endsWith('json')) out.json = JSON.parse(body.toString('utf8'));
  // Vertragstest: Status und Content-Type müssen dokumentiert sein, JSON muss zum Schema passen
  const op = openapi.paths[path]?.[method.toLowerCase()];
  const documented = op?.responses[String(res.status)]?.content?.[type];
  if (!op) {
    // nicht dokumentierte Pfade (z. B. 404-Prüfung) müssen problem+json liefern
    check(type === 'application/problem+json', `Vertrag: ${method} ${path} → ${res.status} ist problem+json`);
  } else if (!documented) {
    check(false, `Vertrag: ${method} ${path} → ${res.status} ${type} ist nicht in /openapi.json beschrieben`);
  } else if (out.json && documented.schema) {
    const validate = ajv.compile({ $ref: `openapi.json#/paths/${path.replace(/~/g, '~0').replace(/\//g, '~1')}/${method.toLowerCase()}/responses/${res.status}/content/${type.replace(/\//g, '~1')}/schema` });
    const ok = validate(out.json) as boolean;
    contractChecks++;
    if (!ok) check(false, `Vertrag: ${method} ${path} → ${res.status}: ${ajv.errorsText(validate.errors)}`);
  } else {
    contractChecks++;
  }
  return out;
}

const jsonHeaders = (key?: string, extra: Record<string, string> = {}) => ({
  'content-type': 'application/json',
  ...(key ? { authorization: `Bearer ${key}` } : {}),
  ...extra,
});

// ── 1. Anmeldung ──────────────────────────────────────────────────────────────
async function signupKeys(email: string): Promise<{ live: string; test: string }> {
  const r = await call('POST', '/signup', { headers: jsonHeaders(), body: JSON.stringify({ email, company: 'CI Test GmbH', country: 'DE', vatId: 'DE123456789', b2b: true }) });
  check(r.status === 202, `Anmeldung ${email}: 202`);
  const mails = readFileSync(OUTBOX, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as { to: string; text: string });
  const mail = mails.filter((m) => m.to === email).at(-1);
  const link = /https?:\/\/\S+\/signup\/confirm\/[0-9A-Za-z]{43}/.exec(mail?.text ?? '')?.[0];
  check(Boolean(link), `Magic Link für ${email} in der Outbox`);
  const page = await fetch(link as string);
  check(page.status === 200 && (await page.text()).includes('<form method="post">'), 'Bestätigungsseite (GET) verbraucht das Token nicht');
  const issued = await (await fetch(link as string, { method: 'POST' })).text();
  const live = /gcg_live_[0-9A-Za-z]{43}/.exec(issued)?.[0] ?? '';
  const test = /gcg_test_[0-9A-Za-z]{43}/.exec(issued)?.[0] ?? '';
  check(Boolean(live && test), 'Schlüssel ausgegeben (live + test)');
  const again = await fetch(link as string, { method: 'POST' });
  check(again.status === 410, 'Magic Link nur einmal gültig (410)');
  return { live, test };
}

const main = await signupKeys('ci-main@example.com');
const paidAcc = await signupKeys('ci-paid@example.com');

async function accountId(email: string): Promise<string | null> {
  if (!db) return null;
  return (await db.query<{ id: string }>('select id from api_accounts where email = $1', [email])).rows[0]?.id ?? null;
}

// ── 2. Fixtures über die API ──────────────────────────────────────────────────
const assetDir = join(root, 'lib/einvoice/assets');
const assets: EInvoiceAssets = {
  fontRegular: readFileSync(join(assetDir, 'NotoSans-Regular.ttf')),
  fontBold: readFileSync(join(assetDir, 'NotoSans-Bold.ttf')),
  iccProfile: readFileSync(join(assetDir, 'sRGB-v2-magic.icc')),
};

/** Modell → Request-JSON (Leistungsdatum/-zeitraum als Objekt wie im Schema). */
function requestInvoice(inv: EInvoice): Record<string, unknown> {
  return JSON.parse(JSON.stringify(inv));
}

log('\n## Fixtures über POST /v1/einvoice\n');
for (const [name, f] of Object.entries(fixtures)) {
  const logo = f.logo ? readFileSync(join(root, 'scripts/einvoice/fixture-assets', f.logo)).toString('base64') : undefined;
  const z = await call('POST', '/einvoice', {
    headers: jsonHeaders(main.live, { accept: 'application/json' }),
    body: JSON.stringify({ format: 'zugferd', invoice: requestInvoice(f.invoice), ...(logo ? { logo: { data: logo } } : {}) }),
  });
  check(z.status === 200, `${name}: ZUGFeRD 200`);
  const zj = z.json as { pdf: string; xml: string };
  writeFileSync(join(outDir, `${name}.pdf`), Buffer.from(zj.pdf, 'base64'));
  writeFileSync(join(outDir, `${name}.factur-x.xml`), zj.xml);
  const x = await call('POST', '/einvoice', { headers: jsonHeaders(main.live, { accept: 'application/json' }), body: JSON.stringify({ format: 'xrechnung', invoice: requestInvoice(f.invoice) }) });
  check(x.status === 200, `${name}: XRechnung 200`);
  const xj = x.json as { xml: string };
  writeFileSync(join(outDir, `${name}.xrechnung-cii.xml`), xj.xml);

  // byte-gleich zur direkten Erzeugung (wie scripts/einvoice/generate.ts)
  const direct = await buildZugferdPdf(f.invoice, assets, { now: new Date('2026-12-05T12:00:00Z') });
  check(Buffer.from(zj.xml).equals(Buffer.from(direct.xml)), `${name}: factur-x.xml byte-gleich zur direkten Erzeugung`);
  check(Buffer.from(xj.xml).equals(Buffer.from(buildXRechnungCii(f.invoice))), `${name}: XRechnung byte-gleich zur direkten Erzeugung`);

  const v = await call('POST', '/einvoice/validate', { headers: jsonHeaders(main.live), body: JSON.stringify({ format: 'xrechnung', invoice: requestInvoice(f.invoice) }) });
  check(v.status === 200 && v.json?.valid === true, `${name}: /einvoice/validate gültig`);
}

// Binärantwort (ohne Accept: application/json)
{
  const f = fixtures['01-standard-19'];
  const pdf = await call('POST', '/einvoice', { headers: jsonHeaders(main.test), body: JSON.stringify({ format: 'zugferd', invoice: requestInvoice(f.invoice) }) });
  check(pdf.status === 200 && pdf.type === 'application/pdf' && pdf.body.subarray(0, 5).toString() === '%PDF-', 'Binär: application/pdf mit %PDF-');
  check(/attachment; filename="rechnung-RE-2026-0001\.pdf"/.test(pdf.headers.get('content-disposition') ?? ''), 'Binär: Content-Disposition mit Rechnungsnummer');
  const xml = await call('POST', '/einvoice', { headers: jsonHeaders(main.test), body: JSON.stringify({ format: 'xrechnung', invoice: requestInvoice(f.invoice) }) });
  check(xml.status === 200 && xml.type === 'application/xml', 'Binär: application/xml');
}

// ── 3. GiroCode ───────────────────────────────────────────────────────────────
log('\n## GiroCode\n');
const Z = requireCjs('html5-qrcode/third_party/zxing-js.umd.js');
async function decodePng(png: Buffer): Promise<string> {
  const { data, info } = await sharp(png).greyscale().raw().toBuffer({ resolveWithObject: true });
  const source = new Z.RGBLuminanceSource(new Uint8ClampedArray(data), info.width, info.height);
  return new Z.QRCodeReader().decode(new Z.BinaryBitmap(new Z.HybridBinarizer(source))).getText();
}
// zxing-js (Decoder der Website) liest manche Inhalte auch im Original der qrcode-Bibliothek
// nicht; Umlaute, RF-Referenz und Maximallänge prüft scripts/api/qrsvg.test.ts Modul für Modul.
const giroCases = [
  { name: 'Max Mustermann', iban: 'DE89370400440532013000', amount: '12.34', purpose: 'Rechnung 2026-001' },
  { name: 'Verein fuer Uebungsleiter e. V.', iban: 'DE02120300000000202051', bic: 'BYLADEM1001', amount: '1234.56', purpose: 'Mitgliedsbeitrag 2026' },
];
for (const c of giroCases) {
  for (const scale of [2, 4]) {
    const r = await call('POST', '/girocode', { headers: jsonHeaders(main.live), body: JSON.stringify({ ...c, pngScale: scale }) });
    const j = r.json as { epc: string; png: string; svg: string };
    const expected = tryBuildEPC({ ...c, amount: c.amount.replace('.', ',') });
    check(r.status === 200 && expected.ok && j.epc === expected.payload, `GiroCode ${c.name} (scale ${scale}): EPC wie der Website-Erzeuger`);
    let decoded = '';
    try {
      decoded = await decodePng(Buffer.from(j.png, 'base64'));
    } catch {
      decoded = '(nicht lesbar)';
    }
    check(decoded === j.epc, `GiroCode ${c.name} (scale ${scale}): PNG mit zxing gelesen`);
    check(j.svg.startsWith('<svg') && j.svg.includes('viewBox="0 0 200 220"'), `GiroCode ${c.name}: SVG im Website-Format 200 × 220`);
  }
}
{
  const png = await call('POST', '/girocode', { headers: jsonHeaders(main.live, { accept: 'image/png' }), body: JSON.stringify(giroCases[0]) });
  check(png.status === 200 && png.type === 'image/png', 'GiroCode Accept: image/png');
  const meta = await sharp(png.body).metadata();
  check(meta.width === 800 && meta.height === 880, `GiroCode PNG 800 × 880 (ist ${meta.width} × ${meta.height})`);
  const svg = await call('POST', '/girocode', { headers: jsonHeaders(main.live, { accept: 'image/svg+xml' }), body: JSON.stringify(giroCases[0]) });
  check(svg.status === 200 && svg.type === 'image/svg+xml', 'GiroCode Accept: image/svg+xml');
  const plain = await call('POST', '/girocode', { headers: jsonHeaders(main.live), body: JSON.stringify({ ...giroCases[0], style: 'plain' }) });
  check(plain.status === 402 && (plain.json?.type as string).endsWith('plain-requires-credits'), 'style plain ohne gekauftes Guthaben → 402');
}

// ── Guthaben und Kontingente (nur mit Datenbank/Redis) ───────────────────────
log('\n## Kontingente, Guthaben, Rate-Limit\n');
const period = new Date().toISOString().slice(0, 7);
const paidId = await accountId('ci-paid@example.com');
const mainId = await accountId('ci-main@example.com');
if (db && redis && paidId && mainId) {
  await db.query(`insert into credit_ledger (account_id, delta, reason, ref) values ($1, 1, 'purchase', 'ci-purchase-1')`, [paidId]);
  await redis.del(`bal:${paidId}`);
  const plain = await call('POST', '/girocode', { headers: jsonHeaders(paidAcc.live), body: JSON.stringify({ ...giroCases[0], style: 'plain' }) });
  check(plain.status === 200 && (plain.json?.style as string) === 'plain', 'style plain mit gekauftem Guthaben → 200');
  const plainPng = Buffer.from((plain.json as { png: string }).png, 'base64');
  check((await sharp(plainPng).metadata()).height === 800, 'style plain: PNG ohne Branding-Streifen (800 × 800)');
  check((await decodePng(plainPng)) === (plain.json as { epc: string }).epc, 'style plain: mit zxing gelesen');

  // Gratis-Kontingent aufgebraucht → Guthaben wird abgebucht, danach 402
  await redis.set(`use:${paidId}:live:einvoice:${period}`, '50', { ex: 3600 });
  const f = fixtures['01-standard-19'];
  const charged = await call('POST', '/einvoice', { headers: jsonHeaders(paidAcc.live), body: JSON.stringify({ format: 'xrechnung', invoice: requestInvoice(f.invoice) }) });
  check(charged.status === 200 && charged.headers.get('x-credits-remaining') === '0', 'Über dem Gratis-Kontingent: 1 Guthaben abgebucht');
  const ledger = await db.query(`select delta, reason, ref from credit_ledger where account_id = $1 order by id`, [paidId]);
  check(ledger.rows.length === 2 && ledger.rows[1].delta === -1 && ledger.rows[1].reason === 'usage', 'Buchungsjournal: Kauf +1, Verbrauch −1 (ref = Request-ID)');
  check(ledger.rows[1].ref === charged.headers.get('x-request-id'), 'Buchung referenziert die Request-ID');
  const empty = await call('POST', '/einvoice', { headers: jsonHeaders(paidAcc.live), body: JSON.stringify({ format: 'xrechnung', invoice: requestInvoice(f.invoice) }) });
  check(empty.status === 402 && (empty.json?.type as string).endsWith('insufficient-credits'), 'Guthaben leer → 402 insufficient-credits');

  // Testschlüssel: eigenes Kontingent, nie Guthaben
  await redis.set(`use:${mainId}:test:einvoice:${period}`, '50', { ex: 3600 });
  const q = await call('POST', '/einvoice', { headers: jsonHeaders(main.test), body: JSON.stringify({ format: 'xrechnung', invoice: requestInvoice(f.invoice) }) });
  check(q.status === 402 && (q.json?.type as string).endsWith('quota-exceeded'), 'Testschlüssel über dem Kontingent → 402 quota-exceeded');
  await redis.set(`use:${mainId}:live:girocode:${period}`, '1000', { ex: 3600 });
  const g = await call('POST', '/girocode', { headers: jsonHeaders(main.live), body: JSON.stringify(giroCases[0]) });
  check(g.status === 402, 'GiroCode über 1.000/Monat → 402');
  await redis.set(`use:${mainId}:live:girocode:${period}`, '0', { ex: 3600 });
} else {
  log('ÜBERSPRUNGEN (ohne DATABASE_URL/Redis): Guthaben, Kontingent-Grenzen');
}

const usage = await call('GET', '/usage', { headers: { authorization: `Bearer ${main.live}` } });
check(usage.status === 200 && (usage.json?.einvoice as { used: number }).used >= 9, 'GET /usage zählt die erzeugten E-Rechnungen');

// ── 5. Kanarien: alle Pfade mit eindeutigen Eingabewerten ────────────────────
log('\n## Kanarien-Test\n');
const CANARY = {
  name: 'Kanarienvogel Zwitscher GmbH Q7X',
  iban: 'DE25760260917342519806',
  ibanGrouped: 'DE25 7602 6091 7342 5198 06',
  number: 'KAN-7Q4Z-2026',
  line: 'Kanarienfutter Spezial Q7X',
  street: 'Kanarienweg 77 Q7X',
  email: 'kanarie.q7x@example.org',
  remittance: 'KANARIE Q7X Zweck',
  reference: 'LEITWEG-KANARIE-Q7X',
  purpose: 'Kanarien-Verwendungszweck Q7X',
  key: 'gcg_live_KANARIEq7xKANARIEq7xKANARIEq7xKANARIEq7xKANA',
  query: 'kanarienquery-q7x',
};
const corruptLogo = Buffer.from('KANARIE-LOGO-Q7X-'.repeat(20)).toString('base64');
const canaryInvoice: EInvoice = {
  ...fixtures['01-standard-19'].invoice,
  number: CANARY.number,
  buyerReference: CANARY.reference,
  seller: {
    ...fixtures['01-standard-19'].invoice.seller,
    name: CANARY.name,
    address: { ...fixtures['01-standard-19'].invoice.seller.address, line1: CANARY.street },
    electronicAddress: CANARY.email,
  },
  payment: { iban: CANARY.ibanGrouped, remittance: CANARY.remittance },
  lines: [{ ...fixtures['01-standard-19'].invoice.lines[0], name: CANARY.line }],
};
const canaryGiro = { name: CANARY.name, iban: CANARY.iban, amount: '77.77', purpose: CANARY.purpose };
const k = main.live;
// Gleichzeitige Anfragen mit demselben Schlüssel (Schlüssel-Cache, Rate-Limit, Zähler in Redis)
{
  const parallel = await Promise.all(Array.from({ length: 12 }, () => call('POST', '/girocode', { headers: jsonHeaders(paidAcc.live), body: JSON.stringify(giroCases[0]) })));
  const statuses = parallel.map((r) => r.status);
  check(statuses.every((s) => s === 200), `12 gleichzeitige GiroCode-Anfragen → alle 200 (${statuses.join(', ')})`);
}
// Kanarienpfade nacheinander (eindeutige Zuordnung von Status und Log-Zeile)
const paths: [string, () => Promise<Call>][] = [
  ['ZUGFeRD erfolgreich', () => call('POST', '/einvoice', { headers: jsonHeaders(k), body: JSON.stringify({ format: 'zugferd', invoice: canaryInvoice }) })],
  ['XRechnung erfolgreich', () => call('POST', '/einvoice', { headers: jsonHeaders(k), body: JSON.stringify({ format: 'xrechnung', invoice: canaryInvoice }) })],
  ['Prüfung erfolgreich', () => call('POST', '/einvoice/validate', { headers: jsonHeaders(k), body: JSON.stringify({ format: 'xrechnung', invoice: canaryInvoice }) })],
  ['GiroCode erfolgreich', () => call('POST', '/girocode', { headers: jsonHeaders(k), body: JSON.stringify(canaryGiro) })],
  ['kaputtes JSON', () => call('POST', '/einvoice', { headers: jsonHeaders(k), body: `{"format":"zugferd","invoice":{"number":"${CANARY.number}","seller":{"name":"${CANARY.name}"` })],
  ['Schemafehler', () => call('POST', '/einvoice', { headers: jsonHeaders(k), body: JSON.stringify({ format: 'zugferd', invoice: { ...canaryInvoice, lines: CANARY.line } }) })],
  ['Validierungsfehler (XRechnung ohne Leitweg-ID, IBAN falsch)', () => call('POST', '/einvoice', { headers: jsonHeaders(k), body: JSON.stringify({ format: 'xrechnung', invoice: { ...canaryInvoice, buyerReference: undefined, payment: { iban: `${CANARY.iban}9` } } }) })],
  ['Logo-Fehler', () => call('POST', '/einvoice', { headers: jsonHeaders(k), body: JSON.stringify({ format: 'zugferd', invoice: canaryInvoice, logo: { data: corruptLogo } }) })],
  ['GiroCode-Fehler (IBAN)', () => call('POST', '/girocode', { headers: jsonHeaders(k), body: JSON.stringify({ ...canaryGiro, iban: `${CANARY.iban}9` }) })],
  ['GiroCode-Fehler (Betrag)', () => call('POST', '/girocode', { headers: jsonHeaders(k), body: JSON.stringify({ ...canaryGiro, amount: `${CANARY.number}` }) })],
  ['Query-String', () => call('POST', '/girocode', { headers: jsonHeaders(k), body: JSON.stringify(canaryGiro), query: `?q=${CANARY.query}` })],
  ['falscher Content-Type', () => call('POST', '/girocode', { headers: { authorization: `Bearer ${k}`, 'content-type': 'text/plain' }, body: JSON.stringify(canaryGiro) })],
  ['zu großer Body', () => call('POST', '/einvoice', { headers: jsonHeaders(k), body: JSON.stringify({ format: 'zugferd', invoice: canaryInvoice, pad: CANARY.line.repeat(80_000) }) })],
  ['ungültiger Schlüssel', () => call('POST', '/girocode', { headers: jsonHeaders(CANARY.key), body: JSON.stringify(canaryGiro) })],
  ['interner Fehler GiroCode (Test-Schalter)', () => call('POST', '/girocode', { headers: jsonHeaders(k, { 'x-api-test-fault': '1' }), body: JSON.stringify(canaryGiro) })],
  ['interner Fehler E-Rechnung (Test-Schalter)', () => call('POST', '/einvoice', { headers: jsonHeaders(k, { 'x-api-test-fault': '1' }), body: JSON.stringify({ format: 'zugferd', invoice: canaryInvoice }) })],
  ['interner Fehler Prüfung (Test-Schalter)', () => call('POST', '/einvoice/validate', { headers: jsonHeaders(k, { 'x-api-test-fault': '1' }), body: JSON.stringify({ format: 'xrechnung', invoice: canaryInvoice }) })],
  ['Anmeldung mit Fehler', () => call('POST', '/signup', { headers: jsonHeaders(), body: JSON.stringify({ email: CANARY.name, company: CANARY.street, country: 'DE', b2b: false }) })],
];
const expectStatus: Record<string, number> = {
  'ZUGFeRD erfolgreich': 200,
  'XRechnung erfolgreich': 200,
  'Prüfung erfolgreich': 200,
  'GiroCode erfolgreich': 200,
  'kaputtes JSON': 400,
  Schemafehler: 422,
  'Validierungsfehler (XRechnung ohne Leitweg-ID, IBAN falsch)': 422,
  'Logo-Fehler': 422,
  'GiroCode-Fehler (IBAN)': 422,
  'GiroCode-Fehler (Betrag)': 422,
  'Query-String': 400,
  'falscher Content-Type': 415,
  'zu großer Body': 413,
  'ungültiger Schlüssel': 401,
  'interner Fehler GiroCode (Test-Schalter)': 500,
  'interner Fehler E-Rechnung (Test-Schalter)': 500,
  'interner Fehler Prüfung (Test-Schalter)': 500,
  'Anmeldung mit Fehler': 422,
};
for (const [label, run] of paths) {
  const r = await run();
  check(r.status === expectStatus[label], `Kanarienpfad „${label}“ → ${r.status} (erwartet ${expectStatus[label]})`);
  if (r.status >= 400 && r.status !== 413 && r.status !== 401) {
    // Fehlermeldungen dürfen Eingaben nicht zurückspiegeln (außer Zeichen bei „characters“)
    const text = r.body.toString('utf8');
    check(!Object.values(CANARY).some((c) => text.includes(c)), `„${label}“: Fehlerantwort enthält keine Eingabewerte`);
  }
}
// Rate-Limit zuletzt (Testschlüssel, 30/Minute)
let limited: Call | undefined;
for (let i = 0; i < 35; i++) {
  limited = await call('GET', '/usage', { headers: { authorization: `Bearer ${main.test}` }, noRetry: true });
  if (limited.status === 429) break;
}
check(limited?.status === 429 && Boolean(limited.headers.get('retry-after')), 'Rate-Limit: 429 mit Retry-After nach 30 Anfragen/Minute');

// Schlüssel widerrufen
const rev = await call('POST', '/keys/revoke', { headers: { authorization: `Bearer ${paidAcc.test}` } });
check(rev.status === 200, 'POST /keys/revoke → 200');
const after = await call('GET', '/usage', { headers: { authorization: `Bearer ${paidAcc.test}` } });
check(after.status === 401, 'Widerrufener Schlüssel → 401');

// ── Suche nach Kanarien in Log, Redis, Postgres ──────────────────────────────
await new Promise((r) => setTimeout(r, 500));
const needles = [...Object.values(CANARY), corruptLogo.slice(0, 40)];
const findIn = (where: string, haystack: string) => {
  const hits = needles.filter((n) => haystack.includes(n) || haystack.toLowerCase().includes(n.toLowerCase()));
  check(hits.length === 0, `Kanarien: keine Eingabewerte in ${where}${hits.length ? ` (gefunden: ${hits.join(', ')})` : ''}`);
};
if (SERVER_LOG) {
  const serverLog = readFileSync(SERVER_LOG, 'utf8');
  findIn(`Server-Log (${serverLog.split('\n').length} Zeilen)`, serverLog);
  const apiLines = serverLog.split('\n').filter((l) => l.startsWith('{"t":'));
  const allowed = new Set(['t', 'api', 'rid', 'route', 'status', 'ms', 'problem', 'key', 'error']);
  check(apiLines.length > 0 && apiLines.every((l) => Object.keys(JSON.parse(l)).every((f) => allowed.has(f))), `Server-Log: ${apiLines.length} API-Zeilen, nur feste Felder`);
  const other = serverLog.split('\n').filter((l) => l.trim() && !l.startsWith('{"t":'));
  log(`Server-Log, andere Zeilen (${other.length}):\n${other.map((l) => `    ${l}`).join('\n')}`);
} else log('ÜBERSPRUNGEN: Server-Log (API_SERVER_LOG fehlt)');
if (redis) {
  let cursor = '0';
  const dump: string[] = [];
  do {
    const [next, keys] = await redis.scan(cursor, { count: 1000 });
    cursor = String(next);
    for (const key of keys) {
      const type = await redis.type(key);
      dump.push(`${key} = ${type === 'string' ? await redis.get<string>(key) : type}`);
    }
  } while (cursor !== '0');
  findIn(`Redis (${dump.length} Schlüssel)`, dump.join('\n'));
  writeFileSync(join(reportDir, 'redis-keys.txt'), dump.map((l) => l.replace(/^([^=]+)=.*$/, '$1')).sort().join('\n'));
} else log('ÜBERSPRUNGEN: Redis-Dump');
if (db) {
  const tables = (await db.query<{ table_name: string }>("select table_name from information_schema.tables where table_schema = 'public'")).rows.map((r) => r.table_name);
  let text = '';
  let rows = 0;
  for (const t of tables) {
    const res = await db.query(`select * from "${t}"`);
    rows += res.rowCount ?? 0;
    text += JSON.stringify(res.rows);
  }
  findIn(`Postgres (${tables.length} Tabellen, ${rows} Zeilen)`, text);
  await db.end();
} else log('ÜBERSPRUNGEN: Postgres-Dump');

log(`\nVertragstest: ${contractChecks} Antworten gegen /openapi.json geprüft`);
log(failures ? `\n${failures} Prüfung(en) fehlgeschlagen` : '\nAlle Prüfungen bestanden');
writeFileSync(join(reportDir, 'report.md'), `# API-CI-Bericht\n\n\`\`\`\n${lines.join('\n')}\n\`\`\`\n`);
if (failures) process.exit(1);
