/**
 * Schema-Prüfung der API-Eingaben (zod) – vor validateEInvoice bzw. tryBuildEPC.
 * Geprüft werden nur Form und Datentypen; Inhalte (Datum, Dezimalzahlen, Länderkürzel,
 * Einheiten, IBAN …) prüfen weiterhin validate.ts und der EPC-Erzeuger mit ihren
 * bestehenden Codes und Geschäftsregeln. Die Muster unter `.meta()` erscheinen nur in
 * /openapi.json als Hinweis.
 *
 * Fehlermeldung eines zod-Befunds = unser Code: "required" (fehlt) oder "invalid-type".
 */
import { z } from 'zod';
import { UNIT_CODES } from '../einvoice/model';

const code = (missing = 'required', wrong = 'invalid-type') => ({
  error: (iss: { input?: unknown }) => (iss.input === undefined ? missing : wrong),
});
const str = (meta?: Record<string, unknown>) => (meta ? z.string(code()).meta(meta) : z.string(code()));
const opt = (meta?: Record<string, unknown>) => str(meta).optional();

const DECIMAL = { pattern: '^[0-9]+(\\.[0-9]{1,4})?$', examples: ['12.5'] };
const DATE = { format: 'date', examples: ['2026-12-10'] };

const PostalAddress = z
  .object(
    {
      line1: str(),
      line2: opt(),
      postcode: str(),
      city: str(),
      country: str({ pattern: '^[A-Z]{2}$', description: 'ISO 3166-1 alpha-2', examples: ['DE'] }),
    },
    code(),
  )
  .meta({ id: 'PostalAddress' });

const Contact = z.object({ name: str(), phone: str(), email: str({ format: 'email' }) }, code()).meta({ id: 'Contact' });

const Party = z
  .object(
    {
      identifier: opt({ description: 'BT-29 / BT-46' }),
      name: str(),
      address: PostalAddress,
      vatId: opt({ description: 'USt-IdNr. mit Länderkürzel', examples: ['DE123456789'] }),
      taxNumber: opt({ description: 'Steuernummer (nur Rechnungssteller)' }),
      electronicAddress: opt({ format: 'email', description: 'BT-34 / BT-49 (Pflicht bei XRechnung)' }),
      contact: Contact.optional(),
    },
    code(),
  )
  .meta({ id: 'Party' });

const InvoiceLine = z
  .object(
    {
      name: str(),
      description: opt(),
      quantity: str(DECIMAL),
      unitCode: str({ enum: [...UNIT_CODES] }),
      unitPrice: str({ ...DECIMAL, description: 'Netto-Einzelpreis' }),
      vatCategory: z.enum(['S', 'E', 'Z'], code()),
      vatRate: str({ pattern: '^[0-9]{1,2}(\\.[0-9]{1,2})?$', examples: ['19'] }),
    },
    code(),
  )
  .meta({ id: 'InvoiceLine' });

const Delivery = z
  .object(
    {
      date: opt({ ...DATE, description: 'BT-72 Liefer-/Leistungsdatum' }),
      periodStart: opt({ ...DATE, description: 'BT-73' }),
      periodEnd: opt({ ...DATE, description: 'BT-74' }),
    },
    code(),
  )
  .meta({ id: 'Delivery', description: 'Entweder date oder periodStart und periodEnd' });

export const EInvoiceSchema = z
  .object(
    {
      number: str({ description: 'BT-1 Rechnungsnummer' }),
      issueDate: str({ ...DATE, description: 'BT-2' }),
      buyerReference: opt({ description: 'BT-10 Käuferreferenz bzw. Leitweg-ID (Pflicht bei XRechnung)' }),
      seller: Party,
      buyer: Party,
      delivery: Delivery,
      dueDate: opt(DATE),
      paymentTerms: opt(),
      payment: z.object(
        {
          iban: str(),
          bic: opt(),
          accountName: opt(),
          remittance: opt({ description: 'Verwendungszweck; Standard: Rechnungsnummer' }),
        },
        code(),
      ),
      notes: z.array(str(), code()).optional(),
      lines: z.array(InvoiceLine, code()),
      vatExemptionReason: opt(),
    },
    code(),
  )
  .meta({ id: 'EInvoice' });

const Logo = z
  .object(
    {
      contentType: z.enum(['image/png', 'image/jpeg', 'image/webp'], code()).optional(),
      data: str({ contentEncoding: 'base64', description: 'Bilddatei als Base64, höchstens 1 MB' }),
    },
    code(),
  )
  .meta({ id: 'Logo' });

