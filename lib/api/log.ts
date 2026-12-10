/**
 * Einziger Logger der API. Schreibt genau eine Zeile pro Request mit festen Feldern –
 * nie Request-Bodys, Fehlermeldungen, Header-Werte oder Rechnungsinhalte.
 * Alle anderen API-Dateien dürfen weder console.* noch process.stdout/stderr verwenden
 * (ESLint, lib/api/eslint-guard.mjs).
 */

export interface RequestLog {
  /** zufällige Request-ID (ohne Bezug zum Inhalt) */
  rid: string;
  /** Routenname, z. B. "einvoice" */
  route: string;
  status: number;
  ms: number;
  /** Problem-Typ bei Fehlern, z. B. "validation" */
  problem?: string;
  /** Anzeige-Präfix des Schlüssels, z. B. "gcg_live_Ab12" */
  key?: string;
  /** Klasse eines abgefangenen Fehlers, z. B. "TypeError" – nie die Meldung */
  error?: string;
}

const SAFE = /^[A-Za-z0-9_.:-]{0,64}$/;

/** Nur Werte aus einem festen Zeichenvorrat; alles andere wird verworfen. */
function safe(v: string | undefined): string | undefined {
  return v !== undefined && SAFE.test(v) ? v : undefined;
}

export function logRequest(entry: RequestLog): void {
  const line = {
    t: new Date().toISOString(),
    api: 'v1',
    rid: safe(entry.rid),
    route: safe(entry.route),
    status: Number.isInteger(entry.status) ? entry.status : 0,
    ms: Math.round(entry.ms),
    problem: safe(entry.problem),
    key: safe(entry.key),
    error: safe(entry.error),
  };
  process.stdout.write(`${JSON.stringify(line)}\n`);
}
