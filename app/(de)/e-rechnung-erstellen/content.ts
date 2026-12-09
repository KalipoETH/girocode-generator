/**
 * Alle Texte der Seite /e-rechnung-erstellen an einer Stelle (Landingpage und Formular),
 * damit sie sich in einem Durchgang gegenlesen lassen. Keine Logik, nur Text und Listen.
 *
 * Absätze sind Listen aus Textstücken; ein Objekt mit `href` wird als Link gesetzt.
 */
import type { UnitCode } from '@/lib/einvoice/model';

export type Inline = string | { text: string; href: string };
export type Paragraph = Inline[];

export interface ContentSection {
  id: string;
  heading: string;
  paragraphs?: Paragraph[];
  bullets?: Paragraph[];
  /** Absätze nach der Liste */
  after?: Paragraph[];
}

export const PATH = '/e-rechnung-erstellen';

export const meta = {
  title: 'E-Rechnung kostenlos erstellen – ZUGFeRD & XRechnung',
  description:
    'E-Rechnung online erstellen: ZUGFeRD-PDF mit GiroCode oder XRechnung (XML) direkt im Browser, kostenlos und ohne Anmeldung. Deine Rechnungsdaten werden nicht an uns übertragen.',
  keywords: [
    'e-rechnung erstellen',
    'e-rechnung kostenlos erstellen',
    'zugferd rechnung erstellen',
    'xrechnung erstellen',
    'e-rechnung generator',
    'zugferd pdf erstellen kostenlos',
  ],
};

export const hero = {
  breadcrumbHome: 'Startseite',
  breadcrumb: 'E-Rechnung erstellen',
  badge: 'Kostenlos · Ohne Anmeldung · Läuft in deinem Browser',
  h1: 'E-Rechnung kostenlos erstellen – ZUGFeRD & XRechnung',
  intro:
    'Fülle das Formular aus und lade deine Rechnung als ZUGFeRD-PDF mit GiroCode für schnelle Zahlung oder als XRechnung (XML) herunter. Die Datei entsteht in deinem Browser. Deine Rechnungsdaten werden nicht an uns übertragen.',
  toForm: 'Zum Formular',
  toInfo: 'Was ist eine E-Rechnung?',
};

