import { askConfirm } from "../../app/interaction";
import {checkDocumentNumbers} from "../documents/identity";
import { useAuditLanguage } from "./language";
import { useRef, useState } from "react";
import {
  fields,
  of,
  uid,
  validate,
  type Kind,
  type Row,
  type Store,
} from "./model";
import { download } from "./files";
import type { Save } from "./Attachments";
export function MasterImport({
  s,
  kind,
  save,
}: {
  s: Store;
  kind: Kind;
  save: Save;
}) {
  const { ui } = useAuditLanguage();
  const file = useRef<HTMLInputElement>(null),
    [message, set] = useState("");
  async function workbook() {
    const { Workbook } = await import("exceljs");
    const w = new Workbook(),
      sh = w.addWorksheet("Master"),
      spec = fields[kind];
    sh.addRow(["id", ...spec.map((v) => v[0])]);
    of(s, kind).forEach((r) =>
      sh.addRow([r.id, ...spec.map(([k]) => r.v[k] || "")]),
    );
    sh.columns.forEach((c) => (c.width = 25));
    const b = await w.xlsx.writeBuffer();
    download(new Blob([new Uint8Array(b)]), kind + "-master.xlsx");
  }
  async function load(f: File) {
    try {
      if (f.size > 15 * 1024 * 1024) throw Error("Batas 15 MB");
      const { Workbook } = await import("exceljs");
      const w = new Workbook();
      await w.xlsx.load(await f.arrayBuffer());
      const sh = w.worksheets[0],
        keys = ["id", ...fields[kind].map((x) => x[0])];
      if (!sh || !keys.every((v, i) => sh.getCell(1, i + 1).text === v))
        throw Error("Gunakan header dari Ekspor master.");
      const next = { ...s, rows: [...s.rows] },
        pending: Row[] = [];
      const seen = new Set<string>();
      for (let i = 2; i <= sh.rowCount; i++) {
        const row = sh.getRow(i);
        if (!row.hasValues) continue;
        const id = row.getCell(1).text || uid(),
          existing = s.rows.find((x) => x.id === id);
        if (seen.has(id) || (existing && existing.kind !== kind))
          throw Error("ID bertabrakan pada baris " + i);
        seen.add(id);
        const item = {
          id,
          kind,
          v: Object.fromEntries(
            keys.slice(1).map((k, j) => [k, row.getCell(j + 2).text.trim()]),
          ),
        };
        pending.push(item);
        if (existing) next.rows[next.rows.indexOf(existing)] = item;
        else next.rows.push(item);
      }
      if(kind==="document") checkDocumentNumbers(s.rows,next.rows);
      pending.forEach((r) => validate(next, r));
      if (
        pending.length &&
        (await askConfirm("Terapkan " + pending.length + " baris master?"))
      ) {
        await save(next, "Impor master " + kind);
        set(pending.length + " baris tersimpan.");
      }
    } catch (e) {
      set(String(e));
    }
  }
  return (
    <div className="tools-row">
      <button onClick={() => void workbook()}>
        {ui("Ekspor master XLSX")}
      </button>
      <button onClick={() => file.current?.click()}>{ui("Impor XLSX")}</button>
      <input
        hidden
        ref={file}
        type="file"
        accept=".xlsx"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void load(f);
          e.target.value = "";
        }}
      />
      {message && <small role="status">{message}</small>}
    </div>
  );
}
