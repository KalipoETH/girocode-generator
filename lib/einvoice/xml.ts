/**
 * Minimaler XML-Baukasten ohne Abhängigkeiten. Elemente mit `undefined`/leerem Inhalt
 * werden weggelassen, damit optionale BTs keine leeren Tags erzeugen (leere Elemente
 * sind in EN 16931 unzulässig, Regel CII-SR / BR-...).
 */

export function escapeXml(value: string): string {
  return value
    // Steuerzeichen außer Tab/LF/CR sind in XML 1.0 unzulässig
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export type Attrs = Record<string, string | undefined>;
/** Ein Knoten ist fertig serialisiertes XML oder `null` (= weglassen). */
export type Node = string | null;

function attrs(a?: Attrs): string {
  if (!a) return '';
  return Object.entries(a)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => ` ${k}="${escapeXml(v as string)}"`)
    .join('');
}

/** Element mit Textinhalt; `undefined`/'' → null. */
export function text(name: string, value: string | undefined, a?: Attrs): Node {
  if (value === undefined || value.trim() === '') return null;
  return `<${name}${attrs(a)}>${escapeXml(value.trim())}</${name}>`;
}

/** Element mit Kindknoten; ohne nicht-leere Kinder → null. */
export function el(name: string, children: Node[], a?: Attrs): Node {
  const inner = children.filter((c): c is string => c !== null && c !== '').join('');
  if (!inner) return null;
  return `<${name}${attrs(a)}>${inner}</${name}>`;
}
