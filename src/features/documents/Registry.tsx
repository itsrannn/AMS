import {ImportPanel} from "./ImportPanel";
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

async function writeExcel(docs: Doc[]) {
  const Excel = (await import("exceljs")).default;
  const book = new Excel.Workbook();
  const sheet = book.addWorksheet("Master dokumen", { views: [{state: "frozen", ySplit: 1}] });
  sheet.columns = [...columns,"category","status"].map((header,i) => ({header, width: [26,60,25,12,16,15][i], style: {numFmt:"@"}}));
  sheet.getRow(1).font = {bold: true};
  docs.forEach(d => sheet.addRow([d.code, d.title, d.dept ?? "", d.rev ?? "",d.category??"",d.status??"Aktif"]));
  download(new Blob([await book.xlsx.writeBuffer()]), "Master-dokumen.xlsx");
}

export default function Registry({w,save,select}: Props) {
  const {ui}=useAuditLanguage();
  const [draft, edit] = useState<Doc | null>(null);
  const [query, search] = useState("");

  const [limit, show] = useState(50);
  const [busy, setBusy] = useState(false);
  const [error, report] = useState("");
  const filtered = w.docs.filter(d => key([d.code,d.title,d.dept,d.category].join(" ")).includes(key(query)));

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
      <button disabled={busy || !!draft} className="dm-primary" onClick={() => {report(""); edit({id:"",code:"",title:""});}}>{ui("+ Dokumen")}</button>
      <button disabled={busy} onClick={() => run(() => writeExcel(w.docs))}>{ui(w.docs.length ? "Ekspor Excel" : "Unduh templat Excel")}</button>
    </div>
    {!draft && <ImportPanel w={w} save={save}/>}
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
      <button disabled={busy || !!draft} onClick={() => select(d.id)}>{d.code}</button>
      <span style={{flex:"1 1 180px", overflowWrap:"anywhere"}}>{d.title} <small>{d.category} {d.dept} {d.rev && "· Rev. " + d.rev}</small></span>
      {d.file && <button onClick={() => d.file && download(d.file,d.file.name)}>{ui("Unduh file")}</button>}
      <button disabled={busy || !!draft} onClick={() => {report("");edit(d);}}>{ui("Edit")}</button>
    </div>)}
    {filtered.length > limit && <button onClick={() => show(limit + 50)}>{ui("Tampilkan lagi")}</button>}
  </section>;
}
