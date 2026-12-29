import { Manual } from "./Manual";
import { currentSpace } from "../internal-audit/vault";
import { useState } from "react";
import { useApp } from "../../app/context";
import { commit, cloudLogout, useAuditStore } from "../internal-audit/session";
import { team } from "../internal-audit/CloudPanel";
import { preview } from "./changes";
import "../patrol/patrol.css";
import { keys, detect, parseRows } from "./columns";
import { Follow } from "./Follow";
export default function Tracker() {
  const { t } = useApp(),
    s = useAuditStore();
  const [grid, load] = useState<string[][]>([]),
    [header, row] = useState(0),
    [columns, map] = useState<number[]>([]);
  const [busy, wait] = useState(false),
    [message, tell] = useState(""),
    [q, search] = useState("");
  const [manual, openManual] = useState(false),
    [excel, openExcel] = useState(false);
  const labels = [
    t("Document number", "Nomor dokumen"),
    t("Revision", "Revisi"),
    t("Submission date", "Tanggal pengajuan"),
    "Status",
    "PIC",
    t("Latest progress", "Progres terakhir"),
    t("Last update", "Update terakhir"),
    t("Department", "Departemen"),
    t("Requester", "Pengaju"),
    "Target",
    "Upload",
    "Announced",
    t("Notes", "Keterangan"),
    t("Source", "Sumber"),
    t("Title", "Judul"),
  ];
  const allowed = !!cloudLogout && !!team && team.role !== "viewer";
  if (!cloudLogout && currentSpace() === "demo:Demo Factory") {
    const samples = [
      [
        "FR-ENG-100",
        "03",
        t("Pending upload", "Menunggu unggah"),
        t("Add inspection time", "Tambahkan jam pemeriksaan"),
      ],
      [
        "WI-PRO-041",
        "02",
        t("In review", "Dalam tinjauan"),
        t(
          "Verify tool count at shift change",
          "Verifikasi jumlah alat saat pergantian sif",
        ),
      ],
      [
        "WI-QAS-031",
        "02",
        t("Uploaded", "Sudah diunggah"),
        t(
          "Update seam inspection steps",
          "Pembaruan langkah pemeriksaan sambungan",
        ),
      ],
      [
        "FR-PRO-120",
        "00",
        t("Uploaded", "Sudah diunggah"),
        t("First article approval", "Persetujuan produk pertama"),
      ],
    ];
    const matches = samples.filter((r) =>
      r.join(" ").toLowerCase().includes(q.trim().toLowerCase()),
    );
    return (
      <div className="pt">
        <div className="pt-card">
          <h2>
            {t("Sample requests · Read only", "Contoh pengajuan · Hanya baca")}
          </h2>
          <label>
            {t("Search requests", "Cari pengajuan")}
            <input
              type="search"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <Follow
            rows={matches.map(([code, revision, status, progress], i) => ({
              id: code,
              code,
              revision,
              status,
              progress,
              pic:
                ["Dina", "Ari", "Nina", "Fajar"][
                  samples.findIndex((a) => a[0] === code)
                ] || String(i),
              date: "2026-12-01",
              updated: "2026-12-12",
            }))}
          />
        </div>
      </div>
    );
  }
  if (!s || !allowed)
    return (
      <div className="panel panel-pad">
        {t(
          "Sign in as an admin or owner to use your live registry. Demo data is excluded.",
          "Masuk sebagai admin atau owner untuk menggunakan master dokumen aktif. Data demo tidak digunakan.",
        )}{" "}
        <a href="#/login">{t("Sign in", "Masuk")}</a>
      </div>
    );
  function setup(data: string[][], h: number) {
    load(data);
    row(h);
    map(detect(data[h]));
  }
  async function read(file: File) {
    wait(true);
    tell("");
    load([]);
    try {
      const Excel = await import("exceljs");
      const workbook = new Excel.Workbook();
      await workbook.xlsx.load(await file.arrayBuffer());
      const sheet = workbook.getWorksheet("Document");
      if (
        !sheet ||
        !sheet.rowCount ||
        sheet.rowCount > 50000 ||
        sheet.columnCount > 250
      )
        throw Error();
      const data = Array.from({ length: sheet.rowCount }, (_, i) =>
        Array.from({ length: sheet.columnCount }, (_, j) => {
          const cell = sheet.getCell(i + 1, j + 1);
          if (cell.value instanceof Date)
            return cell.value.toISOString().slice(0, 10);
          if (typeof cell.value === "number" && /^0+$/.test(cell.numFmt || ""))
            return cell.text.padStart(cell.numFmt.length, "0");
          return cell.text.trim();
        }),
      );
      setup(
        data,
        Math.max(
          0,
          data.findIndex((r) => detect(r)[0] >= 0),
        ),
      );
    } catch {
      tell(
        t(
          "Check the .xlsx file and Document sheet (up to 50,000 rows and 250 columns).",
          "Periksa file .xlsx dan sheet Document (maksimal 50.000 baris dan 250 kolom).",
        ),
      );
    } finally {
      wait(false);
    }
  }
  const { valid, inputs } = parseRows(grid, header, columns);
  const result = preview(s.rows, s.changes ?? [], inputs);
  const lookup = new Map(s.rows.map((r) => [r.id, r.v]));
  const original = grid.length ? result.ready : (s.changes ?? []);
  const records = original
    .map((c) => {
      const doc = lookup.get(c.id),
        dept = lookup.get(doc?.department || "");
      return {
        ...c,
        title: doc?.name || c.title,
        department: c.department || dept?.abbr || dept?.name,
      };
    })
    .filter((c) =>
      [c.code, c.title, c.department, c.pic, c.progress, c.status, c.requester]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
    );
  return (
    <div className="pt">
      <div className="ws-line">
        <button
          className="pt-primary"
          disabled={busy || !!grid.length || manual}
          onClick={() => {
            openManual(true);
            openExcel(false);
            tell("");
          }}
        >
          + {t("Track document", "Tambah monitoring")}
        </button>
        <button
          disabled={busy || manual || !!grid.length}
          aria-expanded={excel}
          onClick={() => openExcel(!excel)}
        >
          {t("Import Excel", "Impor Excel")}
        </button>
      </div>
      {manual && (
        <Manual
          store={s}
          close={(msg) => {
            openManual(false);
            tell(msg);
            search("");
          }}
        />
      )}
      {message && <p role="status">{message}</p>}
      <div className="pt-card" style={{ display: excel ? "grid" : "none" }}>
        <label>
          {t("Import .xlsx · Document sheet", "Impor .xlsx · Sheet Document")}
          <input
            type="file"
            disabled={busy}
            accept=".xlsx"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void read(file);
              e.target.value = "";
              search("");
            }}
          />
        </label>
        <small>
          {t(
            "Only the change history is updated. Registry revisions stay unchanged.",
            "Hanya riwayat pengajuan yang diperbarui. Revisi master tetap.",
          )}
        </small>

        {grid.length > 0 && (
          <>
            <label>
              {t("Header row", "Baris judul")}
              <input
                type="number"
                min={1}
                max={grid.length}
                value={header + 1}
                onChange={(e) => {
                  const x = Number(e.target.value) - 1;
                  if (grid[x]) setup(grid, x);
                }}
              />
            </label>
            <details open={!valid}>
              <summary>{t("Column mapping", "Pemetaan kolom")}</summary>
              <div className="pt-grid">
                {keys.map((k, i) => (
                  <label key={k}>
                    {labels[i]}
                    <select
                      value={columns[i]}
                      onChange={(e) =>
                        map(
                          columns.map((c, j) =>
                            i === j ? Number(e.target.value) : c,
                          ),
                        )
                      }
                    >
                      <option value={-1}>—</option>
                      {grid[header].map((v, j) => (
                        <option value={j} key={j}>
                          {j + 1} · {v}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </details>
            {!valid ? (
              <p>
                {t(
                  "Select distinct columns for number, status and submission or update date.",
                  "Pilih kolom berbeda untuk nomor, status dan tanggal pengajuan atau update.",
                )}
              </p>
            ) : (
              <>
                <strong>
                  {result.ready.length} {t("ready", "siap")} · {result.skipped}{" "}
                  {t("duplicates skipped", "duplikat dilewati")}
                </strong>
                <details>
                  <summary>
                    {result.issues.length}{" "}
                    {t(
                      "excluded for manual review",
                      "dikecualikan untuk verifikasi manual",
                    )}
                  </summary>
                  {result.issues.map((r, i) => (
                    <p key={i}>
                      #{r.line} · {r.code} · {r.reason}
                    </p>
                  ))}
                </details>
              </>
            )}
            <div className="pt-line">
              <button disabled={busy} onClick={() => load([])}>
                {t("Cancel", "Batal")}
              </button>
              <button
                className="pt-primary"
                disabled={busy || !result.ready.length}
                onClick={async () => {
                  wait(true);
                  try {
                    await commit(
                      s,
                      { ...s, changes: result.next },
                      "Import Document changes: " + result.ready.length,
                    );
                    load([]);
                    tell(t("Saved", "Tersimpan") + " · " + result.ready.length);
                  } catch {
                    tell(
                      t(
                        "Save failed. Refresh and verify before retrying.",
                        "Gagal menyimpan. Muat ulang dan periksa sebelum mencoba lagi.",
                      ),
                    );
                  } finally {
                    wait(false);
                  }
                }}
              >
                {t("Confirm import", "Konfirmasi impor")} ·{" "}
                {result.ready.length}
              </button>
            </div>
          </>
        )}
      </div>
      <h2>
        {grid.length
          ? t("Preview", "Pratinjau")
          : t("Change history", "Riwayat pengajuan")}
      </h2>
      <label>
        {t(
          "Search by number, PIC, department or progress",
          "Cari nomor dokumen, PIC, departemen atau progres",
        )}
        <input value={q} onChange={(e) => search(e.target.value)} />
      </label>
      <Follow
        key={grid.length ? "preview" : manual ? "manual" : "live"}
        rows={records}
        save={
          grid.length || manual
            ? undefined
            : async (before, after) => {
                const changes = (s.changes ?? []).map((c) =>
                  c.id === before.id && c.revision === before.revision
                    ? after
                    : c,
                );
                await commit(
                  s,
                  { ...s, changes },
                  "Document follow-up " +
                    before.code +
                    " Rev " +
                    before.revision,
                );
              }
        }
      />
    </div>
  );
}
