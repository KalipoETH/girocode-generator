/**
 * Vorvalidierung vor der Erzeugung: prüft die Pflichtangaben, die unser Modell
 * abdecken muss, und liefert maschinenlesbare Fehlercodes (Texte folgen später in
 * messages.ts). Ersetzt NICHT die offizielle Validierung (KoSIT / Schematron).
 */
import { DecimalFormatError, parseScaled } from './calc';
import { unsupportedCharacters } from './charset';
import { UNIT_CODES, type CiiProfile, type EInvoice, type Party } from './model';
import { normalizeInvoice } from './normalize';
import { validateSepaIban } from '../sepa';

export interface EInvoiceIssue {
  /** Pfad im Modell, z. B. "seller.address.city" oder "lines[1].quantity" */
  path: string;
  code:
    | 'required'
    /** Menge oder Einzelpreis: keine gültige Zahl größer als 0 */
    | 'format'
    /** Länderkürzel nicht ISO 3166-1 alpha-2 */
    | 'country'
    /** Steuersatz keine gültige, nicht negative Zahl */
    | 'rate'
    | 'date'
    | 'iban'
    | 'unit'
    | 'vat-category-rate'
    | 'seller-tax-id'
    | 'seller-identifier'
    | 'payment-terms-or-due-date'
    | 'no-lines'
    | 'email'
    | 'vat-id'
    | 'bic'
    | 'period'
    | 'characters';
  /** zugehörige Geschäftsregel, falls vorhanden */
  rule?: string;
  /**
   * Zusatzangabe für die Meldung. Bei `characters`: die nicht darstellbaren Zeichen,
   * durch Leerzeichen getrennt; messages.ts ergänzt Anführungszeichen und Codepunkt.
   */
  detail?: string;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const COUNTRY = /^[A-Z]{2}$/;
/** bewusst großzügig: genau ein @, kein Leerraum, Punkt in der Domain */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** BR-CO-09: Länderpräfix nach ISO 3166-1 (plus EL für Griechenland), danach 2–12 Zeichen */
const VAT_ID = /^[A-Z]{2}[A-Z0-9+*]{2,12}$/;
/** ISO 9362: 8 oder 11 Zeichen */
const BIC = /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/;

const blank = (v: string | undefined) => v === undefined || v.trim() === '';

function isValidDate(v: string | undefined): boolean {
  if (!v || !ISO_DATE.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

function checkParty(p: Party, prefix: string, issues: EInvoiceIssue[], xr: boolean, isSeller: boolean) {
  if (blank(p.name)) issues.push({ path: `${prefix}.name`, code: 'required', rule: isSeller ? 'BR-6' : 'BR-7' });
  if (!COUNTRY.test(p.address.country ?? ''))
    issues.push({ path: `${prefix}.address.country`, code: 'country', rule: isSeller ? 'BR-9' : 'BR-11' });
  // XRechnung: Ort und PLZ für Verkäufer (BR-DE-3/-4) und Käufer (BR-DE-8/-9)
  if (xr || isSeller) {
    if (blank(p.address.city)) issues.push({ path: `${prefix}.address.city`, code: 'required', rule: isSeller ? 'BR-DE-3' : 'BR-DE-8' });
    if (blank(p.address.postcode)) issues.push({ path: `${prefix}.address.postcode`, code: 'required', rule: isSeller ? 'BR-DE-4' : 'BR-DE-9' });
  }
  if (xr && blank(p.electronicAddress))
    issues.push({ path: `${prefix}.electronicAddress`, code: 'required', rule: isSeller ? 'XRechnung 3.0: BT-34' : 'XRechnung 3.0: BT-49' });
  // Die elektronische Adresse wird mit schemeID="EM" ausgegeben, muss also eine E-Mail-Adresse sein
  if (!blank(p.electronicAddress) && !EMAIL.test(p.electronicAddress as string))
    issues.push({ path: `${prefix}.electronicAddress`, code: 'email' });
  if (!blank(p.vatId) && !VAT_ID.test(p.vatId as string))
    issues.push({ path: `${prefix}.vatId`, code: 'vat-id', rule: 'BR-CO-09' });
}

/** Alle Texte, die im sichtbaren PDF landen, mit ihrem Modellpfad. */
function visibleTexts(inv: EInvoice): [string, string | undefined][] {
  const party = (p: Party, prefix: string): [string, string | undefined][] => [
    [`${prefix}.name`, p.name],
    [`${prefix}.address.line1`, p.address.line1],
    [`${prefix}.address.line2`, p.address.line2],
    [`${prefix}.address.postcode`, p.address.postcode],
    [`${prefix}.address.city`, p.address.city],
    [`${prefix}.vatId`, p.vatId],
    [`${prefix}.taxNumber`, p.taxNumber],
    [`${prefix}.electronicAddress`, p.electronicAddress],
    [`${prefix}.contact.email`, p.contact?.email],
    [`${prefix}.contact.phone`, p.contact?.phone],
  ];
  return [
    ['number', inv.number],
    ['buyerReference', inv.buyerReference],
    ...party(inv.seller, 'seller'),
    ...party(inv.buyer, 'buyer'),
    ['paymentTerms', inv.paymentTerms],
    ['vatExemptionReason', inv.vatExemptionReason],
    ['payment.accountName', inv.payment.accountName],
    ['payment.bic', inv.payment.bic],
    ['payment.remittance', inv.payment.remittance],
    ...(inv.notes ?? []).map((n, i): [string, string] => [`notes[${i}]`, n]),
    ...inv.lines.flatMap((l, i): [string, string | undefined][] => [
      [`lines[${i}].name`, l.name],
      [`lines[${i}].description`, l.description],
    ]),
  ];
}

/** Prüft die Rechnung nach der zentralen Bereinigung (normalize.ts); die Eingabe bleibt unverändert. */
export function validateEInvoice(invoice: EInvoice, profile: CiiProfile): EInvoiceIssue[] {
  const inv = normalizeInvoice(invoice);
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
  const contactEmail = inv.seller.contact?.email;
  if (!blank(contactEmail) && !EMAIL.test(contactEmail as string))
    issues.push({ path: 'seller.contact.email', code: 'email', rule: 'BR-DE-28' });

  // Leistungsdatum ist nach § 14 Abs. 4 Nr. 6 UStG Pflicht (EN 16931 selbst: optional)
  if ('date' in inv.delivery) {
    if (!isValidDate(inv.delivery.date)) issues.push({ path: 'delivery.date', code: 'date' });
  } else {
    if (!isValidDate(inv.delivery.periodStart)) issues.push({ path: 'delivery.periodStart', code: 'date' });
    if (!isValidDate(inv.delivery.periodEnd)) issues.push({ path: 'delivery.periodEnd', code: 'date', rule: 'BR-30' });
    // BR-29: Ende nicht vor Beginn (ISO-Datumsstrings sind lexikografisch vergleichbar)
    if (isValidDate(inv.delivery.periodStart) && isValidDate(inv.delivery.periodEnd) && inv.delivery.periodEnd < inv.delivery.periodStart)
      issues.push({ path: 'delivery.periodEnd', code: 'period', rule: 'BR-29' });
  }

  if (inv.dueDate !== undefined && !isValidDate(inv.dueDate)) issues.push({ path: 'dueDate', code: 'date' });
  if (blank(inv.paymentTerms) && blank(inv.dueDate))
    issues.push({ path: 'paymentTerms', code: 'payment-terms-or-due-date', rule: 'BR-CO-25' });

  if (validateSepaIban(inv.payment.iban) !== null) issues.push({ path: 'payment.iban', code: 'iban', rule: 'BR-DE-19' });
  if (!blank(inv.payment.bic) && !BIC.test(inv.payment.bic as string))
    issues.push({ path: 'payment.bic', code: 'bic' });

  if (inv.lines.length === 0) issues.push({ path: 'lines', code: 'no-lines', rule: 'BR-16' });

  let needsSellerTaxId = false;
  inv.lines.forEach((l, i) => {
    const p = `lines[${i}]`;
    if (blank(l.name)) issues.push({ path: `${p}.name`, code: 'required', rule: 'BR-25' });
    if (!(UNIT_CODES as readonly string[]).includes(l.unitCode)) issues.push({ path: `${p}.unitCode`, code: 'unit', rule: 'BR-23' });
    for (const [field, value] of [
      ['quantity', l.quantity],
      ['unitPrice', l.unitPrice],
    ] as const) {
      try {
        if (parseScaled(value, 4) <= BigInt(0)) issues.push({ path: `${p}.${field}`, code: 'format' });
      } catch (e) {
        if (e instanceof DecimalFormatError) issues.push({ path: `${p}.${field}`, code: 'format' });
        else throw e;
      }
    }
    let rateValid = true;
    try {
      rateValid = parseScaled(l.vatRate, 2) >= BigInt(0);
    } catch (e) {
      if (e instanceof DecimalFormatError) rateValid = false;
      else throw e;
    }
    if (!rateValid) issues.push({ path: `${p}.vatRate`, code: 'rate' });
    const rateIsZero = /^0+(\.0+)?$/.test(l.vatRate);
    // nur bei gültigem Satz prüfen, sonst stünden zwei Meldungen am selben Feld
    if (rateValid && (l.vatCategory === 'S') === rateIsZero)
      issues.push({ path: `${p}.vatRate`, code: 'vat-category-rate', rule: l.vatCategory === 'S' ? 'BR-S-05' : `BR-${l.vatCategory}-05` });
    if (l.vatCategory === 'S' || l.vatCategory === 'E' || l.vatCategory === 'Z') needsSellerTaxId = true;
  });

  // BR-S-02 / BR-E-02 / BR-Z-02: USt-IdNr. ODER Steuernummer des Verkäufers
  if (needsSellerTaxId && blank(inv.seller.vatId) && blank(inv.seller.taxNumber))
    issues.push({ path: 'seller.vatId', code: 'seller-tax-id', rule: 'BR-S-02/BR-E-02/BR-Z-02' });

  // BR-CO-26: BT-29 oder BT-30 oder BT-31 (Fallback BT-29 = Steuernummer, siehe cii.ts)
  if (blank(inv.seller.vatId) && blank(inv.seller.identifier) && blank(inv.seller.taxNumber))
    issues.push({ path: 'seller.identifier', code: 'seller-identifier', rule: 'BR-CO-26' });

  // Zeichen, die die eingebettete PDF-Schrift nicht enthält (PDF und XML dürfen nicht auseinanderlaufen)
  for (const [path, value] of visibleTexts(inv)) {
    if (!value) continue;
    const bad = unsupportedCharacters(value);
    if (bad.length) issues.push({ path, code: 'characters', detail: bad.join(' ') });
  }

  return issues;
}

export class EInvoiceValidationError extends Error {
  readonly issues: EInvoiceIssue[];
  constructor(issues: EInvoiceIssue[]) {
    super(`E-Rechnung unvollständig: ${issues.map((i) => `${i.path} (${i.code})`).join(', ')}`);
    this.issues = issues;
  }
}