export const sections: ContentSection[] = [
  {
    id: 'was-ist-eine-e-rechnung',
    heading: 'Was ist eine E-Rechnung?',
    paragraphs: [
      [
        'Eine E-Rechnung ist eine Rechnung in einem strukturierten Datenformat nach der europäischen Norm EN 16931. Eine Software kann sie ohne Abtippen einlesen: Rechnungsnummer, Beträge, Steuersätze und Bankverbindung stehen an fest definierten Stellen.',
      ],
      [
        'Ein gewöhnliches PDF, ein Scan oder ein Foto ist seit dem 1. Januar 2025 keine E-Rechnung im Sinne des Umsatzsteuergesetzes mehr, sondern eine „sonstige Rechnung“. Solche Rechnungen bleiben in vielen Fällen erlaubt, mehr dazu steht unten im Abschnitt zu den Fristen.',
      ],
    ],
  },
  {
    id: 'zugferd-oder-xrechnung',
    heading: 'ZUGFeRD oder XRechnung, was brauche ich?',
    paragraphs: [['Beide Formate enthalten dieselben Rechnungsdaten. Sie unterscheiden sich darin, wie die Datei aussieht.']],
    bullets: [
      [
        'ZUGFeRD ist ein PDF, in das die Rechnungsdaten zusätzlich als XML-Datei eingebettet sind. Dein Kunde kann die Rechnung wie gewohnt öffnen und lesen, seine Buchhaltungssoftware liest den Datensatz aus. Für Rechnungen an andere Unternehmen ist das meist die bequemste Wahl. Wir erzeugen ZUGFeRD im Profil EN 16931. Unter den Zahlungsangaben steht ein GiroCode, den dein Kunde mit der Banking-App scannen kann.',
      ],
      [
        'XRechnung ist eine reine XML-Datei ohne sichtbares Rechnungsbild. Dieses Format verlangen vor allem öffentliche Auftraggeber wie Bund, Länder und Kommunen. Dafür brauchst du in der Regel eine Leitweg-ID, die du von deinem Auftraggeber bekommst.',
      ],
    ],
    after: [
      [
        'Als Faustregel: Für Unternehmenskunden nimmst du ZUGFeRD, für Behörden XRechnung. Wenn dein Kunde ein bestimmtes Format verlangt, gilt dessen Vorgabe.',
      ],
      [
        'Öffentliche Auftraggeber nehmen Rechnungen oft nur über ein eigenes Portal an. Das Hochladen dort übernimmst du selbst, wir übermitteln nichts.',
      ],
    ],
  },
  {
    id: 'wer-muss-ab-wann',
    heading: 'Wer muss ab wann E-Rechnungen ausstellen?',
    paragraphs: [
      ['Die Pflicht betrifft Rechnungen zwischen Unternehmen im Inland. Sie wird in Stufen eingeführt:'],
    ],
    bullets: [
      ['Seit dem 1. Januar 2025 müssen alle Unternehmen E-Rechnungen empfangen können. Ein E-Mail-Postfach genügt dafür.'],
      ['Ab dem 1. Januar 2027 müssen Unternehmen mit einem Vorjahresumsatz über 800.000 € E-Rechnungen ausstellen.'],
      ['Ab dem 1. Januar 2028 gilt die Pflicht zur Ausstellung für alle Unternehmen.'],
    ],
  },
  {
    id: 'ausnahmen',
    heading: 'Ausnahmen von der Ausstellungspflicht',
    paragraphs: [['Keine E-Rechnung ausstellen müssen unter anderem:']],
    bullets: [
      ['Kleinunternehmer nach § 19 UStG'],
      ['Kleinbetragsrechnungen bis 250 €'],
      ['Rechnungen an Privatkunden'],
    ],
    after: [
      [
        'Wenn du Kleinunternehmer bist, musst du also keine E-Rechnung ausstellen, auch nach 2028 nicht. Empfangen können musst du sie trotzdem. Du darfst freiwillig E-Rechnungen schreiben, zum Beispiel weil ein Kunde danach fragt. Dafür gibt es im Formular den Steuermodus „Kleinunternehmer“.',
      ],
      [
        'Die Hintergründe und Quellen haben wir im Ratgeber ',
        { text: 'E-Rechnungspflicht 2025–2028', href: '/wissen/rechnung#e-rechnungspflicht' },
        ' zusammengestellt.',
      ],
    ],
  },
  {
    id: 'datenschutz',
    heading: 'Deine Daten bleiben in deinem Browser',
    paragraphs: [
      [
        'Die Rechnung wird vollständig auf deinem Gerät erzeugt. Namen, Adressen, IBAN, Beträge und dein Logo werden nicht an unseren Server gesendet und nicht bei uns gespeichert.',
      ],
      [
        'Wir speichern die Eingaben auch nicht in deinem Browser. Wenn du die Seite neu lädst oder schließt, ist das Formular leer. Lade deine Datei also herunter, bevor du die Seite verlässt.',
      ],
      [
        'Für unsere Statistik zählen wir, dass eine Datei erzeugt wurde, in welchem Format, in welchem Steuermodus und ob die Rechnung eine, zwei bis fünf oder mehr Positionen hatte. Wir zählen auch, wenn die Prüfung vor dem Download fehlschlägt, ebenfalls nur mit Format und Steuermodus. Welche Angabe gefehlt hat und alle Inhalte der Rechnung sind darin nicht enthalten.',
      ],
    ],
  },
  {
    id: 'was-wir-pruefen',
    heading: 'Was wir prüfen und was nicht',
    paragraphs: [
      [
        'Wir erzeugen Dateien nach dem technischen Standard und prüfen das Format und die Pflichtangaben. Die steuerliche Richtigkeit prüfen wir nicht, zum Beispiel ob der gewählte Steuersatz für deine Leistung stimmt. Im Zweifel frag deine Steuerberatung.',
      ],
      [
        'Die Archivierung bleibt deine Aufgabe. E-Rechnungen musst du im Originalformat und unveränderbar aufbewahren. Was das bedeutet, erklären wir im ',
        { text: 'GoBD-Ratgeber', href: '/wissen/gobd' },
        '.',
      ],
      ['Wir übermitteln nichts an Behördenportale oder an das Finanzamt. Den Versand an deinen Kunden übernimmst du selbst.'],
      [
        'Der Generator deckt einfache Rechnungen in Euro ab: Regelbesteuerung mit 19 % oder 7 % und Kleinunternehmer nach § 19 UStG. Gutschriften, Rabatte, Skonto als eigenes Datenfeld, Reverse-Charge und Lieferungen ins Ausland ohne Umsatzsteuer kann er nicht.',
      ],
    ],
  },
  {
    id: 'fuer-vielschreiber',
    heading: 'Du schreibst regelmäßig Rechnungen?',
    paragraphs: [
      [
        'Dieses Formular ist für die gelegentliche Rechnung gedacht. Es merkt sich nichts: keine Kunden, keine fortlaufenden Rechnungsnummern, kein Archiv. Wenn du jeden Monat mehrere Rechnungen schreibst, sparst du mit einer Buchhaltungssoftware Zeit, weil sie genau diese Dinge übernimmt.',
      ],
      [
        'Welche Programme E-Rechnungen und den GiroCode unterstützen, steht in unserem ',
        { text: 'Vergleich der Buchhaltungssoftware', href: '/wissen/girocode-buchhaltungssoftware?src=erechnung' },
        '.',
      ],
    ],
  },
];

