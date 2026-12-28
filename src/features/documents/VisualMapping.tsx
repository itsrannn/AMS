import {useEffect,useId,useMemo,useRef,useState} from "react";
import type {PointerEvent} from "react";
import {Search,ZoomIn,ZoomOut,Maximize,RotateCcw,Network} from "lucide-react";
import {useApp} from "../../app/context";
import {useAuditLanguage} from "../internal-audit/language";
import type {Workspace} from "./model";
import {makeGraph,CARD_H,CARD_W,type Point} from "./graph";

const categories:Record<string,string>={IM:"manual",IMN:"manual",MAN:"manual",IPR:"procedure",SOP:"procedure",PR:"procedure",WI:"wi",FR:"form",IFR:"form",MS:"spec"};
function kind(code:string){return categories[code.toUpperCase().split("-")[0]]??"other"}
function anchor(a:Point,b:Point):Point{
 const dx=b.x-a.x,dy=b.y-a.y;
 const factor=Math.max(Math.abs(dx)/(CARD_W/2+2),Math.abs(dy)/(CARD_H/2+2),0.001);
 return {x:a.x+CARD_W/2+dx/factor,y:a.y+CARD_H/2+dy/factor}
}
export default function VisualMapping({w,focus,onFocus,onRelationships}:{w:Workspace,focus:string,onFocus:(id:string)=>void,onRelationships?:()=>void}){
 const {t}=useApp(),{ui}=useAuditLanguage();
 const [query,setQuery]=useState(""),[depth,setDepth]=useState("2"),[zoom,setZoom]=useState(1),[offsets,setOffsets]=useState<Record<string,Point>>({});
 const viewport=useRef<HTMLDivElement>(null), marker=useId().replace(/:/g,"");
 const drag=useRef<{id:string,x:number,y:number,dx:number,dy:number,moved:boolean}|null>(null);
 const found=useMemo(()=>{const q=query.trim().toLowerCase();if(!q)return [];return w.docs.filter(d=>d.code.toLowerCase().includes(q)||d.title.toLowerCase().includes(q)).sort((a,b)=>Number(b.code.toLowerCase()===q)-Number(a.code.toLowerCase()===q)||a.code.localeCompare(b.code))},[query,w.docs]);
 const graph=useMemo(()=>makeGraph(w,focus,depth==="all"?Infinity:Number(depth)),[w,focus,depth]);
 const positions=new Map(graph.nodes.map(n=>[n.doc.id,{x:n.x+(offsets[n.doc.id]?.x??0),y:n.y+(offsets[n.doc.id]?.y??0)}]));
 const doc=w.docs.find(d=>d.id===focus);
 const root=graph.nodes.find(n=>n.doc.id===focus);
 useEffect(()=>{
  const box=viewport.current;
  if(!box||!root)return;
  box.scrollLeft=Math.max(0,(root.x+CARD_W/2)*zoom-box.clientWidth/2);
  box.scrollTop=Math.max(0,(root.y+CARD_H/2)*zoom-box.clientHeight/2);
 },[root,zoom]);
 function choose(id:string){setQuery("");setOffsets({});setZoom(1);onFocus(id)}
 function start(e:PointerEvent<HTMLButtonElement>,id:string){if(e.button!==0)return;drag.current={id,x:e.clientX,y:e.clientY,dx:offsets[id]?.x??0,dy:offsets[id]?.y??0,moved:false};e.currentTarget.setPointerCapture(e.pointerId)}
 function move(e:PointerEvent<HTMLButtonElement>){const d=drag.current;if(!d)return;const dx=(e.clientX-d.x)/zoom,dy=(e.clientY-d.y)/zoom;if(!d.moved&&Math.abs(dx)+Math.abs(dy)<5)return;d.moved=true;const n=graph.nodes.find(n=>n.doc.id===d.id);if(!n)return;setOffsets(old=>({...old,[d.id]:{x:Math.max(-n.x,Math.min(graph.width-CARD_W-n.x,d.dx+dx)),y:Math.max(-n.y,Math.min(graph.height-CARD_H-n.y,d.dy+dy))}}))}
 const colors=[["manual",t("Manual","Manual")],["procedure",t("Procedure","Prosedur")],["wi","WI"],["form","Form"],["spec",t("Specification","Spesifikasi")],["other",t("Other","Lainnya")]];
 return <section className="dm-card vm">
  <div className="vm-search">
   <label htmlFor="vm-search">{t("Search a document","Cari dokumen")}</label>
   <form onSubmit={e=>{e.preventDefault();if(found[0])choose(found[0].id)}} className="vm-search-row">
    <div className="vm-input"><Search size={18}/><input id="vm-search" type="search" autoComplete="off" value={query} onChange={e=>setQuery(e.target.value)} placeholder={t("Search number or title, e.g. IPR-MRV-001","Cari nomor atau nama, mis. IPR-MRV-001")}/></div>
    <button className="dm-primary" disabled={!found.length}>{t("Search","Cari")}</button>
   </form>
   {query.trim()&&<div className="vm-results" aria-label={t("Search results","Hasil pencarian")}>
    {found.slice(0,15).map(d=><button type="button" key={d.id} onClick={()=>choose(d.id)}><strong>{d.code}</strong><span>{d.title}</span></button>)}
    {!found.length&&<p>{t("No documents found.","Dokumen tidak ditemukan.")}</p>}
    {found.length>15&&<small>{t("Refine search to see more results.","Persempit pencarian untuk melihat hasil lainnya.")}</small>}
   </div>}
  </div>
  {!doc?<div className="vm-empty"><Network size={34}/><h3>{t("Choose a document to explore","Pilih dokumen untuk ditelusuri")}</h3><p>{t("Search by number or title to see its connected documents.","Cari berdasarkan nomor atau nama untuk melihat dokumen yang terhubung.")}</p></div>:<>
   <div className="vm-header"><div><span className="vm-kicker">{t("Selected document","Dokumen fokus")}</span><h2>{doc.code}</h2><p>{doc.title}</p></div>{onRelationships&&<button onClick={onRelationships}>{t("Manage relationships","Kelola hubungan")}</button>}</div>
   <div className="vm-toolbar">
    <div><strong>{graph.nodes.length-1} / {graph.total}</strong> {t("connected documents","dokumen terhubung")} · {graph.edges.length} {t("relationships","relasi")}</div>
    <label>{t("Depth","Kedalaman")} <select aria-label={t("Relationship depth","Kedalaman hubungan")} value={depth} onChange={e=>{setDepth(e.target.value);setOffsets({})}}><option value="1">{t("Direct only","Langsung saja")}</option><option value="2">2 {t("levels","tingkat")}</option><option value="3">3 {t("levels","tingkat")}</option><option value="all">{t("All connections","Semua hubungan")}</option></select></label>
    <div className="vm-controls"><button aria-label={t("Zoom out","Perkecil")} onClick={()=>setZoom(z=>Math.max(.05,z-.15))}><ZoomOut size={18}/></button><span>{Math.round(zoom*100)}%</span><button aria-label={t("Zoom in","Perbesar")} onClick={()=>setZoom(z=>Math.min(2,z+.15))}><ZoomIn size={18}/></button><button aria-label={t("Fit graph","Sesuaikan diagram")} onClick={()=>{const b=viewport.current;if(b)setZoom(Math.min(1,Math.max(.05,Math.min(b.clientWidth/graph.width,b.clientHeight/graph.height))))}}><Maximize size={18}/></button><button aria-label={t("Reset layout","Reset tata letak")} onClick={()=>{setOffsets({});setZoom(1)}}><RotateCcw size={18}/></button></div>
   </div>
   <div className="vm-viewport" ref={viewport} aria-label={t("Relationship diagram","Diagram hubungan")}>
    <div style={{width:graph.width*zoom,height:graph.height*zoom}} className="vm-space">
     <div className="vm-canvas" style={{width:graph.width,height:graph.height,transform:"scale("+zoom+")"}}>
      <svg className="vm-edges" width={graph.width} height={graph.height} aria-hidden="true"><defs><marker id={marker} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse"><path d="M0,0 L8,4 L0,8 Z" fill="currentColor"/></marker></defs>
       {graph.edges.map((l,i)=>{const a=positions.get(l.from)!,b=positions.get(l.to)!,start=anchor(a,b),end=anchor(b,a);const mid={x:(start.x+end.x)/2,y:(start.y+end.y)/2};
        return <g key={i}><line x1={start.x} y1={start.y} x2={end.x} y2={end.y} markerEnd={"url(#"+marker+")"} className={l.from===focus||l.to===focus?"vm-edge-direct":""}/>{graph.nodes.length<=24&&<text x={mid.x} y={mid.y-7} textAnchor="middle">{ui(l.kind)}</text>}<title>{ui(l.kind)} {l.note}</title></g>})}
      </svg>
      {graph.nodes.map(n=>{const p=positions.get(n.doc.id)!,active=n.doc.id===focus;return <button key={n.doc.id} type="button" data-node={n.doc.code} data-level={n.level} data-depth={n.depth} className={"vm-node "+kind(n.doc.code)+(active?" vm-focus":"")} style={{left:p.x,top:p.y,width:CARD_W,height:CARD_H}} aria-pressed={active} title={n.doc.code+" · "+n.doc.title} onPointerDown={e=>start(e,n.doc.id)} onPointerMove={move} onPointerCancel={()=>{drag.current=null}} onClick={e=>{const moved=e.detail>0&&drag.current?.moved;drag.current=null;if(!moved&&!active)choose(n.doc.id)}}><span className="vm-node-type">{colors.find(([k])=>k===kind(n.doc.code))?.[1]}{active?" · "+t("Focus","Fokus"):""}</span><strong>{n.doc.code}</strong><span className="vm-node-title">{n.doc.title}</span></button>})}
     </div>
    </div>
   </div>
   <div className="vm-legend">{colors.map(([k,label])=><span key={k}><i className={k}/>{label}</span>)}<span>{t("Click to refocus · Drag nodes · arrows show saved direction","Klik untuk fokus · Geser dokumen · panah mengikuti arah tersimpan")}</span></div>
   {!graph.total&&onRelationships&&<p>{t("No connected documents yet. Add a relationship to expand the map.","Belum ada dokumen terhubung. Tambahkan hubungan untuk memperluas peta.")}</p>}
   <details className="vm-links"><summary>{t("Relationship details","Detail hubungan")} ({graph.edges.length})</summary>{graph.edges.map((l,i)=><div key={i}><strong>{w.docs.find(d=>d.id===l.from)?.code}</strong> → {ui(l.kind)} → <strong>{w.docs.find(d=>d.id===l.to)?.code}</strong> {l.note&&"· "+l.note}</div>)}</details>
   <small>{t("Parent/form links are placed downward; references/specifications upstream (same-prefix references lateral); related processes lateral. For multiple paths, the shortest path determines layout. Arrows always show recorded links.","Hubungan induk/form ditempatkan ke bawah; acuan/spesifikasi ke atas (acuan prefix sama ke samping); proses terkait ke samping. Jika ada beberapa jalur, jalur terpendek menentukan tata letak. Panah selalu mengikuti relasi tercatat.")}</small>
  </>}
 </section>
}
