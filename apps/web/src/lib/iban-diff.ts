/**
 * RR-17: show where two IBANs differ, in groups of four (the way IBANs are
 * printed), so the difference is readable from the back of the room.
 */
export type DiffChar = { char: string; differs: boolean };
export type IbanDiffRow = DiffChar[][]; // groups of up to 4 characters

const compact = (iban: string) => iban.replace(/[\s\u00A0-]/g, "").toUpperCase();

/** Null when either IBAN is missing or both are the same. */
export function ibanDiff(
  visual: string | undefined,
  xml: string | undefined,
): { visual: IbanDiffRow; xml: IbanDiffRow } | null {
  if (!visual || !xml) return null;
  const a = compact(visual);
  const b = compact(xml);
  if (a === b) return null;
  const row = (s: string, other: string): IbanDiffRow => {
    const chars = [...s].map((char, i) => ({ char, differs: other[i] !== char }));
    const groups: IbanDiffRow = [];
    for (let i = 0; i < chars.length; i += 4) groups.push(chars.slice(i, i + 4));
    return groups;
  };
  return { visual: row(a, b), xml: row(b, a) };
}
