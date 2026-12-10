/**
 * /openapi.json – erzeugt aus den zod-Schemas (lib/api/schemas.ts), damit Doku, Prüfung und
 * Vertragstest nicht auseinanderlaufen. OpenAPI 3.1 (JSON Schema 2020-12).
 */
import { z } from 'zod';
import { API_HOST, API_VERSION } from './config';
import {
  EInvoiceJsonResponseSchema,
  EInvoiceRequestSchema,
  EInvoiceValidateRequestSchema,
  GiroCodeRequestSchema,
  GiroCodeResponseSchema,
  ProblemSchema,
  RevokeResponseSchema,
  SignupRequestSchema,
  SignupResponseSchema,
  UsageResponseSchema,
  ValidateResponseSchema,
} from './schemas';

type Json = Record<string, unknown>;

/** Alle Schemas mit `meta({ id })` als components.schemas; Anfragen als Eingabe-, Antworten als Ausgabeform. */
function components(): Record<string, Json> {
  const requestIds = new Set(['EInvoiceRequest', 'EInvoiceValidateRequest', 'GiroCodeRequest', 'SignupRequest', 'EInvoice', 'Party', 'PostalAddress', 'Contact', 'InvoiceLine', 'Delivery', 'Logo']);
  const responseIds = new Set(['Problem', 'Issue', 'GiroCodeResponse', 'EInvoiceJsonResponse', 'ValidateResponse', 'UsageResponse', 'SignupResponse', 'RevokeResponse']);
  // Schemas referenzieren, damit sie sicher in der Registry stehen
  void [EInvoiceRequestSchema, EInvoiceValidateRequestSchema, GiroCodeRequestSchema, SignupRequestSchema];
  void [ProblemSchema, GiroCodeResponseSchema, EInvoiceJsonResponseSchema, ValidateResponseSchema, UsageResponseSchema, SignupResponseSchema, RevokeResponseSchema];
  const uri = (id: string) => `#/components/schemas/${id}`;
  const input = z.toJSONSchema(z.globalRegistry, { target: 'draft-2020-12', io: 'input', uri }).schemas as Record<string, Json>;
  const output = z.toJSONSchema(z.globalRegistry, { target: 'draft-2020-12', io: 'output', uri }).schemas as Record<string, Json>;
  const out: Record<string, Json> = {};
  for (const id of requestIds) out[id] = strip(input[id]);
  for (const id of responseIds) out[id] = strip(output[id]);
  return out;
}

/** $schema/$id/id aus Teilschemas entfernen (OpenAPI-Komponenten brauchen sie nicht). */
function strip(schema: Json | undefined): Json {
  if (!schema) throw new Error('OpenAPI: Schema fehlt in der Registry');
  const { $schema: _s, $id: _i, id: _id, ...rest } = schema;
  void [_s, _i, _id];
  return rest;
}

const ref = (id: string) => ({ $ref: `#/components/schemas/${id}` });
const problemResponse = (description: string) => ({
  description,
  content: { 'application/problem+json': { schema: ref('Problem') } },
});

const COMMON_ERRORS = {
  '400': problemResponse('Kein gültiges JSON oder Query-Parameter gesendet'),
  '401': problemResponse('API-Schlüssel fehlt oder ist ungültig'),
  '429': problemResponse('Zu viele Anfragen (Header Retry-After)'),
  '500': problemResponse('Interner Fehler (mit Request-ID)'),
};
const BODY_ERRORS = {
  '413': problemResponse('Body größer als 2 MB'),
  '415': problemResponse('Content-Type ist nicht application/json'),
  '422': problemResponse('Angaben unvollständig oder ungültig (issues mit Pfad, Code, Regel, Meldung)'),
};

let cached: Json | undefined;

