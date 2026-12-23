import {Dialog} from "./Dialog";
import {useApp} from "../../app/context";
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

async function writeExcel(docs: Doc[],w:Props["w"],message:string) {
  const Excel = (await import("exceljs")).default;
  const book = new Excel.Workbook();
  const sheet = book.addWorksheet("Master dokumen", { views: [{state: "frozen", ySplit: 1}] });
  sheet.columns = ["number","name","department","revision","category","status"].map((header,i) => ({header, width: [26,60,25,12,16,15][i], style: {numFmt:"@"}}));
  sheet.getRow(1).font = {bold: true};
  sheet.getCell("C1").note="ABBR only / Singkatan saja (ENG, QAS, MRV)";
  for(const d of docs){
    const value=key(d.dept||"");
    const departments=w.departments??[];
    let found=departments.filter(x=>key(x.abbr)===value);
    if(!found.length)found=departments.filter(x=>key(x.name)===value);
    const abbr=value&&found.length===1?key(found[0].abbr):"";
    if(value&&(!abbr||departments.filter(x=>key(x.abbr)===abbr).length!==1))throw Error(message+" · "+d.code+" · "+value);
    sheet.addRow([d.code,d.title,abbr,d.rev??"",d.category??"",d.status??"Aktif"]);
  }
  download(new Blob([await book.xlsx.writeBuffer()]), "Master-dokumen.xlsx");
}

export default function Registry({w,save,select}: Props) {
  const {ui}=useAuditLanguage();
  const {t}=useApp();
  const [importing,toggle]=useState(false);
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
    if(!d.id)search("");
  }

  return <section className="dm-card">
    <div className="dm-row">
      <h3>{ui("Master dokumen")} ({w.docs.length})</h3>
      <button disabled={busy || !!draft} className="dm-primary" onClick={() => {report(""); edit({id:"",code:"",title:""});}}>{ui("+ Dokumen")}</button>
      <button disabled={busy} onClick={()=>{report("");toggle(true)}}>{t("Import Excel","Impor Excel")}</button>
      <button disabled={busy} onClick={()=>run(()=>writeExcel(w.docs,w,t("Check department ABBR in Master Data","Periksa ABBR departemen di Master Data")))}>{ui("Ekspor Excel")}</button>
    </div>
    {importing && <ImportPanel w={w} save={save} close={()=>toggle(false)} template={()=>writeExcel([],w,"")}/>}
    {draft && <Dialog title={draft.id?t("Edit document","Edit dokumen"):t("New document","Tambah dokumen")} busy={busy} close={()=>{edit(null);report("")}}>
     <form onSubmit={e => {e.preventDefault(); void run(() => commit(draft));}}>
      {(["code","title","dept","rev"] as const).map((field,i) =>
        <label key={field}>{ui(columns[i])}{i<2 ? " *" : ""}
          <input required={i<2} disabled={busy} value={draft[field] ?? ""} onChange={e => edit({...draft,[field]:e.target.value})}/>
        </label>)}
      <label>{ui("File editable (opsional)")}
        <input type="file" disabled={busy} onChange={e => {
          const file = e.target.files?.[0];
          if (file) edit({...draft,file});
          e.target.value="";
        }}/>
      </label>
      {draft.file && <button disabled={busy} type="button" onClick={() => edit({...draft,file:undefined})}>{ui("Lepas")} {draft.file.name}</button>}
      {error && <p role="alert">{error}</p>}<footer>
      <button type="button" disabled={busy} onClick={() => {edit(null);report("");}}>{ui("Batal")}</button>
      <button disabled={busy} className="dm-primary">{ui("Simpan")}</button></footer>
    </form></Dialog>}
    {!draft && error && <p role="alert">{error}</p>}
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
