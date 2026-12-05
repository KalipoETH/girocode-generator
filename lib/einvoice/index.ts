/**
 * Öffentliche API der E-Rechnungs-Erzeugung (Spike, Baustein 0).
 * Nur clientseitig per `import()` laden – nie in Server-Code oder API-Routen verwenden.
 */
export * from './model';
export { calculateInvoice, type CalculatedInvoice, type VatBreakdown, type InvoiceTotals } from './calc';
export { buildCii } from './cii';
export { validateEInvoice, EInvoiceValidationError, type EInvoiceIssue } from './validate';
export { buildZugferdPdf, buildXRechnungCii, buildVisualPdf, type BuildOptions } from './zugferd';
