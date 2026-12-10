/**
 * ENTWURF – alle Texte der neuen API-Dokumentation (DE) an einer Stelle, zur redaktionellen
 * Freigabe. Wird nur außerhalb der Produktion angezeigt (siehe page.tsx); live bleibt bis zur
 * Freigabe die bisherige Beta-Seite. Fehlertitel kommen aus lib/api/texts.ts (eine Quelle für
 * API-Antworten und Doku).
 */

export const DOCS_META = {
  title: 'GiroCode- und E-Rechnungs-API – Dokumentation (Entwurf)',
  description:
    'REST-API für GiroCodes (EPC-QR-Codes), ZUGFeRD- und XRechnung-Dateien: Schlüssel, Gratis-Kontingent, Endpunkte, Beispiele und Fehlercodes.',
};

export const DOCS_DRAFT_NOTICE =
  'Entwurf – diese Seite und die API sind noch nicht veröffentlicht. Inhalte, Preise und Rechtstexte folgen vor dem Start.';

export const DOCS_INTRO = {
  h1: 'GiroCode- und E-Rechnungs-API',
  lead:
    'Mit der API erzeugst du GiroCodes im Design von girocodegenerator.com sowie E-Rechnungen als ZUGFeRD-PDF oder XRechnung – direkt aus deiner Software. Die Ergebnisse sind dieselben wie auf der Website: dieselbe Prüfung, dieselben Dateien, Byte für Byte.',
  facts: [
    { label: 'Basis-URL', value: 'https://api.girocodegenerator.com/v1' },
    { label: 'Format', value: 'JSON über HTTPS, nur POST mit Body (außer GET /usage)' },
    { label: 'Rechenzentrum', value: 'Frankfurt am Main (EU)' },
    { label: 'Beschreibung', value: 'OpenAPI 3.1 unter https://api.girocodegenerator.com/openapi.json' },
  ],
};

export const DOCS_ACCESS = {
  h2: 'Zugang und Schlüssel',
  paragraphs: [
    'Die API ist für Unternehmen gedacht. Für deinen Zugang brauchst du nur eine E-Mail-Adresse: Du bekommst einen Bestätigungslink, der 30 Minuten gültig ist. Nach dem Klick erhältst du einen Live- und einen Testschlüssel. Beide werden nur ein einziges Mal angezeigt – wir speichern sie ausschließlich als Prüfsumme und können sie nicht wiederherstellen.',
    'Ein neuer Bestätigungslink erzeugt neue Schlüssel. Die bisherigen Schlüssel funktionieren danach noch 24 Stunden, damit du sie ohne Ausfall austauschen kannst.',
    'Schlüssel mit „gcg_live_“ zählen auf dein Kontingent und später auf dein Guthaben. Schlüssel mit „gcg_test_“ haben ein eigenes Kontingent in gleicher Höhe und verbrauchen nie Guthaben.',
  ],
  signupLabel: 'Zugang anfordern',
  authLabel: 'Schlüssel mitsenden',
  authText: 'Jeder Aufruf außer der Anmeldung braucht den Schlüssel im Authorization-Header:',
  revokeText: 'Einen Schlüssel sperrst du sofort mit POST /v1/keys/revoke (mit genau diesem Schlüssel aufgerufen).',
};

export const DOCS_QUOTA = {
  h2: 'Gratis-Kontingent',
  intro: 'Jeden Kalendermonat (UTC) kostenlos enthalten, getrennt für Live- und Testschlüssel:',
  rows: [
    { what: 'GiroCodes (POST /v1/girocode)', free: '1.000' },
    { what: 'E-Rechnungen (POST /v1/einvoice)', free: '50' },
    { what: 'Prüfungen (POST /v1/einvoice/validate)', free: '500' },
  ],
  notes: [
    'Gezählt werden nur erfolgreiche Aufrufe. Fehlerhafte Anfragen kosten nichts.',
    'Jede Antwort enthält X-Quota-Limit und X-Quota-Remaining. Den aktuellen Stand liefert GET /v1/usage.',
    'Ohne Guthaben sind bis zu 30 Anfragen pro Minute möglich, mit Guthaben 300. Darüber antwortet die API mit 429 und Retry-After.',
    'GiroCodes ohne Logo und Schriftzug („style“: „plain“) und E-Rechnungen über das Gratis-Kontingent hinaus gibt es mit Guthaben-Paketen. Diese folgen in Kürze.',
  ],
};

