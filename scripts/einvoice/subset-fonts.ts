/**
 * Reduziert die Noto-Sans-Originale auf den Zeichenvorrat aus lib/einvoice/charset.ts.
 * Einmaliger Wartungsschritt, NICHT Teil von Build oder CI. `subset-font` (HarfBuzz als
 * WebAssembly) ist bewusst keine Projektabhängigkeit:
 *
 *   npm i --no-save subset-font@2.10.0
 *   node --import ./scripts/einvoice/register.mjs scripts/einvoice/subset-fonts.ts <Ordner mit Originalen>
 *
 * Originale und Prüfsummen: lib/einvoice/assets/SOURCES.md
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PDF_CHARSET_RANGES } from '../../lib/einvoice/charset';

const srcDir = process.argv[2];
if (!srcDir) throw new Error('Aufruf: subset-fonts.ts <Ordner mit NotoSans-Regular.ttf und NotoSans-Bold.ttf>');
const moduleName = 'subset-font';
const subsetFont = (await import(moduleName)).default as (
  font: Buffer,
  text: string,
  options: { targetFormat: 'truetype' },
) => Promise<Buffer>;

let text = '';
for (const [a, b] of PDF_CHARSET_RANGES) for (let cp = a; cp <= b; cp++) text += String.fromCodePoint(cp);

for (const name of ['NotoSans-Regular.ttf', 'NotoSans-Bold.ttf']) {
  const out = await subsetFont(readFileSync(join(srcDir, name)), text, { targetFormat: 'truetype' });
  writeFileSync(join(process.cwd(), 'lib/einvoice/assets', name), out);
  console.log(`${name}: ${out.length} B, sha256 ${createHash('sha256').update(out).digest('hex')}`);
}
