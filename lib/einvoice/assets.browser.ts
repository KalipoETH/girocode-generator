/**
 * Lädt Fonts und ICC-Profil im Browser als statische Assets der eigenen Domain.
 * Die Requests sind reine GETs ohne Rechnungsdaten; der Bundler (webpack/Turbopack)
 * erkennt `new URL(..., import.meta.url)` und liefert die Dateien mit Hash aus.
 */
import type { EInvoiceAssets } from './model';

async function bytes(url: URL): Promise<Uint8Array> {
  const res = await fetch(url, { credentials: 'omit' });
  if (!res.ok) throw new Error(`Asset konnte nicht geladen werden (${res.status})`);
  return new Uint8Array(await res.arrayBuffer());
}

let cached: Promise<EInvoiceAssets> | undefined;

export function loadEInvoiceAssets(): Promise<EInvoiceAssets> {
  cached ??= Promise.all([
    bytes(new URL('./assets/NotoSans-Regular.ttf', import.meta.url)),
    bytes(new URL('./assets/NotoSans-Bold.ttf', import.meta.url)),
    bytes(new URL('./assets/sRGB-v2-magic.icc', import.meta.url)),
  ]).then(([fontRegular, fontBold, iccProfile]) => ({ fontRegular, fontBold, iccProfile }));
  return cached;
}
