/**
 * Sichtbare Rechnung (DIN A4) aus demselben Modell wie das XML – PDF-Text und
 * XML dürfen sich nicht widersprechen. Nur eingebettete Fonts (PDF/A).
 */
import { rgb, type PDFDocument, type PDFFont, type PDFImage, type PDFPage } from '@cantoo/pdf-lib';
import { formatCents, formatQuantity, formatRate, formatPrice, type CalculatedInvoice } from './calc';
import { GIRO_QR_STYLE } from '../qrStyle';
import { logoShapes } from './brand-logo';
import type { QrMatrix } from './girocode';
import type { EInvoice, Party, UnitCode } from './model';
import { groupIban } from './normalize';

const A4: [number, number] = [595.28, 841.89];
const MARGIN = 50;
const BLACK = rgb(0.1, 0.1, 0.1);
const GRAY = rgb(0.42, 0.42, 0.42);
const RULE = rgb(0.8, 0.8, 0.8);
/** Logo-Feld oben links in Punkt; das Bild wird proportional eingepasst. */
const LOGO_BOX: [number, number] = [170, 56];
/**
 * GiroCode im Design des Generators der Website (lib/qrStyle.ts): Breite des QR einschließlich
 * Ruhezone in Punkt (ca. 46 mm); darunter der Branding-Streifen, alles maßstäblich zu 200 px.
 */
const QR_WIDTH = 130;
const QR_UNIT = QR_WIDTH / GIRO_QR_STYLE.baseWidth;
const QR_HEIGHT = (GIRO_QR_STYLE.baseWidth + GIRO_QR_STYLE.brandingHeight) * QR_UNIT;
export const QR_CAPTION = 'GiroCode – mit der Banking-App scannen';

const UNIT_LABEL_DE: Record<UnitCode, string> = {
  C62: 'Stk.',
  HUR: 'Std.',
  DAY: 'Tag',
  MON: 'Monat',
  LS: 'pausch.',
  KMT: 'km',
  KGM: 'kg',
  MTR: 'm',
  MTK: 'm²',
  LTR: 'l',
};

export interface InvoiceFonts {
  regular: PDFFont;
  bold: PDFFont;
}

const deDate = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;

/** "1318.80" → "1.318,80" */
function deNumber(s: string): string {
  const [int, frac] = s.split('.');
  const neg = int.startsWith('-');
  const digits = neg ? int.slice(1) : int;
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${neg ? '-' : ''}${grouped}${frac !== undefined ? `,${frac}` : ''}`;
}
const euro = (cents: bigint) => `${deNumber(formatCents(cents))} €`;

function wrap(textValue: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const out: string[] = [];
  for (const paragraph of textValue.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth || !line) line = candidate;
      else {
        out.push(line);
        line = word;
      }
    }
    out.push(line);
  }
  return out;
}

class Cursor {
  page: PDFPage;
  y: number;
  private readonly doc: PDFDocument;
  private readonly fonts: InvoiceFonts;
  constructor(doc: PDFDocument, fonts: InvoiceFonts) {
    this.doc = doc;
    this.fonts = fonts;
    this.page = doc.addPage(A4);
    this.y = A4[1] - MARGIN;
  }
  ensure(height: number) {
    if (this.y - height < MARGIN + 40) {
      this.page = this.doc.addPage(A4);
      this.y = A4[1] - MARGIN;
    }
  }
  text(value: string, x: number, opts: { size?: number; bold?: boolean; color?: ReturnType<typeof rgb>; alignRight?: number } = {}) {
    const size = opts.size ?? 9;
    const font = opts.bold ? this.fonts.bold : this.fonts.regular;
    const drawX = opts.alignRight !== undefined ? opts.alignRight - font.widthOfTextAtSize(value, size) : x;
    this.page.drawText(value, { x: drawX, y: this.y, size, font, color: opts.color ?? BLACK });
  }
  rule(y = this.y) {
    this.page.drawLine({ start: { x: MARGIN, y }, end: { x: A4[0] - MARGIN, y }, thickness: 0.5, color: RULE });
  }
}

function addressLines(p: Party): string[] {
  return [p.name, p.address.line1, p.address.line2, `${p.address.postcode} ${p.address.city}`, p.address.country !== 'DE' ? p.address.country : undefined].filter(
    (l): l is string => !!l && l.trim() !== '',
  );
}

function hexColor(value: string) {
  if (value === 'white') return rgb(1, 1, 1);
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(value);
  if (!m) throw new Error(`Farbe nicht unterstützt: ${value}`);
  return rgb(parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255);
}

/** SVG-Pfad eines Rechtecks mit abgerundeten Ecken (Koordinaten wie SVG, y nach unten). */
function roundedRectPath(x: number, y: number, w: number, h: number, r: number): string {
  const k = Math.min(r, w / 2, h / 2);
  if (k <= 0) return `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
  return (
    `M${x + k} ${y}H${x + w - k}A${k} ${k} 0 0 1 ${x + w} ${y + k}V${y + h - k}` +
    `A${k} ${k} 0 0 1 ${x + w - k} ${y + h}H${x + k}A${k} ${k} 0 0 1 ${x} ${y + h - k}` +
    `V${y + k}A${k} ${k} 0 0 1 ${x + k} ${y}Z`
  );
}

