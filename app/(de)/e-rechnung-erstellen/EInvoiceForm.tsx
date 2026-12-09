'use client';

/**
 * Formular für /e-rechnung-erstellen. Alles läuft im Browser:
 * - keine Rechnungsdaten in localStorage, URL, Logs oder Analytics
 * - die Erzeugung (pdf-lib, Fonts) wird erst beim Klick per import() geladen
 * - Analytics bekommt nur feste Werte (Format, Steuermodus, Größenklasse)
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { track } from '@vercel/analytics';
import { calculateInvoice, parseScaled, formatRate } from '@/lib/einvoice/calc';
import { formatGermanDecimal, formatGermanEuro, parseGermanDecimal } from '@/lib/einvoice/decimal-de';
import { inspectLogo, LogoError, LOGO_MAX_BYTES, type LogoErrorCode } from '@/lib/einvoice/logo';
import { describeIssue, fieldLabel } from '@/lib/einvoice/messages';
import {
  asKleinunternehmer,
  KLEINUNTERNEHMER_EXEMPTION_REASON,
  UNIT_CODES,
  type CiiProfile,
  type EInvoice,
  type UnitCode,
} from '@/lib/einvoice/model';
import { validateEInvoice, type EInvoiceIssue } from '@/lib/einvoice/validate';
import { COUNTRIES, form as T, UNIT_LABELS } from './content';

type OutputFormat = 'zugferd' | 'xrechnung-cii';
type VatMode = 'standard' | 'kleinunternehmer';

interface LineState {
  id: number;
  name: string;
  description: string;
  quantity: string;
  unitCode: UnitCode;
  unitPrice: string;
  vatRate: '19' | '7';
}

interface FormState {
  seller: {
    name: string; line1: string; line2: string; postcode: string; city: string; country: string;
    vatId: string; taxNumber: string; identifier: string; email: string;
    contactName: string; contactPhone: string; contactEmail: string;
  };
  buyer: { name: string; line1: string; line2: string; postcode: string; city: string; country: string; vatId: string; email: string };
  number: string;
  issueDate: string;
  buyerReference: string;
  deliveryMode: 'date' | 'period';
  deliveryDate: string;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  paymentTerms: string;
  vatMode: VatMode;
  payment: { iban: string; bic: string; accountName: string; remittance: string };
  lines: LineState[];
}

const emptyLine = (id: number): LineState => ({ id, name: '', description: '', quantity: '1', unitCode: 'C62', unitPrice: '', vatRate: '19' });

const INITIAL: FormState = {
  seller: { name: '', line1: '', line2: '', postcode: '', city: '', country: 'DE', vatId: '', taxNumber: '', identifier: '', email: '', contactName: '', contactPhone: '', contactEmail: '' },
  buyer: { name: '', line1: '', line2: '', postcode: '', city: '', country: 'DE', vatId: '', email: '' },
  number: '',
  issueDate: '',
  buyerReference: '',
  deliveryMode: 'date',
  deliveryDate: '',
  periodStart: '',
  periodEnd: '',
  dueDate: '',
  paymentTerms: '',
  vatMode: 'standard',
  payment: { iban: '', bic: '', accountName: '', remittance: '' },
  lines: [emptyLine(1)],
};

const opt = (v: string): string | undefined => (v.trim() === '' ? undefined : v);

/** Formularzustand → Modell. Ungültige Zahlen werden zu '' und fallen in der Vorvalidierung als `format` auf. */
function toInvoice(s: FormState): EInvoice {
  const hasContact = [s.seller.contactName, s.seller.contactPhone, s.seller.contactEmail].some((v) => v.trim() !== '');
  const invoice: EInvoice = {
    number: s.number,
    issueDate: s.issueDate,
    buyerReference: opt(s.buyerReference),
    seller: {
      identifier: opt(s.seller.identifier),
      name: s.seller.name,
      address: { line1: s.seller.line1, line2: opt(s.seller.line2), postcode: s.seller.postcode, city: s.seller.city, country: s.seller.country },
      vatId: opt(s.seller.vatId),
      taxNumber: opt(s.seller.taxNumber),
      electronicAddress: opt(s.seller.email),
      contact: hasContact ? { name: s.seller.contactName, phone: s.seller.contactPhone, email: s.seller.contactEmail } : undefined,
    },
    buyer: {
      name: s.buyer.name,
      address: { line1: s.buyer.line1, line2: opt(s.buyer.line2), postcode: s.buyer.postcode, city: s.buyer.city, country: s.buyer.country },
      vatId: opt(s.buyer.vatId),
      electronicAddress: opt(s.buyer.email),
    },
    delivery: s.deliveryMode === 'date' ? { date: s.deliveryDate } : { periodStart: s.periodStart, periodEnd: s.periodEnd },
    dueDate: opt(s.dueDate),
    paymentTerms: opt(s.paymentTerms),
    payment: { iban: s.payment.iban, bic: opt(s.payment.bic), accountName: opt(s.payment.accountName), remittance: opt(s.payment.remittance) },
    lines: s.lines.map((l) => ({
      name: l.name,
      description: opt(l.description),
      quantity: parseGermanDecimal(l.quantity) ?? '',
      unitCode: l.unitCode,
      unitPrice: parseGermanDecimal(l.unitPrice) ?? '',
      vatCategory: 'S' as const,
      vatRate: l.vatRate,
    })),
  };
  return s.vatMode === 'kleinunternehmer' ? asKleinunternehmer(invoice) : invoice;
}