export const faq = {
  heading: 'Häufige Fragen zur E-Rechnung',
  items: [
    {
      q: 'Ist der E-Rechnungs-Generator wirklich kostenlos?',
      a: 'Ja. Du brauchst kein Konto und es gibt keine Begrenzung der Anzahl. Unter dem GiroCode steht klein ‚girocodegenerator.com‘, sonst trägt die Rechnung kein Branding.',
    },
    {
      q: 'Muss ich als Kleinunternehmer E-Rechnungen ausstellen?',
      a: 'Nein. Kleinunternehmer nach § 19 UStG sind von der Pflicht zur Ausstellung ausgenommen, auch nach 2028. Du musst E-Rechnungen aber empfangen können, dafür genügt ein E-Mail-Postfach. Freiwillig ausstellen darfst du sie.',
    },
    {
      q: 'Darf ich weiterhin ein normales PDF verschicken?',
      a: 'Solange für dich noch keine Pflicht zur Ausstellung gilt, ja, in dieser Übergangszeit aber nur mit Zustimmung des Empfängers. Eine Papierrechnung darfst du in der Übergangszeit auch ohne Zustimmung schicken. Bei Rechnungen an Privatkunden und bei Kleinbetragsrechnungen bis 250 € bleibt das PDF erlaubt. Ein ZUGFeRD-PDF kannst du in jedem Fall verschicken: Es sieht aus wie ein normales PDF und enthält zusätzlich den Datensatz.',
    },
    {
      q: 'Was ist eine Leitweg-ID?',
      a: 'Mit der Leitweg-ID ordnet ein öffentlicher Auftraggeber eine eingehende Rechnung der richtigen Stelle zu. Du bekommst sie von deinem Auftraggeber, meist steht sie im Auftrag oder in der Bestellung. Sie sieht zum Beispiel so aus: 04011000-1234512345-06. Für Rechnungen an Unternehmen brauchst du keine Leitweg-ID.',
    },
    {
      q: 'Wie verschicke ich die E-Rechnung?',
      a: 'An Unternehmen in der Regel als Anhang einer E-Mail. Öffentliche Auftraggeber nennen dir den Weg, oft ist es ein Rechnungsportal. Den Versand übernimmst du selbst, wir übermitteln nichts.',
    },
    {
      q: 'Werden meine Rechnungsdaten gespeichert?',
      a: 'Nein. Die Datei entsteht in deinem Browser. Wir speichern die Eingaben weder auf unserem Server noch in deinem Browser. Nach dem Neuladen der Seite ist das Formular leer.',
    },
    {
      q: 'Ist auf der E-Rechnung ein GiroCode?',
      a: 'Ja, auf dem ZUGFeRD-PDF. Unter den Zahlungsangaben steht automatisch ein GiroCode mit Empfänger, IBAN, Rechnungsbetrag und Verwendungszweck. Dein Kunde scannt ihn mit der Banking-App und muss nichts abtippen. Die XRechnung ist eine reine XML-Datei ohne Rechnungsbild und enthält deshalb keinen QR-Code. Passen die Angaben nicht in einen GiroCode, zum Beispiel ein Verwendungszweck mit mehr als 140 Zeichen, entsteht das PDF ohne Code.',
    },
    {
      q: 'Wie sicher ist, dass die Datei angenommen wird?',
      a: 'Wir prüfen jede Änderung am Generator automatisch mit frei verfügbaren Prüfwerkzeugen für XRechnung, ZUGFeRD und PDF/A-3. Eine Garantie, dass jedes Empfängersystem die Datei annimmt, können wir trotzdem nicht geben. Wenn dein Kunde eine Datei ablehnt, schreib uns bitte.',
    },
  ],
};

