import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthorBox, AuthorBoxEnd } from '../../../../components/AuthorBox';
import { SITE_URL } from '@/lib/siteConfig';

export const metadata: Metadata = {
  title: 'Invoices as a Freelancer: GiroCode for Faster Payments',
  description:
    'How freelancers get paid faster with GiroCodes on their invoices. Practical guide with tips on legal requirements and a free PDF generator.',
  alternates: {
    canonical: `${SITE_URL}/en/blog/freelancer-rechnungen-qr-code`,
    languages: {
      de: `${SITE_URL}/blog/freelancer-rechnungen-qr-code`,
      en: `${SITE_URL}/en/blog/freelancer-rechnungen-qr-code`,
      fr: `${SITE_URL}/fr/blog/freelancer-rechnungen-qr-code`,
      es: `${SITE_URL}/es/blog/freelancer-rechnungen-qr-code`,
      it: `${SITE_URL}/it/blog/freelancer-rechnungen-qr-code`,
    },
  },
};

export default function FreelancerInvoicesEnPage() {
  return (
    <main className="min-h-screen bg-[#0b0c10] text-slate-100">
      <div className="mx-auto max-w-3xl px-4 py-10 md:py-14">
        <nav className="mb-8 flex items-center gap-2 text-xs text-slate-500">
          <Link href="/en" className="hover:text-slate-300">Home</Link>
          <span>/</span>
          <Link href="/en/blog" className="hover:text-slate-300">Blog</Link>
          <span>/</span>
          <span className="text-slate-400">GiroCode for Freelancers</span>
        </nav>

        <header className="mb-10 space-y-4">
          <time dateTime="2026-03-01" className="text-xs text-slate-500">1 March 2026</time>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50 md:text-3xl lg:text-4xl">
            Invoices as a Freelancer: GiroCode for Faster Payments
          </h1>
          <p className="text-base leading-relaxed text-slate-400 md:text-lg">
            A GiroCode on your invoice packs all the payment details – payee, IBAN, amount and
            reference – into a single QR code. Your client scans it with their banking app and
            confirms the transfer in one tap, without typing anything. For freelancers this means
            fewer typos, less procrastination and noticeably faster incoming payments. How to
            create the code and add it to your invoices is shown in this article.
          </p>
        </header>

        <AuthorBox locale="en" publishedDate="1 March 2026" updatedDate="1 March 2026" />

        <article className="space-y-10 text-sm leading-relaxed text-slate-300 md:text-base">

          <section>
            <h2 className="mb-4 text-xl font-semibold text-slate-50">
              Why Freelancers Wait Too Long for Payments
            </h2>
            <p>
              Freelancers and the self-employed in Germany know the problem: invoices are often
              settled well after the agreed payment terms.
              The reason is rarely bad faith: clients open the invoice, struggle to type the
              IBAN correctly, or simply defer the transfer because switching to their banking
              app feels like too much effort.
            </p>
            <p className="mt-3">
              The result: freelancers chase payments, send reminders, and lose valuable time
              that should go into projects. A simple QR code on the invoice can dramatically
              speed up this process.
            </p>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold text-slate-50">
              What is a GiroCode and How Does It Help Freelancers?
            </h2>
            <p>
              A GiroCode – officially an EPC-QR-Code as defined by the European Payments
              Council – is a QR code containing all the relevant transfer details: recipient
              name, IBAN, BIC (optional in the EEA), amount, and payment reference. The payer simply
              scans the code with their banking app and confirms the transfer with one tap.
              No typing, no errors.
            </p>
            <p className="mt-3">
              For freelancers, this means: the client opens the invoice, scans the QR code,
              and transfers immediately. The barrier to payment drops dramatically because the
              effort is reduced to a few seconds.
            </p>
            <p className="mt-3">
              Banking apps from all major German banks – Sparkasse, Volksbank, ING, DKB,
              Deutsche Bank, Commerzbank, N26, and many more – support GiroCodes. As a
              freelancer, you reach virtually every private and business client in Germany.
            </p>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold text-slate-50">
              Adding a GiroCode to Your Invoice – Step by Step
            </h2>
            <ol className="space-y-4 pl-5">
              <li className="list-decimal">
                <strong className="text-slate-100">Open GiroCode Generator:</strong>{' '}
                Visit{' '}
                <Link href="/en" className="text-emerald-400 underline hover:text-emerald-300">
                  girocodegenerator.com
                </Link>{' '}
                – free, no registration required.
              </li>
              <li className="list-decimal">
                <strong className="text-slate-100">Enter your details:</strong>{' '}
                Enter your name or business name, IBAN, invoice amount, and payment reference
                (e.g. "Invoice 2026-042"). BIC is optional in the EEA.
              </li>
              <li className="list-decimal">
                <strong className="text-slate-100">Generate the QR code:</strong>{' '}
                With one click on "Create GiroCode", the QR code is instantly generated
                in your browser – locally, without any server transmission.
              </li>
              <li className="list-decimal">
                <strong className="text-slate-100">Create invoice PDF:</strong>{' '}
                Use the integrated invoice function to generate a DIN-compliant PDF invoice
                with embedded GiroCode and download it directly.
              </li>
              <li className="list-decimal">
                <strong className="text-slate-100">Send the invoice:</strong>{' '}
                Send the PDF by email to your client or print it out. Done.
              </li>
            </ol>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold text-slate-50">
              Practical Tips: How to Get Paid Faster
            </h2>
            <div className="space-y-4">
              {[
                {
                  title: '1. Invoice immediately after delivering work',
                  text: 'Every day you delay invoicing extends the time to payment. Ideally send the invoice on the same day or within 24 hours.',
                },
                {
                  title: '2. Set short payment terms',
                  text: 'Instead of "payable within 30 days", try 7 or 14 days. With a GiroCode this is no problem for the client.',
                },
                {
                  title: '3. Always include a payment reference',
                  text: 'The GiroCode pre-fills the payment reference – e.g. "Invoice 2026-042". This makes reconciliation easy on your end.',
                },
                {
                  title: '4. Friendly reminder after 7 days',
                  text: 'Once the due date passes, send a friendly reminder with the invoice attached – including the GiroCode. Often it simply slipped the client\'s mind.',
                },
                {
                  title: '5. Offer an early payment discount',
                  text: 'A small discount (e.g. 2% for payment within 7 days) can motivate clients to pay sooner. The GiroCode makes the transfer so easy most clients will take advantage of it.',
                },
              ].map((item) => (
                <div key={item.title} className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
                  <h3 className="font-semibold text-slate-100">{item.title}</h3>
                  <p className="mt-2 text-sm text-slate-400">{item.text}</p>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2 className="mb-4 text-xl font-semibold text-slate-50">Conclusion</h2>
            <p>
              The GiroCode is one of the simplest and most effective tools a freelancer can add
              to their invoices. It dramatically lowers the barrier to payment, eliminates IBAN
              typos, and speeds up cash flow – at zero cost and with no technical effort.
            </p>
            <p className="mt-3">
              With the free GiroCode Generator at girocodegenerator.com, you create your first
              code in under a minute – including a DIN-compliant invoice PDF you can send
              directly by email.
            </p>
            <div className="mt-6">
              <Link
                href="/en"
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-emerald-500"
              >
                Create your GiroCode for free →
              </Link>
            </div>
          </section>
        </article>

        {/* Try it now */}
        <div className="mt-12 border-t border-slate-800 pt-8">
          <h2 className="mb-4 text-lg font-bold text-[#e8eaf0]">Try it now</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { icon: '⚡', title: 'GiroCode Generator', desc: 'Create a GiroCode for free – local in your browser.', cta: 'To the Generator →', href: '/en' },
              { icon: '🔍', title: 'GiroCode Scanner', desc: 'Scan an existing GiroCode and read out payment data.', cta: 'To the Scanner →', href: '/en/scanner' },
              { icon: '📦', title: 'Bulk Generator', desc: 'Create multiple GiroCodes at once via CSV upload.', cta: 'To the Bulk Generator →', href: '/en/bulk' },
            ].map((item) => (
              <Link key={item.href} href={item.href}
                className="group flex flex-col gap-2 rounded-xl border border-[#1f2431] bg-[#121318] p-4 transition-all duration-200 hover:-translate-y-[3px] hover:border-[#22c55e40] hover:shadow-[0_8px_24px_rgba(34,197,94,0.08)] motion-reduce:transform-none">
                <span className="text-2xl" aria-hidden>{item.icon}</span>
                <h3 className="font-bold text-[#e8eaf0]">{item.title}</h3>
                <p className="text-sm text-[#8b90a0]">{item.desc}</p>
                <span className="mt-auto text-sm font-medium text-[#22c55e] transition-transform duration-200 group-hover:translate-x-1">{item.cta}</span>
              </Link>
            ))}
          </div>
        </div>

        <div className="mt-8">
          <Link href="/en/blog" className="text-sm text-slate-400 hover:text-slate-200">
            ← Back to Blog
          </Link>
        </div>
        <AuthorBoxEnd locale="en" />
      </div>
    </main>
  );
}
