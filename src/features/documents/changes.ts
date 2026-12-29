import { documentKey } from "./identity";
import type { Row } from "../internal-audit/model";
type Fields = {
  pic?: string;
  progress?: string;
  updated?: string;
  department?: string;
  requester?: string;
  target?: string;
  uploaded?: string;
  announced?: string;
  notes?: string;
  source?: string;
  title?: string;
};
type Entry = Fields & { date: string; status: string };
export type Change = Entry & {
  id: string;
  code: string;
  revision: string;
  history?: Entry[];
};
export type Input = Entry & { number: string; revision: string; line: number };
export function normalizedDate(raw: string) {
  const s = raw.trim();
  const m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(s);
  const d = m
    ? [m[3], m[2].padStart(2, "0"), m[1].padStart(2, "0")].join("-")
    : s;
  return /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    Number.isFinite(Date.parse(d)) &&
    new Date(d).toISOString().slice(0, 10) === d
    ? d
    : "";
}
export const latest = (c: Entry) => c.updated || c.date;
export const closed = (s: string) =>
  /^(closed?|deleted|dihapus|sudah dihapus|uploaded|sudah (di[- ]?upload|diunggah)|telah di-upload)$/i.test(
    s.trim(),
  );
export const days = (a: string, b: string) =>
  a && b ? Math.round((Date.parse(b) - Date.parse(a)) / 86400000) : null;
export function appendChange(c: Change, update: Entry): Change {
  const { history = [], id, code, revision, ...before } = c;
  return {
    id,
    code,
    revision,
    ...before,
    ...update,
    history: [...history, before],
  };
}
export function preview(rows: Row[], history: Change[], input: Input[]) {
  const registry = new Map<string, Row | null>();
  for (const r of rows.filter((r) => r.kind === "document")) {
    const k = documentKey(r.v.number);
    registry.set(k, registry.has(k) ? null : r);
  }
  const key = (c: Change) => JSON.stringify([c.id, c.revision.toUpperCase()]);
  const stored = new Map(history.map((c) => [key(c), c]));
  const ready = new Map<string, Change>();
  const issues: { line: number; code: string; reason: string }[] = [];
  let skipped = 0;
  for (const row of [...input].sort((a, b) =>
    normalizedDate(latest(a)).localeCompare(normalizedDate(latest(b))),
  )) {
    const date = normalizedDate(row.date);
    for (const code of row.number
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean)) {
      const doc = registry.get(documentKey(code));
      const status = row.status.trim().toLowerCase();
      const removed = /^(sudah dihapus|dihapus|deleted)$/.test(status);
      const current = doc?.v.revision?.trim() || "";
      let revision = row.revision.trim();
      if (!revision) {
        if (closed(status)) revision = current;
        else if (
          /^(outstanding user|in review|pending upload|not uploaded|belum (di[- ]?)?upload|belum diunggah)$/.test(
            status,
          ) &&
          /^\d{1,10}$/.test(current)
        )
          revision = String(Number(current) + 1).padStart(current.length, "0");
      }
      const updated = normalizedDate(row.updated || "");
      const invalid =
        [row.date, row.updated, row.target, row.uploaded].some(
          (x) => x && !normalizedDate(x),
        ) ||
        !(date || updated) ||
        (date && updated && updated < date);
      if (!doc || invalid || !revision || !status) {
        issues.push({
          line: row.line,
          code,
          reason: !doc ? "registry" : invalid ? "date" : "revision/status",
        });
        continue;
      }
      const c: Change = {
        id: doc.id,
        code: doc.v.number,
        revision,
        date,
        status: removed ? "Deleted" : row.status.trim(),
      };
      for (const field of [
        "pic",
        "department",
        "requester",
        "progress",
        "notes",
        "source",
        "announced",
        "title",
      ] as const)
        if (row[field]) c[field] = row[field];
      for (const field of ["updated", "target", "uploaded"] as const)
        if (row[field]) c[field] = normalizedDate(row[field]);
      const k = key(c),
        previous = ready.get(k) ?? stored.get(k);
      if (previous) {
        if (latest(previous) >= latest(c)) {
          if (
            latest(previous) === latest(c) &&
            Object.entries(c).some(
              ([f, v]) => v && v !== previous[f as keyof Change],
            )
          )
            issues.push({ line: row.line, code, reason: "status / conflict" });
          else skipped++;
          continue;
        }
        if (!c.date) c.date = previous.date;
        if (!c.updated && previous.updated) c.updated = date;
        if (c.date > latest(c)) {
          issues.push({ line: row.line, code, reason: "date" });
          continue;
        }
        ready.set(k, appendChange(previous, c));
      } else ready.set(k, c);
    }
  }
  return {
    ready: [...ready.values()],
    issues,
    skipped,
    next: [
      ...history.filter((c) => !ready.has(key(c))),
      ...ready.values(),
    ].sort((a, b) => latest(b).localeCompare(latest(a))),
  };
}
