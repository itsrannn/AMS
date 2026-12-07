import {
  addMonths,
  subMonths,
  parseISO,
  addDays,
  differenceInCalendarDays,
  eachDayOfInterval,
} from "date-fns";
import {
  estimate,
  key,
  type Plan,
  type Config,
  type Scenario,
  type Approval,
  type Shutdown,
} from "./model";
export const LIMIT = 15;
export const days = (a: string, b: string) =>
  differenceInCalendarDays(parseISO(b), parseISO(a)) + 1;
export const endOfDuration = (a: string, n: number) =>
  key(addDays(parseISO(a), n - 1));
export const dates = (a: string, b: string) =>
  eachDayOfInterval({ start: parseISO(a), end: parseISO(b) }).map(key);
export function dueDate(c: Config) {
  if (c.method === "certificate")
    return c.expiry ? key(subMonths(parseISO(c.expiry), c.offset)) : "";
  if (c.method === "manual" || (c.legacyOverride && c.official))
    return c.official;
  return c.end ? estimate(c) : "";
}
export function windowFor(c: Config, rule = c.rule) {
  const due = dueDate(c);
  if (!due || !c.end)
    return {
      due: "",
      start: "",
      end: "",
      yearConflict: false,
      beforeAudit: false,
    };
  const [start, end] =
    rule === "current"
      ? [subMonths(parseISO(due), 6), subMonths(parseISO(due), 3)]
      : [addMonths(parseISO(c.end), 8), addMonths(parseISO(c.end), 12)];
  const requiredYear = c.intendedYear ?? parseISO(c.end).getFullYear() + 1;
  return {
    start: key(start),
    end: key(end),
    due,
    beforeAudit: key(start) < c.end,
    yearConflict:
      start.getFullYear() !== requiredYear ||
      end.getFullYear() !== requiredYear,
  };
}
export const kinds = [
  "potential",
  "blackout",
  "shutdown",
  "holiday",
  "off",
  "regular",
  "outside",
] as const;
export type Kind = (typeof kinds)[number];
const includes = (s: Shutdown, d: string) => s.start <= d && s.end >= d;
const applies = (s: Approval, view: Scenario) =>
  view === "proposed" || s === "confirmed";
export function shutdownDays(list: Shutdown[]) {
  let total = 0,
    last = "";
  for (const s of [...list].sort((a, b) => a.start.localeCompare(b.start))) {
    if (s.end <= last) continue;
    total += s.start > last ? days(s.start, s.end) : days(last, s.end) - 1;
    last = s.end;
  }
  return total;
}
export function calculate(p: Plan, view: Scenario = "proposed") {
  const w = windowFor(p.config);
  const periods = p.shutdowns.filter((s) => applies(s.status, view));
  const holidays = new Map(p.holidays.map((h) => [h.date, h]));
  const off = new Map(p.off.map((h) => [h.date, h]));
  const blackout = new Map(p.blackouts.map((b) => [b.date, b]));
  const invalid = new Map<string, string>();
  const valid = new Set<string>();
  function info(d: string) {
    const holiday = holidays.get(d),
      extra = off.get(d),
      shutdown = periods.find((s) => includes(s, d));
    const normal = p.shifts[parseISO(d).getDay()].on;
    const base = holiday ? holiday.operating : normal;
    const inside = d >= w.start && d <= w.end;
    const operating = base && !extra && !shutdown;
    let problem = "";
    if (!inside) problem = "outside";
    else if (shutdown) problem = "shutdown";
    else if (extra) problem = "off";
    else if (holiday && !holiday.operating) problem = "holiday";
    else if (!base && p.config.counting === "operating") problem = "regular";
    return {
      holiday,
      extra,
      shutdown,
      normal,
      base,
      inside,
      operating,
      problem,
    };
  }
  for (const b of [...p.blackouts].sort((a, b) =>
    a.date.localeCompare(b.date),
  )) {
    if (!applies(b.status, view)) continue;
    const problem =
      info(b.date).problem || (valid.size >= LIMIT ? "limit" : "");
    if (problem) invalid.set(b.date, problem);
    else valid.add(b.date);
  }
  function classify(d: string) {
    const i = info(d),
      excluded = valid.has(d);
    let kind: Kind = "potential";
    if (!i.inside) kind = "outside";
    else if (i.shutdown) kind = "shutdown";
    else if (i.extra) kind = "off";
    else if (i.holiday && !i.base) kind = "holiday";
    else if (excluded) kind = "blackout";
    else if (!i.base) kind = "regular";
    else if (i.holiday) kind = "holiday";
    const potential = i.inside && i.operating && !excluded;
    const note = [
      i.shutdown?.name,
      i.shutdown?.reason,
      i.extra?.name,
      i.extra?.reason,
      i.holiday?.name,
      i.holiday?.reason,
      blackout.get(d)?.reason,
    ]
      .filter(Boolean)
      .join(" · ");
    return { ...i, date: d, kind, potential, note };
  }
  const rows = w.start ? dates(w.start, w.end).map(classify) : [];
  const counts = Object.fromEntries(kinds.map((k) => [k, 0])) as Record<
    Kind,
    number
  >;
  const months: Record<string, number> = {};
  for (const r of rows) {
    counts[r.kind]++;
    const m = r.date.slice(0, 7);
    months[m] = (months[m] || 0) + Number(r.potential);
  }
  return {
    w,
    rows,
    counts,
    months,
    valid,
    invalid,
    classify,
    total: rows.length,
    normal: rows.filter((r) => r.normal).length,
    regular: rows.filter((r) => !r.normal).length,
    holidays: rows.filter((r) => r.holiday).length,
    closedHolidays: rows.filter((r) => r.holiday && !r.base).length,
    additional: rows.filter((r) => r.extra).length,
    shutdownTotal: shutdownDays(periods),
    shutdownInside: rows.filter((r) => r.shutdown).length,
    shutdownOperating: rows.filter((r) => r.shutdown && r.base && !r.extra)
      .length,
    used: valid.size,
    remaining: LIMIT - valid.size,
    potential: rows.filter((r) => r.potential).length,
  };
}
export type Metrics = ReturnType<typeof calculate>;
export function addBlackouts(
  p: Plan,
  selected: string[],
  reason: string,
  status: Approval = "proposed",
): Plan {
  const m = calculate(p);
  const unique = [...new Set(selected)];
  for (const d of unique) {
    if (p.blackouts.some((b) => b.date === d)) throw Error("duplicate");
    const problem = m.classify(d).problem;
    if (problem) throw Error(problem);
  }
  if (unique.length > m.remaining) throw Error("limit");
  return {
    ...p,
    blackouts: [
      ...p.blackouts,
      ...unique.map((date) => ({ date, reason, status })),
    ],
  };
}