export function openApiDocument(): Json {
  cached ??= {
    openapi: '3.1.0',
    jsonSchemaDialect: 'https://json-schema.org/draft/2020-12/schema',
    info: {
      title: 'GiroCode- und E-Rechnungs-API',
      version: API_VERSION,
      description:
        'GiroCodes (EPC069-12) im Design von girocodegenerator.com sowie ZUGFeRD-/Factur-X-PDF (EN 16931, PDF/A-3b) und XRechnung 3.0 (CII). Rechnungsinhalte werden weder gespeichert noch geloggt. Entwurf, noch nicht veröffentlicht.',
    },
    servers: [{ url: `https://${API_HOST}/v1` }],
    security: [{ bearerAuth: [] }],
    paths: {
      '/girocode': {
        post: {
          operationId: 'createGiroCode',
          summary: 'GiroCode erzeugen (EPC-Text, SVG, PNG)',
          requestBody: { required: true, content: { 'application/json': { schema: ref('GiroCodeRequest') } } },
          responses: {
            '200': {
              description: 'GiroCode. Mit Accept: image/png bzw. image/svg+xml direkt als Datei.',
              content: {
                'application/json': { schema: ref('GiroCodeResponse') },
                'image/png': { schema: { type: 'string', contentMediaType: 'image/png' } },
                'image/svg+xml': { schema: { type: 'string' } },
              },
            },
            ...COMMON_ERRORS,
            ...BODY_ERRORS,
            '402': problemResponse('Kontingent aufgebraucht oder style "plain" ohne gekauftes Guthaben'),
          },
        },
      },
      '/einvoice': {
        post: {
          operationId: 'createEInvoice',
          summary: 'ZUGFeRD-PDF oder XRechnung-XML erzeugen',
          requestBody: { required: true, content: { 'application/json': { schema: ref('EInvoiceRequest') } } },
          responses: {
            '200': {
              description: 'Datei (Content-Disposition: attachment). Mit Accept: application/json als JSON mit Base64-PDF und XML.',
              content: {
                'application/pdf': { schema: { type: 'string', contentMediaType: 'application/pdf' } },
                'application/xml': { schema: { type: 'string' } },
                'application/json': { schema: ref('EInvoiceJsonResponse') },
              },
            },
            ...COMMON_ERRORS,
            ...BODY_ERRORS,
            '402': problemResponse('Gratis-Kontingent aufgebraucht bzw. kein Guthaben'),
          },
        },
      },
      '/einvoice/validate': {
        post: {
          operationId: 'validateEInvoice',
          summary: 'E-Rechnung vorab prüfen (ohne Datei)',
          requestBody: { required: true, content: { 'application/json': { schema: ref('EInvoiceValidateRequest') } } },
          responses: {
            '200': { description: 'Ergebnis der Prüfung', content: { 'application/json': { schema: ref('ValidateResponse') } } },
            ...COMMON_ERRORS,
            ...BODY_ERRORS,
            '402': problemResponse('Monatliches Kontingent aufgebraucht'),
          },
        },
      },
      '/usage': {
        get: {
          operationId: 'getUsage',
          summary: 'Verbrauch, Kontingente und Guthaben',
          responses: {
            '200': { description: 'Stand im laufenden Monat', content: { 'application/json': { schema: ref('UsageResponse') } } },
            ...COMMON_ERRORS,
          },
        },
      },
      '/keys/revoke': {
        post: {
          operationId: 'revokeKey',
          summary: 'Den verwendeten Schlüssel sofort sperren',
          responses: {
            '200': { description: 'Gesperrt', content: { 'application/json': { schema: ref('RevokeResponse') } } },
            ...COMMON_ERRORS,
          },
        },
      },
      '/signup': {
        post: {
          operationId: 'signup',
          summary: 'Zugang anfordern (Bestätigungslink per E-Mail)',
          security: [],
          requestBody: { required: true, content: { 'application/json': { schema: ref('SignupRequest') } } },
          responses: {
            '202': { description: 'Immer gleiche Antwort', content: { 'application/json': { schema: ref('SignupResponse') } } },
            '400': COMMON_ERRORS['400'],
            '429': COMMON_ERRORS['429'],
            '500': COMMON_ERRORS['500'],
            ...BODY_ERRORS,
          },
        },
      },
    },
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', description: 'gcg_live_… oder gcg_test_…' },
      },
      schemas: components(),
    },
  };
  return cached;
}
