/** Per-browser stance for checks that are not IBAN-critical. Never "green". */

export const CONFIGURABLE_CHECKS = [
  { id: "vatid-text-vs-xml", label: "USt-Id weicht ab" },
  { id: "vendor-list", label: "Lieferant oder Konto passt nicht" },
] as const;

export type ConfigurableCheckId = (typeof CONFIGURABLE_CHECKS)[number]["id"];

/** Orange: second look. Red: critical for this user. Green is not a choice. */
export type CheckStance = "orange" | "red";

export type OrangeSettings = Record<ConfigurableCheckId, CheckStance>;

export const DEFAULT_ORANGE_SETTINGS: OrangeSettings = {
  "vatid-text-vs-xml": "orange",
  "vendor-list": "orange",
};

export const LOCKED_RED_CHECKS = [
  { id: "iban-text-vs-xml", label: "IBAN sichtbar und im XML" },
  { id: "iban-mod97", label: "IBAN ungültig" },
  { id: "iban-unique-visual", label: "Mehrere IBANs im Text" },
  { id: "iban-unique-xml", label: "Mehrere IBANs im XML" },
] as const;

const STANCES = new Set<CheckStance>(["orange", "red"]);

export function loadOrangeSettings(raw: string | null): OrangeSettings {
  const next: OrangeSettings = { ...DEFAULT_ORANGE_SETTINGS };
  if (!raw) return next;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return next;
  }
  if (!parsed || typeof parsed !== "object") return next;
  const record = parsed as Record<string, unknown>;
  for (const check of CONFIGURABLE_CHECKS) {
    const stance = record[check.id];
    if (typeof stance === "string" && STANCES.has(stance as CheckStance)) {
      next[check.id] = stance as CheckStance;
    }
  }
  return next;
}

export const ORANGE_SETTINGS_KEY = "rr-orange-settings";
