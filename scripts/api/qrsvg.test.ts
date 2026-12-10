/**
 * Serverseitiger GiroCode-Renderer (lib/qrSvg.ts):
 *  - jedes Modul außerhalb des Logo-Felds stimmt mit der QR-Matrix überein (alle Skalierungen)
 *  - dieselbe Matrix wie der Generator der Website (qrcode, Stufe H, Rand 1)
 *  - mit zxing lesbar (Decoder aus html5-qrcode, wie in scripts/einvoice/core.test.ts)
 *  - Maße und Aufbau wie der PNG-Download der Website (200 × 220 je Einheit, Logo, Schriftzug als Pfade)
 * Aufruf: node --import ./scripts/einvoice/register.mjs --test scripts/api/qrsvg.test.ts
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { test } from 'node:test';
import QRCode from 'qrcode';
import sharp from 'sharp';
import { qrMatrix } from '../../lib/einvoice/girocode';
import { tryBuildEPC, type GiroCodeParams } from '../../lib/girocode';
import { GIRO_QR_STYLE } from '../../lib/qrStyle';
import { renderGiroQrPng, renderGiroQrSvg } from '../../lib/qrSvg';

const root = process.cwd();
const font = new Uint8Array(readFileSync(join(root, 'lib/einvoice/assets/NotoSans-Regular.ttf')));
const Z = createRequire(import.meta.url)('html5-qrcode/third_party/zxing-js.umd.js');

const CASES: Record<string, GiroCodeParams> = {
  kurz: { name: 'Max Mustermann', iban: 'DE89370400440532013000', amount: '12,34', purpose: 'Rechnung 2026-001' },
  verein: { name: 'Verein fuer Uebungsleiter e. V.', iban: 'DE02120300000000202051', bic: 'BYLADEM1001', amount: '1234,56', purpose: 'Mitgliedsbeitrag 2026' },
  umlaute_rf: { name: 'Verein für Übungsleiter e. V.', iban: 'DE02120300000000202051', bic: 'BYLADEM1001', amount: '1234,56', purpose: 'RF18539007547034' },
  maximal: {
    name: 'Ä'.repeat(70),
    iban: 'DE02120300000000202051',
    bic: 'BYLADEM1001',
    amount: '999999999,99',
    purpose: 'x'.repeat(70),
  },
};

function payload(p: GiroCodeParams): string {
  const r = tryBuildEPC(p);
  assert.ok(r.ok, JSON.stringify(!r.ok && r.error));
  return r.payload;
}

async function gray(png: Buffer) {
  return sharp(png).greyscale().raw().toBuffer({ resolveWithObject: true });
}

/** Mittelpunkt jedes Moduls abtasten; das Logo-Feld (mit Rand) wird ausgelassen. */
async function sampledMismatches(png: Buffer, pl: string, pxPerUnit: number, skipLogo: boolean): Promise<number> {
  const qr = qrMatrix(pl);
  assert.ok(qr);
  const { data, info } = await gray(png);
  const st = GIRO_QR_STYLE;
  const cell = (st.baseWidth / (qr.size + 2 * st.margin)) * pxPerUnit;
  const logoSize = st.baseWidth * st.logoRatio;
  const lo = ((st.baseWidth - logoSize) / 2 - st.logoPadding) * pxPerUnit;
  const hi = ((st.baseWidth + logoSize) / 2 + st.logoPadding) * pxPerUnit;
  let bad = 0;
  for (let row = 0; row < qr.size; row++) {
    for (let col = 0; col < qr.size; col++) {
      const x = (col + st.margin + 0.5) * cell;
      const y = (row + st.margin + 0.5) * cell;
      // Module, die das Logo-Feld berühren, sind bewusst verdeckt (Fehlerkorrektur H)
      const touches = (v: number) => v + cell / 2 > lo && v - cell / 2 < hi;
      if (skipLogo && touches(x) && touches(y)) continue;
      const dark = data[Math.floor(y) * info.width + Math.floor(x)] < 128;
      if (dark !== qr.dark(row, col)) bad++;
    }
  }
  return bad;
}

function zxing(data: Buffer, width: number, height: number): string | null {
  try {
    const source = new Z.RGBLuminanceSource(new Uint8ClampedArray(data), width, height);
    return new Z.QRCodeReader().decode(new Z.BinaryBitmap(new Z.HybridBinarizer(source))).getText();
  } catch {
    return null;
  }
}

test('qrSvg: jedes Modul außerhalb des Logos entspricht der QR-Matrix (Skalierung 1, 2, 4, 8)', async () => {
  for (const [name, p] of Object.entries(CASES)) {
    const pl = payload(p);
    for (const scale of [1, 2, 4, 8]) {
      const branded = await renderGiroQrPng(pl, { font, scale });
      assert.equal(await sampledMismatches(branded as Buffer, pl, scale, true), 0, `${name} branded ×${scale}`);
      const plain = await renderGiroQrPng(pl, { style: 'plain', scale });
      assert.equal(await sampledMismatches(plain as Buffer, pl, scale, false), 0, `${name} plain ×${scale}`);
    }
  }
});

test('qrSvg: gleiche Matrix wie der Generator der Website (qrcode, Stufe H, Rand 1)', async () => {
  for (const [name, p] of Object.entries(CASES)) {
    const pl = payload(p);
    // Website: QRCode.toCanvas(width 200·scale, margin 1, Stufe H) – hier dieselbe Bibliothek als PNG
    const site = await QRCode.toBuffer(pl, { width: 800, margin: GIRO_QR_STYLE.margin, errorCorrectionLevel: GIRO_QR_STYLE.errorCorrectionLevel });
    assert.equal(await sampledMismatches(site, pl, 4, false), 0, name);
  }
});

test('qrSvg: mit zxing lesbar (mit Logo)', async () => {
  for (const name of ['kurz', 'verein']) {
    const pl = payload(CASES[name]);
    for (const scale of [2, 4]) {
      const png = await renderGiroQrPng(pl, { font, scale });
      const { data, info } = await gray(png as Buffer);
      assert.equal(zxing(data, info.width, info.height), pl, `${name} ×${scale}`);
    }
  }
});

test('qrSvg: Aufbau wie der PNG-Download der Website', async () => {
  const pl = payload(CASES.kurz);
  const svg = renderGiroQrSvg(pl, { font }) as string;
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 200 220" width="200" height="220">/);
  assert.doesNotMatch(svg, /<text\b/, 'Schriftzug als Pfade, kein <text>');
  assert.equal((svg.match(/<rect /g) ?? []).length, 1 + 1 + 26, 'Hintergrund, Logo-Feld, 26 Logo-Rechtecke');
  assert.match(svg, /fill="#8b90a0"/, 'Schriftzug in der Farbe der Website');
  const png = await renderGiroQrPng(pl, { font });
  const meta = await sharp(png as Buffer).metadata();
  assert.deepEqual([meta.width, meta.height], [800, 880], 'Standard wie Download: 4-fach, 800 × 880 px');
  const plainSvg = renderGiroQrSvg(pl, { style: 'plain' }) as string;
  assert.match(plainSvg, /viewBox="0 0 200 200"/);
  assert.doesNotMatch(plainSvg, /#22c55e/, 'plain ohne Logo');
  assert.throws(() => renderGiroQrSvg(pl, { style: 'branded' }), /Schrift fehlt/);
});
