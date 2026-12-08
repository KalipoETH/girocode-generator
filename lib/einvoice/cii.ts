/**
 * Serialisierung UN/CEFACT Cross Industry Invoice (CII D16B) für
 * - Factur-X / ZUGFeRD Profil EN 16931 (factur-x.xml im PDF/A-3)
 * - XRechnung 3.0 (CII-Syntax, reines XML)
 *
 * Die Reihenfolge der Elemente folgt den XSD-Sequenzen von CII D16B.
 */
import {
  calculateInvoice,
  formatCents,
  formatPrice,
  formatQuantity,
  formatRate,
  type CalculatedInvoice,
} from './calc';
import { KLEINUNTERNEHMER_EXEMPTION_REASON, type CiiProfile, type EInvoice, type Party } from './model';
import { normalizeInvoice } from './normalize';
import { el, text, type Node } from './xml';

export const GUIDELINE_ID: Record<CiiProfile, string> = {
  'factur-x-en16931': 'urn:cen.eu:en16931:2017',
  'xrechnung-cii': 'urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0',
};
/** BT-23 (in XRechnung belegt) */
export const PEPPOL_BUSINESS_PROCESS = 'urn:fdc:peppol.eu:2017:poacc:billing:01:1.0';

const CURRENCY = 'EUR';
const TYPE_CODE = '380'; // BT-3 Handelsrechnung
const PAYMENT_MEANS_SEPA_CT = '58'; // BT-81 SEPA-Überweisung

/** YYYY-MM-DD → udt:DateTimeString format 102 */
function date102(name: string, iso: string | undefined): Node {
  if (!iso) return null;
  return el(name, [text('udt:DateTimeString', iso.replace(/-/g, ''), { format: '102' })]);
}

/**
 * BR-CO-26: Der Verkäufer braucht BT-29, BT-30 oder BT-31. Kleinunternehmer haben oft
 * keine USt-IdNr. – dann wird die Steuernummer zusätzlich als Verkäuferkennung (BT-29)
 * ausgegeben, sofern keine eigene Kennung gesetzt ist.
 */
export function sellerIdentifier(p: Party): string | undefined {
  if (p.identifier && p.identifier.trim()) return p.identifier;
  if (!p.vatId || !p.vatId.trim()) return p.taxNumber;
  return undefined;
}

function party(tag: string, p: Party, isSeller: boolean): Node {
  const a = p.address;
  const withContact = isSeller;
  return el(tag, [
    text('ram:ID', isSeller ? sellerIdentifier(p) : p.identifier),
    text('ram:Name', p.name),
    withContact && p.contact
      ? el('ram:DefinedTradeContact', [
          text('ram:PersonName', p.contact.name),
          el('ram:TelephoneUniversalCommunication', [text('ram:CompleteNumber', p.contact.phone)]),
          el('ram:EmailURIUniversalCommunication', [text('ram:URIID', p.contact.email)]),
        ])
      : null,
    el('ram:PostalTradeAddress', [
      text('ram:PostcodeCode', a.postcode),
      text('ram:LineOne', a.line1),
      text('ram:LineTwo', a.line2),
      text('ram:CityName', a.city),
      text('ram:CountryID', a.country),
    ]),
    el('ram:URIUniversalCommunication', [text('ram:URIID', p.electronicAddress, { schemeID: 'EM' })]),
    p.taxNumber ? el('ram:SpecifiedTaxRegistration', [text('ram:ID', p.taxNumber, { schemeID: 'FC' })]) : null,
    p.vatId ? el('ram:SpecifiedTaxRegistration', [text('ram:ID', p.vatId, { schemeID: 'VA' })]) : null,
  ]);
}