export const related = {
  heading: 'Verwandte Seiten',
  links: [
    { href: '/rechnungs-editor', label: 'Rechnungs-Editor', desc: 'PDF-Rechnung ohne E-Rechnungs-Datensatz' },
    { href: '/wissen/rechnung', label: 'Pflichtangaben nach § 14 UStG', desc: 'Leitfaden mit E-Rechnungspflicht' },
    { href: '/kleinunternehmer-rechnung', label: 'Kleinunternehmer-Rechnung', desc: '§ 19 UStG' },
    { href: '/wissen/gobd', label: 'GoBD', desc: 'Rechnungen richtig aufbewahren' },
    { href: '/wissen/girocode-buchhaltungssoftware?src=erechnung', label: 'Buchhaltungssoftware', desc: 'Ehrlicher Vergleich' },
    { href: '/kontakt', label: 'Kontakt', desc: 'Datei wurde abgelehnt? Schreib uns' },
  ],
};

/** Texte des Formulars */
export const form = {
  heading: 'Rechnung ausfüllen',
  requiredNote: 'Felder mit * sind Pflichtangaben.',
  xrBadge: 'Pflicht für XRechnung',
  optional: 'optional',

  seller: {
    heading: 'Rechnungssteller',
    intro: 'Das bist du oder dein Unternehmen.',
    name: 'Name oder Firma',
    line1: 'Straße und Hausnummer',
    line2: 'Adresszusatz',
    postcode: 'PLZ',
    city: 'Ort',
    country: 'Land',
    vatId: 'USt-IdNr.',
    vatIdPlaceholder: 'DE123456789',
    taxNumber: 'Steuernummer',
    taxNumberPlaceholder: '12/345/67890',
    taxHint: 'Mindestens eine der beiden Angaben ist Pflicht: USt-IdNr. oder Steuernummer.',
    identifier: 'Eigene Kennung',
    identifierHint: 'Zum Beispiel deine Lieferantennummer beim Kunden. Kann meist leer bleiben.',
    email: 'E-Mail-Adresse für Rechnungen',
    contactHeading: 'Kontakt für Rückfragen',
    contactName: 'Ansprechpartner',
    contactPhone: 'Telefon',
    contactEmail: 'E-Mail des Ansprechpartners',
  },

  buyer: {
    heading: 'Rechnungsempfänger',
    intro: 'Dein Kunde.',
    name: 'Name oder Firma',
    line1: 'Straße und Hausnummer',
    line2: 'Adresszusatz',
    postcode: 'PLZ',
    city: 'Ort',
    country: 'Land',
    vatId: 'USt-IdNr.',
    email: 'E-Mail-Adresse für Rechnungen',
    foreignNotice:
      'Für Unternehmenskunden im Ausland gelten oft besondere Regeln (z. B. Reverse Charge). Dieser Generator bildet sie nicht ab. Im Zweifel frag deine Steuerberatung.',
    reference: 'Käuferreferenz / Leitweg-ID',
    referenceHelp:
      'Bei öffentlichen Auftraggebern trägst du hier die Leitweg-ID ein. Du bekommst sie vom Auftraggeber, meist steht sie im Auftrag (Beispiel: 04011000-1234512345-06). Bei Unternehmenskunden kannst du eine Bestellnummer oder eine Referenz des Kunden eintragen.',
  },

  details: {
    heading: 'Rechnungsdaten',
    number: 'Rechnungsnummer',
    numberPlaceholder: 'RE-2027-001',
    issueDate: 'Rechnungsdatum',
    deliveryLegend: 'Leistung erbracht',
    deliveryDateOption: 'an einem Tag',
    deliveryPeriodOption: 'in einem Zeitraum',
    deliveryDate: 'Leistungsdatum',
    periodStart: 'Leistungszeitraum von',
    periodEnd: 'Leistungszeitraum bis',
    dueDate: 'Fälligkeitsdatum',
    paymentTerms: 'Zahlungsbedingungen',
    paymentTermsPlaceholder: 'Zahlbar innerhalb von 14 Tagen ohne Abzug.',
    dueHint: 'Mindestens eine der beiden Angaben ist Pflicht: Fälligkeitsdatum oder Zahlungsbedingungen.',
  },

  vatMode: {
    heading: 'Steuermodus',
    standard: 'Regelbesteuerung',
    standardHint: 'Du weist Umsatzsteuer aus. Den Satz wählst du je Position: 19 % oder 7 %.',
    kleinunternehmer: 'Kleinunternehmer nach § 19 UStG',
    kleinunternehmerHint: 'Du weist keine Umsatzsteuer aus.',
    exemptionNotice: 'Auf der Rechnung steht automatisch dieser Hinweis:',
  },

  lines: {
    heading: 'Positionen',
    position: 'Position',
    name: 'Bezeichnung',
    description: 'Beschreibung',
    quantity: 'Menge',
    unit: 'Einheit',
    unitPrice: 'Einzelpreis netto (€)',
    unitPriceKleinunternehmer: 'Einzelpreis (€)',
    vatRate: 'Steuersatz',
    amount: 'Betrag',
    add: 'Position hinzufügen',
    remove: 'Position entfernen',
    numberHint: 'Zahlen mit Komma eingeben, zum Beispiel 2,5 oder 1.234,56.',
    sumNet: 'Summe netto',
    sumVat: 'USt {rate} % auf {basis}',
    sumVatExempt: 'Umsatzsteuer (befreit)',
    sumTotal: 'Rechnungsbetrag',
    sumIncomplete: 'Die Summen erscheinen, sobald Menge und Einzelpreis ausgefüllt sind.',
  },

  payment: {
    heading: 'Zahlung',
    iban: 'IBAN',
    bic: 'BIC',
    accountName: 'Kontoinhaber',
    remittance: 'Verwendungszweck',
    remittanceHint: 'Bleibt das Feld leer, wird die Rechnungsnummer eingesetzt.',
  },

  logo: {
    heading: 'Logo',
    label: 'Logo-Datei (PNG oder JPEG)',
    hint: 'Erscheint oben links im PDF. Höchstens 1 MB. In der XRechnung gibt es weder Logo noch GiroCode.',
    remove: 'Logo entfernen',
    loaded: '{name} ({width} × {height} px)',
    errors: {
      'unknown-format': 'Dieses Dateiformat können wir nicht verwenden. Bitte speichere dein Logo als PNG oder JPEG.',
      'cmyk-jpeg':
        'Dieses JPEG ist im Druckfarbraum CMYK gespeichert, damit wäre das PDF nicht normgerecht. Bitte speichere das Logo als RGB-JPEG oder als PNG.',
      corrupt: 'Die Datei lässt sich nicht lesen. Bitte versuche es mit einer anderen Datei.',
      'too-large': 'Die Datei ist größer als 1 MB. Bitte verkleinere das Logo, 800 Pixel Breite reichen aus.',
    },
  },

  output: {
    heading: 'Ausgabe',
    intro: 'Beide Dateien entstehen in deinem Browser. Es wird nichts hochgeladen.',
    zugferd: 'ZUGFeRD-PDF herunterladen',
    zugferdHint: 'PDF mit eingebettetem Datensatz und GiroCode, für Unternehmenskunden.',
    xrechnung: 'XRechnung (XML) herunterladen',
    xrechnungHint: 'Reine XML-Datei, für öffentliche Auftraggeber. Braucht zusätzlich die markierten Felder.',
    busy: 'Datei wird erzeugt …',
    done: 'Die Datei wurde erzeugt. Du findest sie in deinem Download-Ordner.',
    errorSummary: 'Bitte prüfe diese Angaben, dann kannst du die Datei herunterladen:',
    generationError: 'Die Datei konnte nicht erzeugt werden. Bitte lade die Seite neu und versuche es noch einmal.',
  },
};

