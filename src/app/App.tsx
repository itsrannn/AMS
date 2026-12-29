import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  Network, Camera, BookOpen,
  Files, GitCompare, Database, ListChecks, ChevronDown, FileText, Users, Building2, Archive,
  ShieldCheck,
  LayoutDashboard,
  CalendarDays,
  ClipboardList,
  Settings as Gear,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronRight,
  MonitorPlay,
  Printer,
  Menu,
  Factory,
  Moon,
  Sun,
  Globe2,
  HardDrive,
  Check,
  Clock3,
  CalendarMinus,
  ChartColumn,
  Maximize,
  ArrowUpRight,
  X,
} from "lucide-react";
import { parseISO } from "date-fns";
import { Context, vocabulary, type Page, type Dialog } from "./context";
import { calculate } from "../features/una-planning/engine";
import {
  schema,
  demo,
  fresh,
  type Plan,
  type Scenario,
} from "../features/una-planning/model";
import { localAdapter } from "../features/una-planning/data";
import {
  Calendar,
  DateForm,
  ExceptionDates,
} from "../features/una-planning/Calendar";
import {
  Configuration,
  Schedule,
} from "../features/una-planning/Configuration";
import {
  Records,
  ShutdownForm,
  Submission,
  SubmissionForm,
} from "../features/una-planning/Records";
import {
  Insights,
  MetricsCards,
  ScenarioControl,
  WindowHeader,
} from "../features/una-planning/Overview";
import { Settings } from "./Settings";
import { Modal, Disclaimer, Badge, Notice } from "../components/Common";
const WorkspacePicker = lazy(() => import("./StagingWorkspace").then(m=>({default:m.WorkspacePicker})));
const WorkspaceOverview = lazy(() => import("./StagingWorkspace").then(m=>({default:m.WorkspaceOverview})));
const studioEnabled=import.meta.env.MODE!=="legacy";
const staging=import.meta.env.MODE==="staging";
const Tracker = lazy(()=>import("../features/documents/Tracker"));
const Patrol = lazy(()=>import("../features/patrol/Patrol"));
const Internal = lazy(() => import("../features/internal-audit/Internal"));
const TeamGate=lazy(()=>import("../features/internal-audit/CloudPanel"))
const privateMode=typeof window!=="undefined"&&!!sessionStorage.getItem(staging?"ams.staging.team.v1":"ams.production.team.v1")
import {planKey} from "../features/internal-audit/cloud"
import "./controls.css"
const compactKey=staging?"ams.staging.compact":"ams.production.compact"
const storage = () => localAdapter(privateMode?{
 getItem:()=>sessionStorage.getItem(planKey),
 setItem:(_:string,value:string)=>sessionStorage.setItem(planKey,value),
 removeItem:()=>sessionStorage.removeItem(planKey)
}:staging?window.localStorage:{
 getItem:()=>localStorage.getItem("ams.production.demo.una.v1"),
 setItem:(_:string,value:string)=>localStorage.setItem("ams.production.demo.una.v1",value),
 removeItem:()=>localStorage.removeItem("ams.production.demo.una.v1")
});
function route(): Page {
  const path = location.hash.slice(1).replace(/^\//, "");
  if (studioEnabled && (path === "patrol"||path==="patrol/follow-up")) return "patrol";
  if ((path === "documents" || path.startsWith("documents/")) && studioEnabled) return "documents";
  if ((path === "internal" || path.startsWith("internal/")))
    return "internal";
  return path === "dashboard" || path === "settings" ? path : !path && studioEnabled ? "dashboard" : "planning";
}
function initial() {
  try {
    return { p: storage().load() || (privateMode?fresh():demo()), error: false };
  } catch {
    return { p: fresh(), error: true };
  }
}
export function App() {
  const [loaded] = useState(initial),
    [p, setP] = useState(loaded.p),
    [page, setPage] = useState<Page>(route),
    [scenario, setScenario] = useState<Scenario>("proposed");
  const [dialog, open] = useState<Dialog>(null),
    [collapsed, collapse] = useState(()=>studioEnabled&&localStorage.getItem(compactKey)==="1"),
    [drawer, setDrawer] = useState(false),
    [present, setPresent] = useState(false);
  const [tab, setTab] = useState<"calendar" | "analysis" | "submission">(
      "calendar",
    ),
    [message, notify] = useState(""),
    [storageError, setStorageError] = useState(loaded.error);
  const [activePath,setActivePath]=useState(()=>location.hash.slice(2).split("?")[0]|| (studioEnabled?"dashboard":"planning"));
  const [auditMenu,setAuditMenu]=useState(()=>location.hash.startsWith("#/internal")),[masterMenu,setMasterMenu]=useState(()=>/^#\/internal\/(plant|department|person|standard|document)$/.test(location.hash));
  useEffect(()=>{if(studioEnabled)localStorage.setItem(compactKey,collapsed?"1":"0")},[collapsed])
  const [saved, setSaved] = useState(false);
  const mobileToggle = useRef<HTMLButtonElement>(null);
  const m = useMemo(() => calculate(p, scenario), [p, scenario]);
  const conflicts = useMemo(() => calculate(p).invalid.size, [p]);
  const t = (en: string, id: string) => (p.lang === "en" ? en : id);
  const label = (v: string) => (vocabulary[v] ? t(...vocabulary[v]) : v);
  const fmt = (
    d: string,
    opts: Intl.DateTimeFormatOptions = {
      day: "numeric",
      month: "short",
      year: "numeric",
    },
  ) =>
    new Intl.DateTimeFormat(p.lang === "en" ? "en-GB" : "id-ID", opts).format(
      parseISO(d),
    );
  const weekday = (n: number, short = false) =>
    fmt("2024-01-" + String(7 + n).padStart(2, "0"), {
      weekday: short ? "short" : "long",
    });
  function save(newPlan: Plan) {
    if (!schema.safeParse(newPlan).success) {
      notify(
        t(
          "Check the dates and field values.",
          "Periksa tanggal dan nilai isian.",
        ),
      );
      return false;
    }
    try {
      storage().save(newPlan);
      setP(newPlan);
      setStorageError(false);
      setSaved(true);
      return true;
    } catch {
      setStorageError(true);
      notify(
        t(
          "Storage failed. Export a backup and check browser storage.",
          "Penyimpanan gagal. Ekspor cadangan dan periksa penyimpanan browser.",
        ),
      );
      return false;
    }
  }
  function clear() {
    try {
      storage().clear();
      setP(fresh());
      setStorageError(false);
      setSaved(false);
      notify(t("Local AMS data cleared", "Data lokal AMS dihapus"));
    } catch {
      setStorageError(true);
    }
  }
  function go(next: Page) {
    location.assign("#/" + next);
    setPage(next);
    setActivePath(next);
    setDrawer(false);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    const fn = () => {
      if(studioEnabled&&location.hash==="#/login"){location.reload();return}
      setPage(route());window.scrollTo(0,0);
      const path=location.hash.slice(2).split("?")[0]||"dashboard";setActivePath(path);
      if(path==="internal"||/^internal\/(program|group|finding|monitor|reports|archives)$/.test(path))setAuditMenu(true);
      if(/^internal\/(plant|department|person|standard|document)$/.test(path))setMasterMenu(true);
      setDrawer(false);
    };
    window.addEventListener("hashchange", fn);
    return () => window.removeEventListener("hashchange", fn);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = p.theme;
    document.documentElement.lang = p.lang;
  }, [p.theme, p.lang]);
  useEffect(() => {
    if (!message) return;
    const id = setTimeout(() => notify(""), 6000);
    return () => clearTimeout(id);
  }, [message]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPresent(false);
        setDrawer(false);
      }
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  const title = activePath==="internal/settings"?t("Workspace Settings","Pengaturan workspace"):activePath==="documents/changes" && studioEnabled ? t("Document Change Tracker","Riwayat perubahan dokumen") : page === "patrol" ? t("Daily Patrol","Patroli harian") : page === "documents" ? (({ "documents/mapping":t("Document Mapping","Peta hubungan"),"documents/mapping/visual":t("Visual Mapping","Visual Mapping"),"documents/mapping/matrix":t("Relationship Matrix","Matriks hubungan"),"documents/review":t("Review Projects","Proyek review"),"documents/impact":t("Revision Impact","Dampak revisi")} as Record<string,string>)[activePath] ?? t("Document Register","Master dokumen")) :
    page === "internal"
      ? t("Internal Audit", "Audit Internal")
      : page === "planning"
        ? t("UNA Planning", "Perencanaan UNA")
        : page === "dashboard"
          ? t("Dashboard", "Dasbor")
          : t("Settings", "Pengaturan");
  const dialogs = {
    config: t("Audit configuration", "Konfigurasi audit"),
    schedule: t("Operating schedule", "Jadwal operasi"),
    shutdown: t("Add shutdown period", "Tambah periode shutdown"),
    dates: t(
      "Holidays and additional closures",
      "Hari libur dan penutupan tambahan",
    ),
    submission: t("SGS arrival details", "Detail kedatangan SGS"),
    blackouts: t("Add blackout dates", "Tambah tanggal blackout"),
  };
  const nav = (id: Page, Icon: typeof Gear, name: string) => (
    <button
      title={name}
      aria-current={page === id ? "page" : undefined}
      className={"nav " + (page === id ? "active" : "")}
      onClick={() => go(id)}
    >
      <Icon />
      <span>{name}</span>
    </button>
  );
  const childNav=(path:string,Icon:typeof Gear,name:string)=>{
    const selected=activePath===path||(path==="documents/mapping"&&activePath.startsWith("documents/mapping/"))||(path==="internal/program"&&activePath==="internal")||(path==="documents"&&activePath==="documents/register");
    return <button title={name} aria-current={selected?"page":undefined} className={"nav subnav "+(selected?"active":"")} onClick={()=>{location.assign("#/"+path);setDrawer(false);window.scrollTo(0,0)}}><Icon/><span>{name}</span></button>
  };
  const section=page==="documents"?t("Documents","Dokumen"):page==="internal"?t("Audit & administration","Audit & administrasi"):page==="planning"?"UNA":t("Workspace","Ruang kerja")
  const shell=(<>
      <div
        className={
          (studioEnabled?"shell studio ":"shell ") +
          (collapsed ? "collapsed " : "") +
          (drawer ? "drawer " : "") +
          (present ? "presentation" : "")
        }
      >
        {drawer && (
          <button
            className="scrim"
            aria-label={t("Close navigation", "Tutup navigasi")}
            onClick={() => {
              setDrawer(false);
              mobileToggle.current?.focus();
            }}
          />
        )}
        <aside id="app-navigation">
          <div className="brand">
            <div className="brand-icon">
              <ShieldCheck size={26} />
            </div>
            <div>
              <strong>AMS</strong>
              <small>{studioEnabled?t("Audit workspace","Ruang kerja audit"):"Integrated Management System"}</small>
            </div>
          </div>
          {studioEnabled ? <>
          <div className="ams-nav-scroll">
            {nav("dashboard", LayoutDashboard, t("Dashboard", "Dasbor"))}
            {nav("patrol",Camera,t("Daily Patrol","Patroli harian"))}
            <div className="nav-group">{t("Audit Management","Manajemen Audit")}</div>
            <button className="nav group-toggle" aria-expanded={auditMenu} onClick={()=>{setAuditMenu(!auditMenu);if(collapsed)collapse(false)}}><ClipboardList/><span>{t("Internal Audit","Audit Internal")}</span><ChevronDown size={13}/></button>
            {auditMenu&&<>
              {childNav("internal/program", ClipboardList,t("Audit Program","Program audit"))}
              {childNav("internal/group", CalendarDays,t("Audit Execution","Jadwal & grup audit"))}
              {childNav("internal/finding", ListChecks,t("Findings & CAPA","Temuan audit"))}
              {childNav("internal/monitor", ChartColumn,t("Monitoring","Monitoring"))}
              {childNav("internal/reports", FileText,t("Reports","Dokumen & laporan"))}
              {childNav("internal/archives", Archive,t("Archives","Arsip audit"))}
            </>}
            {nav("planning",CalendarDays,t("External Audit / UNA","Audit Eksternal / UNA"))}
            <div className="nav-group">{t("Document Management","Manajemen Dokumen")}</div>
            {childNav("documents",Files,t("Document Register","Master dokumen"))}
            {childNav("documents/changes",ListChecks,t("Document Change Tracker","Riwayat perubahan dokumen"))}
            {childNav("documents/mapping",Network,t("Document Mapping","Peta hubungan"))}
            {childNav("documents/review",ListChecks,t("Review Projects","Proyek review"))}
            {childNav("documents/impact",GitCompare,t("Revision Impact","Dampak revisi"))}
            <div className="nav-group">{t("Administration","Administrasi")}</div>
            <button className="nav group-toggle" aria-expanded={masterMenu} onClick={()=>{setMasterMenu(!masterMenu);if(collapsed)collapse(false)}}><Database/><span>{t("Master Data","Data induk")}</span><ChevronDown size={13}/></button>
            {masterMenu&&<>
              {childNav("internal/plant",Building2,t("Plants","Plant"))}
              {childNav("internal/department",Database,t("Departments","Departemen"))}
              {childNav("internal/person",Users,t("Personnel","Personel"))}
              {childNav("internal/standard",FileText,t("Standards & Clauses","Standar & klausul"))}
              {childNav("internal/document",Files,t("Document Metadata","Prosedur & dokumen"))}
            </>}
            {childNav("internal/templates",FileText,t("Template Library","Template dokumen"))}
            {childNav("internal/settings",Gear,t("Workspace Settings","Pengaturan workspace"))}
          </div>
          <Suspense fallback={null}><WorkspacePicker/></Suspense>
          </> : <>
          <div className="nav-group">{t("Workspace", "Ruang kerja")}</div>
          {nav("dashboard", LayoutDashboard, t("Dashboard", "Dasbor"))}
          {nav("planning", CalendarDays, t("UNA Planning", "Perencanaan UNA"))}
          <div className="nav-group">
            {t("Audit management", "Manajemen audit")}
          </div>
          {import.meta.env.MODE === "staging"
            ? nav(
                "internal",
                ClipboardList,
                t("Internal Audit", "Audit Internal"),
              )
            : (
                [
                  [ClipboardList, t("Audit Findings", "Temuan Audit")],
                  [ClipboardList, t("Corrective Actions", "Tindakan Korektif")],
                  [ClipboardList, t("Audit Reports", "Laporan Audit")],
                ] as const
              ).map(([Icon, name]) => (
                <div
                  key={name}
                  className="nav future"
                  title={name + " · " + t("Coming soon", "Segera hadir")}
                >
                  <Icon />
                  <span>
                    {name}
                    <small>{t("Coming soon", "Segera hadir")}</small>
                  </span>
                </div>
              ))}
          {import.meta.env.MODE === "staging" && nav("documents", Network, t("Documents","Dokumen"))}
          </>}
          <div className="nav-bottom">
            {nav("settings", Gear, t("Settings", "Pengaturan"))}
            <button
              className="nav collapse"
              onClick={() => collapse(!collapsed)}
              aria-label={t("Toggle sidebar", "Ubah bilah sisi")}
            >
              {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
              <span>{t("Collapse sidebar", "Ciutkan menu")}</span>
            </button>
          </div>
        </aside>
        <main>
          <header className="topbar">
            {studioEnabled&&<div className="studio-path"><BookOpen size={17}/>{section}</div>}
            {import.meta.env.MODE === "staging" && (
              <strong className="stage-mark">STAGING</strong>
            )}
            <div className="breadcrumbs">
              <button
                ref={mobileToggle}
                className="mobile-toggle icon"
                onClick={() => setDrawer(!drawer)}
                aria-label={t("Open navigation", "Buka navigasi")}
              >
                <Menu />
              </button>
              {!studioEnabled&&<><Factory size={16} />
              {t("Workspace", "Ruang kerja")}
              <ChevronRight size={13} />
              <strong>{title}</strong></>}
            </div>
            <div className="top-actions">
              {studioEnabled&&!privateMode&&<a href="#/login" className="studio-login">{t("Sign in","Masuk")}</a>}
              <button
                className="lang"
                aria-label={t(
                  "Switch to Bahasa Indonesia",
                  "Switch to English",
                )}
                onClick={() =>
                  save({ ...p, lang: p.lang === "en" ? "id" : "en" })
                }
              >
                <Globe2 size={15} />
                {p.lang.toUpperCase()}
              </button>
              <button
                className="icon"
                aria-label={t("Toggle theme", "Ubah tema")}
                onClick={() =>
                  save({ ...p, theme: p.theme === "dark" ? "light" : "dark" })
                }
              >
                {p.theme === "light" ? <Moon size={17} /> : <Sun size={17} />}
              </button>
            </div>
          </header>
          <div className="content">
            <div className="page-title">
              <div>
                <div className="eyebrow">
                  <span />
                  {page === "settings"
                    ? t("Workspace", "Ruang kerja")
                    : t("Audit workspace", "Ruang kerja audit")}
                </div>
                <h1>{title}</h1>{studioEnabled&&page==="dashboard"&&<time>{new Date().toLocaleDateString(p.lang==="id"?"id-ID":"en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"})}</time>}
                <p>
                  {activePath==="internal/settings"?t("Manage companies, viewer access and backups.","Kelola perusahaan, akses viewer dan cadangan."):activePath==="documents/changes"?t("Track requests and follow up with the PIC.","Pantau pengajuan dan tindak lanjut PIC."):page === "patrol" ? privateMode?t("Personal records","Catatan pribadi"):t("Demo · Test data only","Demo · Data uji saja") : page === "documents" ? t("Registry, relationships and change impact.","Daftar dokumen, hubungan dan dampak revisi.") : page === "internal"
                    ? t(
                        "Programs, findings and audit reports.",
                        "Program, temuan, dan laporan audit.",
                      )
                    : page === "planning"
                      ? t(
                          "Unannounced audit scheduling and site readiness.",
                          "Penjadwalan audit tanpa pemberitahuan dan kesiapan lokasi.",
                        )
                      : page === "dashboard"
                        ? t(
                            "Audit cycle overview and planning indicators.",
                            "Ikhtisar siklus audit dan indikator perencanaan.",
                          )
                        : t(
                            "Manage display preferences and local planning data.",
                            "Kelola preferensi tampilan dan data perencanaan lokal.",
                          )}
                </p>
              </div>
              {page==="dashboard"&&studioEnabled&&<a className="studio-new" href="#/patrol"><Camera size={18}/>{t("Daily patrol","Patroli harian")}</a>}
              {!(studioEnabled&&page==="dashboard")&&page !== "patrol" && page !== "documents" && page !== "internal" && page !== "settings" && (
                <div className="inline edit">
                  <button onClick={() => window.print()}>
                    <Printer size={15} />
                    {t("Print", "Cetak")}
                  </button>
                  <button
                    className="primary"
                    onClick={() => {
                      setPresent(true);
                      go("planning");
                      setTab("calendar");
                    }}
                  >
                    <MonitorPlay size={16} />
                    {t("Present", "Presentasi")}
                  </button>
                </div>
              )}
            </div>
            {storageError && (
              <Notice>
                {t(
                  "Local storage needs attention. Existing data may be unavailable or invalid. Use Settings to restore a backup.",
                  "Penyimpanan lokal perlu diperiksa. Data mungkin tidak tersedia atau tidak valid. Pulihkan cadangan di Pengaturan.",
                )}
              </Notice>
            )}
            {studioEnabled && page==="dashboard" && <Suspense fallback={null}><WorkspaceOverview/></Suspense>}
            {studioEnabled&&page==="dashboard" ? null : activePath==="documents/changes" && studioEnabled ? <Suspense fallback={<p>…</p>}><Tracker/></Suspense> : page === "patrol" && studioEnabled ? <Suspense fallback={<p>…</p>}><Patrol/></Suspense> : page === "internal" || page === "documents" ? (
              <Suspense fallback={<p>Loading…</p>}>
                <Internal documents={page === "documents"} />
              </Suspense>
            ) : page === "settings" ? (
              <Settings />
            ) : !m.w.due ? (
              <section className="panel panel-pad">
                <p>
                  {t(
                    "Enter the certificate expiry to calculate the audit window.",
                    "Isi tanggal kedaluwarsa sertifikat untuk menghitung jendela audit.",
                  )}
                </p>
                <button onClick={() => open("config")}>
                  {t("Configure audit", "Konfigurasi audit")}
                </button>
              </section>
            ) : (
              <>
                <WindowHeader />
                <div className="section-heading">
                  <div>
                    <h2>{t("Planning overview", "Ikhtisar perencanaan")}</h2>
                    <Badge value={p.config.status} />
                  </div>
                  <ScenarioControl />
                  <span className="print-only">{label(scenario)}</span>
                </div>
                <MetricsCards />
                {conflicts > 0 && (
                  <Notice>
                    {conflicts}{" "}
                    {t(
                      "blackout selection(s) need review after configuration changes. See Blackout dates.",
                      "pilihan blackout perlu ditinjau setelah perubahan konfigurasi. Lihat Tanggal blackout.",
                    )}
                  </Notice>
                )}
                {page === "dashboard" ? (
                  <>
                    <Insights />
                    <div className="actions">
                      <button onClick={() => go("planning")}>
                        {t(
                          "Open planning calendar",
                          "Buka kalender perencanaan",
                        )}
                        <ArrowUpRight size={15} />
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="tabs edit">
                      {(
                        [
                          [
                            "calendar",
                            CalendarDays,
                            t(
                              "Calendar & exclusions",
                              "Kalender & pengecualian",
                            ),
                          ],
                          [
                            "analysis",
                            ChartColumn,
                            t("Cycle analysis", "Analisis siklus"),
                          ],
                          [
                            "submission",
                            ClipboardList,
                            t("SGS submission", "Pengajuan SGS"),
                          ],
                        ] as const
                      ).map(([id, Icon, name]) => (
                        <button
                          key={id}
                          aria-pressed={tab === id}
                          onClick={() => setTab(id)}
                        >
                          <Icon size={16} />
                          {name}
                        </button>
                      ))}
                    </div>
                    <div
                      className={
                        tab === "calendar" ? "tab-content" : "print-section"
                      }
                    >
                      <Calendar />
                      <div className="tools-row edit">
                        <button onClick={() => open("schedule")}>
                          <Clock3 size={15} />
                          {dialogs.schedule}
                        </button>
                        <button onClick={() => open("dates")}>
                          <CalendarMinus size={15} />
                          {dialogs.dates}
                        </button>
                      </div>
                      <Records />
                    </div>
                    {tab === "analysis" && <Insights />}
                    {tab === "submission" && (
                      <>
                        <div className="tools-row edit">
                          {(
                            [
                              "schedule",
                              "blackouts",
                              "shutdown",
                              "dates",
                            ] as const
                          ).map((d) => (
                            <button key={d} onClick={() => open(d)}>
                              {dialogs[d]}
                            </button>
                          ))}
                        </div>
                        <Submission />
                      </>
                    )}
                  </>
                )}
                <Disclaimer />
              </>
            )}
            <footer>
              <span>
                <HardDrive size={14} />
                {t("Storage mode in workspace selector", "Mode penyimpanan di pemilih workspace")}
              </span>
              {saved && (
                <span>
                  <Check size={13} />
                  {t("Changes saved", "Perubahan tersimpan")}
                </span>
              )}
            </footer>
          </div>
        </main>
        {studioEnabled&&!present&&!drawer&&<nav className="studio-dock" aria-label={t("Quick navigation","Navigasi cepat")}>
          {([["dashboard",LayoutDashboard,t("Home","Beranda")],["internal",ClipboardList,"Audit"],["patrol",Camera,t("Patrol","Patroli")],["documents",Files,t("Docs","Dokumen")]] as const).map(([id,Icon,label])=><a key={id} aria-current={page===id?"page":undefined} href={"#/"+id} onClick={()=>window.scrollTo(0,0)}><Icon size={20}/>{label}</a>)}
          <button onClick={()=>setDrawer(true)}><Menu size={20}/>Menu</button>
        </nav>}
        {present && (
          <button className="exit-present" onClick={() => setPresent(false)}>
            <Maximize size={15} />
            {t("Exit presentation", "Akhiri presentasi")}
          </button>
        )}
        {dialog && (
          <Modal title={dialogs[dialog]} close={() => open(null)}>
            {dialog === "config" ? (
              <Configuration />
            ) : dialog === "schedule" ? (
              <Schedule />
            ) : dialog === "shutdown" ? (
              <ShutdownForm close={() => open(null)} />
            ) : dialog === "dates" ? (
              <ExceptionDates />
            ) : dialog === "blackouts" ? (
              <DateForm
                mode="blackout"
                initial={m.w.start}
                close={() => open(null)}
              />
            ) : (
              <SubmissionForm />
            )}
          </Modal>
        )}
        {message && (
          <div role="status" className="toast">
            {message}
            <button
              className="icon"
              onClick={() => notify("")}
              aria-label={t("Dismiss", "Tutup")}
            >
              <X size={14} />
            </button>
          </div>
        )}
      </div>
    </>)
    return (<Context.Provider
      value={{
        p,
        save,
        clear,
        m,
        t,
        label,
        fmt,
        weekday,
        present,
        setPresent,
        scenario,
        setScenario,
        open,
        notify,
        message,
        go,
      }}
    >
{studioEnabled&&(privateMode||activePath==="login")?<Suspense fallback={null}><TeamGate>{shell}</TeamGate></Suspense>:shell}
    </Context.Provider>
  );
}
