import {
  AmountError,
  MAX_AMOUNT_CENTS,
  MIN_AMOUNT_CENTS,
  formatCents,
  parseAmount,
  type AmountErrorReason,
} from './amount';
import {
  bicFormatValid,
  bicRequiredForIban,
  ibanCountry,
  sanitizeBIC,
  sanitizeIBAN,
  validateSepaIban,
  type IbanErrorCode,
} from './sepa';

export { sanitizeIBAN } from './sepa';

/** true, wenn die IBAN eine gültige SEPA-IBAN ist (Land, Länge, Mod-97). */
export function ibanIsValid(iban: string): boolean {
  return validateSepaIban(iban) === null;
}

/**
 * Formatiert einen Betrag als EUR-String mit genau zwei Dezimalstellen und Dezimalpunkt.
 * Strings werden mit dem gemeinsamen Parser (lib/amount.ts) gelesen – z. B.
 * "1.234,50" -> "1234.50", "12,5" -> "12.50". Mehrdeutige oder ungültige Eingaben
 * (z. B. "1.234", "0.001", "1e3") werfen einen AmountError; es wird nie still gerundet.
 */
export function toAmountEUR(value: number | string): string {
  if (typeof value === 'string') {
    const parsed = parseAmount(value);
    if (parsed.kind === 'ok') return parsed.value;
    throw new AmountError(parsed.kind === 'error' ? parsed.reason : 'invalid');
  }

  if (!Number.isFinite(value)) throw new AmountError('invalid');
  const cents = Math.round(value * 100);
  if (Math.abs(value * 100 - cents) > 1e-6) throw new AmountError('decimals');
  if (cents < MIN_AMOUNT_CENTS || cents > MAX_AMOUNT_CENTS) throw new AmountError('range');
  return formatCents(cents);
}

// ─── RF-Gläubigerreferenz (ISO 11649) ──────────────────────────────────────

/** "RF" + 2 Prüfziffern + 1–21 alphanumerische Zeichen; gültig wenn mod 97 = 1. */
export function isValidRFReference(input: string): boolean {
  const ref = input.replace(/\s+/g, '').toUpperCase();
  if (!/^RF[0-9]{2}[A-Z0-9]{1,21}$/.test(ref)) return false;
  const rearranged = ref.slice(4) + ref.slice(0, 4);
  const numeric = rearranged.replace(/[A-Z]/g, (ch) => String(ch.charCodeAt(0) - 55));
  let rem = 0;
  for (const ch of numeric) rem = (rem * 10 + Number(ch)) % 97;
  return rem === 1;
}

/** Sieht aus wie eine RF-Referenz (RF + 2 Ziffern + nur Buchstaben/Ziffern/Leerzeichen). */
function looksLikeRFReference(input: string): boolean {
  return /^RF[0-9]{2}[A-Z0-9 ]+$/i.test(input.trim());
}

// ─── EPC-Payload (EPC069-12 v3.0, Version 002) ─────────────────────────────

export const EPC_MAX_BYTES = 331;
export const EPC_MAX_NAME = 70;
export const EPC_MAX_STRUCTURED = 35;
export const EPC_MAX_UNSTRUCTURED = 140;
export const EPC_MAX_INFO = 70;

export interface GiroCodeParams {
  name: string;
  iban: string;
  bic?: string;
  amount?: number | string;
  /** Verwendungszweck: gültige RF-Referenz → Zeile 10, sonst Freitext → Zeile 11. */
  purpose?: string;
  /** Hinweis an den Zahler (Zeile 12, optional). */
  info?: string;
}

export type EpcError =
  | { field: 'name'; code: 'required' | 'too_long' }
  | { field: 'iban'; code: IbanErrorCode; country: string }
  | { field: 'bic'; code: 'invalid_format' | 'required_non_eea'; country: string }
  | { field: 'amount'; code: AmountErrorReason }
  | { field: 'purpose'; code: 'rf_invalid' | 'too_long' }
  | { field: 'info'; code: 'too_long' }
  | { field: 'payload'; code: 'too_many_bytes'; bytes: number };

export class EpcValidationError extends Error {
  readonly error: EpcError;

  constructor(error: EpcError) {
    super(`Ungültige GiroCode-Daten (${error.field}: ${error.code})`);
    this.name = 'EpcValidationError';
    this.error = error;
  }
}

