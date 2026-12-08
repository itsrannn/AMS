
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Attachments, type Save } from "./Attachments";
import { fields, ids, of, names, groups, findings, lookup, validate, groupStatus, type Row, type Store } from "./model";
import type { Section } from "./report";
import printCss from "./documents.css?raw";
import "./documents.css";

type Patch = Record<string, Record<string, string>>;
export function applyDocumentEdits(s: Store, changes: Patch): Store {
  const next = { ...s, rows: s.rows.map(r => changes[r.id] ? { ...r, v: { ...r.v, ...changes[r.id] } } : r) };
  for (const id of Object.keys(changes)) {
    const old = lookup(s, id), row = lookup(next, id);
    if (!old || !row) throw Error("Data sumber tidak tersedia.");
    validate(next, row, old);
  }
  return next;
}
function dateText(v: string) {
  if (!v) return "—";
  const d = new Date(v + "T12:00:00");
  return Number.isNaN(d.getTime()) ? v : d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
}
function Mark({ color = false }: {color?: boolean}) {
  return <svg className="ia-doc-mark" viewBox="0 0 64 64" aria-label="Logo dokumen"><rect x="2" y="2" width="60" height="60" fill="white" stroke="black" strokeWidth="2"/><path d="M13 2h12v60H13z M39 2h12v31H39z" fill={color ? "#c82127" : "#111"}/></svg>;
}
export function DocumentTemplates({ s, p, section, save }: { s: Store; p: Row; section: Section; save: Save }) {
  const [mode, setMode] = useState(false), [changes, setChanges] = useState<Patch>({}), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const paper = useRef<HTMLDivElement>(null);
  const dirty = Object.keys(changes).length > 0;
  useEffect(() => {
    const fn = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("beforeunload", fn);
    return () => window.removeEventListener("beforeunload", fn);
  }, [dirty]);
  const view = {...s, rows: s.rows.map(r => changes[r.id] ? {...r,v:{...r.v,...changes[r.id]}} : r)};
  const program = lookup(view, p.id)!;
  const gs = groups(view, p.id);
  const plant = lookup(view, program.v.plant);
  const company = plant?.v.company || view.company || "Perusahaan";
  const scheme = names(view, program.v.standards);
  const title = (str: string) => <h3 className="ia-doc-title">{str}</h3>;
  const sign = (a: ReactNode,b: ReactNode) => <table className="ia-doc-sign"><tbody><tr><th>Disetujui Oleh<br/>Act. MR</th><th>Diketahui Oleh<br/>Plant Manager</th></tr><tr><td>{a}</td><td>{b}</td></tr></tbody></table>;
  const field = (r: Row, k: string, label?: string, format?: (v: string)=>string) => {
    const spec = fields[r.kind].find(f => f[0] === k);
    const type = spec?.[2] || "text", name = label || spec?.[1] || k, value = r.v[k] || "";
    const ref = type.includes("@") ? type.split("@")[1] as Row["kind"] : undefined;
    const multi = type.startsWith("*");
    const set = (val: string) => setChanges(old => {
      const patch = { ...old[r.id], [k]: val };
      if (r.kind === "finding" && k === "status" && lookup(s,r.id)?.v.status === "Closed" && val === "In Progress") Object.assign(patch, {closed:"",verified:"",result:"Not Yet Verified",verificationNotes:""});
      return {...old,[r.id]:patch};
    });
    if (!mode) return <span className="ia-doc-value">{format ? format(value) : ref ? names(view,value) || "—" : type === "date" ? dateText(value) : value || "—"}</span>;
    let choices: {id:string; label:string}[] = [];
    if (ref) choices = of(view,ref).filter(x => (r.kind !== "finding" || k !== "department" || ids(lookup(view,r.v.group)?.v.departments).includes(x.id)) && (r.kind !== "finding" || k !== "standard" || ids(program.v.standards).includes(x.id))).map(x => ({id:x.id,label:names(view,x.id)}));
    else if (type.includes("|") || type === "classes") choices = (type === "classes" ? s.classes.split(",") : type.replace(/^\*/,"").split("|")).map(x=>({id:x,label:x}));
    if (ref || choices.length) return <select aria-label={name} className="ia-doc-edit" multiple={multi} value={multi ? ids(value) : value} onChange={e=>set(multi?Array.from(e.target.selectedOptions,o=>o.value).join(","):e.target.value)}>{!multi && <option value="">—</option>}{choices.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select>;
    if (type === "long") return <textarea aria-label={name} className="ia-doc-edit" rows={Math.max(2,Math.ceil(value.length/65))} value={value} onChange={e=>set(e.target.value)}/>;
    return <input aria-label={name} className="ia-doc-edit" type={["date","time","number"].includes(type)?type:"text"} value={value} onChange={e=>set(e.target.value)}/>;
  };
  const period = () => <>{field(program,"start","Awal periode audit")} – {field(program,"end","Akhir periode audit")}</>;
  const plantName = () => field(program,"plant","Plant audit");
  const standards = () => field(program,"standards","Standar audit");
  const code = section.code.split(" / ")[0];
  const gf = (g: Row, k:string) => field(g,k,g.v.name + " — " + (fields.group.find(f=>f[0]===k)?.[1] || k));
  const ff = (f: Row,k:string) => field(f,k,"Temuan "+f.v.seq+" — "+(fields.finding.find(x=>x[0]===k)?.[1]||k));
  const details = (f:Row) => <>{ff(f,"seq")}. {ff(f,"name")} ({ff(f,"department")}) ({ff(f,"standard")})</>;
  const items = (g:Row, cls:string) => {
    const fs=findings(view,g.id).filter(f=>f.v.class===cls);
    return fs.length ? fs.map(f=><div className="ia-doc-item" key={f.id}>{details(f)}</div>) : g.v.status==="Completed" ? "No Finding" : "Not Audited";
  };
  const actions = (g:Row,k:string) => findings(view,g.id).length ? findings(view,g.id).map(f=><div key={f.id} className="ia-doc-item">{f.v.seq}. {ff(f,k)}{k==="correction" && mode && <div>Tindakan korektif: {ff(f,"action")}</div>}</div>) : "N/A";
  const groupClose = (g:Row) => groupStatus(view,g)==="All Findings Closed" ? dateText(g.v.verificationDate || findings(view,g.id).map(x=>x.v.closed).sort().at(-1)||"") : groupStatus(view,g)==="No Finding" ? "N/A" : "Open";
  const retention = () => <table className="ia-doc-retention"><tbody><tr><th>Masa Simpan Dokumen</th><th>Disimpan Oleh</th><th>Tanggal</th></tr><tr><td>{of(view,"template").find(t=>t.v.code===code && t.v.status==="Aktif")?.v.retention || "2 Tahun"}</td><td>MR</td><td/></tr></tbody></table>;
  const heading = (name:string) => <div className="ia-doc-heading"><div>{code ? <><u>P.T. I M C P</u><br/>{code}</> : <Mark/>}</div><div>{title(name)}<strong>{standards()}</strong></div></div>;
  const g = gs.find(g=>"group-"+g.id===section.key);
  const f = gs.flatMap(g=>findings(view,g.id)).find(f=>"capa-"+f.id===section.key);
  const count = (g:Row,cls:string) => {const a=findings(view,g.id).filter(f=>f.v.class===cls);const c=a.filter(f=>f.v.status==="Closed").length;return [a.length,c,a.length-c];};
  const totals=(cls:string)=>gs.reduce((a,g)=>a.map((n,i)=>n+count(g,cls)[i]),[0,0,0]);
  const evidence = (f:Row,cat:string) => {const a=s.files.filter(a=>a.owner===f.id && a.category===cat && !a.pdfFor);return <div className="ia-doc-evidence">{a.length?a.map(x=>x.mime.startsWith("image/")?<img key={x.id} alt={x.description||x.name} src={"data:"+x.mime+";base64,"+x.data}/>:<p key={x.id}>{x.name}</p>):<span>{f.v.noPhoto||"Tidak ada foto"}</span>}</div>;};
  let body: ReactNode;
  if(section.key==="cover") body=<div className="ia-doc-cover"><Mark/><div>{company}</div><div className="ia-doc-cover-title">INTERNAL AUDIT<br/>{standards()}<br/>{plantName()}</div><div className="ia-doc-ornament"><i/><i/><i/></div><table><tbody><tr><td>Date</td><td>{period()}</td></tr><tr><td>Auditor</td><td>{field(program,"team","Tim audit")}</td></tr></tbody></table>{sign(field(program,"mr"),field(program,"manager"))}</div>;
  else if(section.key==="notice") body=<><div><u>P.T. I M C P</u><br/>{code}</div><div className="ia-doc-frame">{title("PEMBERITAHUAN AUDIT")}<p>Departemen : {company} – {plantName()}</p><table className="ia-doc-plain"><tbody>{gs.map(g=><tr key={g.id}><td>{gf(g,"name")}</td><td>{gf(g,"recipients")}</td></tr>)}</tbody></table><table><tbody><tr><td>Perihal</td><td>Jadwal Internal Audit {standards()} ({plantName()})</td></tr><tr><td>Tgl. Audit</td><td>{period()}</td></tr><tr><td>Pimpinan Auditor</td><td>{field(program,"lead")}</td></tr><tr><td>Jadwal & Auditor</td><td>Terlampir</td></tr></tbody></table></div><div className="ia-doc-approval">{field(program,"place")}, {field(program,"notice")}<br/><br/><br/>{field(program,"mr")}<br/>Management Representative</div>{retention()}</>;
  else if(section.key==="schedule") body=<>{heading("JADWAL INTERNAL AUDIT")}<p>Plant : {plantName()} – {plant?.v.location}</p><table><thead><tr>{["No","Dept","Auditor","Tanggal","Waktu","Prosedur/Dokumen Terkait"].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{gs.map(g=><tr key={g.id}><td>{gf(g,"number")}</td><td>{gf(g,"name")}</td><td>{gf(g,"auditors")}</td><td>{gf(g,"date")}</td><td>{gf(g,"start")} – {gf(g,"end")}</td><td className="ia-doc-wide">{gf(g,"documents")}</td></tr>)}</tbody></table><div className="ia-doc-approval">{field(program,"place")}, {field(program,"notice")}<br/>Hormat kami,<br/><br/>{field(program,"mr")}<br/>Management Representative</div>{retention()}</>;
  else if(section.key==="summary") body=<>{title("LAPORAN TEMUAN INTERNAL AUDIT")}<h4>{standards()}<br/>{company} – {plantName()}<br/>{period()}</h4><table className="ia-doc-summary"><thead><tr>{["No","Departemen","Tanggal Audit","Jumlah NCR","Close NCR","Open NCR","Status","Jumlah Observasi","Close Observasi","Open Observasi","Status"].map((t,i)=><th className={[4,8].includes(i)?"ia-doc-green":[5,9].includes(i)?"ia-doc-red":""} key={i}>{t}</th>)}</tr></thead><tbody>{gs.map(g=><tr key={g.id}><td>{gf(g,"number")}</td><td>{gf(g,"name")}</td><td>{gf(g,"date")}</td>{["NCR","Observation"].map(c=>{const [n,cl,op]=count(g,c);return [n,cl,op,n?op?"Open":"Closed":g.v.status==="Completed"?"No Finding":"Not Audited"].map((v,i)=><td key={c+i}>{v}</td>);})}</tr>)}<tr><th colSpan={3}>JUMLAH</th>{["NCR","Observation"].map(c=>[...totals(c),""].map((v,i)=><th key={c+i}>{v}</th>))}</tr></tbody></table><div className="ia-doc-chart"><h4>JUMLAH NCR PER DEPARTEMEN</h4>{gs.map(g=><div className="ia-doc-bar" key={g.id}><span>{g.v.name}</span><i style={{width: (count(g,"NCR")[0]/Math.max(1,...gs.map(x=>count(x,"NCR")[0]))*100)+"%"}}/><b>{count(g,"NCR")[0]}</b></div>)}</div></>;
  else if(section.key==="combined") body=<>{heading("LAPORAN AUDIT INTERNAL")}<h4>{plantName()} ({period()})</h4><table><thead><tr>{["NO","DEPT","TGL AUDIT","NCR","OBSERVASI","ANALISA","TINDAKAN PERBAIKAN","TGL CLOSE"].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{gs.map(g=><tr key={g.id}><td>{gf(g,"number")}</td><td>{gf(g,"name")}</td><td>{gf(g,"date")}</td><td>{items(g,"NCR")}</td><td>{items(g,"Observation")}</td><td>{actions(g,"cause")}</td><td>{actions(g,"correction")}</td><td>{groupClose(g)}</td></tr>)}</tbody></table></>;
  else if(section.key==="divider") body=<div className="ia-doc-divider">LAMPIRAN<br/>LAPORAN TEMUAN<br/>AUDIT INTERNAL</div>;
  else if(g) body=<>{heading("LAPORAN TEMUAN AUDIT INTERNAL")}<table><tbody><tr><td>No. Audit: {gf(g,"number")}</td><td colSpan={2}>SMM ISO / SMLK3 ISO / SMKP ISO / SEDEX / SJPH<br/>{standards()}</td></tr><tr><td colSpan={2}>Departemen : {gf(g,"name")}</td><td>Tanggal : {gf(g,"date")}</td></tr><tr><td colSpan={2}>Auditee : {gf(g,"auditees")}</td><td>Auditor : {gf(g,"auditors")}</td></tr><tr><td colSpan={3}>Perincian Temuan Audit Internal :</td></tr><tr><td colSpan={3}><strong>{findings(view,g.id).some(f=>f.v.class==="NCR")?"☒":"☐"} Ketidaksesuaian :</strong>{items(g,"NCR")}</td></tr><tr><td colSpan={3}><strong>{findings(view,g.id).some(f=>f.v.class==="Observation")?"☒":"☐"} Observasi :</strong>{items(g,"Observation")}</td></tr></tbody></table><table><thead><tr><th>Analisa Penyebab ketidaksesuaian dan Observasi</th><th>Perincian Tindakan Perbaikan dan/atau Tindakan Pencegahan</th></tr></thead><tbody><tr><td>{actions(g,"cause")}</td><td>{actions(g,"correction")}</td></tr></tbody></table><table><tbody><tr><td>Auditor,<br/><br/>{gf(g,"auditors")}</td><td>Auditee,<br/><br/>{gf(g,"auditees")}</td><td>Target Selesai:<br/>{findings(view,g.id).length?dateText(findings(view,g.id).map(x=>x.v.target).sort().at(-1)||""):"N/A"}</td></tr><tr><td colSpan={3}>Verifikasi Hasil Tindakan Perbaikan dan/atau Tindakan Pencegahan</td></tr><tr><td>Hasil Verifikasi<br/>{gf(g,"result")}</td><td colSpan={2}>{gf(g,"verificationNotes")}</td></tr><tr><td>Auditor,<br/><br/>{gf(g,"verifier")}</td><td>Auditee,<br/><br/></td><td>Tanggal selesai:<br/>{mode?gf(g,"verificationDate"):groupClose(g)}</td></tr></tbody></table>{retention()}</>;
  else if(f) body=<><div className="ia-doc-capa-heading"><Mark color/>{standards()}</div><table className="ia-doc-capa"><tbody><tr><th rowSpan={2}>Department</th><td rowSpan={2}>{ff(f,"department")}</td>{["Start Date","Closed Date","PIC","Status","Approved"].map(t=><th key={t}>{t}</th>)}</tr><tr>{["start","closed","pic","status","approval"].map(k=><td key={k}>{ff(f,k)}</td>)}</tr><tr><th>Finding</th><td colSpan={6}>{details(f)}</td></tr></tbody></table><div className="ia-doc-capa-grid"><div><h4 className="ia-doc-before">BEFORE</h4>{evidence(f,"Before")}<div className="ia-doc-capa-field"><b className="ia-doc-green">Root Cause</b><div>{ff(f,"cause")}</div></div></div><div><h4 className="ia-doc-after">AFTER</h4>{evidence(f,"After")}<div className="ia-doc-capa-field"><b className="ia-doc-after">Correction</b><div>{ff(f,"correction")}</div></div><div className="ia-doc-capa-field"><b className="ia-doc-before">Corrective Action</b><div>{ff(f,"action")}</div></div></div></div></>;
  else body=<p>Lampiran eksternal. Gunakan pratinjau PDF atau unduh file asli.</p>;
  async function persist() {setBusy(true);setError("");try{await save(applyDocumentEdits(s,changes),"Edit dokumen "+section.key);setChanges({});setMode(false);}catch(e){setError(String(e));}finally{setBusy(false);}}
  function print() {
    const w=window.open("","_blank","width=1000,height=800");
    if(!w || !paper.current){setError("Izinkan pop-up untuk mencetak.");return;}
    w.opener=null;
    w.document.open();
    w.document.write("<!doctype html><html><head><meta charset='utf-8'><title>Dokumen audit</title><style>"+printCss+"\n@page{size:A4 "+(section.landscape?"landscape":"portrait")+";margin:10mm} .ia-doc-paper{width:100%!important;min-height:0!important;box-shadow:none!important;margin:0!important;padding:0!important}</style></head><body>"+paper.current.outerHTML+"</body></html>");
    w.document.close();
    w.addEventListener("load",()=>w.print(),{once:true});
    if(w.document.readyState==="complete") w.print();
  }
  if(section.file) return null;
  return <div className="ia-doc-editor">
    <div className="button-list"><button disabled={busy} onClick={()=>{if(dirty&&!confirm("Buang perubahan yang belum disimpan?"))return;setChanges({});setMode(!mode);setError("");}}>{mode?"Batal edit":"Edit isi dokumen"}</button>{mode?<button className="primary" disabled={!dirty||busy} onClick={()=>void persist()}>Simpan perubahan dokumen</button>:<button onClick={print}>Cetak format template / Simpan PDF</button>}</div>
    <p className="ia-doc-hint">{mode?"Field biru terhubung ke data utama. Simpan sekali untuk memperbarui semua laporan.":"Mode dokumen · data langsung dari ruang audit."}</p>{error&&<p role="alert">{error}</p>}
    <div className="ia-doc-scroll"><div ref={paper} className={"ia-doc-paper "+(section.landscape?"landscape":"portrait")}>{body}</div></div>
    {f && mode && !dirty && <Attachments s={s} owner={f.id} save={save} categories={["Before","After","Supporting"]}/>}
    {f && mode && dirty && <p>Simpan perubahan isi sebelum mengunggah lampiran.</p>}
  </div>;
}
