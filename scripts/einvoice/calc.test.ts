// Aufruf: node --import ./scripts/einvoice/register.mjs --test scripts/einvoice/calc.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateInvoice, divRound, formatCents, formatRate, parseScaled } from '../../lib/einvoice/calc';
import { buildCii } from '../../lib/einvoice/cii';
import { KLEINUNTERNEHMER_EXEMPTION_REASON } from '../../lib/einvoice/model';
import { validateEInvoice } from '../../lib/einvoice/validate';
import { fixtures } from './fixtures';

test('parseScaled / divRound', () => {
  assert.equal(parseScaled('2.335', 4), BigInt(23350));
  assert.equal(parseScaled('12', 2), BigInt(1200));
  assert.throws(() => parseScaled('1.23456', 4));
  assert.throws(() => parseScaled('1,5', 2));
  assert.equal(divRound(BigInt(5), BigInt(10)), BigInt(1)); // 0,5 → 1
  assert.equal(divRound(BigInt(-5), BigInt(10)), BigInt(-1)); // -0,5 → -1
  assert.equal(divRound(BigInt(49), BigInt(100)), BigInt(0));
});

for (const [name, f] of Object.entries(fixtures)) {
  test(`Summen ${name}`, () => {
    const c = calculateInvoice(f.invoice, KLEINUNTERNEHMER_EXEMPTION_REASON);
    assert.equal(formatCents(c.totals.lineTotalCents), f.expected.net);
    assert.equal(formatCents(c.totals.taxTotalCents), f.expected.tax);
    assert.equal(formatCents(c.totals.grandTotalCents), f.expected.gross);
    assert.deepEqual(
      c.breakdown.map((b) => ({ category: b.category, rate: formatRate(b.rate), basis: formatCents(b.basisCents), tax: formatCents(b.taxCents) })),
      f.expected.breakdown,
    );
  });

  test(`Vorvalidierung ohne Befund ${name}`, () => {
    assert.deepEqual(validateEInvoice(f.invoice, 'factur-x-en16931'), []);
    assert.deepEqual(validateEInvoice(f.invoice, 'xrechnung-cii'), []);
  });
}

test('Rundung je Satz auf die Summe (BR-CO-17), nicht je Position', () => {
  const f = fixtures['02-mixed-19-7-rounding'];
  const c = calculateInvoice(f.invoice, KLEINUNTERNEHMER_EXEMPTION_REASON);
  const perLine = c.lines
    .filter((_, i) => f.invoice.lines[i].vatRate === '19')
    .reduce((s, l) => s + divRound(l.netCents * BigInt(1900), BigInt(10000)), BigInt(0));
  assert.equal(formatCents(perLine), '39.94');
  assert.equal(formatCents(c.breakdown[0].taxCents), '39.95');
  assert.equal(formatCents(c.lines[3].netCents), '7.01'); // 3 × 2,335
});

test('Kleinunternehmer: Kategorie E mit Befreiungsgrund, Steuernummer FC', () => {
  const xml = buildCii(fixtures['03-kleinunternehmer-19'].invoice, 'xrechnung-cii');
  assert.match(xml, /<ram:ExemptionReason>Umsatzsteuerbefreit nach § 19 UStG \(Kleinunternehmerregelung\)<\/ram:ExemptionReason>/);
  const seller = /<ram:SellerTradeParty>[\s\S]*<\/ram:SellerTradeParty>/.exec(xml)?.[0] ?? '';
  assert.match(seller, /<ram:ID schemeID="FC">12\/345\/67890<\/ram:ID>/);
  assert.doesNotMatch(seller, /schemeID="VA"/);
  // BR-CO-26: ohne USt-IdNr. wird die Steuernummer als Verkäuferkennung BT-29 ausgegeben
  assert.match(seller, /^<ram:SellerTradeParty><ram:ID>12\/345\/67890<\/ram:ID><ram:Name>/);
});

test('Mit USt-IdNr. keine automatische Verkäuferkennung (BT-29)', () => {
  const xml = buildCii(fixtures['01-standard-19'].invoice, 'factur-x-en16931');
  assert.match(xml, /<ram:SellerTradeParty><ram:Name>/);
});

test('XML-Escaping', () => {
  const inv = structuredClone(fixtures['01-standard-19'].invoice);
  inv.lines[0].name = 'A & B <C> "D"';
  const xml = buildCii(inv, 'factur-x-en16931');
  assert.match(xml, /A &amp; B &lt;C&gt; &quot;D&quot;/);
});

test('Validierung meldet fehlende XRechnung-Pflichtfelder', () => {
  const inv = structuredClone(fixtures['01-standard-19'].invoice);
  delete inv.buyerReference;
  delete inv.seller.contact;
  const codes = validateEInvoice(inv, 'xrechnung-cii').map((i) => i.rule);
  assert.ok(codes.includes('BR-DE-15'));
  assert.ok(codes.includes('BR-DE-5'));
  assert.deepEqual(validateEInvoice(inv, 'factur-x-en16931'), []);
});