export const DOCS_ENDPOINTS = {
  h2: 'Endpunkte',
  items: [
    {
      id: 'girocode',
      method: 'POST',
      path: '/v1/girocode',
      summary: 'GiroCode (EPC-QR-Code) erzeugen',
      text:
        'Liefert den EPC-Inhalt, ein SVG und ein PNG im Design der Website (Logo in der Mitte, Schriftzug „girocodegenerator.com“). Mit „Accept: image/png“ oder „Accept: image/svg+xml“ kommt direkt die Bilddatei zurück.',
      fields: [
        ['name', 'Pflicht', 'Empfängername, höchstens 70 Zeichen'],
        ['iban', 'Pflicht', 'IBAN des Empfängers, Leerzeichen erlaubt'],
        ['bic', 'optional', 'nur für IBANs außerhalb des EWR nötig'],
        ['amount', 'optional', 'Betrag in Euro mit Punkt, z. B. "12.34"'],
        ['purpose', 'optional', 'RF-Referenz oder Verwendungszweck, höchstens 140 Zeichen'],
        ['info', 'optional', 'Hinweis an den Zahler, höchstens 70 Zeichen'],
        ['output', 'optional', 'Auswahl aus "epc", "svg", "png" (Standard: alle)'],
        ['style', 'optional', '"branded" (Standard) oder "plain" (nur mit gekauftem Guthaben)'],
        ['pngScale', 'optional', '1 bis 8, Standard 4 (= 800 × 880 Pixel wie der Download auf der Website)'],
      ],
    },
    {
      id: 'einvoice',
      method: 'POST',
      path: '/v1/einvoice',
      summary: 'E-Rechnung erzeugen (ZUGFeRD oder XRechnung)',
      text:
        'Erzeugt aus dem Rechnungsobjekt ein ZUGFeRD-PDF (PDF/A-3 mit eingebetteter XML, Profil EN 16931) oder eine XRechnung (CII). Vorher wird die Rechnung genauso geprüft wie auf der Website. Ohne weiteren Header kommt die Datei direkt zurück (application/pdf bzw. application/xml); mit „Accept: application/json“ erhältst du PDF (Base64) und XML in einem JSON-Objekt.',
      fields: [
        ['format', 'Pflicht', '"zugferd" oder "xrechnung"'],
        ['invoice', 'Pflicht', 'Rechnung: Nummer, Datum, Verkäufer, Käufer, Positionen, Zahlung – Aufbau siehe /openapi.json'],
        ['kleinunternehmer', 'optional', 'true für Rechnungen nach § 19 UStG'],
        ['logo', 'optional', 'nur ZUGFeRD: PNG, JPEG oder WebP als Base64, höchstens 1 MB'],
      ],
    },
    {
      id: 'validate',
      method: 'POST',
      path: '/v1/einvoice/validate',
      summary: 'Rechnung nur prüfen',
      text:
        'Prüft das Rechnungsobjekt mit denselben Regeln wie /v1/einvoice, ohne eine Datei zu erzeugen. Antwort: „valid“ und eine Liste von Hinweisen mit Feldpfad, Code und Meldung.',
      fields: [
        ['format', 'Pflicht', '"zugferd" oder "xrechnung" (XRechnung verlangt zusätzlich die Leitweg-ID)'],
        ['invoice', 'Pflicht', 'wie bei /v1/einvoice'],
        ['kleinunternehmer', 'optional', 'wie bei /v1/einvoice'],
      ],
    },
    {
      id: 'usage',
      method: 'GET',
      path: '/v1/usage',
      summary: 'Verbrauch und Guthaben abfragen',
      text: 'Liefert den Verbrauch im laufenden Monat, die Grenzen, den Zeitpunkt der Rücksetzung und das Guthaben. Zählt nicht auf das Kontingent.',
      fields: [],
    },
  ],
};

