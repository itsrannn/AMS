import {
  CalendarRange,
  CalendarDays,
  Clock3,
  Factory,
  CalendarOff,
  Layers,
  SlidersHorizontal,
  ArrowLeftRight,
  ChartColumn,
  Info,
} from "lucide-react";
import { useApp } from "../../app/context";
import { Badge, Notice } from "../../components/Common";
import { windowFor, days, kinds, calculate } from "./engine";
import { eachMonthOfInterval, parseISO } from "date-fns";
import { key } from "./model";
export function WindowHeader() {
  const { p, m, t, fmt, open, label } = useApp();
  return (
    <>
      <section className="window-head">
        <div className="window-copy">
          <div className="window-kicker">
            <CalendarRange size={16} />
            {t("UNA scheduling window", "Jendela penjadwalan UNA")}
          </div>
          <h2>
            {fmt(m.w.start, {
              day: "numeric",
              month: "short",
              ...(m.w.start.slice(0, 4) !== m.w.end.slice(0, 4)
                ? { year: "numeric" }
                : {}),
            })}{" "}
            <span>—</span> {fmt(m.w.end)}
          </h2>
          <div className="window-meta">
            {p.config.body} <b>·</b> {p.config.scheme} <b>·</b>{" "}
            {label(p.config.rule)}
          </div>
        </div>
        <div className="due">
          <span>
            {p.config.official
              ? t("Official due date", "Jatuh tempo resmi")
              : t("Estimated due date", "Estimasi jatuh tempo")}
          </span>
          <strong>{fmt(m.w.due)}</strong>
          <small>
            {p.config.official
              ? t("Official date entered", "Tanggal resmi tercatat")
              : t(
                  "Assumption · previous audit + 12 months",
                  "Asumsi · audit terakhir + 12 bulan",
                )}
          </small>
        </div>
      </section>
      <div className="config-strip">
        <span>
          <i className="accent-dot" />
          {p.config.site || t("Site not set", "Lokasi belum diisi")}
          {p.demo && <em>{t("Sample plan", "Contoh rencana")}</em>}
        </span>
        <span>
          {t("Previous audit", "Audit terakhir")}{" "}
          <b>
            {fmt(p.config.start)} – {fmt(p.config.end)}
          </b>
        </span>
        <button className="edit" onClick={() => open("config")}>
          <SlidersHorizontal size={14} />
          {t("Configure audit", "Konfigurasi audit")}
        </button>
      </div>
      {m.w.yearConflict && (
        <Notice>
          {t(
            "This window extends outside the calendar year following the previous audit. Confirm the annual cycle and dates with SGS.",
            "Jendela ini di luar tahun kalender setelah audit terakhir. Konfirmasikan siklus tahunan dan tanggal kepada SGS.",
          )}
        </Notice>
      )}
      {p.config.counting === "calendar" && (
        <Notice>
          {t(
            "Calendar-day allocation is active. Confirm this counting basis with SGS.",
            "Alokasi hari kalender aktif. Konfirmasikan dasar perhitungan ini kepada SGS.",
          )}
        </Notice>
      )}
    </>
  );
}
export function MetricsCards() {
  const { m, t } = useApp();
  const cards = [
    {
      icon: CalendarRange,
      n: m.total,
      title: t("UNA window", "Jendela UNA"),
      unit: t("calendar days", "hari kalender"),
    },
    {
      icon: Clock3,
      n: m.normal,
      title: t("Normal operations", "Operasi normal"),
      unit: t("scheduled days", "hari terjadwal"),
    },
    {
      icon: CalendarDays,
      n: m.potential,
      title: t("Potential UNA", "Potensi UNA"),
      unit: t("operating days", "hari operasi"),
    },
    {
      icon: CalendarOff,
      n: m.used,
      title: t("Blackout used", "Blackout terpakai"),
      unit: t("of 15 days", "dari 15 hari"),
    },
    {
      icon: Layers,
      n: m.remaining,
      title: t("Blackout balance", "Sisa blackout"),
      unit: t("days available", "hari tersedia"),
    },
    {
      icon: Factory,
      n: m.shutdownTotal,
      title: t("Plant shutdown", "Shutdown pabrik"),
      unit: t("calendar days", "hari kalender"),
    },
  ];
  return (
    <section className="kpis">
      {cards.map(({ icon: Icon, n, title, unit }, i) => (
        <div key={i} className={"kpi k" + i}>
          <div>
            <Icon size={17} />
            <span>{title}</span>
          </div>
          <strong>{n}</strong>
          <small>{unit}</small>
        </div>
      ))}
    </section>
  );
}
export function ScenarioControl() {
  const { t, scenario, setScenario } = useApp();
  return (
    <div className="segmented edit" aria-label={t("Scenario", "Skenario")}>
      {(["proposed", "confirmed"] as const).map((s) => (
        <button
          key={s}
          aria-pressed={s === scenario}
          onClick={() => setScenario(s)}
        >
          {s === "proposed"
            ? t("Proposed", "Usulan")
            : t("Confirmed", "Terkonfirmasi")}
        </button>
      ))}
    </div>
  );
}
export function Insights() {
  const { p, m, t, fmt, label, scenario } = useApp();
  const current = windowFor(p.config, "current"),
    previous = windowFor(p.config, "previous");
  const start = [p.config.start, current.start, previous.start].sort()[0],
    end = [m.w.due, current.end, previous.end, p.config.end].sort().at(-1)!;
  const total = days(start, end);
  const left = (d: string) => (100 * (days(start, d) - 1)) / total;
  const labels = eachMonthOfInterval({
    start: parseISO(start),
    end: parseISO(end),
  }).filter((_, i, a) => i % Math.max(1, Math.ceil(a.length / 8)) === 0);
  const bar = (a: string, b: string, cls: string) => {
    const s = a < start ? start : a,
      e = b > end ? end : b;
    if (s > e) return null;
    return (
      <i
        className={cls}
        title={fmt(s) + " – " + fmt(e)}
        style={{ left: left(s) + "%", width: (100 * days(s, e)) / total + "%" }}
      />
    );
  };
  const monthMax = Math.max(1, ...Object.values(m.months));
  const confirmed = calculate(p, "confirmed"),
    proposed = calculate(p);
  return (
    <div className="analysis">
      <article className="panel">
        <header className="panel-head">
          <h2>
            <ArrowLeftRight />
            {t("Audit cycle timeline", "Linimasa siklus audit")}
          </h2>
          <Badge value={p.config.status} />
        </header>
        <div className="panel-pad chart-pad">
          <p>
            {fmt(start)} — {fmt(end)}
          </p>
          <div className="axis">
            {labels.map((d) => (
              <small
                key={key(d)}
                style={{ left: Math.max(0, left(key(d))) + "%" }}
              >
                {fmt(key(d), { month: "short", year: "2-digit" })}
              </small>
            ))}
          </div>
          {(
            [
              ["current", current],
              ["previous", previous],
            ] as const
          ).map(([name, w]) => (
            <div className="timeline-row" key={name}>
              <div>
                <strong>{label(name)}</strong>
                <small>
                  {fmt(w.start)} – {fmt(w.end)}
                </small>
              </div>
              <div className="track">{bar(w.start, w.end, name)}</div>
            </div>
          ))}
          <div className="timeline-row">
            <div>
              <strong>{t("Audit dates", "Tanggal audit")}</strong>
              <small>
                {fmt(p.config.end)} · {fmt(m.w.due)}
              </small>
            </div>
            <div className="track">
              {[p.config.end, m.w.due].map((d) => (
                <i
                  key={d}
                  className="marker"
                  style={{ left: left(d) + "%" }}
                  title={fmt(d)}
                />
              ))}
            </div>
          </div>
          <div className="timeline-row">
            <div>
              <strong>
                {label("shutdown")} / {label("blackout")}
              </strong>
            </div>
            <div className="track">
              {p.shutdowns
                .filter(
                  (s) => scenario === "proposed" || s.status === "confirmed",
                )
                .map((s) => (
                  <span key={s.id}>{bar(s.start, s.end, "shutdown")}</span>
                ))}
              {[...m.valid].map((d) => (
                <i
                  className="marker blue"
                  key={d}
                  title={fmt(d)}
                  style={{ left: left(d) + "%" }}
                />
              ))}
            </div>
          </div>
          <Notice>
            {t(
              "Presets follow the supplied SGS scheduling materials. Check the calendar year and plan for at least one UNA per three-year certification period with SGS.",
              "Preset mengikuti materi penjadwalan SGS yang diberikan. Verifikasi tahun kalender dan rencanakan minimal satu UNA setiap periode sertifikasi tiga tahun bersama SGS.",
            )}
          </Notice>
        </div>
      </article>
      <div className="chart-grid">
        <article className="panel">
          <header className="panel-head">
            <h2>
              <ChartColumn />
              {t("Potential days by month", "Hari potensial per bulan")}
            </h2>
          </header>
          <div className="panel-pad">
            {Object.entries(m.months).map(([k, n]) => (
              <div className="month-bar" key={k}>
                <span>{fmt(k + "-01", { month: "short" })}</span>
                <div>
                  <i style={{ width: (100 * n) / monthMax + "%" }} />
                </div>
                <b>{n}</b>
              </div>
            ))}
          </div>
        </article>
        <article className="panel">
          <header className="panel-head">
            <h2>
              <Layers />
              {t("Window breakdown", "Komposisi jendela")}
            </h2>
          </header>
          <div className="panel-pad">
            <div className="stack">
              {kinds
                .filter((k) => m.counts[k])
                .map((k) => (
                  <i
                    key={k}
                    className={"swatch " + k}
                    style={{ width: (100 * m.counts[k]) / m.total + "%" }}
                  />
                ))}
            </div>
            <div className="legend">
              {kinds
                .filter((k) => m.counts[k])
                .map((k) => (
                  <span key={k}>
                    <i className={"swatch " + k} />
                    {label(k)} <b>{m.counts[k]}</b>
                  </span>
                ))}
            </div>
          </div>
        </article>
      </div>
      <article className="panel">
        <header className="panel-head">
          <h2>
            <Info />
            {t("Planning detail", "Detail perencanaan")}
          </h2>
        </header>
        <div className="detail-list">
          {[
            [t("Regular days off", "Hari libur rutin"), m.regular],
            [
              t(
                "Public holidays / non-operating holidays",
                "Hari libur / libur nonoperasional",
              ),
              m.holidays + " / " + m.closedHolidays,
            ],
            [t("Additional closures", "Libur tambahan"), m.additional],
            [
              t(
                "Operating days affected by shutdown",
                "Hari operasi terdampak shutdown",
              ),
              m.shutdownOperating,
            ],
            [
              t(
                "Potential days · proposed / confirmed",
                "Hari potensial · usulan / terkonfirmasi",
              ),
              proposed.potential + " / " + confirmed.potential,
            ],
            [t("Blackout allocation", "Alokasi blackout"), m.used + " / 15"],
          ].map(([k, v]) => (
            <div key={k}>
              <span>{k}</span>
              <strong>{v}</strong>
            </div>
          ))}
        </div>
        <progress
          className="allocation"
          max={15}
          value={m.used}
          aria-label={t("Blackout allocation", "Alokasi blackout")}
        />
      </article>
    </div>
  );
}
