import {documentKey} from "./identity";
import {useAuditLanguage} from "../internal-audit/language";
import { useState } from "react";
import type { Props, Doc } from "./model";

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

const key = (s: string) => s.trim().toUpperCase();
const columns = ["Nomor dokumen", "Nama dokumen", "Departemen", "Revisi"];

async function readExcel(file: File, current: Doc[], ui:(key:string)=>string) {
  const Excel = (await import("exceljs")).default;
  const book = new Excel.Workbook();
  await book.xlsx.load(await file.arrayBuffer());
  const sheet = book.worksheets[0];
  if (!sheet) throw Error("Lembar kerja kosong.");
  const headers = new Map<string, number>();
  sheet.getRow(1).eachCell((c, i) => headers.set(key(c.text), i));
  const indexes = columns.map((c,i) => headers.get(key(c)) ?? headers.get(["NUMBER","NAME","DEPARTMENT","REVISION"][i]));
  if (!indexes[0] || !indexes[1]) throw Error("Baris pertama harus memuat Nomor dokumen dan Nama dokumen.");
  const codes = new Set(current.map(d => documentKey(d.code)));
  const rows: Doc[] = [];
  sheet.eachRow((row, i) => {
    if (i === 1) return;
    const [code, title, dept, rev] = indexes.map(n => n ? row.getCell(n).text.trim() : "");
    if (!code && !title && !dept && !rev) return;
    if (!code || !title) throw Error("Nomor atau nama kosong di baris " + i);
    if (codes.has(documentKey(code))) throw Error(ui("Nomor ganda di baris")+" " + i + " • " + code);
    codes.add(documentKey(code));
    rows.push({ id: crypto.randomUUID(), code, title, dept, rev });
  });
  if (!rows.length) throw Error("Tidak ada dokumen untuk diimpor.");
  return rows;
}

async function writeExcel(docs: Doc[]) {
  const Excel = (await import("exceljs")).default;
  const book = new Excel.Workbook();
  const sheet = book.addWorksheet("Master dokumen", { views: [{state: "frozen", ySplit: 1}] });
  sheet.columns = columns.map((header,i) => ({header, width: [26,60,25,12][i], style: {numFmt:"@"}}));
  sheet.getRow(1).font = {bold: true};
  docs.forEach(d => sheet.addRow([d.code, d.title, d.dept ?? "", d.rev ?? ""]));
  download(new Blob([await book.xlsx.writeBuffer()]), "Master-dokumen.xlsx");
}

