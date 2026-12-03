import {
  AmountError,
  MAX_AMOUNT_CENTS,
  MIN_AMOUNT_CENTS,
  formatCents,
  parseAmount,
} from './amount';

export function sanitizeIBAN(raw: string): string {
  return raw.toUpperCase().replace(/\s+/g, '');
}

export function ibanIsValid(iban: string): boolean {
  iban = sanitizeIBAN(iban);
  if (iban.length < 15 || iban.length > 34) return false;
  const r = iban.slice(4) + iban.slice(0, 4);
  const ex = r.replace(/[A-Z]/g, (ch) => (ch.charCodeAt(0) - 55).toString());
  let rem = 0;
  for (const d of ex) {
    rem = (rem * 10 + +d) % 97;
  }
  return rem === 1;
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

export interface GiroCodeParams {
  name: string;
  iban: string;
  amount?: number | string;
  purpose?: string;
  bic?: string;
}

/**
 * Erzeugt den EPC-/GiroCode-Payload.
 *
 * Zeilen:
 * 1: BCD
 * 2: 001
 * 3: 1
 * 4: SCT
 * 5: BIC (optional, sonst leer)
 * 6: Name
 * 7: IBAN
 * 8: EUR{betrag} – optional gemäß EPC069-12, bleibt leer wenn kein Betrag angegeben
 * 9: (leer)
 * 10: (leer)
 * 11: Verwendungszweck
 */
export function buildEPC(params: GiroCodeParams): string {
  const ibanSanitized = sanitizeIBAN(params.iban);

  if (!ibanIsValid(ibanSanitized)) {
    throw new Error('Ungültige IBAN');
  }

  const hasAmount = params.amount !== undefined && String(params.amount).trim() !== '';
  const amountLine = hasAmount ? `EUR${toAmountEUR(params.amount as number | string)}` : '';
  const bic = (params.bic ?? '').trim().toUpperCase();
  const name = params.name.trim();
  const purpose = (params.purpose ?? '').trim().slice(0, 140);

  const lines = [
    'BCD',
    '001',
    '1',
    'SCT',
    bic,
    name,
    ibanSanitized,
    amountLine,
    '',
    '',
    purpose,
  ];

  return lines.join('\n');
}

