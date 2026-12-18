export type TextGlyph = {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type Rect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

/** IBAN alphabet only. Spaces, hyphens and other separators drop out. */
export function normalizeIban(value: string | undefined): string {
  return (value ?? "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
}

export function ibansDiffer(
  visual: string | undefined,
  xml: string | undefined,
): boolean {
  const left = normalizeIban(visual);
  const right = normalizeIban(xml);
  return left.length > 0 && right.length > 0 && left !== right;
}

/** Viewport-space rectangle of the line that contains `iban`. */
export function findIbanRect(
  glyphs: TextGlyph[],
  iban: string | undefined,
): Rect | null {
  const needle = normalizeIban(iban);
  if (!needle) return null;

  const sorted = [...glyphs].sort((a, b) => a.y - b.y || a.x - b.x);
  const lines: TextGlyph[][] = [];
  for (const glyph of sorted) {
    const line = lines.find((group) => Math.abs(group[0].y - glyph.y) < 3);
    if (line) line.push(glyph);
    else lines.push([glyph]);
  }

  for (const line of lines) {
    line.sort((a, b) => a.x - b.x);
    const text = normalizeIban(line.map((glyph) => glyph.str).join(""));
    if (!text.includes(needle)) continue;
    const x = Math.min(...line.map((glyph) => glyph.x));
    const y = Math.min(...line.map((glyph) => glyph.y));
    const right = Math.max(...line.map((glyph) => glyph.x + glyph.width));
    const bottom = Math.max(...line.map((glyph) => glyph.y + glyph.height));
    return { x, y, width: right - x, height: bottom - y };
  }
  return null;
}