export const UNIT_LABELS: Record<UnitCode, string> = {
  C62: 'Stück',
  HUR: 'Stunde',
  DAY: 'Tag',
  MON: 'Monat',
  LS: 'pauschal',
  KMT: 'Kilometer',
  KGM: 'Kilogramm',
  MTR: 'Meter',
  MTK: 'Quadratmeter',
  LTR: 'Liter',
};

/** Auswahlliste Land (ISO 3166-1 alpha-2): EU, EWR, Schweiz und Vereinigtes Königreich. */
export const COUNTRIES: readonly (readonly [code: string, name: string])[] = [
  ['DE', 'Deutschland'],
  ['AT', 'Österreich'],
  ['CH', 'Schweiz'],
  ['BE', 'Belgien'],
  ['BG', 'Bulgarien'],
  ['DK', 'Dänemark'],
  ['EE', 'Estland'],
  ['FI', 'Finnland'],
  ['FR', 'Frankreich'],
  ['GR', 'Griechenland'],
  ['IE', 'Irland'],
  ['IS', 'Island'],
  ['IT', 'Italien'],
  ['HR', 'Kroatien'],
  ['LV', 'Lettland'],
  ['LI', 'Liechtenstein'],
  ['LT', 'Litauen'],
  ['LU', 'Luxemburg'],
  ['MT', 'Malta'],
  ['NL', 'Niederlande'],
  ['NO', 'Norwegen'],
  ['PL', 'Polen'],
  ['PT', 'Portugal'],
  ['RO', 'Rumänien'],
  ['SE', 'Schweden'],
  ['SK', 'Slowakei'],
  ['SI', 'Slowenien'],
  ['ES', 'Spanien'],
  ['CZ', 'Tschechien'],
  ['HU', 'Ungarn'],
  ['GB', 'Vereinigtes Königreich'],
  ['CY', 'Zypern'],
];
