/**
 * Meldungstexte der Vorvalidierung in den fünf Sprachen der Website.
 * `describeIssue` macht aus einem maschinenlesbaren Befund (validate.ts) einen Satz
 * für das Formular, z. B. „Position 2 – Menge: Bitte eine Zahl größer als 0 eingeben.“
 * Die Texte sind neu und noch nicht redaktionell freigegeben.
 */
import type { EInvoiceIssue } from './validate';

export const EINVOICE_LOCALES = ['de', 'en', 'fr', 'es', 'it'] as const;
export type EInvoiceLocale = (typeof EINVOICE_LOCALES)[number];

type Texts = Record<EInvoiceLocale, string>;

const CODE: Record<EInvoiceIssue['code'], Texts> = {
  required: {
    de: 'Diese Angabe fehlt.',
    en: 'This field is required.',
    fr: 'Cette information est obligatoire.',
    es: 'Este dato es obligatorio.',
    it: 'Questo dato è obbligatorio.',
  },
  format: {
    de: 'Bitte eine gültige Zahl größer als 0 eingeben.',
    en: 'Please enter a valid number greater than 0.',
    fr: 'Veuillez saisir un nombre valide supérieur à 0.',
    es: 'Introduce un número válido mayor que 0.',
    it: 'Inserisci un numero valido maggiore di 0.',
  },
  country: {
    de: 'Bitte ein gültiges Länderkürzel wie DE oder AT angeben.',
    en: 'Please enter a valid country code such as DE or AT.',
    fr: 'Veuillez indiquer un code pays valide, par exemple DE ou AT.',
    es: 'Indica un código de país válido, por ejemplo DE o AT.',
    it: 'Indica un codice paese valido, ad esempio DE o AT.',
  },
  rate: {
    de: 'Bitte einen gültigen Steuersatz eingeben, z. B. 19 oder 7.',
    en: 'Please enter a valid VAT rate, e.g. 19 or 7.',
    fr: 'Veuillez saisir un taux de TVA valide, par exemple 19 ou 7.',
    es: 'Introduce un tipo de IVA válido, por ejemplo 19 o 7.',
    it: "Inserisci un'aliquota IVA valida, ad esempio 19 o 7.",
  },
  date: {
    de: 'Bitte ein gültiges Datum eingeben.',
    en: 'Please enter a valid date.',
    fr: 'Veuillez saisir une date valide.',
    es: 'Introduce una fecha válida.',
    it: 'Inserisci una data valida.',
  },
  iban: {
    de: 'Die IBAN ist ungültig.',
    en: 'The IBAN is invalid.',
    fr: "L'IBAN n'est pas valide.",
    es: 'El IBAN no es válido.',
    it: "L'IBAN non è valido.",
  },
  bic: {
    de: 'Der BIC ist ungültig (8 oder 11 Zeichen).',
    en: 'The BIC is invalid (8 or 11 characters).',
    fr: "Le BIC n'est pas valide (8 ou 11 caractères).",
    es: 'El BIC no es válido (8 u 11 caracteres).',
    it: 'Il BIC non è valido (8 o 11 caratteri).',
  },
  unit: {
    de: 'Bitte eine Einheit aus der Liste wählen.',
    en: 'Please choose a unit from the list.',
    fr: 'Veuillez choisir une unité dans la liste.',
    es: 'Elige una unidad de la lista.',
    it: "Scegli un'unità dall'elenco.",
  },
  'vat-category-rate': {
    de: 'Steuersatz und Steuerart passen nicht zusammen: Regelbesteuerung braucht einen Satz über 0 %, steuerbefreit und 0 % brauchen den Satz 0.',
    en: 'VAT rate and VAT type do not match: standard-rated lines need a rate above 0 %, exempt and zero-rated lines need 0.',
    fr: 'Le taux et le type de TVA ne correspondent pas : le régime normal exige un taux supérieur à 0 %, les lignes exonérées ou à taux zéro exigent 0.',
    es: 'El tipo de IVA y la categoría no coinciden: el régimen general necesita un tipo superior al 0 %, las líneas exentas o a tipo cero necesitan 0.',
    it: "Aliquota e tipo di IVA non corrispondono: il regime ordinario richiede un'aliquota superiore allo 0 %, le righe esenti o ad aliquota zero richiedono 0.",
  },
  'seller-tax-id': {
    de: 'Bitte die USt-IdNr. oder die Steuernummer des Rechnungsstellers angeben.',
    en: "Please enter the seller's VAT ID or tax number.",
    fr: "Veuillez indiquer le numéro de TVA ou le numéro fiscal de l'émetteur.",
    es: 'Indica el NIF-IVA o el número fiscal del emisor.',
    it: "Indica la partita IVA o il codice fiscale dell'emittente.",
  },
  'seller-identifier': {
    de: 'Bitte die USt-IdNr., die Steuernummer oder eine andere Kennung des Rechnungsstellers angeben.',
    en: "Please enter the seller's VAT ID, tax number or another identifier.",
    fr: "Veuillez indiquer le numéro de TVA, le numéro fiscal ou un autre identifiant de l'émetteur.",
    es: 'Indica el NIF-IVA, el número fiscal u otro identificador del emisor.',
    it: "Indica la partita IVA, il codice fiscale o un altro identificativo dell'emittente.",
  },
  'payment-terms-or-due-date': {
    de: 'Bitte ein Fälligkeitsdatum oder Zahlungsbedingungen angeben.',
    en: 'Please enter a due date or payment terms.',
    fr: "Veuillez indiquer une date d'échéance ou des conditions de paiement.",
    es: 'Indica una fecha de vencimiento o unas condiciones de pago.',
    it: 'Indica una data di scadenza o le condizioni di pagamento.',
  },
  'no-lines': {
    de: 'Die Rechnung braucht mindestens eine Position.',
    en: 'The invoice needs at least one line item.',
    fr: 'La facture doit contenir au moins une ligne.',
    es: 'La factura necesita al menos una línea.',
    it: 'La fattura deve contenere almeno una riga.',
  },
  email: {
    de: 'Bitte eine gültige E-Mail-Adresse eingeben.',
    en: 'Please enter a valid email address.',
    fr: 'Veuillez saisir une adresse e-mail valide.',
    es: 'Introduce una dirección de correo electrónico válida.',
    it: 'Inserisci un indirizzo e-mail valido.',
  },
  'vat-id': {
    de: 'Die USt-IdNr. muss mit dem Länderkürzel beginnen, zum Beispiel DE123456789.',
    en: 'The VAT ID must start with the country code, for example DE123456789.',
    fr: 'Le numéro de TVA doit commencer par le code pays, par exemple DE123456789.',
    es: 'El NIF-IVA debe empezar por el código de país, por ejemplo DE123456789.',
    it: 'La partita IVA deve iniziare con il codice paese, ad esempio DE123456789.',
  },
  period: {
    de: 'Das Ende des Leistungszeitraums liegt vor dem Beginn.',
    en: 'The end of the service period is before its start.',
    fr: 'La fin de la période de prestation précède son début.',
    es: 'El fin del periodo de prestación es anterior a su inicio.',
    it: 'La fine del periodo di prestazione precede il suo inizio.',
  },
  characters: {
    de: 'Diese Zeichen kann das PDF nicht darstellen: {detail}',
    en: 'The PDF cannot display these characters: {detail}',
    fr: 'Le PDF ne peut pas afficher ces caractères : {detail}',
    es: 'El PDF no puede mostrar estos caracteres: {detail}',
    it: 'Il PDF non può visualizzare questi caratteri: {detail}',
  },
};

