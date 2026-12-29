import {infer,defaults} from "./batch";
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

export default function Registry({w,save,select,readOnly=false}: Props & {readOnly?:boolean}) {
  const {ui}=useAuditLanguage();
  const {t}=useApp();
  const [importing,toggle]=useState(false);
  const [draft, edit] = useState<Doc | null>(null);
  const [query, search] = useState("");
  const [level,setLevel]=useState("all")
  const verified=new Set(w.checked)
  const connected=new Set(w.links.flatMap(l=>[l.from,l.to]))
  const state=(id:string)=>verified.has(id)?"verified":connected.has(id)?"partial":"none"
  const labels={verified:t("Verified","Terverifikasi"),partial:t("Partial","Sebagian"),none:t("Not reviewed","Belum diperiksa")}

  const [preview,review]=useState(false);
  const types=w.types??defaults;
  const departments=w.departments??[];
  const changes=new Map<string,string>();
  for(const d of w.docs){
    if(d.dept?.trim())continue;
    const {dept}=infer(d.code,w);
    if(dept)changes.set(d.id,dept);
  }
  const [limit, show] = useState(50);
  const [busy, setBusy] = useState(false);
  const [error, report] = useState("");
  const filtered = w.docs.filter(d => (level==="all"||state(d.id)===level)&&key([d.code,d.title,d.dept,d.category].join(" ")).replace(/[-_./\s]/g,"").includes(key(query).replace(/[-_./\s]/g,"")));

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
    doc.dept=key(doc.dept||"");
    if(doc.dept && w.docs.find(x=>x.id===doc.id)?.dept!==d.dept &&
       departments.filter(x=>key(x.abbr)===doc.dept).length!==1)
      throw Error(t("Choose a unique ABBR from the list","Pilih ABBR unik dari daftar"));
    if (!doc.code || !doc.title) throw Error("Isi nomor dan nama dokumen.");
    if (w.docs.some(x => x.id !== doc.id && documentKey(x.code) === documentKey(doc.code))) throw Error(ui("Nomor dokumen sudah terdaftar.")+" "+doc.code);
    const docs = doc.id ? w.docs.map(x => x.id === doc.id ? doc : x) : [{...doc,id:crypto.randomUUID()}, ...w.docs];
    await save({...w, docs});
    edit(null);
    if(!d.id)search("");
  }

  return <section className="dm-card studio-reg">
    <div className="dm-row">
      <h3>{ui("Master dokumen")} ({w.docs.length})</h3>
      {!readOnly&&<><button disabled={busy || !!draft} className="dm-primary" onClick={() => {report(""); edit({id:"",code:"",title:""});}}>{ui("+ Dokumen")}</button>
      <button disabled={busy} onClick={()=>{report("");toggle(true)}}>{t("Import Excel","Impor Excel")}</button>
      <button disabled={busy} onClick={()=>run(()=>writeExcel(w.docs,w,t("Check department ABBR in Master Data","Periksa ABBR departemen di Master Data")))}>{ui("Ekspor Excel")}</button></>}
    </div>
    {!readOnly&&!!changes.size&&<div><button disabled={busy} onClick={()=>{report("");review(true)}}>{t("Fill missing departments","Isi departemen kosong")} ({changes.size})</button></div>}
    {preview&&<Dialog busy={busy} title={t("Department preview","Pratinjau departemen")} close={()=>{review(false);report("")}}>
      <form onSubmit={e=>{e.preventDefault();void run(async()=>{
        await save({...w,docs:w.docs.map(d=>changes.has(d.id)?{...d,dept:changes.get(d.id)}:d)});
        review(false);
      })}}>
      <small>{t("Only empty departments with a unique match will change.","Hanya departemen kosong dengan satu kecocokan yang akan diisi.")}</small>
      <div className="dm-options">{w.docs.filter(d=>changes.has(d.id)).map(d=><p key={d.id}>{d.code} · {changes.get(d.id)} — {departments.find(x=>key(x.abbr)===changes.get(d.id))?.name}</p>)}</div>
      {error&&<p role="alert">{error}</p>}
      <footer><button type="button" disabled={busy} onClick={()=>{review(false);report("")}}>{ui("Batal")}</button><button className="dm-primary" disabled={busy}>{ui("Simpan")} ({changes.size})</button></footer>
      </form>
    </Dialog>}
    {importing && <ImportPanel w={w} save={save} close={()=>toggle(false)} template={()=>writeExcel([],w,"")}/>}
    {draft && <Dialog title={draft.id?t("Edit document","Edit dokumen"):t("New document","Tambah dokumen")} busy={busy} close={()=>{edit(null);report("")}}>
     <form onSubmit={e => {e.preventDefault(); void run(() => commit(draft));}}>
      {(["code","title"] as const).map((field,i) =>
        <label key={field}>{ui(columns[i])}{i<2 ? " *" : ""}
          <input required={i<2} disabled={busy} value={draft[field] ?? ""} onChange={e => edit({...draft,[field]:e.target.value,...(field==="code"?infer(e.target.value,w):{})})}/>
        </label>)}
      <label>{t("Document type","Jenis dokumen")}
       <select disabled={busy} value={draft.category||""} onChange={e=>edit({...draft,category:e.target.value})}>
       <option value="">—</option>
       {draft.category&&!types.some(x=>x.code===draft.category)&&<option>{draft.category}</option>}
       {types.filter(x=>x.active||x.code===draft.category).map(x=><option key={x.code} value={x.code}>{x.code} — {x.name}</option>)}
       </select>
      </label>
      <label>{ui("Departemen")}
       <input disabled={busy} list="dm-departments" autoComplete="off" placeholder={t("Search ABBR or name","Cari ABBR atau nama")} value={draft.dept||""} onChange={e=>edit({...draft,dept:e.target.value})}/>
       <datalist id="dm-departments">{departments.filter(d=>d.abbr).map(d=><option key={d.id} value={d.abbr} label={d.name}/>)}</datalist>
       <small>{departments.find(d=>d.abbr&&key(d.abbr)===key(draft.dept||""))?.name|| (draft.code.split("-").length>=3?t("No match. Select manually or leave blank.","Tidak ada kecocokan. Pilih manual atau kosongkan."):"")}</small>
      </label>
      <label>{ui("Revisi")}<input disabled={busy} value={draft.rev||""} onChange={e=>edit({...draft,rev:e.target.value})}/></label>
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
    {!draft && !preview && error && <p role="alert">{error}</p>}
    <div className="dm-row">
      <input type="search" aria-label={ui("Cari dokumen")} placeholder={ui("Nomor, nama, departemen")} value={query} onChange={e => {search(e.target.value); show(50);}}/>
      <select aria-label={t("Mapping status","Status pemetaan")} value={level} onChange={e=>{setLevel(e.target.value);show(50)}}><option value="all">{t("All mapping states","Semua status pemetaan")}</option>{Object.entries(labels).map(([k,l])=><option value={k} key={k}>{l}</option>)}</select>
      <small>{filtered.length} {ui("hasil")}</small>
    </div>
    {!w.docs.length && <p>{readOnly?t("No active documents","Tidak ada dokumen aktif"):ui("Tambahkan dokumen pertama atau impor daftar induk dari Excel.")}</p>}
    {!filtered.length&&w.docs.length>0&&<p>{t("No matching documents.","Dokumen tidak ditemukan.")}</p>}
    <div className="studio-records">
    {!!filtered.length&&<div className="studio-record studio-cols"><span>{t("Number","Nomor")}</span><span>{t("Document title","Judul dokumen")}</span><span>Dept.</span><span>Rev.</span><span>{t("Mapping","Pemetaan")}</span><span/></div>}
    {filtered.slice(0,limit).map(d => <div className="studio-record" key={d.id}>
      <button disabled={busy || !!draft} onClick={() => select(d.id)}>{d.code}</button>
      <span>{d.title}</span><span>{d.dept||"—"}</span><span><i>Rev. </i>{d.rev||"—"}</span><span data-map={state(d.id)}>{labels[state(d.id)]}</span><div>
      {!readOnly&&d.file && <button onClick={() => d.file && download(d.file,d.file.name)}>{ui("Unduh file")}</button>}
      {!readOnly&&<button disabled={busy || !!draft} onClick={() => {report("");edit({...d,category:d.category||infer(d.code,w).category,dept:d.dept||infer(d.code,w).dept});}}>{ui("Edit")}</button>}
    </div></div>)}
    </div>
    {filtered.length > limit && <button onClick={() => show(limit + 50)}>{ui("Tampilkan lagi")}</button>}
  </section>;
}
