import {currentSpace} from "../internal-audit/vault"
import {useState} from "react"
import {useApp} from "../../app/context"
import {commit,cloudLogout,useAuditStore} from "../internal-audit/session"
import {team} from "../internal-audit/CloudPanel"
import {preview,type Input} from "./changes"
import "../patrol/patrol.css"
const keys=["number","revision","date","status"] as const
const patterns=[/^(nomor|no\.?|kode) dokumen|document (number|no)|^number$/i,/rev/i,/tanggal (pengajuan|permohonan)|submission date|^date$|^tanggal$/i,/status|upload/i]
export default function Tracker(){
 const {t}=useApp(),s=useAuditStore()
 const [grid,load]=useState<string[][]>([]),[header,row]=useState(0),[columns,map]=useState<number[]>([])
 const [busy,wait]=useState(false),[message,tell]=useState(""),[q,search]=useState("")
 const labels=[t("Document number","Nomor dokumen"),t("Revision","Revisi"),t("Submission date","Tanggal pengajuan"),"Status"]
 const allowed=!!cloudLogout&&!!team&&team.role!=="viewer"
 if(!cloudLogout&&currentSpace()==="demo:Demo Factory"){
  const samples=[
   ["FR-ENG-100","03",t("Pending upload","Menunggu unggah"),t("Add inspection time","Tambahkan jam pemeriksaan")],
   ["WI-PRO-041","02",t("In review","Dalam tinjauan"),t("Verify tool count at shift change","Verifikasi jumlah alat saat pergantian sif")],
   ["WI-QAS-031","02",t("Uploaded","Sudah diunggah"),t("Update seam inspection steps","Pembaruan langkah pemeriksaan sambungan")],
   ["FR-PRO-120","00",t("Uploaded","Sudah diunggah"),t("First article approval","Persetujuan produk pertama")]
  ]
  const matches=samples.filter(r=>r.join(" ").toLowerCase().includes(q.trim().toLowerCase()))
  return <div className="pt"><div className="pt-card">
   <h2>{t("Sample requests · Read only","Contoh pengajuan · Hanya baca")}</h2>
   <label>{t("Search requests","Cari pengajuan")}<input type="search" value={q} onChange={e=>search(e.target.value)}/></label>
   {matches.map(([number,rev,status,reason])=><div key={number} className="pt-line"><span><strong>{number} · Rev. {rev}</strong><small>{reason}</small></span><span>{status}</span></div>)}
   {!matches.length&&<p>{t("No matches","Tidak ada hasil")}</p>}
  </div></div>
 }
 if(!s||!allowed)return <div className="panel panel-pad">{t("Sign in as an admin or owner to use your live registry. Demo data is excluded.","Masuk sebagai admin atau owner untuk menggunakan master dokumen aktif. Data demo tidak digunakan.")} <a href="#/login">{t("Sign in","Masuk")}</a></div>
 function setup(data:string[][],h:number){
  load(data);row(h);map(patterns.map(re=>data[h].findIndex(v=>re.test(v))))
 }
 async function read(file:File){
  wait(true);tell("");load([])
  try{
   const Excel=await import("exceljs")
   const workbook=new Excel.Workbook()
   await workbook.xlsx.load(await file.arrayBuffer())
   const sheet=workbook.getWorksheet("Document")
   if(!sheet||!sheet.rowCount||sheet.rowCount>50000||sheet.columnCount>250)throw Error()
   const data=Array.from({length:sheet.rowCount},(_,i)=>Array.from({length:sheet.columnCount},(_,j)=>{
    const cell=sheet.getCell(i+1,j+1)
    if(cell.value instanceof Date)return cell.value.toISOString().slice(0,10)
    if(typeof cell.value==="number"&&/^0+$/.test(cell.numFmt||""))return cell.text.padStart(cell.numFmt.length,"0")
    return cell.text.trim()
   }))
   setup(data,Math.max(0,data.findIndex(r=>r.some(v=>patterns[0].test(v)))))
  }catch{tell(t("Check the .xlsx file and Document sheet (up to 50,000 rows and 250 columns).","Periksa file .xlsx dan sheet Document (maksimal 50.000 baris dan 250 kolom)."))}
  finally{wait(false)}
 }
 const valid=grid.length>0&&columns.every((v,i)=>i===1||v>=0)&&new Set(columns).size===4
 const inputs:Input[]=valid?grid.slice(header+1).map((values,i)=>{
  const [number,revision,date,status]=columns.map(c=>values[c]||"")
  return {number,revision,date,status,line:i+header+2}
 }).filter(r=>r.number!==""):[]
 const result=preview(s.rows,s.changes??[],inputs)
 const records=(grid.length?result.ready:s.changes??[]).filter(c=>c.code.toLowerCase().includes(q.toLowerCase()))
 return <div className="pt"><div className="pt-card">
 <label>{t("Import .xlsx · Document sheet","Impor .xlsx · Sheet Document")}<input type="file" disabled={busy} accept=".xlsx" onChange={e=>{const file=e.target.files?.[0];if(file)void read(file);e.target.value="";search("")}}/></label>
 <small>{t("Only the change history is updated. Registry revisions stay unchanged.","Hanya riwayat pengajuan yang diperbarui. Revisi master tetap.")}</small>
 {message&&<p role="status">{message}</p>}
 {grid.length>0&&<>
 <label>{t("Header row","Baris judul")}<input type="number" min={1} max={grid.length} value={header+1} onChange={e=>{const x=Number(e.target.value)-1;if(grid[x])setup(grid,x)}}/></label>
 <div className="pt-grid">{keys.map((k,i)=><label key={k}>{labels[i]}<select value={columns[i]} onChange={e=>map(columns.map((c,j)=>i===j?Number(e.target.value):c))}><option value={-1}>—</option>{grid[header].map((v,j)=><option value={j} key={j}>{j+1} · {v}</option>)}</select></label>)}</div>
 {!valid?<p>{t("Choose distinct columns. Revision is optional.","Pilih kolom berbeda. Revisi opsional.")}</p>:<><strong>{result.ready.length} {t("ready","siap")} · {result.skipped} {t("duplicates skipped","duplikat dilewati")}</strong>
 <details><summary>{result.issues.length} {t("excluded for manual review","dikecualikan untuk verifikasi manual")}</summary>{result.issues.map((r,i)=><p key={i}>#{r.line} · {r.code} · {r.reason}</p>)}</details></>}
 <div className="pt-line"><button disabled={busy} onClick={()=>load([])}>{t("Cancel","Batal")}</button>
 <button className="pt-primary" disabled={busy||!result.ready.length} onClick={async()=>{
  wait(true)
  try{await commit(s,{...s,changes:result.next},"Import Document changes: "+result.ready.length);load([]);tell(t("Saved","Tersimpan")+" · "+result.ready.length)}
  catch{tell(t("Save failed. Refresh and verify before retrying.","Gagal menyimpan. Muat ulang dan periksa sebelum mencoba lagi."))}
  finally{wait(false)}
 }}>{t("Confirm import","Konfirmasi impor")} · {result.ready.length}</button></div></>}
 </div><h2>{grid.length?t("Preview","Pratinjau"):t("Change history","Riwayat pengajuan")}</h2>
 <label>{t("Search by number","Cari nomor dokumen")}<input value={q} onChange={e=>search(e.target.value)}/></label>
 <div className="pt-list">{records.map(c=><p key={JSON.stringify([c.id,c.revision])}><strong>{c.code} · Rev {c.revision}</strong> · {c.date} · {c.status}</p>)}
 {!records.length&&<p>{t("No matching records.","Tidak ada data yang cocok.")}</p>}</div></div>
}
