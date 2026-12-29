import {useAuditLanguage} from "../internal-audit/language";
import { useState } from "react";
import { trace, type Props, type Project, type Assessment } from "./model";

export default function Review({w,save,select,id,impact}:Props & {id:string,impact:boolean}) {
  const {ui}=useAuditLanguage();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [query,setQuery]=useState("");
  const [scope,setScope]=useState<string[]|null>(null);
  const [current,setCurrent]=useState("");
  const docs=new Map(w.docs.map(d=>[d.id,d] as const));
  const visible=(key:string)=>{
    const d=docs.get(key);
    return d && (d.code+" "+d.title).toLowerCase().includes(query.trim().toLowerCase());
  };
  const code=(key:string)=>docs.get(key)?.code ?? "Dokumen hilang";
  const project=w.projects.find(p=>p.id===current) ?? w.projects[0];
  const [term,find]=useState("")
  const selected=scope ?? w.docs.map(d=>d.id);
  const selectedIds=new Set(selected)
  async function persist(next:typeof w, after?:()=>void){
    setBusy(true);
    setError("");
    try {await save(next); after?.();}
    catch {setError("Perubahan belum tersimpan. Coba lagi.");}
    finally {setBusy(false);}
  }
  if(!w.docs.length) return <p className="dm-card">{ui("Tambahkan dokumen di master untuk memulai.")}</p>;
  return <fieldset disabled={busy} style={{border:0,padding:0,minWidth:0,display:"grid",gap:16}}>
    {error && <p role="alert">{error}</p>}
    {impact ? <>
      <form className="dm-card" onSubmit={event=>{
        event.preventDefault();
        const form=event.currentTarget;
        const values=new FormData(form);
        const source=String(values.get("source"));
        const reason=String(values.get("reason")).trim();
        if(!reason || !docs.has(source)) return;
        const a:Assessment={id:crypto.randomUUID(),source,reason,created:new Date().toISOString(),
          items:Array.from(trace(w,source).values(),path=>({path,status:"Belum dikaji",note:""}))};
        void persist({...w,assessments:[a,...w.assessments]},()=>form.reset());
      }}>
        <h3>{ui("Kajian dampak revisi")}</h3>
        <p>{ui("Daftar kandidat mengikuti relasi saat kajian dibuat. Pemetaan yang belum lengkap bisa melewatkan dokumen. Periksa kembali setelah menambah relasi.")}</p>
        <div className="dm-row">
          <select aria-label={ui("Dokumen yang direvisi")} name="source" key={id} defaultValue={id} required>
            {w.docs.map(d=><option key={d.id} value={d.id}>{d.code} · {d.title}</option>)}
          </select>
          <input name="reason" required pattern=".*\S.*" aria-label={ui("Rencana perubahan")} placeholder={ui("Rencana perubahan")}/>
          <button className="dm-primary">{ui("Mulai kajian")}</button>
        </div>
      </form>
      {w.assessments.map(a=><details className="dm-card" key={a.id}>
        <summary>{code(a.source)} · {a.reason} · {new Date(a.created).toLocaleDateString("id-ID")} · {a.items.filter(i=>i.status!=="Belum dikaji").length}/{a.items.length} {ui("dikaji")}</summary>
        {!a.items.length && <p>{ui("Belum ada relasi tercatat. Verifikasi manual diperlukan.")}</p>}
        {a.items.map((item,index)=>{
          const target=item.path[item.path.length-1];
          return <form key={target} onSubmit={event=>{
            event.preventDefault();
            const values=new FormData(event.currentTarget);
            const status=String(values.get("status"));
            const note=String(values.get("note")).trim();
            const items=a.items.map((i,n)=>n===index?{...i,status,note}:i);
            void persist({...w,assessments:w.assessments.map(x=>x.id===a.id?{...a,items}:x)});
          }}>
            <p>{ui(item.path.length===2?"Langsung":"Tidak langsung")} · {item.path.map(code).join(" → ")}</p>
            <div className="dm-row">
              <button type="button" onClick={()=>select(target)}>{docs.get(target)?.title}</button>
              <select name="status" aria-label={ui("Keputusan ")+code(target)} defaultValue={item.status}>
                {["Belum dikaji","Tidak terdampak","Perlu revisi","Revisi terverifikasi"].map(s=><option key={s} value={s}>{ui(s)}</option>)}
              </select>
              <input aria-label={ui("Catatan ")+code(target)} name="note" defaultValue={item.note} placeholder={ui("Alasan, PIC, tindak lanjut")}/>
              <button>{ui("Simpan")}</button>
            </div>
          </form>;
        })}
      </details>)}
    </> : <>
      <form className="dm-card" onSubmit={event=>{
        event.preventDefault();
        const form=event.currentTarget;
        const name=String(new FormData(form).get("name")).trim();
        if(!name || !selected.length) return;
        const p:Project={id:crypto.randomUUID(),name,scope:selected,done:[]};
        void persist({...w,projects:[p,...w.projects]},()=>{setCurrent(p.id);setScope(null);setQuery("");form.reset();});
      }}>
        <h3>{ui("Proyek review")}</h3>
        <p>{ui("Lingkup dikunci saat proyek dibuat. Dokumen baru tidak mengubah persentase penyelesaian.")}</p>
        <div className="dm-row">
          <input name="name" required pattern=".*\S.*" placeholder={ui("Nama proyek")} aria-label={ui("Nama proyek")}/>
          <button className="dm-primary" disabled={!selected.length}>{ui("Buat proyek")} ({selected.length})</button>
        </div>
        <details>
          <summary>{ui("Pilih lingkup dokumen")}</summary>
          <input type="search" aria-label={ui("Lingkup dokumen")} value={term} placeholder={ui("Cari dokumen")} onChange={e=>find(e.target.value)}/>
          <div className="ams-scope">{w.docs.filter(d=>(d.code+" "+d.title).toLowerCase().includes(term.toLowerCase())).map(d=><label key={d.id}><input type="checkbox" checked={selectedIds.has(d.id)} onChange={e=>setScope(e.target.checked?[...selected,d.id]:selected.filter(k=>k!==d.id))}/>{d.code} · {d.title}</label>)}</div>
          <button type="button" onClick={()=>setScope([])}>{ui("Kosongkan")}</button>
          <button type="button" onClick={()=>setScope(null)}>{ui("Pilih semua")}</button>
        </details>
      </form>
      {project && <section className="dm-card">
        <div className="dm-row">
          <select aria-label={ui("Proyek aktif")} value={project.id} onChange={e=>setCurrent(e.target.value)}>
            {w.projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <strong>{project.done.length}/{project.scope.length} {ui("selesai")} · {Math.round(100*project.done.length/project.scope.length)}%</strong>
          <input value={query} onChange={e=>setQuery(e.target.value)} placeholder={ui("Cari dokumen proyek")} aria-label={ui("Cari dokumen proyek")}/>
        </div>
        {project.scope.filter(visible).map(key=><div key={key} className="dm-row">
          <button onClick={()=>select(key)}>{code(key)} · {docs.get(key)?.title}</button>
          <label><input type="checkbox" style={{width:"auto"}} checked={project.done.includes(key)} onChange={e=>{
            const done=e.target.checked?[...project.done,key]:project.done.filter(x=>x!==key);
            void persist({...w,projects:w.projects.map(p=>p.id===project.id?{...p,done}:p)});
          }}/> {ui("Selesai direview")}</label>
        </div>)}
      </section>}
    </>}
  </fieldset>;
}
