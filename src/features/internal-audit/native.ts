import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import {
  fields,
  findings,
  groups,
  lookup,
  names,
  type Row,
  type Store,
} from "./model";
import { bytes } from "./vault";

export const templateTypes = [
  "cover",
  "notice",
  "schedule",
  "summary",
  "combined",
  "divider",
  "group",
  "capa",
] as const;
export const family = (key: string) => key.split("-")[0];
export const sectionNo = (key: string) =>
  String(
    templateTypes.indexOf(family(key) as (typeof templateTypes)[number]) + 1,
  ).padStart(2, "0");
export function activeMaster(s: Store, key: string) {
  return s.rows.find(
    (r) =>
      r.kind === "template" &&
      r.v.section === sectionNo(key) &&
      r.v.status === "Aktif" &&
      r.v.nativeFile,
  );
}
export const nativeFile = (s: Store, r?: Row) =>
  s.files.find((a) => r && a.id === r.v.nativeFile);
export const dateID = (value: string) =>
  value && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Intl.DateTimeFormat("id-ID", {
        dateStyle: "long",
        timeZone: "UTC",
      }).format(new Date(value + "T12:00:00Z"))
    : value;
export function bindings(s: Store, p: Row, key: string) {
  const v: Record<string, string> = {};
  const gs = groups(s, p.id),
    fs = gs.flatMap((g) => findings(s, g.id));
  function row(prefix: string, r?: Row) {
    if (!r) return;
    fields[r.kind].forEach(([k, , type]) => {
      const raw = r.v[k] || "";
      v[prefix + "." + k] = type?.includes("@")
        ? names(s, raw)
        : type === "date"
          ? dateID(raw)
          : raw;
    });
  }
  row("program", p);
  row("plant", lookup(s, p.v.plant));
  v["program.period"] = [dateID(p.v.start), dateID(p.v.end)]
    .filter(Boolean)
    .join(" – ");
  v["program.company"] = lookup(s, p.v.plant)?.v.company || s.company;
  const finding = fs.find((f) => "capa-" + f.id === key);
  const group = gs.find(
    (g) => "group-" + g.id === key || g.id === finding?.v.group,
  );
  row("group", group);
  row("finding", finding);
  const counts = (prefix: string, items: Row[]) => {
    for (const [name, cl] of [
      ["ncr", "NCR"],
      ["observation", "Observation"],
    ]) {
      const a = items.filter((f) => f.v.class === cl),
        closed = a.filter((f) => f.v.status === "Closed").length;
      v[prefix + "." + name] = String(a.length);
      v[prefix + "." + name + "Closed"] = String(closed);
      v[prefix + "." + name + "Open"] = String(a.length - closed);
      v[prefix + "." + name + "Status"] =
        a.length === closed ? "Closed" : "Open";
    }
  };
  counts("total", fs);
  gs.forEach((g, i) => {
    const pre = "groups." + (i + 1),
      ff = findings(s, g.id);
    row(pre, g);
    counts(pre, ff);
    for (const k of [
      "name",
      "cause",
      "correction",
      "action",
      "closed",
      "target",
    ])
      v[pre + ".findings." + k] =
        ff.map((f) => f.v.seq + ". " + (f.v[k] || "")).join("\n") ||
        (g.v.status === "Completed" ? "No Finding" : "—");
    for (const [label, cl] of [
      ["ncr", "NCR"],
      ["observation", "Observation"],
    ])
      v[pre + ".findings." + label] =
        ff
          .filter((f) => f.v.class === cl)
          .map((f) => f.v.seq + ". " + f.v.name)
          .join("\n") || (g.v.status === "Completed" ? "No Finding" : "—");
  });
  if (group) {
    const ff = findings(s, group.id);
    for (const k of ["name", "cause", "correction", "action", "target"])
      v["findings." + k] =
        ff.map((f) => f.v.seq + ". " + (f.v[k] || "")).join("\n") ||
        (group.v.status === "Completed" ? "No Finding" : "—");
    for (const [label, cl] of [
      ["ncr", "NCR"],
      ["observation", "Observation"],
    ])
      v["findings." + label] =
        ff
          .filter((f) => f.v.class === cl)
          .map((f) => f.v.seq + ". " + f.v.name)
          .join("\n") || (group.v.status === "Completed" ? "No Finding" : "—");
  }
  return v;
}
const marker = /\{\{([A-Za-z][A-Za-z.0-9]*)\}\}/g;
const parts = (name: string) =>
  /^(word\/(document|header\d+|footer\d+)|xl\/(sharedStrings|worksheets\/sheet\d+))\.xml$/.test(
    name,
  );
