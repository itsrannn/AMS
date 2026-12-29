import { askText } from "./interaction";
import {switchCompany} from "../features/internal-audit/Sharing"
import {team} from "../features/internal-audit/CloudPanel";
import {resetTeam} from "../features/internal-audit/cloud";
import {useEffect,useState} from "react";
import {useApp} from "./context";
import {cloudLogout,useAuditStore,begin,isSaving} from "../features/internal-audit/session";
import {chooseSpace,currentSpace,guestSpace,guestPassphrase,spaceLabel,spaces,unlock} from "../features/internal-audit/vault";
import {Building2} from "lucide-react";

export function WorkspacePicker(){
 const {t}=useApp();
 const s=useAuditStore();
 const [options,setOptions]=useState<string[]>([]);
 const [error,setError]=useState("");
 useEffect(()=>{
  if(cloudLogout)return;
  let live=true;
  async function prepare(){
   try{
    if(guestSpace()&&!s){
     const session=await unlock(guestPassphrase);
     if(!live)return;
     begin(session.data,session.save,false);
    }
    const list=await spaces();
    if(live)setOptions(list);
   }catch(e){if(live)setError(String(e))}
  }
  void prepare();return()=>{live=false}
 },[s]);
 if(cloudLogout)return <div className="workspace-picker"><strong>{team?.spaces.find(w=>w.id===team?.company)?.name} · {team?.role}</strong>{team?.role==="owner"&&<select aria-label={t("Switch company","Pindah PT")} value={team.company} onChange={e=>switchCompany(e.target.value)}>{team.spaces.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select>}<small>{t("Live data · private","Data aktif · privat")}</small><button onClick={async()=>{if(isSaving())return;try{await cloudLogout?.()}finally{resetTeam(false)}}}>{t("Sign out","Keluar")}</button></div>
 async function change(value:string){
  if(isSaving()){setError(t("Save in progress. Try again.","Sedang menyimpan. Coba lagi."));return}
  if(value==="new"||value==="legacy"){
   const n=(await askText(t("Workspace name","Nama workspace")))?.trim();
   if(!n)return;
   value=(value==="new"?"demo:":"ws:")+n;
   if(options.includes(value)){setError(t("Workspace already exists.","Workspace sudah ada."));return}
  }
  chooseSpace(value);location.reload()
 }
 return <div className="workspace-picker">
 <label htmlFor="ams-workspace"><Building2 size={16}/><span>{t("Workspace","Ruang kerja")}</span></label>
 <select id="ams-workspace" value={currentSpace()} onChange={e=>change(e.target.value)}>
 {[...new Set(["demo:Demo Factory","demo:Default",...options,currentSpace()])].map(id=><option key={id} value={id}>{spaceLabel(id)}{id.startsWith("demo:")?"":" · "+t("Protected","Terlindungi")}</option>)}
 <option value="new">+ {t("New workspace","Workspace baru")}</option>
 <option value="legacy">{t("Restore protected backup","Pulihkan cadangan terlindungi")}</option>
 </select>
 {error&&<small role="alert">{error}</small>}
 <small>{t("Demo Workspace","Workspace Demo")}</small>
 </div>
}
import {ArrowUpRight,Camera,ClipboardList,Files,Network,CalendarDays,ChevronRight,CheckCircle2,Clock3} from "lucide-react"
import {day,type Book} from "../features/patrol/model"

export function WorkspaceOverview(){
 const {t,m,fmt}=useApp(),s=useAuditStore()
 const [book,setBook]=useState<Book|null>(null)
 const [failed,fail]=useState(false)
 const ready=!!s
 useEffect(()=>{
  if(!ready)return
  let live=true
  async function load(){
   const {repository}=await import("../features/patrol/storage")
   const remote=cloudLogout?await team?.patrolAccess():undefined
   if(!remote&&(cloudLogout||!guestSpace()))throw Error()
   const db=await repository(remote?.scope??"demo:"+currentSpace(),remote)
   const local=await db.read()
   if(live)setBook(local.book)
  }
  void load().catch(()=>{if(live)fail(true)})
  return ()=>{live=false}
 },[ready])
 const docs=s?.rows.filter(r=>r.kind==="document")??[]
 const checked=new Set(s?.mapping?.checked)
 const reviewed=docs.filter(d=>checked.has(d.id)).length
 const pct=docs.length?Math.round(reviewed/docs.length*100):0
 const open=s?.rows.filter(r=>r.kind==="finding"&&r.v.status!=="Closed")??[]
 const work=book?.items.filter(f=>f.status!=="closed")??[]
 const today=day()
 const tasks=[...work.map(f=>({name:f.description||t("Draft finding","Draf temuan"),due:f.due,tag:f.dept+" · "+f.area,link:"patrol/follow-up"})),...open.map(f=>({name:f.v.name,due:f.v.target,tag:t("Internal audit","Audit internal"),link:"internal/finding"}))].sort((a,b)=>(a.due||"z").localeCompare(b.due||"z"))
 const stats=[
  [Camera,t("Patrol follow-ups","Tindak lanjut patroli"),book?work.length:"—","patrol/follow-up"],
  [ClipboardList,t("Open audit findings","Temuan audit terbuka"),s?open.length:"—","internal/finding"],
  [Files,t("Documents","Dokumen"),s?docs.length:"—","documents"],
  [Network,t("Relationships","Relasi"),s?s.mapping?.links.length??0:"—","documents/mapping"]
 ] as const
 return <div className="home-grid">
 <div className="home-stats">{stats.map(([Icon,label,n,path])=><a key={path} href={"#/"+path}><Icon size={20}/><span>{label}</span><strong>{n}</strong><ArrowUpRight size={16}/></a>)}</div>
 <div className="home-left">
 <section><div className="home-head"><h2>{t("Follow-up queue","Antrean tindak lanjut")}</h2><Clock3 size={18}/></div>
 {cloudLogout&&<small>{t("Patrol records on this device","Catatan patroli di perangkat ini")}</small>}
 {tasks.slice(0,5).map((x,i)=><a className="home-row" key={i} href={"#/"+x.link}><span><strong>{x.name}</strong><small>{x.tag}</small></span><b data-late={!!x.due&&x.due<today}>{x.due===today?t("Today","Hari ini"):x.due||"—"}</b><ChevronRight size={15}/></a>)}
 {!tasks.length&&<div className="home-empty"><CheckCircle2 size={26}/>{!ready||failed?t("Open a workspace to review tasks.","Buka ruang kerja untuk melihat tugas."):!book?"…":t("No pending follow-ups","Tidak ada tindak lanjut tertunda")}</div>}
 </section>
 <section><div className="home-head"><h2>{t("Document review","Pemeriksaan dokumen")}</h2><a href="#/documents">{t("Register","Daftar")} ↗</a></div>
 {docs.filter(d=>!checked.has(d.id)).slice(0,4).map(d=><a className="home-row" key={d.id} href={"#/documents/mapping?focus="+encodeURIComponent(d.id)}><Files size={17}/><span><strong>{d.v.number}</strong><small>{d.v.name}</small></span><ChevronRight size={15}/></a>)}
 {!docs.some(d=>!checked.has(d.id))&&<p>{t("No documents awaiting mapping review.","Tidak ada pemetaan yang perlu diperiksa.")}</p>}
 </section></div>
 <div className="home-right">
 <section className="home-date"><div className="home-head"><h2>{t("UNA window","Periode UNA")}</h2><CalendarDays size={20}/></div>
 <strong>{m.w.due?fmt(m.w.start,{day:"numeric",month:"short"})+" – "+fmt(m.w.end):"—"}</strong>
 {m.w.due&&<small>{t("Audit due","Tenggat audit")} · {fmt(m.w.due)}</small>}
 <a href="#/planning">{t("Open calendar","Buka kalender")} <ArrowUpRight size={16}/></a></section>
 <section><div className="home-head"><h2>{t("Mapping progress","Progres pemetaan")}</h2></div>
 <div className="home-progress"><div className="home-ring" style={{background:"conic-gradient(var(--sea) "+pct+"%,var(--line) 0)"}}><strong>{docs.length?pct+"%":"—"}</strong></div>
 <div><strong>{reviewed} / {docs.length}</strong><small>{t("Verified documents","Dokumen terverifikasi")}</small></div></div>
 <a className="home-row" href="#/documents/mapping/visual">{t("Explore mapping","Jelajahi peta")}<ArrowUpRight size={16}/></a></section>
 </div></div>
}
