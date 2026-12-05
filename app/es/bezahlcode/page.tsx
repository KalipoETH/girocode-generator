import type { Metadata } from 'next';
import Link from 'next/link';
import { SITE_URL } from '@/lib/siteConfig';

export const metadata: Metadata = {
  title: 'Generador BezahlCode – Crear gratis (como GiroCode)',
  description:
    'En lugar del BezahlCode, crea gratis su sucesor GiroCode: la norma EPC para los códigos QR SEPA. Genera tu GiroCode en 10 segundos – sin registro.',
  alternates: {
    canonical: `${SITE_URL}/es/bezahlcode`,
    languages: {
      'x-default': `${SITE_URL}/bezahlcode`,
      de: `${SITE_URL}/bezahlcode`,
      en: `${SITE_URL}/en/bezahlcode`,
      fr: `${SITE_URL}/fr/bezahlcode`,
      es: `${SITE_URL}/es/bezahlcode`,
    },
  },
};

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: '¿Cuál es la diferencia entre BezahlCode y GiroCode?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'BezahlCode y GiroCode son formatos distintos. El BezahlCode es un formato alemán más antiguo que codifica los datos de pago como enlace bank://. El GiroCode se basa en la norma EPC069-12 del Consejo Europeo de Pagos, publicada por primera vez en 2012, y ha sustituido en gran medida al BezahlCode.',
      },
    },
    {
      '@type': 'Question',
      name: '¿Puedo seguir usando un BezahlCode?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Solo de forma limitada. El BezahlCode usa su propio formato bank://, que no todas las aplicaciones bancarias leen. Para códigos QR nuevos se recomienda el GiroCode según la norma EPC069-12, compatible con la mayoría de las aplicaciones bancarias.',
      },
    },
    {
      '@type': 'Question',
      name: '¿Qué aplicaciones soportan BezahlCode/GiroCode?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'La mayoría de las principales aplicaciones bancarias alemanas soportan el GiroCode: Sparkasse, ING, DKB, Volksbank, Commerzbank, Deutsche Bank, N26, Postbank, Comdirect y Targobank. Como el GiroCode se basa en la norma europea EPC, funciona en los 41 países SEPA.',
      },
    },
  ],
};

const stats = [
  { value: '2012', label: 'EPC069-12 publicada' },
  { value: 'EPC069-12', label: 'Norma del GiroCode' },
  { value: '10 seg.', label: 'Tiempo de creación' },
  { value: '100%', label: 'Gratuito' },
];

const bankingApps = [
  'Sparkasse', 'ING', 'DKB', 'Volksbank', 'Commerzbank',
  'Deutsche Bank', 'N26', 'Postbank', 'Comdirect', 'Targobank',
];

const relatedLinks = [
  { href: '/es/sepa-qr-code', label: 'Generador QR Code SEPA' },
  { href: '/es/epc-qr-code', label: 'Generador EPC QR Code' },
  { href: '/es/wissen/girocode', label: '¿Qué es un GiroCode?' },
  { href: '/es', label: 'Crear GiroCode gratis' },
];

