import { askConfirm } from "../../app/interaction";
import {
  hasOfficeFolder,
  selectOfficeFolder,
  renderOffice,
} from "./officeQueue";
import { missingFonts, pdfFonts } from "./masterImport";
import { useEffect, useState } from "react";
import { useAuditLanguage } from "./language";
import { useApp } from "../../app/context";
import { Field } from "../../components/Common";
import {
  fields,
  findings,
  groups,
  ids,
  lookup,
  names,
  of,
  validate,
  type Store,
  type Row,
  type FileRec,
} from "./model";
import {
  activeMaster,
  family,
  demonstration,
  rendered,
  fillMaster,
} from "./native";
import { blobOf, download, ingest } from "./files";
import { type Save } from "./Attachments";
import type { Section } from "./report";
import "./documents.css";

type Patch = Record<string, Record<string, string>>;
export function applyDocumentEdits(s: Store, changes: Patch) {
  const next = {
    ...s,
    rows: s.rows.map((r) =>
      changes[r.id] ? { ...r, v: { ...r.v, ...changes[r.id] } } : r,
    ),
  };
  for (const id of Object.keys(changes)) {
    const row = lookup(next, id),
      old = lookup(s, id);
    if (!row || !old) throw Error("Missing source record");
    validate(next, row, old);
  }
  return next;
}
export const officeName = (key: string, hash: string) =>
  key + "-" + hash.replace(/[^A-Za-z0-9_-]/g, "");
