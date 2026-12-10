/**
 * Fachlogik der Endpunkte. Die Route-Dateien unter app/api/v1 verpacken sie nur in
 * withPrivacy; der spätere MCP-Server ruft dieselben Funktionen auf.
 *
 * Datenschutz: Eingaben leben nur im Arbeitsspeicher dieses Requests. Gezählt wird nur
 * der Verbrauch; nichts aus dem Body landet in Logs, Redis oder Postgres.
 */
import type { z } from 'zod';
import { parseDotAmount, formatCents } from '../amount';
import { tryBuildEPC, type EpcError } from '../girocode';
import { asKleinunternehmer, type EInvoice } from '../einvoice/model';
import { normalizeInvoice } from '../einvoice/normalize';
import { validateEInvoice } from '../einvoice/validate';
import { buildXRechnungCii, buildZugferdPdf } from '../einvoice/zugferd';
import { renderGiroQrPng, renderGiroQrSvg } from '../qrSvg';
import {
  authenticate,
  balanceOf,
  countUsage,
  forgetBalance,
  forgetKey,
  isPaid,
  monthlyLimit,
  period,
  rateLimit,
  usageHeaders,
  usageOf,
  type Auth,
} from './access';
import { maybeTestFault, readJson } from './body';
import {
  apiBaseUrl,
  FREE_LIMITS,
  KEY_ROTATION_GRACE,
  SIGNUP_PER_HOUR,
  SIGNUP_TOKEN_TTL,
  type UsageKind,
} from './config';
import { einvoiceIssues, epcIssue, ownIssue } from './issues';
import { generateKey, hmacHex, keyPrefix, randomBase62 } from './keys';
import { normalizeApiLogo } from './logo';
import type { ApiContext } from './privacy';
import { bi, problem } from './problem';
import { EInvoiceRequestSchema, EInvoiceValidateRequestSchema, GiroCodeRequestSchema, SignupRequestSchema } from './schemas';
import { getAssets, getServices, sendMail, type Services } from './services';
import { CONFIRM_PAGE, PROBLEM_DETAILS, SIGNUP_ACCEPTED, SIGNUP_MAIL } from './texts';

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers } });
}

/** Schlüssel prüfen, Stufe bestimmen, Rate-Limit. */
async function gate(req: Request, ctx: ApiContext): Promise<{ ok: true; svc: Services; auth: Auth; paid: boolean; credits: number; hasPurchase: boolean } | { ok: false; response: Response }> {
  const svc = await getServices();
  const a = await authenticate(req, ctx, svc);
  if (!a.ok) return a;
  const b = await balanceOf(svc, a.auth.accountId);
  const paid = isPaid(a.auth, b);
  const limited = await rateLimit(ctx, svc, a.auth, paid);
  if (limited) return { ok: false, response: limited };
  return { ok: true, svc, auth: a.auth, paid, credits: b.credits, hasPurchase: b.hasPurchase };
}

function quotaProblem(ctx: ApiContext, auth: Auth): Response {
  const detail = bi(auth.mode === 'test' ? PROBLEM_DETAILS.quotaTest : PROBLEM_DETAILS.quotaFree, ctx.locale);
  return problem('quota-exceeded', ctx.locale, ctx.requestId, { detail });
}

const wantsJson = (req: Request) => /application\/json/i.test(req.headers.get('accept') ?? '');

// ── POST /v1/girocode ─────────────────────────────────────────────────────────

