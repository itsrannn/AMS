import { useState, useEffect, useRef } from "react";
import { useApp } from "../../app/context";
import {
  companyKey,
  planKey,
  type Member,
  type Access,
  type Feature,
  type ReadSpace,
  type connectCloud,
} from "./cloud";
import { isSaving } from "./session";
import VisualMapping from "../documents/VisualMapping";
import "../documents/documents.css";
type Client = Awaited<ReturnType<typeof connectCloud>>;
const labels = {
  documents: "Document Register & Mapping",
  tracker: "Document Change Tracker",
  una: "UNA Planning",
  audit: "Internal Audit",
  patrol: "Daily Patrol",
};
const features = Object.keys(labels) as Feature[];
export function switchCompany(id: string) {
  if (isSaving()) return;
  sessionStorage.setItem(companyKey, id);
  history.replaceState(null, "", "#/dashboard");
  location.reload();
}
export function Sharing({ client: c }: { client: Client }) {
  const { t, p } = useApp();
  const [members, set] = useState<Member[]>([]),
    [rights, list] = useState<Access[]>([]),
    [busy, wait] = useState(true),
    [message, tell] = useState("");
  const [email, pick] = useState(""),
    [chosen, choose] = useState<Feature[]>([]),
    [revision, rev] = useState<number>();
  const company = c.spaces.find((w) => w.id === c.company)!;
  const [name, rename] = useState(company.name),
    [next, create] = useState("");
  useEffect(() => {
    let live = true;
    Promise.all([c.members(), c.rights(), c.loadPlan()])
      .then(([a, b, plan]) => {
        if (live) {
          set(a);
          list(b);
          rev(
            plan
              ? Number(
                  sessionStorage.getItem(planKey + ".rev") ?? plan.plan_rev,
                )
              : undefined,
          );
          wait(false);
        }
      })
      .catch(() => {
        if (live)
          tell(
            t("Reload to check permissions", "Muat ulang untuk memeriksa izin"),
          );
      });
    return () => {
      live = false;
    };
  }, [c, t]);
  async function run(action: () => Promise<unknown>) {
    if (busy || isSaving()) return;
    wait(true);
    tell("");
    try {
      await action();
      set(await c.members());
      list(await c.rights());
      tell(t("Saved", "Tersimpan"));
    } catch {
      tell(
        t(
          "Could not complete. Check permissions or reload.",
          "Gagal. Periksa izin atau muat ulang.",
        ),
      );
    } finally {
      wait(false);
    }
  }
  const viewers = members.filter((m) => m.role === "viewer");
  return (
    <div className="ws-stack">
      <section className="ws-panel">
        <h3>
          {t("Active company", "Perusahaan aktif")} · {company.name}
        </h3>
        <small>
          {t(
            "Switch in the sidebar. New companies start empty and are owner-only.",
            "Pindah PT di sidebar. PT baru dimulai kosong dan hanya dapat dikelola owner.",
          )}
        </small>
        <div className="ws-grid">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                await c.rename(name.trim());
                location.reload();
              });
            }}
          >
            <label>
              {t("Workspace name", "Nama workspace")}
              <input
                required
                maxLength={80}
                value={name}
                onChange={(e) => rename(e.target.value)}
              />
            </label>
            <button
              disabled={busy || !name.trim() || name.trim() === company.name}
            >
              {t("Rename", "Ubah nama")}
            </button>
          </form>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () =>
                switchCompany(await c.addCompany(next.trim())),
              );
            }}
          >
            <label>
              {t("New company", "PT baru")}
              <input
                placeholder="PT B"
                required
                maxLength={80}
                value={next}
                onChange={(e) => create(e.target.value)}
              />
            </label>
            <button className="primary" disabled={busy || !next.trim()}>
              + {t("Create & switch", "Buat dan pindah")}
            </button>
          </form>
        </div>
      </section>
      <section className="ws-panel">
        <h3>
          {t("Viewer access", "Akses viewer")} · {company.name}
        </h3>
        <small>
          {t(
            "1. Authorize an email. 2. Create or invite that user in Supabase Auth. 3. Select features and save. No email is sent here. Pending means the account is not linked yet.",
            "1. Daftarkan email. 2. Buat atau undang pengguna di Supabase Auth. 3. Pilih fitur dan simpan. AMS tidak mengirim email. Pending berarti akun belum terhubung.",
          )}
        </small>
        <form
          className="ws-line"
          onSubmit={(e) => {
            e.preventDefault();
            const f = e.currentTarget;
            const mail = String(new FormData(f).get("email"))
              .toLowerCase()
              .trim();
            void run(async () => {
              await c.allow(mail, "viewer");
              f.reset();
              pick(mail);
              choose([]);
            });
          }}
        >
          <input
            aria-label="Email viewer"
            name="email"
            placeholder="Email viewer"
            type="email"
            required
          />
          <button disabled={busy}>+ Viewer</button>
        </form>
        <label>
          Viewer
          <select
            disabled={busy}
            value={email}
            onChange={(e) => {
              const id = e.target.value;
              pick(id);
              choose(rights.find((r) => r.email === id)?.features || []);
              tell("");
            }}
          >
            <option value="">{t("Select a viewer", "Pilih viewer")}</option>
            {viewers.map((m) => (
              <option key={m.email} value={m.email}>
                {m.email} · {m.member_id ? t("Linked", "Terhubung") : "Pending"}
              </option>
            ))}
          </select>
        </label>
        {email && (
          <>
            <small>
              {t(
                "Read-only for this company. Documents includes every active document and its links. Other features share summaries only.",
                "Hanya baca di PT ini. Dokumen mencakup seluruh dokumen aktif dan relasinya. Fitur lain hanya membagikan ringkasan.",
              )}
            </small>
            <div className="ws-grid">
              {features.map((k) => (
                <label className="ws-choice" key={k}>
                  <input
                    type="checkbox"
                    checked={chosen.includes(k)}
                    disabled={busy}
                    onChange={(e) =>
                      choose(
                        e.target.checked
                          ? [...chosen, k]
                          : chosen.filter((x) => x !== k),
                      )
                    }
                  />
                  {labels[k]}
                </label>
              ))}
            </div>
            <div className="ws-line">
              <button
                className="primary"
                disabled={busy}
                onClick={() =>
                  void run(() =>
                    c.saveRights(
                      email,
                      chosen,
                      rights.some((r) => r.email === email),
                    ),
                  )
                }
              >
                {t("Save access", "Simpan akses")} · {chosen.length}
              </button>
              <button disabled={busy} onClick={() => choose([])}>
                {t("Uncheck all", "Kosongkan")}
              </button>
            </div>
          </>
        )}
      </section>
      <details className="ws-panel">
        <summary>
          {t("Team accounts", "Akun tim")} · {members.length}
        </summary>
        <p>
          {t(
            "Removing a team account revokes its access across all companies. Admins can edit PT A only.",
            "Pencabutan akun tim berlaku untuk semua PT. Admin hanya dapat mengedit PT A.",
          )}
        </p>
        {members.map((m) => (
          <div className="ws-line" key={m.email}>
            <span>
              {m.email} · {m.role} {!m.member_id && " · Pending"}
            </span>
            {m.role !== "owner" && (
              <button
                disabled={busy}
                onClick={() => {
                  if (
                    confirm(
                      t(
                        "Revoke access to all companies for ",
                        "Cabut akses seluruh PT untuk ",
                      ) +
                        m.email +
                        "?",
                    )
                  )
                    void run(async () => {
                      await c.revoke(m.email);
                      pick("");
                      choose([]);
                    });
                }}
              >
                {t("Revoke", "Cabut")}
              </button>
            )}
          </div>
        ))}
        {c.company === "primary" && (
          <form
            className="ws-line"
            onSubmit={(e) => {
              e.preventDefault();
              const mail = String(new FormData(e.currentTarget).get("email"));
              if (
                confirm(
                  t(
                    "Grant editing rights for PT A?",
                    "Izinkan pengeditan PT A?",
                  ),
                )
              )
                void run(() => c.allow(mail, "admin"));
            }}
          >
            <input
              required
              type="email"
              name="email"
              placeholder="Email admin"
            />
            <button disabled={busy}>+ Admin</button>
          </form>
        )}
      </details>
      <details className="ws-panel">
        <summary>
          {t("Save UNA & patrol summaries", "Simpan UNA dan ringkasan patroli")}
        </summary>
        <p>
          {t(
            "Save the current UNA plan for this company before signing out. Patrol shares a snapshot of dates, locations and counts only. Refresh it after changes.",
            "Simpan rencana UNA PT ini sebelum keluar. Ringkasan patroli hanya memuat tanggal, lokasi, dan jumlah temuan. Perbarui setelah ada perubahan.",
          )}
        </p>
        <div className="ws-line">
          <button
            disabled={busy || revision === undefined}
            onClick={() =>
              void run(async () => {
                if (revision === undefined) return;
                await c.savePlan(p, revision);
                rev(revision + 1);
                sessionStorage.setItem(planKey + ".rev", String(revision + 1));
              })
            }
          >
            {t("Save UNA to cloud", "Simpan UNA ke cloud")}
          </button>
          <button
            disabled={busy}
            onClick={() =>
              void run(async () => {
                const remote = await c.patrolAccess();
                const { repository } = await import("../patrol/storage");
                const { book } = await (
                  await repository(remote.scope, remote)
                ).sync();
                await c.publishRounds(
                  book.rounds.map((r) => [
                    r.start.slice(0, 10),
                    r.dept,
                    r.area,
                    String(book.items.filter((i) => i.round === r.id).length),
                  ]),
                );
              })
            }
          >
            {t("Refresh patrol summary", "Perbarui ringkasan patroli")}
          </button>
        </div>
      </details>
      {message && (
        <strong className="ws-feedback" role="status">
          {message}
        </strong>
      )}
    </div>
  );
}
export function Viewer({
  client,
  close,
}: {
  client: Client;
  close: () => void;
}) {
  const { t } = useApp(),
    modal = useRef<HTMLDialogElement>(null);
  const [spaces, set] = useState<ReadSpace[]>(),
    [index, pick] = useState(0),
    [tab, show] = useState<Feature>(),
    [query, search] = useState(""),
    [focus, select] = useState(""),
    [error, fail] = useState(false);
  useEffect(() => {
    let active = true,
      loading = false;
    const dialog = modal.current!;
    dialog.showModal();
    async function refresh() {
      if (loading) return;
      loading = true;
      try {
        const result = await client.view();
        if (active) {
          set(result);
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
    return () => {
      active = false;
      clearInterval(timer);
      dialog.close();
    };
  }, [client]);
  function exit() {
    void client.logout();
    close();
  }
  const w = spaces?.[index] || spaces?.[0],
    key = tab && w?.features.includes(tab) ? tab : w?.features[0];
  const heads = {
    tracker: ["Document", "Rev", "Status", "Update", "Target"],
    audit: ["Program", "Status"],
    una: ["Scheme", "Audit", "Start", "End", "Status", "Blackout"],
    patrol: ["Date", "Dept", "Area", "Findings"],
  };
  return (
    <dialog ref={modal} className="ws-view" onCancel={exit}>
      <div className="dm ws-stack">
        <div className="ws-line">
          <h2>AMS · Viewer</h2>
          <button onClick={exit}>{t("Sign out", "Keluar")}</button>
        </div>
        {w && key ? (
          <>
            <select
              aria-label="Workspace"
              value={w.id}
              onChange={(e) => {
                pick(e.target.selectedIndex);
                show(undefined);
                select("");
                search("");
              }}
            >
              {spaces?.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <div className="ws-line">
              {w.features.map((k) => (
                <button
                  key={k}
                  className={key === k ? "primary" : ""}
                  onClick={() => {
                    show(k);
                    search("");
                    select("");
                  }}
                >
                  {labels[k]}
                </button>
              ))}
            </div>
            <input
              type="search"
              aria-label="Search"
              placeholder={t("Search", "Cari")}
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            {key === "documents" ? (
              <>
                <div style={{ maxHeight: 230, overflow: "auto" }}>
                  {w.docs
                    .filter((d) =>
                      (d.code + " " + d.title)
                        .toLowerCase()
                        .includes(query.toLowerCase()),
                    )
                    .map((d) => (
                      <div key={d.id}>
                        <button onClick={() => select(d.id)}>
                          {d.code} · {d.title}
                        </button>
                      </div>
                    ))}
                </div>
                {focus && w.docs.some((d) => d.id === focus) && (
                  <VisualMapping
                    key={w.id}
                    w={w}
                    focus={focus}
                    onFocus={select}
                  />
                )}
              </>
            ) : w[key]?.length ? (
              <div style={{ overflow: "auto" }}>
                <table>
                  <thead>
                    <tr>
                      {heads[key].map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {w[key]
                      ?.filter((row) =>
                        row
                          .join(" ")
                          .toLowerCase()
                          .includes(query.toLowerCase()),
                      )
                      .map((row, i) => (
                        <tr key={i}>
                          {row.map((v, j) => (
                            <td key={j}>{v || "—"}</td>
                          ))}
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>{t("No published records yet", "Belum ada data dibagikan")}</p>
            )}
          </>
        ) : (
          <p>
            {error
              ? t("Access unavailable", "Akses tidak tersedia")
              : spaces
                ? t(
                    "No features assigned. Contact the owner.",
                    "Belum ada akses fitur. Hubungi owner.",
                  )
                : "…"}
          </p>
        )}
      </div>
    </dialog>
  );
}
