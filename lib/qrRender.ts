import QRCode from 'qrcode';
import { GIRO_QR_STYLE } from './qrStyle';

/**
 * QR-Rendering des Generators – unverändert aus QRPreview.tsx ausgelagert, damit
 * Vorschau/PNG-Download und Rechnungs-PDF exakt dieselbe Darstellung nutzen.
 */

/** Basisbreite des QR-Bilds in px (bei scale = 1, wie Vorschau). */
export const QR_BASE_WIDTH = GIRO_QR_STYLE.baseWidth;
/** Höhe des Branding-Streifens in px (bei scale = 1). */
export const QR_BRANDING_HEIGHT = GIRO_QR_STYLE.brandingHeight;
/** Pixeldichte für PDF und PNG-Download: gleiche Darstellung, 4× schärfer. */
export const QR_HIRES_SCALE = 4;

/**
 * Schritt 1: QR-Code auf das Canvas zeichnen (setzt Canvas auf 200·scale px).
 * scale vergrößert nur die Pixeldichte – Geometrie, Rand und Fehlerkorrektur bleiben gleich.
 */
export function drawGiroQr(
  canvas: HTMLCanvasElement,
  payload: string,
  scale = 1,
): Promise<void> {
  return QRCode.toCanvas(canvas, payload, {
    width: QR_BASE_WIDTH * scale,
    margin: GIRO_QR_STYLE.margin,
    errorCorrectionLevel: GIRO_QR_STYLE.errorCorrectionLevel,
    color: {
      dark: GIRO_QR_STYLE.dark,
      light: GIRO_QR_STYLE.light,
    },
  });
}

/**
 * Schritt 2: Branding-Streifen + Logo ergänzen und als PNG-Data-URL exportieren.
 * Liefert null, wenn kein 2D-Kontext verfügbar ist oder der Export fehlschlägt.
 */
export function brandGiroQr(canvas: HTMLCanvasElement, scale = 1): Promise<string | null> {
  return new Promise((resolve) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      resolve(null);
      return;
    }

    // QR-Inhalt sichern, Canvas um 20px für Branding-Text erweitern
    const qrWidth = canvas.width;
    const qrHeight = canvas.height;
    const brandingExtra = QR_BRANDING_HEIGHT * scale;
    const qrImageData = ctx.getImageData(0, 0, qrWidth, qrHeight);

    canvas.height = qrHeight + brandingExtra;

    // Weißer Hintergrund für gesamten Canvas (QR + Branding-Bereich)
    ctx.fillStyle = GIRO_QR_STYLE.light;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // QR-Code zurückzeichnen
    ctx.putImageData(qrImageData, 0, 0);

    // Logo zentriert im QR-Bereich (nicht im Branding-Bereich)
    const logoSize = Math.floor(qrWidth * GIRO_QR_STYLE.logoRatio);
    const logoX = Math.floor((qrWidth - logoSize) / 2);
    const logoY = Math.floor((qrHeight - logoSize) / 2);

    const logoImg = new window.Image();
    logoImg.src = GIRO_QR_STYLE.logoSrc;

    const drawBrandingAndExport = () => {
      ctx.fillStyle = GIRO_QR_STYLE.brandingColor;
      ctx.font = `${GIRO_QR_STYLE.brandingFontSize * scale}px Arial`;
      ctx.textAlign = 'center';
      ctx.fillText(GIRO_QR_STYLE.brandingText, canvas.width / 2, canvas.height - GIRO_QR_STYLE.brandingBaseline * scale);

      try {
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(null);
      }
    };

    logoImg.onload = () => {
      const padding = GIRO_QR_STYLE.logoPadding * scale;
      ctx.fillStyle = GIRO_QR_STYLE.light;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(
          logoX - padding,
          logoY - padding,
          logoSize + padding * 2,
          logoSize + padding * 2,
          GIRO_QR_STYLE.logoRadius * scale,
        );
      } else {
        ctx.rect(logoX - padding, logoY - padding, logoSize + padding * 2, logoSize + padding * 2);
      }
      ctx.fill();
      ctx.drawImage(logoImg, logoX, logoY, logoSize, logoSize);
      drawBrandingAndExport();
    };

    logoImg.onerror = () => {
      drawBrandingAndExport();
    };
  });
}

/**
 * Rendert einen Payload offscreen exakt wie die Generator-Vorschau (inkl. Logo und
 * Branding-Streifen) und liefert die PNG-Data-URL – genutzt für Rechnungs-PDF und
 * PNG-Download. scale = Pixeldichte (Bild ist 200·scale × 220·scale px).
 */
export async function renderBrandedGiroQr(payload: string, scale = 1): Promise<string | null> {
  const canvas = document.createElement('canvas');
  await drawGiroQr(canvas, payload, scale);
  return brandGiroQr(canvas, scale);
}

/** Wie renderBrandedGiroQr, aber ohne Logo und Branding-Streifen (nur der QR-Code). */
export async function renderPlainGiroQr(payload: string, scale = 1): Promise<string | null> {
  const canvas = document.createElement('canvas');
  await drawGiroQr(canvas, payload, scale);
  try {
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}
