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
import { normalizeInvoice } from '../../lib/einvoice/normalize';
import { validateEInvoice, type EInvoiceIssue } from '../../lib/einvoice/validate';
import { buildVisualPdf, buildXRechnungCii, buildZugferdPdf } from '../../lib/einvoice/zugferd';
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

// Alle Codes außer seller-tax-id/seller-identifier/no-lines, die eigene Tests haben
const ALL_CODES = ['required', 'format', 'country', 'rate', 'date', 'iban', 'unit', 'vat-category-rate', 'payment-terms-or-due-date', 'email', 'vat-id', 'bic', 'period', 'characters'];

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
  inv.lines[0].vatRate = 'x';
  inv.buyer.address.country = 'Deutschland';
  delete inv.dueDate;
  delete inv.paymentTerms;
  delete inv.buyerReference;
  inv.delivery = { periodStart: '2026-02-01', periodEnd: '2026-01-01' };
  const issues = validateEInvoice(inv, 'xrechnung-cii');
  assert.ok(issues.length >= 14);
  assert.deepEqual([...new Set(issues.map((i) => i.code))].sort(), [...ALL_CODES].sort());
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
    'Line 1 – Item name: The PDF cannot display these characters: “Ω” (U+03A9)',
  );
  assert.equal(
    describeIssue({ path: 'notes[0]', code: 'characters', detail: '→ 🙂 \u0007' }, 'de'),
    'Bemerkung 1: Diese Zeichen kann das PDF nicht darstellen: „→“ (U+2192), „🙂“ (U+1F642), „\u0007“ (U+0007)',
  );
  assert.equal(fieldLabel('payment.remittance', 'es'), 'Referencia de pago');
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

test('Fehlercodes: Länderkürzel → country, Steuersatz → rate, format nur für Menge und Einzelpreis', () => {
  const inv = base();
  inv.seller.address.country = 'de';
  inv.buyer.address.country = 'DEU';
  inv.lines[0].vatRate = '19,0';
  inv.lines[1].vatRate = '-7';
  inv.lines[1].quantity = 'zwei';
  inv.lines[1].unitPrice = '0';
  const issues = validateEInvoice(inv, 'factur-x-en16931');
  assert.deepEqual(codesAt(issues, 'seller.address.country'), ['country']);
  assert.deepEqual(codesAt(issues, 'buyer.address.country'), ['country']);
  assert.deepEqual(codesAt(issues, 'lines[0].vatRate'), ['rate']);
  assert.deepEqual(codesAt(issues, 'lines[1].vatRate'), ['rate']);
  assert.deepEqual(codesAt(issues, 'lines[1].quantity'), ['format']);
  assert.deepEqual(codesAt(issues, 'lines[1].unitPrice'), ['format']);
  assert.deepEqual(issues.filter((i) => i.code === 'format').map((i) => i.path), ['lines[1].quantity', 'lines[1].unitPrice']);
  // ungültiger Satz bei befreiter Position: nur rate, nicht zusätzlich vat-category-rate
  const ku = base();
  ku.lines[0].vatCategory = 'E';
  ku.lines[0].vatRate = 'abc';
  assert.deepEqual(codesAt(validateEInvoice(ku, 'factur-x-en16931'), 'lines[0].vatRate'), ['rate']);
  assert.equal(describeIssue({ path: 'buyer.address.country', code: 'country' }, 'de'), 'Rechnungsempfänger – Land: Bitte ein gültiges Länderkürzel wie DE oder AT angeben.');
  assert.equal(describeIssue({ path: 'lines[0].vatRate', code: 'rate' }, 'de'), 'Position 1 – Steuersatz: Bitte einen gültigen Steuersatz eingeben, z. B. 19 oder 7.');
  assert.equal(describeIssue({ path: 'lines[0].quantity', code: 'format' }, 'de'), 'Position 1 – Menge: Bitte eine gültige Zahl größer als 0 eingeben.');
});

