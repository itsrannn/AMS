import { importMasterPack, missingFonts, pdfFonts } from "./masterImport";
import { useState } from "react";
import { useApp } from "../../app/context";
import { Field } from "../../components/Common";
import { ingest, download, blobOf } from "./files";
import { Viewer, type Save } from "./Attachments";
import { inspectMaster, nativeFile } from "./native";
import { bytes } from "./vault";
import { sectionNames, uid, type FileRec, type Store } from "./model";

export function TemplateLibrary({ s, save }: { s: Store; save: Save }) {
  const { t } = useApp(),
    [number, setNumber] = useState("01"),
    [revision, rev] = useState(""),
    [effective, date] = useState(""),
    [code, setCode] = useState(""),
    [original, setOriginal] = useState<File>(),
    [preview, setPreview] = useState<File>(),
    [dates, setDates] = useState<Record<string, string>>({}),
    [review, setReview] = useState(""),
    [err, error] = useState(""),
    [busy, work] = useState(false),
    [view, show] = useState<FileRec | null>(null),
    [reset, setReset] = useState(0),
    [notice, message] = useState("");
  const versions = s.rows.filter(
    (r) => r.kind === "template" && r.v.nativeFile && r.v.section === number,
  );
  async function add() {
    if (!original || !revision.trim() || !effective) return;
    work(true);
    error("");
    try {
      if (versions.some((r) => r.v.revision === revision.trim()))
        throw Error(t("Revision already exists", "Revisi sudah ada"));
      const id = uid(),
        master = await ingest(original, id, "master"),
        isPdf = number === "06";
      const ext = ["03", "04", "08"].includes(number)
        ? "xlsx"
        : isPdf
          ? "pdf"
          : "docx";
      if (!master.name.toLowerCase().endsWith("." + ext))
        throw Error(
          t("Required format", "Format yang diperlukan") + " · " + ext,
        );
      const mapping = isPdf ? [] : inspectMaster(bytes(master.data));
      const pdf = preview
        ? await ingest(preview, id, "master-preview", true)
        : isPdf
          ? master
          : null;
      if (!pdf)
        throw Error(
          t(
            "Attach the master PDF exported in Office",
            "Sertakan PDF master yang dicetak dari Office",
          ),
        );
      const row = {
        id,
        kind: "template" as const,
        v: {
          name: sectionNames[Number(number) - 1],
          section: number,
          code,
          revision: revision.trim(),
          effective,
          status: "Arsip",
          validation: "pending",
          mapping: mapping.join(", "),
          nativeFile: master.id,
          preview: pdf.id,
          fonts: (await pdfFonts(pdf)).join(", "),
        },
      };
      await save(
        {
          ...s,
          rows: [...s.rows, row],
          files: [...s.files, master, ...(pdf.id === master.id ? [] : [pdf])],
        },
        "Import master " + number + " · " + revision,
      );
      setOriginal(undefined);
      setPreview(undefined);
      rev("");
      setReset((n) => n + 1);
    } catch (e) {
      error(String(e));
    } finally {
      work(false);
    }
  }
  async function activate(id: string) {
    const target = versions.find((r) => r.id === id);
    if (
      review !== id ||
      !target ||
      !(dates[id] || target.v.effective) ||
      missingFonts(target.v.requiredFonts || "", target.v.fonts || "").length
    )
      return;
    work(true);
    try {
      const rows = s.rows.map((r) =>
        r.kind !== "template" || r.v.section !== number
          ? r
          : r.id === id
            ? {
                ...r,
                v: {
                  ...r.v,
                  status: "Aktif",
                  validation: "approved",
                  effective: dates[id] || r.v.effective,
                },
              }
            : { ...r, v: { ...r.v, status: "Arsip" } },
      );
      await save(
        { ...s, rows },
        "Activate reviewed master " + number + " · " + id,
      );
      setReview("");
    } catch (e) {
      error(String(e));
    } finally {
      work(false);
    }
  }
  return (
    <section className="panel panel-pad">
      <h2>{t("Document templates", "Template dokumen")}</h2>
      <p>
        {t(
          "Import a cleaned Office master once. Compare its exported PDF before activating a revision.",
          "Impor master Office yang sudah dibersihkan satu kali. Bandingkan PDF cetaknya sebelum mengaktifkan revisi.",
        )}
      </p>
      <Field
        name={t(
          "Import private template package (.zip)",
          "Impor paket master privat (.zip)",
        )}
      >
        <input
          type="file"
          accept=".zip"
          disabled={busy}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            work(true);
            error("");
            try {
              const { next, n } = await importMasterPack(s, f);
              if (n) await save(next, "Import master package");
              message(t("Imported revisions", "Revisi diimpor") + " · " + n);
            } catch (e) {
              error(String(e));
            } finally {
              work(false);
            }
          }}
        />
      </Field>
      {notice && <p role="status">{notice}</p>}
      <Field wide name={t("Document type", "Jenis dokumen")}>
        <select
          value={number}
          onChange={(e) => {
            setNumber(e.target.value);
            setReview("");
            setOriginal(undefined);
            setPreview(undefined);
            setReset((n) => n + 1);
          }}
        >
          {sectionNames.map((n, i) => (
            <option key={n} value={String(i + 1).padStart(2, "0")}>
              {n}
            </option>
          ))}
        </select>
      </Field>
      <details>
        <summary>
          {t("Import individual revision", "Impor revisi satuan")}
        </summary>
        <form
          className="form-grid"
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
        >
          <Field name={t("Document code", "Kode dokumen")}>
            <input value={code} onChange={(e) => setCode(e.target.value)} />
          </Field>
          <Field name={t("Revision", "Revisi")}>
            <input
              required
              value={revision}
              onChange={(e) => rev(e.target.value)}
            />
          </Field>
          <Field name={t("Effective date", "Tanggal efektif")}>
            <input
              required
              type="date"
              value={effective}
              onChange={(e) => date(e.target.value)}
            />
          </Field>
          <Field name={t("Mapped master", "Master dengan pemetaan")}>
            <input
              key={"source" + reset}
              required
              type="file"
              accept={
                number === "06"
                  ? ".pdf"
                  : ["03", "04", "08"].includes(number)
                    ? ".xlsx"
                    : ".docx"
              }
              onChange={(e) => setOriginal(e.target.files?.[0])}
            />
          </Field>
          {number !== "06" && (
            <Field name={t("Master PDF proof", "PDF pembanding master")}>
              <input
                key={"proof" + reset}
                required
                type="file"
                accept=".pdf"
                onChange={(e) => setPreview(e.target.files?.[0])}
              />
            </Field>
          )}
          <div className="actions wide">
            <button className="primary" disabled={busy}>
              {t("Import revision", "Impor revisi")}
            </button>
          </div>
        </form>
      </details>
      <div className="ia-revisions">
        {versions
          .slice()
          .reverse()
          .map((r) => {
            const f = nativeFile(s, r)!,
              pdf = s.files.find((a) => a.id === r.v.preview);
            const missing = missingFonts(
              r.v.requiredFonts || "",
              r.v.fonts || "",
            );
            return (
              <article key={r.id}>
                <strong>{r.v.original || f.name}</strong>
                <p>
                  {f.name} · {r.v.fonts || "PDF"}
                </p>
                {r.v.notes && <p>{r.v.notes}</p>}
                {missing.length > 0 && (
                  <p role="alert">
                    {t(
                      "Proof missing source fonts",
                      "Font sumber belum ada di PDF pembanding",
                    )}{" "}
                    · {missing.join(", ")}
                  </p>
                )}
                {r.v.status !== "Aktif" && (
                  <Field name={t("Replace review PDF", "Ganti PDF pembanding")}>
                    <input
                      type="file"
                      accept=".pdf"
                      disabled={busy}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        work(true);
                        try {
                          const proof = await ingest(
                            file,
                            r.id,
                            "master-preview",
                            true,
                          );
                          const fonts = (await pdfFonts(proof)).join(", ");
                          await save(
                            {
                              ...s,
                              files: [...s.files, proof],
                              rows: s.rows.map((v) =>
                                v.id === r.id
                                  ? {
                                      ...v,
                                      v: { ...v.v, preview: proof.id, fonts },
                                    }
                                  : v,
                              ),
                            },
                            "Review PDF " + r.id,
                          );
                          setReview("");
                        } catch (e) {
                          error(String(e));
                        } finally {
                          work(false);
                        }
                      }}
                    />
                  </Field>
                )}
                <p>
                  {r.v.code} · {t("Revision", "Revisi")} {r.v.revision} ·{" "}
                  {r.v.effective} ·{" "}
                  {r.v.status === "Aktif"
                    ? t("Active", "Aktif")
                    : r.v.validation === "pending"
                      ? t("Pending review", "Menunggu validasi")
                      : t("Archived", "Diarsipkan")}
                </p>
                <details>
                  <summary>{t("Field mapping", "Pemetaan field")}</summary>
                  {r.v.mapping || t("Locked PDF", "PDF terkunci")}
                </details>
                <div className="button-list">
                  <button onClick={() => download(blobOf(f), f.name)}>
                    {t("Download master", "Unduh master")}
                  </button>
                  {pdf && (
                    <button onClick={() => show(pdf)}>
                      {t("Preview master", "Pratinjau master")}
                    </button>
                  )}
                </div>
                {r.v.status !== "Aktif" && (
                  <>
                    <Field
                      name={t(
                        "Revision effective date",
                        "Tanggal berlaku revisi",
                      )}
                    >
                      <input
                        type="date"
                        required
                        value={dates[r.id] ?? r.v.effective ?? ""}
                        onChange={(e) =>
                          setDates({ ...dates, [r.id]: e.target.value })
                        }
                      />
                    </Field>
                    <label>
                      <input
                        type="checkbox"
                        checked={review === r.id}
                        onChange={(e) =>
                          setReview(e.target.checked ? r.id : "")
                        }
                      />{" "}
                      {t(
                        "I verified the mappings, source fonts and print layout",
                        "Saya sudah memeriksa pemetaan, font asli, dan tata letak cetak",
                      )}
                    </label>{" "}
                    <button
                      disabled={
                        busy ||
                        review !== r.id ||
                        !(dates[r.id] ?? r.v.effective) ||
                        !!missing.length
                      }
                      onClick={() => void activate(r.id)}
                    >
                      {t("Activate revision", "Aktifkan revisi")}
                    </button>
                  </>
                )}
              </article>
            );
          })}
      </div>
      {err && <p role="alert">{err}</p>}
      {view && <Viewer file={view} close={() => show(null)} />}
    </section>
  );
}
