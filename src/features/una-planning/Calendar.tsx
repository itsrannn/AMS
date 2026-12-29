import { askConfirm } from "../../app/interaction";
import { useRef, useState } from "react";
import { CalendarDays, Upload, Plus, Trash2 } from "lucide-react";
import { startOfMonth, endOfMonth, parseISO, getDay } from "date-fns";
import { useApp, type Mode } from "../../app/context";
import { Field, Modal, Notice, Save } from "../../components/Common";
import {
  dates,
  days,
  endOfDuration,
  addBlackouts,
  kinds,
  calculate,
} from "./engine";
import { key, isDate, type Approval, type Plan } from "./model";
import { ShutdownForm, StatusSelect } from "./Records";
import { readHolidays } from "./data";
export function DateForm({
  mode,
  initial,
  end: initialEnd,
  close,
}: {
  mode: Mode;
  initial: string;
  end?: string;
  close: () => void;
}) {
  const { p, t, label, save, fmt } = useApp();
  const [a, setA] = useState(initial),
    [b, setB] = useState(initialEnd || initial);
  const existing = (
    mode === "holiday" ? p.holidays : mode === "off" ? p.off : []
  ).find((x) => x.date === initial);
  const [name, setName] = useState(existing?.name || ""),
    [reason, setReason] = useState(existing?.reason || "");
  const [operating, setOperating] = useState(
    existing ? String(existing.operating) : "",
  );
  const [status, setStatus] = useState<Approval>("proposed"),
    [error, setError] = useState("");
  const [remove, setRemove] = useState<Exclude<Mode, "remove">>("blackout");
  if (mode === "shutdown")
    return <ShutdownForm start={a} end={initialEnd} close={close} />;
  function apply() {
    if (!isDate(a) || !isDate(b) || a > b) return;
    try {
      let next: Plan = p;
      if (mode === "remove") {
        const keep = (x: { date: string }) => x.date < a || x.date > b;
        if (remove === "shutdown") {
          const periods = p.shutdowns.flatMap((s) => {
            if (s.end < a || s.start > b) return [s];
            const result = [];
            if (s.start < a) result.push({ ...s, end: endOfDuration(a, 0) });
            if (s.end > b)
              result.push({
                ...s,
                id: crypto.randomUUID(),
                start: endOfDuration(b, 2),
              });
            return result;
          });
          next = { ...p, shutdowns: periods };
        } else {
          const k =
            remove === "blackout"
              ? "blackouts"
              : remove === "holiday"
                ? "holidays"
                : "off";
          next = { ...p, [k]: p[k].filter(keep) };
        }
      } else {
        if (days(a, b) > 3660) throw Error("range");
        const selected = dates(a, b);
        if (mode === "blackout")
          next = addBlackouts(p, selected, reason, status);
        else {
          const k = mode === "holiday" ? "holidays" : "off";
          const keep = new Set(selected);
          next = {
            ...p,
            [k]: [
              ...p[k].filter((x) => !keep.has(x.date)),
              ...selected.map((date) => ({
                date,
                name,
                reason,
                operating: mode === "holiday" && operating === "true",
              })),
            ],
          };
        }
      }
      if (save(next)) close();
    } catch (e) {
      const code = (e as Error).message;
      setError(
        code === "range"
          ? t(
              "Split this range into intervals of up to 10 years.",
              "Bagi rentang menjadi interval maksimal 10 tahun.",
            )
          : t("Selection rejected", "Pilihan ditolak") + " · " + label(code),
      );
    }
  }
  const m = calculate(p);
  const conflict =
    mode === "blackout" && isDate(a) ? m.classify(a).problem : "";
  return (
    <form
      className="form-grid"
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
    >
      <Field name={t("Start date", "Tanggal mulai")}>
        <input
          type="date"
          required
          value={a}
          onChange={(e) => {
            setA(e.target.value);
            if (a === b || e.target.value > b) setB(e.target.value);
            setError("");
          }}
        />
      </Field>
      <Field name={t("End date (inclusive)", "Tanggal selesai (inklusif)")}>
        <input
          type="date"
          required
          min={a}
          value={b}
          onChange={(e) => {
            setB(e.target.value);
            setError("");
          }}
        />
      </Field>
      {mode === "remove" ? (
        <Field
          wide
          name={t("Classification to remove", "Klasifikasi yang dihapus")}
        >
          <select
            value={remove}
            onChange={(e) => setRemove(e.target.value as typeof remove)}
          >
            {(["blackout", "shutdown", "holiday", "off"] as const).map((x) => (
              <option key={x} value={x}>
                {label(x)}
              </option>
            ))}
          </select>
        </Field>
      ) : (
        <>
          {mode !== "blackout" && (
            <Field wide name={t("Name", "Nama")}>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
          )}
          <Field wide name={t("Reason / note", "Alasan / catatan")}>
            <input value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          {mode === "blackout" && (
            <StatusSelect value={status} change={setStatus} />
          )}
          {mode === "holiday" && (
            <Field
              name={t("Holiday operating status", "Status operasi hari libur")}
            >
              <select
                required
                value={operating}
                onChange={(e) => setOperating(e.target.value)}
              >
                <option value="">{t("Select status", "Pilih status")}</option>
                <option value="true">{t("Operating", "Beroperasi")}</option>
                <option value="false">
                  {t("Non-operating", "Nonoperasional")}
                </option>
              </select>
            </Field>
          )}
        </>
      )}
      {conflict && (
        <div className="wide">
          <Notice>
            {fmt(a)} · {label(conflict)}
          </Notice>
        </div>
      )}
      {error && (
        <p className="warn wide" role="alert">
          {error}
        </p>
      )}
      <Save />
    </form>
  );
}
import { useAuditStore } from "../internal-audit/session";
export function Calendar() {
  const internal = useAuditStore();
  const schedules = internal?.rows.filter((r) => r.kind === "group") || [];
  const { m, t, fmt, weekday, label, present, scenario } = useApp();
  const [mode, setMode] = useState<Mode>("blackout");
  const [pick, setPick] = useState<{ start: string; end?: string } | null>(
    null,
  );
  const today = key(new Date());
  return (
    <article className="panel calendar-panel">
      <header className="panel-head">
        <div>
          <h2>
            <CalendarDays />
            {t("Planning calendar", "Kalender perencanaan")}
          </h2>
          <p>
            {fmt(m.w.start)} – {fmt(m.w.end)}
          </p>
        </div>
        <div className="inline edit">
          <select
            aria-label={t("Calendar interaction mode", "Mode kalender")}
            value={mode}
            onChange={(e) => setMode(e.target.value as Mode)}
          >
            {(
              ["blackout", "shutdown", "holiday", "off", "remove"] as const
            ).map((k) => (
              <option key={k} value={k}>
                {label(k)}
              </option>
            ))}
          </select>
          <button onClick={() => setPick({ start: m.w.start })}>
            <Plus size={15} />
            {t("Date range", "Rentang")}
          </button>
        </div>
      </header>
      <div className="calendar-grid">
        {Object.keys(m.months).map((month) => {
          const first = startOfMonth(parseISO(month + "-01")),
            end = endOfMonth(first);
          return (
            <section key={month} className="month">
              <h3>
                {fmt(key(first), { month: "long" })}{" "}
                <span>{first.getFullYear()}</span>
              </h3>
              <div className="day-grid">
                {[1, 2, 3, 4, 5, 6, 0].map((n) => (
                  <small key={n}>{weekday(n, true).slice(0, 2)}</small>
                ))}
                {Array.from({ length: (getDay(first) + 6) % 7 }, (_, i) => (
                  <i key={"gap" + i} />
                ))}
                {dates(key(first), key(end)).map((d) => {
                  const r = m.classify(d);
                  const scheduled = schedules.filter((g) => g.v.date === d);
                  const desc = [
                    fmt(d, { dateStyle: "full" }),
                    label(r.kind),
                    r.holiday ? label("holiday") : "",
                    r.shutdown?.name,
                    r.operating
                      ? t("Operating", "Beroperasi")
                      : t("Non-operating", "Nonoperasional"),
                    r.note,
                    ...scheduled.map((g) => g.v.name),
                    r.potential
                      ? t("Included in potential UNA", "Termasuk potensi UNA")
                      : t("Excluded from potential UNA", "Di luar potensi UNA"),
                  ]
                    .filter(Boolean)
                    .join(" · ");
                  return (
                    <button
                      title={desc}
                      aria-label={desc}
                      key={d}
                      className={
                        "day " +
                        r.kind +
                        (d === today ? " today" : "") +
                        (r.holiday ? " has-holiday" : "")
                      }
                      aria-disabled={present}
                      onClick={() => {
                        if (!present) setPick({ start: d, end: d });
                      }}
                    >
                      {Number(d.slice(-2))}
                      {scheduled.length > 0 ? " •" : ""}
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
      {schedules.length > 0 && (
        <details className="panel-pad">
          <summary>
            {t("Internal audit schedule", "Jadwal audit internal")}
          </summary>
          {[...schedules]
            .sort((a, b) => a.v.date.localeCompare(b.v.date))
            .map((g) => (
              <p key={g.id}>
                {g.v.date} · {g.v.start}–{g.v.end} · {g.v.name}
              </p>
            ))}
        </details>
      )}
      <div className="legend">
        {kinds.map((k) => (
          <span key={k}>
            <i className={"swatch " + k} />
            {label(k)}
          </span>
        ))}
        <span>
          <i className="swatch today" />
          {t("Today", "Hari ini")}
        </span>
      </div>
      {scenario === "confirmed" && (
        <div className="footnote">
          {t(
            "Only confirmed blackout dates and shutdowns affect this view.",
            "Hanya blackout dan shutdown terkonfirmasi yang memengaruhi tampilan ini.",
          )}
        </div>
      )}
      {pick && (
        <Modal title={label(mode)} close={() => setPick(null)}>
          <DateForm
            initial={pick.start}
            end={pick.end}
            mode={mode}
            close={() => setPick(null)}
          />
        </Modal>
      )}
    </article>
  );
}
export function ExceptionDates() {
  const { p, m, t, save, notify, fmt, label } = useApp();
  const [kind, setKind] = useState<"holiday" | "off">("holiday"),
    [pick, setPick] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  return (
    <div>
      <div className="inline">
        <select
          aria-label={t("Category", "Kategori")}
          value={kind}
          onChange={(e) => setKind(e.target.value as typeof kind)}
        >
          <option value="holiday">{label("holiday")}</option>
          <option value="off">{label("off")}</option>
        </select>
        <button onClick={() => setPick(m.w.start)}>
          <Plus size={15} />
          {t("Add dates", "Tambah tanggal")}
        </button>
        <button onClick={() => file.current?.click()}>
          <Upload size={15} />
          {t("Import holidays CSV", "Impor CSV libur")}
        </button>
      </div>
      <p className="muted">
        {t(
          "CSV columns (UTF-8). Use true or false for operating. The 2027 Indonesian calendar from Tanggalans.id is already included; production defaults to closed.",
          "Kolom CSV (UTF-8). Isi operating dengan true atau false. Kalender Indonesia 2027 dari Tanggalans.id sudah terpasang. Produksi otomatis libur dan bisa diubah per tanggal.",
        )}
      </p>
      <code>date,name,reason,operating</code>
      <input
        hidden
        ref={file}
        type="file"
        accept=".csv,text/csv"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          try {
            if (save(readHolidays(await f.text(), p)))
              notify(t("Holidays imported", "Hari libur diimpor"));
          } catch {
            notify(
              t(
                "Invalid CSV or duplicate holiday date. No changes saved.",
                "CSV tidak valid atau tanggal libur duplikat. Tidak ada perubahan.",
              ),
            );
          }
        }}
      />
      {p[kind === "holiday" ? "holidays" : "off"].map((x) => (
        <div key={x.date} className="period">
          <div>
            <strong>{x.name}</strong>
            <small>
              {fmt(x.date)} ·{" "}
              {x.operating ? t("Operating", "Beroperasi") : label("regular")} ·{" "}
              {x.reason}
            </small>
          </div>
          <button onClick={() => setPick(x.date)}>{t("Edit", "Edit")}</button>
          <button
            aria-label={t("Delete date", "Hapus tanggal")}
            className="icon"
            onClick={async () => {
              const k = kind === "holiday" ? "holidays" : "off";
              if ((await askConfirm(t("Delete date?", "Hapus tanggal?"))))
                save({ ...p, [k]: p[k].filter((i) => i.date !== x.date) });
            }}
          >
            <Trash2 size={15} />
          </button>
        </div>
      ))}
      {pick && (
        <Modal title={label(kind)} close={() => setPick(null)}>
          <DateForm mode={kind} initial={pick} close={() => setPick(null)} />
        </Modal>
      )}
    </div>
  );
}
