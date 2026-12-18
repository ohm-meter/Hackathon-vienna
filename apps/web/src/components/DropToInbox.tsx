import { useEffect, useState } from "react";
import { safeInboxName, UPLOAD_REJECT_COPY, type UploadReject } from "../lib/inbox-upload";

type Note = { kind: "ok" | "error"; text: string };

/**
 * RR-19: drop PDFs anywhere on the page → saved into inbox/ by the dev
 * server; `pnpm agent:watch` checks them and the desk refreshes (RR-14).
 * Nothing is sent or paid.
 */
export function DropToInbox() {
  const [over, setOver] = useState(false);
  const [notes, setNotes] = useState<Note[]>([]);

  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes("Files");
    const onEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth += 1;
      setOver(true);
    };
    const onLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setOver(false);
    };
    const onOver = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setOver(false);
      const files = [...(e.dataTransfer?.files ?? [])];
      void Promise.all(files.map(upload)).then((results) => setNotes(results));
    };
    window.addEventListener("dragenter", onEnter);
    window.addEventListener("dragleave", onLeave);
    window.addEventListener("dragover", onOver);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragenter", onEnter);
      window.removeEventListener("dragleave", onLeave);
      window.removeEventListener("dragover", onOver);
      window.removeEventListener("drop", onDrop);
    };
  }, []);

  useEffect(() => {
    if (notes.length === 0) return;
    const t = setTimeout(() => setNotes([]), 6000);
    return () => clearTimeout(t);
  }, [notes]);

  return (
    <>
      {over ? (
        <div className="drop-overlay" data-testid="drop-overlay">
          <p>PDF hier ablegen → inbox/</p>
          <p className="drop-sub">Wird geprüft, nicht gesendet, nicht gezahlt.</p>
        </div>
      ) : null}
      {notes.length > 0 ? (
        <ul className="drop-notes" data-testid="drop-notes" aria-live="polite">
          {notes.map((n, i) => (
            <li key={i} className={`drop-note ${n.kind}`}>{n.text}</li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

async function upload(file: File): Promise<Note> {
  const name = safeInboxName(file.name);
  if (!name) return { kind: "error", text: `${file.name}: ${UPLOAD_REJECT_COPY.bad_name}` };
  try {
    const res = await fetch(`/api/inbox?name=${encodeURIComponent(name)}`, {
      method: "POST",
      headers: { "Content-Type": "application/pdf" },
      body: file,
    });
    if (res.ok) return { kind: "ok", text: `${name} liegt in inbox/ — Prüfung läuft …` };
    const body = (await res.json().catch(() => null)) as { reason?: UploadReject } | null;
    const reason = body?.reason && body.reason in UPLOAD_REJECT_COPY ? body.reason : "write_failed";
    return { kind: "error", text: `${name}: ${UPLOAD_REJECT_COPY[reason]}` };
  } catch {
    return { kind: "error", text: `${name}: ${UPLOAD_REJECT_COPY.write_failed}` };
  }
}
