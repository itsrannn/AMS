import { describe, it, expect, beforeAll } from "vitest";
import { sample } from "./demo";
import {
  of,
  groups,
  findings,
  groupStatus,
  closureIssues,
  checks,
  validate,
  overdue,
  duplicate,
  type Store,
  type Row,
} from "./model";
import { generate, readiness, sections, fingerprint } from "./report";
import { PDFDocument } from "pdf-lib";
import { bindings } from "./native";
import { applyDocumentEdits } from "./DocumentTemplates";
import { bytes } from "./vault";
let s: Store, p: Row;
beforeAll(async () => {
  s = await sample();
  p = of(s, "program")[0];
}, 30000);
describe("synthetic audit acceptance", () => {
  it("propagates document edits into cover, notice, group, CAPA and combined output", async () => {
    const g = groups(s, p.id)[0],
      f = findings(s, g.id)[0];
    const next = applyDocumentEdits(s, {
      [p.id]: { start: "2026-10-11" },
      [f.id]: { cause: "Shared revised cause" },
    });
    const revised = of(next, "program")[0];
    for (const key of ["cover", "notice"])
      expect(bindings(next, revised, key)["program.period"]).toContain(
        "11 Oktober 2026",
      );
    expect(
      bindings(next, revised, "combined")["groups.1.findings.cause"],
    ).toContain("Shared revised cause");
    expect(
      bindings(next, revised, "group-" + g.id)["findings.cause"],
    ).toContain("Shared revised cause");
    expect(bindings(next, revised, "capa-" + f.id)["finding.cause"]).toBe(
      "Shared revised cause",
    );
    expect(await fingerprint(next, revised)).not.toBe(await fingerprint(s, p));
  });
  it("matches eight groups and thirteen closed NCR", () => {
    const gs = groups(s, p.id);
    expect(gs.map((g) => findings(s, g.id).length)).toEqual([
      3, 2, 0, 3, 3, 2, 0, 0,
    ]);
    expect(gs.filter((g) => groupStatus(s, g) === "No Finding")).toHaveLength(
      3,
    );
    expect(
      of(s, "finding").every(
        (f) => f.v.status === "Closed" && f.v.class === "NCR",
      ),
    ).toBe(true);
  });
  it("assembles evidence in group order then opening and closing PDFs", async () => {
    const { out } = sections(s, p);
    expect(out.filter((x) => x.key.startsWith("group-"))).toHaveLength(8);
    expect(out.filter((x) => x.key.startsWith("capa-"))).toHaveLength(13);
    for (const [i, sec] of out.entries())
      if (sec.key.startsWith("capa-"))
        expect(out[i + 1].file?.owner).toBe(sec.key.slice(5));
    expect(out.slice(-2).map((x) => x.file?.category)).toEqual([
      "Opening",
      "Closing",
    ]);
    expect(await readiness(s, p)).toEqual([]);
    const pdf = await PDFDocument.load(await generate(s, p, [], true));
    expect(pdf.getPageCount()).toBeGreaterThanOrEqual(out.length);
    expect(of(s, "finding")).toHaveLength(13);
  });
  it("invalidates approvals on edits and stops finalization", async () => {
    const copy = structuredClone(s);
    of(copy, "finding")[0].v.name = "Revisi";
    expect(await fingerprint(copy, p)).not.toBe(await fingerprint(s, p));
    expect(await readiness(copy, p)).not.toEqual([]);
    await expect(generate(copy, p, [], true)).rejects.toThrow();
    expect(await generate(copy, p, ["summary"])).toBeInstanceOf(Uint8Array);
  });
  it("distinguishes not audited, reopened, overdue and observations", () => {
    const copy = structuredClone(s),
      g = groups(copy, p.id)[2];
    g.v.status = "Scheduled";
    expect(groupStatus(copy, g)).toBe("Not Audited");
    const f = of(copy, "finding")[0];
    f.v.status = "In Progress";
    expect(overdue(f, "2026-11-01")).toBe(true);
    expect(groupStatus(copy, groups(copy, p.id)[0])).toBe("Open Finding");
    expect(
      closureIssues(copy, {
        ...f,
        v: { ...f.v, class: "Observation", cause: "" },
      }),
    ).toEqual([]);
    copy.strictObservation = true;
    expect(
      closureIssues(copy, {
        ...f,
        v: { ...f.v, class: "Observation", cause: "" },
      }),
    ).toContain("Analisis akar penyebab");
  });
  it("blocks skipped states, missing evidence, attendance and office annexes without PDF", async () => {
    const f = of(s, "finding")[0];
    expect(() =>
      validate(s, f, { ...f, v: { ...f.v, status: "Open" } }),
    ).toThrow();
    const copy = structuredClone(s);
    copy.files = copy.files.filter(
      (a) => a.owner !== f.id && a.category !== "Opening",
    );
    expect(checks(copy, p).join(" ")).toMatch(/bukti belum tersedia/);
    expect(checks(copy, p)).toContain("Daftar hadir Opening");
    const a = copy.files.find((x) => x.category === "Supporting")!;
    a.mime =
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    expect((await readiness(copy, p)).join(" ")).toContain("Versi PDF");
    expect(
      await PDFDocument.load(await generate(copy, p, [a.id])),
    ).toBeTruthy();
  });
  it("duplicates only program and schedules, and archives use independent bytes", async () => {
    const rows = duplicate(s, p);
    expect(rows).toHaveLength(9);
    expect(
      rows
        .slice(1)
        .every(
          (g) =>
            g.v.program === rows[0].id &&
            g.v.status === "Scheduled" &&
            !g.v.verifier,
        ),
    ).toBe(true);
    expect(bytes(s.files[0].data).length).toBeGreaterThan(20);
  });
});
