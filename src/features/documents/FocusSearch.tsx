import {useEffect,useId,useMemo,useState} from "react";
import {useApp} from "../../app/context";
import {useAuditLanguage} from "../internal-audit/language";
import type {Doc} from "./model";

const clean=(s:string)=>s.toLowerCase().replace(/[\s-]+/g,"");
const size=8;

export default function FocusSearch({docs,select}:{docs:Doc[],select:(id:string)=>void}){
 const {t}=useApp(),{ui}=useAuditLanguage();
 const list=useId();
 const [query,setQuery]=useState("");
 const [open,show]=useState(false);
 const [index,focus]=useState(0);
 const records=useMemo(()=>docs.map(doc=>({
   doc,code:clean(doc.code),title:clean(doc.title),dept:clean(doc.dept||"")
 })),[docs]);
 const results=useMemo(()=>{
   const q=clean(query);
   if(!q)return docs;
   const groups:Doc[][]=[[],[],[],[]];
   for(const {doc,code,title,dept} of records){
     if(code===q)groups[0].push(doc);
     else if(code.startsWith(q))groups[1].push(doc);
     else if(code.includes(q)||dept===q)groups[2].push(doc);
     else if(title.includes(q)||dept.includes(q))groups[3].push(doc);
   }
   return groups.flat();
 },[query,records,docs]);
 const start=Math.floor(index/size)*size;
 useEffect(()=>{if(open)document.getElementById(list+"-"+index)?.scrollIntoView({block:"nearest"})},[list,index,open,query]);
 function choose(doc:Doc){
   setQuery("");show(false);focus(0);select(doc.id);
 }
 return <div className="dm-focus" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))show(false)}}>
 <input type="search" role="combobox" aria-label={ui("Dokumen fokus")}
   placeholder={t("Search by document number, title or department","Cari nomor, judul, atau departemen")}
   autoComplete="off" aria-expanded={open} aria-controls={list} aria-autocomplete="list"
   aria-activedescendant={open&&results[index]?list+"-"+index:undefined}
   value={query} onFocus={()=>show(true)} onClick={()=>show(true)}
   onChange={e=>{setQuery(e.target.value);focus(0);show(true)}}
   onKeyDown={e=>{
     if(e.nativeEvent.isComposing)return;
     if(e.key==="Escape"){e.preventDefault();show(false);setQuery("");focus(0)}
     if(e.key==="Enter"&&open&&results[index]){e.preventDefault();choose(results[index])}
     if(e.key==="ArrowDown"||e.key==="ArrowUp"){
       e.preventDefault();show(true);
       focus(Math.max(0,Math.min(results.length-1,index+(e.key==="ArrowDown"?1:-1))));
     }
   }}/>
 {open&&<div className="dm-suggestions">
 <div id={list} role="listbox" aria-label={ui("Dokumen fokus")}>
 {results.slice(start,start+size).map((d,i)=>
 <div role="option" key={d.id} id={list+"-"+(start+i)} aria-selected={start+i===index}
 onMouseDown={e=>e.preventDefault()} onClick={()=>choose(d)}>
 <strong>{d.code}</strong><span>{d.title}</span><small>{d.dept}</small>
 </div>)}
 </div>
 <footer onMouseDown={e=>e.preventDefault()}>
 <small role="status">{results.length? (start+1)+"–"+Math.min(results.length,start+size)+" / "+results.length:t("No matching documents","Dokumen tidak ditemukan")}</small>
 {results.length>size&&<>
 <button type="button" disabled={!start} onClick={()=>focus(start-size)}>{t("Previous","Sebelumnya")}</button>
 <button type="button" disabled={start+size>=results.length} onClick={()=>focus(start+size)}>{t("Next","Berikutnya")}</button>
 </>}
 </footer>
 </div>}
 </div>
}