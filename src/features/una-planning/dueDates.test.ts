import { expect, it } from "vitest";
import { fresh, demo, schema } from "./model";
import { calculate, days, windowFor } from "./engine";
import { readBackup, keyForEnvironment, localAdapter } from "./data";
import { methodLabel, statusLabel } from "./dueLabels";
it.each([
  [24, "2027", "2026"],
  [12, "2028", "2027"],
  [0, "2029", "2028"],
] as const)("certificate offset %i", (offset, dueYear, execution) => {
  const c = {
    ...demo().config,
    expiry: "2029-03-19",
    offset,
    intendedYear: 2027,
  };
  const w = windowFor(c);
  expect([w.due, w.start, w.end, days(w.start, w.end)]).toEqual([
    dueYear + "-03-19",
    execution + "-09-19",
    execution + "-12-19",
    92,
  ]);
  expect(w.yearConflict).toBe(execution !== "2027");
  expect(w.beforeAudit).toBe(offset === 24);
});
it("requires reference dates, preserves exclusions and switches methods", () => {
  const p = fresh("2026-11-24");
  expect(calculate(p).total).toBe(0);
  p.config.method = "manual";
  expect(schema.safeParse(p).success).toBe(false);
  p.config.official = "2027-11-24";
  expect(calculate(p).total).toBe(93);
  p.config.method = "surveillance";
  p.config.official = "2028-05-10";
  expect(calculate(p).w.due).toBe("2027-11-24");
  const d = demo();
  d.config.expiry = "2029-03-19";
  const m = calculate(d);
  expect(m.used).toBe(0);
  expect(m.invalid.size).toBe(3);
  expect(d.shutdowns.length).toBe(1);
  expect(d.holidays.length).toBe(26);
});
it("restores old due date behavior without reading another environment", () => {
  const old = { ...demo() };
  const raw = JSON.stringify(old, (k, v) =>
    k === "method" || k === "legacyOverride" ? undefined : v,
  );
  const input = JSON.parse(raw);
  input.config.official = "2027-12-01";
  const keys: string[] = [];
  const migrated = localAdapter({
    getItem(k) {
      keys.push(k);
      return JSON.stringify(input);
    },
    setItem() {},
    removeItem() {},
  }).load()!;
  expect(new Set(keys).size).toBe(1);
  expect(keyForEnvironment(true)).not.toBe(keyForEnvironment(false));
  expect(migrated.config.method).toBe("surveillance");
  expect(windowFor(migrated.config).due).toBe("2027-12-01");
  expect(readBackup(raw).config.legacyOverride).toBe(false);
});
it("localizes calculation methods and approval independently", () => {
  expect(methodLabel("certificate", (_en, id) => id)).toBe(
    "Anniversary sertifikat",
  );
  expect(statusLabel("pending", (en) => en)).toBe("Pending SGS confirmation");
});
