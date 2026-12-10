/**
 * Konten, Schlüssel und Guthaben-Buchungsjournal. Produktion/Preview: Neon Postgres
 * (Frankfurt, DATABASE_URL). CI: Postgres-Container. Lokal ohne Datenbank: API_STORE=memory.
 * Schema: db/migrations/*.sql (scripts/api/migrate.ts).
 */
import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import type { KeyMode } from './config';

export interface KeyRecord {
  id: string;
  accountId: string;
  mode: KeyMode;
  prefix: string;
  expiresAt: string | null;
  revokedAt: string | null;
}

export interface NewAccount {
  email: string;
  company: string;
  country: string;
  vatId?: string;
}

export interface NewKey {
  mode: KeyMode;
  prefix: string;
  hmac: string;
}

export type LedgerReason = 'purchase' | 'usage' | 'grant' | 'refund' | 'adjustment';

export interface Balance {
  credits: number;
  hasPurchase: boolean;
}

export interface Store {
  findKey(hmac: string): Promise<KeyRecord | null>;
  /** Konto zur E-Mail anlegen oder vorhandenes liefern. */
  upsertAccount(input: NewAccount): Promise<string>;
  /** Neue Schlüssel ausgeben; noch gültige alte Schlüssel des Kontos laufen bis `oldUntil`. */
  issueKeys(accountId: string, keys: NewKey[], oldUntil: Date): Promise<void>;
  revokeKey(keyId: string): Promise<void>;
  balance(accountId: string): Promise<Balance>;
  /** Bucht 1 Guthaben ab (ref = Request-ID); false, wenn kein Guthaben da ist. */
  consumeCredit(accountId: string, ref: string): Promise<boolean>;
  /** Buchung (Kauf, Gutschrift …); idempotent über (reason, ref). */
  addLedger(accountId: string, delta: number, reason: LedgerReason, ref: string): Promise<void>;
}

// ── Postgres ──────────────────────────────────────────────────────────────────

type Row = Record<string, unknown>;

export class PgStore implements Store {
  private readonly pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  static async fromEnv(): Promise<PgStore> {
    const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
    if (!url) throw new Error('Datenbank-Zugang fehlt (DATABASE_URL)');
    const { Pool } = await import('pg');
    return new PgStore(new Pool({ connectionString: url, max: 3, idleTimeoutMillis: 5_000, connectionTimeoutMillis: 5_000 }));
  }

  private async tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
    const c = await this.pool.connect();
    try {
      await c.query('begin');
      const out = await fn(c);
      await c.query('commit');
      return out;
    } catch (e) {
      await c.query('rollback').catch(() => undefined);
      throw e;
    } finally {
      c.release();
    }
  }

  async findKey(hmac: string): Promise<KeyRecord | null> {
    const { rows } = await this.pool.query<Row>(
      'select id, account_id, mode, prefix, expires_at, revoked_at from api_keys where hmac = $1',
      [hmac],
    );
    const r = rows[0];
    if (!r) return null;
    const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : v ? String(v) : null);
    return {
      id: String(r.id),
      accountId: String(r.account_id),
      mode: r.mode as KeyMode,
      prefix: String(r.prefix),
      expiresAt: iso(r.expires_at),
      revokedAt: iso(r.revoked_at),
    };
  }

  async upsertAccount(a: NewAccount): Promise<string> {
    const { rows } = await this.pool.query<Row>(
      `insert into api_accounts (email, company, country, vat_id, b2b_confirmed_at)
       values ($1, $2, $3, $4, now())
       on conflict (email) do update set email = excluded.email
       returning id`,
      [a.email, a.company, a.country, a.vatId ?? null],
    );
    return String(rows[0].id);
  }

  async issueKeys(accountId: string, keys: NewKey[], oldUntil: Date): Promise<void> {
    await this.tx(async (c) => {
      await c.query(
        `update api_keys set expires_at = $2
         where account_id = $1 and revoked_at is null and (expires_at is null or expires_at > $2)`,
        [accountId, oldUntil],
      );
      for (const k of keys) {
        await c.query('insert into api_keys (account_id, mode, prefix, hmac) values ($1, $2, $3, $4)', [accountId, k.mode, k.prefix, k.hmac]);
      }
    });
  }

  async revokeKey(keyId: string): Promise<void> {
    await this.pool.query('update api_keys set revoked_at = now() where id = $1 and revoked_at is null', [keyId]);
  }

  async balance(accountId: string): Promise<Balance> {
    const { rows } = await this.pool.query<Row>(
      `select coalesce(sum(delta), 0)::int as credits, bool_or(reason = 'purchase') as has_purchase
       from credit_ledger where account_id = $1`,
      [accountId],
    );
    return { credits: Number(rows[0]?.credits ?? 0), hasPurchase: rows[0]?.has_purchase === true };
  }

  async consumeCredit(accountId: string, ref: string): Promise<boolean> {
    return this.tx(async (c) => {
      // Sperre auf das Konto: gleichzeitige Abbuchungen laufen nacheinander
      await c.query('select id from api_accounts where id = $1 for update', [accountId]);
      const { rows } = await c.query<Row>('select coalesce(sum(delta), 0)::int as credits from credit_ledger where account_id = $1', [accountId]);
      if (Number(rows[0]?.credits ?? 0) < 1) return false;
      await c.query(`insert into credit_ledger (account_id, delta, reason, ref) values ($1, -1, 'usage', $2)`, [accountId, ref]);
      return true;
    });
  }

  async addLedger(accountId: string, delta: number, reason: LedgerReason, ref: string): Promise<void> {
    await this.pool.query(
      'insert into credit_ledger (account_id, delta, reason, ref) values ($1, $2, $3, $4) on conflict (reason, ref) do nothing',
      [accountId, delta, reason, ref],
    );
  }
}

