/**
 * PDF/A-3b-Pipeline auf @cantoo/pdf-lib:
 *  1. Info-Dictionary vollständig selbst setzen (kein automatischer "pdf-lib"-Producer),
 *  2. convertToPDFA('3B') mit UNSEREM sRGB-ICC-Profil als OutputIntent
 *     → /ID im Trailer, OutputIntent (GTS_PDFA1), XMP mit pdfaid:part=3 / conformance=B,
 *       Info ↔ XMP werden beim Speichern synchron gehalten,
 *  3. embedFacturX: factur-x.xml als Embedded File (Subtype text/xml,
 *     AFRelationship=Alternative, im /AF-Array des Catalogs) + XMP-Block
 *     fx:DocumentType/DocumentFileName/Version/ConformanceLevel samt
 *     PDF/A-Extension-Schema.
 * Voraussetzung: Alle Texte wurden mit eingebetteten Fonts gezeichnet (pdf.ts).
 */
import { AFRelationship, embedFacturX, type PDFDocument } from '@cantoo/pdf-lib';

export interface PdfA3Options {
  xml: string;
  iccProfile: Uint8Array;
  title: string;
  author: string;
  subject: string;
  /** Erstellungs- und Änderungszeitpunkt (deterministisch für Tests) */
  date: Date;
}

export const PDF_CREATOR = 'girocodegenerator.com E-Rechnung';
export const PDF_PRODUCER = 'girocodegenerator.com (@cantoo/pdf-lib)';

export async function finalizeAsZugferd(doc: PDFDocument, opts: PdfA3Options): Promise<Uint8Array> {
  doc.setTitle(opts.title, { showInWindowTitleBar: true });
  doc.setAuthor(opts.author);
  doc.setSubject(opts.subject);
  doc.setKeywords(['Rechnung', 'E-Rechnung', 'ZUGFeRD', 'Factur-X', 'EN 16931']);
  doc.setCreator(PDF_CREATOR);
  doc.setProducer(PDF_PRODUCER);
  doc.setCreationDate(opts.date);
  doc.setModificationDate(opts.date);
  doc.setLanguage('de-DE');

  doc.convertToPDFA({
    conformance: '3B',
    iccProfile: opts.iccProfile,
    outputConditionIdentifier: 'sRGB IEC61966-2.1',
    colorComponents: 3,
  });

  await embedFacturX(doc, new TextEncoder().encode(opts.xml), {
    fileName: 'factur-x.xml',
    version: '1.0',
    documentType: 'INVOICE',
    conformanceLevel: 'EN 16931',
    description: 'Factur-X/ZUGFeRD-Rechnungsdaten (EN 16931)',
    afRelationship: AFRelationship.Alternative,
    creationDate: opts.date,
    modificationDate: opts.date,
  });

  return doc.save();
}
