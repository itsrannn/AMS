import type { Input } from "./changes";
export const keys = [
  "number",
  "revision",
  "date",
  "status",
  "pic",
  "progress",
  "updated",
  "department",
  "requester",
  "target",
  "uploaded",
  "announced",
  "notes",
  "source",
  "title",
] as const;
const patterns = [
  /^(nomor|no\.?|kode) dokumen|^document$|document (number|no)|^number$/i,
  /rev/i,
  /tanggal (pengajuan|permohonan)|submission date|^date$|^tanggal$/i,
  /^status|^upload$/i,
  /^pic/i,
  /^remarks|^progres|^latest progress/i,
  /^latest date|^last update|^tanggal update/i,
  /^dept|^depart/i,
  /^pengaju$|^requester/i,
  /^target|^due date/i,
  /^tanggal upload|^upload date/i,
  /^announced/i,
  /^keterangan|^notes/i,
  /^no sumber/i,
  /^nama dokumen|^document title/i,
];
export const detect = (header: string[]) =>
  patterns.map((re) => header.findIndex((v) => re.test(v)));
export function parseRows(grid: string[][], header: number, columns: number[]) {
  const used = columns.filter((x) => x >= 0);
  const valid =
    columns[0] >= 0 &&
    columns[3] >= 0 &&
    (columns[2] >= 0 || columns[6] >= 0) &&
    used.length === new Set(used).size;
  const inputs: Input[] = valid
    ? grid
        .slice(header + 1)
        .map((values, i) => {
          const fields = Object.fromEntries(
            keys.map((k, j) => [k, values[columns[j]] || ""]),
          ) as Record<(typeof keys)[number], string>;
          return { ...fields, line: i + header + 2 };
        })
        .filter((r) => r.number !== "")
    : [];
  return { valid, inputs };
}
