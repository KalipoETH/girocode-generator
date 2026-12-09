/**
 * Zeichenvorrat der eingebetteten PDF-Schrift (Noto Sans, vorab reduziert).
 * Einzige Quelle für (a) das Subsetting der Asset-Dateien (scripts/einvoice/subset-fonts.ts)
 * und (b) die Vorvalidierung: Zeichen außerhalb dieser Bereiche kann das sichtbare PDF
 * nicht darstellen, also würden PDF und XML auseinanderlaufen.
 * Jeder Codepunkt hier MUSS in beiden Schnitten eine Glyphe haben, sonst verweist das PDF auf
 * .notdef und ist nicht mehr PDF/A-konform (veraPDF 6.2.11.8). Pfeile und ≤/≥ fehlen in Noto Sans
 * und sind deshalb nicht enthalten; ein Test prüft die Deckung.
 */
export const PDF_CHARSET_RANGES: readonly (readonly [number, number])[] = [
  [0x0020, 0x007e], // Basic Latin
  [0x00a0, 0x024f], // Latin-1 Supplement, Latin Extended-A und -B
  [0x1e00, 0x1eff], // Latin Extended Additional (u. a. Vietnamesisch, ẞ)
  [0x2010, 0x2027], // Striche, Anführungszeichen, Aufzählungspunkt, Auslassungspunkte
  [0x2030, 0x2030], // ‰
  [0x2032, 0x2033], // ′ ″
  [0x2039, 0x203a], // ‹ ›
  [0x20ac, 0x20ac], // €
  [0x2116, 0x2116], // №
  [0x2122, 0x2122], // ™
  [0x2212, 0x2212], // Minuszeichen
];

function inCharset(cp: number): boolean {
  for (const [a, b] of PDF_CHARSET_RANGES) if (cp >= a && cp <= b) return true;
  return false;
}

/** Liefert die (eindeutigen) Zeichen, die das PDF nicht darstellen kann. Zeilenumbrüche sind erlaubt. */
export function unsupportedCharacters(value: string): string[] {
  const out = new Set<string>();
  for (const ch of value) {
    const cp = ch.codePointAt(0) as number;
    if (cp === 0x0a || cp === 0x0d || cp === 0x09) continue;
    if (!inCharset(cp)) out.add(ch);
  }
  return [...out];
}
