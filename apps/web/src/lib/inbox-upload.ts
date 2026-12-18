/**
 * RR-19: rules for dropping a PDF onto the page (dev server writes it to
 * inbox/). Pure functions, shared by the Vite plugin and the tests.
 * Write path from the browser, so everything is strict:
 * - plain file name, .pdf only, no path parts, no hidden files
 * - at most 20 MiB (same limit as the orchestrator), must start with %PDF-
 * - same-origin requests only, Content-Type application/pdf
 * - never overwrites (the plugin creates the file exclusively)
 */
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

export type UploadReject =
  | "bad_name"
  | "not_pdf"
  | "too_large"
  | "empty"
  | "exists"
  | "forbidden"
  | "write_failed";

export const UPLOAD_REJECT_COPY: Record<UploadReject, string> = {
  bad_name: "Ungültiger Dateiname. Nur einfache Namen mit .pdf.",
  not_pdf: "Keine PDF-Datei (Inhalt beginnt nicht mit %PDF-).",
  too_large: "Datei größer als 20 MB.",
  empty: "Leere Datei.",
  exists: "Eine Datei mit diesem Namen liegt schon in inbox/. Nichts überschrieben.",
  forbidden: "Upload nur von dieser Seite aus erlaubt.",
  write_failed: "Konnte nicht in inbox/ speichern.",
};

/** Returns the safe name or null. Never strips path parts silently. */
export function safeInboxName(raw: string): string | null {
  const name = raw.normalize("NFC");
  if (name.length === 0 || name.length > 120) return null;
  if (!/^[A-Za-z0-9ÄÖÜäöüß][A-Za-z0-9ÄÖÜäöüß ._()-]*\.pdf$/i.test(name)) return null;
  if (name.includes("..")) return null;
  return name;
}

export function looksLikePdf(head: Uint8Array): boolean {
  const magic = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-
  return head.length >= magic.length && magic.every((b, i) => head[i] === b);
}

/** Only the local dev server itself; blocks DNS-rebinding hostnames. */
const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * Same-origin check. Browsers send Sec-Fetch-Site and Origin on POST;
 * anything cross-site is refused (protects against other web pages
 * posting into localhost). Host and Origin must both be a local name over
 * http, because this middleware runs before Vite's own host check.
 */
export function sameOriginRequest(
  headers: {
    host?: string;
    origin?: string;
    secFetchSite?: string;
    contentType?: string;
  },
  contentType = "application/pdf",
): boolean {
  if (headers.contentType?.split(";")[0]?.trim().toLowerCase() !== contentType) return false;
  if (headers.secFetchSite && headers.secFetchSite !== "same-origin") return false;
  if (!headers.origin || !headers.host) return false;
  try {
    const origin = new URL(headers.origin);
    const host = new URL(`http://${headers.host}`);
    return (
      origin.protocol === "http:" &&
      LOCAL_HOSTNAMES.has(host.hostname) &&
      origin.host === host.host
    );
  } catch {
    return false;
  }
}

/**
 * For GET requests from the page itself (browsers send no Origin on
 * same-origin GET): local host name, and not marked cross-site.
 */
export function localReadRequest(headers: { host?: string; secFetchSite?: string }): boolean {
  if (headers.secFetchSite && !["same-origin", "none"].includes(headers.secFetchSite)) return false;
  if (!headers.host) return false;
  try {
    return LOCAL_HOSTNAMES.has(new URL(`http://${headers.host}`).hostname);
  } catch {
    return false;
  }
}
