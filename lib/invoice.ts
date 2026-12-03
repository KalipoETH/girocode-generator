import {
  MAX_AMOUNT_CENTS,
  formatCents,
  parseDotAmount,
  parseDotDecimal,
  type AmountErrorReason,
} from './amount';

/** Rechnungsbeträge in ganzen Cent – einzige Quelle für Formular, PDF-Text und QR-Betrag. */
export interface InvoiceTotals {
  netCents: number;
  vatCents: number;
  grossCents: number;
}

/**
 * Berechnet USt und Brutto kaufmännisch gerundet auf ganze Cent.
 * vatRateHundredths: USt-Satz in Hundertstel-Prozent (19 % → 1900, 7,5 % → 750).
 */
export function computeInvoiceTotals(netCents: number, vatRateHundredths: number): InvoiceTotals {
  // netCents * rate / 10000 – Ganzzahl-Produkt, daher exakte .5-Fälle → aufrunden
  const vatCents = Math.round((netCents * vatRateHundredths) / 10000);
  return { netCents, vatCents, grossCents: netCents + vatCents };
}

export type InvoiceAmountState =
  | { kind: 'ok'; totals: InvoiceTotals; vatRate: number; grossValue: string }
  | {
      kind: 'error';
      field: 'net' | 'vat';
      reason: AmountErrorReason | 'required';
      /** Für die Anzeige: Beträge, soweit berechenbar (sonst 0). */
      totals: InvoiceTotals;
      vatRate: number;
    };

/**
 * Parst Netto und USt-Satz aus den Formularfeldern und berechnet die Summen.
 * Beide Felder sind <input type="number"> – der Browser liefert Dezimalpunkt-Werte,
 * daher parseDot* statt des mehrdeutigkeits-prüfenden parseAmount.
 */
export function evaluateInvoiceAmounts(netInput: string, vatInput: string): InvoiceAmountState {
  const vat = parseDotDecimal(vatInput);
  const vatHundredths = vat.kind === 'ok' ? vat.hundredths : 0;
  const vatRate = vatHundredths / 100;

  const net = parseDotAmount(netInput);
  const netCents = net.kind === 'ok' ? net.cents : 0;
  const totals = computeInvoiceTotals(netCents, vatHundredths);

  if (net.kind === 'empty') return { kind: 'error', field: 'net', reason: 'required', totals, vatRate };
  if (net.kind === 'error') return { kind: 'error', field: 'net', reason: net.reason, totals, vatRate };

  if (vat.kind === 'error') return { kind: 'error', field: 'vat', reason: vat.reason, totals, vatRate };
  if (vat.kind === 'ok' && vat.hundredths > 10000) {
    return { kind: 'error', field: 'vat', reason: 'range', totals, vatRate };
  }

  if (totals.grossCents > MAX_AMOUNT_CENTS) {
    return { kind: 'error', field: 'net', reason: 'range', totals, vatRate };
  }

  return { kind: 'ok', totals, vatRate, grossValue: formatCents(totals.grossCents) };
}
