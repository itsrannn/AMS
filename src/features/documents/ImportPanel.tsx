import {Dialog} from "./Dialog";
import { useMemo, useState } from "react";
import { useApp } from "../../app/context";
import type { Props, Category } from "./model";
import { defaults, parse, preview, upper, type Sheet } from "./batch";
import { cloudLogout } from "../internal-audit/session";

export function ImportPanel({
  w,
  save,close,template,
}: {close:()=>void;template:()=>Promise<void>;
  w: Props["w"];
  save: Props["save"];
}) {
  const { t } = useApp();
  const types = w.types ?? defaults;
  const [sheets, set] = useState<Sheet[]>([]),
    [msg, show] = useState(""),
    [busy, wait] = useState(false);
  const [draft, edit] = useState<Category & { original?: string }>();
  const batch = useMemo(
    () => preview(w, sheets, types, t),
    [w, sheets, types, t],
  );
  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    wait(true);
    show("");
    try {
      await fn();
    } catch (e) {
      show(e instanceof Error ? e.message : t("Failed", "Gagal"));
    } finally {
      wait(false);
    }
  };
  function change(i: number, patch: Partial<Sheet>) {
    set(sheets.map((s, j) => (i === j ? { ...s, ...patch } : s)));
  }
  const options = types
    .filter((x) => x.active)
    .map((x) => (
      <option key={x.code} value={x.code}>
        {x.code} · {x.name}
      </option>
    ));
  return (
    <Dialog title={t("Import Excel","Impor Excel")} busy={busy} close={close}>
    <section className="batch">
    <p>{t("Required: number and name. For department, use a registered ABBR only (e.g. ENG).","Nomor dan nama wajib diisi. Untuk departemen, gunakan ABBR terdaftar saja (misalnya ENG).")}</p>
    <button disabled={busy} onClick={()=>void run(template)}>{t("Download template","Unduh templat")}</button>
      <div className="dm-row">
        <label>
          {t("Import Excel", "Impor Excel")}
          <input
            disabled={busy}
            type="file"
            multiple
            accept=".xlsx"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = "";
              void run(async () => {
                set([]);
                const { Workbook } = await import("exceljs");
                const next: Sheet[] = [];
                for (const file of files) {
                  const book = new Workbook();
                  try {
                    await book.xlsx.load(await file.arrayBuffer());
                  } catch {
                    throw Error(
                      file.name +
                        " · " +
                        t("Invalid workbook", "Workbook tidak valid"),
                    );
                  }
                  next.push(...parse(book, file.name, types));
                }
                set(next.map(s=>({...s,dept:w.departments?.some(d=>upper(d.abbr)===s.dept)?s.dept:""})));
              });
            }}
          />
        </label>
        <small>
          {cloudLogout
            ? "Supabase · Cloud"
            : t("Local workspace", "Workspace lokal")}
        </small>
      </div>
      {!!sheets.length && (
        <>
          <p>
            {t(
              "ABBR and type fill empty cells only. Check suggestions before importing.",
              "ABBR dan jenis hanya mengisi kolom kosong. Cek saran sebelum impor.",
            )}
          </p>
          <div className="vm-table">
            <table>
              <thead>
                <tr>
                  <th>Sheet</th>
                  <th>ABBR</th>
                  <th>{t("Type", "Jenis")}</th>
                  <th>{t("Rows", "Baris")}</th>
                </tr>
              </thead>
              <tbody>
                {sheets.map((s, i) => (
                  <tr key={i}>
                    <td>
                      <label>
                        <input
                          type="checkbox"
                          disabled={!s.rows.length || busy}
                          checked={s.enabled}
                          onChange={(e) =>
                            change(i, { enabled: e.target.checked })
                          }
                        />
                        {s.name}
                      </label>
                      <small>
                        {s.file} ·{" "}
                        {s.header
                          ? "Header " + s.header
                          : t(
                              "Missing number/name headers",
                              "Header nomor/nama tidak ditemukan",
                            )}
                      </small>
                    </td>
                    <td>
                      <input
                        style={{ width: 85 }}
                        disabled={busy}
                        aria-label={"ABBR " + s.name}
                        value={s.dept}
                        onChange={(e) =>
                          change(i, { dept: upper(e.target.value) })
                        }
                      />
                    </td>
                    <td>
                      <select
                        aria-label={t("Type ", "Jenis ") + s.name}
                        disabled={busy}
                        value={s.type}
                        onChange={(e) => change(i, { type: e.target.value })}
                      >
                        <option value="">Auto</option>
                        {options}
                      </select>
                    </td>
                    <td>{s.rows.length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <strong>
            {batch.docs.length} {t("ready", "siap")} · {batch.skipped}{" "}
            {t("skipped", "dilewati")}
          </strong>
          {!!batch.issues.length && (
            <details>
              <summary>
                {t("Validation notes", "Catatan validasi")} (
                {batch.issues.length})
              </summary>
              <div className="batch-scroll">
                {batch.issues.map((x, i) => (
                  <p key={i}>{x}</p>
                ))}
              </div>
            </details>
          )}
          <div className="batch-scroll">
            {batch.docs.slice(0, 10).map((x) => (
              <p key={x.id}>
                {x.code} · {x.title} · {x.dept} · {x.category} · {x.rev}
              </p>
            ))}
          </div>
          <div className="dm-row">
            <button
              className="dm-primary"
              disabled={busy || !batch.docs.length}
              onClick={() =>
                void run(async () => {
                  const entry = {
                    at: new Date().toISOString(),
                    label: sheets
                      .filter((s) => s.enabled)
                      .map((s) => s.file + " / " + s.name)
                      .join(", "),
                    count: batch.docs.length,
                    skipped: batch.skipped,
                  };
                  await save({
                    ...w,
                    types,
                    docs: [...w.docs, ...batch.docs],
                    history: [entry, ...(w.history ?? [])],
                  });
                  set([]);
                  show(
                    entry.count +
                      " " +
                      t("documents imported", "dokumen diimpor"),
                  );
                })
              }
            >
              {t("Import valid rows", "Impor baris valid")}
            </button>
            <button disabled={busy} onClick={close}>
              {t("Cancel", "Batal")}
            </button>
          </div>
        </>
      )}
      {msg && <p role="status">{msg}</p>}
      <details>
        <summary>
          {t("Document types", "Jenis dokumen")} ({types.length})
        </summary>
        {draft ? (
          <form
            className="batch"
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                const item = {
                  active: draft.active,
                  group: draft.group,
                  code: upper(draft.code),
                  name: draft.name.trim(),
                  dept: upper(draft.dept),
                };
                if (
                  !item.name ||
                  !item.code ||
                  types.some(
                    (x) => x.code === item.code && x.code !== draft.original,
                  )
                )
                  throw Error(
                    t("Check name and unique code", "Cek nama dan kode unik"),
                  );
                await save({
                  ...w,
                  types: types.some((x) => x.code === item.code)
                    ? types.map((x) => (x.code === item.code ? item : x))
                    : [...types, item],
                });
                edit(undefined);
              });
            }}
          >
            {(["code", "name", "dept", "group"] as const).map((k, i) => (
              <label key={k}>
                {
                  [
                    t("Code", "Kode"),
                    t("Name", "Nama"),
                    t(
                      "Department ABBR (blank for all)",
                      "ABBR departemen (kosong untuk semua)",
                    ),
                    t("Group", "Grup"),
                  ][i]
                }
                <input
                  disabled={k === "code" && !!draft.original}
                  required={i < 2}
                  value={draft[k]}
                  onChange={(e) => edit({ ...draft, [k]: e.target.value })}
                />
              </label>
            ))}
            <label>
              <input
                type="checkbox"
                checked={draft.active}
                onChange={(e) => edit({ ...draft, active: e.target.checked })}
              />
              {t("Active", "Aktif")}
            </label>
            <div className="dm-row">
              <button disabled={busy}>{t("Save type", "Simpan jenis")}</button>
              <button type="button" onClick={() => edit(undefined)}>
                {t("Cancel", "Batal")}
              </button>
            </div>
          </form>
        ) : (
          <>
            <button
              onClick={() =>
                edit({ code: "", name: "", dept: "", group: "", active: true })
              }
            >
              {t("New type", "Jenis baru")}
            </button>
            <div className="batch-scroll">
              {types.map((x) => (
                <button
                  className="batch-type"
                  key={x.code}
                  onClick={() => edit({ ...x, original: x.code })}
                >
                  {x.code} · {x.name} · {x.dept || t("All", "Semua")}{" "}
                  {x.active ? "" : t("(Inactive)", "(Nonaktif)")}
                </button>
              ))}
            </div>
          </>
        )}
      </details>
      <details>
        <summary>
          {t("Import history", "Riwayat impor")} ({w.history?.length ?? 0})
        </summary>
        {w.history?.map((x) => (
          <p key={x.at}>
            {new Date(x.at).toLocaleString()} · {x.label} · {x.count}{" "}
            {t("imported", "diimpor")} · {x.skipped} {t("skipped", "dilewati")}
          </p>
        ))}
      </details>
    </section></Dialog>
  );
}
