/**
 * Deutsche Zahleneingabe für das Formular: „450,00“, „1.234,56“, „2,5“ → Punkt-Format
 * des Modells ("450.00", "1234.56", "2.5"). Gerechnet wird hier nicht (keine Gleitkommazahlen),
 * es wird nur die Schreibweise umgestellt.
 *
 * Regeln:
 * - Komma ist das Dezimaltrennzeichen, höchstens eines.
 * - Punkte vor dem Komma sind Tausenderpunkte und müssen Dreiergruppen bilden ("1.234,56").
 * - Ohne Komma: "1.234" und "1.234.567" sind Tausenderpunkte (deutsche Lesart). Ein einzelner
 *   Punkt, der keine Dreiergruppe abtrennt ("12.5", "0.25"), kann nur ein Dezimalpunkt sein
 *   und wird so übernommen.
 * - Leerzeichen (auch geschützte) und ein angehängtes €- oder %-Zeichen werden ignoriert.
 * - Alles andere ("1,2,3", "1.2.3", "5,", "12a") ist ungültig → `null`.
 */
const GROUPED = /^\d{1,3}(\.\d{3})+$/;
const DIGITS = /^\d+$/;

export function parseGermanDecimal(input: string): string | null {
  let s = input.replace(/[\s   ]/g, '').replace(/[€%]$/, '');
  if (s === '') return null;
  let sign = '';
  if (s.startsWith('-')) {
    sign = '-';
    s = s.slice(1);
  }
  const parts = s.split(',');
  if (parts.length > 2) return null;
  const [int, frac] = parts;
  if (frac !== undefined) {
    if (!DIGITS.test(frac)) return null;
    if (DIGITS.test(int)) return `${sign}${int}.${frac}`;
    if (GROUPED.test(int)) return `${sign}${int.replace(/\./g, '')}.${frac}`;
    return null;
  }
  if (DIGITS.test(int)) return `${sign}${int}`;
  if (GROUPED.test(int)) return `${sign}${int.replace(/\./g, '')}`;
  if (/^\d+\.\d+$/.test(int)) return `${sign}${int}`;
  return null;
}

/** Punkt-Format → deutsche Anzeige mit Tausenderpunkten: "1234.5" → "1.234,5". */
export function formatGermanDecimal(value: string): string {
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(value);
  if (!m) return value;
  const grouped = m[2].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${m[1]}${grouped}${m[3] !== undefined ? `,${m[3]}` : ''}`;
}

/** Cent-Betrag → "1.234,56 €" (geschütztes Leerzeichen vor dem Eurozeichen). */
export function formatGermanEuro(cents: bigint): string {
  const neg = cents < BigInt(0);
  const digits = (neg ? -cents : cents).toString().padStart(3, '0');
  return `${neg ? '-' : ''}${formatGermanDecimal(`${digits.slice(0, -2)}.${digits.slice(-2)}`)} €`;
}
