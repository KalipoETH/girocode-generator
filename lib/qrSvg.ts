/**
 * Serverseitiger GiroCode-Renderer (SVG, PNG über sharp) im Design des Website-Generators.
 * Gleiche Quelle wie Vorschau, PNG-Download (lib/qrRender.ts, Canvas) und E-Rechnungs-PDF
 * (lib/einvoice/pdf.ts, Vektor): lib/qrStyle.ts – Stufe H, 1 Modul Ruhezone, Logo mittig auf
 * weißer, abgerundeter Fläche, darunter der Schriftzug.
 *
 * Der Schriftzug wird als Pfade aus Noto Sans gezeichnet (wie im PDF), damit das Ergebnis
 * nicht von installierten Schriften abhängt. Die Website zeichnet ihn im Canvas mit Arial;
 * Laufweite und Glyphen weichen daher minimal ab, Code und Logo sind deckungsgleich.
 *
 * Kein Netzwerk, kein Dateisystem: Die Schrift kommt als Bytes vom Aufrufer.
 */
import fontkit from '@cantoo/fontkit';
import { logoShapes } from './einvoice/brand-logo';
import { qrMatrix, type QrMatrix } from './einvoice/girocode';
import { GIRO_QR_STYLE } from './qrStyle';

export type GiroQrStyle = 'branded' | 'plain';

export interface GiroQrSvgOptions {
  /** branded = wie die Website (Logo + Schriftzug), plain = nur der QR-Code */
  style?: GiroQrStyle;
  /** Noto Sans Regular (TTF) für den Schriftzug; nur bei style = branded nötig */
  font?: Uint8Array;
  /** Pixel je Einheit für width/height (viewBox bleibt 200 × 220 bzw. 200 × 200) */
  pixelScale?: number;
}

const r = (n: number) => Math.round(n * 1e4) / 1e4;

/** Dunkle Module als ein Pfad: je Zeile zusammenhängende Module als ein Rechteck. */
function modulesPath(qr: QrMatrix, cell: number, offset: number): string {
  const parts: string[] = [];
  for (let row = 0; row < qr.size; row++) {
    let col = 0;
    while (col < qr.size) {
      if (!qr.dark(row, col)) {
        col++;
        continue;
      }
      let end = col;
      while (end + 1 < qr.size && qr.dark(row, end + 1)) end++;
      const x = offset + col * cell;
      const y = offset + row * cell;
      parts.push(`M${r(x)} ${r(y)}h${r((end - col + 1) * cell)}v${r(cell)}h${r(-(end - col + 1) * cell)}z`);
      col = end + 1;
    }
  }
  return parts.join('');
}

interface LayoutFont {
  unitsPerEm: number;
  layout(text: string): {
    glyphs: { path: { toSVG(): string } }[];
    positions: { xAdvance: number; xOffset: number; yOffset: number }[];
    advanceWidth: number;
  };
}
const fontCache = new WeakMap<Uint8Array, LayoutFont>();
const textCache = new WeakMap<Uint8Array, string>();

/** Schriftzug als SVG-Gruppe (Glyphen als Pfade), zentriert im Branding-Streifen. */
function brandingGroup(fontBytes: Uint8Array): string {
  const cached = textCache.get(fontBytes);
  if (cached) return cached;
  let font = fontCache.get(fontBytes);
  if (!font) {
    // fontkit liefert bei TTF-Dateien einen Einzelfont (keine Collection)
    font = fontkit.create(Buffer.from(fontBytes)) as unknown as LayoutFont;
    fontCache.set(fontBytes, font);
  }
  const st = GIRO_QR_STYLE;
  const run = font.layout(st.brandingText);
  const s = st.brandingFontSize / font.unitsPerEm;
  const x0 = (st.baseWidth - run.advanceWidth * s) / 2;
  const baseline = st.baseWidth + st.brandingHeight - st.brandingBaseline;
  let pen = 0;
  const glyphs = run.glyphs.map((g, i) => {
    const p = run.positions[i];
    const d = g.path.toSVG();
    const out = d ? `<path transform="translate(${pen + p.xOffset} ${p.yOffset})" d="${d}"/>` : '';
    pen += p.xAdvance;
    return out;
  });
  const group = `<g fill="${st.brandingColor}" transform="translate(${r(x0)} ${baseline}) scale(${s} ${-s})">${glyphs.join('')}</g>`;
  textCache.set(fontBytes, group);
  return group;
}

/**
 * GiroCode als SVG. `null`, wenn der Inhalt nicht kodierbar ist (der EPC-Erzeuger lehnt
 * solche Daten vorher ab; 331 Bytes passen immer).
 */
export function renderGiroQrSvg(payload: string, options: GiroQrSvgOptions = {}): string | null {
  const style = options.style ?? 'branded';
  const st = GIRO_QR_STYLE;
  const qr = qrMatrix(payload);
  if (!qr) return null;
  if (style === 'branded' && !options.font) throw new Error('renderGiroQrSvg: Schrift fehlt für style "branded"');

  const W = st.baseWidth;
  const H = style === 'branded' ? W + st.brandingHeight : W;
  const k = options.pixelScale ?? 1;
  const cell = W / (qr.size + 2 * st.margin);

  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${r(W * k)}" height="${r(H * k)}">`,
    `<rect width="${W}" height="${H}" fill="${st.light}"/>`,
    `<path shape-rendering="crispEdges" fill="${st.dark}" d="${modulesPath(qr, cell, st.margin * cell)}"/>`,
  ];

  if (style === 'branded') {
    // Logo mittig im QR-Bereich auf weißer, abgerundeter Fläche (wie lib/qrRender.ts)
    const logoSize = W * st.logoRatio;
    const logoXY = (W - logoSize) / 2;
    const pad = st.logoPadding;
    const logo = logoShapes();
    parts.push(
      `<rect x="${r(logoXY - pad)}" y="${r(logoXY - pad)}" width="${r(logoSize + 2 * pad)}" height="${r(logoSize + 2 * pad)}" rx="${st.logoRadius}" fill="${st.light}"/>`,
      `<g transform="translate(${r(logoXY)} ${r(logoXY)}) scale(${r(logoSize / logo.viewBox)})">`,
      ...logo.rects.map(
        (q) => `<rect x="${q.x}" y="${q.y}" width="${q.width}" height="${q.height}"${q.rx ? ` rx="${q.rx}"` : ''} fill="${q.fill}"/>`,
      ),
      '</g>',
      brandingGroup(options.font as Uint8Array),
    );
  }
  parts.push('</svg>');
  return parts.join('');
}

/**
 * GiroCode als PNG (8 Bit, RGB) über sharp. `scale` = Pixeldichte wie beim PNG-Download der
 * Website (Standard 4 → 800 × 880 px bei style branded).
 */
export async function renderGiroQrPng(payload: string, options: GiroQrSvgOptions & { scale?: number } = {}): Promise<Buffer | null> {
  const svg = renderGiroQrSvg(payload, { ...options, pixelScale: options.scale ?? 4 });
  if (!svg) return null;
  const { default: sharp } = await import('sharp');
  return sharp(Buffer.from(svg), { density: 72 }).flatten({ background: GIRO_QR_STYLE.light }).png({ compressionLevel: 9 }).toBuffer();
}
