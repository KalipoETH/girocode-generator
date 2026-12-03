import QRCode from 'qrcode';

/**
 * QR-Rendering des Generators – unverändert aus QRPreview.tsx ausgelagert, damit
 * Vorschau/PNG-Download und Rechnungs-PDF exakt dieselbe Darstellung nutzen.
 */

/** Schritt 1: QR-Code auf das Canvas zeichnen (setzt Canvas auf 200 × 200 px). */
export function drawGiroQr(canvas: HTMLCanvasElement, payload: string): Promise<void> {
  return QRCode.toCanvas(canvas, payload, {
    width: 200,
    margin: 1,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#000000',
      light: '#ffffff',
    },
  });
}

/**
 * Schritt 2: Branding-Streifen + Logo ergänzen und als PNG-Data-URL exportieren.
 * Liefert null, wenn kein 2D-Kontext verfügbar ist oder der Export fehlschlägt.
 */
export function brandGiroQr(canvas: HTMLCanvasElement): Promise<string | null> {
  return new Promise((resolve) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      resolve(null);
      return;
    }

    // QR-Inhalt sichern, Canvas um 20px für Branding-Text erweitern
    const qrWidth = canvas.width;
    const qrHeight = canvas.height;
    const brandingExtra = 20;
    const qrImageData = ctx.getImageData(0, 0, qrWidth, qrHeight);

    canvas.height = qrHeight + brandingExtra;

    // Weißer Hintergrund für gesamten Canvas (QR + Branding-Bereich)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // QR-Code zurückzeichnen
    ctx.putImageData(qrImageData, 0, 0);

    // Logo zentriert im QR-Bereich (nicht im Branding-Bereich)
    const logoSize = Math.floor(qrWidth * 0.22);
    const logoX = Math.floor((qrWidth - logoSize) / 2);
    const logoY = Math.floor((qrHeight - logoSize) / 2);

    const logoImg = new window.Image();
    logoImg.src = '/logo.svg';

    const drawBrandingAndExport = () => {
      ctx.fillStyle = '#8b90a0';
      ctx.font = '11px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('girocodegenerator.com', canvas.width / 2, canvas.height - 6);

      try {
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(null);
      }
    };

    logoImg.onload = () => {
      const padding = 4;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(
          logoX - padding,
          logoY - padding,
          logoSize + padding * 2,
          logoSize + padding * 2,
          8,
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
 * Branding-Streifen) und liefert die PNG-Data-URL – genutzt für das Rechnungs-PDF.
 */
export async function renderBrandedGiroQr(payload: string): Promise<string | null> {
  const canvas = document.createElement('canvas');
  // gleiche Ausgangsgröße wie das <canvas> in QRPreview (wird von toCanvas überschrieben)
  canvas.width = 220;
  canvas.height = 220;
  await drawGiroQr(canvas, payload);
  return brandGiroQr(canvas);
}