/**
 * Zeichnet den GiroCode als Vektorgrafik wie der Generator der Website (lib/qrRender.ts):
 * schwarze Module auf Weiß mit 1 Modul Ruhezone, in der Mitte das Logo auf einer weißen,
 * abgerundeten Fläche, darunter „girocodegenerator.com“ in Grau. Werte aus lib/qrStyle.ts,
 * Logo aus public/logo.svg. Kein Bild, keine Transparenz (PDF/A-3b).
 */
function drawGiroCode(page: PDFPage, qr: QrMatrix, x: number, top: number, font: PDFFont): void {
  const st = GIRO_QR_STYLE;
  const dark = hexColor(st.dark);
  const light = hexColor(st.light);
  page.drawRectangle({ x, y: top - QR_HEIGHT, width: QR_WIDTH, height: QR_HEIGHT, color: light });

  // Module: je Zeile zusammenhängende dunkle Module als ein Rechteck
  const cell = QR_WIDTH / (qr.size + 2 * st.margin);
  const x0 = x + st.margin * cell;
  const y0 = top - st.margin * cell;
  for (let row = 0; row < qr.size; row++) {
    let col = 0;
    while (col < qr.size) {
      if (!qr.dark(row, col)) {
        col++;
        continue;
      }
      let end = col;
      while (end + 1 < qr.size && qr.dark(row, end + 1)) end++;
      page.drawRectangle({
        x: x0 + col * cell,
        y: y0 - (row + 1) * cell,
        width: (end - col + 1) * cell,
        height: cell,
        color: dark,
      });
      col = end + 1;
    }
  }

  // Logo mittig im QR-Bereich auf weißer, abgerundeter Fläche
  const logoSize = QR_WIDTH * st.logoRatio;
  const logoX = x + (QR_WIDTH - logoSize) / 2;
  const logoTop = top - (QR_WIDTH - logoSize) / 2;
  const pad = st.logoPadding * QR_UNIT;
  const side = logoSize + 2 * pad;
  page.drawSvgPath(roundedRectPath(0, 0, side, side, st.logoRadius * QR_UNIT), {
    x: logoX - pad,
    y: logoTop + pad,
    color: light,
  });
  const logo = logoShapes();
  const scale = logoSize / logo.viewBox;
  for (const r of logo.rects) {
    page.drawSvgPath(roundedRectPath(r.x, r.y, r.width, r.height, r.rx), {
      x: logoX,
      y: logoTop,
      scale,
      color: hexColor(r.fill),
    });
  }

  // Branding-Streifen
  const size = st.brandingFontSize * QR_UNIT;
  page.drawText(st.brandingText, {
    x: x + (QR_WIDTH - font.widthOfTextAtSize(st.brandingText, size)) / 2,
    y: top - QR_HEIGHT + st.brandingBaseline * QR_UNIT,
    size,
    font,
    color: hexColor(st.brandingColor),
  });
}

