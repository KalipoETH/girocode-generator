/**
 * Drei Beispielrechnungen mit rein fiktiven Daten (Musterfirmen, example.com,
 * Test-IBAN DE02120300000000202051). Erwartete Summen sind von Hand nachgerechnet.
 */
import type { EInvoice, Party } from '../../lib/einvoice/model';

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
}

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
};
