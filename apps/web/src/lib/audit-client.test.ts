import { describe, expect, it } from "vitest";
import { cleanReviewer, parseDecisionRequest, parseExportRequest } from "./audit-client";
import { localReadRequest } from "./inbox-upload";

const ok = {
  reportId: "rep-mismatch-iban",
  reportCreatedAt: "2026-12-18T14:00:00.000Z",
  from: "awaiting_human",
  to: "held",
  reviewer: "  Balazs ",
};

describe("parseDecisionRequest", () => {
  it("accepts a valid decision and cleans the reviewer", () => {
    expect(parseDecisionRequest(ok)).toEqual({ ...ok, reviewer: "Balazs" });
  });
  it("ignores fields the server must decide itself (verdict, file)", () => {
    const parsed = parseDecisionRequest({ ...ok, verdict: "propose_pay", file: "x.pdf" });
    expect(parsed).not.toHaveProperty("verdict");
    expect(parsed).not.toHaveProperty("file");
  });
  it.each([
    { ...ok, reportId: "../../etc/passwd" },
    { ...ok, reportId: "rep-UPPER" },
    { ...ok, to: "paid" },
    { ...ok, to: "awaiting_human" },
    { ...ok, from: "x" },
    { ...ok, reportCreatedAt: 5 },
    null,
    "string",
  ])("rejects %j", (body) => {
    expect(parseDecisionRequest(body)).toBeNull();
  });
});

describe("cleanReviewer / parseExportRequest", () => {
  it("strips control characters and limits length", () => {
    expect(cleanReviewer("Bal\u0000azs\n")).toBe("Balazs");
    expect(cleanReviewer("x".repeat(100))).toHaveLength(60);
    expect(cleanReviewer(42)).toBe("");
  });
  it("validates export rows", () => {
    expect(parseExportRequest({ rows: 3, reviewer: "A" })).toEqual({ rows: 3, reviewer: "A" });
    expect(parseExportRequest({ rows: -1 })).toBeNull();
    expect(parseExportRequest({ rows: 1.5 })).toBeNull();
  });
});

describe("localReadRequest", () => {
  it("allows local GETs and refuses rebinding hosts and cross-site", () => {
    expect(localReadRequest({ host: "localhost:5173" })).toBe(true);
    expect(localReadRequest({ host: "127.0.0.1:5173", secFetchSite: "same-origin" })).toBe(true);
    expect(localReadRequest({ host: "attacker.example:5173" })).toBe(false);
    expect(localReadRequest({ host: "localhost:5173", secFetchSite: "cross-site" })).toBe(false);
    expect(localReadRequest({})).toBe(false);
  });
});