export function renderInvoicePage(
  doc: PDFDocument,
  inv: EInvoice,
  calc: CalculatedInvoice,
  fonts: InvoiceFonts,
  logo?: PDFImage,
  /** GiroCode unter den Zahlungsangaben; ohne Angabe entsteht die Rechnung ohne QR */
  giroCode?: QrMatrix,
): void {
  const c = new Cursor(doc, fonts);
  const right = A4[0] - MARGIN;
  const top = c.y;

  // Kopf: (Logo,) Titel links, Verkäufer rechts
  if (logo) {
    const scale = Math.min(LOGO_BOX[0] / logo.width, LOGO_BOX[1] / logo.height);
    const w = logo.width * scale;
    const h = logo.height * scale;
    c.page.drawImage(logo, { x: MARGIN, y: top + 10 - h, width: w, height: h });
    c.y = top - h - 16;
  }
  c.text('Rechnung', MARGIN, { size: 20, bold: true });
  const sellerLines = addressLines(inv.seller);
  let sy = top;
  for (const [i, l] of sellerLines.entries()) {
    c.page.drawText(l, { x: right - fonts.regular.widthOfTextAtSize(l, 8.5), y: sy, size: 8.5, font: i === 0 ? fonts.bold : fonts.regular, color: GRAY });
    sy -= 11;
  }
  c.y = Math.min(c.y - 40, sy - 10);

  // Empfänger
  for (const [i, l] of addressLines(inv.buyer).entries()) {
    c.text(l, MARGIN, { size: 10, bold: i === 0 });
    c.y -= 13;
  }
  c.y -= 12;

  // Rechnungsdaten
  const delivery = 'date' in inv.delivery ? deDate(inv.delivery.date) : `${deDate(inv.delivery.periodStart)} – ${deDate(inv.delivery.periodEnd)}`;
  const meta: [string, string | undefined][] = [
    ['Rechnungsnummer', inv.number],
    ['Rechnungsdatum', deDate(inv.issueDate)],
    ['date' in inv.delivery ? 'Leistungsdatum' : 'Leistungszeitraum', delivery],
    ['Fällig am', inv.dueDate ? deDate(inv.dueDate) : undefined],
    ['Ihre Referenz', inv.buyerReference],
  ];
  for (const [k, v] of meta) {
    if (!v) continue;
    c.text(k, MARGIN, { color: GRAY });
    c.text(v, MARGIN + 110);
    c.y -= 13;
  }
  c.y -= 14;

  // Positionen
  const col = { pos: MARGIN, name: MARGIN + 28, qty: 340, unit: 346, price: 440, vat: 470, total: right };
  const header = () => {
    c.text('Pos.', col.pos, { bold: true });
    c.text('Bezeichnung', col.name, { bold: true });
    c.text('Menge', 0, { bold: true, alignRight: col.qty });
    c.text('Einheit', col.unit, { bold: true });
    c.text('Einzelpreis', 0, { bold: true, alignRight: col.price });
    c.text('USt', 0, { bold: true, alignRight: col.vat + 14 });
    c.text('Betrag', 0, { bold: true, alignRight: col.total });
    c.y -= 6;
    c.rule();
    c.y -= 12;
  };
  header();
  inv.lines.forEach((line, i) => {
    const l = calc.lines[i];
    const nameLines = wrap(line.name, fonts.regular, 9, col.qty - col.name - 40);
    const descLines = line.description ? wrap(line.description, fonts.regular, 8, col.qty - col.name - 40) : [];
    const height = nameLines.length * 12 + descLines.length * 10 + 4;
    const before = c.page;
    c.ensure(height);
    if (c.page !== before) header();
    c.text(String(i + 1), col.pos);
    c.text(deNumber(formatQuantity(l.quantity)), 0, { alignRight: col.qty });
    c.text(UNIT_LABEL_DE[line.unitCode], col.unit);
    c.text(`${deNumber(formatPrice(l.unitPrice))} €`, 0, { alignRight: col.price });
    c.text(`${deNumber(formatRate(l.rate))} %`, 0, { alignRight: col.vat + 14 });
    c.text(euro(l.netCents), 0, { alignRight: col.total });
    for (const nl of nameLines) {
      c.text(nl, col.name);
      c.y -= 12;
    }
    for (const dl of descLines) {
      c.text(dl, col.name, { size: 8, color: GRAY });
      c.y -= 10;
    }
    c.y -= 4;
  });
  c.rule(c.y + 8);
  c.y -= 8;

  // Summen
  c.ensure(30 + calc.breakdown.length * 13);
  const labelX = 330;
  c.text('Summe netto', labelX);
  c.text(euro(calc.totals.lineTotalCents), 0, { alignRight: right });
  c.y -= 13;
  for (const b of calc.breakdown) {
    const label =
      b.category === 'E'
        ? `USt (befreit) auf ${euro(b.basisCents)}`
        : `USt ${deNumber(formatRate(b.rate))} % auf ${euro(b.basisCents)}`;
    c.text(label, labelX);
    c.text(euro(b.taxCents), 0, { alignRight: right });
    c.y -= 13;
  }
  c.y -= 2;
  c.page.drawLine({ start: { x: labelX, y: c.y + 9 }, end: { x: right, y: c.y + 9 }, thickness: 0.5, color: RULE });
  c.text('Rechnungsbetrag', labelX, { bold: true, size: 10 });
  c.text(euro(calc.totals.duePayableCents), 0, { bold: true, size: 10, alignRight: right });
  c.y -= 24;

  // Hinweise (Befreiungsgrund, Notizen, Zahlungsbedingungen)
  const notes = [
    ...calc.breakdown.filter((b) => b.exemptionReason).map((b) => b.exemptionReason as string),
    ...(inv.notes ?? []),
    inv.paymentTerms,
  ].filter((n): n is string => !!n && n.trim() !== '');
  for (const n of notes) {
    for (const l of wrap(n, fonts.regular, 9, right - MARGIN)) {
      c.ensure(12);
      c.text(l, MARGIN);
      c.y -= 12;
    }
  }
  c.y -= 8;

  // Zahlung
  const pay = inv.payment;
  const payLines: [string, string | undefined][] = [
    ['Kontoinhaber', pay.accountName],
    ['IBAN', groupIban(pay.iban)],
    ['BIC', pay.bic],
    ['Verwendungszweck', pay.remittance || inv.number],
  ];
  c.ensure(14 + payLines.length * 12);
  c.text('Bitte überweisen Sie den Rechnungsbetrag auf folgendes Konto:', MARGIN);
  c.y -= 14;
  for (const [k, v] of payLines) {
    if (!v) continue;
    c.text(k, MARGIN, { color: GRAY });
    c.text(v, MARGIN + 110);
    c.y -= 12;
  }

  // GiroCode (EPC-QR) unter den Zahlungsangaben
  if (giroCode) {
    c.ensure(QR_HEIGHT + 30);
    c.y -= 8;
    drawGiroCode(c.page, giroCode, MARGIN, c.y, fonts.regular);
    c.y -= QR_HEIGHT + 10;
    c.text(QR_CAPTION, MARGIN, { size: 8, color: GRAY });
    c.y -= 12;
  }

  // Fußzeile auf jeder Seite: Steuerangaben und Kontakt des Verkäufers
  const s = inv.seller;
  const footer = [
    s.name,
    s.vatId ? `USt-IdNr. ${s.vatId}` : undefined,
    s.taxNumber ? `Steuernummer ${s.taxNumber}` : undefined,
    s.contact?.email ?? s.electronicAddress,
    s.contact?.phone,
  ]
    .filter(Boolean)
    .join('  ·  ');
  const pages = doc.getPages();
  pages.forEach((p, i) => {
    p.drawLine({ start: { x: MARGIN, y: MARGIN + 14 }, end: { x: right, y: MARGIN + 14 }, thickness: 0.5, color: RULE });
    p.drawText(footer, { x: MARGIN, y: MARGIN, size: 7.5, font: fonts.regular, color: GRAY });
    const pn = `Seite ${i + 1} von ${pages.length}`;
    p.drawText(pn, { x: right - fonts.regular.widthOfTextAtSize(pn, 7.5), y: MARGIN, size: 7.5, font: fonts.regular, color: GRAY });
  });
}
