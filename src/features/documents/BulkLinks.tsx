import { askConfirm } from "../../app/interaction";
import {useState} from "react";
import {useApp} from "../../app/context";
import {useAuditLanguage} from "../internal-audit/language";
import type {Props,Doc} from "./model";
import {Dialog} from "./Dialog";

export function BulkLinks({w,save,doc}:Pick<Props,"w"|"save">&{doc:Doc}){
 const {t}=useApp();
 const [open,set]=useState(false);
 return <>
 <button className="dm-primary" onClick={()=>set(true)}>{t("Manage relationships","Kelola hubungan")}</button>
 {open&&<Editor w={w} save={save} doc={doc} close={()=>set(false)}/>}
 </>
}

function Editor({w,save,doc,close}:Pick<Props,"w"|"save">&{doc:Doc,close:()=>void}){
 const {ui}=useAuditLanguage(),{t}=useApp();
 const [kind,type]=useState("Mengacu pada"),[out,direction]=useState(true);
 const [q,search]=useState(""),[picked,pick]=useState(new Set<string>());
 const [busy,wait]=useState(false),[error,report]=useState("");
 const id=doc.id;
 const [filter,filterBy]=useState("all");
 const existing=new Map<string,Set<typeof w.links[number]>>();
 const blocked=new Set([id]);
 const tree=new Map<string,string[]>();
 for(const l of w.links){
   if(l.kind!==kind)continue;
   const other=l.from===id&&(out||kind==="Proses terkait")?l.to:
     l.to===id&&(!out||kind==="Proses terkait")?l.from:null;
   if(other){
     if(!existing.has(other))existing.set(other,new Set());
     existing.get(other)!.add(l);
   }
   if(kind==="Induk dari"){
     const [a,b]=out?[l.to,l.from]:[l.from,l.to];
     if(!tree.has(a))tree.set(a,[]);
     tree.get(a)!.push(b);
   }
 }
 const ancestors=new Set([id]);
 for(const node of ancestors)for(const next of tree.get(node)??[]){ancestors.add(next);blocked.add(next)}
 const norm=(s:string)=>s.toLowerCase().replace(/[\s-]/g,"");
 const results=w.docs.filter(d=>d.id!==id&&(!blocked.has(d.id)||existing.has(d.id))&&(filter==="all"||existing.has(d.id)===(filter==="linked"))&&norm(d.code+" "+d.title+" "+(d.dept||"")).includes(norm(q)));
 const ids=w.docs.filter(d=>picked.has(d.id)&&!existing.has(d.id)&&!blocked.has(d.id)).map(d=>d.id);
 const removed=Array.from(picked).filter(k=>existing.has(k));
 const count=ids.length+removed.length;
 async function discard(){return !count||(await askConfirm(t("Discard unsaved changes?","Batalkan perubahan yang belum disimpan?")))}
 async function submit(note:string){
  if(busy||!count)return;
  if(removed.length&&!(await askConfirm(t("Remove links to these documents?","Hapus hubungan dengan dokumen berikut?")+"\n"+w.docs.filter(d=>removed.includes(d.id)).map(d=>d.code).join(", "))))return;
  const deleted=new Set(removed.flatMap(k=>Array.from(existing.get(k)!)));
  wait(true);
  try{
   const links=ids.map(other=>({from:out?id:other,to:out?other:id,kind,note}));
   await save({...w,links:[...w.links.filter(l=>!deleted.has(l)),...links],checked:w.checked.filter(k=>k!==id&&!picked.has(k))});
   close();
  }catch(e){report(String(e));wait(false)}
 }
 return <Dialog title={t("Manage relationships","Kelola hubungan")} busy={busy} close={async()=>{if(await discard())close()}}>
 <form onSubmit={e=>{e.preventDefault();void submit(String(new FormData(e.currentTarget).get("note")||"").trim())}}>
 <strong>{doc.code} · {doc.title}</strong>
 <div className="dm-row">
 <select disabled={busy} aria-label={ui("Arah")} value={out?"out":"in"} onChange={async e=>{const value=e.target.value;if(!await discard())return;direction(value==="out");pick(new Set())}}>
 <option value="out">{ui("Dokumen ini →")}</option><option value="in">{ui("Dokumen ini ←")}</option></select>
 <select disabled={busy} aria-label={ui("Jenis")} value={kind} onChange={async e=>{const value=e.target.value;if(!await discard())return;type(value);pick(new Set())}}>
 {["Mengacu pada","Menggunakan form","Induk dari","Menggunakan spesifikasi","Proses terkait"].map(k=><option key={k} value={k}>{ui(k)}</option>)}</select>
 </div>
 <input disabled={busy} type="search" aria-label={ui("Dokumen terkait")} placeholder={ui("Nomor, nama, departemen")} value={q} onChange={e=>search(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")e.preventDefault()}}/>
 <div className="dm-row">
 {["all","linked","unlinked"].map((key,i)=><button type="button" key={key} aria-pressed={filter===key} onClick={()=>filterBy(key)}>{[t("All","Semua"),t("Linked","Terhubung"),t("Unlinked","Belum terhubung")][i]}</button>)}
 </div>
 <div className="dm-options">
 {!results.length&&<p>{t("No eligible documents","Tidak ada dokumen yang dapat ditambahkan")}</p>}
 {results.map(d=><label key={d.id}><input type="checkbox" disabled={busy} checked={existing.has(d.id)!==picked.has(d.id)} onChange={()=>{
 const next=new Set(picked);if(!next.has(d.id))next.add(d.id);else next.delete(d.id);pick(next)
 }}/><strong>{d.code}</strong><span>{d.title}</span></label>)}
 </div>
 <input disabled={busy} name="note" aria-label={ui("Poin / keterangan")} placeholder={ui("Poin / keterangan")}/>
 {error&&<p role="alert">{error}</p>}
 <footer><small>{existing.size} {t("linked","terhubung")} · +{ids.length} / −{removed.length}</small>
 <button type="button" disabled={busy} onClick={close}>{ui("Batal")}</button>
 <button className="dm-primary" disabled={busy||!count}>{ui("Simpan")} ({count})</button></footer>
 </form></Dialog>
}
