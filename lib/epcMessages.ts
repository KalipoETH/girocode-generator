import { amountErrorText } from './amount';
import type { EpcError } from './girocode';
import { SEPA_IBAN_LENGTHS } from './sepa';

type Locale = 'de' | 'en' | 'fr' | 'es' | 'it';

interface Texts {
  nameRequired: string;
  nameTooLong: string;
  ibanRequired: string;
  ibanFormat: string;
  ibanNotSepa: (cc: string) => string;
  ibanLength: (cc: string, len: number) => string;
  ibanChecksum: string;
  bicFormat: string;
  bicRequired: (cc: string) => string;
  rfInvalid: string;
  purposeTooLong: string;
  infoTooLong: string;
  tooManyBytes: (bytes: number) => string;
}

const TEXTS: Record<Locale, Texts> = {
  de: {
    nameRequired: 'Empfängername fehlt.',
    nameTooLong: 'Empfängername darf höchstens 70 Zeichen haben.',
    ibanRequired: 'IBAN fehlt.',
    ibanFormat: 'IBAN enthält ungültige Zeichen.',
    ibanNotSepa: (cc) => `IBANs aus ${cc} sind nicht möglich – GiroCodes gelten nur für SEPA-Länder.`,
    ibanLength: (cc, len) => `Eine IBAN aus ${cc} muss genau ${len} Zeichen haben.`,
    ibanChecksum: 'IBAN ist ungültig (Mod-97-Prüfung fehlgeschlagen).',
    bicFormat: 'BIC muss 8 oder 11 Zeichen haben, z. B. COBADEFF oder COBADEFFXXX.',
    bicRequired: (cc) => `Für IBANs aus ${cc} (außerhalb des EWR) ist die BIC Pflicht.`,
    rfInvalid: 'RF-Referenz ungültig – die Prüfziffern stimmen nicht.',
    purposeTooLong: 'Verwendungszweck darf höchstens 140 Zeichen haben.',
    infoTooLong: 'Hinweis darf höchstens 70 Zeichen haben.',
    tooManyBytes: (b) =>
      `Zu viele Daten für einen GiroCode (${b} von max. 331 Bytes, Umlaute zählen doppelt). Bitte Name oder Verwendungszweck kürzen.`,
  },
  en: {
    nameRequired: 'Recipient name is missing.',
    nameTooLong: 'Recipient name must not exceed 70 characters.',
    ibanRequired: 'IBAN is missing.',
    ibanFormat: 'The IBAN contains invalid characters.',
    ibanNotSepa: (cc) => `IBANs from ${cc} are not supported – GiroCodes only work for SEPA countries.`,
    ibanLength: (cc, len) => `An IBAN from ${cc} must have exactly ${len} characters.`,
    ibanChecksum: 'The IBAN is invalid (mod-97 check failed).',
    bicFormat: 'The BIC must have 8 or 11 characters, e.g. COBADEFF or COBADEFFXXX.',
    bicRequired: (cc) => `A BIC is required for IBANs from ${cc} (outside the EEA).`,
    rfInvalid: 'Invalid RF reference – the check digits are wrong.',
    purposeTooLong: 'The payment reference must not exceed 140 characters.',
    infoTooLong: 'The note must not exceed 70 characters.',
    tooManyBytes: (b) =>
      `Too much data for one GiroCode (${b} of max. 331 bytes, umlauts count double). Please shorten the name or reference.`,
  },
  fr: {
    nameRequired: 'Le nom du bénéficiaire est manquant.',
    nameTooLong: 'Le nom du bénéficiaire ne doit pas dépasser 70 caractères.',
    ibanRequired: "L'IBAN est manquant.",
    ibanFormat: "L'IBAN contient des caractères non valides.",
    ibanNotSepa: (cc) => `Les IBAN de ${cc} ne sont pas acceptés – le GiroCode ne vaut que pour les pays SEPA.`,
    ibanLength: (cc, len) => `Un IBAN de ${cc} doit comporter exactement ${len} caractères.`,
    ibanChecksum: "L'IBAN n'est pas valide (échec du contrôle mod-97).",
    bicFormat: 'Le BIC doit comporter 8 ou 11 caractères, p. ex. COBADEFF ou COBADEFFXXX.',
    bicRequired: (cc) => `Le BIC est obligatoire pour les IBAN de ${cc} (hors EEE).`,
    rfInvalid: 'Référence RF invalide – les chiffres de contrôle sont incorrects.',
    purposeTooLong: 'La référence de paiement ne doit pas dépasser 140 caractères.',
    infoTooLong: 'La note ne doit pas dépasser 70 caractères.',
    tooManyBytes: (b) =>
      `Trop de données pour un GiroCode (${b} sur 331 octets max., les accents comptent double). Veuillez raccourcir le nom ou la référence.`,
  },
  es: {
    nameRequired: 'Falta el nombre del beneficiario.',
    nameTooLong: 'El nombre del beneficiario no puede superar los 70 caracteres.',
    ibanRequired: 'Falta el IBAN.',
    ibanFormat: 'El IBAN contiene caracteres no válidos.',
    ibanNotSepa: (cc) => `No se admiten IBAN de ${cc}: el GiroCode solo vale para países SEPA.`,
    ibanLength: (cc, len) => `Un IBAN de ${cc} debe tener exactamente ${len} caracteres.`,
    ibanChecksum: 'El IBAN no es válido (falló la comprobación mod-97).',
    bicFormat: 'El BIC debe tener 8 u 11 caracteres, p. ej. COBADEFF o COBADEFFXXX.',
    bicRequired: (cc) => `El BIC es obligatorio para IBAN de ${cc} (fuera del EEE).`,
    rfInvalid: 'Referencia RF no válida: los dígitos de control son incorrectos.',
    purposeTooLong: 'El concepto no puede superar los 140 caracteres.',
    infoTooLong: 'La nota no puede superar los 70 caracteres.',
    tooManyBytes: (b) =>
      `Demasiados datos para un GiroCode (${b} de máx. 331 bytes; los caracteres especiales cuentan doble). Acorta el nombre o el concepto.`,
  },
  it: {
    nameRequired: 'Manca il nome del beneficiario.',
    nameTooLong: 'Il nome del beneficiario non può superare 70 caratteri.',
    ibanRequired: "Manca l'IBAN.",
    ibanFormat: "L'IBAN contiene caratteri non validi.",
    ibanNotSepa: (cc) => `Gli IBAN di ${cc} non sono supportati: il GiroCode vale solo per i paesi SEPA.`,
    ibanLength: (cc, len) => `Un IBAN di ${cc} deve avere esattamente ${len} caratteri.`,
    ibanChecksum: "L'IBAN non è valido (controllo mod-97 non superato).",
    bicFormat: 'Il BIC deve avere 8 o 11 caratteri, ad es. COBADEFF o COBADEFFXXX.',
    bicRequired: (cc) => `Il BIC è obbligatorio per gli IBAN di ${cc} (fuori dal SEE).`,
    rfInvalid: 'Riferimento RF non valido: le cifre di controllo sono errate.',
    purposeTooLong: 'La causale non può superare 140 caratteri.',
    infoTooLong: 'La nota non può superare 70 caratteri.',
    tooManyBytes: (b) =>
      `Troppi dati per un GiroCode (${b} di max. 331 byte, i caratteri accentati contano doppio). Accorcia il nome o la causale.`,
  },
};

/** Übersetzte, kurze Fehlermeldung zu einem EPC-Validierungsfehler. */
export function epcErrorText(error: EpcError, locale: Locale = 'de'): string {
  const t = TEXTS[locale] ?? TEXTS.de;
  switch (error.field) {
    case 'name':
      return error.code === 'required' ? t.nameRequired : t.nameTooLong;
    case 'iban':
      switch (error.code) {
        case 'required':
          return t.ibanRequired;
        case 'invalid_format':
          return t.ibanFormat;
        case 'not_sepa':
          return t.ibanNotSepa(error.country);
        case 'wrong_length':
          return t.ibanLength(error.country, SEPA_IBAN_LENGTHS[error.country]);
        default:
          return t.ibanChecksum;
      }
    case 'bic':
      return error.code === 'invalid_format' ? t.bicFormat : t.bicRequired(error.country);
    case 'amount':
      return amountErrorText(error.code, locale);
    case 'purpose':
      return error.code === 'rf_invalid' ? t.rfInvalid : t.purposeTooLong;
    case 'info':
      return t.infoTooLong;
    case 'payload':
      return t.tooManyBytes(error.bytes);
  }
}
