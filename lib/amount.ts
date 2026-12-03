/**
 * Gemeinsamer, locale-unabhängiger Betrags-Parser für GiroCode-Beträge.
 *
 * Regeln:
 *  - Leerzeichen und ein führendes/abschließendes "€" bzw. "EUR" werden ignoriert.
 *  - "," und "." gemeinsam → das LETZTE Zeichen ist der Dezimaltrenner, das andere
 *    trennt Tausendergruppen (je 3 Ziffern): 1.234,50 · 1,234.50 · 1.234.567,89
 *  - Nur eine Trennzeichen-Art:
 *      mehrfach (1.234.567)            → Tausendertrenner → Ganzzahl
 *      einmal, 1–2 Ziffern danach      → Dezimaltrenner (12,5 · 0,29 · 12.50)
 *      einmal, genau 3 Ziffern danach  → mehrdeutig (1.234 / 1,234) → Fehler
 *  - Mehr als 2 Nachkommastellen, Buchstaben, Exponenten, Vorzeichen → Fehler.
 *  - Bereich 0,01 – 999.999.999,99.
 *  - Leer → kein Betrag.
 *
 * Gerechnet wird ausschließlich in ganzen Cent, nie mit gerundeten Floats.
 */

export const MIN_AMOUNT_CENTS = 1;
export const MAX_AMOUNT_CENTS = 99_999_999_999; // 999.999.999,99

export type AmountErrorReason = 'invalid' | 'ambiguous' | 'decimals' | 'range';

export type AmountParseResult =
  | { kind: 'empty' }
  | { kind: 'ok'; cents: number; value: string }
  | { kind: 'error'; reason: AmountErrorReason };

export type DecimalParseResult =
  | { kind: 'empty' }
  | { kind: 'ok'; hundredths: number }
  | { kind: 'error'; reason: AmountErrorReason };

/** Formatiert ganze Cent als EPC-Betrag mit Dezimalpunkt, z. B. 123450 → "1234.50". */
export function formatCents(cents: number): string {
  const whole = Math.floor(cents / 100);
  const rest = cents % 100;
  return `${whole}.${rest.toString().padStart(2, '0')}`;
}

function stripCurrencyAndSpaces(input: string): string {
  let s = input.trim();
  s = s.replace(/^(€|EUR)/i, '').replace(/(€|EUR)$/i, '');
  // alle Arten von Leerzeichen (inkl. geschütztes/schmales Leerzeichen)
  return s.replace(/[\s   ]+/g, '');
}

/**
 * Zerlegt eine Dezimalzahl in Hundertstel (z. B. Cent).
 * Liefert nur die Format-Prüfung; Bereichsprüfungen macht der Aufrufer.
 */
export function parseDecimal(input: string): DecimalParseResult {
  if (input.trim() === '') return { kind: 'empty' };

  const s = stripCurrencyAndSpaces(input);
  if (s === '' || !/^[0-9.,]+$/.test(s) || !/[0-9]/.test(s)) {
    return { kind: 'error', reason: 'invalid' };
  }

  const hasDot = s.includes('.');
  const hasComma = s.includes(',');
  let intPart: string;
  let fracPart = '';

  if (hasDot && hasComma) {
    const decSep = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ',';
    const thouSep = decSep === '.' ? ',' : '.';
    const decIdx = s.lastIndexOf(decSep);
    const intRaw = s.slice(0, decIdx);
    fracPart = s.slice(decIdx + 1);
    if (intRaw.includes(decSep)) return { kind: 'error', reason: 'invalid' };
    const groups = intRaw.split(thouSep);
    const groupsValid =
      groups.length >= 2 &&
      /^[0-9]{1,3}$/.test(groups[0]) &&
      groups.slice(1).every((g) => /^[0-9]{3}$/.test(g));
    if (!groupsValid) return { kind: 'error', reason: 'invalid' };
    intPart = groups.join('');
    if (fracPart.length === 0 || !/^[0-9]+$/.test(fracPart)) {
      return { kind: 'error', reason: 'invalid' };
    }
    if (fracPart.length > 2) return { kind: 'error', reason: 'decimals' };
  } else if (hasDot || hasComma) {
    const sep = hasDot ? '.' : ',';
    const parts = s.split(sep);
    if (parts.length > 2) {
      // mehrfach → Tausendertrenner
      const valid =
        /^[0-9]{1,3}$/.test(parts[0]) && parts.slice(1).every((g) => /^[0-9]{3}$/.test(g));
      if (!valid) return { kind: 'error', reason: 'invalid' };
      intPart = parts.join('');
    } else {
      const [before, after] = parts;
      if (after.length === 0) return { kind: 'error', reason: 'invalid' };
      if (after.length <= 2) {
        intPart = before;
        fracPart = after;
      } else if (after.length === 3 && /^[1-9][0-9]{0,2}$/.test(before)) {
        // 1.234 / 1,234: könnte 1234 oder 1,234 heißen
        return { kind: 'error', reason: 'ambiguous' };
      } else {
        // z. B. 0.001 oder 1234.567: kann kein Tausendertrenner sein
        return { kind: 'error', reason: 'decimals' };
      }
    }
  } else {
    intPart = s;
  }

  intPart = intPart.replace(/^0+(?=[0-9])/, '');
  if (intPart === '') intPart = '0';
  // Schutz vor riesigen Zahlen (Number-Präzision)
  if (intPart.length > 13) return { kind: 'error', reason: 'range' };

  const hundredths = Number(intPart) * 100 + Number(fracPart.padEnd(2, '0') || '0');
  return { kind: 'ok', hundredths };
}