test('Normalisierung: einzeilige und mehrzeilige Felder, Null-Breite-Zeichen, Kennungen', () => {
  const raw = structuredClone(fixtures['07-whitespace-normalization'].invoice);
  const before = structuredClone(raw);
  const n = normalizeInvoice(raw);
  assert.deepEqual(raw, before, 'Eingabe bleibt unverändert');
  assert.deepEqual(normalizeInvoice(n), n, 'idempotent');
  assert.equal(n.number, 'RE-2026 0007');
  assert.equal(n.buyerReference, 'Bestellung 4712 vom 01.12.');
  assert.equal(n.seller.name, 'Muster Webdesign GmbH');
  assert.deepEqual(n.seller.address, { line1: 'Musterstraße 1', line2: 'Hof 2. OG', postcode: '12345', city: 'Musterstadt', country: 'DE' });
  assert.equal(n.seller.vatId, 'DE123456789');
  assert.equal(n.seller.taxNumber, '12/345/ 67890');
  assert.equal(n.seller.electronicAddress, 'rechnung@muster-webdesign.example.com');
  assert.deepEqual(n.seller.contact, { name: 'Max Mustermann', phone: '+49 30 1234567', email: 'max@muster-webdesign.example.com' });
  assert.equal(n.buyer.name, 'Beispiel AG');
  assert.equal(n.buyer.address.line1, 'Beispielweg 2');
  assert.equal(n.buyer.address.city, 'Beispiel stadt');
  assert.equal(n.buyer.vatId, 'DE987654321');
  assert.deepEqual(n.payment, { iban: 'DE02120300000000202051', bic: 'BYLADEM1001', accountName: 'Muster Webdesign GmbH', remittance: 'RE-2026 0007' });
  // mehrzeilig: Zeilenumbrüche bleiben, Tabs werden Leerzeichen
  assert.equal(n.paymentTerms, 'Zahlbar innerhalb von 14 Tagen.\nSkonto: 2 % bei Zahlung binnen 7 Tagen.');
  assert.deepEqual(n.notes, ['Erste Zeile der Bemerkung.\nZweite Zeile mit Tab.']);
  assert.equal(n.lines[0].name, 'Beratung vor Ort (Workshop)');
  assert.equal(n.lines[0].description, 'Tag 1: Analyse\nTag 2: Umsetzung');
  assert.doesNotMatch(JSON.stringify(n), /\\t|\\r|\\u200b|\\u2060|\\ufeff/i);
  // keine zusätzlichen Schlüssel für nicht gesetzte optionale Felder
  assert.ok(!('identifier' in n.buyer) && !('contact' in n.buyer) && !('vatExemptionReason' in n));
});

test('Normalisierung: Null-Breite-Zeichen lösen keine characters-Meldung aus', () => {
  const inv = base();
  inv.lines[0].name = 'Web\u200Bdesign\u200C \u200DRe\u2060launch\uFEFF';
  assert.deepEqual(validateEInvoice(inv, 'xrechnung-cii'), []);
  assert.match(buildXRechnungCii(inv), /<ram:Name>Webdesign Relaunch<\/ram:Name>/);
});

test('PDF und XML zeigen identische Werte für USt-IdNr., IBAN und BIC', async () => {
  const inv = structuredClone(fixtures['07-whitespace-normalization'].invoice);
  const { xml } = await buildZugferdPdf(inv, assets, { now: new Date('2026-12-05T12:00:00Z') });
  assert.match(xml, /<ram:ID schemeID="VA">DE123456789<\/ram:ID>/);
  assert.match(xml, /<ram:ID schemeID="VA">DE987654321<\/ram:ID>/);
  assert.match(xml, /<ram:IBANID>DE02120300000000202051<\/ram:IBANID>/);
  assert.match(xml, /<ram:BICID>BYLADEM1001<\/ram:BICID>/);
  assert.match(xml, /<ram:Name>Muster Webdesign GmbH<\/ram:Name>/);
  assert.match(xml, /<ram:LineOne>Musterstraße 1<\/ram:LineOne>/);
  assert.match(xml, /<ram:Content>Erste Zeile der Bemerkung\.\nZweite Zeile mit Tab\.<\/ram:Content>/);
  assert.doesNotMatch(xml, /[\t\r\u200B-\u200D\u2060\uFEFF]/);
  assert.equal(buildXRechnungCii(inv).includes('<ram:IBANID>DE02120300000000202051</ram:IBANID>'), true);

  // Text des sichtbaren PDFs: jede gezeichnete Zeichenkette über PDFPage.drawText mitschneiden
  const doc = await buildVisualPdf(inv, assets);
  const { PDFPage } = await import('@cantoo/pdf-lib');
  const drawn: string[] = [];
  const original = PDFPage.prototype.drawText;
  PDFPage.prototype.drawText = function (text: string, ...rest: unknown[]) {
    drawn.push(text);
    return (original as (...a: unknown[]) => void).call(this, text, ...rest);
  };
  try {
    await buildVisualPdf(inv, assets);
  } finally {
    PDFPage.prototype.drawText = original;
  }
  assert.ok(doc.getPageCount() >= 1);
  const footer = drawn.find((t) => t.includes('USt-IdNr.'));
  assert.ok(footer?.includes('USt-IdNr. DE123456789'), footer);
  assert.ok(drawn.includes('DE02 1203 0000 0000 2020 51'), 'IBAN in Vierergruppen');
  assert.ok(drawn.includes('BYLADEM1001'), 'BIC wie im XML');
  assert.ok(drawn.includes('Muster Webdesign GmbH'));
  assert.ok(drawn.includes('Musterstraße 1'));
  assert.ok(drawn.every((t) => !/[\t\n\r\u200B-\u200D\u2060\uFEFF]/.test(t)), 'kein Steuer- oder Null-Breite-Zeichen im PDF-Text');
});

