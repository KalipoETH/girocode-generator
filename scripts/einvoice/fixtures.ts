/**
 * Beispielrechnungen mit rein fiktiven Daten (Musterfirmen, example.com,
 * Test-IBAN DE02120300000000202051). Erwartete Summen sind von Hand nachgerechnet.
 */
import { asKleinunternehmer, type EInvoice, type InvoiceLine, type Party } from '../../lib/einvoice/model';

const buyer: Party = {
  name: 'Beispiel AG',
  address: { line1: 'Beispielweg 2', postcode: '54321', city: 'Beispielstadt', country: 'DE' },
  vatId: 'DE987654321',
  electronicAddress: 'buchhaltung@beispiel-ag.example.com',
};

const sellerGmbH: Party = {
  name: 'Muster Webdesign GmbH',
  address: { line1: 'Musterstraße 1', postcode: '12345', city: 'Musterstadt', country: 'DE' },
  vatId: 'DE123456789',
  electronicAddress: 'rechnung@muster-webdesign.example.com',
  contact: { name: 'Max Mustermann', phone: '+49 30 1234567', email: 'max@muster-webdesign.example.com' },
};

const payment = {
  iban: 'DE02 1203 0000 0000 2020 51',
  bic: 'BYLADEM1001',
  accountName: 'Muster Webdesign GmbH',
};

export interface Fixture {
  invoice: EInvoice;
  /** erwartete Summen in Euro (Strings, Punkt als Dezimaltrenner) */
  expected: { net: string; tax: string; gross: string; breakdown: { category: string; rate: string; basis: string; tax: string }[] };
  comment: string;
  /** Logo-Datei aus scripts/einvoice/fixture-assets/ für das sichtbare PDF */
  logo?: string;
}

/** 45 Positionen: Position i kostet i,00 € netto (Summe 1 + 2 + … + 45 = 1035,00). */
const manyLines: InvoiceLine[] = Array.from({ length: 45 }, (_, i) => ({
  name:
    i === 0
      ? 'Übersetzung „Zażółć gęślą jaźń“ & Lektorat <Entwurf>'
      : i === 1
        ? 'Crème brûlée – Señor Åström, Œuvre n° 7, 10 ‰ Rabatt – 5 €'
        : `Wartungspaket Stufe ${i + 1}`,
  description: i % 9 === 0 ? 'Mehrzeilige Beschreibung, die im PDF umbrochen wird, damit der Seitenumbruch der Positionstabelle mit unterschiedlich hohen Zeilen geprüft wird.' : undefined,
  quantity: '1',
  unitCode: 'C62',
  unitPrice: `${i + 1}.00`,
  vatCategory: 'S',
  vatRate: '19',
}));

