import { askText } from "../../app/interaction";
import { useAuditLanguage } from "./language";
import { useEffect, useState } from "react";
import {
  sections,
  generate,
  readiness,
  bundle,
  editable,
  fingerprint,
  approvalRequired,
  approvalSource,
} from "./report";
import { uid, names, type Row, type Store, type FileRec } from "./model";
import { base64 } from "./vault";
import { download } from "./files";
import { Attachments, Viewer, type Save } from "./Attachments";
import { activeMaster, demonstration } from "./native";
import { useApp } from "../../app/context";
import { DocumentTemplates, officeName } from "./DocumentTemplates";
export function Reports({ s, p, save }: { s: Store; p: Row; save: Save }) {
  const { ui } = useAuditLanguage();
  const { t } = useApp();
  const list = sections(s, p).out,
    [selected, select] = useState<string[]>(list.map((x) => x.key)),
    [key, pick] = useState("cover"),
    [issues, setIssues] = useState<string[]>([]),
    [hash, setHash] = useState(""),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false),
    [preview, view] = useState<FileRec | null>(null);
  const section = list.find((x) => x.key === key) || list[0];
  useEffect(() => {
    let alive = true;
    setHash("");
    Promise.all([readiness(s, p), fingerprint(s, p)])
      .then(([i, h]) => {
        if (alive) {
          setIssues(i);
          setHash(h);
        }
      })
      .catch((e) => setErr(String(e)));
    return () => {
      alive = false;
    };
  }, [s, p]);
  async function run(action: string) {
    setBusy(true);
    setErr("");
    try {
      if (action === "zip") {
        const data = await bundle(s, p);
        download(new Blob([new Uint8Array(data)]), "dokumen-audit.zip");
        return;
      }
      if (action === "editable") {
        const x = await editable(s, p, section);
        download(
          new Blob([new Uint8Array(x.data)]),
          officeName(section.key, hash) + "." + x.ext,
        );
        return;
      }
      const final = action === "final",
        history = s.archives.filter((a) => a.program === p.id);
      const reason =
        final && history.length
          ? (await askText(ui("Alasan revisi terkendali?")))
          : "Finalisasi awal";
      if (final && !reason?.trim()) return;
      const pdf = await generate(
        s,
        p,
        action === "one" || action === "signature" || action === "preview"
          ? [section.key]
          : selected,
        final,
        action === "signature",
      );
      const at = new Date().toISOString();
      if (action === "preview") {
        view({
          id: uid(),
          owner: p.id,
          category: "preview",
          name: section.title + ".pdf",
          mime: "application/pdf",
          data: base64(pdf),
          description: "",
          pages: 0,
          at,
        });
        return;
      }
      if (final) {
        const version = history.length + 1;
        await save(
          {
            ...s,
            archives: [
              ...s.archives,
              {
                id: uid(),
                program: p.id,
                title: p.v.name,
                plant: names(s, p.v.plant),
                year: p.v.start.slice(0, 4),
                standards: names(s, p.v.standards),
                version,
                at,
                actor: "Administrator",
                reason: reason!,
                pdf: base64(pdf),
                snapshot: JSON.stringify({
                  program: p,
                  sections: list.map((x) => ({ ...x, file: x.file?.id })),
                  templates: s.rows.filter((x) => x.kind === "template"),
                  signed: s.files.filter(
                    (x) =>
                      x.owner === p.id &&
                      (x.source === hash || x.source?.startsWith(hash + ".")),
                  ),
                  hash,
                }),
              },
            ],
          },
          "Finalisasi v" + version,
        );
      }
      download(
        new Blob([pdf]),
        (final ? "Final" : action === "one" ? section.title : "Draf") + ".pdf",
      );
    } catch (e) {
      setErr(String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel panel-pad">
      <h2>{p.v.name}</h2>
      <p>
        {ui("Kesiapan final ·")}{" "}
        {hash
          ? issues.length + " " + ui("item perlu ditinjau")
          : ui("Memeriksa…")}
      </p>
      <details>
        <summary>{ui("Rincian kesiapan")}</summary>
        <ul>
          {issues.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ul>
      </details>
      <label className="field">
        {ui("Dokumen individual")}
        <select value={section.key} onChange={(e) => pick(e.target.value)}>
          {list.map((x, i) => (
            <option value={x.key} key={x.key}>
              {i + 1}. {x.title}
            </option>
          ))}
        </select>
      </label>
      <DocumentTemplates
        key={section.key}
        s={s}
        p={p}
        section={section}
        hash={hash}
        save={save}
      />
      {demonstration(p) && !activeMaster(s, section.key) && (
        <small>
          {t(
            "Synthetic format for demonstration",
            "Format sintetis untuk simulasi",
          )}
        </small>
      )}
      <div className="button-list">
        {[
          ["preview", "Pratinjau PDF"],
          ["one", "Unduh PDF"],
          ["signature", "Cetak untuk tanda tangan"],
          ["editable", "Unduh Word / Excel"],
          ["zip", "Unduh ZIP"],
        ].map(([id, l]) => (
          <button
            key={id}
            disabled={
              busy ||
              !hash ||
              (id === "signature" && !approvalRequired(section.key)) ||
              (id === "editable" && !section.headers.length)
            }
            onClick={() => void run(id)}
          >
            {ui(l)}
          </button>
        ))}
      </div>
      {approvalRequired(section.key) && hash && (
        <Attachments
          s={s}
          owner={p.id}
          save={save}
          categories={["signed:" + section.key]}
          single
          source={approvalSource(s, p, section.key, hash)}
        />
      )}
      <details>
        <summary>
          {ui("Pilih bagian draf (")}
          {selected.length})
        </summary>
        {list.map((x) => (
          <label className="ia-check" key={x.key}>
            <input
              type="checkbox"
              checked={selected.includes(x.key)}
              onChange={(e) =>
                select(
                  e.target.checked
                    ? [...selected, x.key]
                    : selected.filter((k) => k !== x.key),
                )
              }
            />
            {x.title}
          </label>
        ))}
      </details>
      <div className="button-list">
        <button
          disabled={busy || !selected.length}
          onClick={() => void run("draft")}
        >
          {ui("Unduh draf gabungan")}
        </button>
        <button
          className="primary"
          disabled={busy || !hash || !!issues.length}
          onClick={() => void run("final")}
        >
          {ui("Finalisasi & arsip PDF")}
        </button>
      </div>
      {busy && <p>{ui("Menyiapkan dokumen…")}</p>}
      {err && <p role="alert">{err}</p>}
      {preview && <Viewer file={preview} close={() => view(null)} />}
    </section>
  );
}