test('Logo: PNG interlaced und JPEG progressiv werden angenommen', async () => {
  assert.deepEqual(inspectLogo(image('logo-interlaced.png')), { format: 'png', width: 400, height: 120 });
  assert.deepEqual(inspectLogo(image('logo-progressive.jpg')), { format: 'jpeg', width: 400, height: 120 });
  // Kennzeichen in den Dateien selbst: IHDR-Interlace-Byte = 1 (Adam7) bzw. SOF2-Marker (FF C2)
  assert.equal(image('logo-interlaced.png')[28], 1);
  assert.ok(image('logo-progressive.jpg').includes(Buffer.from([0xff, 0xc2])));
  for (const name of ['logo-interlaced.png', 'logo-progressive.jpg']) {
    const { pdf } = await buildZugferdPdf(base(), assets, { now: new Date('2026-12-05T12:00:00Z'), logo: image(name) });
    assert.ok(pdf.length > 10_000, name);
  }
});

// ── GiroCode im sichtbaren PDF ──────────────────────────────────────────────
test('GiroCode: Inhalt entspricht genau IBAN, Betrag und Verwendungszweck aus dem Datensatz', async () => {
  const { invoiceEpcPayload, qrMatrix } = await import('../../lib/einvoice/girocode');
  const { calculateInvoice, formatCents } = await import('../../lib/einvoice/calc');
  const { KLEINUNTERNEHMER_EXEMPTION_REASON } = await import('../../lib/einvoice/model');
  const pick = (xml: string, tag: string) => new RegExp(`<ram:${tag}[^>]*>([^<]*)</ram:${tag}>`).exec(xml)?.[1];
  const unescape = (s: string | undefined) => s?.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  for (const [name, f] of Object.entries(fixtures)) {
    const inv = normalizeInvoice(f.invoice);
    const calc = calculateInvoice(inv, KLEINUNTERNEHMER_EXEMPTION_REASON);
    const xml = buildCii(inv, 'factur-x-en16931', calc);
    const payload = invoiceEpcPayload(inv, calc);
    assert.ok(payload, name);
    const lines = (payload as string).split('\n');
    assert.deepEqual(lines.slice(0, 4), ['BCD', '002', '1', 'SCT'], name);
    assert.equal(lines[4], pick(xml, 'BICID') ?? '', `${name}: BIC`);
    assert.equal(lines[5], unescape(pick(xml, 'AccountName')) ?? inv.seller.name, `${name}: Empfänger`);
    assert.equal(lines[6], pick(xml, 'IBANID'), `${name}: IBAN`);
    assert.equal(lines[7], `EUR${pick(xml, 'DuePayableAmount')}`, `${name}: Betrag = BT-115`);
    assert.equal(lines[7], `EUR${formatCents(calc.totals.duePayableCents)}`, name);
    assert.equal(lines[7], `EUR${f.expected.gross}`, name);
    assert.equal(lines[8], '', name);
    assert.equal(lines[9], '', name);
    assert.equal(lines[10], unescape(pick(xml, 'PaymentReference')), `${name}: Verwendungszweck = BT-83`);
    assert.equal(lines.length, 11, name);
    const qr = qrMatrix(payload as string);
    assert.ok(qr && qr.size >= 21 && qr.size <= 177, name);
  }
});

