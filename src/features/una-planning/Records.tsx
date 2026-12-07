import { useState } from "react";
import {
  CalendarOff,
  Factory,
  Pencil,
  Plus,
  Trash2,
  Copy,
  ClipboardList,
} from "lucide-react";
import { useApp } from "../../app/context";
import { Field, Save, Badge, Notice, Modal } from "../../components/Common";
import { approvals, isDate, type Approval, type Shutdown } from "./model";
import { days, endOfDuration, calculate } from "./engine";
import { submissionText } from "./data";
export function StatusSelect({
  value,
  change,
}: {
  value: Approval;
  change: (v: Approval) => void;
}) {
  const { label, t } = useApp();
  return (
    <Field name={t("Approval status", "Status persetujuan")}>
      <select
        value={value}
        onChange={(e) => change(e.target.value as Approval)}
      >
        {approvals.map((v) => (
          <option key={v} value={v}>
            {label(v)}
          </option>
        ))}
      </select>
    </Field>
  );
}
export function ShutdownForm({
  record,
  start,
  end,
  close,
}: {
  record?: Shutdown;
  start?: string;
  end?: string;
  close: () => void;
}) {
  const { p, m, t, save } = useApp();
  const initial = start || m.w.start;
  const [s, set] = useState<Shutdown>(
    record || {
      id: crypto.randomUUID(),
      name: "",
      start: initial,
      end: end || endOfDuration(initial, 30),
      reason: "",
      notes: "",
      status: "proposed",
    },
  );
  const [duration, setDuration] = useState(String(days(s.start, s.end)));
  const [method, setMethod] = useState<"duration" | "end">("duration");
  const change = (v: Partial<Shutdown>) => set({ ...s, ...v });
  const overlap = p.shutdowns.some(
    (x) => x.id !== s.id && x.start <= s.end && x.end >= s.start,
  );
  const sync = (a: string, n: string) =>
    isDate(a) && Number.isInteger(+n) && +n > 0 && +n < 3652500
      ? endOfDuration(a, +n)
      : "";
  return (
    <form
      className="form-grid"
      onSubmit={(e) => {
        e.preventDefault();
        if (
          save({
            ...p,
            shutdowns: [...p.shutdowns.filter((x) => x.id !== s.id), s],
          })
        )
          close();
      }}
    >
      <Field wide name={t("Shutdown name", "Nama shutdown")}>
        <input
          required
          value={s.name}
          onChange={(e) => change({ name: e.target.value })}
        />
      </Field>
      <Field name={t("Start date", "Tanggal mulai")}>
        <input
          type="date"
          required
          value={s.start}
          onChange={(e) => {
            const a = e.target.value;
            change({
              start: a,
              end: method === "duration" ? sync(a, duration) : s.end,
            });
            if (method === "end")
              setDuration(
                isDate(a) && isDate(s.end) ? String(days(a, s.end)) : "",
              );
          }}
        />
      </Field>
      <Field name={t("Input method", "Metode input")}>
        <select
          value={method}
          onChange={(e) => setMethod(e.target.value as typeof method)}
        >
          <option value="duration">
            {t("Start + duration", "Mulai + durasi")}
          </option>
          <option value="end">{t("Start + end", "Mulai + selesai")}</option>
        </select>
      </Field>
      <Field name={t("Duration (calendar days)", "Durasi (hari kalender)")}>
        <input
          type="number"
          min="1"
          required
          readOnly={method !== "duration"}
          value={duration}
          onChange={(e) => {
            setDuration(e.target.value);
            change({ end: sync(s.start, e.target.value) });
          }}
        />
      </Field>
      <Field name={t("End date (inclusive)", "Tanggal selesai (inklusif)")}>
        <input
          type="date"
          required
          min={s.start}
          readOnly={method !== "end"}
          value={s.end}
          onChange={(e) => {
            change({ end: e.target.value });
            setDuration(
              isDate(e.target.value) && isDate(s.start)
                ? String(days(s.start, e.target.value))
                : "",
            );
          }}
        />
      </Field>
      <Field name={t("Reason", "Alasan")}>
        <input
          required
          list="shutdown-reasons"
          value={s.reason}
          onChange={(e) => change({ reason: e.target.value })}
        />
        <datalist id="shutdown-reasons">
          {[
            t("Planned annual maintenance", "Pemeliharaan tahunan"),
            t("Seasonal non-operation", "Libur musiman"),
            t("Factory overhaul", "Overhaul pabrik"),
          ].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </datalist>
      </Field>
      <StatusSelect value={s.status} change={(status) => change({ status })} />
      <Field wide name={t("Additional notes", "Catatan tambahan")}>
        <textarea
          value={s.notes}
          onChange={(e) => change({ notes: e.target.value })}
        />
      </Field>
      <div className="wide">
        <Notice>
          {overlap &&
            t(
              "Overlaps another shutdown. Shared dates count once. ",
              "Bertumpang tindih dengan shutdown lain. Tanggal dihitung satu kali. ",
            )}
          {t(
            "Declare actual planned non-operation. The 30-day default is a planning example. SGS may reschedule the audit.",
            "Masukkan periode aktual pabrik tidak beroperasi. Durasi awal 30 hari merupakan contoh. SGS dapat menjadwalkan ulang audit.",
          )}
        </Notice>
      </div>
      <Save />
    </form>
  );
}
export function Records() {
  const { p, m, t, fmt, save, open, label, present } = useApp();
  const [editing, setEditing] = useState<Shutdown | null>(null);
  const [b, setB] = useState<null | (typeof p.blackouts)[number]>(null);
  const conflicts = calculate(p).invalid;
  return (
    <section className="records">
      <article className="panel">
        <header className="panel-head">
          <h2>
            <CalendarOff />
            {t("Blackout dates", "Tanggal blackout")}
          </h2>
          <button className="edit" onClick={() => open("blackouts")}>
            <Plus size={15} />
            {t("Add dates", "Tambah tanggal")}
          </button>
        </header>
        {p.blackouts.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {[
                    t("Date / day", "Tanggal / hari"),
                    t("Reason", "Alasan"),
                    t("Status", "Status"),
                    t("Actions", "Tindakan"),
                  ].map((x, i) => (
                    <th className={i === 3 ? "edit" : ""} key={x}>
                      {x}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...p.blackouts]
                  .sort((a, b) => a.date.localeCompare(b.date))
                  .map((x) => (
                    <tr key={x.date}>
                      <td>
                        {fmt(x.date, {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td>
                        {x.reason || "—"}
                        {conflicts.has(x.date) && (
                          <small className="warn">
                            {t("Review", "Tinjau")} ·{" "}
                            {label(conflicts.get(x.date)!)}
                          </small>
                        )}
                      </td>
                      <td>
                        <Badge value={x.status} />
                      </td>
                      <td className="edit">
                        <div className="inline">
                          <button
                            aria-label={t("Edit blackout", "Edit blackout")}
                            className="icon"
                            onClick={() => setB({ ...x })}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            className="icon"
                            aria-label={t("Delete blackout", "Hapus blackout")}
                            onClick={() => {
                              if (
                                confirm(
                                  t(
                                    "Delete this blackout date?",
                                    "Hapus tanggal blackout ini?",
                                  ),
                                )
                              )
                                save({
                                  ...p,
                                  blackouts: p.blackouts.filter(
                                    (v) => v.date !== x.date,
                                  ),
                                });
                            }}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">
            {t("No blackout dates recorded.", "Belum ada tanggal blackout.")}
          </p>
        )}
      </article>
      <article className="panel">
        <header className="panel-head">
          <h2>
            <Factory />
            {t("Planned plant shutdowns", "Shutdown pabrik terencana")}
          </h2>
          <button className="edit" onClick={() => open("shutdown")}>
            <Plus size={15} />
            {t("Add period", "Tambah periode")}
          </button>
        </header>
        {p.shutdowns.map((s) => (
          <div className="period" key={s.id}>
            <div>
              <strong>{s.name}</strong>
              {(s.start < m.w.start || s.end > m.w.end) && (
                <small className="warn">
                  {t(
                    "Review dates outside the active window",
                    "Tinjau tanggal di luar jendela aktif",
                  )}
                </small>
              )}
              <small>
                {fmt(s.start)} – {fmt(s.end)} · {days(s.start, s.end)}{" "}
                {t("days", "hari")}
              </small>
              <small>
                {s.reason}
                {s.notes && " · " + s.notes}
              </small>
              {p.shutdowns.some(
                (x) => x.id !== s.id && x.start <= s.end && x.end >= s.start,
              ) && (
                <small className="warn">
                  {t("Overlapping periods", "Periode tumpang tindih")}
                </small>
              )}
            </div>
            <Badge value={s.status} />
            <div className="inline edit">
              <button
                className="icon"
                aria-label={t("Edit period", "Edit periode")}
                onClick={() => setEditing(s)}
              >
                <Pencil size={15} />
              </button>
              <button
                className="icon"
                aria-label={t("Delete period", "Hapus periode")}
                onClick={() => {
                  if (
                    confirm(
                      t(
                        "Delete this shutdown period?",
                        "Hapus periode shutdown ini?",
                      ),
                    )
                  )
                    save({
                      ...p,
                      shutdowns: p.shutdowns.filter((x) => x.id !== s.id),
                    });
                }}
              >
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        ))}
        {!p.shutdowns.length && (
          <p className="empty">
            {t("No shutdown periods recorded.", "Belum ada periode shutdown.")}
          </p>
        )}
        <div className="footnote">
          {m.shutdownTotal}{" "}
          {t("declared calendar days", "hari kalender tercatat")} ·{" "}
          {m.shutdownInside} {t("within the window", "dalam jendela")}
        </div>
      </article>
      {!present && editing && (
        <Modal
          title={t("Edit shutdown", "Edit shutdown")}
          close={() => setEditing(null)}
        >
          <ShutdownForm record={editing} close={() => setEditing(null)} />
        </Modal>
      )}
      {b && (
        <Modal
          title={t("Edit blackout", "Edit blackout") + " · " + fmt(b.date)}
          close={() => setB(null)}
        >
          <form
            className="form-grid"
            onSubmit={(e) => {
              e.preventDefault();
              if (
                save({
                  ...p,
                  blackouts: p.blackouts.map((v) =>
                    v.date === b.date ? b : v,
                  ),
                })
              )
                setB(null);
            }}
          >
            <Field name={t("Reason", "Alasan")}>
              <input
                value={b.reason}
                onChange={(e) => setB({ ...b, reason: e.target.value })}
              />
            </Field>
            <StatusSelect
              value={b.status}
              change={(status) => setB({ ...b, status })}
            />
            <Save />
          </form>
        </Modal>
      )}
    </section>
  );
}
export function SubmissionForm() {
  const { p, t, save, open } = useApp();
  const [s, set] = useState(p.submission);
  return (
    <form
      className="form-grid"
      onSubmit={(e) => {
        e.preventDefault();
        if (save({ ...p, submission: s })) open(null);
      }}
    >
      {(
        [
          ["location", "Report to", "Lokasi kedatangan"],
          ["contact", "Site contact", "Kontak lokasi"],
          ["instructions", "Site instructions", "Instruksi lokasi"],
          ["safety", "Health and safety requirements", "Persyaratan K3"],
          ["ppe", "PPE requirements", "Persyaratan APD"],
        ] as const
      ).map(([k, en, id]) => (
        <Field wide key={k} name={t(en, id)}>
          <textarea
            value={s[k]}
            onChange={(e) => set({ ...s, [k]: e.target.value })}
          />
        </Field>
      ))}
      <Save />
    </form>
  );
}
export function Submission() {
  const { p, t, label, weekday, open, notify } = useApp();
  const summary = submissionText(p, calculate(p), t, weekday, label);
  const [show, set] = useState(false);
  return (
    <article className="panel">
      <header className="panel-head">
        <h2>
          <ClipboardList />
          {t("SGS Submission Summary", "Ringkasan Pengajuan SGS")}
        </h2>
        <button className="edit" onClick={() => open("submission")}>
          <Pencil size={14} />
          {t("Edit arrival details", "Edit detail kedatangan")}
        </button>
      </header>
      <div className="panel-pad">
        <p>
          {t(
            "Working copy for transfer into the official SGS information form.",
            "Salinan kerja untuk dipindahkan ke formulir informasi resmi SGS.",
          )}
        </p>
        <div className="inline edit">
          <button onClick={() => set(!show)}>
            {show
              ? t("Hide preview", "Tutup pratinjau")
              : t("Preview summary", "Pratinjau ringkasan")}
          </button>
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(summary);
                notify(t("Summary copied", "Ringkasan disalin"));
              } catch {
                set(true);
                notify(
                  t(
                    "Select and copy the preview below.",
                    "Pilih dan salin pratinjau di bawah.",
                  ),
                );
              }
            }}
          >
            <Copy size={14} />
            {t("Copy submission summary", "Salin ringkasan pengajuan")}
          </button>
        </div>
        {show && <pre>{summary}</pre>}
      </div>
    </article>
  );
}