export default function Registry({w,save,select}: Props) {
  const {ui}=useAuditLanguage();
  const [draft, edit] = useState<Doc | null>(null);
  const [query, search] = useState("");
  const [preview, stage] = useState<Doc[]>([]);
  const [limit, show] = useState(50);
  const [busy, setBusy] = useState(false);
  const [error, report] = useState("");
  const filtered = w.docs.filter(d => key([d.code,d.title,d.dept].join(" ")).includes(key(query)));

  async function run(job: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    report("");
    try { await job(); }
    catch (e) { report(e instanceof Error ? e.message : "Operasi gagal. Coba lagi."); }
    finally { setBusy(false); }
  }

  async function commit(d: Doc) {
    const doc = {...d, code:d.code.trim(), title:d.title.trim()};
    if (!doc.code || !doc.title) throw Error("Isi nomor dan nama dokumen.");
    if (w.docs.some(x => x.id !== doc.id && documentKey(x.code) === documentKey(doc.code))) throw Error(ui("Nomor dokumen sudah terdaftar.")+" "+doc.code);
    const docs = doc.id ? w.docs.map(x => x.id === doc.id ? doc : x) : [{...doc,id:crypto.randomUUID()}, ...w.docs];
    await save({...w, docs});
    edit(null);
    search("");
  }

  return <section className="dm-card">
    <div className="dm-row">
      <h3>{ui("Master dokumen")} ({w.docs.length})</h3>
      <button disabled={busy || !!draft || !!preview.length} className="dm-primary" onClick={() => {report(""); edit({id:"",code:"",title:""});}}>{ui("+ Dokumen")}</button>
      <button disabled={busy} onClick={() => run(() => writeExcel(w.docs))}>{ui(w.docs.length ? "Ekspor Excel" : "Unduh templat Excel")}</button>
    </div>
    {!draft && !preview.length && <details>
      <summary>{ui("Impor Excel")}</summary>
      <p>{ui("Gunakan lembar pertama dengan kolom Nomor dokumen dan Nama dokumen. Departemen dan Revisi opsional. Ekspor hanya berisi metadata.")}</p>
      <input aria-label={ui("Impor Excel")} type="file" accept=".xlsx" disabled={busy} onChange={e => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (file) void run(async () => stage(await readExcel(file, w.docs, ui)));
      }}/>
    </details>}
    {!!preview.length && <div>
      <strong>{preview.length} {ui("dokumen baru • Pratinjau")} {Math.min(5,preview.length)} {ui("baris pertama")}</strong>
      {preview.slice(0,5).map(d => <p key={d.id}>{d.code} · {d.title}</p>)}
      <button disabled={busy} className="dm-primary" onClick={() => run(async () => {
        await save({...w,docs:[...w.docs,...preview]}); stage([]); search("");
      })}>{ui("Konfirmasi impor")}</button>
      <button disabled={busy} onClick={() => {stage([]);report("");}}>{ui("Batal")}</button>
    </div>}
    {draft && <form className="dm-row" onSubmit={e => {e.preventDefault(); void run(() => commit(draft));}}>
      {(["code","title","dept","rev"] as const).map((field,i) =>
        <label key={field}>{ui(columns[i])}{i<2 ? " *" : ""}<br/>
          <input required={i<2} disabled={busy} value={draft[field] ?? ""} onChange={e => edit({...draft,[field]:e.target.value})}/>
        </label>)}
      <label>{ui("File editable (opsional)")}<br/>
        <input type="file" disabled={busy} onChange={e => {
          const file = e.target.files?.[0];
          if (file) edit({...draft,file});
          e.target.value="";
        }}/>
      </label>
      {draft.file && <button disabled={busy} type="button" onClick={() => edit({...draft,file:undefined})}>{ui("Lepas")} {draft.file.name}</button>}
      <button disabled={busy} className="dm-primary">{ui("Simpan")}</button>
      <button type="button" disabled={busy} onClick={() => {edit(null);report("");}}>{ui("Batal")}</button>
    </form>}
    {error && <p role="alert">{error}</p>}
    <div className="dm-row">
      <input type="search" aria-label={ui("Cari dokumen")} placeholder={ui("Nomor, nama, departemen")} value={query} onChange={e => {search(e.target.value); show(50);}}/>
      <small>{filtered.length} {ui("hasil")}</small>
    </div>
    {!w.docs.length && <p>{ui("Tambahkan dokumen pertama atau impor daftar induk dari Excel.")}</p>}
    {filtered.slice(0,limit).map(d => <div className="dm-row" key={d.id}>
      <button disabled={busy || !!draft || !!preview.length} onClick={() => select(d.id)}>{d.code}</button>
      <span style={{flex:"1 1 180px", overflowWrap:"anywhere"}}>{d.title} <small>{d.dept} {d.rev && "· Rev. " + d.rev}</small></span>
      {d.file && <button onClick={() => d.file && download(d.file,d.file.name)}>{ui("Unduh file")}</button>}
      <button disabled={busy || !!draft || !!preview.length} onClick={() => {report("");edit(d);}}>{ui("Edit")}</button>
    </div>)}
    {filtered.length > limit && <button onClick={() => show(limit + 50)}>{ui("Tampilkan lagi")}</button>}
  </section>;
}
