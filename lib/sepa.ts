/**
 * SEPA-Länder mit IBAN-Länge (SWIFT IBAN Registry) und IBAN-Validierung.
 *
 * Grundlage: EPC409-09 "List of SEPA Scheme Countries". Gebiete ohne eigenen
 * IBAN-Ländercode nutzen die IBAN ihres Mutterlands (z. B. Åland → FI,
 * französische Überseegebiete → FR, Jersey/Guernsey/Isle of Man → GB) und
 * sind dadurch abgedeckt.
 */
export const SEPA_IBAN_LENGTHS: Readonly<Record<string, number>> = {
  // EU
  AT: 20, BE: 16, BG: 22, CY: 28, CZ: 24, DE: 22, DK: 18, EE: 20, ES: 24,
  FI: 18, FR: 27, GR: 27, HR: 21, HU: 28, IE: 22, IT: 27, LT: 20, LU: 20,
  LV: 21, MT: 31, NL: 18, PL: 28, PT: 25, RO: 24, SE: 24, SI: 19, SK: 24,
  // übriger EWR
  IS: 26, LI: 21, NO: 15,
  // SEPA außerhalb des EWR
  AD: 24, AL: 28, CH: 21, GB: 22, GI: 23, MC: 27, MD: 24, ME: 22, MK: 19,
  RS: 22, SM: 27, VA: 22,
};

/** SEPA-Länder außerhalb des EWR: hier ist die BIC im GiroCode Pflicht (EPC069-12). */
export const NON_EEA_SEPA_COUNTRIES: readonly string[] = [
  'CH', 'GB', 'MC', 'SM', 'VA', 'AD', 'AL', 'MD', 'ME', 'MK', 'RS', 'GI',
];

export type IbanErrorCode =
  | 'required'
  | 'invalid_format'
  | 'not_sepa'
  | 'wrong_length'
  | 'invalid_checksum';

export function sanitizeIBAN(raw: string): string {
  return raw.toUpperCase().replace(/\s+/g, '');
}

export function ibanCountry(iban: string): string {
  return sanitizeIBAN(iban).slice(0, 2);
}

/** Liefert null, wenn die IBAN eine gültige SEPA-IBAN ist, sonst den Fehlercode. */
export function validateSepaIban(raw: string): IbanErrorCode | null {
  const iban = sanitizeIBAN(raw);
  if (iban === '') return 'required';
  if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]+$/.test(iban)) return 'invalid_format';
  const expectedLength = SEPA_IBAN_LENGTHS[iban.slice(0, 2)];
  if (expectedLength === undefined) return 'not_sepa';
  if (iban.length !== expectedLength) return 'wrong_length';

  const rearranged = iban.slice(4) + iban.slice(0, 4);
  const numeric = rearranged.replace(/[A-Z]/g, (ch) => (ch.charCodeAt(0) - 55).toString());
  let rem = 0;
  for (const d of numeric) rem = (rem * 10 + Number(d)) % 97;
  return rem === 1 ? null : 'invalid_checksum';
}

export function bicRequiredForIban(iban: string): boolean {
  return NON_EEA_SEPA_COUNTRIES.includes(ibanCountry(iban));
}

const BIC_RE = /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/;

export function sanitizeBIC(raw: string): string {
  return raw.toUpperCase().replace(/\s+/g, '');
}

/** BIC-Struktur (ISO 9362): 4 Buchstaben Institut, 2 Buchstaben Land, 2 Zeichen Ort, optional 3 Zeichen Filiale. */
export function bicFormatValid(raw: string): boolean {
  return BIC_RE.test(sanitizeBIC(raw));
}
