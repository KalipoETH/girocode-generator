/**
 * Schlüssel-Wert-Speicher für Zähler, Rate-Limits, Schlüssel-Cache und Magic-Link-Tokens.
 * Produktion/Preview: Upstash Redis (REST, Region Frankfurt). CI: echter Redis hinter einem
 * Upstash-kompatiblen REST-Proxy. Lokal ohne Redis: API_STORE=memory (nie bei Vercel).
 *
 * Gespeichert werden nur Zähler, IDs und HMACs – nie Rechnungs- oder GiroCode-Inhalte.
 */
import { Redis } from '@upstash/redis';

export interface Kv {
  /** Zähler erhöhen; der Schlüssel läuft nach ttl Sekunden ab. Liefert den neuen Wert. */
  incr(key: string, ttlSeconds: number): Promise<number>;
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  del(key: string): Promise<void>;
  /** Lesen und löschen in einem Schritt (Einmal-Tokens). */
  getdel(key: string): Promise<string | null>;
}

export class UpstashKv implements Kv {
  private readonly redis: Redis;

  constructor(redis: Redis) {
    this.redis = redis;
  }

  static fromEnv(): UpstashKv {
    const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
    if (!url || !token) throw new Error('Redis-Zugang fehlt (UPSTASH_REDIS_REST_URL/TOKEN)');
    return new UpstashKv(new Redis({ url, token, automaticDeserialization: false, enableTelemetry: false }));
  }

  async incr(key: string, ttlSeconds: number): Promise<number> {
    const [value] = await this.redis.multi().incr(key).expire(key, ttlSeconds).exec<[number, number]>();
    return Number(value);
  }

  async get(key: string): Promise<string | null> {
    const v = await this.redis.get<string>(key);
    return v === null || v === undefined ? null : String(v);
  }

  async set(key: string, value: string, ttlSeconds: number): Promise<void> {
    await this.redis.set(key, value, { ex: ttlSeconds });
  }

  async del(key: string): Promise<void> {
    await this.redis.del(key);
  }

  async getdel(key: string): Promise<string | null> {
    const v = await this.redis.getdel<string>(key);
    return v === null || v === undefined ? null : String(v);
  }
}

/** Nur für lokale Entwicklung und Unit-Tests. */
export class MemoryKv implements Kv {
  private readonly data = new Map<string, { value: string; until: number }>();

  private live(key: string) {
    const e = this.data.get(key);
    if (!e) return undefined;
    if (e.until <= Date.now()) {
      this.data.delete(key);
      return undefined;
    }
    return e;
  }

  async incr(key: string, ttlSeconds: number): Promise<number> {
    const next = Number(this.live(key)?.value ?? '0') + 1;
    this.data.set(key, { value: String(next), until: Date.now() + ttlSeconds * 1000 });
    return next;
  }

  async get(key: string): Promise<string | null> {
    return this.live(key)?.value ?? null;
  }

  async set(key: string, value: string, ttlSeconds: number): Promise<void> {
    this.data.set(key, { value, until: Date.now() + ttlSeconds * 1000 });
  }

  async del(key: string): Promise<void> {
    this.data.delete(key);
  }

  async getdel(key: string): Promise<string | null> {
    const v = this.live(key)?.value ?? null;
    this.data.delete(key);
    return v;
  }
}