export const EInvoiceRequestSchema = z
  .object(
    {
      format: z.enum(['zugferd', 'xrechnung'], code()),
      kleinunternehmer: z.boolean(code()).optional(),
      logo: Logo.optional(),
      invoice: EInvoiceSchema,
    },
    code(),
  )
  .meta({ id: 'EInvoiceRequest' });

export const EInvoiceValidateRequestSchema = z
  .object(
    {
      format: z.enum(['zugferd', 'xrechnung'], code()),
      kleinunternehmer: z.boolean(code()).optional(),
      invoice: EInvoiceSchema,
    },
    code(),
  )
  .meta({ id: 'EInvoiceValidateRequest' });

export const GiroCodeRequestSchema = z
  .object(
    {
      name: str({ maxLength: 70, description: 'Empfängername' }),
      iban: str(),
      bic: opt({ description: 'Pflicht nur für IBANs außerhalb des EWR' }),
      amount: opt({ pattern: '^[0-9]+(\\.[0-9]{1,2})?$', description: 'Betrag in EUR mit Punkt', examples: ['12.34'] }),
      purpose: opt({ maxLength: 140, description: 'RF-Referenz (Zeile 10) oder Freitext (Zeile 11)' }),
      info: opt({ maxLength: 70, description: 'Hinweis an den Zahler' }),
      output: z
        .array(z.enum(['epc', 'svg', 'png'], code()), code())
        .min(1, { error: 'invalid-type' })
        .default(['epc', 'svg', 'png']),
      style: z.enum(['branded', 'plain'], code()).default('branded'),
      pngScale: z.number(code()).int({ error: 'invalid-type' }).min(1, { error: 'invalid-type' }).max(8, { error: 'invalid-type' }).default(4),
    },
    code(),
  )
  .meta({ id: 'GiroCodeRequest' });

export const SignupRequestSchema = z
  .object(
    {
      email: str({ format: 'email' }),
      company: str({ description: 'Firmenname' }),
      country: str({ pattern: '^[A-Z]{2}$', examples: ['DE'] }),
      vatId: opt(),
      b2b: z.boolean(code()).meta({ description: 'Bestätigung: Nutzung nur als Unternehmen' }),
    },
    code(),
  )
  .meta({ id: 'SignupRequest' });

// ── Antworten (für /openapi.json und den Vertragstest) ─────────────────────────

export const IssueSchema = z
  .object({
    path: z.string(),
    code: z.string(),
    rule: z.string().optional(),
    detail: z.string().optional(),
    country: z.string().optional(),
    bytes: z.number().int().optional(),
    message: z.string(),
  })
  .meta({ id: 'Issue' });

export const ProblemSchema = z
  .object({
    type: z.string(),
    title: z.string(),
    status: z.number().int(),
    detail: z.string().optional(),
    requestId: z.string(),
    issues: z.array(IssueSchema).optional(),
  })
  .meta({ id: 'Problem' });

export const GiroCodeResponseSchema = z
  .object({
    epc: z.string().optional(),
    svg: z.string().optional(),
    png: z.string().meta({ contentEncoding: 'base64' }).optional(),
    bytes: z.number().int().max(331),
    style: z.enum(['branded', 'plain']),
  })
  .meta({ id: 'GiroCodeResponse' });

export const EInvoiceJsonResponseSchema = z
  .object({
    format: z.enum(['zugferd', 'xrechnung']),
    filename: z.string(),
    pdf: z.string().meta({ contentEncoding: 'base64' }).optional(),
    xml: z.string(),
  })
  .meta({ id: 'EInvoiceJsonResponse' });

export const ValidateResponseSchema = z
  .object({ valid: z.boolean(), issues: z.array(IssueSchema) })
  .meta({ id: 'ValidateResponse' });

const Counter = z.object({ used: z.number().int(), limit: z.number().int() });

export const UsageResponseSchema = z
  .object({
    mode: z.enum(['live', 'test']),
    period: z.string().meta({ description: 'Kalendermonat (UTC), z. B. 2026-12' }),
    resetsAt: z.string().meta({ format: 'date-time' }),
    girocode: Counter,
    einvoice: Counter,
    validate: Counter,
    credits: z.number().int(),
    paid: z.boolean(),
  })
  .meta({ id: 'UsageResponse' });

export const SignupResponseSchema = z.object({ message: z.string() }).meta({ id: 'SignupResponse' });
export const RevokeResponseSchema = z.object({ revoked: z.boolean() }).meta({ id: 'RevokeResponse' });
