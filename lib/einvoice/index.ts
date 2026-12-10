/**
 * Öffentliche API der E-Rechnungs-Erzeugung (Kern ohne UI).
 * Website: nur clientseitig per `import()` laden – die Formularseite /e-rechnung-erstellen
 * erzeugt alles im Browser und sendet keine Rechnungsdaten an einen Server (Playwright-
 * Datenschutztest e2e/einvoice-privacy.spec.ts).
 * Einzige Ausnahme: die Entwickler-API (lib/api, app/api/v1). Sie importiert die Module direkt
 * (nicht über diese Datei), verarbeitet Eingaben nur im Arbeitsspeicher und speichert oder loggt
 * keine Rechnungsinhalte (lib/api/privacy.ts, Kanarien-Test in der CI). Sonst keine Server-Nutzung.
 */
export * from './model';
export { calculateInvoice, type CalculatedInvoice, type VatBreakdown, type InvoiceTotals } from './calc';
export { buildCii } from './cii';
export { validateEInvoice, EInvoiceValidationError, type EInvoiceIssue } from './validate';
export { buildZugferdPdf, buildXRechnungCii, buildVisualPdf, type BuildOptions } from './zugferd';
export { invoiceEpcPayload } from './girocode';
export { inspectLogo, LogoError, LOGO_MAX_BYTES, type LogoInfo, type LogoErrorCode } from './logo';
export { normalizeInvoice } from './normalize';
export { unsupportedCharacters } from './charset';
export { describeIssue, fieldLabel, EINVOICE_LOCALES, type EInvoiceLocale } from './messages';