const FIELD: Record<string, Texts> = {
  number: { de: 'Rechnungsnummer', en: 'Invoice number', fr: 'Numéro de facture', es: 'Número de factura', it: 'Numero fattura' },
  issueDate: { de: 'Rechnungsdatum', en: 'Invoice date', fr: 'Date de facture', es: 'Fecha de factura', it: 'Data fattura' },
  buyerReference: { de: 'Käuferreferenz / Leitweg-ID', en: 'Buyer reference', fr: "Référence de l'acheteur", es: 'Referencia del comprador', it: "Riferimento dell'acquirente" },
  seller: { de: 'Rechnungssteller', en: 'Seller', fr: 'Émetteur', es: 'Emisor', it: 'Emittente' },
  buyer: { de: 'Rechnungsempfänger', en: 'Buyer', fr: 'Destinataire', es: 'Destinatario', it: 'Destinatario' },
  name: { de: 'Name', en: 'Name', fr: 'Nom', es: 'Nombre', it: 'Nome' },
  'address.line1': { de: 'Straße und Hausnummer', en: 'Street address', fr: 'Adresse', es: 'Dirección', it: 'Indirizzo' },
  'address.line2': { de: 'Adresszusatz', en: 'Address line 2', fr: "Complément d'adresse", es: 'Complemento de dirección', it: 'Indirizzo (riga 2)' },
  'address.postcode': { de: 'PLZ', en: 'Postcode', fr: 'Code postal', es: 'Código postal', it: 'CAP' },
  'address.city': { de: 'Ort', en: 'City', fr: 'Ville', es: 'Ciudad', it: 'Città' },
  'address.country': { de: 'Land', en: 'Country', fr: 'Pays', es: 'País', it: 'Paese' },
  vatId: { de: 'USt-IdNr.', en: 'VAT ID', fr: 'Numéro de TVA', es: 'NIF-IVA', it: 'Partita IVA' },
  taxNumber: { de: 'Steuernummer', en: 'Tax number', fr: 'Numéro fiscal', es: 'Número fiscal', it: 'Codice fiscale' },
  identifier: { de: 'Kennung', en: 'Identifier', fr: 'Identifiant', es: 'Identificador', it: 'Identificativo' },
  electronicAddress: { de: 'E-Mail-Adresse für Rechnungen', en: 'Email address for invoices', fr: 'Adresse e-mail de facturation', es: 'Correo electrónico de facturación', it: 'E-mail per le fatture' },
  'contact.name': { de: 'Ansprechpartner', en: 'Contact person', fr: 'Personne de contact', es: 'Persona de contacto', it: 'Referente' },
  'contact.phone': { de: 'Telefon', en: 'Phone', fr: 'Téléphone', es: 'Teléfono', it: 'Telefono' },
  'contact.email': { de: 'E-Mail des Ansprechpartners', en: 'Contact email', fr: 'E-mail du contact', es: 'Correo del contacto', it: 'E-mail del referente' },
  'delivery.date': { de: 'Leistungsdatum', en: 'Date of supply', fr: 'Date de prestation', es: 'Fecha de prestación', it: 'Data della prestazione' },
  'delivery.periodStart': { de: 'Leistungszeitraum von', en: 'Service period from', fr: 'Période de prestation du', es: 'Periodo de prestación desde', it: 'Periodo di prestazione dal' },
  'delivery.periodEnd': { de: 'Leistungszeitraum bis', en: 'Service period to', fr: 'Période de prestation au', es: 'Periodo de prestación hasta', it: 'Periodo di prestazione al' },
  dueDate: { de: 'Fälligkeitsdatum', en: 'Due date', fr: "Date d'échéance", es: 'Fecha de vencimiento', it: 'Data di scadenza' },
  paymentTerms: { de: 'Zahlungsbedingungen', en: 'Payment terms', fr: 'Conditions de paiement', es: 'Condiciones de pago', it: 'Condizioni di pagamento' },
  vatExemptionReason: { de: 'Befreiungsgrund', en: 'Exemption reason', fr: "Motif d'exonération", es: 'Motivo de exención', it: 'Motivo di esenzione' },
  'payment.iban': { de: 'IBAN', en: 'IBAN', fr: 'IBAN', es: 'IBAN', it: 'IBAN' },
  'payment.bic': { de: 'BIC', en: 'BIC', fr: 'BIC', es: 'BIC', it: 'BIC' },
  'payment.accountName': { de: 'Kontoinhaber', en: 'Account holder', fr: 'Titulaire du compte', es: 'Titular de la cuenta', it: 'Intestatario del conto' },
  'payment.remittance': { de: 'Verwendungszweck', en: 'Payment reference', fr: 'Référence de paiement', es: 'Referencia de pago', it: 'Causale' },
  notes: { de: 'Bemerkung', en: 'Note', fr: 'Remarque', es: 'Observación', it: 'Nota' },
  lines: { de: 'Positionen', en: 'Line items', fr: 'Lignes', es: 'Líneas', it: 'Righe' },
  line: { de: 'Position', en: 'Line', fr: 'Ligne', es: 'Línea', it: 'Riga' },
  'line.name': { de: 'Bezeichnung', en: 'Item name', fr: 'Désignation', es: 'Concepto', it: 'Descrizione' },
  'line.description': { de: 'Beschreibung', en: 'Description', fr: 'Description', es: 'Descripción', it: 'Dettagli' },
  'line.quantity': { de: 'Menge', en: 'Quantity', fr: 'Quantité', es: 'Cantidad', it: 'Quantità' },
  'line.unitCode': { de: 'Einheit', en: 'Unit', fr: 'Unité', es: 'Unidad', it: 'Unità' },
  'line.unitPrice': { de: 'Einzelpreis', en: 'Unit price', fr: 'Prix unitaire', es: 'Precio unitario', it: 'Prezzo unitario' },
  'line.vatRate': { de: 'Steuersatz', en: 'VAT rate', fr: 'Taux de TVA', es: 'Tipo de IVA', it: 'Aliquota IVA' },
};