export async function girocode(req: Request, ctx: ApiContext): Promise<Response> {
  const g = await gate(req, ctx);
  if (!g.ok) return g.response;
  const body = await readJson(req, ctx, GiroCodeRequestSchema);
  if (!body.ok) return body.response;
  maybeTestFault(ctx, body.raw);
  const input = body.value;

  if (input.style === 'plain' && !g.paid) {
    return problem('plain-requires-credits', ctx.locale, ctx.requestId, { detail: bi(PROBLEM_DETAILS.credits, ctx.locale) });
  }
  const limit = monthlyLimit('girocode', g.paid);
  const used = await usageOf(g.svc, g.auth, 'girocode');
  if (used >= limit) return quotaProblem(ctx, g.auth);

  // Betrag: in der API immer mit Punkt (12.34) – keine Mehrdeutigkeit wie bei „1.234“
  let amount: string | undefined;
  if (input.amount !== undefined && input.amount.trim() !== '') {
    const parsed = parseDotAmount(input.amount);
    if (parsed.kind !== 'ok') {
      const error: EpcError = { field: 'amount', code: parsed.kind === 'error' ? parsed.reason : 'invalid' };
      return problem('validation', ctx.locale, ctx.requestId, { issues: [epcIssue(error, ctx.locale)] });
    }
    amount = formatCents(parsed.cents).replace('.', ',');
  }
  const epc = tryBuildEPC({ name: input.name, iban: input.iban, bic: input.bic, amount, purpose: input.purpose, info: input.info });
  if (!epc.ok) return problem('validation', ctx.locale, ctx.requestId, { issues: [epcIssue(epc.error, ctx.locale)] });

  const { brandFont } = await getAssets();
  const accept = req.headers.get('accept') ?? '';
  const now = await countUsage(g.svc, g.auth, 'girocode');
  const headers = usageHeaders(now, limit);
  if (/image\/png/i.test(accept) && !wantsJson(req)) {
    const png = await renderGiroQrPng(epc.payload, { style: input.style, font: brandFont, scale: input.pngScale });
    return new Response(new Uint8Array(png as Buffer), { headers: { 'Content-Type': 'image/png', ...headers } });
  }
  if (/image\/svg\+xml/i.test(accept) && !wantsJson(req)) {
    const svg = renderGiroQrSvg(epc.payload, { style: input.style, font: brandFont }) as string;
    return new Response(svg, { headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', ...headers } });
  }
  const out: Record<string, unknown> = {};
  if (input.output.includes('epc')) out.epc = epc.payload;
  if (input.output.includes('svg')) out.svg = renderGiroQrSvg(epc.payload, { style: input.style, font: brandFont });
  if (input.output.includes('png')) {
    const png = await renderGiroQrPng(epc.payload, { style: input.style, font: brandFont, scale: input.pngScale });
    out.png = (png as Buffer).toString('base64');
  }
  out.bytes = new TextEncoder().encode(epc.payload).length;
  out.style = input.style;
  return json(out, 200, headers);
}

// ── E-Rechnung: gemeinsame Aufbereitung ───────────────────────────────────────

type InvoiceInput = z.output<typeof EInvoiceRequestSchema>['invoice'];

/** zod-Ausgabe → Modell (Leistungsdatum oder -zeitraum), optional Kleinunternehmer. */
function toModel(inv: InvoiceInput, kleinunternehmer: boolean | undefined): EInvoice {
  const { delivery, ...rest } = inv;
  const model: EInvoice = {
    ...rest,
    // Einheiten prüft validate.ts (Code "unit", BR-23); hier nur die Typen angleichen
    lines: rest.lines as EInvoice['lines'],
    delivery:
      delivery.date !== undefined || delivery.periodStart === undefined
        ? { date: delivery.date ?? '' }
        : { periodStart: delivery.periodStart, periodEnd: delivery.periodEnd ?? '' },
  };
  return kleinunternehmer ? asKleinunternehmer(model) : model;
}

const PROFILE = { zugferd: 'factur-x-en16931', xrechnung: 'xrechnung-cii' } as const;

function safeFilename(number: string, ext: 'pdf' | 'xml'): string {
  const base = number.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64) || 'rechnung';
  return `rechnung-${base}.${ext}`;
}

// ── POST /v1/einvoice ─────────────────────────────────────────────────────────

export async function einvoice(req: Request, ctx: ApiContext): Promise<Response> {
  const g = await gate(req, ctx);
  if (!g.ok) return g.response;
  const body = await readJson(req, ctx, EInvoiceRequestSchema);
  if (!body.ok) return body.response;
  maybeTestFault(ctx, body.raw);
  const input = body.value;

  // Kontingent: erst das monatliche Gratis-Kontingent, danach Guthaben (nur live)
  const used = await usageOf(g.svc, g.auth, 'einvoice');
  const free = used < FREE_LIMITS.einvoice;
  if (!free) {
    if (g.auth.mode === 'test' || !g.hasPurchase) return quotaProblem(ctx, g.auth);
    if (g.credits < 1) return problem('insufficient-credits', ctx.locale, ctx.requestId, { detail: bi(PROBLEM_DETAILS.credits, ctx.locale) });
  }

  const invoice = toModel(input.invoice, input.kleinunternehmer);
  const issues = validateEInvoice(normalizeInvoice(invoice), PROFILE[input.format]);
  if (issues.length) return problem('validation', ctx.locale, ctx.requestId, { issues: einvoiceIssues(issues, ctx.locale) });

  let logo: Uint8Array | undefined;
  if (input.logo && input.format === 'zugferd') {
    const l = await normalizeApiLogo(input.logo.data);
    if (!l.ok) return problem('logo', ctx.locale, ctx.requestId, { issues: [ownIssue('logo.data', l.code, ctx.locale)] });
    logo = l.png;
  }

  let pdf: Uint8Array | undefined;
  let xml: string;
  if (input.format === 'zugferd') {
    const assets = await getAssets();
    ({ pdf, xml } = await buildZugferdPdf(invoice, assets, { logo }));
  } else {
    xml = buildXRechnungCii(invoice);
  }

  // Abrechnung erst nach erfolgreicher Erzeugung
  if (free) {
    await countUsage(g.svc, g.auth, 'einvoice');
  } else {
    const consumed = await g.svc.store.consumeCredit(g.auth.accountId, ctx.requestId);
    await forgetBalance(g.svc, g.auth.accountId);
    if (!consumed) return problem('insufficient-credits', ctx.locale, ctx.requestId, { detail: bi(PROBLEM_DETAILS.credits, ctx.locale) });
    await countUsage(g.svc, g.auth, 'einvoice');
  }

  const filename = safeFilename(normalizeInvoice(invoice).number, pdf ? 'pdf' : 'xml');
  const headers: Record<string, string> = {
    ...usageHeaders(Math.min(used + 1, FREE_LIMITS.einvoice), FREE_LIMITS.einvoice),
    ...(free ? {} : { 'X-Credits-Remaining': String(Math.max(0, g.credits - 1)) }),
  };
  if (wantsJson(req)) {
    return json(
      { format: input.format, filename, ...(pdf ? { pdf: Buffer.from(pdf).toString('base64') } : {}), xml },
      200,
      headers,
    );
  }
  const disposition = `attachment; filename="${filename}"`;
  if (pdf) return new Response(new Uint8Array(pdf), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': disposition, ...headers } });
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Content-Disposition': disposition, ...headers } });
}

// ── POST /v1/einvoice/validate ────────────────────────────────────────────────

export async function einvoiceValidate(req: Request, ctx: ApiContext): Promise<Response> {
  const g = await gate(req, ctx);
  if (!g.ok) return g.response;
  const body = await readJson(req, ctx, EInvoiceValidateRequestSchema);
  if (!body.ok) return body.response;
  maybeTestFault(ctx, body.raw);
  const limit = monthlyLimit('validate', g.paid);
  const used = await usageOf(g.svc, g.auth, 'validate');
  if (used >= limit) return quotaProblem(ctx, g.auth);

  const invoice = toModel(body.value.invoice, body.value.kleinunternehmer);
  const issues = validateEInvoice(normalizeInvoice(invoice), PROFILE[body.value.format]);
  const now = await countUsage(g.svc, g.auth, 'validate');
  return json({ valid: issues.length === 0, issues: einvoiceIssues(issues, ctx.locale) }, 200, usageHeaders(now, limit));
}

// ── GET /v1/usage ─────────────────────────────────────────────────────────────

export async function usage(req: Request, ctx: ApiContext): Promise<Response> {
  const g = await gate(req, ctx);
  if (!g.ok) return g.response;
  const p = period();
  const counter = async (kind: UsageKind, limit: number) => ({ used: await usageOf(g.svc, g.auth, kind), limit });
  return json({
    mode: g.auth.mode,
    period: p.id,
    resetsAt: p.resetsAt,
    girocode: await counter('girocode', monthlyLimit('girocode', g.paid)),
    einvoice: await counter('einvoice', FREE_LIMITS.einvoice),
    validate: await counter('validate', monthlyLimit('validate', g.paid)),
    credits: g.auth.mode === 'live' ? g.credits : 0,
    paid: g.paid,
  });
}

// ── POST /v1/keys/revoke ──────────────────────────────────────────────────────

export async function revokeKey(req: Request, ctx: ApiContext): Promise<Response> {
  const svc = await getServices();
  const a = await authenticate(req, ctx, svc);
  if (!a.ok) return a.response;
  await svc.store.revokeKey(a.auth.keyId);
  const key = /^Bearer\s+(\S+)$/i.exec(req.headers.get('authorization') ?? '')?.[1] ?? '';
  await forgetKey(svc, key);
  return json({ revoked: true });
}

// ── POST /v1/signup (Magic Link) ──────────────────────────────────────────────

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function signup(req: Request, ctx: ApiContext): Promise<Response> {
  const svc = await getServices();
  const body = await readJson(req, ctx, SignupRequestSchema);
  if (!body.ok) return body.response;
  const v = body.value;
  const email = v.email.trim().toLowerCase();
  const country = v.country.trim().toUpperCase();
  const issues = [
    ...(EMAIL.test(email) && email.length <= 254 ? [] : [ownIssue('email', 'invalid-type', ctx.locale)]),
    ...(v.company.trim() ? [] : [ownIssue('company', 'invalid-type', ctx.locale)]),
    ...(/^[A-Z]{2}$/.test(country) ? [] : [ownIssue('country', 'invalid-type', ctx.locale)]),
    ...(v.b2b === true ? [] : [ownIssue('b2b', 'b2b-required', ctx.locale)]),
  ];
  if (issues.length) return problem('validation', ctx.locale, ctx.requestId, { issues });

  const hour = Math.floor(Date.now() / 3_600_000);
  const ip = req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  if ((await svc.kv.incr(`su:ip:${hmacHex('ip', ip)}:${hour}`, 7200)) > SIGNUP_PER_HOUR.ip) {
    return problem('rate-limited', ctx.locale, ctx.requestId, { headers: { 'Retry-After': '3600' } });
  }
  // Pro E-Mail-Adresse still begrenzen: Antwort bleibt gleich, damit niemand Konten erraten kann
  const perEmail = await svc.kv.incr(`su:em:${hmacHex('email', email)}:${hour}`, 7200);
  if (perEmail <= SIGNUP_PER_HOUR.email) {
    const token = randomBase62(43);
    const pending = { email, company: v.company.trim().slice(0, 200), country, vatId: v.vatId?.trim().slice(0, 40) || undefined };
    await svc.kv.set(`su:tok:${hmacHex('token', token)}`, JSON.stringify(pending), SIGNUP_TOKEN_TTL);
    const link = `${apiBaseUrl(req.url, req.headers.get('host'))}/signup/confirm/${token}`;
    await sendMail(email, SIGNUP_MAIL.subject, SIGNUP_MAIL.text(link, SIGNUP_TOKEN_TTL / 60));
  }
  return json({ message: bi(SIGNUP_ACCEPTED, ctx.locale) }, 202);
}

// ── GET/POST /v1/signup/confirm/{token} (HTML) ────────────────────────────────

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function page(title: string, body: string, status = 200): Response {
  const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:40rem;margin:3rem auto;padding:0 1rem;color:#111}code{display:block;padding:.75rem;background:#f3f4f6;border-radius:.5rem;word-break:break-all;font-size:.9rem}button{font:inherit;padding:.6rem 1.2rem;border:0;border-radius:.5rem;background:#16a34a;color:#fff;cursor:pointer}</style></head><body><h1>${esc(title)}</h1>${body}</body></html>`;
  return new Response(html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
      'Referrer-Policy': 'no-referrer',
      'X-Robots-Tag': 'noindex',
    },
  });
}

