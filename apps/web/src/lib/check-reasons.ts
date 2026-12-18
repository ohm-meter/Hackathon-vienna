/**
 * RR-16: one plain German sentence per check, for the jury and the clerk.
 * Values come only from the report's own layers; when a value is missing
 * the sentence says so instead of guessing. The engine's English evidence
 * stays visible as detail.
 */
import type { CheckResult, InspectionReport } from "@rr/shared";

type Status = CheckResult["status"];
type Texts = Record<Status, (r: InspectionReport) => string>;

const PAGE = "auf der Rechnung";
const XML = "in den Zahldaten (XML)";

const v = (r: InspectionReport) => r.layers.visual ?? {};
const x = (r: InspectionReport) => r.layers.xml ?? {};
const q = (value: string | undefined) => (value ? ` (${value})` : "");

const TEXTS: Record<string, Texts> = {
  "iban-text-vs-xml": {
    fail: (r) =>
      `Die IBAN ${PAGE}${q(v(r).iban)} ist eine andere als ${XML}${q(x(r).iban)}. Bezahlt würde die XML-IBAN.`,
    pass: (r) => `IBAN ${PAGE} und ${XML} sind gleich${q(x(r).iban)}.`,
    not_checkable: () => `IBAN-Vergleich nicht möglich: eine der beiden IBANs fehlt oder ist mehrdeutig.`,
  },
  "iban-mod97": {
    fail: () => `Die IBAN ist ungültig: die Prüfziffer stimmt nicht.`,
    pass: () => `Die IBAN ist formal gültig (Prüfziffer stimmt).`,
    not_checkable: () => `Prüfziffer nicht prüfbar: keine IBAN gefunden.`,
  },
  "iban-unique-visual": {
    fail: () => `${cap(PAGE)} stehen mehrere verschiedene IBANs.`,
    pass: () => `${cap(PAGE)} steht genau eine IBAN.`,
    not_checkable: () => `Nicht prüfbar, ob ${PAGE} nur eine IBAN steht.`,
  },
  "iban-unique-xml": {
    fail: () => `${cap(XML)} stehen mehrere verschiedene IBANs.`,
    pass: () => `${cap(XML)} steht genau eine IBAN.`,
    not_checkable: () => `Nicht prüfbar, ob ${XML} nur eine IBAN steht.`,
  },
  "vatid-text-vs-xml": {
    fail: (r) =>
      `${cap(PAGE)} steht eine andere USt-Id${q(v(r).vatId)} als ${XML}${q(x(r).vatId)}.`,
    pass: (r) => `USt-Id ${PAGE} und ${XML} sind gleich${q(x(r).vatId)}.`,
    not_checkable: () => `USt-Id-Vergleich nicht möglich: eine Seite fehlt.`,
  },
  "amount-text-vs-xml": {
    fail: (r) =>
      `Der Betrag ${PAGE}${q(v(r).amountDue)} ist ein anderer als ${XML}${q(x(r).amountDue)}.`,
    pass: (r) => `Betrag ${PAGE} und ${XML} sind gleich${q(x(r).amountDue)}.`,
    not_checkable: () => `Betragsvergleich nicht möglich: ein Betrag fehlt.`,
  },
  "vendor-list": {
    fail: () =>
      `Diese IBAN ist nicht das bekannte Konto des Lieferanten (oder gehört einem anderen Lieferanten).`,
    pass: () => `Die IBAN ist das bekannte Konto dieses Lieferanten.`,
    not_checkable: () =>
      `Die Zuordnung von Lieferant und Konto konnte nicht bestätigt werden: nicht prüfbar, nie automatisch OK.`,
  },
  "vendors-file": {
    fail: () => `Die Lieferantenliste konnte nicht gelesen werden.`,
    pass: () => `Lieferantenliste gelesen.`,
    not_checkable: () => `Die Lieferantenliste konnte nicht gelesen werden: Lieferant nicht prüfbar.`,
  },
  "extract-visual": {
    fail: () => `Der sichtbare Text der Rechnung konnte nicht gelesen werden.`,
    pass: () => `Sichtbarer Text gelesen.`,
    not_checkable: () => `Der sichtbare Text der Rechnung konnte nicht (vollständig) gelesen werden.`,
  },
  "extract-xml": {
    fail: () => `Die Zahldaten (XML) konnten nicht gelesen werden.`,
    pass: () => `Zahldaten (XML) gelesen.`,
    not_checkable: () => `Keine oder unlesbare Zahldaten (XML) in der PDF.`,
  },
  inspection: {
    fail: () => `Die Datei konnte nicht geprüft werden.`,
    pass: () => `Datei geprüft.`,
    not_checkable: () => `Die Datei konnte nicht geprüft werden (z. B. zu groß oder beschädigt).`,
  },
};

const FALLBACK: Record<Status, string> = {
  fail: "Prüfung fehlgeschlagen.",
  pass: "Prüfung bestanden.",
  not_checkable: "Nicht prüfbar — wird nie stillschweigend freigegeben.",
};

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function checkReason(check: CheckResult, report: InspectionReport): string {
  const texts = TEXTS[check.id];
  return texts ? texts[check.status](report) : FALLBACK[check.status];
}

/** Ids with German text — tests compare this with what the engine emits. */
export const KNOWN_CHECK_IDS = Object.keys(TEXTS);
