import { z } from "zod";

export const CheckStatusSchema = z.enum(["pass", "fail", "not_checkable"]);

export const CheckResultSchema = z.object({
  id: z.string(),
  status: CheckStatusSchema,
  evidence: z.string(),
  layer: z.enum(["visual", "xml", "qr", "meta", "vendor", "system"]),
});

export const LayerSnapshotSchema = z.object({
  iban: z.string().optional(),
  amountDue: z.string().optional(),
  invoiceNumber: z.string().optional(),
  vatId: z.string().optional(),
  rawExcerpt: z.string().optional(),
});

export const InspectionReportSchema = z.object({
  id: z.string(),
  sourceFile: z.string(),
  verdict: z.enum(["propose_pay", "hold", "unverifiable"]),
  humanStatus: z.enum(["awaiting_human", "proposed", "held", "dismissed"]),
  checks: z.array(CheckResultSchema),
  layers: z.object({
    visual: LayerSnapshotSchema.optional(),
    xml: LayerSnapshotSchema.optional(),
    qr: LayerSnapshotSchema.optional(),
    meta: LayerSnapshotSchema.optional(),
  }),
  draftSupplierMessage: z.string().optional(),
  summary: z.string(),
  createdAt: z.string(),
});

export type InspectionReport = z.infer<typeof InspectionReportSchema>;
export type CheckResult = z.infer<typeof CheckResultSchema>;

export function parseInspectionReport(data: unknown): InspectionReport {
  return InspectionReportSchema.parse(data);
}
