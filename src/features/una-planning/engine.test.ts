import { describe, it, expect } from "vitest";
import {
  addBlackouts,
  calculate,
  days,
  dates,
  endOfDuration,
  windowFor,
} from "./engine";
import { fresh, demo, estimate, type Plan, type Shutdown } from "./model";
const oct = () => {
  const p = fresh("2026-10-24");
  p.config.method = "surveillance";
  p.holidays = [];
  p.config.start = "2026-10-23";
  return p;
};
const nov = () => {
  const p = fresh("2026-11-24");
  p.config.method = "surveillance";
  p.holidays = [];
  p.config.start = "2026-11-23";
  return p;
};
const shut = (
  start: string,
  end: string,
  status: Shutdown["status"] = "proposed",
): Shutdown => ({
  id: start,
  name: "Maintenance",
  start,
  end,
  reason: "Test",
  notes: "",
  status,
});
const holiday = (date: string, operating: boolean) => ({
  date,
  operating,
  reason: "Recorded by site",
  name: "Test holiday",
});
describe("SGS scheduling windows", () => {
  it.each([
    [oct, "2027-04-24", "2027-07-24", 92],
    [nov, "2027-05-24", "2027-08-24", 93],
  ] as const)("uses inclusive boundaries", (plan, start, end, count) => {
    const m = calculate(plan());
    expect(m.w.start).toBe(start);
    expect(m.w.end).toBe(end);
    expect(m.total).toBe(count);
  });
  it("uses previous audit end for the historical rule", () => {
    const p = oct();
    p.config.rule = "previous";
    p.config.method = "manual";
    p.config.official = "2027-12-31";
    const m = calculate(p);
    expect([m.w.start, m.w.end, m.total]).toEqual([
      "2027-06-24",
      "2027-10-24",
      123,
    ]);
  });
  it("uses an independent official reference", () => {
    const p = nov();
    p.config.method = "manual";
    p.config.official = "2027-10-24";
    expect(estimate(p.config)).toBe("2027-11-24");
    expect(windowFor(p.config).start).toBe("2027-04-24");
  });
  it("clamps leap and month-end dates using calendar months", () => {
    const p = fresh("2024-02-29");
    expect(estimate(p.config)).toBe("2025-02-28");
    p.config.method = "manual";
    p.config.official = "2024-08-31";
    expect(windowFor(p.config).start).toBe("2024-02-29");
    p.config.method = "manual";
    p.config.official = "2025-08-31";
    expect(windowFor(p.config).start).toBe("2025-02-28");
  });
  it("reports cross-year windows without moving them", () => {
    const p = fresh("2026-02-10");
    p.config.method = "surveillance";
    expect(windowFor(p.config)).toMatchObject({
      start: "2026-08-10",
      end: "2026-11-10",
      yearConflict: true,
    });
  });
});
describe("operating schedule and allocations", () => {
  it("includes exactly 15 eligible dates", () => {
    const p = nov();
    const eligible = calculate(p)
      .rows.filter((r) => r.operating)
      .map((r) => r.date);
    const full = addBlackouts(p, eligible.slice(0, 15), "reason");
    expect(calculate(full).remaining).toBe(0);
    expect(() => addBlackouts(full, [eligible[15]], "")).toThrow("limit");
  });
  it("deduplicates a selection and rejects an existing date atomically", () => {
    const p = addBlackouts(nov(), ["2027-05-24", "2027-05-24"], "");
    expect(p.blackouts).toHaveLength(1);
    expect(() => addBlackouts(p, ["2027-05-25", "2027-05-24"], "")).toThrow(
      "duplicate",
    );
    expect(p.blackouts).toHaveLength(1);
  });
  it("requires a scheduled day by default, including for weekdays", () => {
    const p = nov();
    p.shifts[1].on = false;
    expect(() => addBlackouts(p, ["2027-05-24"], "")).toThrow("regular");
    expect(() => addBlackouts(p, ["2027-05-29"], "")).toThrow("regular");
    p.shifts[6].on = true;
    expect(calculate(addBlackouts(p, ["2027-05-29"], "")).used).toBe(1);
  });
  it("rejects an outside date", () =>
    expect(() => addBlackouts(nov(), ["2027-05-21"], "")).toThrow("outside"));
  it("calendar mode counts explicitly selected off-days without subtracting operating days", () => {
    const p = nov();
    p.config.counting = "calendar";
    const before = calculate(p);
    const m = calculate(addBlackouts(p, ["2027-05-29"], ""));
    expect(m.used).toBe(1);
    expect(m.potential).toBe(before.potential);
    p.holidays = [holiday("2027-05-29", false)];
    expect(() => addBlackouts(p, ["2027-05-29"], "")).toThrow("holiday");
  });
  it("revalidates retained records when the schedule or due date changes", () => {
    const p = addBlackouts(nov(), ["2027-05-24"], "");
    p.shifts[1].on = false;
    expect(calculate(p).invalid.get("2027-05-24")).toBe("regular");
    p.config.method = "manual";
    p.config.official = "2027-12-24";
    expect(calculate(p).invalid.get("2027-05-24")).toBe("outside");
    expect(p.blackouts).toHaveLength(1);
  });
  it("allows an operating holiday to override a regular weekend closure", () => {
    const p = nov();
    const before = calculate(p);
    p.holidays = [holiday("2027-05-29", true)];
    const m = calculate(p);
    expect(m.potential).toBe(before.potential + 1);
    expect(m.classify("2027-05-29")).toMatchObject({
      kind: "holiday",
      potential: true,
    });
    expect(calculate(addBlackouts(p, ["2027-05-29"], "")).used).toBe(1);
  });
});
describe("shutdowns, overlaps and scenarios", () => {
  it("starts a 30-day shutdown on June 1 and ends June 30", () => {
    expect(endOfDuration("2027-06-01", 30)).toBe("2027-06-30");
    expect(days("2027-06-01", "2027-06-30")).toBe(30);
  });
  it("counts total unique shutdown days separately from their window intersection", () => {
    const p = nov();
    p.shutdowns = [
      shut("2027-05-20", "2027-05-26"),
      shut("2027-05-25", "2027-05-30"),
    ];
    const m = calculate(p);
    expect([m.shutdownTotal, m.shutdownInside, m.shutdownOperating]).toEqual([
      11, 7, 5,
    ]);
    expect(m.normal - m.potential).toBe(5);
  });
  it("subtracts weekend, holiday, shutdown and other closure overlaps only once", () => {
    const p = nov();
    p.shutdowns = [shut("2027-05-28", "2027-05-31")];
    p.holidays = [holiday("2027-05-31", false)];
    p.off = [holiday("2027-05-31", false)];
    const m = calculate(p);
    expect(m.normal - m.potential).toBe(2);
    expect(m.shutdownOperating).toBe(1);
    expect(m.closedHolidays).toBe(1);
    expect(m.additional).toBe(1);
    expect(Object.values(m.counts).reduce((a, b) => a + b, 0)).toBe(93);
  });
  it("flags a retained blackout that overlaps a shutdown and never charges it", () => {
    const p = addBlackouts(nov(), ["2027-06-01"], "");
    p.shutdowns = [shut("2027-06-01", "2027-06-30")];
    const m = calculate(p);
    expect(m.invalid.get("2027-06-01")).toBe("shutdown");
    expect(m.used).toBe(0);
    expect(m.classify("2027-06-01").kind).toBe("shutdown");
  });
  it("filters by approval per scenario and retains documented closures in both", () => {
    const p = demo();
    p.blackouts[0].status = "confirmed";
    p.blackouts[1].status = "submitted";
    p.off = [holiday("2027-05-25", false)];
    const a = calculate(p),
      b = calculate(p, "confirmed");
    expect([a.normal, a.used, a.shutdownOperating, a.potential]).toEqual([
      67, 3, 21, 40,
    ]);
    expect([b.used, b.shutdownTotal, b.potential]).toEqual([1, 0, 63]);
    p.shutdowns[0].status = "confirmed";
    expect(calculate(p, "confirmed").potential).toBe(42);
  });
  it("recalculates duration and monthly metrics after configuration changes", () => {
    const p: Plan = nov();
    const old = calculate(p);
    p.config.rule = "previous";
    const current = calculate(p);
    expect(current.total).not.toBe(old.total);
    expect(Object.values(current.months).reduce((a, b) => a + b, 0)).toBe(
      current.potential,
    );
  });
  it("preserves consecutive local calendar dates across DST", () => {
    expect(dates("2027-03-13", "2027-03-16")).toEqual([
      "2027-03-13",
      "2027-03-14",
      "2027-03-15",
      "2027-03-16",
    ]);
  });
});
