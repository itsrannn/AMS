import { useState, useEffect } from "react";
import {
  ShieldCheck,
  Menu,
  BookOpen,
  Globe2,
  Moon,
  Sun,
  LayoutDashboard,
  Files,
  Network,
  ListChecks,
  Camera,
  CalendarDays,
  ClipboardList,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { useApp } from "../../app/context";
import type { ReadSpace, connectCloud, Feature } from "./cloud";
import Registry from "../documents/Registry";
import VisualMapping from "../documents/VisualMapping";
import RelationshipMatrix from "../documents/RelationshipMatrix";
import { useAuditLanguage } from "./language";
import "./viewer.css";
type Client = Awaited<ReturnType<typeof connectCloud>>;
const path = () => location.hash.slice(2).split("?")[0];
export function Viewer({
  client,
  close,
}: {
  client: Client;
  close: () => void;
}) {
  const { t, p, save } = useApp(),
    { ui } = useAuditLanguage();
  const [spaces, set] = useState<ReadSpace[]>(),
    [company, pick] = useState(""),
    [requested, route] = useState(path),
    [error, fail] = useState(false);
  const [drawer, open] = useState(false),
    [collapsed, collapse] = useState(false),
    [focus, select] = useState(""),
    [query, search] = useState("");
  useEffect(() => {
    let active = true,
      loading = false;
    async function refresh() {
      if (loading) return;
      loading = true;
      try {
        const data = await client.view();
        if (active) {
          set(data);
          fail(false);
        }
      } catch {
        if (active) {
          set(undefined);
          fail(true);
        }
      } finally {
        loading = false;
      }
    }
    void refresh();
    const timer = setInterval(refresh, 30000);
    function change() {
      route(path());
      open(false);
      search("");
      window.scrollTo(0, 0);
    }
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape") open(false);
    }
    window.addEventListener("hashchange", change);
    window.addEventListener("keydown", esc);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("hashchange", change);
      window.removeEventListener("keydown", esc);
    };
  }, [client]);
  const w = spaces?.find((a) => a.id === company) || spaces?.[0];
  const has = (k: Feature) => !!w?.features.includes(k);
  const dashboard = t("Dashboard", "Dasbor"),
    audit = t("Audit Management", "Manajemen Audit"),
    documents = t("Document Management", "Manajemen Dokumen");
  const links = [
    {
      url: "dashboard",
      title: dashboard,
      icon: LayoutDashboard,
      group: "",
      allow: true,
    },
    {
      url: "patrol",
      title: t("Daily Patrol", "Patroli harian"),
      icon: Camera,
      group: "",
      allow: has("patrol"),
    },
    {
      url: "internal/program",
      title: t("Internal Audit", "Audit Internal"),
      icon: ClipboardList,
      group: audit,
      allow: has("audit"),
    },
    {
      url: "planning",
      title: t("External Audit / UNA", "Audit Eksternal / UNA"),
      icon: CalendarDays,
      group: audit,
      allow: has("una"),
    },
    {
      url: "documents",
      title: t("Document Register", "Master dokumen"),
      icon: Files,
      group: documents,
      allow: has("documents"),
    },
    {
      url: "documents/changes",
      title: t("Document Change Tracker", "Riwayat perubahan dokumen"),
      icon: ListChecks,
      group: documents,
      allow: has("tracker"),
    },
    {
      url: "documents/mapping",
      title: t("Document Mapping", "Peta hubungan"),
      icon: Network,
      group: documents,
      allow: has("documents"),
    },
  ].filter((a) => a.allow);
  const current = links.find((a) => a.url === requested) || links[0];
  const page = current.url;
  useEffect(() => {
    if (spaces && requested !== page) {
      history.replaceState(null, "", "#/" + page);
      route(page);
    }
  }, [requested, page, spaces]);
  function go(url: string) {
    open(false);
    location.hash = "/" + url;
  }
  const key =
    page === "planning"
      ? "una"
      : page === "patrol"
        ? "patrol"
        : page === "internal/program"
          ? "audit"
          : "tracker";
  const heads = {
    tracker: [
      t("Document", "Dokumen"),
      "Rev",
      "Status",
      t("Updated", "Update"),
      "Target",
    ],
    audit: ["Program", "Status"],
    una: [
      t("Scheme", "Skema"),
      "Audit",
      t("Start", "Mulai"),
      t("End", "Selesai"),
      "Status",
      "Blackout",
    ],
    patrol: [t("Date", "Tanggal"), "Dept", "Area", t("Findings", "Temuan")],
  };
  const rows = w?.[key] || [];
  const counts = [w?.docs.length, w?.links.length];
  const [matrix, toggle] = useState(false);
  const focused =
    w?.docs.find((d) => d.id === focus)?.id || w?.docs[0]?.id || "";
  const readOnly = t("Read only", "Hanya baca");
  return (
    <div
      className={
        "shell studio viewer-shell " +
        (drawer ? "drawer " : "") +
        (collapsed ? "collapsed" : "")
      }
    >
      {drawer && (
        <button
          className="scrim"
          aria-label={t("Close navigation", "Tutup navigasi")}
          onClick={() => open(false)}
        />
      )}
      <aside id="app-navigation">
        <div className="brand">
          <div className="brand-icon">
            <ShieldCheck size={26} />
          </div>
          <div>
            <strong>AMS</strong>
            <small>{t("Audit workspace", "Ruang kerja audit")}</small>
          </div>
        </div>
        <div className="ams-nav-scroll">
          {links.map(({ url, title, group, icon: Icon }, i) => (
            <div key={url}>
              {group && links[i - 1]?.group !== group && (
                <div className="nav-group">{group}</div>
              )}
              <button
                className={
                  "nav " +
                  (group === documents ? "subnav " : "") +
                  (page === url ? "active" : "")
                }
                title={title}
                aria-current={page === url ? "page" : undefined}
                onClick={() => go(url)}
              >
                <Icon />
                <span>{title}</span>
              </button>
            </div>
          ))}
        </div>
        <div className="workspace-picker">
          <strong>{w?.name} · Viewer</strong>
          {w && (
            <select
              aria-label="Workspace"
              value={w.id}
              onChange={(e) => {
                pick(e.target.value);
                select("");
                search("");
                toggle(false);
                go("dashboard");
              }}
            >
              {spaces?.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          )}
          <small>{readOnly}</small>
          <button
            onClick={() => {
              void client.logout();
              close();
            }}
          >
            {t("Sign out", "Keluar")}
          </button>
        </div>
        <div className="nav-bottom">
          <button
            className="nav collapse"
            aria-label={t("Toggle sidebar", "Ubah bilah sisi")}
            onClick={() => collapse(!collapsed)}
          >
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
            <span>{t("Collapse sidebar", "Ciutkan menu")}</span>
          </button>
        </div>
      </aside>
      <main>
        <header className="topbar">
          <div className="studio-path">
            <BookOpen size={17} />
            {current.group === documents
              ? t("Documents", "Dokumen")
              : current.group || "Workspace"}
          </div>
          {import.meta.env.MODE === "staging" && (
            <strong className="stage-mark">STAGING</strong>
          )}
          <div className="breadcrumbs">
            <button
              className="mobile-toggle icon"
              aria-label={t("Open navigation", "Buka navigasi")}
              onClick={() => open(!drawer)}
            >
              <Menu />
            </button>
          </div>
          <div className="top-actions">
            <button
              className="lang"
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
        <div className="content" key={w?.id}>
          <div className="page-title">
            <div>
              <h1>{current.title}</h1>
              <p>
                {w?.name} · {readOnly}
              </p>
            </div>
          </div>
          {!w ? (
            <p role="status">
              {error
                ? t("Access unavailable", "Akses tidak tersedia")
                : spaces
                  ? t(
                      "No features assigned. Contact the owner.",
                      "Belum ada akses. Hubungi owner.",
                    )
                  : "…"}
            </p>
          ) : page === "dashboard" ? (
            <div className="viewer-grid">
              {links.slice(1).map(({ url, title, icon: Icon }) => (
                <button
                  className="panel panel-pad"
                  key={url}
                  onClick={() => go(url)}
                >
                  <Icon />
                  <span>{title}</span>
                  <strong>
                    {url === "documents"
                      ? counts[0]
                      : url === "documents/mapping"
                        ? counts[1]
                        : url === "planning"
                          ? w.una?.[0]?.[4] || "—"
                          : (url === "patrol"
                              ? w.patrol
                              : url === "internal/program"
                                ? w.audit
                                : w.tracker
                            )?.length || 0}
                  </strong>
                </button>
              ))}
            </div>
          ) : page === "documents" || page === "documents/mapping" ? (
            <section className="dm">
              <div className="dm-row">
                <span>
                  {w.docs.length} {ui("dokumen")} · {w.links.length}{" "}
                  {ui("relasi")} · {w.checked.length} {ui("pemetaan diperiksa")}
                </span>
              </div>
              {page === "documents" ? (
                <Registry
                  readOnly
                  w={w}
                  save={async () => {
                    throw Error("Read only");
                  }}
                  select={(id) => {
                    select(id);
                    toggle(false);
                    go("documents/mapping");
                  }}
                />
              ) : !focused ? (
                <p>{t("No active documents", "Tidak ada dokumen aktif")}</p>
              ) : (
                <>
                  <div className="dm-row dm-map-tabs">
                    <button
                      aria-pressed={!matrix}
                      onClick={() => toggle(false)}
                    >
                      Visual Mapping
                    </button>
                    <button aria-pressed={matrix} onClick={() => toggle(true)}>
                      {t("Relationship Matrix", "Matriks hubungan")}
                    </button>
                  </div>
                  {matrix ? (
                    <RelationshipMatrix
                      w={w}
                      onSelect={(id) => {
                        select(id);
                        toggle(false);
                      }}
                    />
                  ) : (
                    <VisualMapping w={w} focus={focused} onFocus={select} />
                  )}
                </>
              )}
            </section>
          ) : (
            <section className="dm">
              <div className="dm-card">
                <input
                  type="search"
                  placeholder={t("Search", "Cari")}
                  aria-label={t("Search", "Cari")}
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                <div className="viewer-table">
                  <table>
                    <thead>
                      <tr>
                        {heads[key].map((h) => (
                          <th key={h}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows
                        .filter((r) =>
                          r
                            .join(" ")
                            .toLowerCase()
                            .includes(query.toLowerCase()),
                        )
                        .map((r, i) => (
                          <tr key={i}>
                            {r.map((v, j) => (
                              <td key={j}>{v || "—"}</td>
                            ))}
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
                {!rows.length && (
                  <p>
                    {t("No published records yet", "Belum ada data dibagikan")}
                  </p>
                )}
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
