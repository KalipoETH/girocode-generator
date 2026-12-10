/**
 * Alle neuen Texte der Entwickler-API an einer Stelle: Fehlertitel (problem+json),
 * zusätzliche Feldmeldungen, Magic-Link-E-Mail und die Bestätigungsseite.
 * Noch nicht redaktionell freigegeben (Entwurf Phase 1).
 *
 * Fehlertitel gibt es auf Deutsch und Englisch; für fr/es/it wird Englisch verwendet.
 * Die Meldungen zu einzelnen Feldern kommen – wo vorhanden – aus den bestehenden,
 * fünfsprachigen Texten (lib/einvoice/messages.ts, lib/epcMessages.ts).
 */

export type ProblemType =
  | 'invalid-json'
  | 'query-not-allowed'
  | 'unsupported-media-type'
  | 'payload-too-large'
  | 'validation'
  | 'logo'
  | 'unauthorized'
  | 'quota-exceeded'
  | 'insufficient-credits'
  | 'plain-requires-credits'
  | 'rate-limited'
  | 'not-found'
  | 'internal';

type Bi = { de: string; en: string };

export const PROBLEM_TITLES: Record<ProblemType, Bi> = {
  'invalid-json': {
    de: 'Der Request-Body ist kein gültiges JSON.',
    en: 'The request body is not valid JSON.',
  },
  'query-not-allowed': {
    de: 'Query-Parameter sind nicht erlaubt. Bitte alle Angaben im JSON-Body senden.',
    en: 'Query parameters are not allowed. Please send all data in the JSON body.',
  },
  'unsupported-media-type': {
    de: 'Bitte den Body als JSON mit „Content-Type: application/json“ senden.',
    en: 'Please send the body as JSON with “Content-Type: application/json”.',
  },
  'payload-too-large': {
    de: 'Der Request-Body ist größer als 2 MB.',
    en: 'The request body is larger than 2 MB.',
  },
  validation: {
    de: 'Die Angaben sind unvollständig oder ungültig.',
    en: 'The data is incomplete or invalid.',
  },
  logo: {
    de: 'Das Logo kann nicht verwendet werden.',
    en: 'The logo cannot be used.',
  },
  unauthorized: {
    de: 'Der API-Schlüssel fehlt oder ist ungültig.',
    en: 'The API key is missing or invalid.',
  },
  'quota-exceeded': {
    de: 'Das monatliche Kontingent für diesen Endpunkt ist aufgebraucht.',
    en: 'The monthly quota for this endpoint has been used up.',
  },
  'insufficient-credits': {
    de: 'Das Guthaben ist aufgebraucht.',
    en: 'Your credit balance has been used up.',
  },
  'plain-requires-credits': {
    de: 'Der GiroCode ohne Logo und Schriftzug („style“: „plain“) ist nur mit gekauftem Guthaben verfügbar.',
    en: 'The GiroCode without logo and caption (“style”: “plain”) is only available with purchased credits.',
  },
  'rate-limited': {
    de: 'Zu viele Anfragen. Bitte kurz warten und erneut versuchen.',
    en: 'Too many requests. Please wait a moment and try again.',
  },
  'not-found': {
    de: 'Diesen Endpunkt gibt es nicht.',
    en: 'This endpoint does not exist.',
  },
  internal: {
    de: 'Die Datei konnte wegen eines internen Fehlers nicht erzeugt werden. Bitte später erneut versuchen und bei Rückfragen die Request-ID angeben.',
    en: 'The file could not be created due to an internal error. Please try again later and quote the request ID if you contact us.',
  },
};

/** Zusatzhinweise (problem+json `detail`). */
export const PROBLEM_DETAILS = {
  quotaFree: {
    de: 'Das Gratis-Kontingent erneuert sich am Monatsersten (UTC). Mit Guthaben sind mehr Anfragen möglich.',
    en: 'The free quota renews on the first day of each month (UTC). More requests are possible with credits.',
  },
  quotaTest: {
    de: 'Testschlüssel haben dasselbe monatliche Kontingent wie das Gratis-Kontingent und verbrauchen nie Guthaben.',
    en: 'Test keys have the same monthly quota as the free tier and never use credits.',
  },
  credits: {
    de: 'Guthaben-Pakete gibt es bald auf girocodegenerator.com.',
    en: 'Credit packs will be available soon on girocodegenerator.com.',
  },
} satisfies Record<string, Bi>;

