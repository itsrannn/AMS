import {useRef,useState} from "react"
import {ChevronDown,Check,X} from "lucide-react"
import {useApp} from "../../app/context"
import type {Row} from "../internal-audit/model"

type Props={rows:Row[],value:string,select:(code:string)=>void}
export function DepartmentPicker({rows,value,select}:Props){
 const {t}=useApp()
 const modal=useRef<HTMLDialogElement>(null)
 const [query,search]=useState("")
 const label=t("Department","Departemen")
 const options=rows.map(({id,v})=>({id,code:v.abbr?.trim()||v.name?.trim(),name:v.name?.trim()}))
  .filter(x=>x.code).sort((a,b)=>a.code.localeCompare(b.code))
 const current=options.find(x=>x.code===value)
 const hits=options.filter(x=>(x.code+" "+x.name).toLowerCase().includes(query.trim().toLowerCase()))
 const display=(item:typeof options[number])=>item.name&&item.name!==item.code?item.code+" · "+item.name:item.code
 function choose(code:string){
  select(code)
  modal.current?.close()
 }
 return <div className="pt-department">
  <label id="pt-dept-label" htmlFor="pt-dept">{label}</label>
  <button id="pt-dept" type="button" aria-haspopup="dialog" aria-labelledby="pt-dept-label pt-dept-value"
    onClick={()=>{search("");modal.current?.showModal();modal.current?.querySelector("input")?.focus()}}>
   <span id="pt-dept-value">{current?display(current):value||t("Select department","Pilih departemen")}</span><ChevronDown size={18}/>
  </button>
  <dialog ref={modal} aria-label={label} className="pt-dept-picker" onClick={e=>{if(e.target===e.currentTarget)modal.current?.close()}}>
   <div>
    <div className="pt-line"><h2>{label}</h2><button type="button" aria-label={t("Close","Tutup")} onClick={()=>modal.current?.close()}><X size={18}/></button></div>
    <input type="search" aria-label={t("Search departments","Cari departemen")} placeholder={t("Code or name","Kode atau nama")} value={query} onChange={e=>search(e.target.value)}
     onKeyDown={e=>{
      if(e.key==="Enter"){e.preventDefault();if(hits.length===1)choose(hits[0].code)}
      if(e.key==="ArrowDown"){e.preventDefault();modal.current?.querySelector<HTMLButtonElement>(".pt-dept-options button")?.focus()}
     }}/>
    <div className="pt-dept-options" onKeyDown={e=>{
     if(!(e.target instanceof HTMLButtonElement)||!["ArrowUp","ArrowDown"].includes(e.key))return
     e.preventDefault()
     const next=e.key==="ArrowUp"?e.target.previousElementSibling:e.target.nextElementSibling
     if(next instanceof HTMLButtonElement)next.focus()
     else if(e.key==="ArrowUp")modal.current?.querySelector("input")?.focus()
    }}>
     {hits.map(item=><button type="button" key={item.id} aria-pressed={item.code===value} onClick={()=>choose(item.code)}>
      <span>{display(item)}</span>{item.code===value&&<Check size={16}/>}</button>)}
     {!hits.length&&<p>{options.length?t("No matching department.","Departemen tidak ditemukan."):t("No active departments in this workspace. Enter a code above.","Belum ada departemen aktif di workspace ini. Ketik kode di atas.")}</p>}
     {!hits.length&&query.trim()&&<button type="button" onClick={()=>choose(query.trim())}>{t("Use manually","Gunakan manual")} · {query.trim()}</button>}
    </div>
   </div>
  </dialog>
 </div>
}
