/**
 * Website-Logo (public/logo.svg) für die Mitte des GiroCodes im E-Rechnungs-PDF.
 *
 * Der Erzeugungspfad lädt nichts nach (kein fetch, siehe eslint-guard.mjs), deshalb liegt hier
 * eine wörtliche Kopie der Datei. Der Test in scripts/einvoice/core.test.ts prüft, dass sie mit
 * public/logo.svg Zeichen für Zeichen übereinstimmt; ändert sich das Logo, schlägt er fehl.
 */
export const LOGO_SVG = `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
  <rect width="200" height="200" rx="44" fill="#22c55e"/>
  <rect x="40" y="20" width="20" height="20" rx="3" fill="white"/>
  <rect x="60" y="20" width="20" height="20" rx="3" fill="white"/>
  <rect x="80" y="20" width="20" height="20" rx="3" fill="white"/>
  <rect x="100" y="20" width="20" height="20" rx="3" fill="white"/>
  <rect x="120" y="20" width="20" height="20" rx="3" fill="white"/>
  <rect x="140" y="20" width="20" height="20" rx="3" fill="white"/>
  <rect x="20" y="40" width="20" height="20" rx="3" fill="white"/>
  <rect x="160" y="40" width="20" height="20" rx="3" fill="white"/>
  <rect x="20" y="60" width="20" height="20" rx="3" fill="white"/>
  <rect x="20" y="80" width="20" height="20" rx="3" fill="white"/>
  <rect x="20" y="100" width="20" height="20" rx="3" fill="white"/>
  <rect x="100" y="100" width="20" height="20" rx="3" fill="white"/>
  <rect x="120" y="100" width="20" height="20" rx="3" fill="white"/>
  <rect x="140" y="100" width="20" height="20" rx="3" fill="white"/>
  <rect x="160" y="100" width="20" height="20" rx="3" fill="white"/>
  <rect x="20" y="120" width="20" height="20" rx="3" fill="white"/>
  <rect x="160" y="120" width="20" height="20" rx="3" fill="white"/>
  <rect x="20" y="140" width="20" height="20" rx="3" fill="white"/>
  <rect x="160" y="140" width="20" height="20" rx="3" fill="white"/>
  <rect x="40" y="160" width="20" height="20" rx="3" fill="white"/>
  <rect x="60" y="160" width="20" height="20" rx="3" fill="white"/>
  <rect x="80" y="160" width="20" height="20" rx="3" fill="white"/>
  <rect x="100" y="160" width="20" height="20" rx="3" fill="white"/>
  <rect x="120" y="160" width="20" height="20" rx="3" fill="white"/>
  <rect x="140" y="160" width="20" height="20" rx="3" fill="white"/>
</svg>
`;

export interface LogoRect {
  x: number;
  y: number;
  width: number;
  height: number;
  rx: number;
  fill: string;
}

/** Kantenlänge der viewBox und alle Rechtecke des Logos in SVG-Koordinaten (y nach unten). */
export function logoShapes(svg: string = LOGO_SVG): { viewBox: number; rects: LogoRect[] } {
  const vb = /viewBox="0 0 (\d+(?:\.\d+)?) \1"/.exec(svg);
  if (!vb) throw new Error('logo.svg: quadratische viewBox erwartet');
  const rects: LogoRect[] = [];
  for (const m of svg.matchAll(/<rect\b([^>]*)\/>/g)) {
    const attr = (name: string, fallback?: string): string => {
      const v = new RegExp(`\\b${name}="([^"]*)"`).exec(m[1])?.[1] ?? fallback;
      if (v === undefined) throw new Error(`logo.svg: Attribut ${name} fehlt`);
      return v;
    };
    rects.push({
      x: Number(attr('x', '0')),
      y: Number(attr('y', '0')),
      width: Number(attr('width')),
      height: Number(attr('height')),
      rx: Number(attr('rx', '0')),
      fill: attr('fill'),
    });
  }
  // Nur Rechtecke werden gezeichnet; jedes andere Element wäre still verloren
  const other = svg.replace(/<\?xml[^>]*>/, '').match(/<(?!\/|rect\b|svg\b)[a-zA-Z][^>]*>/);
  if (other) throw new Error(`logo.svg: nicht unterstütztes Element ${other[0]}`);
  return { viewBox: Number(vb[1]), rects };
}