/** Adressangaben, die § 14 UStG verlangt, die Norm aber nicht: im Formular trotzdem Pflicht. */
const FORM_REQUIRED: [path: string, get: (s: FormState) => string][] = [
  ['seller.address.line1', (s) => s.seller.line1],
  ['buyer.address.line1', (s) => s.buyer.line1],
  ['buyer.address.postcode', (s) => s.buyer.postcode],
  ['buyer.address.city', (s) => s.buyer.city],
];

function collectIssues(s: FormState, invoice: EInvoice, profile: CiiProfile): EInvoiceIssue[] {
  let issues = validateEInvoice(invoice, profile);
  // dieselbe Lücke nicht zweimal melden (BR-CO-26 neben BR-S-02)
  if (issues.some((i) => i.code === 'seller-tax-id')) issues = issues.filter((i) => i.code !== 'seller-identifier');
  for (const [path, get] of FORM_REQUIRED)
    if (get(s).trim() === '' && !issues.some((i) => i.path === path)) issues.push({ path, code: 'required' });
  return issues;
}

/** Meldung ohne vorangestellte Feldbezeichnung (die steht schon am Feld). */
function fieldMessage(issue: EInvoiceIssue): string {
  const full = describeIssue(issue, 'de');
  const prefix = `${fieldLabel(issue.path, 'de')}: `;
  return full.startsWith(prefix) ? full.slice(prefix.length) : full;
}

const fieldId = (path: string) => `ei-${path.replace(/[^a-zA-Z0-9]+/g, '-').replace(/-$/, '')}`;

function linesBucket(n: number): '1' | '2-5' | '6+' {
  return n <= 1 ? '1' : n <= 5 ? '2-5' : '6+';
}

/** Dateiname aus der Rechnungsnummer; bleibt lokal (Download-Attribut). */
function fileName(number: string, ext: string): string {
  const safe = number.trim().replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  return `Rechnung${safe ? `-${safe}` : ''}${ext}`;
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const inputBase =
  'mt-1 block w-full rounded-lg border bg-[#0f1117] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-2';
const inputOk = `${inputBase} border-[#3a4055] focus:border-emerald-500 focus:ring-emerald-500/20`;
const inputBad = `${inputBase} border-red-500/70 focus:border-red-500 focus:ring-red-500/20`;
const card = 'rounded-2xl border border-[#1f2431] bg-[#121318]/80 p-5 sm:p-6';
const legend = 'text-base font-semibold text-slate-50';

interface FieldProps {
  path: string;
  label: string;
  errors: Record<string, string[]>;
  required?: boolean;
  xr?: boolean;
  hint?: string;
  className?: string;
  children: (p: { id: string; className: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined }) => React.ReactNode;
}

function Field({ path, label, errors, required, xr, hint, className, children }: FieldProps) {
  const id = fieldId(path);
  const messages = errors[path];
  const describedBy = [messages ? `${id}-error` : null, hint ? `${id}-hint` : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="flex flex-wrap items-center gap-x-2 text-xs font-medium text-slate-200">
        <span>
          {label}
          {required && <span className="text-emerald-400"> *</span>}
        </span>
        {xr && (
          <span className="rounded-full bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold text-sky-300 ring-1 ring-sky-500/30">
            {T.xrBadge}
          </span>
        )}
      </label>
      {children({ id, className: messages ? inputBad : inputOk, 'aria-invalid': !!messages, 'aria-describedby': describedBy })}
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-[11px] leading-relaxed text-slate-500">
          {hint}
        </p>
      )}
      {messages && (
        <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-red-400">
          {messages.join(' ')}
        </p>
      )}
    </div>
  );
}

