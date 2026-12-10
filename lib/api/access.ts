/**
 * Zugang: Schlüssel prüfen, Rate-Limits, Monatskontingente, Guthaben-Stufe.
 * Redis-Schlüssel enthalten nur Konto-/Schlüssel-IDs, HMACs und Zeitfenster.
 */
import {
  AUTH_FAILURES_PER_MINUTE,
  FREE_LIMITS,
  PAID_LIMITS,
  RATE_PER_MINUTE,
  type KeyMode,
  type UsageKind,
} from './config';
import { hmacHex, keyMode, keyPrefix } from './keys';
import type { ApiContext } from './privacy';
import { problem } from './problem';
import type { Services } from './services';
import type { Balance, KeyRecord } from './store';

export interface Auth {
  keyId: string;
  accountId: string;
  mode: KeyMode;
}

const KEY_CACHE_TTL = 300;
const BALANCE_CACHE_TTL = 60;

/** Kalendermonat (UTC) als "2026-12" und Beginn des nächsten Monats. */
export function period(now = new Date()): { id: string; resetsAt: string } {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  return {
    id: `${y}-${String(m + 1).padStart(2, '0')}`,
    resetsAt: new Date(Date.UTC(y, m + 1, 1)).toISOString(),
  };
}

function clientIp(req: Request): string {
  return req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
}

function retryAfterMinute(): string {
  return String(60 - new Date().getUTCSeconds());
}

/** Schlüssel aus „Authorization: Bearer …“ prüfen. Liefert Auth oder eine 401/429-Antwort. */
export async function authenticate(req: Request, ctx: ApiContext, svc: Services): Promise<{ ok: true; auth: Auth } | { ok: false; response: Response }> {
  const header = req.headers.get('authorization') ?? '';
  const m = /^Bearer\s+(\S+)$/i.exec(header);
  const key = m?.[1] ?? '';
  const mode = keyMode(key);
  let record: KeyRecord | null = null;
  if (mode) {
    const hmac = hmacHex('key', key);
    const cached = await svc.kv.get(`key:${hmac}`);
    if (cached === 'none') record = null;
    else if (cached) record = JSON.parse(cached) as KeyRecord;
    else {
      record = await svc.store.findKey(hmac);
      await svc.kv.set(`key:${hmac}`, record ? JSON.stringify(record) : 'none', record ? KEY_CACHE_TTL : 60);
    }
  }
  const now = Date.now();
  const valid = record && !record.revokedAt && (!record.expiresAt || new Date(record.expiresAt).getTime() > now);
  if (!record || !valid) {
    const minute = Math.floor(now / 60_000);
    const fails = await svc.kv.incr(`authfail:${hmacHex('ip', clientIp(req))}:${minute}`, 120);
    if (fails > AUTH_FAILURES_PER_MINUTE) {
      return { ok: false, response: problem('rate-limited', ctx.locale, ctx.requestId, { headers: { 'Retry-After': retryAfterMinute() } }) };
    }
    return { ok: false, response: problem('unauthorized', ctx.locale, ctx.requestId, { headers: { 'WWW-Authenticate': 'Bearer' } }) };
  }
  ctx.keyPrefix = keyPrefix(key);
  return { ok: true, auth: { keyId: record.id, accountId: record.accountId, mode: record.mode } };
}

/** Schlüssel-Cache nach Widerruf leeren. */
export async function forgetKey(svc: Services, key: string): Promise<void> {
  await svc.kv.del(`key:${hmacHex('key', key)}`);
}

/** Guthaben-Stand (60 s im Cache). */
export async function balanceOf(svc: Services, accountId: string): Promise<Balance> {
  const cacheKey = `bal:${accountId}`;
  const cached = await svc.kv.get(cacheKey);
  if (cached) return JSON.parse(cached) as Balance;
  const b = await svc.store.balance(accountId);
  await svc.kv.set(cacheKey, JSON.stringify(b), BALANCE_CACHE_TTL);
  return b;
}

export async function forgetBalance(svc: Services, accountId: string): Promise<void> {
  await svc.kv.del(`bal:${accountId}`);
}

/** Konto mit gekauftem Guthaben (nur live-Schlüssel)? */
export function isPaid(auth: Auth, b: Balance): boolean {
  return auth.mode === 'live' && b.hasPurchase && b.credits > 0;
}

/** Requests pro Minute je Schlüssel; liefert eine 429-Antwort oder null. */
export async function rateLimit(ctx: ApiContext, svc: Services, auth: Auth, paid: boolean): Promise<Response | null> {
  const minute = Math.floor(Date.now() / 60_000);
  const n = await svc.kv.incr(`rl:${auth.keyId}:${minute}`, 120);
  const limit = paid ? RATE_PER_MINUTE.paid : RATE_PER_MINUTE.free;
  if (n > limit) {
    return problem('rate-limited', ctx.locale, ctx.requestId, { headers: { 'Retry-After': retryAfterMinute() } });
  }
  return null;
}

export function usageKey(auth: Auth, kind: UsageKind, p = period()): string {
  return `use:${auth.accountId}:${auth.mode}:${kind}:${p.id}`;
}

export async function usageOf(svc: Services, auth: Auth, kind: UsageKind): Promise<number> {
  return Number((await svc.kv.get(usageKey(auth, kind))) ?? '0');
}

/** Verbrauch zählen (nur nach Erfolg). 40 Tage Aufbewahrung, danach automatisch gelöscht. */
export async function countUsage(svc: Services, auth: Auth, kind: UsageKind): Promise<number> {
  return svc.kv.incr(usageKey(auth, kind), 40 * 24 * 3600);
}

/** Monatsgrenze für GiroCode bzw. Prüfung. */
export function monthlyLimit(kind: Exclude<UsageKind, 'einvoice'>, paid: boolean): number {
  return paid ? PAID_LIMITS[kind] : FREE_LIMITS[kind];
}

export function usageHeaders(used: number, limit: number): Record<string, string> {
  return { 'X-Quota-Limit': String(limit), 'X-Quota-Remaining': String(Math.max(0, limit - used)) };
}
