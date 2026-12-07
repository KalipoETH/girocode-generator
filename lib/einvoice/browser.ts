/**
 * Browser-Einstieg: lädt die Assets und erzeugt die Dateien vollständig lokal.
 * Verwendung (später in einer Client-Komponente):
 *   const { createZugferd } = await import('@/lib/einvoice/browser');
 */
import { loadEInvoiceAssets } from './assets.browser';
import type { EInvoice } from './model';
import { buildXRechnungCii, buildZugferdPdf } from './zugferd';

export interface CreateOptions {
  /** bereits normalisiertes Logo, siehe `normalizeLogo` */
  logo?: Uint8Array;
}

export async function createZugferd(invoice: EInvoice, options: CreateOptions = {}): Promise<Blob> {
  const assets = await loadEInvoiceAssets();
  const { pdf } = await buildZugferdPdf(invoice, assets, { logo: options.logo });
  return new Blob([pdf as BlobPart], { type: 'application/pdf' });
}

export function createXRechnungCii(invoice: EInvoice): Blob {
  return new Blob([buildXRechnungCii(invoice)], { type: 'application/xml' });
}

/** Längste Kante des normalisierten Logos in Pixeln (im PDF höchstens 170 × 56 pt, also > 300 dpi). */
const LOGO_MAX_EDGE = 800;

/**
 * Wandelt eine beliebige vom Browser lesbare Bilddatei (PNG, JPEG inkl. CMYK, WebP, 16 Bit …)
 * lokal in ein 8-Bit-sRGB-PNG um und verkleinert sie. So gelangt nichts ins PDF, was die
 * PDF/A-3b-Konformität brechen könnte. Die Datei verlässt den Browser nicht.
 */
export async function normalizeLogo(file: Blob): Promise<Uint8Array> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, LOGO_MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d', { colorSpace: 'srgb' });
    if (!ctx) throw new Error('Canvas nicht verfügbar');
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!png) throw new Error('Logo konnte nicht umgewandelt werden');
    return new Uint8Array(await png.arrayBuffer());
  } finally {
    bitmap.close();
  }
}
