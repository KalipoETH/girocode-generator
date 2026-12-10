/**
 * Befunde → API-Issues mit Meldungstext.
 *  - zod-Befunde (Form/Datentyp): Codes "required" / "invalid-type"
 *  - validate.ts (E-Rechnung): bestehende Codes und Regeln, Texte aus messages.ts
 *  - EpcError (GiroCode): bestehende Codes, Texte aus epcMessages.ts
 */
import type { z } from 'zod';
import { describeIssue, fieldLabel } from '../einvoice/messages';
import type { EInvoiceIssue } from '../einvoice/validate';
import type { EpcError } from '../girocode';
import { epcErrorText } from '../epcMessages';
import { bi, type ApiIssue, type Locale } from './problem';
import { FIELD_LABELS, ISSUE_TEXTS } from './texts';

/** ["invoice","lines",1,"quantity"] → "invoice.lines[1].quantity" */
export function joinPath(path: readonly PropertyKey[]): string {
  let out = '';
  for (const p of path) {
    if (typeof p === 'number') out += `[${p}]`;
    else out += out ? `.${String(p)}` : String(p);
  }
  return out;
}

const REQUIRED_TEXT = { de: 'Diese Angabe fehlt.', en: 'This field is required.' };

function label(path: string, locale: Locale): string {
  if (path.startsWith('invoice.')) return fieldLabel(path.slice('invoice.'.length), locale);
  const own = FIELD_LABELS[path];
  return own ? bi(own, locale) : path;
}

/** zod-Befunde → Issues. Unbekannte Meldungen werden zu "invalid-type". */
export function schemaIssues(error: z.ZodError, locale: Locale): ApiIssue[] {
  return error.issues.map((i) => {
    const path = joinPath(i.path);
    const code = i.message === 'required' ? 'required' : 'invalid-type';
    const text = code === 'required' ? bi(REQUIRED_TEXT, locale) : bi(ISSUE_TEXTS['invalid-type'], locale);
    return { path, code, message: `${label(path, locale)}: ${text}` };
  });
}

/** Befunde aus validateEInvoice; Pfade bekommen das Präfix "invoice.", wie im Request. */
export function einvoiceIssues(issues: EInvoiceIssue[], locale: Locale): ApiIssue[] {
  return issues.map((i) => ({
    path: `invoice.${i.path}`,
    code: i.code,
    ...(i.rule ? { rule: i.rule } : {}),
    ...(i.detail ? { detail: i.detail } : {}),
    message: describeIssue(i, locale),
  }));
}

/** EPC-Fehler des GiroCode-Erzeugers. */
export function epcIssue(error: EpcError, locale: Locale): ApiIssue {
  return {
    path: error.field,
    code: error.code,
    ...('country' in error && error.country ? { country: error.country } : {}),
    ...('bytes' in error ? { bytes: error.bytes } : {}),
    message: epcErrorText(error, locale),
  };
}

/** Befund mit API-eigenem Code (Logo, Anmeldung). */
export function ownIssue(path: string, code: keyof typeof ISSUE_TEXTS, locale: Locale): ApiIssue {
  return { path, code, message: `${label(path, locale)}: ${bi(ISSUE_TEXTS[code], locale)}` };
}