export function EInvoiceForm() {
  const [state, setState] = useState<FormState>(INITIAL);
  const [logo, setLogo] = useState<{ bytes: Uint8Array; name: string; width: number; height: number } | null>(null);
  const [logoError, setLogoError] = useState<LogoErrorCode | null>(null);
  /** Profil des letzten Download-Versuchs; ab dann wird bei jeder Eingabe neu geprüft */
  const [attempted, setAttempted] = useState<CiiProfile | null>(null);
  const [busy, setBusy] = useState<OutputFormat | null>(null);
  const [status, setStatus] = useState<'idle' | 'done' | 'error'>('idle');
  const [scrollTick, setScrollTick] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const nextLineId = useRef(2);
  const logoInput = useRef<HTMLInputElement>(null);

  // Rechnungsdatum erst im Browser vorbelegen (sonst weicht das Server-HTML ab)
  useEffect(() => {
    const d = new Date();
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    setState((s) => (s.issueDate ? s : { ...s, issueDate: iso }));
  }, []);

  const invoice = useMemo(() => toInvoice(state), [state]);
  const issues = useMemo(() => (attempted ? collectIssues(state, invoice, attempted) : []), [state, invoice, attempted]);
  const errors = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const i of issues) (map[i.path] ??= []).push(fieldMessage(i));
    return map;
  }, [issues]);

  // Live-Summen aus den Positionen, deren Menge und Preis schon lesbar sind
  const sums = useMemo(() => {
    const usable = invoice.lines
      .map((l, index) => ({ l, index }))
      .filter(({ l }) => {
        try {
          return parseScaled(l.quantity, 4) > BigInt(0) && parseScaled(l.unitPrice, 4) >= BigInt(0);
        } catch {
          return false;
        }
      });
    if (usable.length === 0) return null;
    try {
      const calc = calculateInvoice({ ...invoice, lines: usable.map((u) => u.l) }, KLEINUNTERNEHMER_EXEMPTION_REASON);
      const perLine: Record<number, bigint> = {};
      usable.forEach((u, i) => (perLine[u.index] = calc.lines[i].netCents));
      return { calc, perLine };
    } catch {
      return null;
    }
  }, [invoice]);

  useEffect(() => {
    if (scrollTick === 0) return;
    const el = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
    el.focus({ preventScroll: true });
  }, [scrollTick]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setStatus('idle');
    setState((s) => ({ ...s, [key]: value }));
  };
  const setSeller = (key: keyof FormState['seller'], value: string) => set('seller', { ...state.seller, [key]: value });
  const setBuyer = (key: keyof FormState['buyer'], value: string) => set('buyer', { ...state.buyer, [key]: value });
  const setPayment = (key: keyof FormState['payment'], value: string) => set('payment', { ...state.payment, [key]: value });
  const setLine = (id: number, patch: Partial<LineState>) =>
    set('lines', state.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)));

  /** Beim Verlassen des Feldes deutsch formatiert anzeigen; Preise mit mindestens zwei Nachkommastellen. */
  const reformat = (id: number, key: 'quantity' | 'unitPrice', raw: string) => {
    const parsed = parseGermanDecimal(raw);
    if (parsed === null) return;
    let value = parsed;
    if (key === 'unitPrice') {
      const [int, frac = ''] = value.split('.');
      value = `${int}.${frac.padEnd(2, '0')}`;
    }
    setLine(id, { [key]: formatGermanDecimal(value) });
  };

  async function onLogo(file: File | undefined) {
    setLogoError(null);
    setLogo(null);
    if (!file) return;
    try {
      if (file.size > LOGO_MAX_BYTES) throw new LogoError('too-large');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const info = inspectLogo(bytes);
      setLogo({ bytes, name: file.name, width: info.width, height: info.height });
    } catch (e) {
      setLogoError(e instanceof LogoError ? e.code : 'corrupt');
      if (logoInput.current) logoInput.current.value = '';
    }
  }

  async function generate(format: OutputFormat) {
    if (busy) return;
    const profile: CiiProfile = format === 'zugferd' ? 'factur-x-en16931' : 'xrechnung-cii';
    setStatus('idle');
    setAttempted(profile);
    const found = collectIssues(state, invoice, profile);
    const vat_mode = state.vatMode;
    if (found.length > 0 || logoError) {
      setScrollTick((n) => n + 1);
      track('einvoice_validation_failed', { format, vat_mode });
      return;
    }
    setBusy(format);
    try {
      const mod = await import('@/lib/einvoice/browser');
      const blob =
        format === 'zugferd' ? await mod.createZugferd(invoice, { logo: logo?.bytes }) : mod.createXRechnungCii(invoice);
      download(blob, fileName(state.number, format === 'zugferd' ? '.pdf' : '-xrechnung.xml'));
      setStatus('done');
      track('einvoice_generated', { format, vat_mode, lines_bucket: linesBucket(state.lines.length) });
    } catch (e) {
      // bewusst kein console.log: Fehlermeldungen könnten Rechnungsinhalte enthalten
      if (e instanceof LogoError) {
        setLogoError(e.code);
        setLogo(null);
      } else setStatus('error');
    } finally {
      setBusy(null);
    }
  }

  const klein = state.vatMode === 'kleinunternehmer';
  const unknownIssues = issues.filter((i) => i.path === 'lines');

  const text = (
    path: string,
    label: string,
    value: string,
    onChange: (v: string) => void,
    o: { required?: boolean; xr?: boolean; hint?: string; type?: string; placeholder?: string; autoComplete?: string; inputMode?: 'decimal' | 'email' | 'tel' | 'text'; className?: string; onBlur?: (v: string) => void } = {},
  ) => (
    <Field path={path} label={label} errors={errors} required={o.required} xr={o.xr} hint={o.hint} className={o.className}>
      {(p) => (
        <input
          {...p}
          type={o.type ?? 'text'}
          value={value}
          placeholder={o.placeholder}
          autoComplete={o.autoComplete ?? 'off'}
          inputMode={o.inputMode}
          aria-required={o.required || undefined}
          onChange={(e) => onChange(e.target.value)}
          onBlur={o.onBlur ? (e) => o.onBlur?.(e.target.value) : undefined}
        />
      )}
    </Field>
  );

  const country = (path: string, label: string, value: string, onChange: (v: string) => void) => (
    <Field path={path} label={label} errors={errors} required>
      {(p) => (
        <select {...p} value={value} onChange={(e) => onChange(e.target.value)}>
          {COUNTRIES.map(([code, name]) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
      )}
    </Field>
  );

  return (
    <form
      ref={formRef}
      noValidate
      aria-labelledby="ei-form-heading"
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        void generate('zugferd');
      }}
    >
      <div>
        <h2 id="ei-form-heading" className="text-xl font-bold text-slate-50">
          {T.heading}
        </h2>
        <p className="mt-1 text-xs text-slate-500">{T.requiredNote}</p>
      </div>

      {/* Rechnungssteller */}
      <fieldset className={card}>
        <legend className={legend}>{T.seller.heading}</legend>
        <p className="mb-4 text-xs text-slate-500">{T.seller.intro}</p>
        <div className="grid gap-4 sm:grid-cols-6">
          {text('seller.name', T.seller.name, state.seller.name, (v) => setSeller('name', v), { required: true, className: 'sm:col-span-6', autoComplete: 'organization' })}
          {text('seller.address.line1', T.seller.line1, state.seller.line1, (v) => setSeller('line1', v), { required: true, className: 'sm:col-span-4' })}
          {text('seller.address.line2', T.seller.line2, state.seller.line2, (v) => setSeller('line2', v), { className: 'sm:col-span-2' })}
          {text('seller.address.postcode', T.seller.postcode, state.seller.postcode, (v) => setSeller('postcode', v), { required: true, className: 'sm:col-span-2' })}
          {text('seller.address.city', T.seller.city, state.seller.city, (v) => setSeller('city', v), { required: true, className: 'sm:col-span-2' })}
          <div className="sm:col-span-2">{country('seller.address.country', T.seller.country, state.seller.country, (v) => setSeller('country', v))}</div>
          {text('seller.vatId', T.seller.vatId, state.seller.vatId, (v) => setSeller('vatId', v), { className: 'sm:col-span-3', placeholder: T.seller.vatIdPlaceholder })}
          {text('seller.taxNumber', T.seller.taxNumber, state.seller.taxNumber, (v) => setSeller('taxNumber', v), { className: 'sm:col-span-3', placeholder: T.seller.taxNumberPlaceholder })}
          <p className="-mt-2 text-[11px] text-slate-500 sm:col-span-6">{T.seller.taxHint}</p>
          {text('seller.electronicAddress', T.seller.email, state.seller.email, (v) => setSeller('email', v), { xr: true, type: 'email', inputMode: 'email', className: 'sm:col-span-3' })}
          {text('seller.identifier', `${T.seller.identifier} (${T.optional})`, state.seller.identifier, (v) => setSeller('identifier', v), { hint: T.seller.identifierHint, className: 'sm:col-span-3' })}
        </div>
        <h3 className="mb-3 mt-6 text-sm font-semibold text-slate-200">{T.seller.contactHeading}</h3>
        <div className="grid gap-4 sm:grid-cols-3">
          {text('seller.contact.name', T.seller.contactName, state.seller.contactName, (v) => setSeller('contactName', v), { xr: true })}
          {text('seller.contact.phone', T.seller.contactPhone, state.seller.contactPhone, (v) => setSeller('contactPhone', v), { xr: true, type: 'tel', inputMode: 'tel' })}
          {text('seller.contact.email', T.seller.contactEmail, state.seller.contactEmail, (v) => setSeller('contactEmail', v), { xr: true, type: 'email', inputMode: 'email' })}
        </div>
      </fieldset>

      {/* Rechnungsempfänger */}
      <fieldset className={card}>
        <legend className={legend}>{T.buyer.heading}</legend>
        <p className="mb-4 text-xs text-slate-500">{T.buyer.intro}</p>
        <div className="grid gap-4 sm:grid-cols-6">
          {text('buyer.name', T.buyer.name, state.buyer.name, (v) => setBuyer('name', v), { required: true, className: 'sm:col-span-6' })}
          {text('buyer.address.line1', T.buyer.line1, state.buyer.line1, (v) => setBuyer('line1', v), { required: true, className: 'sm:col-span-4' })}
          {text('buyer.address.line2', T.buyer.line2, state.buyer.line2, (v) => setBuyer('line2', v), { className: 'sm:col-span-2' })}
          {text('buyer.address.postcode', T.buyer.postcode, state.buyer.postcode, (v) => setBuyer('postcode', v), { required: true, className: 'sm:col-span-2' })}
          {text('buyer.address.city', T.buyer.city, state.buyer.city, (v) => setBuyer('city', v), { required: true, className: 'sm:col-span-2' })}
          <div className="sm:col-span-2">{country('buyer.address.country', T.buyer.country, state.buyer.country, (v) => setBuyer('country', v))}</div>
          {state.buyer.country !== 'DE' && (
            <p
              role="note"
              data-testid="foreign-notice"
              className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs leading-relaxed text-amber-200 sm:col-span-6"
            >
              {T.buyer.foreignNotice}
            </p>
          )}
          {text('buyer.vatId', `${T.buyer.vatId} (${T.optional})`, state.buyer.vatId, (v) => setBuyer('vatId', v), { className: 'sm:col-span-3' })}
          {text('buyer.electronicAddress', T.buyer.email, state.buyer.email, (v) => setBuyer('email', v), { xr: true, type: 'email', inputMode: 'email', className: 'sm:col-span-3' })}
          {text('buyerReference', T.buyer.reference, state.buyerReference, (v) => set('buyerReference', v), { xr: true, hint: T.buyer.referenceHelp, className: 'sm:col-span-6' })}
        </div>
      </fieldset>

      {/* Rechnungsdaten */}
      <fieldset className={card}>
        <legend className={legend}>{T.details.heading}</legend>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {text('number', T.details.number, state.number, (v) => set('number', v), { required: true, placeholder: T.details.numberPlaceholder })}
          {text('issueDate', T.details.issueDate, state.issueDate, (v) => set('issueDate', v), { required: true, type: 'date' })}
        </div>
        <fieldset className="mt-5">
          <legend className="text-xs font-medium text-slate-200">
            {T.details.deliveryLegend}
            <span className="text-emerald-400"> *</span>
          </legend>
          <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-300">
            {(['date', 'period'] as const).map((mode) => (
              <label key={mode} className="inline-flex items-center gap-2">
                <input
                  type="radio"
                  name="ei-delivery-mode"
                  className="accent-emerald-500"
                  checked={state.deliveryMode === mode}
                  onChange={() => set('deliveryMode', mode)}
                />
                {mode === 'date' ? T.details.deliveryDateOption : T.details.deliveryPeriodOption}
              </label>
            ))}
          </div>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {state.deliveryMode === 'date' ? (
              text('delivery.date', T.details.deliveryDate, state.deliveryDate, (v) => set('deliveryDate', v), { required: true, type: 'date' })
            ) : (
              <>
                {text('delivery.periodStart', T.details.periodStart, state.periodStart, (v) => set('periodStart', v), { required: true, type: 'date' })}
                {text('delivery.periodEnd', T.details.periodEnd, state.periodEnd, (v) => set('periodEnd', v), { required: true, type: 'date' })}
              </>
            )}
          </div>
        </fieldset>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {text('dueDate', T.details.dueDate, state.dueDate, (v) => set('dueDate', v), { type: 'date' })}
          <Field path="paymentTerms" label={T.details.paymentTerms} errors={errors}>
            {(p) => (
              <textarea
                {...p}
                rows={2}
                value={state.paymentTerms}
                placeholder={T.details.paymentTermsPlaceholder}
                onChange={(e) => set('paymentTerms', e.target.value)}
              />
            )}
          </Field>
          <p className="-mt-2 text-[11px] text-slate-500 sm:col-span-2">{T.details.dueHint}</p>
        </div>
      </fieldset>

      {/* Steuermodus */}
      <fieldset className={card}>
        <legend className={legend}>{T.vatMode.heading}</legend>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {(['standard', 'kleinunternehmer'] as const).map((mode) => (
            <label
              key={mode}
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
                state.vatMode === mode ? 'border-emerald-500/60 bg-emerald-500/5' : 'border-[#2a3040] hover:border-slate-500'
              }`}
            >
              <input
                type="radio"
                name="ei-vat-mode"
                value={mode}
                className="mt-1 accent-emerald-500"
                checked={state.vatMode === mode}
                onChange={() => set('vatMode', mode)}
              />
              <span>
                <span className="block text-sm font-semibold text-slate-100">{mode === 'standard' ? T.vatMode.standard : T.vatMode.kleinunternehmer}</span>
                <span className="mt-0.5 block text-xs text-slate-400">{mode === 'standard' ? T.vatMode.standardHint : T.vatMode.kleinunternehmerHint}</span>
              </span>
            </label>
          ))}
        </div>
        {klein && (
          <p data-testid="exemption-notice" className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-xs leading-relaxed text-amber-200">
            {T.vatMode.exemptionNotice} <strong className="font-semibold">{KLEINUNTERNEHMER_EXEMPTION_REASON}</strong>
          </p>
        )}
      </fieldset>

      {/* Positionen */}
      <fieldset className={card}>
        <legend className={legend}>{T.lines.heading}</legend>
        <p className="mb-4 text-xs text-slate-500">{T.lines.numberHint}</p>
        {unknownIssues.length > 0 && (
          <p role="alert" className="mb-3 text-xs text-red-400">
            {unknownIssues.map(fieldMessage).join(' ')}
          </p>
        )}
        <ol className="flex flex-col gap-4">
          {state.lines.map((l, i) => {
            const p = `lines[${i}]`;
            return (
              <li key={l.id} data-testid="line" className="rounded-xl border border-[#2a3040] bg-[#0f1117]/60 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-400">
                    {T.lines.position} {i + 1}
                  </span>
                  <span className="flex items-center gap-4">
                    <span className="text-sm font-semibold tabular-nums text-slate-100" data-testid="line-amount">
                      {sums?.perLine[i] !== undefined ? formatGermanEuro(sums.perLine[i]) : '–'}
                    </span>
                    {state.lines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => set('lines', state.lines.filter((x) => x.id !== l.id))}
                        className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-400 transition hover:border-red-500/60 hover:text-red-300"
                        aria-label={`${T.lines.remove} ${i + 1}`}
                      >
                        ✕
                      </button>
                    )}
                  </span>
                </div>
                <div className={`grid gap-3 sm:grid-cols-12`}>
                  {text(`${p}.name`, T.lines.name, l.name, (v) => setLine(l.id, { name: v }), { required: true, className: 'sm:col-span-12' })}
                  <Field path={`${p}.description`} label={`${T.lines.description} (${T.optional})`} errors={errors} className="sm:col-span-12">
                    {(fp) => <textarea {...fp} rows={2} value={l.description} onChange={(e) => setLine(l.id, { description: e.target.value })} />}
                  </Field>
                  {text(`${p}.quantity`, T.lines.quantity, l.quantity, (v) => setLine(l.id, { quantity: v }), {
                    required: true,
                    inputMode: 'decimal',
                    className: klein ? 'sm:col-span-4' : 'sm:col-span-3',
                    onBlur: (v) => reformat(l.id, 'quantity', v),
                  })}
                  <Field path={`${p}.unitCode`} label={T.lines.unit} errors={errors} className={klein ? 'sm:col-span-4' : 'sm:col-span-3'}>
                    {(fp) => (
                      <select {...fp} value={l.unitCode} onChange={(e) => setLine(l.id, { unitCode: e.target.value as UnitCode })}>
                        {UNIT_CODES.map((u) => (
                          <option key={u} value={u}>
                            {UNIT_LABELS[u]}
                          </option>
                        ))}
                      </select>
                    )}
                  </Field>
                  {text(`${p}.unitPrice`, klein ? T.lines.unitPriceKleinunternehmer : T.lines.unitPrice, l.unitPrice, (v) => setLine(l.id, { unitPrice: v }), {
                    required: true,
                    inputMode: 'decimal',
                    placeholder: '0,00',
                    className: klein ? 'sm:col-span-4' : 'sm:col-span-3',
                    onBlur: (v) => reformat(l.id, 'unitPrice', v),
                  })}
                  {!klein && (
                    <Field path={`${p}.vatRate`} label={T.lines.vatRate} errors={errors} className="sm:col-span-3">
                      {(fp) => (
                        <select {...fp} value={l.vatRate} onChange={(e) => setLine(l.id, { vatRate: e.target.value as '19' | '7' })}>
                          <option value="19">19 %</option>
                          <option value="7">7 %</option>
                        </select>
                      )}
                    </Field>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
        <button
          type="button"
          onClick={() => set('lines', [...state.lines, emptyLine(nextLineId.current++)])}
          className="mt-4 rounded-xl border border-emerald-500/40 px-4 py-2 text-sm font-semibold text-emerald-300 transition hover:bg-emerald-500/10"
        >
          + {T.lines.add}
        </button>

        <div className="mt-6 border-t border-[#1f2431] pt-4" aria-live="polite" data-testid="sums">
          {sums ? (
            <dl className="ml-auto grid max-w-sm grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 text-sm">
              <dt className="text-slate-400">{T.lines.sumNet}</dt>
              <dd className="text-right tabular-nums text-slate-200" data-testid="sum-net">{formatGermanEuro(sums.calc.totals.lineTotalCents)}</dd>
              {sums.calc.breakdown.map((b) => (
                <div key={`${b.category}-${b.rate}`} className="contents">
                  <dt className="text-slate-400">
                    {b.category === 'E'
                      ? T.lines.sumVatExempt
                      : T.lines.sumVat.replace('{rate}', formatGermanDecimal(formatRate(b.rate))).replace('{basis}', formatGermanEuro(b.basisCents))}
                  </dt>
                  <dd className="text-right tabular-nums text-slate-200">{formatGermanEuro(b.taxCents)}</dd>
                </div>
              ))}
              <dt className="mt-1 border-t border-[#2a3040] pt-2 font-semibold text-slate-50">{T.lines.sumTotal}</dt>
              <dd className="mt-1 border-t border-[#2a3040] pt-2 text-right font-semibold tabular-nums text-slate-50" data-testid="sum-total">
                {formatGermanEuro(sums.calc.totals.duePayableCents)}
              </dd>
            </dl>
          ) : (
            <p className="text-xs text-slate-500">{T.lines.sumIncomplete}</p>
          )}
        </div>
      </fieldset>

      {/* Zahlung */}
      <fieldset className={card}>
        <legend className={legend}>{T.payment.heading}</legend>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {text('payment.iban', T.payment.iban, state.payment.iban, (v) => setPayment('iban', v), { required: true, placeholder: 'DE00 0000 0000 0000 0000 00' })}
          {text('payment.bic', `${T.payment.bic} (${T.optional})`, state.payment.bic, (v) => setPayment('bic', v))}
          {text('payment.accountName', `${T.payment.accountName} (${T.optional})`, state.payment.accountName, (v) => setPayment('accountName', v))}
          {text('payment.remittance', `${T.payment.remittance} (${T.optional})`, state.payment.remittance, (v) => setPayment('remittance', v), { hint: T.payment.remittanceHint })}
        </div>
      </fieldset>

      {/* Logo */}
      <fieldset className={card}>
        <legend className={legend}>
          {T.logo.heading} <span className="text-xs font-normal text-slate-500">({T.optional})</span>
        </legend>
        <div className="mt-4">
          <label htmlFor="ei-logo" className="text-xs font-medium text-slate-200">
            {T.logo.label}
          </label>
          <input
            ref={logoInput}
            id="ei-logo"
            type="file"
            accept="image/png,image/jpeg"
            aria-invalid={!!logoError}
            aria-describedby={`ei-logo-hint${logoError ? ' ei-logo-error' : ''}`}
            onChange={(e) => void onLogo(e.target.files?.[0])}
            className="mt-1 block w-full text-sm text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-700 file:px-3 file:py-2 file:text-sm file:font-medium file:text-slate-100 hover:file:bg-slate-600"
          />
          <p id="ei-logo-hint" className="mt-1 text-[11px] text-slate-500">
            {T.logo.hint}
          </p>
          {logoError && (
            <p id="ei-logo-error" role="alert" className="mt-1 text-xs text-red-400">
              {T.logo.errors[logoError]}
            </p>
          )}
          {logo && (
            <p className="mt-2 flex flex-wrap items-center gap-3 text-xs text-emerald-300" data-testid="logo-loaded">
              {T.logo.loaded.replace('{name}', logo.name).replace('{width}', String(logo.width)).replace('{height}', String(logo.height))}
              <button
                type="button"
                className="rounded-lg border border-slate-700 px-2.5 py-1 text-slate-400 transition hover:border-slate-500 hover:text-slate-200"
                onClick={() => {
                  setLogo(null);
                  if (logoInput.current) logoInput.current.value = '';
                }}
              >
                {T.logo.remove}
              </button>
            </p>
          )}
        </div>
      </fieldset>

      {/* Ausgabe */}
      <section className={card} aria-labelledby="ei-output-heading">
        <h3 id="ei-output-heading" className={legend}>
          {T.output.heading}
        </h3>
        <p className="mt-1 text-xs text-slate-500">{T.output.intro}</p>

        {issues.length > 0 && (
          <div role="alert" data-testid="error-summary" className="mt-4 rounded-xl border border-red-500/40 bg-red-500/5 p-4">
            <p className="text-sm font-semibold text-red-300">{T.output.errorSummary}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-red-200">
              {issues.map((i, n) => (
                <li key={`${i.path}-${i.code}-${n}`}>
                  <a href={`#${fieldId(i.path)}`} className="underline underline-offset-2 hover:text-red-100">
                    {describeIssue(i, 'de')}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <button
              type="submit"
              disabled={busy !== null}
              aria-busy={busy === 'zugferd'}
              data-testid="download-zugferd"
              className="w-full rounded-xl px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg transition hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-60"
              style={{ background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)' }}
            >
              {busy === 'zugferd' ? T.output.busy : T.output.zugferd}
            </button>
            <p className="mt-2 text-[11px] text-slate-500">{T.output.zugferdHint}</p>
          </div>
          <div>
            <button
              type="button"
              disabled={busy !== null}
              aria-busy={busy === 'xrechnung-cii'}
              data-testid="download-xrechnung"
              onClick={() => void generate('xrechnung-cii')}
              className="w-full rounded-xl border border-slate-600 px-6 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-slate-400 disabled:cursor-wait disabled:opacity-60"
            >
              {busy === 'xrechnung-cii' ? T.output.busy : T.output.xrechnung}
            </button>
            <p className="mt-2 text-[11px] text-slate-500">{T.output.xrechnungHint}</p>
          </div>
        </div>
        <p aria-live="polite" className="mt-4 min-h-[1.25rem] text-xs" data-testid="status">
          {status === 'done' && <span className="text-emerald-300">{T.output.done}</span>}
          {status === 'error' && <span className="text-red-400">{T.output.generationError}</span>}
        </p>
      </section>
    </form>
  );
}