export type EpcBuildResult = { ok: true; payload: string } | { ok: false; error: EpcError };

/** Zeilenumbrüche (CR, LF, CRLF) in Feldern → ein Leerzeichen; sie dürfen nie Payload-Zeilen erzeugen. */
function singleLine(value: string | undefined): string {
  return (value ?? '').replace(/\r\n|\r|\n/g, ' ').trim();
}

/** Länge in Zeichen (Unicode-Codepoints), wie die EPC-Feldgrenzen gemeint sind. */
function charLength(value: string): number {
  return Array.from(value).length;
}

export function epcByteLength(payload: string): number {
  return new TextEncoder().encode(payload).length;
}

/**
 * Prüft die Daten und erzeugt den GiroCode-Payload.
 *
 *  1 BCD · 2 002 · 3 1 (UTF-8) · 4 SCT · 5 BIC · 6 Name (max 70) · 7 IBAN
 *  8 Betrag "EUR…" · 9 Purpose (leer) · 10 RF-Referenz (max 35)
 *  11 Verwendungszweck (max 140) · 12 Hinweis an Zahler (max 70)
 *
 * Nach der letzten befüllten Zeile folgt kein Trennzeichen. Felder werden nie still
 * gekürzt: Zu lange Felder oder mehr als 331 UTF-8-Bytes ergeben einen Fehler.
 */
export function tryBuildEPC(params: GiroCodeParams): EpcBuildResult {
  const fail = (error: EpcError): EpcBuildResult => ({ ok: false, error });

  const name = singleLine(params.name);
  if (name === '') return fail({ field: 'name', code: 'required' });
  if (charLength(name) > EPC_MAX_NAME) return fail({ field: 'name', code: 'too_long' });

  const iban = sanitizeIBAN(singleLine(params.iban));
  const country = ibanCountry(iban);
  const ibanError = validateSepaIban(iban);
  if (ibanError) return fail({ field: 'iban', code: ibanError, country });

  const bic = sanitizeBIC(singleLine(params.bic));
  if (bic !== '' && !bicFormatValid(bic)) return fail({ field: 'bic', code: 'invalid_format', country });
  if (bic === '' && bicRequiredForIban(iban)) {
    return fail({ field: 'bic', code: 'required_non_eea', country });
  }

  let amountLine = '';
  const hasAmount = params.amount !== undefined && String(params.amount).trim() !== '';
  if (hasAmount) {
    try {
      amountLine = `EUR${toAmountEUR(params.amount as number | string)}`;
    } catch (err) {
      return fail({ field: 'amount', code: err instanceof AmountError ? err.reason : 'invalid' });
    }
  }

  const purpose = singleLine(params.purpose);
  let structured = '';
  let unstructured = '';
  if (purpose !== '' && looksLikeRFReference(purpose)) {
    if (!isValidRFReference(purpose)) return fail({ field: 'purpose', code: 'rf_invalid' });
    structured = purpose.replace(/\s+/g, '').toUpperCase(); // max 25 ≤ 35
  } else {
    if (charLength(purpose) > EPC_MAX_UNSTRUCTURED) return fail({ field: 'purpose', code: 'too_long' });
    unstructured = purpose;
  }

  const info = singleLine(params.info);
  if (charLength(info) > EPC_MAX_INFO) return fail({ field: 'info', code: 'too_long' });

  const lines = [
    'BCD',
    '002',
    '1',
    'SCT',
    bic,
    name,
    iban,
    amountLine,
    '', // Purpose (Zweck-Code) – nicht verwendet
    structured,
    unstructured,
    info,
  ];
  // Kein Trennzeichen nach der letzten befüllten Zeile
  while (lines[lines.length - 1] === '') lines.pop();
  const payload = lines.join('\n');

  const bytes = epcByteLength(payload);
  if (bytes > EPC_MAX_BYTES) return fail({ field: 'payload', code: 'too_many_bytes', bytes });

  return { ok: true, payload };
}

/** Wie tryBuildEPC, wirft aber einen EpcValidationError bei ungültigen Daten. */
export function buildEPC(params: GiroCodeParams): string {
  const result = tryBuildEPC(params);
  if (!result.ok) throw new EpcValidationError(result.error);
  return result.payload;
}
