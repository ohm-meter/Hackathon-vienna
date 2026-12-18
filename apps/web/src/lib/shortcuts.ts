/**
 * RR-18: review-desk keys. j/k next/previous invoice, p propose, h hold.
 * Ignored while typing in a field and when a modifier key is held, so
 * browser shortcuts (Cmd+H, Ctrl+P …) keep working.
 */
export type ShortcutAction = "next" | "prev" | "propose" | "hold";

export type KeyLike = {
  key: string;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  repeat?: boolean;
  target: { tagName?: string; isContentEditable?: boolean } | null;
};

const TYPING = new Set(["INPUT", "TEXTAREA", "SELECT"]);
const KEYS: Record<string, ShortcutAction> = { j: "next", k: "prev", p: "propose", h: "hold" };

export function shortcutFor(e: KeyLike): ShortcutAction | null {
  if (e.altKey || e.ctrlKey || e.metaKey) return null;
  const t = e.target;
  if (t && (t.isContentEditable || (t.tagName && TYPING.has(t.tagName.toUpperCase())))) return null;
  const action = KEYS[e.key] ?? null;
  // Holding p/h must not fire a decision repeatedly.
  if (e.repeat && (action === "propose" || action === "hold")) return null;
  return action;
}

/** Wraps around at both ends. */
export function stepSelection(ids: string[], current: string, dir: 1 | -1): string {
  if (ids.length === 0) return "";
  const i = ids.indexOf(current);
  if (i === -1) return ids[0]!;
  return ids[(i + dir + ids.length) % ids.length]!;
}
