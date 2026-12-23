import {useState} from "react";
import {useApp} from "../../app/context";
import {useAuditLanguage} from "../internal-audit/language";
import type {Props,Doc} from "./model";
import {Dialog} from "./Dialog";

export function BulkLinks({w,save,doc}:Pick<Props,"w"|"save">&{doc:Doc}){
 const {ui}=useAuditLanguage();
 const [open,set]=useState(false);
 return <>
 <button className="dm-primary" onClick={()=>set(true)}>{ui("Tambah hubungan")}</button>
 {open&&<Editor w={w} save={save} doc={doc} close={()=>set(false)}/>}
 </>
}

function Editor({w,save,doc,close}:Pick<Props,"w"|"save">&{doc:Doc,close:()=>void}){
 const {ui}=useAuditLanguage(),{t}=useApp();
 const [kind,type]=useState("Mengacu pada"),[out,direction]=useState(true);
 const [q,search]=useState(""),[picked,pick]=useState(new Set<string>());
 const [busy,wait]=useState(false),[error,report]=useState("");
 const id=doc.id;
 const blocked=new Set([id]);
 const tree=new Map<string,string[]>();
 for(const l of w.links){
   if(l.kind!==kind)continue;
   if(l.from===id&&(out||kind==="Proses terkait"))blocked.add(l.to);
   if(l.to===id&&(!out||kind==="Proses terkait"))blocked.add(l.from);
   if(kind==="Induk dari"){
     const [a,b]=out?[l.to,l.from]:[l.from,l.to];
     if(!tree.has(a))tree.set(a,[]);
     tree.get(a)!.push(b);
   }
 }
 const ancestors=new Set([id]);
 for(const node of ancestors)for(const next of tree.get(node)??[]){ancestors.add(next);blocked.add(next)}
 const norm=(s:string)=>s.toLowerCase().replace(/[\s-]/g,"");
 const results=w.docs.filter(d=>!blocked.has(d.id)&&norm(d.code+" "+d.title+" "+(d.dept||"")).includes(norm(q)));
 const ids=w.docs.filter(d=>picked.has(d.id)&&!blocked.has(d.id)).map(d=>d.id);
 async function submit(note:string){
  if(busy||!ids.length)return;
  wait(true);
  try{
   const links=ids.map(other=>({from:out?id:other,to:out?other:id,kind,note}));
   await save({...w,links:[...w.links,...links],checked:w.checked.filter(k=>k!==id&&!picked.has(k))});
   close();
  }catch(e){report(String(e));wait(false)}
 }
 return <Dialog title={ui("Tambah hubungan")} busy={busy} close={close}>
 <form onSubmit={e=>{e.preventDefault();void submit(String(new FormData(e.currentTarget).get("note")||"").trim())}}>
 <strong>{doc.code} · {doc.title}</strong>
 <div className="dm-row">
 <select disabled={busy} aria-label={ui("Arah")} value={out?"out":"in"} onChange={e=>{direction(e.target.value==="out");pick(new Set())}}>
 <option value="out">{ui("Dokumen ini →")}</option><option value="in">{ui("Dokumen ini ←")}</option></select>
 <select disabled={busy} aria-label={ui("Jenis")} value={kind} onChange={e=>{type(e.target.value);pick(new Set())}}>
 {["Mengacu pada","Menggunakan form","Induk dari","Menggunakan spesifikasi","Proses terkait"].map(k=><option key={k} value={k}>{ui(k)}</option>)}</select>
 </div>
 <input disabled={busy} type="search" aria-label={ui("Dokumen terkait")} placeholder={ui("Nomor, nama, departemen")} value={q} onChange={e=>search(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")e.preventDefault()}}/>
 <div className="dm-options">
 {!results.length&&<p>{t("No eligible documents","Tidak ada dokumen yang dapat ditambahkan")}</p>}
 {results.map(d=><label key={d.id}><input type="checkbox" disabled={busy} checked={picked.has(d.id)} onChange={e=>{
 const next=new Set(picked);if(e.target.checked)next.add(d.id);else next.delete(d.id);pick(next)
 }}/><strong>{d.code}</strong><span>{d.title}</span></label>)}
 </div>
 <input disabled={busy} name="note" aria-label={ui("Poin / keterangan")} placeholder={ui("Poin / keterangan")}/>
 {error&&<p role="alert">{error}</p>}
 <footer><small>{ids.length} {t("selected","dipilih")}</small>
 <button type="button" disabled={busy} onClick={close}>{ui("Batal")}</button>
 <button className="dm-primary" disabled={busy||!ids.length}>{ui("Simpan")} ({ids.length})</button></footer>
 </form></Dialog>
}