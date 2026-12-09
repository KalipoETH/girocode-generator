/**
 * Orchestrierung: Modell → Validierung → Berechnung → XML + PDF/A-3b.
 * Läuft unverändert im Browser und in Node; Fonts/ICC kommen als Bytes vom Aufrufer.
 * Kein Netzwerkzugriff, kein Logging von Rechnungsinhalten.
 */
import fontkit from '@cantoo/fontkit';
import { PDFDocument } from '@cantoo/pdf-lib';
import { calculateInvoice } from './calc';
import { buildCii } from './cii';
import { invoiceEpcPayload, qrMatrix } from './girocode';
import { KLEINUNTERNEHMER_EXEMPTION_REASON, type EInvoice, type EInvoiceAssets } from './model';
import { inspectLogo } from './logo';
import { normalizeInvoice } from './normalize';
import { renderInvoicePage } from './pdf';
import { finalizeAsZugferd } from './pdfa';
import { EInvoiceValidationError, validateEInvoice } from './validate';

export interface BuildOptions {
  /** Zeitstempel für PDF-Metadaten; Standard: jetzt */
  now?: Date;
  /** Logo für das sichtbare PDF (PNG oder JPEG in Grau/RGB); steht nicht im XML */
  logo?: Uint8Array;
}

/** Nur die sichtbare Rechnung als PDF (ohne PDF/A, ohne XML) – z. B. als Eingabe für Vergleichstests. */
export async function buildVisualPdf(
  input: EInvoice,
  assets: EInvoiceAssets,
  options: Pick<BuildOptions, 'logo'> = {},
): Promise<PDFDocument> {
  const invoice = normalizeInvoice(input);
  const calc = calculateInvoice(invoice, KLEINUNTERNEHMER_EXEMPTION_REASON);
  const doc = await PDFDocument.create({ updateMetadata: false });
  doc.registerFontkit(fontkit);
  const regular = await doc.embedFont(assets.fontRegular, { subset: true });
  const bold = await doc.embedFont(assets.fontBold, { subset: true });
  let logo;
  if (options.logo) {
    // wirft LogoError bei CMYK-JPEG, unbekanntem Format oder Übergröße
    const info = inspectLogo(options.logo);
    logo = info.format === 'png' ? await doc.embedPng(options.logo) : await doc.embedJpg(options.logo);
  }
  // GiroCode aus denselben Werten wie das XML; lehnt der EPC-Erzeuger ab, entsteht das PDF ohne QR
  const epc = invoiceEpcPayload(invoice, calc);
  const giroCode = epc ? (qrMatrix(epc) ?? undefined) : undefined;
  renderInvoicePage(doc, invoice, calc, { regular, bold }, logo, giroCode);
  return doc;
}

/** ZUGFeRD / Factur-X EN 16931: PDF/A-3b mit eingebetteter factur-x.xml. */
export async function buildZugferdPdf(
  input: EInvoice,
  assets: EInvoiceAssets,
  options: BuildOptions = {},
): Promise<{ pdf: Uint8Array; xml: string }> {
  // einmal bereinigen: Validierung, XML, sichtbares PDF und Metadaten nutzen dieselben Werte
  const invoice = normalizeInvoice(input);
  const issues = validateEInvoice(invoice, 'factur-x-en16931');
  if (issues.length) throw new EInvoiceValidationError(issues);

  const calc = calculateInvoice(invoice, KLEINUNTERNEHMER_EXEMPTION_REASON);
  const xml = buildCii(invoice, 'factur-x-en16931', calc);
  const doc = await buildVisualPdf(invoice, assets, { logo: options.logo });
  const pdf = await finalizeAsZugferd(doc, {
    xml,
    iccProfile: assets.iccProfile,
    title: `Rechnung ${invoice.number}`,
    author: invoice.seller.name,
    subject: `Rechnung ${invoice.number} an ${invoice.buyer.name}`,
    date: options.now ?? new Date(),
  });
  return { pdf, xml };
}

/** XRechnung 3.0 in CII-Syntax (reines XML). */
export function buildXRechnungCii(input: EInvoice): string {
  const invoice = normalizeInvoice(input);
  const issues = validateEInvoice(invoice, 'xrechnung-cii');
  if (issues.length) throw new EInvoiceValidationError(issues);
  return buildCii(invoice, 'xrechnung-cii');
}
