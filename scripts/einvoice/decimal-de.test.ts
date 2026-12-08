// Aufruf: node --import ./scripts/einvoice/register.mjs --test scripts/einvoice/decimal-de.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateInvoice, formatCents, parseScaled } from '../../lib/einvoice/calc';
import { formatGermanDecimal, formatGermanEuro, parseGermanDecimal } from '../../lib/einvoice/decimal-de';
import { KLEINUNTERNEHMER_EXEMPTION_REASON } from '../../lib/einvoice/model';
import { fixtures } from './fixtures';

test('deutsche Eingabe → Punkt-Format', () => {
  const cases: [string, string][] = [
    ['450,00', '450.00'],
    ['1.234,56', '1234.56'],
    ['2,5', '2.5'],
    ['12', '12'],
    ['0,5', '0.5'],
    ['1.234', '1234'],
    ['1.234.567', '1234567'],
    ['1.234.567,89', '1234567.89'],
    ['1234,5678', '1234.5678'],
    ['007,10', '007.10'],
    [' 450,00 ', '450.00'],
    ['1 234,56', '1234.56'],
    ['1 234,56', '1234.56'],
    ['450,00 €', '450.00'],
    ['19 %', '19'],
    ['-5,5', '-5.5'],
    // einzelner Punkt ohne Dreiergruppe: nur als Dezimalpunkt lesbar
    ['12.5', '12.5'],
    ['0.25', '0.25'],
    ['1234.56', '1234.56'],
  ];
  for (const [input, expected] of cases) assert.equal(parseGermanDecimal(input), expected, JSON.stringify(input));
});

test('eindeutig ungültige Eingaben → null', () => {
  for (const input of ['1,2,3', '1.2.3', '5,', ',5', '1.23,45', '12.34.567', '1..234', '1.234.56', '1,234.56', '12a', 'abc', '', '   ', '-', '1e3', '+5', '1,2.3', '€', '1.2345.678'])
    assert.equal(parseGermanDecimal(input), null, JSON.stringify(input));
});

test('jedes Ergebnis ist für das Modell lesbar (parseScaled wirft nicht)', () => {
  for (const input of ['450,00', '1.234,56', '2,5', '1.234', '12.5', '0,0001'])
    assert.doesNotThrow(() => parseScaled(parseGermanDecimal(input) as string, 4), input);
});

test('deutsche Eingaben ergeben dieselben Summen wie das Punkt-Format', () => {
  const inv = structuredClone(fixtures['02-mixed-19-7-rounding'].invoice);
  const german = ['2,5', '1', '1', '3', '1'];
  const prices = ['84,00', '0,13', '0,13', '2,335', '0,49'];
  inv.lines.forEach((l, i) => {
    l.quantity = parseGermanDecimal(german[i]) as string;
    l.unitPrice = parseGermanDecimal(prices[i]) as string;
  });
  const c = calculateInvoice(inv, KLEINUNTERNEHMER_EXEMPTION_REASON);
  assert.equal(formatCents(c.totals.grandTotalCents), fixtures['02-mixed-19-7-rounding'].expected.gross);
});

test('Anzeige deutsch', () => {
  assert.equal(formatGermanDecimal('1234.5'), '1.234,5');
  assert.equal(formatGermanDecimal('450.00'), '450,00');
  assert.equal(formatGermanDecimal('1234567'), '1.234.567');
  assert.equal(formatGermanDecimal('-0.5'), '-0,5');
  assert.equal(formatGermanEuro(BigInt(123456)), '1.234,56 €');
  assert.equal(formatGermanEuro(BigInt(5)), '0,05 €');
  assert.equal(formatGermanEuro(BigInt(0)), '0,00 €');
  assert.equal(formatGermanEuro(BigInt(-150)), '-1,50 €');
  assert.equal(formatGermanEuro(BigInt(100000000)), '1.000.000,00 €');
});

test('Hin- und Rückweg: Anzeige lässt sich wieder einlesen', () => {
  for (const v of ['1234.56', '0.5', '1000000', '12.3456']) assert.equal(parseGermanDecimal(formatGermanDecimal(v)), v);
});
