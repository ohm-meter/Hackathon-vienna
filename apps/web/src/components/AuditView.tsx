import { useCallback, useEffect, useState } from "react";
import {
  auditBanner,
  auditRows,
  fetchAudit,
  type AuditPayload,
} from "../lib/audit-view";

/** RR-21: the audit log, newest first, with the hash-chain check on top. */
export function AuditView() {
  const [payload, setPayload] = useState<AuditPayload | null>(null);
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    void fetchAudit().then((r) => {
      setPayload(r.payload);
      setError(r.error);
      setLoading(false);
      setCheckedAt(new Date());
    });
  }, []);

  useEffect(() => {
    load();
    const t = window.setInterval(load, 3000);
    return () => window.clearInterval(t);
  }, [load]);

  const banner = auditBanner(payload, error);
  const rows = payload ? auditRows(payload.entries) : [];

  return (
    <section className="audit-view" data-testid="audit-view" aria-busy={loading}>
      <div className={`audit-banner ${banner.tone}`} data-testid="audit-banner" data-tone={banner.tone}>
        <span>{banner.text}</span>
        <span className="audit-checked">
          {checkedAt ? `geprüft ${checkedAt.toLocaleTimeString("de-AT")}` : ""}
          <button
            type="button"
            className="btn-secondary"
            data-testid="audit-recheck"
            disabled={loading}
            onClick={load}
          >
            {loading ? "Prüfe …" : "Kette jetzt prüfen"}
          </button>
        </span>
      </div>
      <p className="hint">
        Nur anhängen, nie umschreiben. Jede Zeile enthält den Hash der vorigen — eine
        geänderte, gelöschte oder vertauschte Zeile bricht die Kette; ein gekürztes Ende
        zeigt nur der Vergleich mit einem notierten Anker. Prüfen im Terminal:{" "}
        <code>pnpm auditlog:verify</code>. Die Ansicht prüft alle 3 Sekunden neu. Namen
        (Prüfer:in, oben) sind selbst eingetragen, kein Login.
      </p>
      {rows.length === 0 ? null : (
        <ol className="audit-list">
          {rows.map((r) => (
            <li
              key={r.seq}
              className={`audit-row ${r.againstCode ? "against-code" : ""}`}
              data-testid={`audit-row-${r.seq}`}
            >
              <div className="audit-row-head">
                <span className="audit-seq">#{r.seq}</span>
                <span className="audit-kind">{r.kind}</span>
                <time dateTime={r.at}>{new Date(r.at).toLocaleString("de-AT")}</time>
                <span className="audit-who">{r.reviewer}</span>
              </div>
              <p className="audit-title">
                {r.title}
                {r.againstCode ? (
                  <strong className="audit-flag"> · Vorschlag gegen das Code-Urteil</strong>
                ) : null}
              </p>
              {r.details.length > 0 ? (
                <ul className="audit-details">
                  {r.details.map((d, i) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
