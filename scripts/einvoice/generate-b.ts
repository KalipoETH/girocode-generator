/**
 * Option B (Gegenprobe): dieselben Fixtures mit @e-invoice-eu/core erzeugen.
 * Nur Skript-/Testkontext (devDependency), NICHT im Client-Bundle.
 *
 * Eingabe von e-invoice-eu ist ein UBL-artiges JSON. Die Beträge stammen aus unserer
 * calc.ts (die Bibliothek rechnet nicht selbst). Als sichtbares PDF bekommt sie unsere
 * gerenderte Rechnung OHNE PDF/A-Nachbearbeitung – die PDF/A-3-Umwandlung, das XMP und
 * der Anhang kommen damit vollständig von e-invoice-eu.
 *   out/einvoice/b/<name>.pdf, <name>.factur-x.xml, <name>.xrechnung-cii.xml
 * Aufruf: node --import ./scripts/einvoice/register.mjs scripts/einvoice/generate-b.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { calculateInvoice, formatCents, formatPrice, formatQuantity, formatRate } from '../../lib/einvoice/calc';
import { sellerIdentifier } from '../../lib/einvoice/cii';
import { KLEINUNTERNEHMER_EXEMPTION_REASON, type EInvoice, type EInvoiceAssets, type Party } from '../../lib/einvoice/model';
import { normalizeInvoice } from '../../lib/einvoice/normalize';
import { buildVisualPdf } from '../../lib/einvoice/zugferd';
import { fixtures } from './fixtures';

const require = createRequire(import.meta.url);
const { InvoiceService } = require('@e-invoice-eu/core') as {
  InvoiceService: new (logger: { log(m: string): void; warn(m: string): void; error(m: string): void }) => {
    generate(input: unknown, options: Record<string, unknown>): Promise<string | Uint8Array>;
  };
};

const root = process.cwd();
const assetDir = join(root, 'lib/einvoice/assets');
const outDir = join(root, 'out/einvoice/b');
mkdirSync(outDir, { recursive: true });
const assets: EInvoiceAssets = {
  fontRegular: readFileSync(join(assetDir, 'NotoSans-Regular.ttf')),
  fontBold: readFileSync(join(assetDir, 'NotoSans-Bold.ttf')),
  iccProfile: readFileSync(join(assetDir, 'sRGB-v2-magic.icc')),
};

const logs: string[] = [];
const logger = {
  log: (m: string) => logs.push(`log: ${m}`),
  warn: (m: string) => logs.push(`warn: ${m}`),
  error: (m: string) => logs.push(`error: ${m}`),
};

const EUR = 'EUR';
const amount = (cents: bigint) => formatCents(cents);

function ublParty(p: Party, isSeller: boolean) {
  const taxSchemes = [
    p.vatId ? { 'cbc:CompanyID': p.vatId, 'cac:TaxScheme': { 'cbc:ID': 'VAT' } } : null,
    isSeller && p.taxNumber ? { 'cbc:CompanyID': p.taxNumber, 'cac:TaxScheme': { 'cbc:ID': 'FC' } } : null,
  ].filter(Boolean);
  const id = isSeller ? sellerIdentifier(p) : p.identifier;
  return {
    'cac:Party': {
      ...(p.electronicAddress ? { 'cbc:EndpointID': p.electronicAddress, 'cbc:EndpointID@schemeID': 'EM' } : {}),
      ...(id ? { 'cac:PartyIdentification': isSeller ? [{ 'cbc:ID': id }] : { 'cbc:ID': id } } : {}),
      'cac:PartyName': { 'cbc:Name': p.name },
      'cac:PostalAddress': {
        'cbc:StreetName': p.address.line1,
        ...(p.address.line2 ? { 'cbc:AdditionalStreetName': p.address.line2 } : {}),
        'cbc:CityName': p.address.city,
        'cbc:PostalZone': p.address.postcode,
        'cac:Country': { 'cbc:IdentificationCode': p.address.country },
      },
      ...(taxSchemes.length ? { 'cac:PartyTaxScheme': isSeller ? taxSchemes : taxSchemes[0] } : {}),
      'cac:PartyLegalEntity': { 'cbc:RegistrationName': p.name },
      ...(isSeller && p.contact
        ? { 'cac:Contact': { 'cbc:Name': p.contact.name, 'cbc:Telephone': p.contact.phone, 'cbc:ElectronicMail': p.contact.email } }
        : {}),
    },
  };
}

function toUblJson(inv: EInvoice, customizationId: string) {
  const c = calculateInvoice(inv, KLEINUNTERNEHMER_EXEMPTION_REASON);
  const d = inv.delivery;
  return {
    'ubl:Invoice': {
      'cbc:CustomizationID': customizationId,
      'cbc:ProfileID': 'urn:fdc:peppol.eu:2017:poacc:billing:01:1.0',
      'cbc:ID': inv.number,
      'cbc:IssueDate': inv.issueDate,
      ...(inv.dueDate ? { 'cbc:DueDate': inv.dueDate } : {}),
      'cbc:InvoiceTypeCode': '380',
      ...(inv.notes?.length ? { 'cbc:Note': inv.notes } : {}),
      'cbc:DocumentCurrencyCode': EUR,
      ...(inv.buyerReference ? { 'cbc:BuyerReference': inv.buyerReference } : {}),
      ...('periodStart' in d ? { 'cac:InvoicePeriod': { 'cbc:StartDate': d.periodStart, 'cbc:EndDate': d.periodEnd } } : {}),
      'cac:AccountingSupplierParty': ublParty(inv.seller, true),
      'cac:AccountingCustomerParty': ublParty(inv.buyer, false),
      ...('date' in d ? { 'cac:Delivery': { 'cbc:ActualDeliveryDate': d.date } } : {}),
      'cac:PaymentMeans': [
        {
          'cbc:PaymentMeansCode': '58',
          'cbc:PaymentID': inv.payment.remittance || inv.number,
          'cac:PayeeFinancialAccount': {
            'cbc:ID': inv.payment.iban.replace(/\s+/g, '').toUpperCase(),
            ...(inv.payment.accountName ? { 'cbc:Name': inv.payment.accountName } : {}),
            ...(inv.payment.bic ? { 'cac:FinancialInstitutionBranch': { 'cbc:ID': inv.payment.bic } } : {}),
          },
        },
      ],
      ...(inv.paymentTerms ? { 'cac:PaymentTerms': { 'cbc:Note': inv.paymentTerms } } : {}),
      'cac:TaxTotal': [
        {
          'cbc:TaxAmount': amount(c.totals.taxTotalCents),
          'cbc:TaxAmount@currencyID': EUR,
          'cac:TaxSubtotal': c.breakdown.map((b) => ({
            'cbc:TaxableAmount': amount(b.basisCents),
            'cbc:TaxableAmount@currencyID': EUR,
            'cbc:TaxAmount': amount(b.taxCents),
            'cbc:TaxAmount@currencyID': EUR,
            'cac:TaxCategory': {
              'cbc:ID': b.category,
              'cbc:Percent': formatRate(b.rate),
              ...(b.exemptionReason ? { 'cbc:TaxExemptionReason': b.exemptionReason } : {}),
              'cac:TaxScheme': { 'cbc:ID': 'VAT' },
            },
          })),
        },
      ],
      'cac:LegalMonetaryTotal': {
        'cbc:LineExtensionAmount': amount(c.totals.lineTotalCents),
        'cbc:LineExtensionAmount@currencyID': EUR,
        'cbc:TaxExclusiveAmount': amount(c.totals.taxBasisCents),
        'cbc:TaxExclusiveAmount@currencyID': EUR,
        'cbc:TaxInclusiveAmount': amount(c.totals.grandTotalCents),
        'cbc:TaxInclusiveAmount@currencyID': EUR,
        'cbc:PayableAmount': amount(c.totals.duePayableCents),
        'cbc:PayableAmount@currencyID': EUR,
      },
      'cac:InvoiceLine': inv.lines.map((l, i) => ({
        'cbc:ID': String(i + 1),
        'cbc:InvoicedQuantity': formatQuantity(c.lines[i].quantity),
        'cbc:InvoicedQuantity@unitCode': l.unitCode,
        'cbc:LineExtensionAmount': amount(c.lines[i].netCents),
        'cbc:LineExtensionAmount@currencyID': EUR,
        'cac:Item': {
          ...(l.description ? { 'cbc:Description': l.description } : {}),
          'cbc:Name': l.name,
          'cac:ClassifiedTaxCategory': {
            'cbc:ID': l.vatCategory,
            'cbc:Percent': formatRate(c.lines[i].rate),
            'cac:TaxScheme': { 'cbc:ID': 'VAT' },
          },
        },
        'cac:Price': { 'cbc:PriceAmount': formatPrice(c.lines[i].unitPrice), 'cbc:PriceAmount@currencyID': EUR },
      })),
    },
  };
}

/** factur-x.xml aus dem PDF ziehen (für Schematron/XSD), ohne zusätzliche Abhängigkeit. */
async function extractFacturX(pdf: Uint8Array): Promise<string> {
  const { PDFDocument, PDFName, PDFDict, PDFArray, PDFRawStream, PDFString, PDFHexString, decodePDFRawStream } = await import(
    '@cantoo/pdf-lib'
  );
  const doc = await PDFDocument.load(pdf, { updateMetadata: false });
  const names = doc.catalog.lookup(PDFName.of('Names'), PDFDict);
  const ef = names.lookup(PDFName.of('EmbeddedFiles'), PDFDict);
  const arr = ef.lookup(PDFName.of('Names'), PDFArray);
  for (let i = 0; i < arr.size(); i += 2) {
    const n = arr.lookup(i);
    const name = n instanceof PDFString || n instanceof PDFHexString ? n.decodeText() : '';
    if (name !== 'factur-x.xml') continue;
    const spec = arr.lookup(i + 1, PDFDict);
    const stream = spec.lookup(PDFName.of('EF'), PDFDict).lookup(PDFName.of('F'));
    if (!(stream instanceof PDFRawStream)) throw new Error('factur-x.xml: unerwarteter Stream-Typ');
    return new TextDecoder().decode(decodePDFRawStream(stream).decode());
  }
  throw new Error('factur-x.xml nicht gefunden');
}

