/**
 * Öffentliche API der E-Rechnungs-Erzeugung (Kern ohne UI).
 * Nur clientseitig per `import()` laden – nie in Server-Code oder API-Routen verwenden.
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
