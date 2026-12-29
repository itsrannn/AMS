import { useState } from "react";
import { useApp } from "../../app/context";
import type { Store } from "../internal-audit/model";
import { commit } from "../internal-audit/session";
import { preview } from "./changes";
export function Manual({
  store,
  close,
}: {
  store: Store;
  close: (message: string) => void;
}) {
  const { t } = useApp();
  const [q, search] = useState(""),
    [id, pick] = useState(""),
    [error, tell] = useState(""),
    [busy, wait] = useState(false);
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());
  const docs = store.rows.filter((r) => r.kind === "document");
  const selected = docs.find((r) => r.id === id);
  const matches = docs
    .filter((r) =>
      (r.v.number + " " + r.v.name)
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
    )
    .slice(0, 10);
  const rev = selected?.v.revision || "";
  const next = /^\d{1,10}$/.test(rev)
    ? String(Number(rev) + 1).padStart(rev.length, "0")
    : "";
  return (
    <form
      className="ws-panel"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!selected || busy) return;
        const form = new FormData(e.currentTarget),
          value = (k: string) => String(form.get(k) || "").trim();
        const input = {
          number: selected.v.number,
          line: 1,
          date: value("date"),
          updated: value("updated"),
          target: value("target"),
          revision: value("revision"),
          status: value("status"),
          requester: value("requester"),
          pic: value("pic"),
          progress: value("progress"),
          uploaded: value("uploaded"),
          notes: value("notes"),
        };
        if (
          !input.revision ||
          !input.pic ||
          !input.progress ||
          input.updated < input.date ||
          input.updated > today ||
          (input.target && input.target < input.date) ||
          (input.uploaded &&
            (input.uploaded < input.date || input.uploaded > input.updated))
        ) {
          tell(
            t(
              "Check dates, revision, PIC and progress.",
              "Periksa tanggal, revisi, PIC dan progres.",
            ),
          );
          return;
        }
        if (
          store.changes?.some(
            (c) =>
              c.id === id &&
              c.revision.toUpperCase() === input.revision.toUpperCase(),
          )
        ) {
          tell(
            t(
              "Already tracked. Use Update progress.",
              "Sudah tercatat. Gunakan Update progres.",
            ),
          );
          return;
        }
        const result = preview(store.rows, store.changes || [], [input]);
        if (
          result.ready.length !== 1 ||
          result.issues.length ||
          result.ready[0].id !== id
        ) {
          tell(t("Check the document number.", "Periksa nomor dokumen."));
          return;
        }
        wait(true);
        try {
          await commit(
            store,
            { ...store, changes: result.next },
            "Track " + input.number + " Rev " + input.revision,
          );
          close(
            t("Request saved", "Pengajuan tersimpan") + " · " + input.number,
          );
        } catch {
          tell(
            t(
              "Save failed. Reload to check the latest version.",
              "Gagal menyimpan. Muat ulang untuk memeriksa versi terbaru.",
            ),
          );
          wait(false);
        }
      }}
    >
      <div className="ws-line">
        <strong>{t("New request", "Pengajuan baru")}</strong>
        <button type="button" disabled={busy} onClick={() => close("")}>
          {t("Cancel", "Batal")}
        </button>
      </div>
      <label>
        {t("Document number or title", "Nomor atau judul dokumen")}
        <input
          autoFocus
          type="search"
          disabled={busy}
          value={q}
          onChange={(e) => {
            search(e.target.value);
            pick("");
            tell("");
          }}
        />
      </label>
      {!selected && q.trim() && (
        <div className="ws-results">
          {matches.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                pick(r.id);
                search(r.v.number + " · " + r.v.name);
              }}
            >
              {r.v.number} · {r.v.name}
            </button>
          ))}
          {!matches.length &&
            t("No match in register", "Tidak ditemukan di register")}
        </div>
      )}
      {selected && (
        <>
          <small>
            {store.rows.find((r) => r.id === selected.v.department)?.v.name} ·{" "}
            {t("Current revision", "Revisi saat ini")} {rev || "—"}
          </small>
          <div className="ws-grid">
            <label>
              {t("Requested revision", "Revisi pengajuan")}
              <input name="revision" required defaultValue={next} />
            </label>
            <label>
              PIC
              <input name="pic" required />
            </label>
            <label>
              {t("Requester", "Pengaju")}
              <input name="requester" />
            </label>
            <label>
              Status
              <select name="status">
                {[
                  "Outstanding User",
                  "In Review",
                  "Pending Upload",
                  "Close",
                  "Uploaded",
                  "Deleted",
                ].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              {t("Submitted", "Tanggal pengajuan")}
              <input
                type="date"
                name="date"
                required
                max={today}
                defaultValue={today}
              />
            </label>
            <label>
              Target
              <input type="date" name="target" />
            </label>
            <label>
              {t("Last update", "Update terakhir")}
              <input
                type="date"
                name="updated"
                required
                max={today}
                defaultValue={today}
              />
            </label>
            <label>
              {t("Upload date", "Tanggal upload")}
              <input type="date" name="uploaded" max={today} />
            </label>
          </div>
          <label>
            {t("Latest progress", "Progres terakhir")}
            <textarea name="progress" required rows={2} />
          </label>
          <label>
            {t("Notes", "Keterangan")}
            <input name="notes" />
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="pt-primary" disabled={busy}>
            {t("Save request", "Simpan pengajuan")}
          </button>
        </>
      )}
    </form>
  );
}
