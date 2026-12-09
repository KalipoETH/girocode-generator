/**
 * Gestaltung des GiroCodes der Website (Längen in px bei scale = 1, Basisbreite 200 px). Einzige Quelle für
 * Vorschau, PNG-Download und Rechnungs-PDF (lib/qrRender.ts) sowie das E-Rechnungs-PDF
 * (lib/einvoice/girocode.ts). Reine Daten ohne Browser- oder Netzwerkzugriff.
 */
export const GIRO_QR_STYLE = {
  /** Breite des QR-Bilds einschließlich Ruhezone */
  baseWidth: 200,
  /** Höhe des Branding-Streifens unter dem QR */
  brandingHeight: 20,
  /** Ruhezone in Modulen */
  margin: 1,
  errorCorrectionLevel: 'H',
  dark: '#000000',
  light: '#ffffff',
  logoSrc: '/logo.svg',
  /** Kantenlänge des Logos relativ zur QR-Breite */
  logoRatio: 0.22,
  /** weiße Fläche um das Logo */
  logoPadding: 4,
  logoRadius: 8,
  brandingText: 'girocodegenerator.com',
  brandingColor: '#8b90a0',
  brandingFontSize: 11,
  /** Abstand der Schriftlinie vom unteren Rand */
  brandingBaseline: 6,
} as const;
