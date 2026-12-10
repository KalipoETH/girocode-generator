/**
 * Gemeinsame Dienste der API (einmal pro Funktionsinstanz): Speicher, Assets, Mailversand.
 */
import { appendFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { EInvoiceAssets } from '../einvoice/model';
import { localFlag } from './config';
import { MemoryKv, UpstashKv, type Kv } from './kv';
import { MemoryStore, PgStore, type Store } from './store';

export interface Services {
  kv: Kv;
  store: Store;
}

let services: Promise<Services> | undefined;

export function getServices(): Promise<Services> {
  services ??= (async () => {
    if (localFlag('API_STORE') === 'memory') return { kv: new MemoryKv(), store: new MemoryStore() };
    return { kv: UpstashKv.fromEnv(), store: await PgStore.fromEnv() };
  })().catch((e) => {
    services = undefined;
    throw e;
  });
  return services;
}

let assets: Promise<EInvoiceAssets & { brandFont: Uint8Array }> | undefined;

/**
 * Fonts und ICC-Profil aus lib/einvoice/assets (per File-Tracing in die Funktion gebündelt,
 * siehe outputFileTracingIncludes in next.config.ts). Einmal gelesen, danach im Speicher.
 */
export function getAssets(): Promise<EInvoiceAssets & { brandFont: Uint8Array }> {
  assets ??= (async () => {
    const dir = join(process.cwd(), 'lib', 'einvoice', 'assets');
    const [fontRegular, fontBold, iccProfile] = await Promise.all([
      readFile(join(dir, 'NotoSans-Regular.ttf')),
      readFile(join(dir, 'NotoSans-Bold.ttf')),
      readFile(join(dir, 'sRGB-v2-magic.icc')),
    ]);
    const regular = new Uint8Array(fontRegular);
    return { fontRegular: regular, fontBold: new Uint8Array(fontBold), iccProfile: new Uint8Array(iccProfile), brandFont: regular };
  })().catch((e) => {
    assets = undefined;
    throw e;
  });
  return assets;
}

/** Versand einer E-Mail: Resend, oder lokal/CI in eine Outbox-Datei (API_MAIL_OUTBOX). */
export async function sendMail(to: string, subject: string, text: string): Promise<void> {
  const outbox = localFlag('API_MAIL_OUTBOX');
  if (outbox) {
    await appendFile(outbox, `${JSON.stringify({ to, subject, text })}\n`);
    return;
  }
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error('RESEND_API_KEY fehlt');
  const { Resend } = await import('resend');
  const { error } = await new Resend(apiKey).emails.send({
    from: process.env.API_MAIL_FROM ?? 'GiroCode Generator <api@girocodegenerator.com>',
    to,
    subject,
    text,
  });
  if (error) throw new Error('Mailversand fehlgeschlagen');
}

/** Nur für Tests: Outbox lesen. */
export async function readOutbox(path: string): Promise<{ to: string; subject: string; text: string }[]> {
  const raw = await readFile(path, 'utf8').catch(() => '');
  return raw
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l));
}
