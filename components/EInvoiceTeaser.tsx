'use client';

import Link from 'next/link';
import { track } from '@vercel/analytics';

/** Hinweis auf den E-Rechnungs-Generator unter dem GiroCode-Generator der Startseite (nur DE). */
export function EInvoiceTeaser() {
  return (
    <section aria-labelledby="erechnung-teaser" className="animate-card-in" style={{ animationDelay: '0.2s' }}>
      <div
        className="flex flex-col gap-4 rounded-2xl p-6 sm:flex-row sm:items-center sm:gap-8 sm:p-8"
        style={{ background: 'linear-gradient(135deg, #0a120a 0%, #0f1318 100%)', border: '1px solid rgba(34,197,94,0.35)' }}
      >
        <div className="flex-1">
          <h2 id="erechnung-teaser" className="text-lg font-bold text-slate-50 sm:text-xl">
            Neu: E-Rechnung erstellen – mit GiroCode
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-400 sm:text-base">
            Ab 2027 (bei über 800.000 € Vorjahresumsatz) bzw. 2028 (alle) müssen Unternehmen Rechnungen an andere Unternehmen als E-Rechnung ausstellen. Kleinunternehmer sind ausgenommen. Erstelle ZUGFeRD oder XRechnung kostenlos direkt im Browser.
          </p>
        </div>
        <Link
          href="/e-rechnung-erstellen"
          onClick={() => track('erechnung_teaser_clicked', { placement: 'home' })}
          className="inline-flex w-fit flex-shrink-0 items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-slate-950"
          style={{ background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)' }}
        >
          E-Rechnung erstellen →
        </Link>
      </div>
    </section>
  );
}