/** Parst einen Überweisungsbetrag in EUR (0,01 – 999.999.999,99). */
export function parseAmount(input: string): AmountParseResult {
  const r = parseDecimal(input);
  if (r.kind !== 'ok') return r;
  if (r.hundredths < MIN_AMOUNT_CENTS || r.hundredths > MAX_AMOUNT_CENTS) {
    return { kind: 'error', reason: 'range' };
  }
  return { kind: 'ok', cents: r.hundredths, value: formatCents(r.hundredths) };
}

/**
 * Parst einen Wert aus einem <input type="number">: Der Browser liefert immer eine
 * Zahl mit Dezimalpunkt ohne Tausendertrenner (z. B. "33.333"). Deshalb keine
 * Mehrdeutigkeits-Prüfung – "33.333" heißt 33,333 und ergibt den Fehler "decimals".
 */
export function parseDotDecimal(input: string): DecimalParseResult {
  const s = input.trim();
  if (s === '') return { kind: 'empty' };
  const m = /^([0-9]*)(?:\.([0-9]*))?$/.exec(s);
  if (!m || !/[0-9]/.test(s)) return { kind: 'error', reason: 'invalid' };
  const intPart = m[1].replace(/^0+(?=[0-9])/, '') || '0';
  const fracPart = m[2] ?? '';
  if (fracPart.length > 2) return { kind: 'error', reason: 'decimals' };
  if (intPart.length > 13) return { kind: 'error', reason: 'range' };
  return { kind: 'ok', hundredths: Number(intPart) * 100 + Number(fracPart.padEnd(2, '0')) };
}

/** Wie parseAmount, aber für Werte aus <input type="number"> (siehe parseDotDecimal). */
export function parseDotAmount(input: string): AmountParseResult {
  const r = parseDotDecimal(input);
  if (r.kind !== 'ok') return r;
  if (r.hundredths < MIN_AMOUNT_CENTS || r.hundredths > MAX_AMOUNT_CENTS) {
    return { kind: 'error', reason: 'range' };
  }
  return { kind: 'ok', cents: r.hundredths, value: formatCents(r.hundredths) };
}

export class AmountError extends Error {
  readonly reason: AmountErrorReason;

  constructor(reason: AmountErrorReason) {
    super(`Ungültiger Betrag (${reason})`);
    this.reason = reason;
    this.name = 'AmountError';
  }
}

type AmountLocale = 'de' | 'en' | 'fr' | 'es' | 'it';

const AMOUNT_ERROR_TEXTS: Record<AmountLocale, Record<AmountErrorReason | 'required', string>> = {
  de: {
    ambiguous: 'Bitte eindeutig eingeben, z. B. 1234 oder 1.234,00',
    decimals: 'Betrag darf höchstens 2 Nachkommastellen haben.',
    range: 'Betrag muss zwischen 0,01 und 999.999.999,99 € liegen.',
    invalid: 'Ungültiger Betrag – bitte nur Ziffern eingeben, z. B. 1234,50',
    required: 'Bitte einen Betrag eingeben.',
  },
  en: {
    ambiguous: 'Please enter it unambiguously, e.g. 1234 or 1,234.00',
    decimals: 'The amount may have at most 2 decimal places.',
    range: 'The amount must be between 0.01 and 999,999,999.99 €.',
    invalid: 'Invalid amount – please use digits only, e.g. 1234.50',
    required: 'Please enter an amount.',
  },
  fr: {
    ambiguous: 'Veuillez saisir le montant sans ambiguïté, p. ex. 1234 ou 1.234,00',
    decimals: 'Le montant ne peut pas avoir plus de 2 décimales.',
    range: 'Le montant doit être compris entre 0,01 et 999 999 999,99 €.',
    invalid: 'Montant invalide – veuillez saisir uniquement des chiffres, p. ex. 1234,50',
    required: 'Veuillez saisir un montant.',
  },
  es: {
    ambiguous: 'Introdúcelo de forma inequívoca, p. ej. 1234 o 1.234,00',
    decimals: 'El importe puede tener como máximo 2 decimales.',
    range: 'El importe debe estar entre 0,01 y 999.999.999,99 €.',
    invalid: 'Importe no válido: usa solo cifras, p. ej. 1234,50',
    required: 'Introduce un importe.',
  },
  it: {
    ambiguous: 'Inserisci l’importo in modo univoco, ad es. 1234 o 1.234,00',
    decimals: 'L’importo può avere al massimo 2 decimali.',
    range: 'L’importo deve essere compreso tra 0,01 e 999.999.999,99 €.',
    invalid: 'Importo non valido – usa solo cifre, ad es. 1234,50',
    required: 'Inserisci un importo.',
  },
};

export function amountErrorText(
  reason: AmountErrorReason | 'required',
  locale: AmountLocale = 'de',
): string {
  return (AMOUNT_ERROR_TEXTS[locale] ?? AMOUNT_ERROR_TEXTS.de)[reason];
}