const TOKEN_RE = /^[0-9A-Za-z]{43}$/;

function invalidLink(): Response {
  return page(CONFIRM_PAGE.invalidTitle, `<p>${esc(CONFIRM_PAGE.invalidText)}</p>`, 410);
}

export async function confirmPage(_req: Request, _ctx: ApiContext, params: { token: string }): Promise<Response> {
  if (!TOKEN_RE.test(params.token)) return invalidLink();
  const svc = await getServices();
  if (!(await svc.kv.get(`su:tok:${hmacHex('token', params.token)}`))) return invalidLink();
  // Nur anzeigen: Link-Vorschauen von Mailprogrammen dürfen das Token nicht verbrauchen
  return page(
    CONFIRM_PAGE.title,
    `<p>${esc(CONFIRM_PAGE.intro)}</p><p>${esc(CONFIRM_PAGE.rotationNote)}</p><form method="post"><button type="submit">${esc(CONFIRM_PAGE.button)}</button></form>`,
  );
}

export async function confirmIssue(_req: Request, _ctx: ApiContext, params: { token: string }): Promise<Response> {
  if (!TOKEN_RE.test(params.token)) return invalidLink();
  const svc = await getServices();
  const raw = await svc.kv.getdel(`su:tok:${hmacHex('token', params.token)}`);
  if (!raw) return invalidLink();
  const pending = JSON.parse(raw) as { email: string; company: string; country: string; vatId?: string };
  const accountId = await svc.store.upsertAccount(pending);
  const live = generateKey('live');
  const test = generateKey('test');
  await svc.store.issueKeys(
    accountId,
    [
      { mode: 'live', prefix: keyPrefix(live), hmac: hmacHex('key', live) },
      { mode: 'test', prefix: keyPrefix(test), hmac: hmacHex('key', test) },
    ],
    new Date(Date.now() + KEY_ROTATION_GRACE * 1000),
  );
  return page(
    CONFIRM_PAGE.doneTitle,
    `<p>${esc(CONFIRM_PAGE.doneIntro)}</p><p>${esc(CONFIRM_PAGE.liveLabel)}</p><code>${live}</code><p>${esc(CONFIRM_PAGE.testLabel)}</p><code>${test}</code><p>${esc(CONFIRM_PAGE.usage)}</p><p><a href="https://girocodegenerator.com/api-docs">${esc(CONFIRM_PAGE.docs)}</a></p>`,
  );
}
