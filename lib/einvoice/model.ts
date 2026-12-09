/**
 * Minimales E-Rechnungs-Modell (Teilmenge von EN 16931) für den Spike.
 *
 * Umfang: Rechnungsart 380, Währung EUR, Steuerkategorien S / E (§ 19 UStG) / Z,
 * Zahlungsart 58 (SEPA-Überweisung). Beträge und Mengen werden als Dezimal-Strings
 * mit Punkt übergeben ("12.5"), damit keine Gleitkomma-Fehler entstehen; gerechnet
 * wird ausschließlich in Ganzzahlen (siehe calc.ts).
 */

/** UNTDID 5305 – im MVP unterstützte Umsatzsteuer-Kategorien. */
export type VatCategory = 'S' | 'E' | 'Z';

/** UN/ECE Recommendation 20/21 – im MVP angebotene Einheiten. */
export const UNIT_CODES = ['C62', 'HUR', 'DAY', 'MON', 'LS', 'KMT', 'KGM', 'MTR', 'MTK', 'LTR'] as const;
export type UnitCode = (typeof UNIT_CODES)[number];

/** Ausgabeformate des Spikes. */
export type CiiProfile = 'factur-x-en16931' | 'xrechnung-cii';

/** Standard-Befreiungsgrund (BT-120) für Kleinunternehmer. */
export const KLEINUNTERNEHMER_EXEMPTION_REASON =
  'Umsatzsteuerbefreit nach § 19 UStG (Kleinunternehmerregelung)';

export interface PostalAddress {
  /** BT-35 / BT-50 */
  line1: string;
  /** BT-36 / BT-51 */
  line2?: string;
  /** BT-38 / BT-53 */
  postcode: string;
  /** BT-37 / BT-52 */
  city: string;
  /** BT-40 / BT-55, ISO 3166-1 alpha-2 */
  country: string;
}

export interface Contact {
  /** BT-41 */
  name: string;
  /** BT-42 */
  phone: string;
  /** BT-43 */
  email: string;
}

export interface Party {
  /** BT-29 / BT-46 – Kennung (z. B. Lieferantennummer beim Kunden) */
  identifier?: string;
  /** BT-27 / BT-44 */
  name: string;
  address: PostalAddress;
  /** BT-31 / BT-48 – USt-IdNr. */
  vatId?: string;
  /** BT-32 – Steuernummer (nur Verkäufer) */
  taxNumber?: string;
  /** BT-34 / BT-49 – elektronische Adresse, im MVP eine E-Mail-Adresse (schemeID EM) */
  electronicAddress?: string;
  /** BG-6 – Kontakt (nur Verkäufer, Pflicht in XRechnung) */
  contact?: Contact;
}

export interface InvoiceLine {
  /** BT-153 */
  name: string;
  /** BT-154 */
  description?: string;
  /** BT-129, Dezimal-String, max. 4 Nachkommastellen */
  quantity: string;
  /** BT-130 */
  unitCode: UnitCode;
  /** BT-146, Netto-Einzelpreis, Dezimal-String, max. 4 Nachkommastellen */
  unitPrice: string;
  /** BT-151 */
  vatCategory: VatCategory;
  /** BT-152, Prozent als Dezimal-String ("19", "7", "0"), max. 2 Nachkommastellen */
  vatRate: string;
}

export type Delivery =
  /** BT-72 – Liefer-/Leistungsdatum */
  | { date: string }
  /** BG-14 – Leistungszeitraum (BT-73 / BT-74) */
  | { periodStart: string; periodEnd: string };

export interface PaymentInstructions {
  /** BT-84 */
  iban: string;
  /** BT-86 */
  bic?: string;
  /** BT-85 */
  accountName?: string;
  /** BT-83 – Verwendungszweck; Standard: Rechnungsnummer */
  remittance?: string;
}

export interface EInvoice {
  /** BT-1 */
  number: string;
  /** BT-2, YYYY-MM-DD */
  issueDate: string;
  /** BT-10 – Käuferreferenz bzw. Leitweg-ID (Pflicht in XRechnung) */
  buyerReference?: string;
  seller: Party;
  buyer: Party;
  delivery: Delivery;
  /** BT-9, YYYY-MM-DD */
  dueDate?: string;
  /** BT-20 */
  paymentTerms?: string;
  payment: PaymentInstructions;
  /** BT-22 */
  notes?: string[];
  lines: InvoiceLine[];
  /** BT-120 für Kategorie E; Standard: KLEINUNTERNEHMER_EXEMPTION_REASON */
  vatExemptionReason?: string;
}

/** Bytes, die die PDF-Erzeugung braucht – vom Aufrufer geladen (Browser: fetch, Node: fs). */
export interface EInvoiceAssets {
  fontRegular: Uint8Array;
  fontBold: Uint8Array;
  /** sRGB-ICC-Profil für den PDF/A-OutputIntent */
  iccProfile: Uint8Array;
}

/**
 * Steuermodus „Kleinunternehmer“ (§ 19 UStG): setzt alle Positionen auf Kategorie E, Satz 0.
 * Der Befreiungsgrund (BT-120) wird beim Erzeugen automatisch ergänzt. Verändert die Eingabe nicht.
 */
export function asKleinunternehmer(invoice: EInvoice): EInvoice {
  return { ...invoice, lines: invoice.lines.map((l) => ({ ...l, vatCategory: 'E' as const, vatRate: '0' })) };
}