export const DOCS_ERRORS = {
  h2: 'Fehler',
  intro:
    'Fehler kommen als „application/problem+json“ (RFC 9457) mit „type“, „title“, „status“ und „requestId“. Bei ungültigen Angaben enthält „issues“ eine Liste mit Feldpfad (z. B. „invoice.lines[1].quantity“), Code und Meldung. Die Sprache folgt dem Header Accept-Language (Deutsch oder Englisch). Bitte gib bei Rückfragen die requestId an.',
  /** Zusätzliche Erklärung je Fehlertyp; der Titel kommt aus lib/api/texts.ts. */
  explain: {
    'invalid-json': 'Der Body ließ sich nicht als JSON lesen. Die API nennt bewusst keine Stelle, damit keine Inhalte zurückgespiegelt werden.',
    'query-not-allowed': 'Rechnungs- und Zahlungsdaten gehören nicht in URLs, weil URLs in Proxys und Protokollen landen können. Deshalb lehnt die API jeden Query-Parameter ab.',
    'unsupported-media-type': 'Die API nimmt nur JSON entgegen.',
    'payload-too-large': 'Der Body darf höchstens 2 MB groß sein.',
    validation: 'Mindestens eine Angabe fehlt oder ist ungültig. Details stehen in „issues“.',
    logo: 'Das Logo ließ sich nicht verarbeiten (Format, Größe oder beschädigte Datei).',
    unauthorized: 'Der Schlüssel fehlt, ist falsch geschrieben, gesperrt oder abgelaufen.',
    'quota-exceeded': 'Das Gratis-Kontingent dieses Monats ist aufgebraucht.',
    'insufficient-credits': 'Das Gratis-Kontingent ist aufgebraucht und es ist kein Guthaben mehr vorhanden.',
    'plain-requires-credits': '„style“: „plain“ setzt gekauftes Guthaben voraus. Mit „branded“ funktioniert der Aufruf sofort.',
    'rate-limited': 'Zu viele Anfragen in kurzer Zeit. Retry-After nennt die Wartezeit in Sekunden.',
    'not-found': 'Diesen Pfad gibt es nicht. Alle Endpunkte beginnen mit /v1/.',
    internal: 'Ein Fehler auf unserer Seite. Die Anfrage zählt nicht auf das Kontingent.',
  } as Record<string, string>,
  statusLabel: 'HTTP-Status',
};

export const DOCS_PRIVACY = {
  h2: 'Datenschutz',
  paragraphs: [
    'Rechnungs- und Zahlungsdaten werden ausschließlich im Arbeitsspeicher verarbeitet und nach der Antwort verworfen. Wir speichern sie nicht, protokollieren sie nicht und werten sie nicht aus.',
    'Pro Anfrage protokollieren wir nur: Zeitpunkt, Endpunkt, Status, Dauer, Fehlertyp, die ersten Zeichen des Schlüssels und eine zufällige Request-ID. Für dein Konto speichern wir E-Mail-Adresse, Firmenname, Land, optional die USt-IdNr. sowie die Zähler für Kontingent und Guthaben.',
    'Die Verarbeitung findet in Frankfurt am Main statt.',
  ],
};

export const DOCS_EXAMPLES = {
  h2: 'Beispiele',
  signup: `curl https://api.girocodegenerator.com/v1/signup \\
  -H "Content-Type: application/json" \\
  -d '{"email":"dev@firma.example","company":"Firma GmbH","country":"DE","b2b":true}'`,
  auth: 'Authorization: Bearer gcg_live_…',
  girocode: `curl https://api.girocodegenerator.com/v1/girocode \\
  -H "Authorization: Bearer $GCG_KEY" \\
  -H "Content-Type: application/json" \\
  -H "Accept: image/png" \\
  -d '{"name":"Max Mustermann","iban":"DE89370400440532013000","amount":"12.34","purpose":"Rechnung 2026-001"}' \\
  -o girocode.png`,
  einvoice: `curl https://api.girocodegenerator.com/v1/einvoice \\
  -H "Authorization: Bearer $GCG_KEY" \\
  -H "Content-Type: application/json" \\
  -d @rechnung.json -o rechnung.pdf`,
  errorExample: `{
  "type": "https://girocodegenerator.com/api-docs#fehler-validation",
  "title": "Die Angaben sind unvollständig oder ungültig.",
  "status": 422,
  "requestId": "6a7366ea-8c6b-4f90-92db-5b57b777d94a",
  "issues": [
    { "path": "iban", "code": "invalid_checksum", "country": "DE",
      "message": "IBAN ist ungültig (Mod-97-Prüfung fehlgeschlagen)." }
  ]
}`,
};