export default function BezahlcodeEsPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <main className="min-h-screen bg-[#0b0c10] text-slate-100">
        <div className="mx-auto max-w-3xl px-4 py-10 md:py-12">

          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="mb-6 text-xs text-slate-500">
            <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <li>
                <Link href="/es" className="text-sky-400 hover:text-sky-300">
                  Inicio
                </Link>
              </li>
              <li aria-hidden>›</li>
              <li className="text-slate-400">Generador BezahlCode</li>
            </ol>
          </nav>

          {/* Header */}
          <header className="mb-8 space-y-3">
            <p className="inline-flex items-center gap-2 rounded-full bg-sky-500/10 px-3 py-1 text-[11px] font-medium text-sky-300 ring-1 ring-sky-500/40">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
              Nombres alternativos · GiroCode / BezahlCode
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-[#e8eaf0] md:text-3xl">
              Generador BezahlCode – Gratis &amp; Al Instante
            </h1>
          </header>

          {/* Short Answer Box */}
          <div
            className="mb-8 rounded-lg border-l-4 border-[#22c55e] bg-[#133018]/50 px-4 py-3"
            role="note"
          >
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-[#22c55e]">
              💡 Respuesta corta
            </p>
            <p className="text-sm leading-relaxed text-slate-300">
              BezahlCode es un formato alemán más antiguo e independiente (enlaces bank://). Ha sido
              sustituido en gran medida por el GiroCode (código QR SEPA), basado en la norma
              EPC069-12 del Consejo Europeo de Pagos.
            </p>
          </div>

          {/* Stats */}
          <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {stats.map((s, i) => (
              <div
                key={i}
                className="rounded-lg border border-[#1f2431] bg-[#0f1117] p-4 text-center"
              >
                <p className="text-2xl font-bold text-[#22c55e]">{s.value}</p>
                <p className="mt-1 text-xs leading-snug text-[#8b90a0]">{s.label}</p>
              </div>
            ))}
          </div>

          <article className="prose prose-invert prose-lg max-w-none">

            <h2>BezahlCode vs. GiroCode: predecesor y sucesor</h2>
            <p>
              Cualquiera que busque un generador BezahlCode hoy suele estar mejor servido
              con un generador GiroCode, porque el GiroCode ha sustituido al BezahlCode. El BezahlCode
              usa su propio formato bank://; el GiroCode es un código QR estandarizado para
              transferencias SEPA, construido según la <strong>norma EPC069-12</strong> del Consejo Europeo de Pagos.
            </p>
            <p>
              El término <em>BezahlCode</em> surgió en Alemania como un formato propio
              temprano para códigos QR de pago. Los bancos y los proveedores de servicios de
              pago lo utilizaban para ofrecer a sus clientes una forma sencilla de compartir datos
              de transferencia mediante código QR. Con la creciente estandarización a nivel europeo,
              se impuso el <em>GiroCode</em> basado en la norma EPC.
            </p>

            <h2>¿Cuándo sustituyó el GiroCode al BezahlCode?</h2>
            <p>
              En <strong>2012</strong>, el Consejo Europeo de Pagos (EPC) publicó la directriz
              EPC069-12, en la que se basa el <em>GiroCode</em>. La especificación técnica
              definió cómo se deben codificar los datos de pago SEPA en un código QR, incluyendo
              el IBAN, el nombre del beneficiario, el importe opcional y la referencia de pago.
            </p>
            <p>
              El paso a la norma EPC formó parte de la iniciativa más amplia de armonización de los
              pagos SEPA en Europa. Desde entonces, GiroCode es el término oficial en toda la UE
              y en los 41 países SEPA. Sin embargo, en las aplicaciones bancarias alemanas, el
              término BezahlCode todavía aparece frecuentemente en la documentación de ayuda por
              razones históricas.
            </p>
            <p>
              Un código QR generado con este generador cumple al 100% con la norma EPC069-12: es
              un GiroCode, no un BezahlCode en el antiguo formato bank://.
            </p>

            <h2>Aplicaciones bancarias que soportan BezahlCode/GiroCode</h2>
            <p>
              La mayoría de los grandes bancos alemanes soportan la norma GiroCode en sus
              aplicaciones móviles. Un GiroCode generado aquí funciona con
              todas las siguientes aplicaciones:
            </p>
            <ul>
              {bankingApps.map((app) => (
                <li key={app}>{app}</li>
              ))}
            </ul>
            <p>
              Los bancos austriacos (p. ej. Erste Bank, Raiffeisen, BAWAG), los bancos suizos y
              la mayoría de los demás bancos del espacio SEPA también soportan esta norma. En total,
              41 países europeos son compatibles.
            </p>

            {/* CTA */}
            <div className="not-prose my-8">
              <Link
                href="/es"
                className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold text-white shadow-lg transition duration-200 hover:-translate-y-0.5"
                style={{ background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)' }}
              >
                Crear BezahlCode / GiroCode →
              </Link>
            </div>

            <h2>FAQ</h2>
            <div className="space-y-6">
              <div>
                <h3 className="text-base font-semibold text-[#e8eaf0]">
                  ¿Cuál es la diferencia entre BezahlCode y GiroCode?
                </h3>
                <p className="mt-1 text-sm text-slate-300">
                  BezahlCode y GiroCode son formatos distintos. El BezahlCode es un formato alemán
                  más antiguo que codifica los datos de pago como enlace bank://. El GiroCode se
                  basa en la norma EPC069-12 del Consejo Europeo de Pagos, publicada por primera vez
                  en 2012, y ha sustituido en gran medida al BezahlCode.
                </p>
              </div>
              <div>
                <h3 className="text-base font-semibold text-[#e8eaf0]">
                  ¿Puedo seguir usando un BezahlCode?
                </h3>
                <p className="mt-1 text-sm text-slate-300">
                  Solo de forma limitada. El BezahlCode usa su propio formato bank://, que no todas
                  las aplicaciones bancarias leen. Para códigos QR nuevos se recomienda el GiroCode
                  según la norma EPC069-12, compatible con la mayoría de las aplicaciones bancarias.
                </p>
              </div>
              <div>
                <h3 className="text-base font-semibold text-[#e8eaf0]">
                  ¿Qué aplicaciones soportan BezahlCode/GiroCode?
                </h3>
                <p className="mt-1 text-sm text-slate-300">
                  La mayoría de las principales aplicaciones bancarias alemanas soportan el
                  GiroCode: Sparkasse, ING, DKB, Volksbank, Commerzbank, Deutsche Bank, N26,
                  Postbank, Comdirect y Targobank. Como el GiroCode se basa en la norma europea EPC,
                  funciona en los 41 países SEPA.
                </p>
              </div>
            </div>

            {/* Related Links Box */}
            <div className="not-prose mt-10 rounded-2xl border border-[#1f2431] bg-[#0f1117] p-5">
              <div className="mb-4 flex items-center gap-3">
                <span className="text-xl" aria-hidden>📚</span>
                <h2 className="text-base font-bold text-[#e8eaf0]">Artículos relacionados</h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {relatedLinks.map((a) => (
                  <Link
                    key={a.href}
                    href={a.href}
                    className="group flex items-center justify-between rounded-xl border border-[#1f2431] bg-[#121318] px-4 py-3.5 text-sm font-medium text-[#9aa1b6] transition-all duration-200 hover:bg-[#1a1d25] hover:border-emerald-500/30 hover:text-[#e8eaf0] hover:-translate-y-0.5"
                  >
                    <span className="leading-snug">{a.label}</span>
                    <span className="ml-3 shrink-0 text-[#22c55e] transition-transform duration-200 group-hover:translate-x-1">→</span>
                  </Link>
                ))}
              </div>
            </div>

          </article>
        </div>
      </main>
    </>
  );
}