export function buildCii(
  input: EInvoice,
  profile: CiiProfile,
  precalculated?: CalculatedInvoice,
): string {
  // zuerst die zentrale Bereinigung (idempotent), erst danach rechnen: dieselben Werte wie im sichtbaren PDF
  const invoice = normalizeInvoice(input);
  const calc = precalculated ?? calculateInvoice(invoice, KLEINUNTERNEHMER_EXEMPTION_REASON);
  const isXRechnung = profile === 'xrechnung-cii';
  const delivery = invoice.delivery;

  const lineItems = invoice.lines.map((line, i) => {
    const c = calc.lines[i];
    return el('ram:IncludedSupplyChainTradeLineItem', [
      el('ram:AssociatedDocumentLineDocument', [text('ram:LineID', String(i + 1))]),
      el('ram:SpecifiedTradeProduct', [text('ram:Name', line.name), text('ram:Description', line.description)]),
      el('ram:SpecifiedLineTradeAgreement', [
        el('ram:NetPriceProductTradePrice', [text('ram:ChargeAmount', formatPrice(c.unitPrice))]),
      ]),
      el('ram:SpecifiedLineTradeDelivery', [
        text('ram:BilledQuantity', formatQuantity(c.quantity), { unitCode: line.unitCode }),
      ]),
      el('ram:SpecifiedLineTradeSettlement', [
        el('ram:ApplicableTradeTax', [
          text('ram:TypeCode', 'VAT'),
          text('ram:CategoryCode', line.vatCategory),
          text('ram:RateApplicablePercent', formatRate(c.rate)),
        ]),
        el('ram:SpecifiedTradeSettlementLineMonetarySummation', [
          text('ram:LineTotalAmount', formatCents(c.netCents)),
        ]),
      ]),
    ]);
  });

  const taxes = calc.breakdown.map((b) =>
    el('ram:ApplicableTradeTax', [
      text('ram:CalculatedAmount', formatCents(b.taxCents)),
      text('ram:TypeCode', 'VAT'),
      text('ram:ExemptionReason', b.exemptionReason),
      text('ram:BasisAmount', formatCents(b.basisCents)),
      text('ram:CategoryCode', b.category),
      text('ram:RateApplicablePercent', formatRate(b.rate)),
    ]),
  );

  const t = calc.totals;
  const body = el('rsm:CrossIndustryInvoice', [
    el('rsm:ExchangedDocumentContext', [
      isXRechnung
        ? el('ram:BusinessProcessSpecifiedDocumentContextParameter', [text('ram:ID', PEPPOL_BUSINESS_PROCESS)])
        : null,
      el('ram:GuidelineSpecifiedDocumentContextParameter', [text('ram:ID', GUIDELINE_ID[profile])]),
    ]),
    el('rsm:ExchangedDocument', [
      text('ram:ID', invoice.number),
      text('ram:TypeCode', TYPE_CODE),
      date102('ram:IssueDateTime', invoice.issueDate),
      ...(invoice.notes ?? []).map((n) => el('ram:IncludedNote', [text('ram:Content', n)])),
    ]),
    el('rsm:SupplyChainTradeTransaction', [
      ...lineItems,
      el('ram:ApplicableHeaderTradeAgreement', [
        text('ram:BuyerReference', invoice.buyerReference),
        party('ram:SellerTradeParty', invoice.seller, true),
        party('ram:BuyerTradeParty', invoice.buyer, false),
      ]),
      el('ram:ApplicableHeaderTradeDelivery', [
        'date' in delivery
          ? el('ram:ActualDeliverySupplyChainEvent', [date102('ram:OccurrenceDateTime', delivery.date)])
          : null,
      ]) ?? '<ram:ApplicableHeaderTradeDelivery/>',
      el('ram:ApplicableHeaderTradeSettlement', [
        text('ram:PaymentReference', invoice.payment.remittance || invoice.number),
        text('ram:InvoiceCurrencyCode', CURRENCY),
        el('ram:SpecifiedTradeSettlementPaymentMeans', [
          text('ram:TypeCode', PAYMENT_MEANS_SEPA_CT),
          el('ram:PayeePartyCreditorFinancialAccount', [
            text('ram:IBANID', invoice.payment.iban),
            text('ram:AccountName', invoice.payment.accountName),
          ]),
          el('ram:PayeeSpecifiedCreditorFinancialInstitution', [
            text('ram:BICID', invoice.payment.bic),
          ]),
        ]),
        ...taxes,
        'periodStart' in delivery
          ? el('ram:BillingSpecifiedPeriod', [
              date102('ram:StartDateTime', delivery.periodStart),
              date102('ram:EndDateTime', delivery.periodEnd),
            ])
          : null,
        el('ram:SpecifiedTradePaymentTerms', [
          text('ram:Description', invoice.paymentTerms),
          date102('ram:DueDateDateTime', invoice.dueDate),
        ]),
        el('ram:SpecifiedTradeSettlementHeaderMonetarySummation', [
          text('ram:LineTotalAmount', formatCents(t.lineTotalCents)),
          text('ram:TaxBasisTotalAmount', formatCents(t.taxBasisCents)),
          text('ram:TaxTotalAmount', formatCents(t.taxTotalCents), { currencyID: CURRENCY }),
          text('ram:GrandTotalAmount', formatCents(t.grandTotalCents)),
          text('ram:DuePayableAmount', formatCents(t.duePayableCents)),
        ]),
      ]),
    ]),
  ], {
    'xmlns:rsm': 'urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100',
    'xmlns:ram': 'urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100',
    'xmlns:qdt': 'urn:un:unece:uncefact:data:standard:QualifiedDataType:100',
    'xmlns:udt': 'urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100',
  });

  return `<?xml version="1.0" encoding="UTF-8"?>\n${body}\n`;
}
