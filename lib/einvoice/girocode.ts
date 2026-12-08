/**
 * GiroCode (EPC-QR) für das sichtbare ZUGFeRD-PDF. Der Inhalt kommt aus denselben,
 * bereits bereinigten Werten wie das XML und wird mit dem EPC-Erzeuger der Website
 * (lib/girocode.ts) gebaut – hier wird nichts am EPC-Format neu geschrieben.
 *
 * Lehnt der EPC-Erzeuger die Daten ab (z. B. Betrag über 999.999.999,99 €, Betrag 0,
 * Verwendungszweck über 140 Zeichen), gibt es keinen QR; die Rechnung entsteht trotzdem.
 */
import QRCode from 'qrcode';
import { tryBuildEPC } from '../girocode';
import { formatCents, type CalculatedInvoice } from './calc';
import type { EInvoice } from './model';

/** EPC-Payload zur Rechnung oder `null`, wenn der EPC-Erzeuger die Daten ablehnt. */
export function invoiceEpcPayload(invoice: EInvoice, calc: CalculatedInvoice): string | null {
  const result = tryBuildEPC({
    // BT-85 Kontoinhaber, sonst BT-27 Name des Rechnungsstellers
    name: invoice.payment.accountName || invoice.seller.name,
    iban: invoice.payment.iban,
    bic: invoice.payment.bic,
    // BT-115 Zahlbetrag; Komma als Dezimaltrennzeichen ist für den Parser der Website eindeutig
    amount: formatCents(calc.totals.duePayableCents).replace('.', ','),
    // BT-83 wie im Datensatz (cii.ts): Verwendungszweck, sonst Rechnungsnummer
    purpose: invoice.payment.remittance || invoice.number,
  });
  return result.ok ? result.payload : null;
}

export interface QrMatrix {
  /** Kantenlänge in Modulen (ohne Ruhezone) */
  size: number;
  /** true = dunkles Modul */
  dark(row: number, col: number): boolean;
}

/** QR-Matrix mit Fehlerkorrektur M (EPC069-12); `null`, wenn der Inhalt nicht kodierbar ist. */
export function qrMatrix(payload: string): QrMatrix | null {
  try {
    const { modules } = QRCode.create(payload, { errorCorrectionLevel: 'M' });
    return { size: modules.size, dark: (row, col) => modules.get(row, col) === 1 };
  } catch {
    return null;
  }
}
