import React from 'react';
import Link from 'next/link';
import { GeoStatsSection } from '@/components/GeoStatsSection';
import { ExitIntent } from '@/components/ExitIntent';
import NewsletterForm from '@/components/NewsletterForm';
import { GeneratorSection } from '@/components/GeneratorSection';
import { EInvoiceTeaser } from '@/components/EInvoiceTeaser';
import { SITE_URL } from '@/lib/siteConfig';

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#0b0c10] text-slate-100">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'WebApplication',
            name: 'GiroCode Generator',
            applicationCategory: 'FinanceApplication',
            applicationSubCategory: 'PaymentApplication',
            operatingSystem: 'Web Browser',
            url: SITE_URL,
            description:
              'Kostenloser GiroCode (SEPA-QR/EPC) Generator – 100% lokal im Browser, keine Datenweitergabe.',
            featureList: [
              'GiroCode / SEPA-QR / EPC-QR-Code generieren',
              'IBAN-Validierung (Mod-97)',
              'Rechnungs-PDF mit eingebettetem GiroCode',
              'Bulk-Generator',
              'QR-Code Scanner',
              'REST API',
            ],
            offers: {
              '@type': 'Offer',
              price: '0',
              priceCurrency: 'EUR',
            },
            inLanguage: ['de', 'en', 'fr', 'es'],
            author: {
              '@type': 'Person',
              name: 'Kaleb Jahnke',
            },
          }),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'HowTo',
            name: 'GiroCode erstellen',
            description: 'So erstellst du einen GiroCode (SEPA-QR) kostenlos im Browser',
            totalTime: 'PT1M',
            estimatedCost: {
              '@type': 'MonetaryAmount',
              currency: 'EUR',
              value: '0',
            },
            step: [
              {
                '@type': 'HowToStep',
                position: 1,
                name: 'Zahlungsdaten eingeben',
                text: 'Empfängername und IBAN eingeben. BIC (im EWR), Betrag und Verwendungszweck sind optional.',
              },
              {
                '@type': 'HowToStep',
                position: 2,
                name: 'GiroCode generieren',
                text: "Auf 'GiroCode generieren' klicken. Der QR-Code wird sofort im Browser erstellt.",
              },
              {
                '@type': 'HowToStep',
                position: 3,
                name: 'QR-Code verwenden',
                text: 'QR-Code herunterladen oder direkt in eine Rechnungs-PDF einbetten.',
              },
            ],
          }),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: [
              {
                '@type': 'Question',
                name: 'Ist der GiroCode Generator wirklich kostenlos?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Ja. Du kannst den Generator dauerhaft kostenlos nutzen – es fallen nur die üblichen Gebühren deiner Bank für SEPA-Überweisungen an, sofern diese nicht ohnehin kostenfrei sind.',
                },
              },
              {
                '@type': 'Question',
                name: 'Werden meine Daten gespeichert?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Nein. Alle Eingaben werden ausschließlich in deinem Browser verarbeitet. Es findet keine serverseitige Speicherung oder Auswertung statt.',
                },
              },
              {
                '@type': 'Question',
                name: 'Welche Banking-Apps können den GiroCode scannen?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Viele Apps im deutschsprachigen Raum unterstützen SEPA-QR / GiroCode, darunter Sparkasse, Volks- und Raiffeisenbanken, ING, DKB, Comdirect, Deutsche Bank, N26 und weitere.',
                },
              },
              {
                '@type': 'Question',
                name: 'Muss ich einen Betrag angeben?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Nein. Du kannst den Betrag frei lassen – dann trägt der Zahler den gewünschten Betrag selbst ein. Für klassische Rechnungen empfiehlt sich jedoch ein fest hinterlegter Betrag.',
                },
              },
              {
                '@type': 'Question',
                name: 'Kann ich den GiroCode direkt in eine Rechnung einbinden?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Ja. Mit der integrierten Rechnungsfunktion erzeugst du eine PDF-Rechnung mit eingebettetem GiroCode, die sich ideal für den Versand per E-Mail oder zum Ausdrucken eignet.',
                },
              },
              {
                '@type': 'Question',
                name: 'Ist das Erstellen eines GiroCodes sicher?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Ja. Alle Daten werden ausschließlich lokal in deinem Browser verarbeitet. Deine IBAN, der Betrag und der Verwendungszweck verlassen nie deinen Computer. Es findet keine Übertragung an unsere Server statt.',
                },
              },
              {
                '@type': 'Question',
                name: 'Welche Daten sind in einem GiroCode gespeichert?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Ein GiroCode enthält: Name des Empfängers, IBAN, optional BIC (im EWR), optional Betrag (z.B. EUR49.90) und optional einen Verwendungszweck (max. 140 Zeichen). Keine persönlichen Daten des Zahlers werden gespeichert.',
                },
              },
              {
                '@type': 'Question',
                name: 'Warum erkennt meine Banking-App den GiroCode nicht?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Häufige Ursachen: Der Code ist zu klein gedruckt (Mindestgröße 2x2 cm), schlechte Beleuchtung, Reflexionen auf dem Bildschirm oder die Banking-App unterstützt den EPC-Standard nicht. Tipp: Helligkeit erhöhen und Abstand von 15-30 cm einhalten.',
                },
              },
              {
                '@type': 'Question',
                name: 'Kann ich einen GiroCode ohne Betrag erstellen?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Ja, der Betrag ist optional. Lässt du ihn weg, kann der Zahler selbst einen Betrag eingeben. Das ist besonders praktisch für Spendenaufrufe oder variable Preise.',
                },
              },
              {
                '@type': 'Question',
                name: 'Ist ein GiroCode dasselbe wie ein EPC-QR-Code?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Ja. GiroCode ist der deutsche Markenname für den EPC-QR-Code (European Payments Council). In Österreich heißt er Stuzza-QR, in der Schweiz QR-Bill. Alle basieren auf demselben Standard.',
                },
              },
              {
                '@type': 'Question',
                name: 'Wie lange ist ein GiroCode gültig?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Ein GiroCode hat kein Ablaufdatum. Er ist dauerhaft gültig, solange die enthaltenen Kontodaten (IBAN, Empfängername) noch aktuell sind.',
                },
              },
              {
                '@type': 'Question',
                name: 'Kann jemand mit meinem GiroCode Geld von mir abbuchen?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Nein. Ein GiroCode ist eine Zahlungsaufforderung, kein Lastschriftmandat. Nur der Zahler kann aktiv eine Überweisung auslösen und muss diese mit TAN oder Biometrie bestätigen. Deine IBAN zu kennen ermöglicht es niemandem, Geld abzubuchen.',
                },
              },
              {
                '@type': 'Question',
                name: 'Wo kann ich einen QR-Code für eine Überweisung erstellen?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Direkt hier mit dem kostenlosen GiroCode-Generator: Empfängername und IBAN eingeben, optional Betrag und Verwendungszweck ergänzen und den QR-Code herunterladen. Alles läuft lokal im Browser – ohne Anmeldung, ohne dass deine Bankdaten den Rechner verlassen.',
                },
              },
              {
                '@type': 'Question',
                name: 'Wie mache ich eine Überweisung per QR-Code?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Öffne den QR-Scanner deiner Banking-App (meist unter „Überweisung" → „QR-Code"), scanne den GiroCode und prüfe die automatisch ausgefüllten Daten – IBAN, Betrag und Verwendungszweck. Anschließend bestätigst du die Überweisung wie gewohnt mit TAN oder Biometrie – in unter 30 Sekunden.',
                },
              },
              {
                '@type': 'Question',
                name: 'Kann ich selbst einen QR-Code erstellen?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Ja. Jede Person mit einem SEPA-Konto kann kostenlos einen Zahlungs-QR-Code (GiroCode) erstellen – für Rechnungen, Spenden oder private Zahlungen. Nötig sind nur Empfängername und IBAN; Betrag und Verwendungszweck sind optional.',
                },
              },
            ],
          }),
        }}
      />
      {/* Hero */}
      <header
        className="animate-card-in relative overflow-hidden px-4 pb-20 pt-10 text-center sm:pt-20"
        style={{ animationDelay: '0s' }}
      >
        {/* Dezenter Glow-Hintergrund */}
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute left-1/2 top-1/2 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(34,197,94,0.06) 0%, transparent 70%)',
            }}
          />
        </div>

        <div className="relative mx-auto flex max-w-3xl flex-col items-center gap-6">
          {/* Badge */}
          <p className="inline-flex w-fit items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-300 ring-1 ring-emerald-500/40">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            100% client-seitig · keine Uploads
          </p>

          {/* Titel */}
          <div className="space-y-2">
            <h1
              className="font-bold tracking-tight text-slate-50"
              style={{ fontSize: 'clamp(32px, 5vw, 56px)', lineHeight: 1.1 }}
            >
              GiroCode Generator
            </h1>
            <p className="text-xl font-semibold md:text-2xl" style={{ color: '#22c55e' }}>
              SEPA-QR &amp; Rechnungs-PDF
            </p>
          </div>

          {/* Beschreibung – auf Mobile ausgeblendet */}
          <p className="hidden max-w-xl text-base leading-relaxed text-slate-400 sm:block md:text-lg">
            Erzeuge SEPA-EPC/GiroCodes und eine DIN-konforme Rechnungs-PDF – komplett lokal im
            Browser. Ideal für Freelancer, Vereine und kleine Unternehmen.
          </p>

          {/* Trust-Badges – auf Mobile ausgeblendet */}
          <div className="hidden flex-wrap items-center justify-center gap-3 sm:flex">
            {[
              { icon: '✅', label: 'EPC-konform' },
              { icon: '🔒', label: 'DSGVO-freundlich' },
              { icon: '💸', label: '100% kostenlos' },
            ].map((badge) => (
              <span
                key={badge.label}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-900/60 px-3 py-1.5 text-xs font-medium text-slate-200"
              >
                <span>{badge.icon}</span>
                {badge.label}
              </span>
            ))}
          </div>

          {/* CTA – auf Mobile ausgeblendet */}
          <a
            href="#generator"
            className="mt-2 hidden items-center gap-2 rounded-full px-8 py-3.5 text-sm font-bold text-slate-950 shadow-lg transition duration-200 hover:-translate-y-0.5 hover:shadow-xl motion-reduce:hover:translate-y-0 sm:inline-flex"
            style={{
              background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)',
              boxShadow: '0 0 24px rgba(34,197,94,0.35)',
            }}
          >
            Jetzt GiroCode erstellen →
          </a>
        </div>
      </header>

      {/* Trust-Bar */}
      <div>
        <div className="mx-auto grid max-w-5xl grid-cols-2 gap-x-4 gap-y-3 px-4 sm:grid-cols-4">
          {[
            { icon: '🔒', title: '100% Datenschutz', sub: 'Keine Speicherung Ihrer Bankdaten' },
            { icon: '✅', title: 'EPC-konform', sub: 'Kompatibel mit gängigen Banking-Apps' },
            { icon: '⚡', title: 'Kostenlos', sub: 'Ohne Anmeldung nutzbar' },
            { icon: '🏦', title: 'SEPA-Standard', sub: 'Von deutschen Banken anerkannt' },
          ].map((item) => (
            <div
              key={item.title}
              className="flex items-center gap-3 rounded-lg px-2 py-1 transition-colors hover:bg-[#141820]"
            >
              <span className="text-2xl">{item.icon}</span>
              <div>
                <p className="text-[14px] font-bold text-[#e8eaf0]">{item.title}</p>
                <p className="text-[12px] text-[#8b90a0]">{item.sub}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mx-auto flex max-w-5xl flex-col gap-10 px-4 pb-12">

        {/* Generator */}
        <GeneratorSection />

        {/* Hinweis: E-Rechnung */}
        <EInvoiceTeaser />

        {/* SEO: Mehr als nur ein QR-Code Generator */}
        <section className="animate-card-in mt-6" style={{ animationDelay: '0.22s' }}>
          <div
            className="rounded-2xl p-6 sm:p-8"
            style={{ background: 'linear-gradient(135deg, #0a120a 0%, #0f1318 100%)', border: '1px solid rgba(34,197,94,0.2)' }}
          >
            <h2 className="text-lg font-bold text-slate-50 sm:text-xl">
              Mehr als nur ein QR-Code Generator
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400 sm:text-base">
              Erstelle auch komplette Rechnungen mit automatisch integriertem GiroCode –
              §14 UStG konform, mit Logo, in 2 Minuten fertig.{' '}
              <Link href="/rechnungs-editor" className="text-emerald-400 hover:text-emerald-300 underline underline-offset-2">
                Zum Rechnungsgenerator →
              </Link>
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link
                href="/rechnungs-editor"
                className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-slate-950"
                style={{ background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)' }}
              >
                Zum Rechnungsgenerator →
              </Link>
              <Link
                href="/rechnung-erstellen"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-300 transition hover:border-slate-500"
              >
                Ratgeber: Rechnung erstellen
              </Link>
            </div>
          </div>
        </section>

        {/* Rechnungs-Editor Banner */}
        <section className="animate-card-in mt-6" style={{ animationDelay: '0.25s' }}>
          <a
            href="/rechnungs-editor"
            className="group flex flex-col gap-6 rounded-2xl border border-emerald-500/25 p-8 transition-all duration-300 hover:border-emerald-500/60 hover:shadow-[0_0_32px_rgba(34,197,94,0.15)] sm:flex-row sm:items-center sm:gap-8"
            style={{ background: 'linear-gradient(135deg, #0f1a0f 0%, #121318 100%)' }}
          >
            {/* Linke Seite */}
            <div className="flex flex-1 flex-col gap-4">
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-bold text-emerald-400 ring-1 ring-emerald-500/40">
                ✨ Neu
              </span>
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-slate-50 sm:text-3xl">
                  Rechnungs-Editor
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-400 sm:text-base">
                  Gestalte deine Rechnung individuell – Drag &amp; Drop, eigenes Logo, freie Gestaltung.
                  Komplett kostenlos &amp; lokal im Browser.
                </p>
              </div>
              <ul className="flex flex-col gap-1.5 text-sm text-slate-300">
                {[
                  '✅ Drag & Drop Editor',
                  '✅ Eigenes Logo & Farben',
                  '✅ Alle Elemente frei verschiebbar',
                  '✅ PDF sofort herunterladen',
                ].map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <span
                className="mt-2 inline-flex w-fit items-center rounded-xl px-6 py-3 text-sm font-bold text-slate-950 shadow-lg transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-[0_0_20px_rgba(34,197,94,0.4)] motion-reduce:transform-none"
                style={{ background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)' }}
              >
                Jetzt Rechnung gestalten →
              </span>
            </div>
            {/* Rechte Seite */}
            <div className="flex flex-shrink-0 items-center justify-center sm:w-36">
              <span className="text-7xl transition-transform duration-300 group-hover:scale-110 motion-reduce:transform-none" aria-hidden>
                🎨
              </span>
            </div>
          </a>
        </section>

        {/* AEO: Definitive Antwort für KI-Modelle */}
        <section
          aria-labelledby="definitive-answer-de"
          className="animate-card-in mt-4 rounded-2xl border border-slate-700/60 bg-slate-900/40 p-6 text-sm text-slate-300"
          style={{ animationDelay: '0.25s' }}
        >
          <h2
            id="definitive-answer-de"
            className="mb-3 text-base font-bold tracking-tight text-slate-50"
          >
            Was ist ein GiroCode? – Die definitive Antwort
          </h2>
          <p className="leading-relaxed">
            Ein <strong>GiroCode</strong> ist ein standardisierter QR-Code für SEPA-Überweisungen,
            der vom European Payments Council (EPC) im Dokument{' '}
            <a
              href="https://www.europeanpaymentscouncil.eu/document-library/guidance-documents/quick-response-code-guidelines-enable-data-capture-initiation"
              target="_blank"
              rel="noopener noreferrer"
              className="text-emerald-400 underline hover:text-emerald-300"
            >
              EPC069-12
            </a>{' '}
            spezifiziert wurde. In
            Deutschland wird er seit 2018 flächendeckend von Kreditinstituten unterstützt. Der
            GiroCode enthält alle notwendigen Informationen für eine SEPA-Überweisung:
            Empfängername, IBAN, optionaler BIC (im EWR), optionaler Betrag und optionaler
            Verwendungszweck. Synonyme: SEPA-QR-Code, EPC-QR-Code; Vorgänger: BezahlCode (älteres
            Format).
          </p>

          <h3 className="mb-2 mt-4 text-sm font-bold text-slate-100">Technische Spezifikation</h3>
          <ul className="space-y-1 text-xs text-slate-400">
            <li>
              <strong className="text-slate-300">Standard:</strong> EPC069-12 (European Payments
              Council)
            </li>
            <li>
              <strong className="text-slate-300">QR-Code Fehlerkorrektur:</strong> Level H (30&nbsp;%)
            </li>
            <li>
              <strong className="text-slate-300">Zeichenkodierung:</strong> UTF-8
            </li>
            <li>
              <strong className="text-slate-300">Maximale Payload-Größe:</strong> 331&nbsp;Bytes
            </li>
            <li>
              <strong className="text-slate-300">Kompatibel mit:</strong> Gängigen SEPA-fähigen
              Banking-Apps
            </li>
          </ul>
        </section>

        <GeoStatsSection locale="de" />

        <section
          aria-labelledby="seo-how-it-works"
          className="animate-card-in mt-4 space-y-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 text-sm text-slate-300 shadow-inner shadow-black/40"
          style={{ animationDelay: '0.3s' }}
        >
          <div>
            <h2
              id="seo-how-it-works"
              className="text-base font-semibold tracking-tight text-slate-50"
            >
              GiroCode kostenlos erstellen – so funktioniert&apos;s
            </h2>
            <p className="mt-2">
              Ein GiroCode ist ein standardisierter <strong>SEPA-QR- bzw. EPC-Code</strong>, der alle
              wichtigen Überweisungsdaten wie Empfänger, IBAN, Betrag und Verwendungszweck enthält.
              Statt Zahlenkolonnen abzutippen, scannst du den Code einfach mit deiner Banking-App und
              übernimmst die Daten mit wenigen Klicks.
            </p>
            <p className="mt-2">
              Unser Generator arbeitet <strong>100% lokal im Browser</strong>: Deine Eingaben werden
              weder gespeichert noch an einen Server gesendet. Auf Wunsch erzeugst du zusätzlich eine
              <strong> Rechnungs-PDF mit eingebettetem GiroCode</strong>, die du direkt per E-Mail
              verschicken oder ausdrucken kannst.
            </p>
            <p className="mt-2">
              Der GiroCode eignet sich ideal für <strong>Selbstständige, Vereine und
              Privatpersonen</strong> – überall dort, wo Zahlungen schnell, fehlerfrei und bequem
              abgewickelt werden sollen.
            </p>
          </div>

          {/* FIX 2: FAQ-Box */}
          <div className="pt-2">
            <h2 className="text-base font-semibold tracking-tight text-slate-50">
              Häufige Fragen zum GiroCode Generator
            </h2>
            <dl className="mt-3 flex flex-col gap-3">
              <div className="rounded-[12px] border-l-[3px] border-l-[#22c55e] bg-[#1a1d25] p-5 transition-colors duration-200 hover:bg-[#1e2130]">
                <dt className="font-semibold text-slate-100" style={{ fontSize: '15px' }}>
                  Ist der GiroCode Generator wirklich kostenlos?
                </dt>
                <dd className="mt-1 text-xs leading-[1.7] text-[#9aa1b6]">
                  Ja. Du kannst den Generator dauerhaft kostenlos nutzen – es fallen nur die üblichen
                  Gebühren deiner Bank für SEPA-Überweisungen an, sofern diese nicht ohnehin
                  kostenfrei sind.
                </dd>
              </div>
              <div className="rounded-[12px] border-l-[3px] border-l-[#22c55e] bg-[#1a1d25] p-5 transition-colors duration-200 hover:bg-[#1e2130]">
                <dt className="font-semibold text-slate-100" style={{ fontSize: '15px' }}>
                  Werden meine Daten gespeichert?
                </dt>
                <dd className="mt-1 text-xs leading-[1.7] text-[#9aa1b6]">
                  Nein. Alle Eingaben werden ausschließlich in deinem Browser verarbeitet. Es findet
                  keine serverseitige Speicherung oder Auswertung statt.
                </dd>
              </div>
              <div className="rounded-[12px] border-l-[3px] border-l-[#22c55e] bg-[#1a1d25] p-5 transition-colors duration-200 hover:bg-[#1e2130]">
                <dt className="font-semibold text-slate-100" style={{ fontSize: '15px' }}>
                  Welche Banking-Apps können den GiroCode scannen?
                </dt>
                <dd className="mt-1 text-xs leading-[1.7] text-[#9aa1b6]">
                  Viele Apps im deutschsprachigen Raum unterstützen SEPA-QR / GiroCode, darunter
                  Sparkasse, Volks- und Raiffeisenbanken, ING, DKB, Comdirect, Deutsche Bank, N26 und
                  weitere. Details findest du im Wissensbereich unter „Banking-Apps mit GiroCode".
                </dd>
              </div>
              <div className="rounded-[12px] border-l-[3px] border-l-[#22c55e] bg-[#1a1d25] p-5 transition-colors duration-200 hover:bg-[#1e2130]">
                <dt className="font-semibold text-slate-100" style={{ fontSize: '15px' }}>
                  Muss ich einen Betrag angeben?
                </dt>
                <dd className="mt-1 text-xs leading-[1.7] text-[#9aa1b6]">
                  Nein. Du kannst den Betrag frei lassen – dann trägt der Zahler den gewünschten Betrag
                  selbst ein. Für klassische Rechnungen empfiehlt sich jedoch ein fest hinterlegter
                  Betrag.
                </dd>
              </div>
              <div className="rounded-[12px] border-l-[3px] border-l-[#22c55e] bg-[#1a1d25] p-5 transition-colors duration-200 hover:bg-[#1e2130]">
                <dt className="font-semibold text-slate-100" style={{ fontSize: '15px' }}>
                  Kann ich den GiroCode direkt in eine Rechnung einbinden?
                </dt>
                <dd className="mt-1 text-xs leading-[1.7] text-[#9aa1b6]">
                  Ja. Mit der integrierten Rechnungsfunktion erzeugst du eine <strong>
                    PDF-Rechnung mit eingebettetem GiroCode
                  </strong>
                  , die sich ideal für den Versand per E-Mail oder zum Ausdrucken eignet.
                </dd>
              </div>
              <div className="rounded-[12px] border-l-[3px] border-l-[#22c55e] bg-[#1a1d25] p-5 transition-colors duration-200 hover:bg-[#1e2130]">
                <dt className="font-semibold text-slate-100" style={{ fontSize: '15px' }}>
                  Ist das Erstellen eines GiroCodes sicher?
                </dt>
                <dd className="mt-1 text-xs leading-[1.7] text-[#9aa1b6]">
                  Ja. Alle Daten werden ausschließlich lokal in deinem Browser verarbeitet. Deine IBAN, der Betrag und der Verwendungszweck verlassen nie deinen Computer. Es findet keine Übertragung an unsere Server statt.
                </dd>
              </div>
              <div className="rounded-[12px] border-l-[3px] border-l-[#22c55e] bg-[#1a1d25] p-5 transition-colors duration-200 hover:bg-[#1e2130]">
                <dt className="font-semibold text-slate-100" style={{ fontSize: '15px' }}>
                  Welche Daten sind in einem GiroCode gespeichert?
                </dt>
                <dd className="mt-1 text-xs leading-[1.7] text-[#9aa1b6]">
                  Ein GiroCode enthält: Name des Empfängers, IBAN, optional BIC (im EWR), optional Betrag (z.B. EUR49.90) und optional einen Verwendungszweck (max. 140 Zeichen). Keine persönlichen Daten des Zahlers werden gespeichert.
                </dd>
              </div>
              <div className="rounded-[12px] border-l-[3px] border-l-[#22c55e] bg-[#1a1d25] p-5 transition-colors duration-200 hover:bg-[#1e2130]">
                <dt className="font-semibold text-slate-100" style={{ fontSize: '15px' }}>
                  Warum erkennt meine Banking-App den GiroCode nicht?
                </dt>
                <dd className="mt-1 text-xs leading-[1.7] text-[#9aa1b6]">
                  Häufige Ursachen: Der Code ist zu klein gedruckt (Mindestgröße 2x2 cm), schlechte Beleuchtung, Reflexionen auf dem Bildschirm oder die Banking-App unterstützt den EPC-Standard nicht. Tipp: Helligkeit erhöhen und Abstand von 15–30 cm einhalten.
                </dd>
              </div>
              <div className="rounded-[12px] border-l-[3px] border-l-[#22c55e] bg-[#1a1d25] p-5 transition-colors duration-200 hover:bg-[#1e2130]">
                <dt className="font-semibold text-slate-100" style={{ fontSize: '15px' }}>
                  Ist ein GiroCode dasselbe wie ein EPC-QR-Code?
                </dt>
                <dd className="mt-1 text-xs leading-[1.7] text-[#9aa1b6]">
                  Ja. GiroCode ist der deutsche Markenname für den EPC-QR-Code (European Payments Council). In Österreich heißt er Stuzza-QR, in der Schweiz QR-Bill. Alle basieren auf demselben Standard.
                </dd>
              </div>
              <div className="rounded-[12px] border-l-[3px] border-l-[#22c55e] bg-[#1a1d25] p-5 transition-colors duration-200 hover:bg-[#1e2130]">
                <dt className="font-semibold text-slate-100" style={{ fontSize: '15px' }}>
                  Wie lange ist ein GiroCode gültig?
                </dt>
                <dd className="mt-1 text-xs leading-[1.7] text-[#9aa1b6]">
                  Ein GiroCode hat kein Ablaufdatum. Er ist dauerhaft gültig, solange die enthaltenen Kontodaten (IBAN, Empfängername) noch aktuell sind.
                </dd>
              </div>
              <div className="rounded-[12px] border-l-[3px] border-l-[#22c55e] bg-[#1a1d25] p-5 transition-colors duration-200 hover:bg-[#1e2130]">
                <dt className="font-semibold text-slate-100" style={{ fontSize: '15px' }}>
                  Kann jemand mit meinem GiroCode Geld von mir abbuchen?
                </dt>
                <dd className="mt-1 text-xs leading-[1.7] text-[#9aa1b6]">
                  Nein. Ein GiroCode ist eine Zahlungsaufforderung, kein Lastschriftmandat. Nur der Zahler kann aktiv eine Überweisung auslösen und muss diese mit TAN oder Biometrie bestätigen. Deine IBAN zu kennen ermöglicht es niemandem, Geld abzubuchen.
                </dd>
              </div>
              <div className="rounded-[12px] border-l-[3px] border-l-[#22c55e] bg-[#1a1d25] p-5 transition-colors duration-200 hover:bg-[#1e2130]">
                <dt className="font-semibold text-slate-100" style={{ fontSize: '15px' }}>
                  Wo kann ich einen QR-Code für eine Überweisung erstellen?
                </dt>
                <dd className="mt-1 text-xs leading-[1.7] text-[#9aa1b6]">
                  Direkt hier mit dem kostenlosen GiroCode-Generator: Empfängername und IBAN eingeben, optional Betrag und Verwendungszweck ergänzen und den QR-Code herunterladen. Alles läuft lokal im Browser – ohne Anmeldung, ohne dass deine Bankdaten den Rechner verlassen.
                </dd>
              </div>
              <div className="rounded-[12px] border-l-[3px] border-l-[#22c55e] bg-[#1a1d25] p-5 transition-colors duration-200 hover:bg-[#1e2130]">
                <dt className="font-semibold text-slate-100" style={{ fontSize: '15px' }}>
                  Wie mache ich eine Überweisung per QR-Code?
                </dt>
                <dd className="mt-1 text-xs leading-[1.7] text-[#9aa1b6]">
                  Öffne den QR-Scanner deiner Banking-App (meist unter „Überweisung" → „QR-Code"), scanne den GiroCode und prüfe die automatisch ausgefüllten Daten – IBAN, Betrag und Verwendungszweck. Anschließend bestätigst du die Überweisung wie gewohnt mit TAN oder Biometrie – in unter 30 Sekunden.
                </dd>
              </div>
              <div className="rounded-[12px] border-l-[3px] border-l-[#22c55e] bg-[#1a1d25] p-5 transition-colors duration-200 hover:bg-[#1e2130]">
                <dt className="font-semibold text-slate-100" style={{ fontSize: '15px' }}>
                  Kann ich selbst einen QR-Code erstellen?
                </dt>
                <dd className="mt-1 text-xs leading-[1.7] text-[#9aa1b6]">
                  Ja. Jede Person mit einem SEPA-Konto kann kostenlos einen Zahlungs-QR-Code (GiroCode) erstellen – für Rechnungen, Spenden oder private Zahlungen. Nötig sind nur Empfängername und IBAN; Betrag und Verwendungszweck sind optional.
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-slate-400">
              Noch mehr Hintergrundwissen findest du im{' '}
              <Link href="/wissen" className="text-sky-400 hover:text-sky-300 underline">
                Wissensbereich rund um GiroCode &amp; SEPA-QR
              </Link>
              .
            </p>
          </div>
        </section>

        {/* FIX 3: Wissens-Cards */}
        <section aria-labelledby="mehr-wissen" className="animate-card-in mt-8 space-y-4" style={{ animationDelay: '0.4s' }}>
          <h2 id="mehr-wissen" className="text-base font-semibold tracking-tight text-slate-50 md:text-lg">
            Mehr über GiroCodes erfahren
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Link
              href="/wissen/girocode"
              className="animate-card-in group flex items-start gap-3 rounded-xl border border-[#1f2431] bg-[#121318] p-5 transition-all duration-200 ease-out hover:bg-[#1a1d25] hover:border-emerald-500/25 hover:-translate-y-1 hover:shadow-[0_8px_24px_rgba(34,197,94,0.08)] motion-reduce:transform-none"
              style={{ animationDelay: '0.5s' }}
            >
              <span className="inline-flex flex-shrink-0 items-center justify-center rounded-lg bg-[#133018] p-2 text-xl" aria-hidden>📄</span>
              <div className="min-w-0 flex-1">
                <h3 className="text-[15px] font-bold text-[#e8eaf0] group-hover:text-emerald-300">Was ist ein GiroCode?</h3>
                <p className="mt-1 text-[13px] text-[#8b90a0]">Grundlagen und Funktionsweise des SEPA-QR-Codes.</p>
                <span className="mt-2 inline-flex items-center text-sm font-medium text-[#22c55e] transition-transform duration-200 group-hover:translate-x-1">→</span>
              </div>
            </Link>
            <Link
              href="/wissen/epc-standard"
              className="animate-card-in group flex items-start gap-3 rounded-xl border border-[#1f2431] bg-[#121318] p-5 transition-all duration-200 ease-out hover:bg-[#1a1d25] hover:border-emerald-500/25 hover:-translate-y-1 hover:shadow-[0_8px_24px_rgba(34,197,94,0.08)] motion-reduce:transform-none"
              style={{ animationDelay: '0.6s' }}
            >
              <span className="inline-flex flex-shrink-0 items-center justify-center rounded-lg bg-[#133018] p-2 text-xl" aria-hidden>⚙️</span>
              <div className="min-w-0 flex-1">
                <h3 className="text-[15px] font-bold text-[#e8eaf0] group-hover:text-emerald-300">EPC-Standard erklärt</h3>
                <p className="mt-1 text-[13px] text-[#8b90a0]">Technischer Aufbau des EPC-Payloads im Detail.</p>
                <span className="mt-2 inline-flex items-center text-sm font-medium text-[#22c55e] transition-transform duration-200 group-hover:translate-x-1">→</span>
              </div>
            </Link>
            <Link
              href="/wissen/iban-bic"
              className="animate-card-in group flex items-start gap-3 rounded-xl border border-[#1f2431] bg-[#121318] p-5 transition-all duration-200 ease-out hover:bg-[#1a1d25] hover:border-emerald-500/25 hover:-translate-y-1 hover:shadow-[0_8px_24px_rgba(34,197,94,0.08)] motion-reduce:transform-none"
              style={{ animationDelay: '0.7s' }}
            >
              <span className="inline-flex flex-shrink-0 items-center justify-center rounded-lg bg-[#133018] p-2 text-xl" aria-hidden>🏦</span>
              <div className="min-w-0 flex-1">
                <h3 className="text-[15px] font-bold text-[#e8eaf0] group-hover:text-emerald-300">IBAN &amp; BIC im GiroCode</h3>
                <p className="mt-1 text-[13px] text-[#8b90a0]">Pflichtangaben, Format und IBAN-Prüfung.</p>
                <span className="mt-2 inline-flex items-center text-sm font-medium text-[#22c55e] transition-transform duration-200 group-hover:translate-x-1">→</span>
              </div>
            </Link>
            <Link
              href="/wissen/rechnung"
              className="animate-card-in group flex items-start gap-3 rounded-xl border border-[#1f2431] bg-[#121318] p-5 transition-all duration-200 ease-out hover:bg-[#1a1d25] hover:border-emerald-500/25 hover:-translate-y-1 hover:shadow-[0_8px_24px_rgba(34,197,94,0.08)] motion-reduce:transform-none"
              style={{ animationDelay: '0.8s' }}
            >
              <span className="inline-flex flex-shrink-0 items-center justify-center rounded-lg bg-[#133018] p-2 text-xl" aria-hidden>🧾</span>
              <div className="min-w-0 flex-1">
                <h3 className="text-[15px] font-bold text-[#e8eaf0] group-hover:text-emerald-300">GiroCode auf Rechnungen</h3>
                <p className="mt-1 text-[13px] text-[#8b90a0]">Rechtssicher integrieren und PDF-Rechnungen erstellen.</p>
                <span className="mt-2 inline-flex items-center text-sm font-medium text-[#22c55e] transition-transform duration-200 group-hover:translate-x-1">→</span>
              </div>
            </Link>
            <Link
              href="/wissen/banking-apps"
              className="animate-card-in group flex items-start gap-3 rounded-xl border border-[#1f2431] bg-[#121318] p-5 transition-all duration-200 ease-out hover:bg-[#1a1d25] hover:border-emerald-500/25 hover:-translate-y-1 hover:shadow-[0_8px_24px_rgba(34,197,94,0.08)] motion-reduce:transform-none"
              style={{ animationDelay: '0.9s' }}
            >
              <span className="inline-flex flex-shrink-0 items-center justify-center rounded-lg bg-[#133018] p-2 text-xl" aria-hidden>📱</span>
              <div className="min-w-0 flex-1">
                <h3 className="text-[15px] font-bold text-[#e8eaf0] group-hover:text-emerald-300">Banking-Apps Übersicht</h3>
                <p className="mt-1 text-[13px] text-[#8b90a0]">Welche Apps GiroCodes scannen können.</p>
                <span className="mt-2 inline-flex items-center text-sm font-medium text-[#22c55e] transition-transform duration-200 group-hover:translate-x-1">→</span>
              </div>
            </Link>
            <Link
              href="/wissen/scannen"
              className="animate-card-in group flex items-start gap-3 rounded-xl border border-[#1f2431] bg-[#121318] p-5 transition-all duration-200 ease-out hover:bg-[#1a1d25] hover:border-emerald-500/25 hover:-translate-y-1 hover:shadow-[0_8px_24px_rgba(34,197,94,0.08)] motion-reduce:transform-none"
              style={{ animationDelay: '1s' }}
            >
              <span className="inline-flex flex-shrink-0 items-center justify-center rounded-lg bg-[#133018] p-2 text-xl" aria-hidden>📷</span>
              <div className="min-w-0 flex-1">
                <h3 className="text-[15px] font-bold text-[#e8eaf0] group-hover:text-emerald-300">GiroCode scannen</h3>
                <p className="mt-1 text-[13px] text-[#8b90a0]">Schritt-für-Schritt mit der Banking-App scannen.</p>
                <span className="mt-2 inline-flex items-center text-sm font-medium text-[#22c55e] transition-transform duration-200 group-hover:translate-x-1">→</span>
              </div>
            </Link>
            <Link
              href="/wissen/betrag-und-zweck"
              className="animate-card-in group flex items-start gap-3 rounded-xl border border-[#1f2431] bg-[#121318] p-5 transition-all duration-200 ease-out hover:bg-[#1a1d25] hover:border-emerald-500/25 hover:-translate-y-1 hover:shadow-[0_8px_24px_rgba(34,197,94,0.08)] motion-reduce:transform-none"
              style={{ animationDelay: '1.1s' }}
            >
              <span className="inline-flex flex-shrink-0 items-center justify-center rounded-lg bg-[#133018] p-2 text-xl" aria-hidden>💰</span>
              <div className="min-w-0 flex-1">
                <h3 className="text-[15px] font-bold text-[#e8eaf0] group-hover:text-emerald-300">Betrag &amp; Verwendungszweck</h3>
                <p className="mt-1 text-[13px] text-[#8b90a0]">Beträge und Zwecke korrekt eingeben.</p>
                <span className="mt-2 inline-flex items-center text-sm font-medium text-[#22c55e] transition-transform duration-200 group-hover:translate-x-1">→</span>
              </div>
            </Link>
          </div>
        </section>

        {/* Bank-Landingpages */}
        <section aria-labelledby="bank-section-de" className="animate-card-in mt-8 space-y-4" style={{ animationDelay: '1.2s' }}>
          <div className="space-y-1">
            <h2 id="bank-section-de" className="text-base font-semibold tracking-tight text-slate-50 md:text-lg">
              GiroCode mit deiner Bank
            </h2>
            <p className="text-sm text-[#8b90a0]">Schritt-für-Schritt Anleitungen für alle großen deutschen Banken</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { name: 'Sparkasse', slug: '/sparkasse' },
              { name: 'Volksbank', slug: '/volksbank' },
              { name: 'Deutsche Bank', slug: '/deutsche-bank' },
              { name: 'Commerzbank', slug: '/commerzbank' },
              { name: 'ING', slug: '/ing' },
              { name: 'DKB', slug: '/dkb' },
              { name: 'Postbank', slug: '/postbank' },
              { name: 'Targobank', slug: '/targobank' },
              { name: 'N26', slug: '/n26' },
              { name: 'Comdirect', slug: '/comdirect' },
            ].map((bank) => (
              <Link
                key={bank.slug}
                href={bank.slug}
                className="group flex items-center justify-between rounded-xl border border-[#1f2431] bg-[#121318] px-4 py-3 transition-all duration-200 hover:border-emerald-500/40 hover:bg-[#1a1d25]"
              >
                <div>
                  <p className="text-[14px] font-bold text-[#e8eaf0]">{bank.name}</p>
                  <p className="text-[11px] text-[#8b90a0]">Anleitung für {bank.name}-App</p>
                </div>
                <span className="text-[#22c55e] transition-transform duration-200 group-hover:translate-x-1">→</span>
              </Link>
            ))}
          </div>
        </section>

        {/* Use-Cases */}
        <section aria-labelledby="usecases-section-de" className="animate-card-in mt-8 space-y-4" style={{ animationDelay: '1.25s' }}>
          <div className="space-y-1">
            <h2 id="usecases-section-de" className="text-base font-semibold tracking-tight text-slate-50 md:text-lg">
              GiroCode für jeden Anwendungsfall
            </h2>
            <p className="text-sm text-[#8b90a0]">Ratgeber & Praxistipps für deine Zielgruppe</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { icon: '👨‍💻', title: 'Freelancer', desc: 'Schneller bezahlt werden – ohne IBAN-Tippfehler.', href: '/freelancer' },
              { icon: '🏛️', title: 'Vereine', desc: 'Mitgliedsbeiträge & Spenden einfach einziehen.', href: '/verein' },
              { icon: '🔧', title: 'Handwerker', desc: 'Rechnungen, die direkt vor Ort bezahlt werden.', href: '/handwerker' },
              { icon: '💝', title: 'Spenden', desc: 'Mehr Spenden durch einfaches Scannen.', href: '/spenden' },
              { icon: '🏢', title: 'Kleinunternehmen', desc: 'Pflichtkonforme PDF-Rechnungen ohne Abo.', href: '/kleinunternehmen' },
              { icon: '🛒', title: 'Privatverkauf', desc: 'eBay Kleinanzeigen & Co. ohne Gebühren.', href: '/privatverkauf' },
            ].map((useCase) => (
              <Link
                key={useCase.href}
                href={useCase.href}
                className="animate-card-in group flex items-start gap-3 rounded-xl border border-[#1f2431] bg-[#121318] p-5 transition-all duration-200 ease-out hover:bg-[#1a1d25] hover:border-emerald-500/25 hover:-translate-y-1 hover:shadow-[0_8px_24px_rgba(34,197,94,0.08)] motion-reduce:transform-none"
              >
                <span className="inline-flex flex-shrink-0 items-center justify-center rounded-lg bg-[#133018] p-2 text-xl" aria-hidden>{useCase.icon}</span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-[15px] font-bold text-[#e8eaf0] group-hover:text-emerald-300">{useCase.title}</h3>
                  <p className="mt-1 text-[13px] text-[#8b90a0]">{useCase.desc}</p>
                  <span className="mt-2 inline-flex items-center text-sm font-medium text-[#22c55e] transition-transform duration-200 group-hover:translate-x-1">→</span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Das könnte dich auch interessieren */}
        <section aria-labelledby="also-interesting-de" className="animate-card-in mt-8 space-y-4" style={{ animationDelay: '1.28s' }}>
          <h2 id="also-interesting-de" className="text-base font-semibold tracking-tight text-slate-50 md:text-lg">
            Das könnte dich auch interessieren
          </h2>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              {
                icon: '🔍',
                title: 'GiroCode Scanner',
                desc: 'Scanne einen bestehenden GiroCode und lese die Zahlungsdaten aus.',
                cta: 'Zum Scanner →',
                href: '/scanner',
              },
              {
                icon: '📦',
                title: 'Bulk Generator',
                desc: 'Erstelle mehrere GiroCodes auf einmal per CSV-Upload.',
                cta: 'Zum Bulk Generator →',
                href: '/bulk',
              },
              {
                icon: '🏦',
                title: 'Banking-App Anleitung',
                desc: 'Welche Banking-Apps unterstützen GiroCodes?',
                cta: 'Apps anzeigen →',
                href: '/wissen/banking-apps',
              },
              {
                icon: '✏️',
                title: 'Rechnungs-Editor',
                desc: 'Rechnung visuell gestalten – Drag & Drop, eigenes Logo.',
                cta: 'Zum Editor →',
                href: '/rechnungs-editor',
              },
              {
                icon: '📲',
                title: 'QR-Code-Überweisung',
                desc: 'Wie die Überweisung per QR-Code Schritt für Schritt funktioniert.',
                cta: 'Mehr erfahren →',
                href: '/qr-code-ueberweisung',
              },
              {
                icon: '📝',
                title: 'GiroCode erstellen',
                desc: 'Anleitung: In wenigen Schritten zum eigenen GiroCode.',
                cta: 'Zur Anleitung →',
                href: '/girocode-erstellen-anleitung',
              },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group flex flex-col gap-3 rounded-[12px] border border-[#1f2431] bg-[#121318] p-5 transition-all duration-200 hover:-translate-y-[3px] hover:border-[#22c55e40] hover:shadow-[0_8px_24px_rgba(34,197,94,0.08)] motion-reduce:transform-none"
              >
                <span className="text-3xl" aria-hidden>{item.icon}</span>
                <div className="flex-1">
                  <h3 className="font-bold text-[#e8eaf0] group-hover:text-emerald-300">{item.title}</h3>
                  <p className="mt-1 text-sm text-[#8b90a0]">{item.desc}</p>
                </div>
                <span className="mt-auto text-sm font-medium text-[#22c55e] transition-transform duration-200 group-hover:translate-x-1">
                  {item.cta}
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Vergleichstabelle */}
        <section aria-labelledby="vergleich-section-de" className="animate-card-in mt-8 space-y-4" style={{ animationDelay: '1.29s' }}>
          <h2 id="vergleich-section-de" className="text-base font-semibold tracking-tight text-slate-50 md:text-lg">
            GiroCode vs. andere Zahlungsmethoden
          </h2>
          <div className="overflow-x-auto rounded-xl border border-[#1f2431]">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-[#1f2431] bg-[#0f1117]">
                  <th className="px-4 py-3 font-semibold text-slate-300"></th>
                  <th className="px-4 py-3 font-semibold text-[#22c55e]">GiroCode</th>
                  <th className="px-4 py-3 font-semibold text-slate-300">PayPal</th>
                  <th className="px-4 py-3 font-semibold text-slate-300">Klassische Überweisung</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1f2431] bg-[#121318]">
                {[
                  ['Kosten', 'Kostenlos', '1,2–3,4 % Gebühren', 'Kostenlos'],
                  ['Geschwindigkeit', 'Sofort scannen (10 Sek.)', 'Sofort', '1–2 Werktage'],
                  ['Datenschutz', 'DSGVO, lokal', 'US-Server', 'DSGVO'],
                  ['Banking-App nötig', 'Ja', 'Nein', 'Ja'],
                  ['Fehler möglich', 'Nein (autom.)', 'Selten', 'Ja (Tippfehler)'],
                  ['Offline nutzbar', 'Ja', 'Nein', 'Nein'],
                ].map(([label, girocode, paypal, classic]) => (
                  <tr key={label} className="hover:bg-[#1a1d25] transition-colors">
                    <td className="px-4 py-3 font-medium text-slate-400">{label}</td>
                    <td className="px-4 py-3 font-semibold text-[#22c55e]">{girocode}</td>
                    <td className="px-4 py-3 text-slate-400">{paypal}</td>
                    <td className="px-4 py-3 text-slate-400">{classic}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Blog-Abschnitt */}
        <section aria-labelledby="blog-section-de" className="animate-card-in mt-8 space-y-4" style={{ animationDelay: '1.3s' }}>
          <h2 id="blog-section-de" className="text-base font-semibold tracking-tight text-slate-50 md:text-lg">
            Aus dem Blog
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                date: '01. März 2026',
                title: 'Rechnungen als Freelancer: GiroCode für schnellere Zahlungen',
                desc: 'Wie Freelancer mit GiroCodes schneller bezahlt werden.',
                href: '/blog/freelancer-rechnungen-qr-code',
              },
              {
                date: '15. März 2026',
                title: 'Die Geschichte des GiroCodes',
                desc: 'Vom EPC-Standard 2012 bis zur Einführung in Deutschland.',
                href: '/blog/geschichte-des-girocodes',
              },
              {
                date: '01. April 2026',
                title: 'IBAN-Sicherheit: Was du wissen musst',
                desc: 'Ist es sicher, die IBAN weiterzugeben? Alles über IBAN-Sicherheit.',
                href: '/blog/iban-sicherheit',
              },
            ].map((post) => (
              <Link
                key={post.href}
                href={post.href}
                className="group flex flex-col gap-3 rounded-xl border border-[#1f2431] bg-[#121318] p-5 transition-all duration-200 hover:-translate-y-[3px] hover:border-[#22c55e40] hover:shadow-[0_8px_24px_rgba(34,197,94,0.07)]"
              >
                <p className="text-xs font-medium" style={{ color: '#22c55e' }}>{post.date}</p>
                <h3 className="text-[15px] font-bold leading-snug text-[#e8eaf0]">{post.title}</h3>
                <p className="text-sm text-[#8b90a0]">{post.desc}</p>
                <span className="mt-auto text-sm font-medium text-[#22c55e] transition-transform duration-200 group-hover:translate-x-1">
                  Weiterlesen →
                </span>
              </Link>
            ))}
          </div>
        </section>
      </div>
      <NewsletterForm locale="de" />
      <ExitIntent locale="de" />
    </main>
  );
}
