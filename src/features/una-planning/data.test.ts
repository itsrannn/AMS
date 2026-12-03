import { expect, it } from "vitest";
import {
  localAdapter,
  readBackup,
  readHolidays,
  detailsCsv,
  submissionText,
} from "./data";
import { demo } from "./model";
import { calculate } from "./engine";
it("saves, restores and clears only the versioned AMS entry", () => {
  const map = new Map<string, string>([["another-app", "keep"]]);
  const store = localAdapter({
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  });
  expect(store.load()).toBeNull();
  const p = demo();
  p.lang = "id";
  store.save(p);
  expect(store.load()).toEqual(p);
  store.clear();
  expect(store.load()).toBeNull();
  expect(map.get("another-app")).toBe("keep");
});
it.each([
  "invalid",
  "{}",
  JSON.stringify({ ...demo(), version: 2 }),
  JSON.stringify({ ...demo(), shifts: [] }),
])("rejects invalid or unsupported backups", (raw) =>
  expect(() => readBackup(raw)).toThrow(),
);
it("validates date semantics, ordering and duplicate entries", () => {
  const p = demo();
  p.config.end = "2026-02-30";
  expect(() => readBackup(JSON.stringify(p))).toThrow();
  p.config.end = "2026-11-01";
  expect(() => readBackup(JSON.stringify(p))).toThrow();
  p.config.end = "2026-11-24";
  p.blackouts.push(p.blackouts[0]);
  expect(() => readBackup(JSON.stringify(p))).toThrow();
});
it("imports quoted CSV with explicit holiday operation", () => {
  const p = readHolidays(
    'date,name,reason,operating\r\n2027-06-02,"Test, sample","Test ""quoted""",true',
    demo(),
  );
  expect(p.holidays.at(-1)).toMatchObject({
    name: "Test, sample",
    reason: 'Test "quoted"',
    operating: true,
  });
});
it.each([
  "date,name,reason,operating\n2027-02-31,x,x,false",
  "date,name,reason,operating\n2027-06-01,x,x,yes",
  "a,b\nx,y",
  "date,name,reason,operating\n2027-06-01,x,x,false\n2027-06-01,x,x,false",
])("rejects invalid CSV atomically", (raw) => {
  const p = demo();
  expect(() => readHolidays(raw, p)).toThrow();
  expect(p.holidays).toHaveLength(26);
});
it("exports categories and escapes spreadsheet formula text", () => {
  const p = demo();
  p.config.site = "=2+2";
  const csv = detailsCsv(p);
  expect(csv).toContain("'=2+2");
  expect(csv).toContain("Annual maintenance");
  expect(csv).toContain("window day");
});
it("prepares the SGS working copy with Saturday first and separate exclusions", () => {
  const p = demo();
  const s = submissionText(
    p,
    calculate(p),
    (a) => a,
    (n) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][n],
    (s) => s,
  );
  expect(s.indexOf("Sat:")).toBeLessThan(s.indexOf("Sun:"));
  expect(s).toContain("Blackout dates");
  expect(s).toContain("Planned shutdowns and non-operational dates");
  expect(s).toContain("Annual maintenance");
});

it("adds the shared calendar to old plans once and preserves local choices", () => {
  const plan = demo();
  delete plan.holidayCalendar;
  plan.holidays = [{date:"2027-08-17", name:"Local shift", reason:"", operating:true}];
  const restored = readBackup(JSON.stringify(plan));
  expect(restored.holidays).toHaveLength(26);
  expect(restored.holidays.find(h => h.date === "2027-08-17")?.operating).toBe(true);
  restored.holidays.pop();
  expect(readBackup(JSON.stringify(restored))).toEqual(restored);
  expect(calculate(demo()).potential).toBe(41);
});
