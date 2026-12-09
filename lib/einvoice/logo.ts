/**
 * Logo-Prüfung für PDF/A-3b. Zulässig sind PNG sowie JPEG in Grau oder RGB.
 * CMYK-JPEGs (4 Komponenten) passen nicht zum sRGB-OutputIntent und würden die
 * PDF/A-Konformität brechen. Im Browser normalisiert `normalizeLogo` (browser.ts) jede
 * Bilddatei vorab nach 8-Bit-sRGB-PNG; diese Prüfung ist die letzte Verteidigungslinie
 * und gilt auch für Node.
 */
export type LogoFormat = 'png' | 'jpeg';

export interface LogoInfo {
  format: LogoFormat;
  width: number;
  height: number;
}

export type LogoErrorCode = 'unknown-format' | 'cmyk-jpeg' | 'corrupt' | 'too-large';

export class LogoError extends Error {
  readonly code: LogoErrorCode;
  constructor(code: LogoErrorCode) {
    super(`Logo nicht verwendbar: ${code}`);
    this.code = code;
  }
}

/** Obergrenze für die eingebettete Datei; größere Logos blähen jede Rechnung auf. */
export const LOGO_MAX_BYTES = 1_000_000;

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const u16 = (b: Uint8Array, o: number) => (b[o] << 8) | b[o + 1];
const u32 = (b: Uint8Array, o: number) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;

export function inspectLogo(bytes: Uint8Array): LogoInfo {
  if (bytes.length > LOGO_MAX_BYTES) throw new LogoError('too-large');

  if (PNG_SIGNATURE.every((v, i) => bytes[i] === v)) {
    // IHDR ist immer der erste Chunk: Länge(4) "IHDR"(4) Breite(4) Höhe(4)
    if (bytes.length < 33 || String.fromCharCode(...bytes.subarray(12, 16)) !== 'IHDR') throw new LogoError('corrupt');
    const width = u32(bytes, 16);
    const height = u32(bytes, 20);
    if (!width || !height) throw new LogoError('corrupt');
    return { format: 'png', width, height };
  }

  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let o = 2;
    while (o + 9 < bytes.length) {
      if (bytes[o] !== 0xff) throw new LogoError('corrupt');
      const marker = bytes[o + 1];
      if (marker === 0xff) {
        o += 1; // Füllbyte
        continue;
      }
      // SOF0–SOF15 ohne DHT (C4), JPG (C8), DAC (CC): Bildgröße und Komponentenzahl
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        const height = u16(bytes, o + 5);
        const width = u16(bytes, o + 7);
        const components = bytes[o + 9];
        if (!width || !height) throw new LogoError('corrupt');
        if (components !== 1 && components !== 3) throw new LogoError('cmyk-jpeg');
        return { format: 'jpeg', width, height };
      }
      if (marker === 0xd9 || marker === 0xda) break; // EOI / SOS ohne SOF davor
      o += 2 + u16(bytes, o + 2);
    }
    throw new LogoError('corrupt');
  }

  throw new LogoError('unknown-format');
}
