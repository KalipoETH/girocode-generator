/**
 * ENTWURF der neuen API-Dokumentation (DE). Texte: app/(de)/api-docs/content.ts.
 * Wird von app/(de)/api-docs/page.tsx nur außerhalb der Produktion gezeigt.
 */
import { PROBLEM_STATUS } from '@/lib/api/problem';
import { PROBLEM_TITLES, type ProblemType } from '@/lib/api/texts';
import {
  DOCS_ACCESS,
  DOCS_DRAFT_NOTICE,
  DOCS_ENDPOINTS,
  DOCS_ERRORS,
  DOCS_EXAMPLES,
  DOCS_INTRO,
  DOCS_PRIVACY,
  DOCS_QUOTA,
} from '@/app/(de)/api-docs/content';

const card = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' };

function Code({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto rounded-lg bg-black/40 p-4 text-xs leading-relaxed text-slate-200 ring-1 ring-white/10">
      <code>{children}</code>
    </pre>
  );
}

function H2({ id, children }: { id: string; children: string }) {
  return (
    <h2 id={id} className="mb-4 scroll-mt-24 text-xl font-bold text-slate-50 sm:text-2xl">
      {children}
    </h2>
  );
}

export default function ApiDocsDraftPage() {
  const problems = Object.keys(PROBLEM_TITLES) as ProblemType[];
  return (
    <main className="min-h-screen bg-[#0b0c10] text-slate-100">
      <div className="mx-auto max-w-4xl space-y-14 px-4 py-10 md:py-16">
        <p role="note" className="rounded-lg bg-amber-500/15 px-4 py-3 text-sm font-semibold text-amber-300 ring-1 ring-amber-500/40">
          {DOCS_DRAFT_NOTICE}
        </p>

        <header className="space-y-4">
          <h1 className="text-2xl font-bold tracking-tight text-slate-50 sm:text-3xl md:text-4xl">{DOCS_INTRO.h1}</h1>
          <p className="text-sm leading-relaxed text-slate-300 sm:text-base">{DOCS_INTRO.lead}</p>
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {DOCS_INTRO.facts.map((f) => (
              <div key={f.label} className="rounded-xl p-4" style={card}>
                <dt className="text-xs text-slate-500">{f.label}</dt>
                <dd className="mt-1 break-words text-sm text-slate-200">{f.value}</dd>
              </div>
            ))}
          </dl>
        </header>

        <section className="space-y-4">
          <H2 id="zugang">{DOCS_ACCESS.h2}</H2>
          {DOCS_ACCESS.paragraphs.map((p) => (
            <p key={p} className="text-sm leading-relaxed text-slate-300">
              {p}
            </p>
          ))}
          <h3 className="text-sm font-semibold text-slate-200">{DOCS_ACCESS.signupLabel}</h3>
          <Code>{DOCS_EXAMPLES.signup}</Code>
          <h3 className="text-sm font-semibold text-slate-200">{DOCS_ACCESS.authLabel}</h3>
          <p className="text-sm text-slate-300">{DOCS_ACCESS.authText}</p>
          <Code>{DOCS_EXAMPLES.auth}</Code>
          <p className="text-sm text-slate-300">{DOCS_ACCESS.revokeText}</p>
        </section>

        <section className="space-y-4">
          <H2 id="kontingent">{DOCS_QUOTA.h2}</H2>
          <p className="text-sm text-slate-300">{DOCS_QUOTA.intro}</p>
          <table className="w-full text-left text-sm">
            <tbody>
              {DOCS_QUOTA.rows.map((r) => (
                <tr key={r.what} className="border-b border-white/10">
                  <td className="py-2 pr-4 text-slate-300">{r.what}</td>
                  <td className="py-2 text-right font-semibold text-slate-100">{r.free}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="list-disc space-y-2 pl-5 text-sm text-slate-300">
            {DOCS_QUOTA.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </section>

        <section className="space-y-8">
          <H2 id="endpunkte">{DOCS_ENDPOINTS.h2}</H2>
          {DOCS_ENDPOINTS.items.map((e) => (
            <article key={e.id} id={e.id} className="scroll-mt-24 space-y-3 rounded-xl p-5" style={card}>
              <h3 className="font-mono text-sm text-emerald-400">
                {e.method} {e.path}
              </h3>
              <p className="text-sm font-semibold text-slate-200">{e.summary}</p>
              <p className="text-sm leading-relaxed text-slate-300">{e.text}</p>
              {e.fields.length > 0 && (
                <table className="w-full text-left text-xs">
                  <tbody>
                    {e.fields.map(([name, req, desc]) => (
                      <tr key={name} className="border-b border-white/5 align-top">
                        <td className="py-1.5 pr-3 font-mono text-slate-200">{name}</td>
                        <td className="py-1.5 pr-3 text-slate-500">{req}</td>
                        <td className="py-1.5 text-slate-300">{desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {e.id === 'girocode' && <Code>{DOCS_EXAMPLES.girocode}</Code>}
              {e.id === 'einvoice' && <Code>{DOCS_EXAMPLES.einvoice}</Code>}
            </article>
          ))}
        </section>

        <section className="space-y-4">
          <H2 id="fehler">{DOCS_ERRORS.h2}</H2>
          <p className="text-sm leading-relaxed text-slate-300">{DOCS_ERRORS.intro}</p>
          <Code>{DOCS_EXAMPLES.errorExample}</Code>
          <div className="space-y-3">
            {problems.map((p) => (
              <div key={p} id={`fehler-${p}`} className="scroll-mt-24 rounded-xl p-4" style={card}>
                <p className="font-mono text-xs text-emerald-400">
                  {p} · {DOCS_ERRORS.statusLabel} {PROBLEM_STATUS[p]}
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-200">{PROBLEM_TITLES[p].de}</p>
                <p className="mt-1 text-sm text-slate-400">{DOCS_ERRORS.explain[p]}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <H2 id="datenschutz">{DOCS_PRIVACY.h2}</H2>
          {DOCS_PRIVACY.paragraphs.map((p) => (
            <p key={p} className="text-sm leading-relaxed text-slate-300">
              {p}
            </p>
          ))}
        </section>
      </div>
    </main>
  );
}
