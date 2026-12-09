/**
 * Option A: erzeugt für jede Fixture
 *   out/einvoice/a/<name>.pdf               ZUGFeRD/Factur-X EN 16931 (PDF/A-3b)
 *   out/einvoice/a/<name>.factur-x.xml      das eingebettete XML (zur Schematron/XSD-Prüfung)
 *   out/einvoice/a/<name>.xrechnung-cii.xml XRechnung 3.0 CII
 * Aufruf: node --import ./scripts/einvoice/register.mjs scripts/einvoice/generate.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildXRechnungCii, buildZugferdPdf } from '../../lib/einvoice/zugferd';
import type { EInvoiceAssets } from '../../lib/einvoice/model';
import { fixtures } from './fixtures';

const root = process.cwd();
const assetDir = join(root, 'lib/einvoice/assets');
const outDir = join(root, 'out/einvoice/a');
mkdirSync(outDir, { recursive: true });

const assets: EInvoiceAssets = {
  fontRegular: readFileSync(join(assetDir, 'NotoSans-Regular.ttf')),
  fontBold: readFileSync(join(assetDir, 'NotoSans-Bold.ttf')),
  iccProfile: readFileSync(join(assetDir, 'sRGB-v2-magic.icc')),
};

// fester Zeitstempel → reproduzierbare Metadaten
const now = new Date('2026-12-05T12:00:00Z');

for (const [name, f] of Object.entries(fixtures)) {
  const logo = f.logo ? readFileSync(join(root, 'scripts/einvoice/fixture-assets', f.logo)) : undefined;
  const { pdf, xml } = await buildZugferdPdf(f.invoice, assets, { now, logo });
  writeFileSync(join(outDir, `${name}.pdf`), pdf);
  writeFileSync(join(outDir, `${name}.factur-x.xml`), xml);
  writeFileSync(join(outDir, `${name}.xrechnung-cii.xml`), buildXRechnungCii(f.invoice));
  console.log(`A ${name}: PDF ${pdf.length} B, XML ${Buffer.byteLength(xml)} B`);
}