const xmlText = (v: string) =>
  v
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
function known(k: string) {
  if (["program.period", "program.company"].includes(k)) return true;
  if (/^(total|groups\.\d+)\.(ncr|observation)(Closed|Open|Status)?$/.test(k))
    return true;
  if (
    /^(groups\.\d+\.)?findings\.(name|cause|action|correction|target|closed|ncr|observation)$/.test(
      k,
    )
  )
    return true;
  const normalized = k.replace(/^groups\.\d+\./, "group.");
  const [owner, field, ...rest] = normalized.split(".");
  return (
    !rest.length &&
    ["plant", "program", "finding", "group"].includes(owner) &&
    fields[owner as Row["kind"]].some(([f]) => f === field)
  );
}
export function inspectMaster(data: Uint8Array) {
  const zip = unzipSync(data),
    keys = new Set<string>();
  if (!zip["word/document.xml"] && !zip["xl/workbook.xml"])
    throw Error("Invalid Office master");
  for (const [k, raw] of Object.entries(zip)) {
    if (/vbaProject|embeddings\/|externalLinks\/|activeX\//i.test(k))
      throw Error("Embedded objects or macros are not supported");
    if (
      k.endsWith(".rels") &&
      /TargetMode=["']External["']/i.test(strFromU8(raw))
    )
      throw Error("External links are not supported");
    if (parts(k))
      for (const m of strFromU8(raw).matchAll(marker)) {
        if (!known(m[1])) throw Error("Unknown mapping: " + m[1]);
        keys.add(m[1]);
      }
  }
  if (!keys.size) throw Error("No mapped fields");
  return [...keys];
}
export function fillMaster(s: Store, p: Row, key: string) {
  const master = activeMaster(s, key),
    file = nativeFile(s, master);
  if (!file) throw Error("Import and activate a mapped master first");
  if (file.mime === "application/pdf")
    return { ext: "pdf", data: bytes(file.data) };
  const zip = unzipSync(bytes(file.data)),
    vals = bindings(s, p, key);
  const slots = Array.from(
    (master?.v.mapping || "").matchAll(/groups\.(\d+)\./g),
    (m) => Number(m[1]),
  );
  if (slots.length && groups(s, p.id).length > Math.max(...slots))
    throw Error("The program exceeds the mapped template rows");
  for (const [k, raw] of Object.entries(zip))
    if (parts(k)) {
      const old = strFromU8(raw);
      const numeric = k.startsWith("xl/worksheets/")
        ? old.replace(
            /<c ([^>]*?)t="inlineStr"([^>]*)><is><t>\{\{(groups\.\d+\.(?:ncr|observation)(?:Open|Closed)?)\}\}<\/t><\/is><\/c>/g,
            (_, before: string, after: string, name: string) =>
              "<c " +
              before +
              't="n"' +
              after +
              "><v>" +
              (vals[name] || "0") +
              "</v></c>",
          )
        : old;
      const next = numeric.replace(marker, (_, name: string) =>
        xmlText(vals[name] || ""),
      );
      if (next !== old) zip[k] = strToU8(next);
    }
  return {
    ext: file.name.toLowerCase().endsWith(".xlsx") ? "xlsx" : "docx",
    data: zipSync(zip),
  };
}
export function demonstration(p: Row) {
  return p.v.outputMode === "synthetic-demo";
}
export function rendered(s: Store, p: Row, key: string, hash: string) {
  return s.files.find(
    (a) =>
      a.owner === p.id &&
      a.category === "native-pdf:" + key &&
      a.source === hash,
  );
}