test('GiroCode: QR-Matrix wie der Generator der Website (Fehlerkorrektur H)', async () => {
  const { invoiceEpcPayload, qrMatrix } = await import('../../lib/einvoice/girocode');
  const { calculateInvoice } = await import('../../lib/einvoice/calc');
  const { KLEINUNTERNEHMER_EXEMPTION_REASON } = await import('../../lib/einvoice/model');
  const QRCode = (await import('qrcode')).default;
  const inv = normalizeInvoice(base());
  const payload = invoiceEpcPayload(inv, calculateInvoice(inv, KLEINUNTERNEHMER_EXEMPTION_REASON)) as string;
  assert.equal(
    payload,
    ['BCD', '002', '1', 'SCT', 'BYLADEM1001', 'Muster Webdesign GmbH', 'DE02120300000000202051', 'EUR1569.37', '', '', 'RE-2026-0001'].join('\n'),
  );
  // dieselbe Einstellung wie Vorschau und PNG-Download der Startseite (lib/qrRender.ts → lib/qrStyle.ts)
  const { GIRO_QR_STYLE } = await import('../../lib/qrStyle');
  assert.equal(GIRO_QR_STYLE.errorCorrectionLevel, 'H');
  assert.equal(GIRO_QR_STYLE.margin, 1);
  const expected = QRCode.create(payload, { errorCorrectionLevel: 'H' }).modules;
  const qr = qrMatrix(payload);
  assert.ok(qr);
  assert.equal(qr.size, expected.size);
  let dark = 0;
  for (let r = 0; r < qr.size; r++)
    for (let c = 0; c < qr.size; c++) {
      assert.equal(qr.dark(r, c), expected.get(r, c) === 1);
      if (qr.dark(r, c)) dark++;
    }
  assert.ok(dark > 200);
});

test('GiroCode: wird im Design der Website als Vektor gezeichnet (Module, Logo, Branding, kein Bild)', async () => {
  const { PDFPage } = await import('@cantoo/pdf-lib');
  const texts: string[] = [];
  let rects = 0;
  let images = 0;
  let paths = 0;
  const orig = {
    text: PDFPage.prototype.drawText,
    rect: PDFPage.prototype.drawRectangle,
    image: PDFPage.prototype.drawImage,
    path: PDFPage.prototype.drawSvgPath,
  };
  PDFPage.prototype.drawSvgPath = function (...args: unknown[]) {
    paths++;
    return (orig.path as (...a: unknown[]) => void).call(this, ...args);
  };
  PDFPage.prototype.drawText = function (t: string, ...rest: unknown[]) {
    texts.push(t);
    return (orig.text as (...a: unknown[]) => void).call(this, t, ...rest);
  };
  PDFPage.prototype.drawRectangle = function (...args: unknown[]) {
    rects++;
    return (orig.rect as (...a: unknown[]) => void).call(this, ...args);
  };
  PDFPage.prototype.drawImage = function (...args: unknown[]) {
    images++;
    return (orig.image as (...a: unknown[]) => void).call(this, ...args);
  };
  try {
    await buildVisualPdf(base(), assets);
    assert.ok(texts.includes('GiroCode – mit der Banking-App scannen'));
    assert.ok(texts.includes('girocodegenerator.com'), 'Branding-Streifen wie auf der Startseite');
    assert.ok(rects > 100, `Rechtecke: ${rects}`);
    // weiße Fläche hinter dem Logo + 26 Rechtecke aus public/logo.svg
    assert.equal(paths, 1 + 26, `Pfade: ${paths}`);
    assert.equal(images, 0, 'ohne Rechnungslogo kein einziges Bild im PDF (auch das GiroCode-Logo ist Vektor)');

    // EPC-Erzeuger lehnt ab (Betrag über 999.999.999,99 €): PDF entsteht trotzdem, ohne QR
    texts.length = 0;
    rects = 0;
    paths = 0;
    const huge = base();
    huge.lines[0].unitPrice = '9999999999';
    const { pdf, xml } = await buildZugferdPdf(huge, assets, { now: new Date('2026-12-05T12:00:00Z') });
    assert.ok(pdf.length > 10_000);
    assert.match(xml, /<ram:DuePayableAmount>11900000140\.18<\/ram:DuePayableAmount>/);
    assert.ok(!texts.includes('GiroCode – mit der Banking-App scannen'));
    assert.ok(!texts.includes('girocodegenerator.com'));
    assert.equal(rects, 0);
    assert.equal(paths, 0);
  } finally {
    PDFPage.prototype.drawText = orig.text;
    PDFPage.prototype.drawRectangle = orig.rect;
    PDFPage.prototype.drawImage = orig.image;
    PDFPage.prototype.drawSvgPath = orig.path;
  }
});

test('GiroCode: Logo im PDF ist eine wörtliche Kopie von public/logo.svg', async () => {
  const { LOGO_SVG, logoShapes } = await import('../../lib/einvoice/brand-logo');
  assert.equal(LOGO_SVG, readFileSync(join(root, 'public/logo.svg'), 'utf8'));
  const { viewBox, rects } = logoShapes();
  assert.equal(viewBox, 200);
  assert.equal(rects.length, 26);
  assert.deepEqual(rects[0], { x: 0, y: 0, width: 200, height: 200, rx: 44, fill: '#22c55e' });
  assert.throws(() => logoShapes('<svg viewBox="0 0 10 10"><circle r="3"/></svg>'), /nicht unterstütztes Element/);
});

