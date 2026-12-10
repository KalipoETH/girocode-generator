/**
 * JSON-Body lesen und prüfen – ohne je den Inhalt oder eine Parser-Meldung weiterzugeben.
 */
import type { z } from 'zod';
import { MAX_BODY_BYTES } from './config';
import { schemaIssues } from './issues';
import type { ApiContext } from './privacy';
import { problem } from './problem';

export type Parsed<T> = { ok: true; value: T; raw: string } | { ok: false; response: Response };

/** Liest den Body als JSON (415/413/400) und prüft ihn gegen das Schema (422). */
export async function readJson<S extends z.ZodType>(req: Request, ctx: ApiContext, schema: S): Promise<Parsed<z.output<S>>> {
  const type = (req.headers.get('content-type') ?? '').toLowerCase();
  if (!/^application\/(?:[a-z0-9.+-]*\+)?json\b/.test(type)) {
    return { ok: false, response: problem('unsupported-media-type', ctx.locale, ctx.requestId) };
  }
  const declared = Number(req.headers.get('content-length') ?? '0');
  if (declared > MAX_BODY_BYTES) {
    return { ok: false, response: problem('payload-too-large', ctx.locale, ctx.requestId) };
  }
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.byteLength > MAX_BODY_BYTES) {
    return { ok: false, response: problem('payload-too-large', ctx.locale, ctx.requestId) };
  }
  let raw: string;
  let data: unknown;
  try {
    raw = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    data = JSON.parse(raw);
  } catch {
    // Absichtlich ohne die Meldung: SyntaxError zitiert Teile des Bodys
    return { ok: false, response: problem('invalid-json', ctx.locale, ctx.requestId) };
  }
  const result = schema.safeParse(data);
  if (!result.success) {
    return { ok: false, response: problem('validation', ctx.locale, ctx.requestId, { issues: schemaIssues(result.error, ctx.locale) }) };
  }
  return { ok: true, value: result.data, raw };
}

/** Nur für CI-Fehlerpfad-Tests (API_TEST_FAULTS): wirft einen Fehler, dessen Meldung den Body enthält. */
export function maybeTestFault(ctx: ApiContext, raw: string): void {
  if (ctx.testFault) throw new Error(`Testfehler mit Eingabedaten: ${raw}`);
}
