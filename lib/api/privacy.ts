/**
 * withPrivacy: Hülle um jeden API-Route-Handler.
 *  - Host-Prüfung (Hauptdomain → 404), Query-Strings → 400
 *  - fängt JEDEN Fehler ab und antwortet mit problem+json „internal“; geloggt wird nur
 *    die Fehlerklasse, nie die Meldung (JSON.parse zitiert z. B. Teile des Bodys)
 *  - eine Logzeile mit festen Feldern (lib/api/log.ts), Request-ID, Cache-Control: no-store
 */
import { apiHostAllowed, localFlag } from './config';
import { logRequest } from './log';
import { localeFrom, problem, PROBLEM_TYPE_HEADER, type Locale } from './problem';

export interface ApiContext {
  requestId: string;
  locale: Locale;
  /** wird von der Authentifizierung gesetzt (Anzeige-Präfix, kein Geheimnis) */
  keyPrefix?: string;
  /** nur CI/lokal (API_TEST_FAULTS=1): Handler wirft absichtlich einen Fehler mit Eingabedaten */
  testFault: boolean;
}

type Handler<P> = (req: Request, ctx: ApiContext, params: P) => Promise<Response>;

/** Interne Suchparameter von Next.js (dynamische Segmente) zählen nicht als Query. */
function hasUserQuery(url: URL): boolean {
  for (const key of url.searchParams.keys()) {
    if (!key.startsWith('nxtP') && !key.startsWith('nxtI')) return true;
  }
  return url.search !== '' && url.searchParams.size === 0;
}

export function withPrivacy<P = Record<string, never>>(route: string, handler: Handler<P>) {
  return async (req: Request, segment?: { params: Promise<unknown> }): Promise<Response> => {
    const started = performance.now();
    const ctx: ApiContext = {
      requestId: crypto.randomUUID(),
      locale: localeFrom(req.headers.get('accept-language')),
      testFault: localFlag('API_TEST_FAULTS') === '1' && req.headers.get('x-api-test-fault') === '1',
    };
    let res: Response;
    let error: string | undefined;
    try {
      if (!apiHostAllowed(req.headers.get('host'))) {
        res = new Response('Not Found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      } else if (hasUserQuery(new URL(req.url))) {
        res = problem('query-not-allowed', ctx.locale, ctx.requestId);
      } else {
        const params = (segment ? await segment.params : {}) as P;
        res = await handler(req, ctx, params);
      }
    } catch (e) {
      // Nur die Klasse – Meldung und Stack können Eingabedaten enthalten
      // Fehlerklasse, nie die Meldung: name setzen Bibliotheken selbst (z. B. UpstashError),
      // der Konstruktorname ist im Build oft minifiziert; nur reine Bezeichner werden übernommen
      error = e instanceof Error ? (/^[A-Za-z]{1,40}$/.test(e.name) && e.name !== 'Error' ? e.name : e.constructor.name) : typeof e;
      res = problem('internal', ctx.locale, ctx.requestId);
    }
    res.headers.set('X-Request-Id', ctx.requestId);
    res.headers.set('Cache-Control', 'no-store');
    logRequest({
      rid: ctx.requestId,
      route,
      status: res.status,
      ms: performance.now() - started,
      problem: res.headers.get(PROBLEM_TYPE_HEADER) ?? undefined,
      key: ctx.keyPrefix,
      error,
    });
    return res;
  };
}
