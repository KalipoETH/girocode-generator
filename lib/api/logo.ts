/**
 * Logo serverseitig wie normalizeLogo im Browser: 8-Bit-sRGB-PNG, längste Kante höchstens
 * 800 px. Danach prüft inspectLogo (lib/einvoice/logo.ts) wie auf der Website.
 */
import { inspectLogo, LogoError, LOGO_MAX_BYTES } from '../einvoice/logo';

export type ApiLogoCode = 'unknown-format' | 'corrupt' | 'too-large';
export type LogoResult = { ok: true; png: Uint8Array } | { ok: false; code: ApiLogoCode };

const LOGO_MAX_EDGE = 800;
const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;

export async function normalizeApiLogo(base64: string): Promise<LogoResult> {
  const clean = base64.replace(/\s+/g, '');
  if (clean.length === 0 || clean.length % 4 !== 0 || !BASE64.test(clean)) return { ok: false, code: 'corrupt' };
  const input = Buffer.from(clean, 'base64');
  if (input.byteLength > LOGO_MAX_BYTES) return { ok: false, code: 'too-large' };

  const { default: sharp } = await import('sharp');
  let format: string | undefined;
  try {
    format = (await sharp(input).metadata()).format;
  } catch {
    return { ok: false, code: 'unknown-format' };
  }
  if (format !== 'png' && format !== 'jpeg' && format !== 'webp') return { ok: false, code: 'unknown-format' };

  let png: Buffer;
  try {
    png = await sharp(input, { failOn: 'error' })
      .rotate()
      .resize({ width: LOGO_MAX_EDGE, height: LOGO_MAX_EDGE, fit: 'inside', withoutEnlargement: true })
      .toColourspace('srgb')
      .png()
      .toBuffer();
  } catch {
    return { ok: false, code: 'corrupt' };
  }
  try {
    inspectLogo(new Uint8Array(png));
  } catch (e) {
    if (e instanceof LogoError) return { ok: false, code: e.code === 'too-large' ? 'too-large' : 'corrupt' };
    throw e;
  }
  return { ok: true, png: new Uint8Array(png) };
}
