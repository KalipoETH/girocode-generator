/**
 * Vorvalidierung vor der Erzeugung: prüft die Pflichtangaben, die unser Modell
 * abdecken muss, und liefert maschinenlesbare Fehlercodes (Texte folgen später in
 * messages.ts). Ersetzt NICHT die offizielle Validierung (KoSIT / Schematron).
 */
import { DecimalFormatError, parseScaled } from './calc';
import { UNIT_CODES, type CiiProfile, type EInvoice, type Party } from './model';
import { validateSepaIban } from '../sepa';

export interface EInvoiceIssue {
  /** Pfad im Modell, z. B. "seller.address.city" oder "lines[1].quantity" */
  path: string;
  code:
    | 'required'
    | 'format'
    | 'date'
    | 'iban'
    | 'unit'
    | 'vat-category-rate'
    | 'seller-tax-id'
    | 'seller-identifier'
    | 'payment-terms-or-due-date'
    | 'no-lines';
  /** zugehörige Geschäftsregel, falls vorhanden */
  rule?: string;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const COUNTRY = /^[A-Z]{2}$/;

const blank = (v: string | undefined) => v === undefined || v.trim() === '';

function isValidDate(v: string | undefined): boolean {
  if (!v || !ISO_DATE.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

function checkParty(p: Party, prefix: string, issues: EInvoiceIssue[], xr: boolean, isSeller: boolean) {
  if (blank(p.name)) issues.push({ path: `${prefix}.name`, code: 'required', rule: isSeller ? 'BR-6' : 'BR-7' });
  if (!COUNTRY.test(p.address.country ?? ''))
    issues.push({ path: `${prefix}.address.country`, code: 'format', rule: isSeller ? 'BR-9' : 'BR-11' });
  // XRechnung: Ort und PLZ für Verkäufer (BR-DE-3/-4) und Käufer (BR-DE-8/-9)
  if (xr || isSeller) {
    if (blank(p.address.city)) issues.push({ path: `${prefix}.address.city`, code: 'required', rule: isSeller ? 'BR-DE-3' : 'BR-DE-8' });
    if (blank(p.address.postcode)) issues.push({ path: `${prefix}.address.postcode`, code: 'required', rule: isSeller ? 'BR-DE-4' : 'BR-DE-9' });
  }
  if (xr && blank(p.electronicAddress))
    issues.push({ path: `${prefix}.electronicAddress`, code: 'required', rule: isSeller ? 'XRechnung 3.0: BT-34' : 'XRechnung 3.0: BT-49' });
}

export function validateEInvoice(inv: EInvoice, profile: CiiProfile): EInvoiceIssue[] {
  const issues: EInvoiceIssue[] = [];
  const xr = profile === 'xrechnung-cii';

  if (blank(inv.number)) issues.push({ path: 'number', code: 'required', rule: 'BR-2' });
  if (!isValidDate(inv.issueDate)) issues.push({ path: 'issueDate', code: 'date', rule: 'BR-3' });

  checkParty(inv.seller, 'seller', issues, xr, true);
  checkParty(inv.buyer, 'buyer', issues, xr, false);

  if (xr) {
    if (blank(inv.buyerReference)) issues.push({ path: 'buyerReference', code: 'required', rule: 'BR-DE-15' });
    const c = inv.seller.contact;
    if (!c || blank(c.name)) issues.push({ path: 'seller.contact.name', code: 'required', rule: 'BR-DE-5' });
    if (!c || blank(c.phone)) issues.push({ path: 'seller.contact.phone', code: 'required', rule: 'BR-DE-6' });
    if (!c || blank(c.email)) issues.push({ path: 'seller.contact.email', code: 'required', rule: 'BR-DE-7' });
  }

  // Leistungsdatum ist nach § 14 Abs. 4 Nr. 6 UStG Pflicht (EN 16931 selbst: optional)
  if ('date' in inv.delivery) {
    if (!isValidDate(inv.delivery.date)) issues.push({ path: 'delivery.date', code: 'date' });
  } else {
    if (!isValidDate(inv.delivery.periodStart)) issues.push({ path: 'delivery.periodStart', code: 'date' });
    if (!isValidDate(inv.delivery.periodEnd)) issues.push({ path: 'delivery.periodEnd', code: 'date', rule: 'BR-30' });
  }

  if (inv.dueDate !== undefined && !isValidDate(inv.dueDate)) issues.push({ path: 'dueDate', code: 'date' });
  if (blank(inv.paymentTerms) && blank(inv.dueDate))
    issues.push({ path: 'paymentTerms', code: 'payment-terms-or-due-date', rule: 'BR-CO-25' });

  if (validateSepaIban(inv.payment.iban) !== null) issues.push({ path: 'payment.iban', code: 'iban', rule: 'BR-DE-19' });

  if (inv.lines.length === 0) issues.push({ path: 'lines', code: 'no-lines', rule: 'BR-16' });

  let needsSellerTaxId = false;
  inv.lines.forEach((l, i) => {
    const p = `lines[${i}]`;
    if (blank(l.name)) issues.push({ path: `${p}.name`, code: 'required', rule: 'BR-25' });
    if (!(UNIT_CODES as readonly string[]).includes(l.unitCode)) issues.push({ path: `${p}.unitCode`, code: 'unit', rule: 'BR-23' });
    for (const [field, value, scale] of [
      ['quantity', l.quantity, 4],
      ['unitPrice', l.unitPrice, 4],
      ['vatRate', l.vatRate, 2],
    ] as const) {
      try {
        const v = parseScaled(value, scale);
        if (field !== 'vatRate' && v <= BigInt(0)) issues.push({ path: `${p}.${field}`, code: 'format' });
      } catch (e) {
        if (e instanceof DecimalFormatError) issues.push({ path: `${p}.${field}`, code: 'format' });
        else throw e;
      }
    }
    const rateIsZero = /^0+(\.0+)?$/.test(l.vatRate.trim());
    if ((l.vatCategory === 'S') === rateIsZero)
      issues.push({ path: `${p}.vatRate`, code: 'vat-category-rate', rule: l.vatCategory === 'S' ? 'BR-S-05' : `BR-${l.vatCategory}-05` });
    if (l.vatCategory === 'S' || l.vatCategory === 'E' || l.vatCategory === 'Z') needsSellerTaxId = true;
  });

  // BR-S-02 / BR-E-02 / BR-Z-02: USt-IdNr. ODER Steuernummer des Verkäufers
  if (needsSellerTaxId && blank(inv.seller.vatId) && blank(inv.seller.taxNumber))
    issues.push({ path: 'seller.vatId', code: 'seller-tax-id', rule: 'BR-S-02/BR-E-02/BR-Z-02' });

  // BR-CO-26: BT-29 oder BT-30 oder BT-31 (Fallback BT-29 = Steuernummer, siehe cii.ts)
  if (blank(inv.seller.vatId) && blank(inv.seller.identifier) && blank(inv.seller.taxNumber))
    issues.push({ path: 'seller.identifier', code: 'seller-identifier', rule: 'BR-CO-26' });

  return issues;
}

export class EInvoiceValidationError extends Error {
  readonly issues: EInvoiceIssue[];
  constructor(issues: EInvoiceIssue[]) {
    super(`E-Rechnung unvollständig: ${issues.map((i) => `${i.path} (${i.code})`).join(', ')}`);
    this.issues = issues;
  }
}