test('GiroCode: mit Logo in der Mitte noch lesbar (Raster wie im PDF, Decoder zxing)', async () => {
  const { invoiceEpcPayload, qrMatrix } = await import('../../lib/einvoice/girocode');
  const { calculateInvoice } = await import('../../lib/einvoice/calc');
  const { KLEINUNTERNEHMER_EXEMPTION_REASON } = await import('../../lib/einvoice/model');
  const { GIRO_QR_STYLE: st } = await import('../../lib/qrStyle');
  const { logoShapes } = await import('../../lib/einvoice/brand-logo');
  const { createRequire } = await import('node:module');
  // zxing steckt im Scanner-Paket der Website (html5-qrcode), kein neues Paket
  const Z = createRequire(import.meta.url)('html5-qrcode/third_party/zxing-js.umd.js');
  const logo = logoShapes();
  const grey = (hex: string) => {
    if (hex === 'white') return 255;
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    return Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  };
  const cases = Object.entries(fixtures).map(([n, f]) => [n, f.invoice] as const);
  const long = base();
  long.payment.remittance = 'Rechnung RE-2026-0001 vom 05.12.2026, Kundennummer 4711, Projekt Relaunch Website, Leistungszeitraum November 2026 bitte angeben';
  cases.push(['langer Verwendungszweck', long]);
  for (const [name, raw] of cases) {
    const inv = normalizeInvoice(raw);
    const payload = invoiceEpcPayload(inv, calculateInvoice(inv, KLEINUNTERNEHMER_EXEMPTION_REASON));
    assert.ok(payload, name);
    const qr = qrMatrix(payload);
    assert.ok(qr, name);
    // Raster: 4 px je Modul, 1 Modul Ruhezone, Logo-Geometrie aus lib/qrStyle.ts wie in pdf.ts
    const px = 4;
    const W = (qr.size + 2 * st.margin) * px;
    const lum = new Uint8ClampedArray(W * W).fill(255);
    for (let r = 0; r < qr.size; r++)
      for (let c = 0; c < qr.size; c++)
        if (qr.dark(r, c))
          for (let y = 0; y < px; y++) lum.fill(0, ((r + st.margin) * px + y) * W + (c + st.margin) * px, ((r + st.margin) * px + y) * W + (c + st.margin + 1) * px);
    const unit = W / st.baseWidth;
    const logoSize = W * st.logoRatio;
    const lx = (W - logoSize) / 2;
    const pad = st.logoPadding * unit;
    const paint = (x: number, y: number, w: number, h: number, v: number) => {
      for (let yy = Math.floor(y); yy < Math.ceil(y + h); yy++) lum.fill(v, yy * W + Math.floor(x), yy * W + Math.ceil(x + w));
    };
    paint(lx - pad, lx - pad, logoSize + 2 * pad, logoSize + 2 * pad, 255);
    const k = logoSize / logo.viewBox;
    for (const s of logo.rects) paint(lx + s.x * k, lx + s.y * k, s.width * k, s.height * k, grey(s.fill));
    // verdeckter Anteil der Fläche bleibt weit unter der Reserve von Stufe H (ca. 30 %)
    assert.ok(((logoSize + 2 * pad) / W) ** 2 < 0.1, name);
    const source = new Z.RGBLuminanceSource(lum, W, W);
    const result = new Z.QRCodeReader().decode(new Z.BinaryBitmap(new Z.HybridBinarizer(source)));
    assert.equal(result.getText(), payload, name);
  }
});

test('GiroCode: abgelehnte Daten ergeben null statt eines Fehlers', async () => {
  const { invoiceEpcPayload } = await import('../../lib/einvoice/girocode');
  const { calculateInvoice } = await import('../../lib/einvoice/calc');
  const { KLEINUNTERNEHMER_EXEMPTION_REASON } = await import('../../lib/einvoice/model');
  const long = normalizeInvoice(base());
  long.payment.remittance = 'x'.repeat(141);
  assert.equal(invoiceEpcPayload(long, calculateInvoice(long, KLEINUNTERNEHMER_EXEMPTION_REASON)), null);
  const rf = normalizeInvoice(base());
  rf.payment.remittance = 'RF00 1234'; // sieht aus wie eine RF-Referenz, Prüfziffer falsch
  assert.equal(invoiceEpcPayload(rf, calculateInvoice(rf, KLEINUNTERNEHMER_EXEMPTION_REASON)), null);
});
