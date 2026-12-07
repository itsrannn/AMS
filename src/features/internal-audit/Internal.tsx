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
export default function Internal() {
  const s = useAuditStore(),
    { t } = useApp();
  const [has, setHas] = useState<boolean | null>(null),
    [pass, setPass] = useState(""),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState("");
  useEffect(() => {
    readEnvelope()
      .then((v) => setHas(!!v))
      .catch(() => setErr("Penyimpanan browser tidak tersedia."));
  }, [s]);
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
  if (s) return <Workspace s={s} />;
  return (
    <section className="panel panel-pad">
      <h2>{t("Administrator access", "Akses administrator")}</h2>
      <Notice>
        {t(
          "Staging sandbox for synthetic records. Files are encrypted in this browser. Use an approved private backend for company records.",
          "Staging untuk data sintetis. File dienkripsi di browser ini. Data perusahaan memerlukan backend privat yang disetujui.",
        )}
      </Notice>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void login();
        }}
      >
        <Field
          name={
            has
              ? "Frasa sandi administrator"
              : "Buat frasa sandi administrator (minimal 12 karakter)"
          }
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
          {busy ? "Memproses…" : has ? "Buka ruang audit" : "Buat ruang audit"}
        </button>
      </form>
      {!has && (
        <Field name="Atau pulihkan cadangan terenkripsi dengan frasa sandi asal">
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
      {err && <p role="alert">{err}</p>}
    </section>
  );
}
function Workspace({ s }: { s: Store }) {
  const { notify } = useApp();
  const [screen, change] = useState<keyof typeof screens>("program"),
    [editing, edit] = useState<Row | null>(null),
    [search, setSearch] = useState(""),
    [filters, filter] = useState<Record<string, string>>({}),
    [page, paginate] = useState(0),
    [sort, order] = useState("Urutan audit"),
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
    rows.sort((a, b) => (a.v[sort] || "").localeCompare(b.v[sort] || ""));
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
    <button key={k} aria-pressed={screen === k} onClick={() => goto(k)}>
      {k === "program" ? "Program audit" : screens[k]}
    </button>
  );
  function selectFilter(k: string, label: string, values: [string, string][]) {
    return (
      <Field key={k} name={label}>
        <select
          value={filters[k] || ""}
          onChange={(e) => {
            filter({ ...filters, [k]: e.target.value });
            paginate(0);
          }}
        >
          <option value="">Semua</option>
          {Array.from(new Map(values)).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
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
    <div className="analysis">
      <div className="inline">
        <strong>Internal Audit</strong>
        <span>Staging · data sintetis</span>
        <button onClick={lock}>Kunci</button>
      </div>
      <div className="ia-nav">
        {(
          [
            "program",
            "group",
            "finding",
            "monitor",
            "reports",
            "archives",
          ] as const
        ).map(nav)}
        <details>
          <summary>Master & pengaturan</summary>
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
      </div>
      {screen === "settings" ? (
        <section className="panel panel-pad">
          <h2>Pengaturan & riwayat</h2>
          <Field name="Perusahaan">
            <input
              value={company}
              onChange={(e) => setCompany(e.target.value)}
            />
          </Field>
          <Field name="Klasifikasi (pisahkan koma)">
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
            Observasi memerlukan CAPA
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
              Simpan
            </button>
            <button
              onClick={async () =>
                download(
                  new Blob([JSON.stringify(await readEnvelope())]),
                  "ams-audit-backup.json",
                )
              }
            >
              Unduh cadangan terenkripsi
            </button>
          </div>
          <p>
            Pemulihan tersedia di layar akses pada profil browser kosong. Simpan
            frasa sandi terpisah.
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
          <Field name="Program audit">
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
            <p>Buat program audit terlebih dahulu.</p>
          )}
        </>
      ) : screen === "archives" ? (
        <section className="panel panel-pad">
          <h2>Arsip laporan final</h2>
          <Field name="Cari plant, tahun, standar, program, tanggal finalisasi">
            <input value={search} onChange={(e) => setSearch(e.target.value)} />
          </Field>
          {!s.archives.length && <p>Belum ada laporan yang difinalisasi.</p>}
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
                  Unduh PDF final
                </button>
                <button
                  onClick={() => {
                    choose(a.program);
                    goto("reports");
                  }}
                >
                  Buat revisi
                </button>
              </div>
            ))}
        </section>
      ) : (
        <>
          <section className="panel panel-pad">
            <h2>{screens[screen]}</h2>
            <div className="tools-row">
              <input
                aria-label="Cari"
                placeholder="Cari…"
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
                  Tambah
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
                    {busy ? "Membuat…" : "Muat simulasi 8 grup"}
                  </button>
                )}
            </div>
            {["plant", "department", "person", "standard", "document"].includes(
              screen,
            ) && (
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
                <summary>Filter</summary>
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
                  {selectFilter("standard", "Standar", rowOptions("standard"))}
                  {["from", "to"].map((k) => (
                    <Field
                      key={k}
                      name={k === "from" ? "Periode mulai" : "Periode akhir"}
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
                      {selectFilter("auditor", "Auditor", rowOptions("person"))}
                      {selectFilter(
                        "clause",
                        "Klausul",
                        of(s, "standard").map((x) => [x.v.clause, x.v.clause]),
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
                  [
                    "Program",
                    new Set(
                      gs
                        .map((g) => g.v.program)
                        .concat(
                          of(s, "program")
                            .filter(match)
                            .map((p) => p.id),
                        ),
                    ).size,
                  ],
                  ["Grup", gs.length],
                  [
                    "Grup selesai",
                    gs.filter((g) => g.v.status === "Completed").length,
                  ],
                  ["Temuan", fs.length],
                  ...[
                    "NCR",
                    "Observation",
                    "Open",
                    "In Progress",
                    "Waiting Verification",
                    "Closed",
                  ].map((k) => [
                    k,
                    fs.filter((f) => [f.v.class, f.v.status].includes(k))
                      .length,
                  ]),
                  ["Overdue", fs.filter((f) => overdue(f, today)).length],
                  [
                    "Closure rate",
                    fs.length
                      ? Math.round((100 * closed) / fs.length) + "%"
                      : "N/A",
                  ],
                ].map(([k, n]) => (
                  <button
                    className="kpi"
                    key={k}
                    onClick={() => {
                      const val = String(k);
                      const target =
                        k === "Program"
                          ? "program"
                          : ["Grup", "Grup selesai"].includes(val)
                            ? "group"
                            : "finding";
                      const next = { ...filters };
                      if (k === "Grup selesai") next.status = "Completed";
                      if (k === "Overdue") next.overdue = "Ya";
                      if (["NCR", "Observation"].includes(val))
                        next.class = val;
                      if (
                        [
                          "Open",
                          "In Progress",
                          "Waiting Verification",
                          "Closed",
                        ].includes(val)
                      )
                        next.status = val;
                      change(target);
                      filter(next);
                      paginate(0);
                    }}
                  >
                    <span>{k}</span>
                    <strong>{n}</strong>
                  </button>
                ))}
              </div>
              <div className="chart-grid">
                {chart("Temuan per grup", (f) => names(s, f.v.group))}
                {chart("Departemen penanggung jawab", (f) =>
                  names(s, f.v.department),
                )}
                {chart("Klasifikasi", (f) => f.v.class)}
                {chart("Open vs Closed", (f) =>
                  f.v.status === "Closed" ? "Closed" : "Open",
                )}
                {chart("Standar / klausul", (f) => names(s, f.v.standard))}
                {chart(
                  "Tahun audit",
                  (f) =>
                    lookup(
                      s,
                      lookup(s, f.v.group)?.v.program || "",
                    )?.v.start?.slice(0, 4) || "",
                )}
                {chart(
                  "Realisasi CAPA per bulan",
                  (f) => f.v.actual.slice(0, 7),
                  fs.filter((f) => f.v.actual),
                )}
              </div>
            </>
          ) : (
            <article className="panel">
              <header className="panel-head">
                <strong>{rows.length} data</strong>
                <select
                  aria-label="Urutkan"
                  value={sort}
                  onChange={(e) => order(e.target.value)}
                >
                  <option>Urutan audit</option>
                  <option value="name">Nama</option>
                  <option value="status">Status</option>
                  <option value="target">Target</option>
                </select>
              </header>
              {!rows.length && (
                <p className="empty">Belum ada data yang sesuai.</p>
              )}
              {rows.slice(page * 10, page * 10 + 10).map((r) => (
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
                        r.v.status,
                        r.kind === "group" ? groupStatus(s, r) : "",
                        overdue(r, today) ? "Overdue" : "",
                        names(s, r.v.department || r.v.plant || r.v.program),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  </div>
                  <button onClick={() => edit(r)}>Detail / edit</button>
                  {["program", "group"].includes(r.kind) && (
                    <button
                      onClick={() =>
                        void save(
                          { ...s, rows: [...s.rows, ...duplicate(s, r)] },
                          "Duplikat " + r.id,
                        )
                      }
                    >
                      Duplikat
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
                  <button onClick={() => void remove(r)}>Hapus</button>
                </div>
              ))}
              <div className="tools-row">
                <button
                  disabled={page === 0}
                  onClick={() => paginate(page - 1)}
                >
                  Sebelumnya
                </button>
                <span>
                  {page + 1} / {Math.max(1, Math.ceil(rows.length / 10))}
                </span>
                <button
                  disabled={(page + 1) * 10 >= rows.length}
                  onClick={() => paginate(page + 1)}
                >
                  Berikutnya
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
    </div>
  );
}
