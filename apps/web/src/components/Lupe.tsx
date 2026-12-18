import type { InspectionReport } from "@rr/shared";
import {
  getDocument,
  GlobalWorkerOptions,
  Util,
} from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import {
  findIbanRect,
  ibansDiffer,
  type Rect,
  type TextGlyph,
} from "../lib/iban-rect";
import { previewMark } from "../lib/preview-mark";
import { buildVisualInvoicePdf } from "../lib/visual-invoice-pdf";

type PdfTextItem = {
  str: string;
  transform: number[];
  width: number;
  height: number;
};

GlobalWorkerOptions.workerSrc = workerUrl;

type Scene = {
  width: number;
  height: number;
  highlight: Rect | null;
};

type Point = { x: number; y: number };

const LENS = 168;

function isTextItem(item: unknown): item is PdfTextItem {
  if (typeof item !== "object" || item === null || !("str" in item)) return false;
  const candidate = item as { str: unknown; transform: unknown; width: unknown };
  return typeof candidate.str === "string" && Array.isArray(candidate.transform);
}

export function Lupe({ report }: { report: InspectionReport }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lensRef = useRef<HTMLCanvasElement>(null);
  const [scene, setScene] = useState<Scene | null>(null);
  const [focus, setFocus] = useState<Point | null>(null);
  const [park, setPark] = useState<Point | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mark = previewMark(report);
  const visualIban = report.layers.visual?.iban ?? "—";
  const xmlIban = report.layers.xml?.iban ?? "—";
  const mismatch = ibansDiffer(report.layers.visual?.iban, report.layers.xml?.iban);

  // Use id/createdAt — not the report object — so outbox polling cannot
  // remount the PDF and flash the page canvas white every second.
  const highlightNeedle = mark?.needle ?? report.layers.visual?.iban;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    const bytes = buildVisualInvoicePdf(report.layers.visual);
    const task = getDocument({
      data: bytes.slice(),
      standardFontDataUrl: "/standard_fonts/",
    });

    task.promise
      .then(async (pdf) => {
        const page = await pdf.getPage(1);
        const viewport = page.getViewport({ scale: 1.8 });
        if (cancelled) return;
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvas, viewport }).promise;
        const text = await page.getTextContent();
        const glyphs: TextGlyph[] = [];
        for (const item of text.items) {
          if (!isTextItem(item)) continue;
          const tx = Util.transform(viewport.transform, item.transform);
          const fontHeight = Math.hypot(tx[2], tx[3]);
          glyphs.push({
            str: item.str,
            x: tx[4],
            y: tx[5] - fontHeight,
            width: item.width * viewport.scale,
            height: fontHeight,
          });
        }
        const highlight = findIbanRect(glyphs, highlightNeedle);
        const center = highlight
          ? {
              x: highlight.x + highlight.width / 2,
              y: highlight.y + highlight.height / 2,
            }
          : { x: viewport.width / 2, y: viewport.height * 0.28 };
        if (!cancelled) {
          setError(null);
          setScene({ width: viewport.width, height: viewport.height, highlight });
          setFocus(center);
          setPark(center);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setScene(null);
        setError(err instanceof Error ? err.message : "PDF-Render fehlgeschlagen");
      });

    return () => {
      cancelled = true;
      void task.destroy();
    };
  }, [report.id, report.createdAt, highlightNeedle]);

  useEffect(() => {
    const src = canvasRef.current;
    const lens = lensRef.current;
    if (!src || !lens || !focus || !scene) return;
    const zoom = 2.4;
    lens.width = LENS;
    lens.height = LENS;
    const ctx = lens.getContext("2d");
    if (!ctx) return;
    const sample = LENS / zoom;
    ctx.fillStyle = "#f7f4ee";
    ctx.fillRect(0, 0, LENS, LENS);
    ctx.drawImage(
      src,
      focus.x - sample / 2,
      focus.y - sample / 2,
      sample,
      sample,
      0,
      0,
      LENS,
      LENS,
    );
  }, [focus, scene]);

  function moveLens(event: MouseEvent<HTMLDivElement>) {
    const canvas = canvasRef.current;
    if (!canvas || !scene) return;
    const box = canvas.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return;
    setFocus({
      x: ((event.clientX - box.left) / box.width) * scene.width,
      y: ((event.clientY - box.top) / box.height) * scene.height,
    });
  }

  const anchor =
    focus && scene
      ? {
          left: `${(focus.x / scene.width) * 100}%`,
          top: `${(focus.y / scene.height) * 100}%`,
        }
      : null;

  const readout = (
    <div className="lens-plaque" data-testid="lupe-readout">
      <p>
        <span>Sichtbar</span>
        <strong data-testid="lupe-visual">{visualIban}</strong>
      </p>
      <p>
        <span>XML</span>
        <strong data-testid="lupe-xml">{xmlIban}</strong>
      </p>
      {mismatch ? (
        <p className="mismatch-flag" data-testid="lupe-mismatch">
          Abweichung
        </p>
      ) : null}
    </div>
  );

  return (
    <section className="lupe" aria-label="Lupe">
      <div className="lupe-head">
        <h2>Lupe</h2>
        <p>{report.sourceFile}</p>
      </div>
      <div className="page-well">
      <div
        className="page-stage"
        onMouseMove={moveLens}
        onMouseLeave={() => park && setFocus(park)}
      >
        <canvas ref={canvasRef} className="page-canvas" />
        {scene?.highlight ? (
          <div
            className={`iban-hotspot${mark ? ` mark-${mark.tone}` : ""}`}
            style={{
              left: `${(scene.highlight.x / scene.width) * 100}%`,
              top: `${(scene.highlight.y / scene.height) * 100}%`,
              width: `${(scene.highlight.width / scene.width) * 100}%`,
              height: `${(scene.highlight.height / scene.height) * 100}%`,
            }}
          >
            {mark ? (
              <span className={`mark-bang mark-${mark.tone}`} data-testid="preview-mark">
                {mark.symbol}
              </span>
            ) : null}
          </div>
        ) : null}
        {anchor ? (
          <div className="lupe-anchor" style={anchor}>
            <div className="lens-circle" aria-hidden="true">
              <canvas ref={lensRef} />
            </div>
          </div>
        ) : null}
      </div>
      </div>
      {readout}
      {error ? (
        <p className="hint" role="status">
          PDF-Schicht nicht darstellbar: {error}
        </p>
      ) : null}
      {scene && !scene.highlight && !error ? (
        <p className="hint">Die IBAN der sichtbaren Schicht steht nicht auf der PDF-Seite.</p>
      ) : null}
    </section>
  );
}
