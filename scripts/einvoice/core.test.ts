// Aufruf: node --import ./scripts/einvoice/register.mjs --test scripts/einvoice/core.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import fontkit from '@cantoo/fontkit';
import { buildCii } from '../../lib/einvoice/cii';
import { PDF_CHARSET_RANGES, unsupportedCharacters } from '../../lib/einvoice/charset';
import { inspectLogo, LogoError } from '../../lib/einvoice/logo';
import { describeIssue, EINVOICE_LOCALES, fieldLabel } from '../../lib/einvoice/messages';
import { asKleinunternehmer, type EInvoiceAssets } from '../../lib/einvoice/model';
import { validateEInvoice, type EInvoiceIssue } from '../../lib/einvoice/validate';
import { buildZugferdPdf } from '../../lib/einvoice/zugferd';
import { fixtures } from './fixtures';

const root = process.cwd();
const asset = (n: string) => readFileSync(join(root, 'lib/einvoice/assets', n));
const image = (n: string) => readFileSync(join(root, 'scripts/einvoice/fixture-assets', n));
const assets: EInvoiceAssets = {
  fontRegular: asset('NotoSans-Regular.ttf'),
  fontBold: asset('NotoSans-Bold.ttf'),
  iccProfile: asset('sRGB-v2-magic.icc'),
};
const base = () => structuredClone(fixtures['01-standard-19'].invoice);
const codesAt = (issues: EInvoiceIssue[], path: string) => issues.filter((i) => i.path === path).map((i) => i.code);

test('Zeichenvorrat: jeder Codepunkt hat in beiden Schnitten eine Glyphe (sonst .notdef → kein PDF/A)', () => {
  for (const name of ['NotoSans-Regular.ttf', 'NotoSans-Bold.ttf']) {
    const font = fontkit.create(asset(name)) as unknown as { hasGlyphForCodePoint(cp: number): boolean };
    const missing: string[] = [];
    for (const [a, b] of PDF_CHARSET_RANGES) for (let cp = a; cp <= b; cp++) if (!font.hasGlyphForCodePoint(cp)) missing.push(cp.toString(16));
    assert.deepEqual(missing, [], name);
  }
});

test('Zeichenvorrat: Asset-Fonts sind vorab reduziert', () => {
  assert.ok(assets.fontRegular.length < 120_000);
  assert.ok(assets.fontBold.length < 120_000);
});

test('unsupportedCharacters', () => {
  assert.deepEqual(unsupportedCharacters('Größe 10 m², „Zażółć“ – 5 €\nZeile 2'), []);
  assert.deepEqual(unsupportedCharacters('Preis → netto ≥ 5, Ω, 請求書'), ['→', '≥', 'Ω', '請', '求', '書']);
  assert.deepEqual(unsupportedCharacters('Danke 🙂'), ['🙂']);
});

test('Vorvalidierung: nicht darstellbare Zeichen', () => {
  const inv = base();
  inv.lines[0].name = 'Счёт → A';
  inv.notes = ['ok', 'Ω'];
  const issues = validateEInvoice(inv, 'factur-x-en16931');
  assert.deepEqual(codesAt(issues, 'lines[0].name'), ['characters']);
  assert.deepEqual(codesAt(issues, 'notes[1]'), ['characters']);
  assert.equal(issues.find((i) => i.path === 'notes[1]')?.detail, 'Ω');
});

test('Vorvalidierung: E-Mail, USt-IdNr., BIC, Zeitraum', () => {
  const inv = base();
  inv.seller.electronicAddress = 'keine-adresse';
  inv.seller.contact = { name: 'Max', phone: '+49 30 1', email: 'max@@example.com' };
  inv.buyer.vatId = '123456789';
  inv.payment.bic = 'BYLADEM100';
  inv.delivery = { periodStart: '2026-11-30', periodEnd: '2026-11-01' };
  const issues = validateEInvoice(inv, 'xrechnung-cii');
  assert.deepEqual(codesAt(issues, 'seller.electronicAddress'), ['email']);
  assert.deepEqual(codesAt(issues, 'seller.contact.email'), ['email']);
  assert.deepEqual(codesAt(issues, 'buyer.vatId'), ['vat-id']);
  assert.deepEqual(codesAt(issues, 'payment.bic'), ['bic']);
  assert.deepEqual(codesAt(issues, 'delivery.periodEnd'), ['period']);
  assert.equal(issues.length, 5);
});

test('Vorvalidierung: Mengen, Preise, Steuerart, leere Rechnung', () => {
  const inv = base();
  inv.lines[0].quantity = '0';
  inv.lines[0].unitPrice = '-5';
  inv.lines[1].vatCategory = 'E'; // Satz bleibt 19 → Widerspruch
  let issues = validateEInvoice(inv, 'factur-x-en16931');
  assert.deepEqual(codesAt(issues, 'lines[0].quantity'), ['format']);
  assert.deepEqual(codesAt(issues, 'lines[0].unitPrice'), ['format']);
  assert.deepEqual(codesAt(issues, 'lines[1].vatRate'), ['vat-category-rate']);
  inv.lines = [];
  issues = validateEInvoice(inv, 'factur-x-en16931');
  assert.deepEqual(codesAt(issues, 'lines'), ['no-lines']);
});

