import { holidays2027 } from "./holidays2027";
import Papa from "papaparse";
import { schema, isDate, type Plan } from "./model";
import { calculate, type Metrics } from "./engine";

import { methodLabel, statusLabel } from "./dueLabels";
export const keyForEnvironment = (staging: boolean) =>
  staging ? "ams.staging.una.v1" : "ams.una.v1";
export const storageKey = keyForEnvironment(import.meta.env.MODE === "staging");
export interface PlanStorage {
  load(): Plan | null;
  save(p: Plan): void;
  clear(): void;
}
export function localAdapter(
  store: Pick<Storage, "getItem" | "setItem" | "removeItem">,
): PlanStorage {
  return {
    load() {
      const raw = store.getItem(storageKey);
      return raw === null ? null : readBackup(raw);
    },
    save(p) {
      store.setItem(storageKey, JSON.stringify(p));
    },
    clear() {
      store.removeItem(storageKey);
    },
  };
}
export function readBackup(raw: string) {
  const input = JSON.parse(raw);
  const plan = schema.parse(input);
  if (input.config.method === undefined)
    plan.config.legacyOverride = !!plan.config.official;
  if (!plan.holidayCalendar) {
    const existing = new Set(plan.holidays.map((h) => h.date));
    plan.holidays.push(...holidays2027().filter((h) => !existing.has(h.date)));
    plan.holidayCalendar = "ID-2027";
  }
  return plan;
}
export function readHolidays(raw: string, p: Plan) {
  const parsed = Papa.parse<Record<string, string>>(
    raw.replace(/^\uFEFF/, ""),
    {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (s) => s.trim().toLowerCase(),
    },
  );
  const fields = parsed.meta.fields || [];
  if (
    parsed.errors.length ||
    !["date", "name", "reason", "operating"].every((k) => fields.includes(k)) ||
    !parsed.data.length
  )
    throw Error("csv");
  const items = parsed.data.map((r) => {
    const op = r.operating.trim().toLowerCase();
    if (!isDate(r.date) || !r.name.trim() || !["true", "false"].includes(op))
      throw Error("csv");
    return {
      date: r.date,
      name: r.name.trim(),
      reason: r.reason,
      operating: op === "true",
    };
  });
  return schema.parse({ ...p, holidays: [...p.holidays, ...items] });
}
export function download(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
export function detailsCsv(p: Plan) {
  const a = calculate(p),
    b = calculate(p, "confirmed");
  const lines: (string | number | boolean)[][] = [
    [
      "record",
      "date/start",
      "end",
      "item",
      "proposed/value",
      "confirmed/status",
      "notes",
    ],
  ];
  const t = (en: string, id: string) => (p.lang === "en" ? en : id);
  lines.push([
    "UNA",
    a.w.start,
    a.w.end,
    methodLabel(p.config.method, t),
    a.w.due,
    statusLabel(p.config.confirmation, t),
    t("Inclusive calendar days", "Hari kalender inklusif") + ": " + a.total,
  ]);
  Object.entries(p.config).forEach(([k, v]) =>
    lines.push(["config", "", "", k, v, "", ""]),
  );
  p.shifts.forEach((s, i) =>
    lines.push([
      "schedule",
      "",
      "",
      i,
      s.on,
      "",
      [
        s.pattern,
        s.hours,
        s.day ? "day" : "",
        s.night ? "night" : "",
        s.continuous ? "24h" : "",
        s.notes,
      ]
        .filter(Boolean)
        .join(" · "),
    ]),
  );
  for (const r of a.rows)
    lines.push([
      "window day",
      r.date,
      "",
      r.kind,
      r.potential,
      b.classify(r.date).potential,
      r.note,
    ]);
  for (const x of p.blackouts)
    lines.push([
      "blackout",
      x.date,
      "",
      "",
      a.invalid.get(x.date) || "eligible",
      x.status,
      x.reason,
    ]);
  for (const s of p.shutdowns)
    lines.push([
      "shutdown",
      s.start,
      s.end,
      s.name,
      s.reason,
      s.status,
      s.notes,
    ]);
  for (const k of ["holidays", "off"] as const)
    for (const x of p[k])
      lines.push([k, x.date, "", x.name, x.operating, "", x.reason]);
  Object.entries(p.submission).forEach(([k, v]) =>
    lines.push(["submission", "", "", k, v, "", ""]),
  );
  return "\uFEFF" + Papa.unparse(lines, { escapeFormulae: true });
}
export function submissionText(
  p: Plan,
  m: Metrics,
  t: (en: string, id: string) => string,
  weekday: (n: number) => string,
  status: (s: string) => string,
) {
  const lab = (a: string, b: string, v: string) => t(a, b) + ": " + (v || "—");
  return [
    t("SGS submission working copy", "Salinan kerja pengajuan SGS"),
    lab("Site", "Lokasi", p.config.site),
    p.config.body + " · " + p.config.scheme,
    lab("Planning status", "Status rencana", status(p.config.status)),
    lab(
      "Calculation method",
      "Metode perhitungan",
      methodLabel(p.config.method, t),
    ),
    lab("Due date", "Jatuh tempo", m.w.due),
    lab(
      "Due date confirmation",
      "Konfirmasi jatuh tempo",
      statusLabel(p.config.confirmation, t),
    ),
    lab("UNA window", "Jendela UNA", m.w.start + " – " + m.w.end),
    t(
      "Normal shifts and working days / nights",
      "Shift normal dan hari kerja / malam",
    ),
    ...[6, 0, 1, 2, 3, 4, 5].map((n) => {
      const s = p.shifts[n];
      return (
        weekday(n) +
        ": " +
        [
          s.on ? t("Operating", "Beroperasi") : t("Closed", "Tutup"),
          s.pattern,
          s.hours,
          s.day ? t("Day shift", "Shift siang") : "",
          s.night ? t("Night shift", "Shift malam") : "",
          s.continuous ? "24 h" : "",
          s.notes,
        ]
          .filter(Boolean)
          .join(" · ")
      );
    }),
    "",
    t("Blackout dates", "Tanggal blackout"),
    ...(p.blackouts.length
      ? p.blackouts.map((b) =>
          [
            b.date,
            b.reason,
            status(b.status),
            m.invalid.has(b.date) ? t("Review conflict", "Tinjau konflik") : "",
          ]
            .filter(Boolean)
            .join(" · "),
        )
      : ["—"]),
    "",
    t(
      "Planned shutdowns and non-operational dates",
      "Shutdown terencana dan tanggal nonoperasional",
    ),
    ...p.shutdowns.map((s) =>
      [s.start + " – " + s.end, s.name, s.reason, status(s.status), s.notes]
        .filter(Boolean)
        .join(" · "),
    ),
    ...[...p.off, ...p.holidays.filter((h) => !h.operating)].map((h) =>
      [h.date, h.name, h.reason].filter(Boolean).join(" · "),
    ),
    ...(!p.shutdowns.length &&
    !p.off.length &&
    !p.holidays.some((h) => !h.operating)
      ? ["—"]
      : []),
    "",
    lab("Report to", "Lokasi kedatangan", p.submission.location),
    lab("Site contact", "Kontak lokasi", p.submission.contact),
    lab("Site instructions", "Instruksi lokasi", p.submission.instructions),
    lab("Health and safety", "Kesehatan dan keselamatan", p.submission.safety),
    lab("PPE", "APD", p.submission.ppe),
  ].join("\n");
}
