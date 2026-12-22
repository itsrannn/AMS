import Documents from "../documents/Documents";
import { currentSpace, chooseSpace, spaces } from "./vault";
import { TemplateLibrary } from "./TemplateLibrary";
import { useAuditLanguage } from "./language";
import { MasterImport } from "./MasterImport";
import { useState, useEffect } from "react";
import { useApp } from "../../app/context";
import { Field, Notice } from "../../components/Common";
import { unlock, readEnvelope, bytes } from "./vault";
import { download } from "./files";
import { useAuditStore, begin, lock, commit } from "./session";
import { Editor } from "./Editor";
import { Reports } from "./Reports";
import {
  titles,
  fields,
  of,
  ids,
  lookup,
  names,
  uid,
  findings,
  groups,
  overdue,
  duplicate,
  groupStatus,
  type Store,
  type Row,
  type Kind,
} from "./model";
import { format } from "date-fns";
const screens = {
  ...titles,
  monitor: "Monitoring",
  reports: "Dokumen & laporan",
  archives: "Arsip audit",
  settings: "Pengaturan modul",
};
export default function Internal({documents=false}:{documents?:boolean}) {
  const [space,setSpace]=useState(currentSpace);
  const [options,setOptions]=useState<string[]>([]);
  const { ui } = useAuditLanguage();
  const s = useAuditStore(),
    { t } = useApp();
  const [has, setHas] = useState<boolean | null>(null),
    [pass, setPass] = useState(""),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState("");
  useEffect(() => {
    let live=true;
    Promise.all([readEnvelope(),spaces()])
      .then(([v,list]) => {if(live){setHas(!!v);setOptions(list)}})
      .catch(() => setErr("Penyimpanan browser tidak tersedia."));
    return ()=>{live=false};
  }, [s,space]);
  async function login(backup?: File) {
    setBusy(true);
    try {
      if (backup && has)
        throw Error("Pulihkan cadangan di profil browser kosong.");
      const session = await unlock(
        pass,
        backup ? JSON.parse(await backup.text()) : undefined,
      );
      begin(session.data, session.save);
      setPass("");
      setErr("");
    } catch {
      setErr("Gagal membuka penyimpanan. Periksa frasa sandi dan cadangan.");
    } finally {
      setBusy(false);
    }
  }
  if (s) return documents ? <Documents s={s}/> : <Workspace s={s} />;
  return (
    <section className="panel panel-pad">
      <h2>{t("Administrator access", "Akses administrator")}</h2>
      <Notice>
        {t(
          "Staging sandbox for synthetic records. Files are encrypted in this browser. Use an approved private backend for company records.",
          "Staging untuk data sintetis. File dienkripsi di browser ini. Data perusahaan memerlukan backend privat yang disetujui.",
        )}
      </Notice>
      <label>Workspace audit & dokumen
        <select disabled={busy} value={space} onChange={e=>{
          let v=e.target.value;
          if(v==="+"){
            const name=prompt("Alias lokal (terlihat sebelum login)")?.trim();
            if(!name)return;
            v="ws:"+name;
          }
          setHas(null);setPass("");setErr("");chooseSpace(v);setSpace(v)
        }}>
          {[...new Set(["admin",...options,space])].map(k=><option key={k} value={k}>{k==="admin"?"Default":k.slice(3)}</option>)}
          <option value="+">+ Workspace baru</option>
        </select>
      </label>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void login();
        }}
      >
        <Field
          name={ui(
            has
              ? "Frasa sandi administrator"
              : "Buat frasa sandi administrator (minimal 12 karakter)",
          )}
        >
          <input
            type="password"
            required
            minLength={has ? 1 : 12}
            value={pass}
            onChange={(e) => setPass(e.target.value)}
          />
        </Field>
        <button disabled={busy || has === null} className="primary">
          {ui(
            busy ? "Memproses…" : has ? "Buka ruang audit" : "Buat ruang audit",
          )}
        </button>
      </form>
      {!has && (
        <Field
          name={ui(
            "Atau pulihkan cadangan terenkripsi dengan frasa sandi asal",
          )}
        >
          <input
            type="file"
            accept=".json"
            disabled={!pass || busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void login(f);
            }}
          />
        </Field>
      )}
      {err && <p role="alert">{ui(err)}</p>}
    </section>
  );
}
function Workspace({ s }: { s: Store }) {
  const { notify, fmt } = useApp();
  const { ui } = useAuditLanguage();
  const [screen, change] = useState<keyof typeof screens>(
      location.hash.endsWith("/templates") ? "template" : "program",
    ),
    [editing, edit] = useState<Row | null>(null),
    [search, setSearch] = useState(""),
    [filters, filter] = useState<Record<string, string>>({}),
    [page, paginate] = useState(0),
    [sort, order] = useState("Urutan audit"),
    [reverse, setReverse] = useState(false),
    [program, choose] = useState(of(s, "program")[0]?.id || ""),
    [busy, working] = useState(false);
  const [company, setCompany] = useState(s.company),
    [classes, setClasses] = useState(s.classes),
    [strict, setStrict] = useState(s.strictObservation);
  const today = format(new Date(), "yyyy-MM-dd");
  const save = async (next: Store, action: string) => {
    try {
      await commit(s, next, action);
    } catch (e) {
      notify(String(e));
      throw e;
    }
  };
  function goto(v: keyof typeof screens) {
    change(v);
    filter({});
    setSearch("");
    paginate(0);
  }
  useEffect(() => {
    function followLink() {
      if (location.hash === "#/internal/templates") goto("template");
      else if (location.hash === "#/internal") goto("program");
    }
    window.addEventListener("hashchange", followLink);
    return () => window.removeEventListener("hashchange", followLink);
  }, []);
  const selected = lookup(s, program) || of(s, "program")[0];
  const match = (r: Row) => {
    const g = r.kind === "group" ? r : lookup(s, r.v.group),
      p = r.kind === "program" ? r : lookup(s, g?.v.program || ""),
      v = r.v;
    const values: Record<string, string> = {
      program: p?.id || "",
      plant: p?.v.plant || "",
      year: (p?.v.start || "").slice(0, 4),
      standard: v.standard || p?.v.standards || "",
      group: g?.id || "",
      department: v.department || g?.v.departments || "",
      class: v.class,
      status: v.status,
      pic: v.pic,
      auditor: v.auditor || g?.v.auditors || "",
      clause: lookup(s, v.standard)?.v.clause || "",
      overdue: overdue(r, today) ? "Ya" : "Tidak",
    };
    return (
      Object.entries(filters).every(
        ([k, val]) =>
          !val ||
          (k === "from"
            ? (p?.v.end || "") >= val
            : k === "to"
              ? (p?.v.start || "") <= val
              : val === "__open"
                ? v.status !== "Closed"
                : ids(values[k]).includes(val)),
      ) &&
      [r.id, ...Object.values(v).map((x) => names(s, x))]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase())
    );
  };
  const all = screen in titles ? of(s, screen as Kind) : of(s, "finding"),
    rows = all.filter(match);
  if (sort !== "Urutan audit")
    rows.sort(
      (a, b) =>
        (reverse ? -1 : 1) *
        names(s, a.v[sort] || "").localeCompare(names(s, b.v[sort] || "")),
    );
  const gs = of(s, "group").filter(
    (g) => match(g) || findings(s, g.id).some(match),
  );
  const fs = of(s, "finding").filter(match),
    closed = fs.filter((f) => f.v.status === "Closed").length;
  function newRow(k: Kind) {
    const v: Record<string, string> = {};
    for (const [key, , type = ""] of fields[k])
      v[key] =
        type.includes("|") && !type.startsWith("*") ? type.split("|")[0] : "";
    if (k === "group") v.program = selected?.id || "";
    if (k === "finding") {
      const g = groups(s, selected?.id || "")[0];
      v.group = g?.id || "";
      v.department = ids(g?.v.departments)[0] || "";
      v.class = "NCR";
      v.seq = String(
        Math.max(0, ...findings(s, v.group).map((f) => +f.v.seq)) + 1,
      );
    }
    edit({ id: uid(), kind: k, v });
  }
  async function remove(r: Row) {
    if (r.kind==="document" && s.mapping && (s.mapping.checked.includes(r.id)||s.mapping.attachments[r.id]||s.mapping.links.some(l=>l.from===r.id||l.to===r.id)||s.mapping.projects.some(p=>p.scope.includes(r.id))||s.mapping.assessments.some(a=>a.source===r.id||a.items.some(i=>i.path.includes(r.id))))) return notify("Dokumen terhubung. Gunakan status Obsolete.");
    if (!confirm("Hapus " + r.v.name + "?")) return;
    if (
      s.rows.some((x) =>
        fields[x.kind].some(
          ([k, , f]) => f?.includes("@") && ids(x.v[k]).includes(r.id),
        ),
      ) ||
      s.files.some((a) => a.owner === r.id) ||
      s.archives.some((a) => a.program === r.id)
    ) {
      notify(
        "Masih digunakan oleh data terkait. Arsipkan atau hapus keterkaitan terlebih dahulu.",
      );
      return;
    }
    await save(
      { ...s, rows: s.rows.filter((x) => x.id !== r.id) },
      "Hapus " + r.id,
    );
  }
  const nav = (k: keyof typeof screens) => (
    <button
      key={k}
      aria-current={screen === k ? "page" : undefined}
      aria-pressed={screen === k}
      onClick={() => goto(k)}
    >
      {ui(k === "template" ? "Template dokumen" : screens[k])}
    </button>
  );
  function selectFilter(k: string, label: string, values: [string, string][]) {
    return (
      <Field key={k} name={ui(label)}>
        <select
          value={filters[k] || ""}
          onChange={(e) => {
            filter({ ...filters, [k]: e.target.value });
            paginate(0);
          }}
        >
          <option value="">{ui("Semua")}</option>
          {Array.from(new Map(values)).map(([id, name]) => (
            <option key={id} value={id}>
              {["status", "overdue", "class"].includes(k) ? ui(name) : name}
            </option>
          ))}
        </select>
      </Field>
    );
  }
  const rowOptions = (k: Kind): [string, string][] =>
    of(s, k).map((x) => [x.id, names(s, x.id)]);
  const chart = (title: string, label: (r: Row) => string, data = fs) => {
    const counts: Record<string, number> = {};
    data.forEach((f) => {
      const k = label(f) || "N/A";
      counts[k] = (counts[k] || 0) + 1;
    });
    return (
      <article className="panel panel-pad">
        <h3>{title}</h3>
        {Object.entries(counts)
          .sort()
          .map(([k, v]) => (
            <div key={k} className="ia-bar">
              <span>{k}</span>
              <progress value={v} max={Math.max(...Object.values(counts))} />
              <b>{v}</b>
            </div>
          ))}
      </article>
    );
  };
  return (
    <div className="ia-work">
      <header className="ia-top">
        <strong>{ui("Audit Internal")}</strong>
        <span>{ui("Staging · data sintetis")}</span>
        <button onClick={lock}>{ui("Kunci")}</button>
      </header>
      <nav className="ia-side">
        {(
          [
            "monitor",
            "program",
            "group",
            "finding",
            "reports",
            "archives",
          ] as const
        ).map(nav)}
        <details>
          <summary>{ui("Master & pengaturan")}</summary>
          <div className="inline">
            {(
              [
                "plant",
                "department",
                "person",
                "standard",
                "document",
                "template",
                "settings",
              ] as const
            ).map(nav)}
          </div>
        </details>
      </nav>
      <main className="ia-content">
        {screen === "template" ? (
          <TemplateLibrary s={s} save={save} />
        ) : screen === "settings" ? (
          <section className="panel panel-pad">
            <h2>{ui("Pengaturan & riwayat")}</h2>
            <Field name={ui("Perusahaan")}>
              <input
                value={company}
                onChange={(e) => setCompany(e.target.value)}
              />
            </Field>
            <Field name={ui("Klasifikasi (pisahkan koma)")}>
              <input
                value={classes}
                onChange={(e) => setClasses(e.target.value)}
              />
            </Field>
            <label>
              <input
                type="checkbox"
                checked={strict}
                onChange={(e) => setStrict(e.target.checked)}
              />{" "}
              {ui("Observasi memerlukan CAPA")}
            </label>
            <div className="button-list">
              <button
                onClick={() =>
                  void save(
                    {
                      ...s,
                      company,
                      strictObservation: strict,
                      classes: [
                        ...new Set([
                          "NCR",
                          "Observation",
                          ...classes
                            .split(",")
                            .map((x) => x.trim())
                            .filter(Boolean),
                        ]),
                      ].join(","),
                    },
                    "Pengaturan modul",
                  )
                }
              >
                {ui("Simpan")}
              </button>
              <button
                onClick={async () =>
                  download(
                    new Blob([JSON.stringify(await readEnvelope())]),
                    "ams-audit-backup.json",
                  )
                }
              >
                {ui("Unduh cadangan terenkripsi")}
              </button>
            </div>
            <p>
              {ui(
                "Pemulihan tersedia di layar akses pada profil browser kosong. Simpan frasa sandi terpisah.",
              )}
            </p>
            {s.logs
              .slice(-30)
              .reverse()
              .map((l, i) => (
                <p key={i}>
                  {l.at} · {l.actor} · {l.action}
                </p>
              ))}
          </section>
        ) : screen === "reports" ? (
          <>
            <Field name={ui("Program audit")}>
              <select
                value={selected?.id || ""}
                onChange={(e) => choose(e.target.value)}
              >
                {of(s, "program").map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.v.name}
                  </option>
                ))}
              </select>
            </Field>
            {selected ? (
              <Reports key={selected.id} p={selected} s={s} save={save} />
            ) : (
              <p>{ui("Buat program audit terlebih dahulu.")}</p>
            )}
          </>
        ) : screen === "archives" ? (
          <section className="panel panel-pad">
            <h2>{ui("Arsip laporan final")}</h2>
            <Field
              name={ui(
                "Cari plant, tahun, standar, program, tanggal finalisasi",
              )}
            >
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </Field>
            {!s.archives.length && (
              <p>{ui("Belum ada laporan yang difinalisasi.")}</p>
            )}
            {s.archives
              .filter((a) =>
                [a.title, a.year, a.plant, a.standards, a.at]
                  .join(" ")
                  .toLowerCase()
                  .includes(search.toLowerCase()),
              )
              .map((a) => (
                <div className="period" key={a.id}>
                  <strong>
                    {a.title} · v{a.version}
                  </strong>
                  <small>
                    {a.plant} · {a.at.slice(0, 10)} · {a.reason}
                  </small>
                  <button
                    onClick={() =>
                      download(
                        new Blob([bytes(a.pdf)]),
                        a.title + "-v" + a.version + ".pdf",
                      )
                    }
                  >
                    {ui("Unduh PDF final")}
                  </button>
                  <button
                    onClick={() => {
                      choose(a.program);
                      goto("reports");
                    }}
                  >
                    {ui("Buat revisi")}
                  </button>
                </div>
              ))}
          </section>
        ) : (
          <>
            <section className="panel panel-pad">
              <h2>{ui(screens[screen])}</h2>
              <div className="tools-row">
                <input
                  aria-label={ui("Cari")}
                  placeholder={ui("Cari…")}
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    paginate(0);
                  }}
                />
                {screen !== "monitor" && (
                  <button
                    className="primary"
                    onClick={() => newRow(screen as Kind)}
                  >
                    {ui("Tambah")}
                  </button>
                )}
                {!of(s, "program").length &&
                  !of(s, "plant").length &&
                  screen === "program" && (
                    <button
                      disabled={busy}
                      onClick={async () => {
                        working(true);
                        try {
                          const { sample } = await import("./demo");
                          if(s.mapping || s.rows.some(row=>row.kind!=="template") || s.files.length || s.archives.length) throw Error("Gunakan workspace kosong untuk simulasi.");
                          const next = await sample();
                          await save(next, "Muat dataset simulasi");
                          choose(of(next, "program")[0].id);
                        } catch (e) {
                          notify(String(e));
                        } finally {
                          working(false);
                        }
                      }}
                    >
                      {ui(busy ? "Membuat…" : "Muat simulasi 8 grup")}
                    </button>
                  )}
              </div>
              {[
                "plant",
                "department",
                "person",
                "standard",
                "document",
              ].includes(screen) && (
                <>
                  <MasterImport kind={screen as Kind} s={s} save={save} />
                  {selectFilter(
                    "status",
                    "Status master",
                    all.map((r) => [r.v.status, r.v.status]),
                  )}
                </>
              )}
              {["finding", "monitor", "group", "program"].includes(screen) && (
                <details>
                  <summary>{ui("Filter")}</summary>
                  <div className="form-grid">
                    {selectFilter("plant", "Plant", rowOptions("plant"))}
                    {selectFilter("program", "Program", rowOptions("program"))}
                    {selectFilter(
                      "year",
                      "Tahun",
                      of(s, "program").map((r) => [
                        r.v.start?.slice(0, 4) || "",
                        r.v.start?.slice(0, 4) || "",
                      ]),
                    )}
                    {selectFilter(
                      "standard",
                      "Standar",
                      rowOptions("standard"),
                    )}
                    {["from", "to"].map((k) => (
                      <Field
                        key={k}
                        name={ui(
                          k === "from" ? "Periode mulai" : "Periode akhir",
                        )}
                      >
                        <input
                          type="date"
                          value={filters[k] || ""}
                          onChange={(e) => {
                            filter({ ...filters, [k]: e.target.value });
                            paginate(0);
                          }}
                        />
                      </Field>
                    ))}
                    {["finding", "monitor"].includes(screen) && (
                      <>
                        {selectFilter("group", "Grup", rowOptions("group"))}
                        {selectFilter(
                          "department",
                          "Departemen",
                          rowOptions("department"),
                        )}
                        {selectFilter("pic", "PIC", rowOptions("person"))}
                        {selectFilter(
                          "auditor",
                          "Auditor",
                          rowOptions("person"),
                        )}
                        {selectFilter(
                          "clause",
                          "Klausul",
                          of(s, "standard").map((x) => [
                            x.v.clause,
                            x.v.clause,
                          ]),
                        )}
                        {selectFilter(
                          "class",
                          "Klasifikasi",
                          s.classes.split(",").map((x) => [x, x]),
                        )}
                        {selectFilter(
                          "status",
                          "Status",
                          [
                            "Open",
                            "In Progress",
                            "Waiting Verification",
                            "Closed",
                          ].map((x) => [x, x]),
                        )}
                        {selectFilter("overdue", "Overdue", [
                          ["Ya", "Ya"],
                          ["Tidak", "Tidak"],
                        ])}
                      </>
                    )}
                  </div>
                </details>
              )}
            </section>
            {screen === "monitor" ? (
              <>
                <div className="ia-kpis">
                  {[
                    ["Total temuan", fs.length, ""],
                    ["Temuan terbuka", fs.length - closed, "__open"],
                    ["Temuan ditutup", closed, "Closed"],
                    [
                      "Lewat tenggat",
                      fs.filter((f) => overdue(f, today)).length,
                      "overdue",
                    ],
                  ].map(([label, n, key]) => (
                    <button
                      key={label}
                      onClick={() => {
                        change("finding");
                        filter({
                          ...filters,
                          ...(key === "overdue"
                            ? { overdue: "Ya" }
                            : key
                              ? { status: String(key) }
                              : {}),
                        });
                        paginate(0);
                      }}
                    >
                      <span>{ui(String(label))}</span>
                      <strong>{n}</strong>
                    </button>
                  ))}
                </div>
                <div className="ia-metrics">
                  {[
                    ["NCR", fs.filter((f) => f.v.class === "NCR").length],
                    [
                      "Observasi",
                      fs.filter((f) => f.v.class === "Observation").length,
                    ],
                    [
                      "Pelaksanaan audit",
                      gs.filter((g) => g.v.status === "Completed").length +
                        "/" +
                        gs.length,
                    ],
                    [
                      "Tingkat penyelesaian",
                      fs.length
                        ? Math.round((100 * closed) / fs.length) + "%"
                        : "—",
                    ],
                    [
                      "Menunggu verifikasi",
                      fs.filter((f) => f.v.status === "Waiting Verification")
                        .length,
                    ],
                  ].map(([k, n]) => (
                    <span key={k}>
                      {ui(String(k))} <b>{n}</b>
                    </span>
                  ))}
                </div>
                {fs.length ? (
                  <>
                    <div className="chart-grid">
                      {chart(ui("Temuan per grup"), (f) => names(s, f.v.group))}
                      {chart(ui("Terbuka / ditutup"), (f) =>
                        ui(f.v.status === "Closed" ? "Closed" : "Open"),
                      )}
                      {chart(ui("Departemen penanggung jawab"), (f) =>
                        names(s, f.v.department),
                      )}
                      {chart(
                        ui("Standar / klausul"),
                        (f) => names(s, f.v.standard) || "—",
                      )}
                    </div>
                    <div className="chart-grid">
                      {(
                        [
                          ["Temuan terakhir", fs.slice(-4).reverse()],
                          [
                            "Lewat tenggat",
                            fs
                              .filter((f) => overdue(f, today))
                              .sort((a, b) =>
                                a.v.target.localeCompare(b.v.target),
                              )
                              .slice(0, 4),
                          ],
                        ] as const
                      ).map(([title, list]) => (
                        <article key={title} className="panel panel-pad">
                          <h3>{ui(title)}</h3>
                          {list.length ? (
                            list.map((f) => (
                              <button
                                className="ia-recent"
                                key={f.id}
                                onClick={() => edit(f)}
                              >
                                {f.v.name}
                                <small>{ui(f.v.status)}</small>
                              </button>
                            ))
                          ) : (
                            <p>{ui("Tidak ada temuan lewat tenggat.")}</p>
                          )}
                        </article>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="panel panel-pad">
                    <p>{ui("Belum ada temuan untuk ditampilkan.")}</p>
                    <button onClick={() => goto("finding")}>
                      {ui("Temuan audit")}
                    </button>
                  </div>
                )}
              </>
            ) : (
              <article className="panel">
                <header className="panel-head">
                  <strong>
                    {rows.length} {ui("data")}
                  </strong>
                  <select
                    aria-label={ui("Urutkan")}
                    value={sort}
                    onChange={(e) => order(e.target.value)}
                  >
                    <option value="Urutan audit">{ui("Urutan audit")}</option>
                    <option value="name">{ui("Nama")}</option>
                    <option value="status">{ui("Status")}</option>
                    <option value="target">{ui("Target")}</option>
                  </select>
                </header>
                {!rows.length && (
                  <p className="empty">{ui("Belum ada data yang sesuai.")}</p>
                )}
                {screen === "finding" && rows.length > 0 ? (
                  <div className="ia-table-scroll">
                    <table className="ia-findings">
                      <thead>
                        <tr>
                          {[
                            ["department", "Departemen"],
                            ["name", "Deskripsi temuan"],
                            ["standard", "Standar / klausul"],
                            ["pic", "PIC"],
                            ["target", "Target selesai"],
                            ["status", "Status"],
                          ].map(([k, title]) => (
                            <th
                              key={k}
                              aria-sort={
                                sort === k
                                  ? reverse
                                    ? "descending"
                                    : "ascending"
                                  : "none"
                              }
                            >
                              <button
                                onClick={() => {
                                  setReverse(sort === k && !reverse);
                                  order(k);
                                  paginate(0);
                                }}
                              >
                                {ui(title)} ↕
                              </button>
                            </th>
                          ))}
                          <th>{ui("Aksi")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.slice(page * 10, page * 10 + 10).map((r) => (
                          <tr key={r.id}>
                            <td>{names(s, r.v.department)}</td>
                            <td>{r.v.name}</td>
                            <td>{names(s, r.v.standard) || "—"}</td>
                            <td>{names(s, r.v.pic) || "—"}</td>
                            <td>{r.v.target ? fmt(r.v.target) : "—"}</td>
                            <td>
                              <span
                                className="ia-status"
                                data-closed={r.v.status === "Closed"}
                              >
                                {ui(r.v.status)}
                              </span>
                            </td>
                            <td>
                              <button onClick={() => edit(r)}>
                                {ui("Detail / edit")}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  rows.slice(page * 10, page * 10 + 10).map((r) => (
                    <div className="period" key={r.id}>
                      <div>
                        <strong>
                          {r.kind === "finding" ? "#" + r.v.seq + " · " : ""}
                          {r.v.name}
                        </strong>
                        <small>
                          {[
                            r.v.class,
                            r.v.date,
                            r.v.start,
                            ui(r.v.status),
                            r.kind === "group" ? ui(groupStatus(s, r)) : "",
                            overdue(r, today) ? "Overdue" : "",
                            names(
                              s,
                              r.v.department || r.v.plant || r.v.program,
                            ),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                      </div>
                      <button onClick={() => edit(r)}>
                        {ui("Detail / edit")}
                      </button>
                      {r.kind === "program" && (
                        <details>
                          <summary>{ui("Ruang program")}</summary>
                          <div className="button-list">
                            {(["group", "finding", "reports"] as const).map(
                              (k) => (
                                <button
                                  key={k}
                                  onClick={() => {
                                    goto(k);
                                    filter({ program: r.id });
                                    choose(r.id);
                                  }}
                                >
                                  {ui(screens[k])}
                                </button>
                              ),
                            )}
                            <button
                              onClick={() => {
                                goto("finding");
                                filter({ program: r.id });
                                choose(r.id);
                              }}
                            >
                              {ui("CAPA")}
                            </button>
                            <button onClick={() => edit(r)}>
                              {ui("Meeting Attendance")}
                            </button>
                          </div>
                        </details>
                      )}
                      {["program", "group"].includes(r.kind) && (
                        <button
                          onClick={() =>
                            void save(
                              { ...s, rows: [...s.rows, ...duplicate(s, r)] },
                              "Duplikat " + r.id,
                            )
                          }
                        >
                          {ui("Duplikat")}
                        </button>
                      )}
                      {r.kind === "group" && (
                        <button
                          onClick={() => {
                            const a = [...s.rows],
                              i = a.indexOf(r),
                              prev = groups(s, r.v.program)[
                                groups(s, r.v.program).indexOf(r) - 1
                              ];
                            if (prev) {
                              const j = a.indexOf(prev);
                              [a[i], a[j]] = [a[j], a[i]];
                              void save({ ...s, rows: a }, "Urutan grup");
                            }
                          }}
                        >
                          ↑
                        </button>
                      )}
                      <button onClick={() => void remove(r)}>
                        {ui("Hapus")}
                      </button>
                    </div>
                  ))
                )}
                <div className="tools-row">
                  <button
                    disabled={page === 0}
                    onClick={() => paginate(page - 1)}
                  >
                    {ui("Sebelumnya")}
                  </button>
                  <span>
                    {page + 1} / {Math.max(1, Math.ceil(rows.length / 10))}
                  </span>
                  <button
                    disabled={(page + 1) * 10 >= rows.length}
                    onClick={() => paginate(page + 1)}
                  >
                    {ui("Berikutnya")}
                  </button>
                </div>
              </article>
            )}
          </>
        )}
        {editing && (
          <Editor
            key={editing.id}
            record={editing}
            s={s}
            save={save}
            close={() => edit(null)}
          />
        )}
      </main>
    </div>
  );
}
