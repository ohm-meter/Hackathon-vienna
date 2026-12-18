import { describe, expect, it } from "vitest";
import { looksLikePdf, safeInboxName, sameOriginRequest } from "./inbox-upload";

describe("safeInboxName", () => {
  it("accepts plain PDF names", () => {
    expect(safeInboxName("mismatch-iban.pdf")).toBe("mismatch-iban.pdf");
    expect(safeInboxName("Rechnung März (2).PDF")).toBe("Rechnung März (2).PDF");
  });
  it.each([
    "../evil.pdf", "a/b.pdf", "a\\b.pdf", ".hidden.pdf", "x.pdf.exe", "x.txt",
    "", "a..b.pdf", "x".repeat(130) + ".pdf", "-rf.pdf", "x.pdf\u0000.txt",
  ])("rejects %j", (name) => {
    expect(safeInboxName(name)).toBeNull();
  });
});

describe("looksLikePdf", () => {
  it("checks the %PDF- header", () => {
    expect(looksLikePdf(new TextEncoder().encode("%PDF-1.7\n"))).toBe(true);
    expect(looksLikePdf(new TextEncoder().encode("<html>"))).toBe(false);
    expect(looksLikePdf(new Uint8Array())).toBe(false);
  });
});

describe("sameOriginRequest", () => {
  const ok = {
    host: "localhost:5173",
    origin: "http://localhost:5173",
    secFetchSite: "same-origin",
    contentType: "application/pdf",
  };
  it("allows the page itself", () => {
    expect(sameOriginRequest(ok)).toBe(true);
  });
  it("refuses a DNS-rebinding hostname even when Origin and Host agree", () => {
    expect(
      sameOriginRequest({ ...ok, host: "attacker.example:5173", origin: "http://attacker.example:5173" }),
    ).toBe(false);
    expect(sameOriginRequest({ ...ok, host: "127.0.0.1:5173", origin: "http://127.0.0.1:5173" })).toBe(true);
  });

  it("refuses other sites, missing origin and wrong content type", () => {
    expect(sameOriginRequest({ ...ok, origin: "https://evil.example" })).toBe(false);
    expect(sameOriginRequest({ ...ok, secFetchSite: "cross-site" })).toBe(false);
    expect(sameOriginRequest({ ...ok, origin: undefined })).toBe(false);
    expect(sameOriginRequest({ ...ok, contentType: "text/plain" })).toBe(false);
  });
});
