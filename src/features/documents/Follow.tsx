import { useState } from "react";
import { useApp } from "../../app/context";
import { appendChange, closed, days, latest, type Change } from "./changes";
import "./follow.css";
const stamp = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" }).format(
    new Date(),
  );
const statuses = [
  "Outstanding User",
  "In Review",
  "Pending Upload",
  "Close",
  "Uploaded",
  "Deleted",
];
export function Follow({
  rows,
  save,
}: {
  rows: Change[];
  save?: (a: Change, b: Change) => Promise<void>;
}) {
  const { t } = useApp();
  const [filter, set] = useState("all"),
    [selected, select] = useState<Change>(),
    [msg, tell] = useState(""),
    [busy, wait] = useState(false);
  const today = stamp(),
    heads = [
      t("Document", "Dokumen"),
      "PIC",
      "Status",
      t("Latest progress", "Progres terakhir"),
      t("Last update", "Update terakhir"),
      t("Submitted", "Pengajuan"),
      "Target",
      "Aging",
      "",
    ];
  const open = rows.filter((c) => !closed(c.status));
  const overdue = open.filter((c) => c.target && c.target < today);
  const stale = open.filter(
    (c) => c.updated && (days(c.updated, today) ?? 0) > 7,
  );
  const groups = [
    rows,
    open,
    overdue,
    stale,
    rows.filter((c) => closed(c.status)),
  ];
  const labels = [
    t("All", "Semua"),
    "Outstanding",
    t("Overdue", "Terlambat"),
    t("No update > 7d", "Tanpa update > 7 hari"),
    t("Closed", "Selesai"),
  ];
  const visible = [...(groups[+filter] || rows)].sort(
    (a, b) =>
      Number(closed(a.status)) - Number(closed(b.status)) ||
      (a.target || "9999").localeCompare(b.target || "9999") ||
      latest(a).localeCompare(latest(b)),
  );
  const c =
    selected &&
    rows.find((x) => x.id === selected.id && x.revision === selected.revision);
  const unit = t("d", " hr");
  return (
    <div className="ams-follow">
      <div className="af-count">
        {groups.map((g, i) => (
          <button
            key={i}
            aria-pressed={+(filter === "all" ? 0 : filter) === i}
            onClick={() => {
              set(String(i));
              select(undefined);
            }}
          >
            {labels[i]} <b>{g.length}</b>
          </button>
        ))}
      </div>
      {msg && <p role="status">{msg}</p>}
      {c && (
        <section className="pt-card">
          <div className="pt-line">
            <strong>
              {c.code} · Rev {c.revision} · {c.title}
            </strong>
            <button disabled={busy} onClick={() => select(undefined)}>
              {t("Close panel", "Tutup panel")}
            </button>
          </div>
          <p>
            {c.department} · {t("Requester", "Pengaju")} {c.requester || "—"} ·
            Announced {c.announced || "—"} ·{" "}
            {t("Upload date", "Tanggal upload")} {c.uploaded || "—"} · {c.notes}
          </p>
          {save && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                const val = (key: string) => String(data.get(key) || "").trim();
                const change = {
                  pic: val("pic"),
                  date: val("date"),
                  updated: val("updated"),
                  target: val("target"),
                  status: val("status"),
                  progress: val("progress"),
                  uploaded: val("uploaded"),
                  requester: val("requester"),
                  announced: val("announced"),
                };
                if (
                  !change.pic ||
                  !change.progress ||
                  change.updated < latest(c) ||
                  change.date > change.updated ||
                  change.updated > today ||
                  change.uploaded > change.updated ||
                  (change.target && change.target < change.date) ||
                  (change.uploaded && change.uploaded < change.date)
                ) {
                  tell(
                    t(
                      "Check dates, PIC and progress",
                      "Periksa tanggal, PIC dan progres",
                    ),
                  );
                  return;
                }
                wait(true);
                try {
                  await save(c, appendChange(c, change));
                  select(undefined);
                  tell(t("Update saved", "Update tersimpan"));
                } catch {
                  tell(
                    t(
                      "Save failed. Refresh and verify.",
                      "Gagal menyimpan. Muat ulang dan periksa.",
                    ),
                  );
                } finally {
                  wait(false);
                }
              }}
              key={JSON.stringify([c.id, c.revision])}
            >
              <fieldset disabled={busy}>
                <label>
                  PIC
                  <input name="pic" required defaultValue={c.pic} />
                </label>
                <label>
                  {t("Requester", "Pengaju")}
                  <input name="requester" defaultValue={c.requester} />
                </label>
                <label>
                  Status
                  <select name="status" defaultValue={c.status}>
                    {[...new Set([c.status, ...statuses])].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Announced
                  <select name="announced" defaultValue={c.announced || ""}>
                    {[...new Set(["", "Ya", "Tidak", c.announced || ""])].map(
                      (x) => (
                        <option key={x} value={x}>
                          {x || "—"}
                        </option>
                      ),
                    )}
                  </select>
                </label>
                <label>
                  {t("Submitted", "Pengajuan")}
                  <input name="date" type="date" defaultValue={c.date} />
                </label>
                <label>
                  Target
                  <input name="target" type="date" defaultValue={c.target} />
                </label>
                <label>
                  Upload
                  <input
                    name="uploaded"
                    type="date"
                    defaultValue={c.uploaded}
                    max={today}
                  />
                </label>
                <label>
                  {t("Update date", "Tanggal update")}
                  <input
                    name="updated"
                    type="date"
                    min={latest(c)}
                    max={today}
                    defaultValue={today}
                    required
                  />
                </label>
                <label className="af-full">
                  {t("New progress", "Progres terbaru")}
                  <textarea name="progress" required rows={2} />
                </label>
                <button className="pt-primary">
                  {t("Save update", "Simpan update")}
                </button>
              </fieldset>
            </form>
          )}
          {!closed(c.status) && (
            <button
              onClick={async () => {
                const note =
                  "Selamat pagi " +
                  (c.pic || "") +
                  ", mohon update " +
                  c.code +
                  " revisi " +
                  c.revision +
                  ". " +
                  (c.updated
                    ? "Update terakhir " +
                      c.updated +
                      " " +
                      (c.progress || c.status) +
                      ". "
                    : "") +
                  (c.target ? "Target " + c.target + ". " : "") +
                  "Mohon info progres dan estimasi penyelesaiannya. Terima kasih.";
                try {
                  await navigator.clipboard.writeText(note);
                  tell(t("Copied", "Tersalin"));
                } catch {
                  tell(note);
                }
              }}
            >
              {t("Copy reminder", "Salin pengingat")}
            </button>
          )}
          <h3>{t("Progress history", "Riwayat progres")}</h3>
          {[...(c.history || []), c].reverse().map((h, i) => (
            <p key={i}>
              <b>
                {h.updated || t("Submitted ", "Pengajuan ") + h.date} ·{" "}
                {h.pic || "—"}
              </b>{" "}
              · {h.status} · {h.progress || "—"}{" "}
              {h.source && " (#" + h.source + ")"}
            </p>
          ))}
        </section>
      )}
      <div className="af-wrap">
        <table>
          <thead>
            <tr>
              {heads.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => {
              const done = closed(r.status),
                age = days(
                  r.date,
                  done ? r.uploaded || r.updated || "" : today,
                ),
                since = days(r.updated || "", today);
              return (
                <tr key={JSON.stringify([r.id, r.revision])}>
                  <td data-label={heads[0]}>
                    <strong>{r.code}</strong>
                    <small>
                      {r.department} · Rev {r.revision}
                    </small>
                  </td>
                  <td data-label={heads[1]}>{r.pic || "—"}</td>
                  <td data-label={heads[2]}>
                    <b className={done ? "af-ok" : "af-open"}>{r.status}</b>
                  </td>
                  <td data-label={heads[3]}>{r.progress || "—"}</td>
                  <td data-label={heads[4]}>
                    {r.updated || "—"}
                    {!done && since !== null && (
                      <small className={since > 7 ? "af-red" : ""}>
                        {since + unit}
                      </small>
                    )}
                  </td>
                  <td data-label={heads[5]}>{r.date || "—"}</td>
                  <td data-label={heads[6]}>
                    {r.target || "—"}
                    {!done && r.target && r.target < today && (
                      <small className="af-red">
                        +{days(r.target, today)}
                        {unit}
                      </small>
                    )}
                  </td>
                  <td data-label={heads[7]}>
                    {age === null ? "—" : age + unit}
                  </td>
                  <td data-label={heads[8]}>
                    <button
                      disabled={busy}
                      onClick={(e) => {
                        select(r);
                        tell("");
                        const panel = e.currentTarget.closest(".ams-follow");
                        requestAnimationFrame(() =>
                          panel?.scrollIntoView({ block: "start" }),
                        );
                      }}
                    >
                      {save
                        ? t("+ Update progress", "+ Update progres")
                        : t("Details", "Detail")}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!visible.length && (
        <p>{t("No matching records.", "Tidak ada data yang cocok.")}</p>
      )}
    </div>
  );
}