function Pdf({ file, title }: { file: FileRec; title: string }) {
  const [url, set] = useState("");
  useEffect(() => {
    const value = URL.createObjectURL(blobOf(file));
    set(value);
    return () => URL.revokeObjectURL(value);
  }, [file]);
  return (
    <div className="ia-paper-pane">
      <h4>{title}</h4>
      {url && (
        <object
          key={url}
          data={url + "#view=FitH&toolbar=1"}
          type="application/pdf"
          aria-label={title}
        >
          <button onClick={() => download(blobOf(file), file.name)}>
            {title} ↓
          </button>
        </object>
      )}
    </div>
  );
}
const edits: Record<string, string[]> = {
  cover: ["start", "end", "plant", "standards", "team", "mr", "manager"],
  notice: [
    "start",
    "end",
    "plant",
    "standards",
    "lead",
    "notice",
    "place",
    "mr",
  ],
  schedule: ["number", "name", "date", "start", "end", "auditors", "documents"],
  summary: [],
  combined: ["name", "cause", "correction", "action"],
  group: ["name", "cause", "correction", "action", "target"],
  capa: ["name", "cause", "correction", "action", "pic", "target", "status"],
};
export function DocumentTemplates({
  s,
  p,
  section,
  hash,
  save,
}: {
  s: Store;
  p: Row;
  section: Section;
  hash: string;
  save: Save;
}) {
  const { ui } = useAuditLanguage();
  const { t } = useApp(),
    [edit, setEdit] = useState(false),
    [changes, setChanges] = useState<Patch>({}),
    [compare, show] = useState(false),
    [err, error] = useState(""),
    [busy, work] = useState(false);
  const dirty = Object.keys(changes).length > 0;
  useEffect(() => {
    if (!dirty) return;
    const leave = (e: BeforeUnloadEvent) => e.preventDefault();
    const confirmNav = async (e: Event) => {
      const el=e.target as Element
      const control=el.closest<HTMLElement>("a,button,summary,select")
      if(!control||el.closest(".ia-edit-pane,.ams-panel"))return
      e.stopImmediatePropagation()
      e.preventDefault()
      if(await askConfirm(t("Discard unsaved document changes?","Buang perubahan dokumen yang belum disimpan?")) && control.isConnected){
        document.removeEventListener("click",confirmNav,true)
        window.removeEventListener("beforeunload",leave)
        setChanges({})
        control.click()
      }
    };
    window.addEventListener("beforeunload", leave);
    document.addEventListener("click", confirmNav, true);
    return () => {
      window.removeEventListener("beforeunload", leave);
      document.removeEventListener("click", confirmNav, true);
    };
  }, [dirty, t]);
  const master = activeMaster(s, section.key),
    reference = s.files.find((a) => master && a.id === master.v.preview),
    type = family(section.key),
    demo = demonstration(p) && !master;
  const pdf =
    section.file?.mime === "application/pdf"
      ? section.file
      : rendered(s, p, section.key, hash) ||
        (type === "divider" ? reference : undefined) ||
        (demo
          ? s.files.find(
              (a) =>
                a.owner === p.id &&
                a.category === "signed:" + section.key &&
                a.source === hash,
            )
          : undefined);
  const group = groups(s, p.id).find((g) => "group-" + g.id === section.key),
    related = groups(s, p.id).flatMap((g) => findings(s, g.id));
  const rows =
    type === "schedule"
      ? groups(s, p.id)
      : type === "group" && group
        ? findings(s, group.id)
        : type === "capa"
          ? related.filter((f) => "capa-" + f.id === section.key)
          : type === "combined"
            ? related
            : [p];
  function change(r: Row, k: string, value: string) {
    setChanges((prev) => ({
      ...prev,
      [r.id]: {
        ...prev[r.id],
        [k]: value,
        ...(k === "status" && r.v.status === "Closed" && value === "In Progress"
          ? {
              closed: "",
              result: "Not Yet Verified",
              verified: "",
              verificationNotes: "",
            }
          : {}),
      },
    }));
  }
  async function persist() {
    work(true);
    try {
      await save(applyDocumentEdits(s, changes), "Edit " + section.key);
      setChanges({});
      setEdit(false);
      error("");
    } catch (e) {
      error(String(e));
    } finally {
      work(false);
    }
  }
  async function upload(file: File, fromOffice = false) {
    work(true);
    try {
      if (!fromOffice && file.name !== officeName(section.key, hash) + ".pdf")
        throw Error(
          t(
            "Use the filename of the current Office export",
            "Gunakan nama file dari ekspor Office terkini",
          ),
        );
      const a = await ingest(file, p.id, "native-pdf:" + section.key, true);
      const absent = missingFonts(
        master?.v.requiredFonts || "",
        (await pdfFonts(a)).join(", "),
      );
      if (absent.length)
        throw Error(
          t("Missing source fonts", "Font sumber belum tersedia") +
            " · " +
            absent.join(", "),
        );
      await save(
        {
          ...s,
          files: [
            ...s.files.filter(
              (v) => !(v.owner === p.id && v.category === a.category),
            ),
            { ...a, source: hash },
          ],
        },
        "Import Office PDF " + section.key,
      );
      error("");
    } catch (e) {
      error(String(e));
    } finally {
      work(false);
    }
  }
  return (
    <div className="ia-document">
      <div className="ia-doc-tools">
        <strong>{section.title}</strong>
        {master && <small>Rev. {master.v.revision}</small>}
        {!!edits[type]?.length && (
          <button onClick={() => setEdit(true)}>
            {t("Edit content", "Edit isi dokumen")}
          </button>
        )}
        {reference && (
          <button onClick={() => show(!compare)}>
            {t("Compare master", "Bandingkan master")}
          </button>
        )}
      </div>
      {master && type !== "divider" && (
        <div className="ia-doc-tools">
          <button
            disabled={busy || !hash}
            onClick={async () => {
              work(true);
              error("");
              try {
                if (!hasOfficeFolder()) await selectOfficeFolder();
                const x = fillMaster(s, p, section.key);
                await upload(
                  await renderOffice(
                    x.ext,
                    x.data,
                    master.v.requiredFonts || "",
                  ),
                  true,
                );
              } catch (e) {
                error(String(e));
              } finally {
                work(false);
              }
            }}
          >
            {t("Render with desktop Office", "Cetak melalui Office desktop")}
          </button>
          <a href={import.meta.env.BASE_URL + "tools/Render-AMS.ps1"} download>
            {t("Download desktop companion", "Unduh pendamping Office")}
          </a>
        </div>
      )}
      <div className="ia-doc-columns">
        {compare && reference && (
          <Pdf file={reference} title={t("Original master", "Master asli")} />
        )}
        {pdf ? (
          <Pdf file={pdf} title={t("Document mode", "Mode dokumen")} />
        ) : (
          <p className="ia-doc-empty">
            {master
              ? t(
                  "Export the filled Office document, save it as PDF with the same filename, then attach it below for preview, printing and assembly.",
                  "Ekspor dokumen Office terisi, simpan sebagai PDF dengan nama yang sama, lalu lampirkan di bawah untuk pratinjau, cetak, dan penggabungan.",
                )
              : demo
                ? t(
                    "Synthetic example. Use the PDF preview to see this demonstration.",
                    "Contoh sintetis. Gunakan pratinjau PDF untuk melihat simulasi.",
                  )
                : t(
                    "Configure this master in Settings → Document templates.",
                    "Atur master ini melalui Pengaturan → Template dokumen.",
                  )}
          </p>
        )}
      </div>
      {master && type !== "divider" && (
        <Field name={t("PDF rendered in Office", "PDF hasil cetak Office")}>
          <input
            type="file"
            accept=".pdf"
            disabled={busy || !hash}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void upload(f);
              e.target.value = "";
            }}
          />
        </Field>
      )}
      {edit && (
        <section className="ia-edit-pane">
          <h3>{t("Edit mode", "Mode edit")}</h3>
          <p>
            {t(
              "Shared fields update all documents that use this record.",
              "Kolom bersama memperbarui semua dokumen yang memakai rekaman ini.",
            )}{" "}
            {type === "cover" || type === "notice"
              ? "Cover · Pemberitahuan · Jadwal"
              : "IFR-MRV-014-05 · CAPA · Laporan gabungan"}
          </p>
          {rows.map((r) => (
            <fieldset key={r.id}>
              <legend>{r.v.name}</legend>
              <div className="form-grid">
                {(edits[type] || []).map((k) => {
                  const spec = fields[r.kind].find(([key]) => key === k);
                  if (!spec) return null;
                  const v = changes[r.id]?.[k] ?? r.v[k] ?? "",
                    ty = spec[2] || "",
                    ref = ty.split("@")[1] as Row["kind"],
                    multi = ty.startsWith("*");
                  return (
                    <Field key={k} name={ui(spec[1])} wide={ty === "long"}>
                      {ref || ty.includes("|") ? (
                        <select
                          multiple={multi}
                          value={multi ? ids(v) : v}
                          onChange={(e) =>
                            change(
                              r,
                              k,
                              multi
                                ? Array.from(
                                    e.target.selectedOptions,
                                    (o) => o.value,
                                  ).join(",")
                                : e.target.value,
                            )
                          }
                        >
                          {!multi && <option />}
                          {(ref
                            ? of(s, ref).map((x) => [x.id, names(s, x.id)])
                            : ty.split("|").map((x) => [x, x])
                          ).map(([id, label]) => (
                            <option key={id} value={id}>
                              {ref ? label : ui(label)}
                            </option>
                          ))}
                        </select>
                      ) : ty === "long" ? (
                        <textarea
                          value={v}
                          onChange={(e) => change(r, k, e.target.value)}
                        />
                      ) : (
                        <input
                          type={ty || "text"}
                          value={v}
                          onChange={(e) => change(r, k, e.target.value)}
                        />
                      )}
                    </Field>
                  );
                })}
              </div>
            </fieldset>
          ))}
          <div className="button-list">
            <button disabled={!dirty || busy} onClick={() => void persist()}>
              {t("Save document changes", "Simpan perubahan dokumen")}
            </button>
            <button
              onClick={() => {
                setEdit(false);
                setChanges({});
                error("");
              }}
            >
              {t("Cancel", "Batal")}
            </button>
          </div>
        </section>
      )}
      {err && <p role="alert">{err}</p>}
    </div>
  );
}
