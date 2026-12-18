/**
 * RR-3.3: one entry point PDF → both layers. Never throws: a layer that
 * cannot be read is left undefined and explained in `notes`, so the checks
 * become not_checkable (AGENTS.md rule 3).
 */
import { getDocumentProxy } from "unpdf";
import type { MultipleIbansProblem } from "../checks/iban-mismatch.js";
import { normalizeIban } from "../iban.js";
import { extractVisibleLayer } from "./text.js";
import { extractXmlLayer, parseInvoiceXml, type LayerSnapshot } from "./xml.js";

export type { LayerSnapshot };

export type ExtractNote = {
  layer: "visual" | "xml";
  reason: string;
  detail: string;
};

export type ExtractedInvoice = {
  visual?: LayerSnapshot;
  xml?: LayerSnapshot;
  /** multiple_ibans per layer, ready for inspectLayers. */
  problems: MultipleIbansProblem[];
  /** Why a layer is missing or incomplete (shown as evidence). */
  notes: ExtractNote[];
};

export async function extractInvoice(pdf: Uint8Array): Promise<ExtractedInvoice> {
  const out: ExtractedInvoice = { problems: [], notes: [] };

  const xml = extractXmlLayer(pdf);
  if (xml.ok) {
    out.xml = xml.layer;
    const xmlIbans = new Set(xml.payeeIbans);
    // extractFacturX reads ONE attachment; a second invoice XML with other
    // payment data must not stay invisible (a receiver may read that one).
    const all = await xmlAttachments(pdf);
    const extra = all.length > 1 ? all : [];
    if (extra.length > 0) {
      out.notes.push({
        layer: "xml",
        reason: "multiple_xml_attachments",
        detail: `${all.length} XML attachments: ${all.map((e) => e.name).join(", ")}`,
      });
    }
    for (const e of extra) {
      const parsed = e.xml === undefined ? undefined : parseInvoiceXml(e.xml);
      if (!parsed?.ok) {
        // Cannot tell what that attachment says → whole XML layer unverifiable.
        out.xml = undefined;
        out.notes.push({
          layer: "xml",
          reason: "unreadable_xml_attachment",
          detail: `${e.name}: ${parsed && !parsed.ok ? parsed.detail : "not UTF-8 / no content"}`,
        });
        continue;
      }
      for (const iban of parsed.payeeIbans) xmlIbans.add(normalizeIban(iban));
    }
    if (xmlIbans.size > 1) {
      if (out.xml) out.xml = { ...out.xml, iban: undefined, rawExcerpt: undefined };
      out.problems.push({ layer: "xml", code: "multiple_ibans", ibans: [...xmlIbans] });
    }
  } else {
    out.notes.push({ layer: "xml", reason: xml.reason, detail: xml.detail });
  }

  const visual = await extractVisibleLayer(pdf);
  if (visual.ok) {
    out.visual = visual.layer;
    for (const p of visual.problems) {
      if (p.code === "multiple_ibans") {
        out.problems.push({ layer: "visual", code: p.code, ibans: p.ibans });
      } else {
        out.notes.push({ layer: "visual", reason: p.code, detail: p.detail });
      }
    }
  } else {
    out.notes.push({ layer: "visual", reason: visual.reason, detail: visual.detail });
  }

  return out;
}

type Attachment = { name: string; xml?: string };

/**
 * All embedded *.xml attachments. Best effort: if pdf.js cannot list them,
 * returns [] and the extractFacturX result stands.
 */
async function xmlAttachments(pdf: Uint8Array): Promise<Attachment[]> {
  try {
    const doc = await getDocumentProxy(new Uint8Array(pdf), { verbosity: 0 });
    try {
      const all = await doc.getAttachments();
      if (!all) return [];
      const xmls: Attachment[] = [];
      for (const [id, a] of all) {
        if (!/\.xml$/i.test(a.filename)) continue;
        const bytes = a.content ?? (await doc.getAttachmentContent(id));
        let xml: string | undefined;
        try {
          xml = bytes ? new TextDecoder("utf-8", { fatal: true }).decode(bytes) : undefined;
        } catch {
          xml = undefined;
        }
        xmls.push({ name: a.filename, xml });
      }
      return xmls;
    } finally {
      await doc.loadingTask.destroy().catch(() => undefined);
    }
  } catch {
    return [];
  }
}