/** Meldungen für Befunde, die es nur in der API gibt (Schema-Prüfung, Logo, Anmeldung). */
export const ISSUE_TEXTS = {
  'invalid-type': {
    de: 'Falscher Datentyp oder nicht erlaubter Wert.',
    en: 'Wrong data type or value not allowed.',
  },
  'unknown-format': {
    de: 'Dieses Bildformat wird nicht unterstützt. Bitte PNG, JPEG oder WebP senden.',
    en: 'This image format is not supported. Please send PNG, JPEG or WebP.',
  },
  corrupt: {
    de: 'Die Bilddatei ist beschädigt oder kein gültiges Base64.',
    en: 'The image file is damaged or not valid Base64.',
  },
  'too-large': {
    de: 'Das Logo ist größer als 1 MB.',
    en: 'The logo is larger than 1 MB.',
  },
  'b2b-required': {
    de: 'Die API ist nur für Unternehmen. Bitte mit „b2b“: true bestätigen.',
    en: 'The API is for businesses only. Please confirm with “b2b”: true.',
  },
} satisfies Record<string, Bi>;

/** Feldnamen, die es nur in der API gibt. */
export const FIELD_LABELS: Record<string, Bi> = {
  format: { de: 'Format', en: 'Format' },
  kleinunternehmer: { de: 'Kleinunternehmer', en: 'Small business (§ 19 UStG)' },
  logo: { de: 'Logo', en: 'Logo' },
  'logo.data': { de: 'Logo', en: 'Logo' },
  'logo.contentType': { de: 'Logo – Dateityp', en: 'Logo – content type' },
  invoice: { de: 'Rechnung', en: 'Invoice' },
  output: { de: 'Ausgabe', en: 'Output' },
  style: { de: 'Stil', en: 'Style' },
  pngScale: { de: 'PNG-Skalierung', en: 'PNG scale' },
  email: { de: 'E-Mail-Adresse', en: 'Email address' },
  company: { de: 'Firma', en: 'Company' },
  country: { de: 'Land', en: 'Country' },
  vatId: { de: 'USt-IdNr.', en: 'VAT ID' },
  b2b: { de: 'Unternehmen', en: 'Business' },
  // GiroCode (Feldnamen wie im EPC-Fehler)
  name: { de: 'Empfängername', en: 'Payee name' },
  iban: { de: 'IBAN', en: 'IBAN' },
  bic: { de: 'BIC', en: 'BIC' },
  amount: { de: 'Betrag', en: 'Amount' },
  purpose: { de: 'Verwendungszweck', en: 'Payment reference' },
  info: { de: 'Hinweis an den Zahler', en: 'Note to payer' },
  payload: { de: 'GiroCode', en: 'GiroCode' },
};

/** Magic-Link-E-Mail (nur Deutsch, B2B Deutschland). */
export const SIGNUP_MAIL = {
  subject: 'Dein Zugang zur GiroCode-API',
  text: (link: string, minutes: number) =>
    [
      'Hallo,',
      '',
      'mit diesem Link bestätigst du deine E-Mail-Adresse und erhältst deine API-Schlüssel für die GiroCode- und E-Rechnungs-API:',
      '',
      link,
      '',
      `Der Link ist ${minutes} Minuten gültig und funktioniert nur einmal. Wenn du ihn nicht angefordert hast, ignoriere diese E-Mail einfach.`,
      '',
      'Viele Grüße',
      'girocodegenerator.com',
    ].join('\n'),
};

/** Antwort auf POST /v1/signup (immer gleich, damit keine Konten erraten werden können). */
export const SIGNUP_ACCEPTED = {
  de: 'Wenn die Angaben stimmen, ist ein Bestätigungslink unterwegs. Bitte das Postfach prüfen.',
  en: 'If the details are valid, a confirmation link is on its way. Please check your inbox.',
} satisfies Bi;

/** Bestätigungsseite des Magic Links (HTML, nur Deutsch). */
export const CONFIRM_PAGE = {
  title: 'API-Zugang bestätigen',
  intro: 'Mit dem Klick auf die Schaltfläche erhältst du einen neuen Live- und einen neuen Testschlüssel.',
  rotationNote: 'Bereits vorhandene Schlüssel deines Kontos funktionieren danach noch 24 Stunden.',
  button: 'Schlüssel erzeugen',
  doneTitle: 'Deine API-Schlüssel',
  doneIntro: 'Bitte kopiere die Schlüssel jetzt. Wir speichern nur eine Prüfsumme davon und können sie dir nicht noch einmal anzeigen.',
  liveLabel: 'Live-Schlüssel',
  testLabel: 'Testschlüssel (eigenes Kontingent, verbraucht nie Guthaben)',
  usage: 'Senden als HTTP-Header: Authorization: Bearer <Schlüssel>',
  docs: 'Zur Dokumentation',
  invalidTitle: 'Link ungültig oder abgelaufen',
  invalidText: 'Dieser Link wurde bereits verwendet oder ist abgelaufen. Bitte fordere einen neuen an.',
};
