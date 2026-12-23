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
 if(cloudLogout)return <div className="workspace-picker"><strong>AMS · {team?.role}</strong><small>{t("Test data only · UNA local","Simulasi saja · UNA lokal")}</small><button onClick={async()=>{if(isSaving())return;try{await cloudLogout?.()}finally{resetTeam(false)}}}>{t("Sign out","Keluar")}</button></div>
 function change(value:string){
  if(isSaving()){setError(t("Save in progress. Try again.","Sedang menyimpan. Coba lagi."));return}
  if(value==="new"||value==="legacy"){
   const n=prompt(t("Workspace name","Nama workspace"))?.trim();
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
export function WorkspaceOverview(){
 const {t}=useApp(),s=useAuditStore();
 const stats=[[t("Audit programs","Program audit"),s?.rows.filter(r=>r.kind==="program").length??0,"internal/program"],[t("Open findings","Temuan terbuka"),s?.rows.filter(r=>r.kind==="finding"&&r.v.status!=="Closed").length??0,"internal/finding"],[t("Registered documents","Dokumen terdaftar"),s?.rows.filter(r=>r.kind==="document").length??0,"documents"],[t("Document relationships","Hubungan dokumen"),s?.mapping?.links.length??0,"documents/mapping"]] as const;
 return <section className="panel panel-pad workspace-overview"><h2>{cloudLogout?"AMS · "+team?.role+"":spaceLabel(currentSpace())}</h2>
 {!cloudLogout && currentSpace()==="demo:Demo Factory" && <p>{t("Fictional factory · Trace a maintenance record from form to manual.","Pabrik fiktif · Telusuri catatan perawatan dari formulir hingga manual.")} <a href="#/documents/mapping/visual">{t("Explore mapping","Jelajahi peta")} · FR-ENG-100</a></p>}
 <div className="workspace-stats">{stats.map(([label,value,path])=><a key={path} href={"#/"+path}><span>{label}</span><strong>{s?value:"—"}</strong></a>)}</div></section>
}

