import type { Metadata } from 'next';
import Link from 'next/link';
import { SITE_URL } from '@/lib/siteConfig';
import { EInvoiceForm } from './EInvoiceForm';
import { faq, hero, meta, PATH, related, sections, type Paragraph } from './content';

export const metadata: Metadata = {
  title: meta.title,
  description: meta.description,
  keywords: meta.keywords,
  alternates: {
    canonical: `${SITE_URL}${PATH}`,
    languages: { 'x-default': `${SITE_URL}${PATH}`, de: `${SITE_URL}${PATH}` },
  },
  openGraph: { title: meta.title, description: meta.description, url: `${SITE_URL}${PATH}`, type: 'website', locale: 'de_DE' },
};

const jsonLdFaq = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faq.items.map((f) => ({
    '@type': 'Question',
    name: f.q,
    acceptedAnswer: { '@type': 'Answer', text: f.a },
  })),
};

const linkClass = 'text-emerald-300 underline underline-offset-2 hover:text-emerald-200';

function Rich({ parts }: { parts: Paragraph }) {
  return (
    <>
      {parts.map((part, i) =>
        typeof part === 'string' ? (
          part
        ) : (
          <Link key={i} href={part.href} className={linkClass}>
            {part.text}
          </Link>
        ),
      )}
    </>
  );
}

export default function ERechnungErstellenPage() {
  return (
    <div className="min-h-screen bg-[#0b0c10] text-slate-100">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdFaq) }} />

      <header className="relative overflow-hidden px-4 pb-10 pt-10 text-center sm:pt-16">
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute left-1/2 top-1/2 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{ background: 'radial-gradient(circle, rgba(34,197,94,0.06) 0%, transparent 70%)' }}
          />
        </div>
        <div className="relative mx-auto flex max-w-3xl flex-col items-center gap-5">
          <nav className="text-xs text-slate-500" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-slate-300">
              {hero.breadcrumbHome}
            </Link>
            <span className="mx-2">/</span>
            <span className="text-slate-400">{hero.breadcrumb}</span>
          </nav>
          <p className="inline-flex w-fit items-center gap-2 rounded-full bg-emerald-500/10 px-4 py-1.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/40">
            {hero.badge}
          </p>
          <h1 className="font-bold tracking-tight text-slate-50" style={{ fontSize: 'clamp(26px, 4vw, 44px)', lineHeight: 1.12 }}>
            {hero.h1}
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-slate-400 sm:text-lg">{hero.intro}</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <a
              href="#formular"
              className="inline-flex items-center justify-center gap-2 rounded-xl px-8 py-3.5 text-sm font-bold text-slate-950 shadow-lg transition hover:-translate-y-0.5"
              style={{ background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)' }}
            >
              {hero.toForm} ↓
            </a>
            <a
              href={`#${sections[0].id}`}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 px-8 py-3.5 text-sm font-semibold text-slate-300 transition hover:border-slate-500"
            >
              {hero.toInfo}
            </a>
          </div>
        </div>
      </header>

      <div id="formular" className="mx-auto max-w-4xl scroll-mt-24 px-4 pb-16">
        <EInvoiceForm />
      </div>

      <div className="mx-auto max-w-3xl space-y-12 px-4 pb-20">
        {sections.map((s) => (
          <section key={s.id} aria-labelledby={s.id} className="scroll-mt-24">
            <h2 id={s.id} className="mb-4 text-xl font-bold text-slate-50">
              {s.heading}
            </h2>
            {s.paragraphs?.map((p, i) => (
              <p key={i} className="mb-3 leading-relaxed text-slate-400">
                <Rich parts={p} />
              </p>
            ))}
            {s.bullets && (
              <ul className="mb-3 list-disc space-y-2 pl-5 leading-relaxed text-slate-400 marker:text-emerald-500">
                {s.bullets.map((b, i) => (
                  <li key={i}>
                    <Rich parts={b} />
                  </li>
                ))}
              </ul>
            )}
            {s.after?.map((p, i) => (
              <p key={i} className="mb-3 leading-relaxed text-slate-400">
                <Rich parts={p} />
              </p>
            ))}
          </section>
        ))}

        <section aria-labelledby="faq-e-rechnung">
          <h2 id="faq-e-rechnung" className="mb-6 text-xl font-bold text-slate-50">
            {faq.heading}
          </h2>
          <dl className="space-y-3">
            {faq.items.map((f) => (
              <div key={f.q} className="rounded-2xl border-l-[3px] border-l-emerald-500/60 bg-slate-900/60 p-5">
                <dt className="font-bold text-slate-50">{f.q}</dt>
                <dd className="mt-1.5 text-sm leading-relaxed text-slate-400">{f.a}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="verwandte-seiten">
          <h2 id="verwandte-seiten" className="mb-4 text-lg font-semibold text-slate-50">
            {related.heading}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {related.links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="flex flex-col gap-1 rounded-xl border border-slate-700/60 bg-slate-900/40 p-4 transition hover:border-emerald-500/30 hover:bg-slate-900/80"
              >
                <span className="text-sm font-semibold text-emerald-300">{link.label}</span>
                <span className="text-xs text-slate-500">{link.desc}</span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
