import {DepartmentPicker} from "./DepartmentPicker"
import {Dictation} from "./Dictation"
import {useEffect,useRef,useState,type FormEvent} from "react"
import {Camera,Plus,ChevronRight,RefreshCw,ImagePlus,Printer} from "lucide-react"
import {useApp} from "../../app/context"
import {team} from "../internal-audit/CloudPanel"
import {currentSpace,guestSpace} from "../internal-audit/vault"
import {useAuditStore,cloudLogout} from "../internal-audit/session"
import {type Store} from "../internal-audit/model"
import {removeRound,restoreRound,apply,candidates,day,pareto,type Finding,type Round} from "./model"
import {repository,type Repo,type Snapshot} from "./storage"
import "./patrol.css"

export default function Patrol(){
 const {t}=useApp(),store=useAuditStore()
 const [repo,set]=useState<Repo>(),[failed,fail]=useState(false)
 const ready=!!store
 useEffect(()=>{
  if(!ready)return
  let live=true
  async function open(){
   if(cloudLogout){
    if(!team)throw Error()
    const remote=await team.patrolAccess()
    return repository(remote.scope,remote)
   }
   if(!guestSpace())throw Error()
   return repository("demo:"+currentSpace())
  }
  void open().then(r=>{if(live)set(r)}).catch(()=>{if(live)fail(true)})
  return ()=>{live=false}
 },[ready])
 if(!store||failed)return <p>{t("Open a demo workspace or sign in as an administrator.","Buka workspace demo atau masuk sebagai admin.")}</p>
 return repo?<Desk repo={repo} store={store}/>:<p>{t("Opening…","Membuka…")}</p>
}
function Photo({repo,id}:{repo:Repo,id:string}){
 const {t}=useApp()
 const [url,set]=useState<string>()
 const dialog=useRef<HTMLDialogElement>(null)
 useEffect(()=>{let live=true;void repo.photo(id).then(x=>{if(live)set(x)}).catch(()=>{if(live)set("")});return ()=>{live=false}},[repo,id])
 if(!url)return <small>{url===""?t("Photo unavailable","Foto tidak tersedia"):"…"}</small>
 return <><button type="button" className="pt-thumb" onClick={()=>dialog.current?.showModal()}><img src={url} alt={t("View photo","Lihat foto")}/></button>
 <dialog ref={dialog}><button type="button" onClick={()=>dialog.current?.close()}>{t("Close","Tutup")}</button><img src={url} alt={t("Evidence","Bukti")}/></dialog></>
}
function Desk({repo,store}:{repo:Repo,store:Store}){
 const {t,p}=useApp()
 const [snapshot,set]=useState<Snapshot>(),[error,fail]=useState(""),[busy,wait]=useState(false)
 const [tab,show]=useState(()=>location.hash.endsWith("/follow-up")?1:0),[dept,D]=useState(""),[area,A]=useState(""),[draft,edit]=useState<Finding>()
 const [query,search]=useState(""),[filter,choose]=useState(()=>location.hash.endsWith("/follow-up")?"pending":"all"),[selected,select]=useState(""),[discard,ask]=useState(false)
 const [from,start]=useState(""),[to,end]=useState(""),[audit,source]=useState(false)
 const [now,tick]=useState(()=>day())
 const lock=useRef(false),camera=useRef<HTMLInputElement>(null)
 const [removing,remove]=useState("")
 const [retry,attempt]=useState(0)
 useEffect(()=>{
  let live=true
  async function refresh(){
   if(lock.current)return
   lock.current=true;wait(true)
   try{
    const local=await repo.read()
    if(live)set(local)
    const latest=await repo.sync()
    if(live){set(latest);fail("")}
   }catch(e){if(live)fail(e instanceof Error&&e.message==="CONFLICT"?"conflict":"sync")}
   finally{lock.current=false;if(live)wait(false)}
  }
  void refresh()
  const timer=setInterval(()=>tick(day()),30000)
  window.addEventListener("online",refresh)
  return ()=>{live=false;clearInterval(timer);window.removeEventListener("online",refresh)}
 },[repo,retry])
 useEffect(()=>{
  if(!draft)return
  function warn(e:BeforeUnloadEvent){e.preventDefault();e.returnValue=true}
  window.addEventListener("beforeunload",warn)
  return ()=>window.removeEventListener("beforeunload",warn)
 },[draft])
 const labels=[t("Patrol","Patroli"),t("Follow-up","Tindak lanjut"),t("History","Riwayat"),t("Analysis","Analisis")]
 const statuses={draft:t("Draft","Draf"),open:t("Open","Terbuka"),closed:t("Closed","Selesai")}
 const categories:Record<string,string>={GMP:"GMP","5R":"5R",HSE:t("Safety","K3"),DOC:t("Documents","Dokumen"),HY:t("Hygiene","Higiene"),MT:t("Maintenance","Perawatan"),OTHER:t("Other","Lainnya")}
 const bones=[t("People","Manusia"),t("Machine","Mesin"),"Material",t("Method","Metode"),t("Measurement","Pengukuran"),t("Environment","Lingkungan")]
 const risks:Record<string,string>={low:t("Low","Rendah"),medium:t("Medium","Sedang"),high:t("High","Tinggi")}
 const date=(s:string)=>new Date(s).toLocaleString(p.lang==="id"?"id-ID":"en-GB",{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"})
 const book=snapshot?.book??{rounds:[],items:[],version:0}
 const active=book.rounds.find(r=>!r.end)
 const locations=store.rows.filter(r=>r.kind==="department"&&r.v.status!=="Nonaktif")
 const scope=book.rounds.find(r=>r.id===selected)
 const pending=book.items.filter(f=>f.status!=="closed").sort((a,b)=>(a.due||"z").localeCompare(b.due||"z"))
 const late=(f:Finding)=>!!f.due&&f.due<now&&f.status!=="closed"
 const overdue=pending.filter(late).length
 const visible=tab===0?(active?book.items.filter(f=>f.round===active.id):pending.slice(0,5)):tab===1?book.items.filter(f=>(filter==="all"||(filter==="pending"&&f.status!=="closed")||filter===f.status||(filter==="late"&&late(f))||(filter==="today"&&f.due===now&&f.status!=="closed"))&&[f.dept,f.area,f.description,f.pic,categories[f.category]].join(" ").toLowerCase().includes(query.toLowerCase())).sort((a,b)=>(a.due||"z").localeCompare(b.due||"z")):book.items.filter(f=>f.round===selected)
 const warning=error==="conflict"?t("Changes on another device. Local copy retained. Resolve before syncing.","Ada perubahan di perangkat lain. Salinan lokal tetap ada. Selesaikan konflik sebelum sinkronisasi."):error==="photo"?t("Could not process photo. Try JPEG.","Foto gagal diproses. Coba JPEG."):error==="save"?t("Save failed. Keep this screen open and check storage.","Gagal menyimpan. Jangan tutup halaman. Periksa penyimpanan."):t("Sync unavailable. Check connection and retry.","Sinkronisasi gagal. Periksa koneksi lalu coba lagi.")
 function move(n:number){if(location.hash.endsWith("/follow-up"))history.replaceState(null,"","#/patrol");show(n);remove("");select("");window.scrollTo(0,0)}
 async function save(r:Round,f?:Finding,next=false){
  if(!snapshot||lock.current)return
  lock.current=true;wait(true)
  try{
   const local=await repo.save(snapshot,apply(book,r,f))
   set(local);fail("");ask(false)
   if(next)edit(fresh(r));else edit(undefined)
   if(!f){D(r.dept);A(r.area);if(r.end){show(2);select(r.id)}}
   window.scrollTo(0,0)
   if(repo.cloud)attempt(x=>x+1)
  }catch(e){fail(e instanceof Error&&e.message==="CONFLICT"?"conflict":"save")}
  finally{lock.current=false;wait(false)}
 }
 async function changeRound(id:string,restore=false){
 if(!snapshot||lock.current||error==="conflict")return
 lock.current=true;wait(true)
 try{
 const next=await repo.save(snapshot,(restore?restoreRound:removeRound)(book,id))
 set(next);fail("");remove("");select("");if(repo.cloud)attempt(n=>n+1)
 }catch{fail("save")}finally{lock.current=false;wait(false)}
 }
 function fresh(r:Round):Finding{
  return {id:crypto.randomUUID(),at:new Date().toISOString(),round:r.id,dept:r.dept,area:r.area,category:"",risk:"",description:"",action:"",before:[],after:[],due:"",pic:"",status:"draft"}
 }
 function update(change:Partial<Finding>){edit(old=>old?{...old,...change}:old)}
 async function attach(files:File[],side:"before"|"after"){
  if(!files.length||lock.current||(!draft&&!active))return
  const f=draft??fresh(active!)
  edit(f);lock.current=true;wait(true)
  try{
   for(const file of files){
    const id=await repo.attach(file)
    edit(old=>old?{...old,[side]:[...old[side],id]}:old)
   }
   if(error==="photo")fail("")
  }catch{fail("photo")}finally{lock.current=false;wait(false)}
 }
 function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  if(!draft)return
  const mode=((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement)?.value
  if(mode!=="draft"&&!draft.description.trim())return
  if(mode==="close"&&(!draft.action.trim()||!draft.after.length))return
  const r=book.rounds.find(x=>x.id===draft.round)!
  const closed=mode==="close"||draft.status==="closed"
  void save(r,{...draft,status:mode==="draft"?"draft":closed?"closed":"open",closed:closed?draft.closed??new Date().toISOString():undefined},mode==="next")
 }
 const similar=draft?candidates(draft,book.items):[]
 const within=(s:string)=>!!s&&(!from||s>=from)&&(!to||s<=to)
 const period=book.items.filter(f=>f.status!=="draft"&&within(day(new Date(f.at))))
 const audits=store.rows.filter(r=>r.kind==="finding"&&(!(from||to)||within(r.v.start)))
 const group=pareto(audit?audits.map(r=>locations.find(l=>l.id===r.v.department)?.v.abbr||r.v.department||"—"):period.map(f=>categories[f.category]))
 const areas=pareto(period.map(f=>f.dept))
 const counts=new Map<string,Map<string,number>>()
 for(const f of period){
  const row=counts.get(f.dept)??new Map<string,number>()
  row.set(f.category,(row.get(f.category)??0)+1)
  counts.set(f.dept,row)
 }
 const cols=Object.keys(categories).filter(c=>period.some(f=>f.category===c))
 const peak=Math.max(1,...Array.from(counts.values()).flatMap(row=>Array.from(row.values())))
 const count=audit?audits.length:period.length
 const list=<div className="pt-list">{visible.map(f=><div className="pt-row" key={f.id}>
 {f.before[0]&&<Photo id={f.before[0]} repo={repo}/>}
 <button className="pt-edit" title={t("Edit finding","Edit temuan")} onClick={()=>{edit(f);window.scrollTo(0,0)}}><span><strong>{f.description||categories[f.category]||statuses.draft}</strong>
 <small>{f.dept} · {f.area} · {date(f.at)}</small>
 {f.due&&<small className={late(f)?"pt-alert":""}>{late(f)?t("Overdue","Terlambat"):t("Due","Tenggat")} · {f.due} {f.pic}</small>}</span>
 <b>{statuses[f.status]}</b><ChevronRight size={16}/></button></div>)}
 {!visible.length&&<p>{t("No findings here.","Belum ada temuan di sini.")}</p>}</div>
 return <div className="pt" data-view={draft?"edit":tab}>
 <div className="pt-line pt-tools"><small role="status">{busy?t("Processing…","Memproses…"):!snapshot?"…":!repo.cloud?currentSpace()==="demo:Demo Factory"?t("Sample patrols · Changes stay in this browser","Contoh patroli · Perubahan hanya di browser ini"):t("Demo · This browser only","Demo · Hanya di browser ini"):book.version>snapshot.base?t("Saved on device · Sync pending","Tersimpan di perangkat · Menunggu sinkronisasi"):error?t("Device copy","Salinan perangkat"):t("Synced","Tersinkron")}</small>
 {(repo.cloud||error)&&<button disabled={busy} onClick={()=>attempt(x=>x+1)}><RefreshCw size={15}/>{t("Refresh","Muat ulang")}</button>}</div>
 {error&&<p role="alert" className="pt-alert">{warning}</p>}
 <input ref={camera} hidden type="file" accept="image/*" capture="environment" onChange={e=>{void attach(Array.from(e.target.files??[]),"before");e.target.value=""}}/>
 <datalist id="pt-area">{Array.from(new Set(book.rounds.map(r=>r.area))).map(x=><option key={x}>{x}</option>)}</datalist>
 {draft?<form className="pt-card" onSubmit={submit}>
 <div className="pt-line"><h2>{draft.dept} · {draft.area}</h2><button type="button" disabled={busy} onClick={()=>ask(true)}>{t("Cancel","Batal")}</button></div>
 {discard&&<div className="pt-line"><strong>{t("Discard unsaved edits?","Buang perubahan yang belum disimpan?")}</strong><button type="button" onClick={()=>{edit(undefined);ask(false)}}>{t("Discard","Buang")}</button><button type="button" onClick={()=>ask(false)}>{t("Keep editing","Lanjut edit")}</button></div>}
 {(["before","after"] as const).map(side=><div key={side} className="pt-photos">
 <strong>{side==="before"?t("Before","Sebelum"):t("After","Sesudah")}</strong>
 {draft[side].map(id=><span key={id}><Photo repo={repo} id={id}/>{!book.items.find(f=>f.id===draft.id)?.[side].includes(id)&&<button type="button" onClick={()=>update({[side]:draft[side].filter(x=>x!==id)})}>{t("Remove","Hapus")}</button>}</span>)}
 <label className="pt-file"><ImagePlus size={18}/>{t("Add","Tambah")}<input disabled={busy} type="file" multiple accept="image/*" onChange={e=>{void attach(Array.from(e.target.files??[]),side);e.target.value=""}}/></label></div>)}
 <label>{t("Finding","Temuan")} *<textarea required rows={3} value={draft.description} onChange={e=>update({description:e.target.value})}/></label>
 <Dictation append={text=>edit(old=>old?{...old,description:[old.description,text].filter(Boolean).join(" ")}:old)}/>
 <div className="pt-grid">{([["category",t("Category","Kategori"),categories],["risk",t("Risk","Risiko"),risks]] as const).map(([key,label,options])=><label key={key}>{label} *<select required value={draft[key]} onChange={e=>update({[key]:e.target.value,...(key==="category"?{repeat:""}:{})})}><option value="">—</option>{Object.entries(options).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>)}
 <label>PIC<input value={draft.pic} onChange={e=>update({pic:e.target.value})}/></label>
 <label>{t("Follow-up date","Tanggal tindak lanjut")}<input type="date" value={draft.due} onChange={e=>update({due:e.target.value})}/></label></div>
 {similar.length>0&&<label>{t("Same issue as an earlier finding?","Masalah yang sama dengan temuan sebelumnya?")}<select value={draft.repeat||""} onChange={e=>update({repeat:e.target.value})}><option value="">{t("Not confirmed","Belum dikonfirmasi")}</option>{similar.map(f=><option value={f.id} key={f.id}>{date(f.at)} · {f.description}</option>)}</select></label>}
 {active&&active.id===draft.round&&draft.status!=="draft"&&book.items.includes(draft)&&<button type="button" disabled={busy} onClick={()=>edit({...fresh(active),description:draft.description,category:draft.category,risk:draft.risk,pic:draft.pic})}>{t("Use as new finding","Gunakan sebagai temuan baru")}</button>}
 <label>{t("Correction & verification","Koreksi & verifikasi")}<textarea rows={2} value={draft.action} onChange={e=>update({action:e.target.value})}/></label>
 <details><summary>Fishbone · 6M</summary>
 <div className="pt-bones">{bones.map((label,i)=><label key={i}>{label}<textarea rows={2} value={draft.bones?.[i]||""} onChange={e=>{const values=[...draft.bones??[]];values[i]=e.target.value;update({bones:values})}}/></label>)}</div>
 </details>
 <details><summary>{t("Root cause & effectiveness","Akar masalah & efektivitas")} · 5 Why</summary>
 {[0,1,2,3,4].map(i=><label key={i}>{t("Why","Mengapa")} {i+1}<input value={draft.why?.[i]||""} onChange={e=>{const why=[...draft.why??[]];why[i]=e.target.value;update({why})}}/></label>)}
 <label>{t("Verified cause","Penyebab terverifikasi")}<textarea value={draft.cause||""} onChange={e=>update({cause:e.target.value})}/></label>
 <label>{t("Effectiveness check","Evaluasi efektivitas")}<textarea value={draft.effect||""} onChange={e=>update({effect:e.target.value})}/></label></details>
 {draft.status!=="closed"&&<small>{t("To close, add after evidence and verification notes.","Untuk menutup, tambahkan foto sesudah dan catatan verifikasi.")}</small>}
 <fieldset className="pt-actions" disabled={busy}>
 {draft.status==="draft"&&<button formNoValidate value="draft" disabled={!draft.before.length&&!draft.description.trim()}>{t("Save draft","Simpan draf")}</button>}
 <button className="pt-primary" value="save" disabled={!draft.description.trim()}>{t("Save","Simpan")}</button>
 {draft.status==="draft"&&active?.id===draft.round&&<button value="next" disabled={!draft.description.trim()}>{t("Save & next","Simpan & lanjut")}</button>}
 {draft.status!=="closed"&&<button disabled={!draft.after.length||!draft.action.trim()||!draft.description.trim()} value="close">{t("Verify & close","Verifikasi & tutup")}</button>}
 </fieldset></form>:<>
 <div className="pt-tabs">{labels.map((l,i)=><button key={i} aria-pressed={tab===i} onClick={()=>move(i)}>{l}</button>)}</div>
 {tab===0&&<div className="round-layout">
 <div className="pt-card">
 {!active&&<h2>{t("New patrol","Patroli baru")}</h2>}
 {active?<><div className="pt-line"><div><h2>{active.dept} · {active.area}</h2><small>{date(active.start)}</small></div>
 <button disabled={busy} onClick={()=>save({...active,end:new Date().toISOString()})}>{t("Finish patrol","Akhiri patroli")}</button></div>
 <div className="pt-line"><button className="pt-primary" disabled={busy} onClick={()=>camera.current?.click()}><Camera size={20}/>{t("Capture finding","Foto temuan")}</button><button disabled={busy} onClick={()=>edit(fresh(active))}><Plus size={17}/>{t("Manual","Manual")}</button></div></>:
 <form onSubmit={e=>{e.preventDefault();void save({id:crypto.randomUUID(),start:new Date().toISOString(),dept:dept.trim(),area:area.trim()})}}>
 {book.rounds.length>0&&<div className="pt-line"><small>{t("Use recent location","Pakai lokasi terakhir")}</small><button type="button" onClick={()=>{D(book.rounds[0].dept);A(book.rounds[0].area)}}>{book.rounds[0].dept} · {book.rounds[0].area}</button></div>}
<div className="pt-grid"><DepartmentPicker rows={locations} value={dept} select={D}/>
 <label>{t("Area / machine","Area / mesin")}<input list="pt-area" required value={area} onChange={e=>A(e.target.value)}/></label></div>
 <button className="pt-primary" disabled={!snapshot||busy||!dept.trim()||!area.trim()}><Plus size={18}/>{t("Start patrol","Mulai patroli")}</button></form>}
 </div>
 <div className="pt-stats">{([[t("Overdue","Terlambat"),overdue,"late"],[t("Due today","Hari ini"),pending.filter(f=>f.due===now).length,"today"],[statuses.draft,pending.filter(f=>f.status==="draft").length,"draft"]] as const).map(([l,n,k])=><button key={k} onClick={()=>{choose(k);search("");move(1)}}><strong className={k==="late"&&n?"pt-alert":""}>{n}</strong>{l}</button>)}</div>
 <section className="round-list"><h2>{active?t("This patrol","Sesi ini"):t("Next follow-ups","Tindak lanjut terdekat")}</h2>{list}</section></div>}
 {tab===1&&<><div className="pt-grid"><label>{t("Search","Cari")}<input value={query} onChange={e=>search(e.target.value)}/></label><label>Status<select value={filter} onChange={e=>choose(e.target.value)}>{Object.entries({all:t("All","Semua"),pending:t("Pending","Tertunda"),late:t("Overdue","Terlambat"),today:t("Due today","Hari ini"),...statuses}).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label></div>{list}</>}
 {tab===2&&(scope?<><div className="pt-line pt-tools"><button onClick={()=>select("")}>{t("All rounds","Semua sesi")}</button><button onClick={()=>window.print()}><Printer size={16}/>{t("Print / PDF","Cetak / PDF")}</button></div>
 <h2>{scope.dept} · {scope.area}</h2><small>{date(scope.start)} – {scope.end?date(scope.end):"…"}</small>
 <strong>{visible.length} {t("records","catatan")} · {visible.filter(f=>f.status==="closed").length} {statuses.closed}</strong>{list}
 <div className="pt-report">{visible.map(f=><div key={f.id}><h3>{f.description} · {statuses[f.status]}</h3><p>{categories[f.category]} · {risks[f.risk]} · {f.pic} {f.due}</p><p>{f.action} {f.closed&&date(f.closed)}</p>{(["before","after"] as const).map(side=><div key={side}>{side==="before"?t("Before","Sebelum"):t("After","Sesudah")}{f[side].map(id=><Photo key={id} repo={repo} id={id}/>)}</div>)}</div>)}</div></>:<div className="round-cards">{book.rounds.map(r=>{
 const count=book.items.filter(f=>f.round===r.id).length
 return <article key={r.id}>
 <button className="round-open" onClick={()=>select(r.id)}><span><strong>{r.dept} · {r.area}</strong><small>{date(r.start)}</small></span><ChevronRight size={18}/></button>
 <div className="ws-line"><b>{r.end?t("Finished","Selesai"):t("Active","Aktif")} · {count} {t("records","catatan")}</b>
 <button className="round-delete" disabled={busy||error==="conflict"} onClick={()=>remove(r.id)}>{t("Delete","Hapus")}</button></div>
 {removing===r.id&&<div role="alert"><p>{t("Move this patrol and its records to trash?","Pindahkan sesi ini beserta seluruh catatannya ke sampah?")} ({count})</p>
 <div className="ws-line"><button disabled={busy} onClick={()=>remove("")}>{t("Cancel","Batal")}</button><button className="round-delete" disabled={busy} onClick={()=>changeRound(r.id)}>{t("Move to trash","Pindahkan ke sampah")}</button></div></div>}
 </article>})}
 {!book.rounds.length&&<p>{t("No patrols yet.","Belum ada sesi patroli.")}</p>}
 {!!book.trash?.length&&<details className="ws-panel"><summary>{t("Trash","Sampah")} · {book.trash.length}</summary>{book.trash.map(({round:r,items})=><div key={r.id} className="ws-line"><span>{r.dept} · {r.area} · {date(r.start)} ({items.length})</span>
 {!r.end&&active?<small>{t("Finish the active patrol first","Selesaikan patroli aktif dulu")}</small>:<button disabled={busy||error==="conflict"} onClick={()=>changeRound(r.id,true)}>{t("Restore","Pulihkan")}</button>}</div>)}</details>}
 </div>)}
 {tab===3&&<div className="pt-card">
 <label>{t("Source","Sumber")}<select value={audit?"audit":"patrol"} onChange={e=>source(e.target.value==="audit")}><option value="patrol">{labels[0]}</option><option value="audit">{t("Internal audit","Audit internal")}</option></select></label>
 <div className="pt-grid"><label>{audit?t("Action start from","Mulai tindakan dari"):t("From","Dari")}<input type="date" max={to} value={from} onChange={e=>start(e.target.value)}/></label><label>{t("Until","Sampai")}<input type="date" min={from} value={to} onChange={e=>end(e.target.value)}/></label></div>
 <h2>{count} {t("findings","temuan")}</h2>
 {!audit&&<><small>{book.rounds.filter(r=>within(day(new Date(r.start)))&&r.end).length} {t("finished patrols · drafts excluded","patroli selesai · draf tidak dihitung")}</small>
 <details><summary>{period.filter(f=>f.repeat).length} {t("confirmed repeats","temuan berulang terkonfirmasi")} · {count?Math.round(period.filter(f=>f.repeat).length/count*100)+"%":"—"}</summary>{period.filter(f=>f.repeat).map(f=><p key={f.id}>{f.dept} · {f.description} ← {book.items.find(i=>i.id===f.repeat)?.description}</p>)}</details></>}
 <h2>Pareto · {audit?t("Department","Departemen"):t("Category","Kategori")}</h2>
 <small>{t("Findings and cumulative percentage","Jumlah temuan dan persentase kumulatif")}</small>
 {group.map(g=><div key={g.label}><div className="pt-line"><strong>{g.label}</strong><span>{g.count} · {g.percent}%</span></div><div className="pt-bar"><div style={{width:g.count/count*100+"%"}}/></div></div>)}
 {!audit&&areas.length>0&&<><h2>{t("Findings by department","Sebaran temuan per departemen")}</h2>
 <div className="pt-heat" tabIndex={0}><table><thead><tr><th>{t("Department","Departemen")}</th>{cols.map(c=><th key={c}>{categories[c]}</th>)}<th>Total</th></tr></thead>
 <tbody>{areas.map(g=><tr key={g.label}><th>{g.label}</th>{cols.map(c=>{
 const n=counts.get(g.label)?.get(c)??0
 return <td key={c} style={{backgroundColor:"color-mix(in srgb,var(--accent) "+Math.round(32*n/peak)+"%, var(--paper))"}}>{n}</td>})}<td>{g.count}</td></tr>)}</tbody></table></div></>}
 </div>}
 </>}</div>
}