export const fixtures: Record<string, Fixture> = {
  '01-standard-19': {
    comment: 'Regelbesteuerung 19 %, zwei Positionen, Leitweg-ID-artige Käuferreferenz.',
    invoice: {
      number: 'RE-2026-0001',
      issueDate: '2026-12-01',
      buyerReference: '04011000-1234512345-06',
      seller: sellerGmbH,
      buyer,
      delivery: { date: '2026-11-28' },
      dueDate: '2026-12-15',
      paymentTerms: 'Zahlbar innerhalb von 14 Tagen ohne Abzug.',
      payment: { ...payment, remittance: 'RE-2026-0001' },
      lines: [
        { name: 'Webdesign Relaunch (pauschal)', quantity: '1', unitCode: 'LS', unitPrice: '1200.00', vatCategory: 'S', vatRate: '19' },
        { name: 'Hosting Business', description: 'Laufzeit 12 Monate', quantity: '12', unitCode: 'MON', unitPrice: '9.90', vatCategory: 'S', vatRate: '19' },
      ],
    },
    // 1200,00 + 118,80 = 1318,80; 19 % = 250,572 → 250,57; brutto 1569,37
    expected: { net: '1318.80', tax: '250.57', gross: '1569.37', breakdown: [{ category: 'S', rate: '19', basis: '1318.80', tax: '250.57' }] },
  },

  '02-mixed-19-7-rounding': {
    comment:
      'Gemischt 19 %/7 %. Rundungsgrenzfälle: (a) Steuer je Satz auf die Summe (BR-CO-17) ergibt 39,95 €, ' +
      'Rundung je Position ergäbe 39,94 €; (b) 3 × 2,335 = 7,005 → 7,01 (Gleitkomma liefert 7,00); ' +
      '(c) 7 % auf 7,50 = 0,525 → 0,53 (exakter .5-Fall).',
    invoice: {
      number: 'RE-2026-0002',
      issueDate: '2026-12-02',
      buyerReference: 'PO-2026-0815',
      seller: sellerGmbH,
      buyer,
      delivery: { periodStart: '2026-11-01', periodEnd: '2026-11-30' },
      paymentTerms: 'Zahlbar bis 16.12.2026 ohne Abzug.',
      dueDate: '2026-12-16',
      payment: { ...payment, remittance: 'RE-2026-0002' },
      notes: ['Leistungszeitraum November 2026.'],
      lines: [
        { name: 'Beratung Barrierefreiheit', quantity: '2.5', unitCode: 'HUR', unitPrice: '84.00', vatCategory: 'S', vatRate: '19' },
        { name: 'Kabelbinder schwarz', quantity: '1', unitCode: 'C62', unitPrice: '0.13', vatCategory: 'S', vatRate: '19' },
        { name: 'Kabelbinder weiß', quantity: '1', unitCode: 'C62', unitPrice: '0.13', vatCategory: 'S', vatRate: '19' },
        { name: 'Fachbuch „Barrierefreies Webdesign“ (Teillieferung)', quantity: '3', unitCode: 'C62', unitPrice: '2.335', vatCategory: 'S', vatRate: '7' },
        { name: 'Versandkostenanteil Fachbuch', quantity: '1', unitCode: 'C62', unitPrice: '0.49', vatCategory: 'S', vatRate: '7' },
      ],
    },
    // 19 %: 210,00 + 0,13 + 0,13 = 210,26 → 39,9494 → 39,95 (je Position: 39,90 + 0,02 + 0,02 = 39,94)
    // 7 %: 7,01 + 0,49 = 7,50 → 0,525 → 0,53
    // netto 217,76; USt 40,48; brutto 258,24
    expected: {
      net: '217.76',
      tax: '40.48',
      gross: '258.24',
      breakdown: [
        { category: 'S', rate: '19', basis: '210.26', tax: '39.95' },
        { category: 'S', rate: '7', basis: '7.50', tax: '0.53' },
      ],
    },
  },

  '03-kleinunternehmer-19': {
    comment: 'Kleinunternehmer nach § 19 UStG: Kategorie E, Satz 0, BT-120-Text, nur Steuernummer (BT-32).',
    invoice: {
      number: 'KU-2026-017',
      issueDate: '2026-12-03',
      buyerReference: 'Auftrag 2026-11-Shooting',
      seller: {
        name: 'Erika Mustermann Fotografie',
        address: { line1: 'Musterallee 7', postcode: '12345', city: 'Musterstadt', country: 'DE' },
        taxNumber: '12/345/67890',
        electronicAddress: 'hallo@erika-fotografie.example.com',
        contact: { name: 'Erika Mustermann', phone: '+49 30 7654321', email: 'hallo@erika-fotografie.example.com' },
      },
      buyer,
      delivery: { date: '2026-11-20' },
      dueDate: '2026-12-17',
      paymentTerms: 'Zahlbar innerhalb von 14 Tagen.',
      payment: { iban: 'DE02120300000000202051', accountName: 'Erika Mustermann', remittance: 'KU-2026-017' },
      lines: [
        { name: 'Fotoshooting Produktbilder', quantity: '4', unitCode: 'HUR', unitPrice: '60.00', vatCategory: 'E', vatRate: '0' },
        { name: 'Bildbearbeitung', quantity: '25', unitCode: 'C62', unitPrice: '4.00', vatCategory: 'E', vatRate: '0' },
        { name: 'Anfahrt', quantity: '38', unitCode: 'KMT', unitPrice: '0.30', vatCategory: 'E', vatRate: '0' },
      ],
    },
    // 240,00 + 100,00 + 11,40 = 351,40; USt 0,00
    expected: { net: '351.40', tax: '0.00', gross: '351.40', breakdown: [{ category: 'E', rate: '0', basis: '351.40', tax: '0.00' }] },
  },

  '04-zero-rated-logo-png': {
    comment: 'Regelbesteuerung 19 % gemischt mit Kategorie Z (0 %), Käufer in Österreich, PNG-Logo mit Transparenz.',
    logo: 'logo-alpha.png',
    invoice: {
      number: 'RE-2026-0004',
      issueDate: '2026-12-04',
      buyerReference: 'Bestellung 4711',
      seller: sellerGmbH,
      buyer: {
        name: 'Beispiel Handels GmbH',
        address: { line1: 'Beispielgasse 3', line2: 'Stiege 2, Tür 5', postcode: '1010', city: 'Wien', country: 'AT' },
        vatId: 'ATU12345678',
        electronicAddress: 'rechnung@beispiel-handel.example.com',
      },
      delivery: { date: '2026-12-01' },
      dueDate: '2026-12-18',
      payment: { ...payment, remittance: 'RE-2026-0004' },
      lines: [
        { name: 'Schulung Barrierefreiheit', quantity: '1', unitCode: 'DAY', unitPrice: '100.00', vatCategory: 'S', vatRate: '19' },
        { name: 'Musterartikel zum Nullsatz', quantity: '2', unitCode: 'C62', unitPrice: '25.00', vatCategory: 'Z', vatRate: '0' },
      ],
    },
    // 100,00 zu 19 % = 19,00; 50,00 zu 0 %; netto 150,00; brutto 169,00
    expected: {
      net: '150.00',
      tax: '19.00',
      gross: '169.00',
      breakdown: [
        { category: 'S', rate: '19', basis: '100.00', tax: '19.00' },
        { category: 'Z', rate: '0', basis: '50.00', tax: '0.00' },
      ],
    },
  },

  '05-multipage-special-chars-jpeg': {
    comment: '45 Positionen über mehrere Seiten, Sonderzeichen (polnisch, französisch, &, <, „“), RGB-JPEG-Logo.',
    logo: 'logo-rgb.jpg',
    invoice: {
      number: 'RE-2026-0005',
      issueDate: '2026-12-04',
      buyerReference: 'Rahmenvertrag 2026/12',
      seller: sellerGmbH,
      buyer,
      delivery: { date: '2026-12-03' },
      dueDate: '2026-12-18',
      paymentTerms: 'Zahlbar innerhalb von 14 Tagen ohne Abzug.',
      payment: { ...payment, remittance: 'RE-2026-0005' },
      notes: ['Vielen Dank für Ihren Auftrag.', 'Zweite Bemerkung mit Sonderzeichen: Größe 10 m², Preis netto.'],
      lines: manyLines,
    },
    // 1035,00 netto; 19 % = 196,65; brutto 1231,65
    expected: { net: '1035.00', tax: '196.65', gross: '1231.65', breakdown: [{ category: 'S', rate: '19', basis: '1035.00', tax: '196.65' }] },
  },

  '06-kleinunternehmer-period-gray16': {
    comment:
      'Kleinunternehmer über den Helfer asKleinunternehmer (Eingabe mit 19 %), Leistungszeitraum, nur Zahlungsbedingungen ' +
      '(kein Fälligkeitsdatum), kein BIC, Adresszusatz, 16-Bit-Graustufen-PNG als Logo. 3 × 33,333 = 99,999 → 100,00.',
    logo: 'logo-gray16.png',
    invoice: asKleinunternehmer({
      number: 'KU-2026-018',
      issueDate: '2026-12-04',
      buyerReference: 'Projekt Herbstkatalog',
      seller: {
        name: 'Erika Mustermann Fotografie',
        address: { line1: 'Musterallee 7', line2: 'Hinterhaus', postcode: '12345', city: 'Musterstadt', country: 'DE' },
        taxNumber: '12/345/67890',
        electronicAddress: 'hallo@erika-fotografie.example.com',
        contact: { name: 'Erika Mustermann', phone: '+49 30 7654321', email: 'hallo@erika-fotografie.example.com' },
      },
      buyer,
      delivery: { periodStart: '2026-11-01', periodEnd: '2026-11-30' },
      paymentTerms: 'Zahlbar innerhalb von 14 Tagen nach Rechnungsdatum.',
      payment: { iban: 'DE02120300000000202051', accountName: 'Erika Mustermann' },
      lines: [
        { name: 'Bildlizenz Herbstkatalog', quantity: '3', unitCode: 'C62', unitPrice: '33.333', vatCategory: 'S', vatRate: '19' },
        { name: 'Retusche', quantity: '0.5', unitCode: 'HUR', unitPrice: '75.50', vatCategory: 'S', vatRate: '19' },
      ],
    }),
    // 100,00 + 37,75 = 137,75; USt 0,00
    expected: { net: '137.75', tax: '0.00', gross: '137.75', breakdown: [{ category: 'E', rate: '0', basis: '137.75', tax: '0.00' }] },
  },

  '07-whitespace-normalization': {
    comment:
      'Leerraum und unsichtbare Zeichen in der Eingabe: Tab und Zeilenumbruch in Namen und Adressen, Null-Breite-Zeichen ' +
      '(U+200B, U+FEFF, U+2060), USt-IdNr./IBAN/BIC klein und mit Leerzeichen. Mehrzeilige Beschreibung, Bemerkung und ' +
      'Zahlungsbedingungen behalten ihre Zeilenumbrüche.',
    invoice: {
      number: ' RE-2026\t0007\n',
      issueDate: '2026-12-07',
      buyerReference: 'Bestellung\t4712\r\nvom 01.12.',
      seller: {
        name: 'Muster\tWebdesign\nGmbH',
        address: { line1: 'Musterstraße\t1\r\n', line2: 'Hof\n2.  OG', postcode: ' 12345\t', city: 'Muster\u200Bstadt', country: 'DE' },
        vatId: 'de 123 456\t789',
        taxNumber: '12/345/\n67890',
        electronicAddress: '\uFEFFrechnung@muster-webdesign.example.com ',
        contact: { name: 'Max\tMustermann', phone: '+49 30\t1234567', email: 'max@muster-webdesign.example.com\n' },
      },
      buyer: {
        name: 'Beispiel\r\nAG',
        address: { line1: 'Beispielweg\n2', postcode: '54321', city: 'Beispiel\tstadt', country: 'DE' },
        vatId: 'DE 987 654 321',
        electronicAddress: 'buchhaltung@beispiel-ag.example.com',
      },
      delivery: { date: '2026-12-05' },
      dueDate: '2026-12-21',
      paymentTerms: 'Zahlbar innerhalb von 14 Tagen.\r\nSkonto:\t2 % bei Zahlung binnen 7 Tagen.',
      payment: { iban: 'de02 1203\t0000 0000 2020 51', bic: 'bylade m1001', accountName: 'Muster\tWebdesign  GmbH', remittance: 'RE-2026\n0007' },
      notes: ['Erste Zeile der Bemerkung.\nZweite Zeile\tmit Tab.\u2060'],
      lines: [
        { name: 'Beratung\tvor Ort\n(Workshop)', description: 'Tag 1: Analyse\nTag 2:\tUmsetzung', quantity: '2', unitCode: 'DAY', unitPrice: '450.00', vatCategory: 'S', vatRate: '19' },
        { name: 'Reisekosten', quantity: '1', unitCode: 'LS', unitPrice: '80.50', vatCategory: 'S', vatRate: '19' },
      ],
    },
    // 900,00 + 80,50 = 980,50; 19 % = 186,295 → 186,30; brutto 1166,80
    expected: { net: '980.50', tax: '186.30', gross: '1166.80', breakdown: [{ category: 'S', rate: '19', basis: '980.50', tax: '186.30' }] },
  },

  '08-logo-png-interlaced': {
    comment: 'Logo als PNG mit Adam7-Interlacing (8 Bit RGB).',
    logo: 'logo-interlaced.png',
    invoice: {
      number: 'RE-2026-0008',
      issueDate: '2026-12-07',
      buyerReference: 'Bestellung 4713',
      seller: sellerGmbH,
      buyer,
      delivery: { date: '2026-12-04' },
      dueDate: '2026-12-21',
      payment: { ...payment, remittance: 'RE-2026-0008' },
      lines: [{ name: 'Logo-Entwurf', quantity: '1', unitCode: 'LS', unitPrice: '300.00', vatCategory: 'S', vatRate: '19' }],
    },
    expected: { net: '300.00', tax: '57.00', gross: '357.00', breakdown: [{ category: 'S', rate: '19', basis: '300.00', tax: '57.00' }] },
  },

  '09-logo-jpeg-progressive': {
    comment: 'Logo als progressives JPEG (SOF2, RGB).',
    logo: 'logo-progressive.jpg',
    invoice: {
      number: 'RE-2026-0009',
      issueDate: '2026-12-07',
      buyerReference: 'Bestellung 4714',
      seller: sellerGmbH,
      buyer,
      delivery: { date: '2026-12-04' },
      dueDate: '2026-12-21',
      payment: { ...payment, remittance: 'RE-2026-0009' },
      lines: [{ name: 'Bildbearbeitung', quantity: '2', unitCode: 'HUR', unitPrice: '75.00', vatCategory: 'S', vatRate: '7' }],
    },
    // 150,00; 7 % = 10,50; brutto 160,50
    expected: { net: '150.00', tax: '10.50', gross: '160.50', breakdown: [{ category: 'S', rate: '7', basis: '150.00', tax: '10.50' }] },
  },
};
