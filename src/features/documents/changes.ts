import {documentKey} from "./identity"
import type {Row} from "../internal-audit/model"
export type Change={id:string,code:string,revision:string,date:string,status:string}
export type Input={number:string,revision:string,date:string,status:string,line:number}
export function normalizedDate(raw:string){
 const s=raw.trim()
 const m=/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(s)
 const d=m?[m[3],m[2].padStart(2,"0"),m[1].padStart(2,"0")].join("-"):s
 return /^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d?d:""
}
export function preview(rows:Row[],history:Change[],input:Input[]){
 const registry=new Map<string,Row|null>()
 for(const r of rows.filter(r=>r.kind==="document")){
  const k=documentKey(r.v.number)
  registry.set(k,registry.has(k)?null:r)
 }
 const key=(c:Change)=>JSON.stringify([c.id,c.revision.toUpperCase()])
 const stored=new Map(history.map(c=>[key(c),c]))
 const ready=new Map<string,Change>()
 const issues:{line:number,code:string,reason:string}[]=[]
 let skipped=0
 for(const row of input){
  const date=normalizedDate(row.date)
  for(const code of row.number.split(/[,;\n]+/).map(s=>s.trim()).filter(Boolean)){
   const doc=registry.get(documentKey(code))
   const status=row.status.trim().toLowerCase()
   const removed=/^(sudah dihapus|dihapus|deleted)$/.test(status)
   const current=doc?.v.revision?.trim()||""
   let revision=row.revision.trim()
   if(!revision){
    if(removed||/^(uploaded|sudah (di[- ]?)?upload|sudah diunggah)$/.test(status))revision=current
    else if(/^(not uploaded|belum (di[- ]?)?upload|belum diunggah)$/.test(status)&&/^\d{1,10}$/.test(current))revision=String(Number(current)+1).padStart(current.length,"0")
   }
   if(!doc||!date||!revision||!status){
    issues.push({line:row.line,code,reason:!doc?"registry":!date?"date":"revision/status"})
    continue
   }
   const c={id:doc.id,code:doc.v.number,revision,date,status:removed?"Deleted":row.status.trim()}
   const k=key(c),previous=ready.get(k)??stored.get(k)
   if(previous&&previous.date>=date){
    if(previous.date===date&&previous.status!==c.status)issues.push({line:row.line,code,reason:"status"})
    else skipped++
    continue
   }
   if(ready.has(k))skipped++
   ready.set(k,c)
  }
 }
 return {ready:[...ready.values()],issues,skipped,next:[...history.filter(c=>!ready.has(key(c))),...ready.values()].sort((a,b)=>b.date.localeCompare(a.date))}
}