const service = new InvoiceService(logger);
const now = new Date('2026-12-05T12:00:00Z');

for (const [name, fixture] of Object.entries(fixtures)) {
  // e-invoice-eu bereinigt nicht selbst: dieselbe zentrale Normalisierung wie in Option A
  const f = { ...fixture, invoice: normalizeInvoice(fixture.invoice) };
  const logo = f.logo ? readFileSync(join(root, 'scripts/einvoice/fixture-assets', f.logo)) : undefined;
  const visual = await buildVisualPdf(f.invoice, assets, { logo });
  visual.setTitle(`Rechnung ${f.invoice.number}`);
  visual.setCreationDate(now);
  visual.setModificationDate(now);
  const visualBytes = await visual.save();

  const pdf = (await service.generate(toUblJson(f.invoice, 'urn:cen.eu:en16931:2017'), {
    format: 'Factur-X-EN16931',
    lang: 'de',
    pdf: { buffer: visualBytes, filename: `${name}.pdf`, mimetype: 'application/pdf' },
  })) as Uint8Array;
  writeFileSync(join(outDir, `${name}.pdf`), pdf);
  writeFileSync(join(outDir, `${name}.factur-x.xml`), await extractFacturX(pdf));

  const xr = (await service.generate(
    toUblJson(f.invoice, 'urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0'),
    { format: 'XRECHNUNG-CII', lang: 'de' },
  )) as string;
  writeFileSync(join(outDir, `${name}.xrechnung-cii.xml`), xr);
  console.log(`B ${name}: PDF ${pdf.length} B`);
}
writeFileSync(join(outDir, 'generator.log'), logs.join('\n') + '\n');
