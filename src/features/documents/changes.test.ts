import { it, expect } from "vitest";
import { preview } from "./changes";
import type { Row } from "../internal-audit/model";
const rows: Row[] = [
  { id: "1", kind: "document", v: { number: "WI-01", revision: "09" } },
];
const input = {
  number: "wi-01;missing",
  revision: "",
  status: "Belum diupload",
  line: 2,
  date: "31/01/2026",
};
it("matches a registry key, increments only pending items and keeps the latest date", () => {
  const r = preview(
    rows,
    [],
    [input, { ...input, number: "WI-01", date: "2026-02-01" }],
  );
  expect(r.issues).toHaveLength(1);
  expect(r.ready).toEqual([
    {
      id: "1",
      revision: "10",
      date: "2026-02-01",
      code: "WI-01",
      status: input.status,
      history: [{ date: "2026-01-31", status: input.status }],
    },
  ]);
  expect(rows[0].v.revision).toBe("09");
  expect(preview(rows, r.next, [input]).ready).toHaveLength(0);
});
it("retains uploaded revision and flags ambiguous revisions", () => {
  expect(
    preview(rows, [], [{ ...input, status: "Uploaded" }]).ready[0].revision,
  ).toBe("09");
  expect(preview(rows, [], [{ ...input, status: "?" }]).ready).toHaveLength(0);
});
it("tracks PIC changes by update date without inventing a submission date", () => {
  const a = {
    ...input,
    number: "WI-01",
    date: "",
    updated: "2026-01-15",
    pic: "A",
    progress: "Review",
    status: "Outstanding User",
  };
  const b = {
    ...a,
    revision: "10",
    updated: "2026-01-17",
    status: "Close",
    pic: "B",
    progress: "Uploaded",
  };
  const r = preview(rows, [], [b, a]);
  expect(r.ready[0]).toMatchObject({
    date: "",
    pic: "B",
    history: [{ pic: "A", progress: "Review" }],
  });
  expect(preview(rows, r.next, [a, b]).ready).toHaveLength(0);
  expect(preview(rows, r.next, [{ ...b, pic: "C" }]).issues).toHaveLength(1);
  expect(
    preview(rows, [], [{ ...a, updated: "31/02/2026" }]).ready,
  ).toHaveLength(0);
});
import { detect, parseRows } from "./columns";
it("maps submission and last update separately and preserves leading zeros", () => {
  const header = [
    "Nomor Dokumen",
    "Revisi",
    "PIC",
    "Status",
    "Progress Terakhir",
    "Tanggal Update Terakhir",
    "Tanggal Pengajuan",
    "Tanggal Upload",
  ];
  const grid = [
    header,
    ["WI-01", "03", "A", "Close", "Done", "2026-01-07", "", "2026-01-07"],
  ];
  const { inputs, valid } = parseRows(grid, 0, detect(header));
  expect(valid).toBe(true);
  expect(preview(rows, [], inputs).ready[0]).toMatchObject({
    revision: "03",
    date: "",
    updated: "2026-01-07",
    progress: "Done",
    pic: "A",
    uploaded: "2026-01-07",
  });
});
