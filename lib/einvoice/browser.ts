/**
 * Browser-Einstieg: lädt die Assets und erzeugt die Dateien vollständig lokal.
 * Verwendung (später in einer Client-Komponente):
 *   const { createZugferd } = await import('@/lib/einvoice/browser');
 */
import { loadEInvoiceAssets } from './assets.browser';
import type { EInvoice } from './model';
import { buildXRechnungCii, buildZugferdPdf } from './zugferd';

export async function createZugferd(invoice: EInvoice): Promise<Blob> {
  const assets = await loadEInvoiceAssets();
  const { pdf } = await buildZugferdPdf(invoice, assets);
  return new Blob([pdf as BlobPart], { type: 'application/pdf' });
}

export function createXRechnungCii(invoice: EInvoice): Blob {
  return new Blob([buildXRechnungCii(invoice)], { type: 'application/xml' });
}
