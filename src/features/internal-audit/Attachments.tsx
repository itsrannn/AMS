import { askConfirm } from "../../app/interaction";
import { useAuditLanguage } from "./language";
import { useEffect, useState } from "react";
import { ingest, download, blobOf } from "./files";
import type { Store, FileRec } from "./model";
import { Modal, Field } from "../../components/Common";
export type Save = (next: Store, action: string) => Promise<void>;
export function Viewer({ file, close }: { file: FileRec; close: () => void }) {
  const { ui } = useAuditLanguage();
  const [url, set] = useState("");
  useEffect(() => {
    const u = URL.createObjectURL(blobOf(file));
    set(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return (
    <Modal title={file.name} close={close}>
      {file.mime === "application/pdf" ? (
        <iframe className="ia-preview" src={url} title={file.name} />
      ) : file.mime.startsWith("image/") ? (
        <img src={url} alt={file.description || file.name} />
      ) : (
        <p>
          {ui(
            "Pratinjau dokumen Office tersedia setelah versi PDF dilampirkan.",
          )}
        </p>
      )}
    </Modal>
  );
}
export function Attachments({
  s,
  save,
  owner,
  categories,
  single = false,
  source,
}: {
  s: Store;
  save: Save;
  owner: string;
  categories: string[];
  single?: boolean;
  source?: string;
}) {
  const { ui } = useAuditLanguage();
  const [preview, setPreview] = useState<FileRec | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function upload(
    files: FileList | null,
    cat: string,
    replace?: FileRec,
    alt?: FileRec,
  ) {
    if (!files?.length) return;
    setBusy(true);
    setError("");
    try {
      const adds = await Promise.all(
        Array.from(files).map((f) => ingest(f, owner, cat, single || !!alt)),
      );
      const kept = s.files.filter(
        (a) =>
          !(replace && (a.id === replace.id || a.pdfFor === replace.id)) &&
          !(alt && a.pdfFor === alt.id) &&
          !(
            single &&
            a.owner === owner &&
            a.category === cat &&
            !cat.startsWith("signed:")
          ),
      );
      await save(
        {
          ...s,
          files: [
            ...kept,
            ...adds.map((a) => ({ ...a, pdfFor: alt?.id, source })),
          ],
        },
        "Unggah " + cat,
      );
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      {categories.map((cat) => {
        const list = s.files.filter(
          (a) => a.owner === owner && a.category === cat && !a.pdfFor,
        );
        return (
          <fieldset
            key={cat}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (!busy && (!single || e.dataTransfer.files.length === 1))
                void upload(e.dataTransfer.files, cat);
            }}
          >
            <legend>
              {ui(cat.startsWith("signed:") ? "PDF pengesahan" : cat)}
            </legend>
            <Field
              name={ui(
                single
                  ? "Unggah / ganti PDF"
                  : "Tambah bukti atau seret file ke sini",
              )}
            >
              <input
                disabled={busy}
                type="file"
                multiple={!single}
                accept={single ? ".pdf" : ".jpg,.jpeg,.png,.pdf,.docx,.xlsx"}
                onChange={(e) => {
                  void upload(e.target.files, cat);
                  e.target.value = "";
                }}
              />
            </Field>
            {list.map((a, i) => {
              const alt = s.files.find((x) => x.pdfFor === a.id);
              return (
                <div className="ia-file" key={a.id}>
                  <strong>{a.name}</strong>
                  <small>
                    {a.at.slice(0, 10)} · {a.pages || "—"}
                    {ui("halaman")}{" "}
                    {source && a.source !== source
                      ? " · " + ui("Perlu pengesahan ulang")
                      : ""}
                  </small>
                  <div className="inline">
                    <button onClick={() => setPreview(alt || a)}>
                      {ui("Pratinjau")}
                    </button>
                    <button onClick={() => download(blobOf(a), a.name)}>
                      {ui("Unduh asli")}
                    </button>
                    <button
                      disabled={!i}
                      onClick={() => {
                        const files = [...s.files],
                          j = files.indexOf(a),
                          k = files.indexOf(list[i - 1]);
                        [files[j], files[k]] = [files[k], files[j]];
                        void save({ ...s, files }, "Urutkan lampiran");
                      }}
                    >
                      ↑
                    </button>
                    <button
                      onClick={async () => {
                        if ((await askConfirm(ui("Hapus lampiran ini?"))))
                          void save(
                            {
                              ...s,
                              files: s.files.filter(
                                (x) => x.id !== a.id && x.pdfFor !== a.id,
                              ),
                            },
                            "Hapus lampiran",
                          );
                      }}
                    >
                      {ui("Hapus")}
                    </button>
                  </div>
                  {!single && (
                    <>
                      <Field name={ui("Deskripsi")}>
                        <input
                          defaultValue={a.description}
                          onBlur={(e) => {
                            if (e.target.value !== a.description)
                              void save(
                                {
                                  ...s,
                                  files: s.files.map((x) =>
                                    x.id === a.id
                                      ? { ...x, description: e.target.value }
                                      : x,
                                  ),
                                },
                                "Edit keterangan bukti",
                              );
                          }}
                        />
                      </Field>
                      <Field name={ui("Ganti file")}>
                        <input
                          type="file"
                          onChange={(e) => void upload(e.target.files, cat, a)}
                        />
                      </Field>
                      {a.mime.includes("officedocument") && (
                        <Field
                          name={
                            ui("Versi PDF untuk laporan") + (alt ? "✓" : "")
                          }
                        >
                          <input
                            type="file"
                            accept=".pdf"
                            onChange={(e) =>
                              void upload(e.target.files, cat, undefined, a)
                            }
                          />
                        </Field>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </fieldset>
        );
      })}
      {error && <p role="alert">{error}</p>}
      {preview && <Viewer file={preview} close={() => setPreview(null)} />}
    </div>
  );
}
