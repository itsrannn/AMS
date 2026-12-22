import type { Workbook } from "exceljs";
import type { Doc, Category, Workspace } from "./model";
import { documentKey } from "./identity";
export const defaults: Category[] = [
  ["FR", "Formulir"],
  ["MP", "Mapping"],
  ["IPR", "Prosedur Integrasi"],
  ["WI", "Instruksi Kerja"],
  ["IM", "Integrasi Manual", "MRV"],
  ["IFR", "Formulir Integrasi", "MRV"],
  ["FC", "Flow Chart", "PRO"],
  ["PL", "Rencana Mutu", "PRO"],
  ["PP", "Parameter Proses", "PRO"],
  ["SP", "Standard Packing", "PRO"],
  ["FOP", "OPRP Table Plan", "QAS"],
  ["FT", "HACCP Table Plan", "QAS"],
  ["MS", "Spesifikasi Material", "QAS"],
  ["PS", "Spesifikasi Produk", "QAS"],
  ["TAC", "TACCP Table Plan", "QAS"],
  ["FH", "Hazard Analysis Worksheet", "QAS"],
  ["VTP", "VACCP Table Plan", "QAS"],
  ["FMT", "Deskripsi Material Kontak Produk", "QAS"],
  ["TS", "Technical Data Sheet", "QAS"],
  ["BL", "Blank Layout", "PND"],
  ["IP", "Spesifikasi Produk Internal", "PND"],
  ["JD", "Job Description", "HRD"],
  ["MD", "Material Safety Data Sheet", "PCH"],
  ["FG", "Food Grade Lubricant", "ENG"],
  ["PM", "Preventive Maintenance Standard", "ENG"],
].map(([code, name, dept = ""]) => ({
  code,
  name,
  dept,
  group: "",
  active: true,
}));
export const upper = (s = "") => s.trim().toUpperCase();
const aliases = [
  "NUMBER|DOCUMENT NUMBER|NOMOR DOKUMEN|NO DOKUMEN|KODE DOKUMEN",
  "NAME|TITLE|DOCUMENT TITLE|NAMA DOKUMEN|JUDUL DOKUMEN",
  "DEPARTMENT|DEPT|ABBR|DEPARTEMEN",
  "REVISION|REV|REVISI",
  "CATEGORY|TYPE|KATEGORI|JENIS",
  "STATUS|DOCUMENT STATUS",
];
export type Sheet = {
  file: string;
  name: string;
  enabled: boolean;
  dept: string;
  type: string;
  header: number;
  rows: { line: number; doc: Doc }[];
};
export function parse(
  book: Workbook,
  file: string,
  types: Category[],
): Sheet[] {
  return book.worksheets.map((sheet) => {
    const rows: Sheet["rows"] = [];
    let header = 0,
      cols: number[] = [];
    sheet.eachRow((r, line) => {
      if (!header) {
        const names = new Map<string, number>();
        r.eachCell((c, i) =>
          names.set(upper(c.text).replace(/\./g, "").replace(/\s+/g, " "), i),
        );
        cols = aliases.map(
          (a) =>
            a
              .split("|")
              .map((n) => names.get(n))
              .find(Boolean) || 0,
        );
        if (cols[0] && cols[1]) header = line;
        return;
      }
      const [code, title, dept, rev, category, status] = cols.map((i, j) => {
        if (!i) return "";
        const c = r.getCell(i);
        if (j === 3 && typeof c.value === "number" && /^0+$/.test(c.numFmt))
          return String(c.value).padStart(c.numFmt.length, "0");
        return c.text.trim();
      });
      if (code || title || dept || rev || category)
        rows.push({
          line,
          doc: {
            id: crypto.randomUUID(),
            code,
            title,
            dept,
            rev,
            category,
            status,
          },
        });
    });
    const stem = upper(
      file.replace(/\.xlsx$/i, "").replace(/^\s*\d+\s*[-_. ]+/, ""),
    );
    return {
      file,
      name: sheet.name,
      rows,
      header,
      enabled: !!header && !!rows.length && sheet.state === "visible",
      dept:
        /^[A-Z]{2,5}$/.test(stem) && !types.some((t) => t.code === stem)
          ? stem
          : "",
      type: types.find((t) => t.code === upper(sheet.name))?.code || "",
    };
  });
}
type T = (en: string, id: string) => string;
export function preview(
  w: Workspace,
  sheets: Sheet[],
  types: Category[],
  t: T,
) {
  const seen = new Set(w.docs.map((x) => documentKey(x.code))),
    docs: Doc[] = [],
    issues: string[] = [];
  const catalog = new Map(types.map((x) => [x.code, x]));
  for (const s of sheets)
    if (s.enabled)
      for (const { line, doc } of s.rows) {
        const key = documentKey(doc.code),
          [prefix, owner, num] = key.split("-");
        const warn = (why: string) =>
          issues.push([s.file, s.name, line, doc.code, why].join(" · "));
        if (!key || !doc.title) {
          warn(t("Missing number or title", "Nomor atau judul kosong"));
          continue;
        }
        if (seen.has(key)) {
          warn(t("Duplicate", "Duplikat"));
          continue;
        }
        const input = upper(doc.dept) || upper(s.dept);
        const depts = w.departments ?? [];
        let matches = input ? depts.filter((x) => upper(x.abbr) === input) : [];
        if (input && !matches.length)
          matches = depts.filter((x) => upper(x.name) === input);
        const dept =
          matches.length === 1 ? matches[0].abbr || matches[0].name : input;
        const category =
          upper(doc.category) || s.type || (catalog.has(prefix) ? prefix : "");
        const type = catalog.get(category);
        if (
          (category && (!type || !type.active)) ||
          (s.type && category !== s.type) ||
          (catalog.has(prefix) && category !== prefix) ||
          (dept && type?.dept && upper(dept) !== type.dept) ||
          (num && dept && upper(dept) !== owner && catalog.has(prefix)) ||
          matches.length > 1
        ) {
          warn(t("Check type or department", "Periksa jenis atau departemen"));
          continue;
        }
        const status = upper(doc.status);
        if (status && !["ACTIVE", "AKTIF", "OBSOLETE"].includes(status)) {
          warn(t("Invalid status", "Status tidak valid"));
          continue;
        }
        if (input && !matches.length)
          warn(
            t("Unlinked ABBR · accepted", "ABBR belum terhubung · diterima"),
          );
        seen.add(key);
        docs.push({
          ...doc,
          dept,
          category,
          status: status === "OBSOLETE" ? "Obsolete" : "Aktif",
        });
      }
  return {
    docs,
    issues,
    skipped:
      sheets.reduce((n, s) => n + (s.enabled ? s.rows.length : 0), 0) -
      docs.length,
  };
}
