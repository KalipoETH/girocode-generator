/**
 * Betragsberechnung nach EN 16931 – ausschließlich mit Ganzzahlen (BigInt).
 *
 * - Positionsbetrag BT-131 = Menge × Einzelpreis, kaufmännisch auf Cent gerundet.
 * - Steuer je Kategorie/Satz (BT-117) = Summe der Positionsbeträge der Gruppe × Satz,
 *   EINMAL auf Cent gerundet (BR-CO-17) – nicht je Position.
 * - Rundung: kaufmännisch, .5 weg von null.
 */
import type { EInvoice, VatCategory } from './model';

const QTY_SCALE = 4; // Nachkommastellen Menge
const PRICE_SCALE = 4; // Nachkommastellen Einzelpreis
const RATE_SCALE = 2; // Nachkommastellen Steuersatz

// BigInt-Konstanten statt Literalen (tsconfig target ES2017 kennt keine 0n-Literale)
const ZERO = BigInt(0);
const ONE = BigInt(1);
const TWO = BigInt(2);
const TEN = BigInt(10);
const TEN_THOUSAND = BigInt(10000);

export class DecimalFormatError extends Error {
  readonly value: string;
  readonly maxDecimals: number;
  constructor(value: string, maxDecimals: number) {
    super(`Ungültige Dezimalzahl "${value}" (max. ${maxDecimals} Nachkommastellen)`);
    this.value = value;
    this.maxDecimals = maxDecimals;
  }
}

/** "12.345" mit scale 4 → 123450n. Wirft DecimalFormatError bei ungültiger Eingabe. */
export function parseScaled(value: string, scale: number): bigint {
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(value.trim());
  if (!m || (m[3] ?? '').length > scale) throw new DecimalFormatError(value, scale);
  const [, sign, int, frac = ''] = m;
  const n = BigInt(int + frac.padEnd(scale, '0'));
  return sign === '-' ? -n : n;
}

/** Ganzzahl-Division mit kaufmännischer Rundung (.5 weg von null). */
export function divRound(numerator: bigint, denominator: bigint): bigint {
  const neg = numerator < ZERO !== denominator < ZERO;
  const n = numerator < ZERO ? -numerator : numerator;
  const d = denominator < ZERO ? -denominator : denominator;
  const q = (n * TWO + d) / (d * TWO);
  return neg ? -q : q;
}

const pow10 = (e: number): bigint => {
  let r = ONE;
  for (let i = 0; i < e; i++) r *= TEN;
  return r;
};

/** Skalierte Ganzzahl → Dezimal-String mit genau `decimals` Stellen. */
export function formatScaled(value: bigint, scale: number, decimals = scale): string {
  const v = scale > decimals ? divRound(value, pow10(scale - decimals)) : value * pow10(decimals - scale);
  const neg = v < ZERO;
  const s = (neg ? -v : v).toString().padStart(decimals + 1, '0');
  const out = decimals === 0 ? s : `${s.slice(0, -decimals)}.${s.slice(-decimals)}`;
  return neg ? `-${out}` : out;
}

/** Wie formatScaled, aber mit entfernten Nullen am Ende (min. `minDecimals` Stellen). */
export function formatTrimmed(value: bigint, scale: number, minDecimals = 0): string {
  let s = formatScaled(value, scale);
  if (scale === 0) return s;
  s = s.replace(/0+$/, '');
  const [int, frac = ''] = s.split('.');
  const f = frac.padEnd(minDecimals, '0');
  return f ? `${int}.${f}` : int;
}

export const formatCents = (cents: bigint) => formatScaled(cents, 2);
export const formatRate = (hundredths: bigint) => formatTrimmed(hundredths, RATE_SCALE);
export const formatQuantity = (q: bigint) => formatTrimmed(q, QTY_SCALE);
export const formatPrice = (p: bigint) => formatTrimmed(p, PRICE_SCALE, 2);

export interface CalculatedLine {
  index: number;
  quantity: bigint; // scale 4
  unitPrice: bigint; // scale 4
  rate: bigint; // scale 2 (Hundertstel-Prozent)
  netCents: bigint; // BT-131
}

export interface VatBreakdown {
  category: VatCategory;
  rate: bigint; // scale 2
  basisCents: bigint; // BT-116
  taxCents: bigint; // BT-117
  exemptionReason?: string; // BT-120
}

export interface InvoiceTotals {
  lineTotalCents: bigint; // BT-106
  taxBasisCents: bigint; // BT-109 (keine Zu-/Abschläge im MVP)
  taxTotalCents: bigint; // BT-110
  grandTotalCents: bigint; // BT-112
  duePayableCents: bigint; // BT-115 (keine Anzahlungen im MVP)
}

export interface CalculatedInvoice {
  lines: CalculatedLine[];
  breakdown: VatBreakdown[];
  totals: InvoiceTotals;
}

export function calculateInvoice(invoice: EInvoice, defaultExemptionReason: string): CalculatedInvoice {
  const lines: CalculatedLine[] = invoice.lines.map((line, index) => {
    const quantity = parseScaled(line.quantity, QTY_SCALE);
    const unitPrice = parseScaled(line.unitPrice, PRICE_SCALE);
    const rate = parseScaled(line.vatRate, RATE_SCALE);
    // quantity × price hat Skala 8 → auf Cent (Skala 2) runden
    const netCents = divRound(quantity * unitPrice, pow10(QTY_SCALE + PRICE_SCALE - 2));
    return { index, quantity, unitPrice, rate, netCents };
  });

  const groups = new Map<string, VatBreakdown>();
  invoice.lines.forEach((line, i) => {
    const calc = lines[i];
    const key = `${line.vatCategory}|${calc.rate}`;
    const g = groups.get(key);
    if (g) g.basisCents += calc.netCents;
    else
      groups.set(key, {
        category: line.vatCategory,
        rate: calc.rate,
        basisCents: calc.netCents,
        taxCents: ZERO,
        exemptionReason:
          line.vatCategory === 'E' ? invoice.vatExemptionReason || defaultExemptionReason : undefined,
      });
  });

  const breakdown = [...groups.values()].map((g) => ({
    ...g,
    // BR-CO-17: Basis × Satz / 100, Satz hat Skala 2 → / 10 000
    taxCents: divRound(g.basisCents * g.rate, TEN_THOUSAND),
  }));

  const lineTotalCents = lines.reduce((s, l) => s + l.netCents, ZERO);
  const taxTotalCents = breakdown.reduce((s, b) => s + b.taxCents, ZERO);
  const grandTotalCents = lineTotalCents + taxTotalCents;

  return {
    lines,
    breakdown,
    totals: {
      lineTotalCents,
      taxBasisCents: lineTotalCents,
      taxTotalCents,
      grandTotalCents,
      duePayableCents: grandTotalCents,
    },
  };
}
