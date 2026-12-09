/**
 * Zentrale Bereinigung der Eingabe. Läuft VOR Validierung und Erzeugung (validate.ts,
 * cii.ts, zugferd.ts rufen sie auf), damit sichtbares PDF und XML dieselben Werte zeigen.
 * Die Funktion ist idempotent und verändert die Eingabe nicht.
 *
 * - Null-Breite-Zeichen (U+200B–U+200D, U+2060, U+FEFF) werden überall entfernt.
 * - Einzeilige Felder: Tabs und Zeilenumbrüche werden zu einem Leerzeichen, mehrere
 *   Leerzeichen zu einem; Leerraum am Rand entfällt.
 * - Mehrzeilige Felder (Positionsbeschreibung, Bemerkungen, Zahlungsbedingungen):
 *   Zeilenumbrüche bleiben (vereinheitlicht auf \n), Tabs werden zu Leerzeichen.
 * - USt-IdNr., IBAN und BIC: ohne Leerraum, in Großbuchstaben.
 */
import type { Contact, EInvoice, InvoiceLine, Party, PostalAddress } from './model';

const ZERO_WIDTH = /[\u200B-\u200D\u2060\uFEFF]/g;

/** Einzeiliges Feld. */
export function singleLine(value: string): string {
  return value
    .replace(ZERO_WIDTH, '')
    .replace(/[ \t\n\r\f\v]+/g, ' ')
    .trim();
}

/** Mehrzeiliges Feld. */
export function multiLine(value: string): string {
  return value
    .replace(ZERO_WIDTH, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\t\f\v]/g, ' ')
    .trim();
}

/** Kennungen ohne inneren Leerraum: USt-IdNr., IBAN, BIC. */
export function compactUpper(value: string): string {
  return value.replace(ZERO_WIDTH, '').replace(/\s+/g, '').toUpperCase();
}

/** IBAN in Vierergruppen für die Anzeige im PDF. */
export function groupIban(iban: string): string {
  return compactUpper(iban).replace(/(.{4})/g, '$1 ').trim();
}

const opt = (value: string | undefined, fn: (v: string) => string): string | undefined =>
  value === undefined ? undefined : fn(value);

/** Entfernt Schlüssel mit `undefined`, damit die normalisierte Rechnung dieselbe Form wie die Eingabe hat. */
function compact<T extends object>(o: T): T {
  for (const k of Object.keys(o) as (keyof T)[]) if (o[k] === undefined) delete o[k];
  return o;
}

function address(a: PostalAddress): PostalAddress {
  return compact({
    line1: singleLine(a.line1 ?? ''),
    line2: opt(a.line2, singleLine),
    postcode: singleLine(a.postcode ?? ''),
    city: singleLine(a.city ?? ''),
    country: singleLine(a.country ?? ''),
  });
}

function contact(c: Contact): Contact {
  return { name: singleLine(c.name ?? ''), phone: singleLine(c.phone ?? ''), email: singleLine(c.email ?? '') };
}

function party(p: Party): Party {
  return compact({
    identifier: opt(p.identifier, singleLine),
    name: singleLine(p.name ?? ''),
    address: address(p.address),
    vatId: opt(p.vatId, compactUpper),
    taxNumber: opt(p.taxNumber, singleLine),
    electronicAddress: opt(p.electronicAddress, singleLine),
    contact: p.contact ? contact(p.contact) : undefined,
  });
}

function line(l: InvoiceLine): InvoiceLine {
  return compact({
    name: singleLine(l.name ?? ''),
    description: opt(l.description, multiLine),
    quantity: singleLine(l.quantity ?? ''),
    unitCode: l.unitCode,
    unitPrice: singleLine(l.unitPrice ?? ''),
    vatCategory: l.vatCategory,
    vatRate: singleLine(l.vatRate ?? ''),
  });
}

export function normalizeInvoice(inv: EInvoice): EInvoice {
  const d = inv.delivery;
  return compact({
    number: singleLine(inv.number ?? ''),
    issueDate: singleLine(inv.issueDate ?? ''),
    buyerReference: opt(inv.buyerReference, singleLine),
    seller: party(inv.seller),
    buyer: party(inv.buyer),
    delivery:
      'date' in d
        ? { date: singleLine(d.date ?? '') }
        : { periodStart: singleLine(d.periodStart ?? ''), periodEnd: singleLine(d.periodEnd ?? '') },
    dueDate: opt(inv.dueDate, singleLine),
    paymentTerms: opt(inv.paymentTerms, multiLine),
    payment: compact({
      iban: compactUpper(inv.payment.iban ?? ''),
      bic: opt(inv.payment.bic, compactUpper),
      accountName: opt(inv.payment.accountName, singleLine),
      remittance: opt(inv.payment.remittance, singleLine),
    }),
    notes: inv.notes?.map(multiLine),
    lines: inv.lines.map(line),
    vatExemptionReason: opt(inv.vatExemptionReason, singleLine),
  });
}