// ── Speicher im Arbeitsspeicher (nur lokal/Unit-Tests) ───────────────────────

export class MemoryStore implements Store {
  private readonly accounts = new Map<string, NewAccount & { id: string }>();
  private readonly keys = new Map<string, KeyRecord & { hmac: string }>();
  private readonly ledger: { accountId: string; delta: number; reason: LedgerReason; ref: string }[] = [];

  async findKey(hmac: string): Promise<KeyRecord | null> {
    for (const k of this.keys.values()) {
      if (k.hmac === hmac) {
        const { hmac: _h, ...rest } = k;
        void _h;
        return rest;
      }
    }
    return null;
  }

  async upsertAccount(a: NewAccount): Promise<string> {
    for (const acc of this.accounts.values()) if (acc.email === a.email) return acc.id;
    const id = randomUUID();
    this.accounts.set(id, { ...a, id });
    return id;
  }

  async issueKeys(accountId: string, keys: NewKey[], oldUntil: Date): Promise<void> {
    for (const k of this.keys.values()) {
      if (k.accountId === accountId && !k.revokedAt && (!k.expiresAt || new Date(k.expiresAt) > oldUntil)) {
        k.expiresAt = oldUntil.toISOString();
      }
    }
    for (const k of keys) {
      const id = randomUUID();
      this.keys.set(id, { id, accountId, mode: k.mode, prefix: k.prefix, hmac: k.hmac, expiresAt: null, revokedAt: null });
    }
  }

  async revokeKey(keyId: string): Promise<void> {
    const k = this.keys.get(keyId);
    if (k && !k.revokedAt) k.revokedAt = new Date().toISOString();
  }

  async balance(accountId: string): Promise<Balance> {
    const rows = this.ledger.filter((l) => l.accountId === accountId);
    return { credits: rows.reduce((s, l) => s + l.delta, 0), hasPurchase: rows.some((l) => l.reason === 'purchase') };
  }

  async consumeCredit(accountId: string, ref: string): Promise<boolean> {
    if ((await this.balance(accountId)).credits < 1) return false;
    this.ledger.push({ accountId, delta: -1, reason: 'usage', ref });
    return true;
  }

  async addLedger(accountId: string, delta: number, reason: LedgerReason, ref: string): Promise<void> {
    if (this.ledger.some((l) => l.reason === reason && l.ref === ref)) return;
    this.ledger.push({ accountId, delta, reason, ref });
  }
}