test('Vorvalidierung: Verkäufer ohne jede Steuerkennung', () => {
  const inv = base();
  delete inv.seller.vatId;
  const issues = validateEInvoice(inv, 'factur-x-en16931');
  assert.deepEqual(codesAt(issues, 'seller.vatId'), ['seller-tax-id']);
  assert.deepEqual(codesAt(issues, 'seller.identifier'), ['seller-identifier']);
});

test('USt-IdNr. wird im XML ohne Leerzeichen und in Großbuchstaben ausgegeben', () => {
  const inv = base();
  inv.seller.vatId = 'de 123 456 789';
  assert.deepEqual(validateEInvoice(inv, 'factur-x-en16931'), []);
  assert.match(buildCii(inv, 'factur-x-en16931'), /<ram:ID schemeID="VA">DE123456789<\/ram:ID>/);
});

test('asKleinunternehmer setzt alle Positionen auf E/0 und lässt die Eingabe unverändert', () => {
  const inv = base();
  const ku = asKleinunternehmer(inv);
  assert.ok(ku.lines.every((l) => l.vatCategory === 'E' && l.vatRate === '0'));
  assert.ok(inv.lines.every((l) => l.vatCategory === 'S' && l.vatRate === '19'));
  assert.deepEqual(validateEInvoice(ku, 'xrechnung-cii'), []);
});

test('Meldungen: jeder Code und jedes Feld in allen fünf Sprachen', () => {
  const inv = base();
  inv.number = '';
  inv.issueDate = 'x';
  inv.seller.electronicAddress = 'x';
  inv.seller.vatId = '1';
  inv.payment.iban = 'DE00';
  inv.payment.bic = 'x';
  inv.lines[0].quantity = 'x';
  inv.lines[0].name = 'Ω';
  inv.lines[1].unitCode = 'XXX' as never;
  inv.lines[1].vatRate = '0';
  delete inv.dueDate;
  delete inv.paymentTerms;
  delete inv.buyerReference;
  inv.delivery = { periodStart: '2026-02-01', periodEnd: '2026-01-01' };
  const issues = validateEInvoice(inv, 'xrechnung-cii');
  assert.ok(issues.length >= 12);
  for (const locale of EINVOICE_LOCALES) {
    for (const issue of issues) {
      const text = describeIssue(issue, locale);
      assert.ok(text.length > 10, text);
      // kein roher Modellpfad und kein unersetzter Platzhalter in der Meldung
      assert.doesNotMatch(text, /\{detail\}|undefined|lines\[|seller\.|buyer\.|payment\./, `${locale}: ${text}`);
    }
  }
  assert.equal(fieldLabel('lines[1].quantity', 'de'), 'Position 2 – Menge');
  assert.equal(
    describeIssue({ path: 'lines[0].name', code: 'characters', detail: 'Ω' }, 'en'),
    'Line 1 – Item name: The PDF cannot display these characters: Ω',
  );
});

test('Logo: Formate erkennen, CMYK und Unbekanntes ablehnen', () => {
  assert.deepEqual(inspectLogo(image('logo-alpha.png')), { format: 'png', width: 400, height: 120 });
  assert.deepEqual(inspectLogo(image('logo-gray16.png')), { format: 'png', width: 240, height: 80 });
  assert.deepEqual(inspectLogo(image('logo-rgb.jpg')), { format: 'jpeg', width: 400, height: 120 });
  const code = (bytes: Uint8Array) => {
    try {
      inspectLogo(bytes);
      return 'ok';
    } catch (e) {
      return e instanceof LogoError ? e.code : 'other';
    }
  };
  assert.equal(code(image('logo-cmyk.jpg')), 'cmyk-jpeg');
  assert.equal(code(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>')), 'unknown-format');
  assert.equal(code(image('logo-rgb.jpg').subarray(0, 12)), 'corrupt');
  assert.equal(code(new Uint8Array(1_000_001)), 'too-large');
});

test('PDF-Erzeugung lehnt ein CMYK-Logo ab, statt ein ungültiges PDF/A zu liefern', async () => {
  await assert.rejects(() => buildZugferdPdf(base(), assets, { logo: image('logo-cmyk.jpg') }), LogoError);
});

test('PDF-Erzeugung ist bei festem Zeitstempel reproduzierbar', async () => {
  const now = new Date('2026-12-05T12:00:00Z');
  const a = await buildZugferdPdf(base(), assets, { now, logo: image('logo-alpha.png') });
  const b = await buildZugferdPdf(base(), assets, { now, logo: image('logo-alpha.png') });
  assert.equal(a.xml, b.xml);
  assert.equal(a.pdf.length, b.pdf.length);
});
