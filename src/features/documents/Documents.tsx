import {useMemo,useState} from "react";
import {of,ids,type Store,type Row} from "../internal-audit/model";
import {base64,bytes,currentSpace} from "../internal-audit/vault";
import {commit,lock} from "../internal-audit/session";
import {trace,type Workspace,type Meta} from "./model";
import Registry from "./Registry";
import Review from "./Review";
import "./documents.css";

function read(s:Store):Workspace{
 const m=s.mapping;
 return {projects:m?.projects??[],assessments:m?.assessments??[],links:m?.links??[],checked:m?.checked??[],
 docs:of(s,"document").map(({id,v})=>{
  const f=m?.attachments[id];
  return {id,code:v.number||"",title:v.name,dept:s.rows.find(r=>r.id===v.department)?.v.name||v.registryDept||"",rev:v.revision,
    file:f?new File([bytes(f.data)],f.name,{type:f.type}):undefined}
 })}
}
const tabs=["Master dokumen","Peta hubungan","Proyek review","Dampak revisi"];
export default function Documents({s}:{s:Store}){
 const w=useMemo(()=>read(s),[s]);
 const [tab,setTab]=useState(0),[focus,setFocus]=useState(""),[error,report]=useState("");
 const id=focus||w.docs[0]?.id||"";
 function select(next:string){setFocus(next);setTab(1)}
 async function save(next:Workspace){
  const attachments={...s.mapping?.attachments};
  const old=new Map(s.rows.map(r=>[r.id,r]));
  const departments=of(s,"department");
  const rows:Row[]=[];
  for(const d of next.docs){
   const v=old.get(d.id)?.v;
   if(d.file && d.file!==w.docs.find(a=>a.id===d.id)?.file){
    attachments[d.id]={name:d.file.name,type:d.file.type,data:base64(new Uint8Array(await d.file.arrayBuffer()))}
   }else if(!d.file) delete attachments[d.id];
   const same=departments.find(r=>r.id===v?.department&&r.v.name===d.dept);
   rows.push({id:d.id,kind:"document",v:{status:"Aktif",...v,number:d.code,name:d.title,revision:d.rev||"",registryDept:d.dept||"",department:same?.id||departments.find(r=>r.v.name===d.dept)?.id||""}})
  }
  const mapping:Meta={links:next.links,checked:next.checked,projects:next.projects,assessments:next.assessments,attachments};
  await commit(s,{...s,rows:[...s.rows.filter(r=>r.kind!=="document"),...rows],mapping},tabs[tab]+" • "+rows.length+" dokumen • "+mapping.links.length+" relasi")
 }
 const props={w,select,save};
 const doc=w.docs.find(d=>d.id===id);
 const names=new Map(w.docs.map(d=>[d.id,d.code||d.title]));
 const paths=trace(w,id);
 const links=w.links.filter(l=>l.from===id||l.to===id);
 const checked=w.checked.includes(id);
 function apply(next:Workspace){
  report("");void save(next).catch(e=>report(String(e)))
 }
 return <section className="dm">
 <div className="dm-row"><strong>{currentSpace()==="admin"?"Default":currentSpace().slice(3)}</strong>
 <span>{w.docs.length} dokumen · {w.links.length} relasi · {w.checked.length} pemetaan diperiksa</span>
 <button onClick={lock}>Kunci / ganti workspace</button></div>
 <div className="dm-row">{tabs.map((t,i)=><button key={t} aria-pressed={tab===i} onClick={()=>{setTab(i);report("")}}>{t}</button>)}</div>
 {error&&<p role="alert">{error}</p>}
 {tab===0?<Registry {...props}/>:tab>1?<Review key={tab} {...props} id={id} impact={tab===3}/>:!doc?<p>Daftarkan dokumen terlebih dahulu.</p>:<>
 <section className="dm-card" key={id}>
 <select aria-label="Dokumen fokus" value={id} onChange={e=>select(e.target.value)}>{w.docs.map(d=><option key={d.id} value={d.id}>{d.code} · {d.title}</option>)}</select>
 <h2>{doc.code} · {doc.title}</h2>
 <div className="dm-row"><span>{checked?"Pemetaan diperiksa":"Pemetaan belum diperiksa"}</span>
 <button onClick={()=>apply({...w,checked:checked?w.checked.filter(k=>k!==id):[...w.checked,id]})}>{checked?"Buka kembali":"Tandai sudah diperiksa"}</button></div>
 <form className="dm-row" onSubmit={e=>{
  e.preventDefault();const values=new FormData(e.currentTarget);
  const get=(key:string)=>String(values.get(key)||"").trim();
  const other=get("other");
  const [from,to]=get("direction")==="out"?[id,other]:[other,id];
  const kind=get("kind");
  if(!names.has(other)||other===id||!kind)return;
  if(w.links.some(l=>l.from===from&&l.to===to&&l.kind===kind))return report("Hubungan sudah tercatat.");
  apply({...w,links:[...w.links,{from,to,kind,note:get("note")}],checked:w.checked.filter(k=>k!==from&&k!==to)})
 }}>
 <select aria-label="Arah" name="direction"><option value="out">Dokumen ini →</option><option value="in">Dokumen ini ←</option></select>
 <select name="kind" aria-label="Jenis">{["Mengacu pada","Menggunakan form","Induk dari","Menggunakan spesifikasi","Proses terkait"].map(k=><option key={k}>{k}</option>)}</select>
 <select name="other" aria-label="Dokumen terkait" required defaultValue=""><option value="">Pilih dokumen</option>{w.docs.filter(d=>d.id!==id).map(d=><option key={d.id} value={d.id}>{d.code} · {d.title}</option>)}</select>
 <input name="note" placeholder="Poin / keterangan"/><button className="dm-primary">Tambah hubungan</button></form>
 <h3>Hubungan langsung ({links.length})</h3>
 {links.map((l,i)=><div className="dm-row" key={i}><button onClick={()=>select(l.from)}>{names.get(l.from)}</button> → {l.kind} → <button onClick={()=>select(l.to)}>{names.get(l.to)}</button>{l.note}
 <button onClick={()=>{if(confirm("Hapus hubungan ini?"))apply({...w,links:w.links.filter(x=>x!==l),checked:w.checked.filter(k=>k!==l.from&&k!==l.to)})}}>Lepas</button></div>)}
 <h3>Jalur tidak langsung</h3>
 <p>Garis menunjukkan koneksi dua arah untuk penelusuran. Periksa jenis hubungan sebelum menyimpulkan dampak.</p>
 {[...paths].filter(([,path])=>path.length>2).map(([k,path])=><div className="dm-row" key={k}>{path.map((x,i)=><span key={x}>{i>0?" ── ":""}<button title={w.docs.find(d=>d.id===x)?.title} onClick={()=>select(x)}>{names.get(x)}</button></span>)}</div>)}
 {!paths.size&&<p>{checked?"Tidak ada hubungan yang tercatat.":"Belum ada data hubungan."}</p>}
 <h3>Temuan audit & CAPA</h3>
 {of(s,"finding").filter(f=>ids(f.v.documents).includes(id)).map(f=><p key={f.id}>{f.v.name} · {f.v.status} · {f.v.action}</p>)}
 <div className="dm-row"><a href="#/internal">Buka Audit Internal</a><button onClick={()=>setTab(3)}>Kaji dampak revisi</button></div>
 </section></>}
 </section>
}
