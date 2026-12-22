import {useMemo,useState,useEffect} from "react";
import {of,ids,type Store,type Row} from "../internal-audit/model";
import {base64,bytes} from "../internal-audit/vault";
import {commit} from "../internal-audit/session";
import {trace,type Workspace,type Meta} from "./model";
import Registry from "./Registry";
import Review from "./Review";
import VisualMapping from "./VisualMapping";
import RelationshipMatrix from "./RelationshipMatrix";
import {useApp} from "../../app/context";
import "./documents.css";

function read(s:Store):Workspace{
 const m=s.mapping;
 const departments=of(s,"department").map(r=>({id:r.id,name:r.v.name,abbr:r.v.abbr||""}));
 const byId=new Map(departments.map(x=>[x.id,x.abbr||x.name]));
 return {departments,types:m?.types,history:m?.history,projects:m?.projects??[],assessments:m?.assessments??[],links:m?.links??[],checked:m?.checked??[],
 docs:of(s,"document").map(({id,v})=>{
  const f=m?.attachments[id];
  return {id,code:v.number||"",title:v.name,category:v.category,status:v.status,dept:byId.get(v.department)||v.registryDept||"",rev:v.revision,
    file:f?new File([bytes(f.data)],f.name,{type:f.type}):undefined}
 })}
}
import {useAuditLanguage} from "../internal-audit/language";
const docRoutes=["","/mapping","/review","/impact"];
function tabFromHash(){const path=location.hash.slice("#/documents".length);return path.startsWith("/mapping")?1:Math.max(0,docRoutes.indexOf(path))}
function viewFromHash(){return location.hash.endsWith("/visual")?"visual":location.hash.endsWith("/matrix")?"matrix":"relationships"}
const tabs=["Master dokumen","Peta hubungan","Proyek review","Dampak revisi"];
export default function Documents({s}:{s:Store}){
 const w=useMemo(()=>read(s),[s]);
 const {ui}=useAuditLanguage(); const {t}=useApp();
 const [view,setView]=useState(viewFromHash);
 const [tab,setTab]=useState(tabFromHash),[focus,setFocus]=useState(""),[error,report]=useState("");
 const id=focus||w.docs[0]?.id||"";
 function changeTab(i:number){setTab(i);if(i===1)setView("relationships");location.assign("#/documents"+docRoutes[i])}
 function changeView(next:string){setView(next);location.assign("#/documents/mapping"+(next==="relationships"?"":"/"+next))}
 useEffect(()=>{const fn=()=>{if(location.hash.startsWith("#/documents")){setTab(tabFromHash());setView(viewFromHash())}};window.addEventListener("hashchange",fn);return()=>window.removeEventListener("hashchange",fn)},[]);
 function select(next:string){setFocus(next);changeTab(1)}
 async function save(next:Workspace){
  const attachments={...s.mapping?.attachments};
  const old=new Map(s.rows.map(r=>[r.id,r]));
  const departments=w.departments??[];
  const normalize=(x="")=>x.trim().toUpperCase();
  const original=new Map(w.docs.map(x=>[x.id,x]));
  const rows:Row[]=[];
  for(const d of next.docs){
   const v=old.get(d.id)?.v;
   if(d.file && d.file!==original.get(d.id)?.file){
    attachments[d.id]={name:d.file.name,type:d.file.type,data:base64(new Uint8Array(await d.file.arrayBuffer()))}
   }else if(!d.file) delete attachments[d.id];
   const key=normalize(d.dept);
   let hits=key?departments.filter(r=>normalize(r.abbr)===key):[];
   if(key&&!hits.length)hits=departments.filter(r=>normalize(r.name)===key);
   const deptId=v&&original.get(d.id)?.dept===d.dept?v.department:(hits.length===1?hits[0].id:"");
   rows.push({id:d.id,kind:"document",v:{...v,status:d.status||"Aktif",category:d.category||"",number:d.code,name:d.title,revision:d.rev||"",registryDept:d.dept||"",department:deptId||""}})
  }
  const mapping:Meta={types:next.types,history:next.history,links:next.links,checked:next.checked,projects:next.projects,assessments:next.assessments,attachments};
  await commit(s,{...s,rows:[...s.rows.filter(r=>r.kind!=="document"),...rows],mapping},tabs[tab]+" • "+rows.length+" dokumen • "+mapping.links.length+" relasi")
 }
 const props={w,select,save};
 const doc=w.docs.find(d=>d.id===id);
 const names=new Map(w.docs.map(d=>[d.id,d.code||d.title]));
 const paths=useMemo(()=>trace(w,id),[w,id]);
 const indirect=[...paths].filter(([,path])=>path.length>2);
 const links=w.links.filter(l=>l.from===id||l.to===id);
 const checked=w.checked.includes(id);
 function apply(next:Workspace){
  report("");void save(next).catch(e=>report(String(e)))
 }
 return <section className="dm">
 <div className="dm-row"><span>{w.docs.length} {ui("dokumen")} · {w.links.length} {ui("relasi")} · {w.checked.length} {ui("pemetaan diperiksa")}</span></div>
 {tab===1&&<div className="dm-row dm-map-tabs" role="group" aria-label={t("Mapping view","Tampilan mapping")}>
 {[[t("Relationships","Hubungan dokumen"),"relationships"],[t("Visual Mapping","Visual Mapping"),"visual"],[t("Relationship Matrix","Matriks hubungan"),"matrix"]].map(([label,key])=><button key={key} aria-pressed={view===key} onClick={()=>changeView(key)}>{label}</button>)}
 </div>}
 {error&&<p role="alert">{error}</p>}
 {tab===0?<Registry {...props}/>:tab>1?<Review key={tab} {...props} id={id} impact={tab===3}/>:view==="visual"?<VisualMapping w={w} focus={focus} onFocus={setFocus} onRelationships={()=>changeView("relationships")}/>:view==="matrix"?<RelationshipMatrix w={w} onSelect={next=>{setFocus(next);changeView("visual")}}/>:!doc?<p>{ui("Daftarkan dokumen terlebih dahulu.")}</p>:<>
 <section className="dm-card" key={id}>
 <select aria-label={ui("Dokumen fokus")} value={id} onChange={e=>select(e.target.value)}>{w.docs.map(d=><option key={d.id} value={d.id}>{d.code} · {d.title}</option>)}</select>
 <h2>{doc.code} · {doc.title}</h2>
 <div className="dm-row"><span>{ui(checked?"Pemetaan diperiksa":"Pemetaan belum diperiksa")}</span>
 <button onClick={()=>apply({...w,checked:checked?w.checked.filter(k=>k!==id):[...w.checked,id]})}>{ui(checked?"Buka kembali":"Tandai sudah diperiksa")}</button></div>
 <form className="dm-row" onSubmit={e=>{
  e.preventDefault();const values=new FormData(e.currentTarget);
  const get=(key:string)=>String(values.get(key)||"").trim();
  const other=get("other");
  const [from,to]=get("direction")==="out"?[id,other]:[other,id];
  const kind=get("kind");
  if(!names.has(other)||other===id||!kind)return;
  if(w.links.some(l=>l.from===from&&l.to===to&&l.kind===kind))return report(ui("Hubungan sudah tercatat."));
  apply({...w,links:[...w.links,{from,to,kind,note:get("note")}],checked:w.checked.filter(k=>k!==from&&k!==to)})
 }}>
 <select aria-label={ui("Arah")} name="direction"><option value="out">{ui("Dokumen ini →")}</option><option value="in">{ui("Dokumen ini ←")}</option></select>
 <select name="kind" aria-label={ui("Jenis")}>{["Mengacu pada","Menggunakan form","Induk dari","Menggunakan spesifikasi","Proses terkait"].map(k=><option key={k} value={k}>{ui(k)}</option>)}</select>
 <select name="other" aria-label={ui("Dokumen terkait")} required defaultValue=""><option value="">{ui("Pilih dokumen")}</option>{w.docs.filter(d=>d.id!==id).map(d=><option key={d.id} value={d.id}>{d.code} · {d.title}</option>)}</select>
 <input name="note" placeholder={ui("Poin / keterangan")}/><button className="dm-primary">{ui("Tambah hubungan")}</button></form>
 <h3>{ui("Hubungan langsung")} ({links.length})</h3>
 {links.map((l,i)=><div className="dm-row" key={i}><button onClick={()=>select(l.from)}>{names.get(l.from)}</button> → {ui(l.kind)} → <button onClick={()=>select(l.to)}>{names.get(l.to)}</button>{l.note}
 <button onClick={()=>{if(confirm(ui("Hapus hubungan ini?")))apply({...w,links:w.links.filter(x=>x!==l),checked:w.checked.filter(k=>k!==l.from&&k!==l.to)})}}>{ui("Lepas")}</button></div>)}
 <h3>{ui("Jalur tidak langsung")}</h3>
 {!indirect.length&&<p>{t("No indirect paths.","Tidak ada jalur tidak langsung.")}</p>}
 {indirect.map(([k,path])=><div className="dm-row" key={k}>{path.map((x,i)=><span key={x}>{i>0?" ── ":""}<button title={w.docs.find(d=>d.id===x)?.title} onClick={()=>select(x)}>{names.get(x)}</button></span>)}</div>)}

 <h3>{ui("Temuan audit & CAPA")}</h3>
 {of(s,"finding").filter(f=>ids(f.v.documents).includes(id)).map(f=><p key={f.id}>{f.v.name} · {f.v.status} · {f.v.action}</p>)}
 <div className="dm-row"><a href="#/internal">{ui("Buka Audit Internal")}</a><button onClick={()=>changeTab(3)}>{ui("Kaji dampak revisi")}</button></div>
 </section></>}
 </section>
}