/** Lesbare Feldbezeichnung zu einem Modellpfad, z. B. "lines[1].quantity" → „Position 2 – Menge“. */
export function fieldLabel(path: string, locale: EInvoiceLocale): string {
  const t = (key: string) => FIELD[key]?.[locale];
  const line = /^lines\[(\d+)\]\.(.+)$/.exec(path);
  if (line) return `${t('line')} ${Number(line[1]) + 1} – ${t(`line.${line[2]}`) ?? line[2]}`;
  const note = /^notes\[(\d+)\]$/.exec(path);
  if (note) return `${t('notes')} ${Number(note[1]) + 1}`;
  const party = /^(seller|buyer)\.(.+)$/.exec(path);
  if (party) return `${t(party[1])} – ${t(party[2]) ?? party[2]}`;
  return t(path) ?? path;
}

/** Anführungszeichen je Sprache für die Anzeige einzelner Zeichen. */
const QUOTES: Record<EInvoiceLocale, readonly [string, string]> = {
  de: ['„', '“'],
  en: ['“', '”'],
  fr: ['«\u00a0', '\u00a0»'],
  es: ['«', '»'],
  it: ['«', '»'],
};

/** Zeichen mit Codepunkt, z. B. „→“ (U+2192) – auch unsichtbare Zeichen bleiben so erkennbar. */
function describeCharacters(detail: string, locale: EInvoiceLocale): string {
  const [open, close] = QUOTES[locale];
  return detail
    .split(' ')
    .filter(Boolean)
    .map((ch) => {
      const cp = (ch.codePointAt(0) as number).toString(16).toUpperCase().padStart(4, '0');
      return `${open}${ch}${close} (U+${cp})`;
    })
    .join(', ');
}

/** Vollständige Meldung: „<Feld>: <Text>“. */
export function describeIssue(issue: EInvoiceIssue, locale: EInvoiceLocale): string {
  const detail = issue.code === 'characters' ? describeCharacters(issue.detail ?? '', locale) : (issue.detail ?? '');
  const message = CODE[issue.code][locale].replace('{detail}', detail);
  return `${fieldLabel(issue.path, locale)}: ${message}`;
}
