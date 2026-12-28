import { useState, useEffect, useRef } from "react";
import { useApp } from "../../app/context";
import type { Member, connectCloud } from "./cloud";
import type { Workspace } from "../documents/model";
import type { Store } from "./model";
import VisualMapping from "../documents/VisualMapping";
import "../documents/documents.css";
type Client = Awaited<ReturnType<typeof connectCloud>>;

export function Sharing({ client }: { client: Client }) {
  const { t } = useApp();
  const [members, set] = useState<Member[]>([]),
    [docs, list] = useState<Store["rows"]>([]),
    [shared, mark] = useState<string[]>([]);
  const [busy, wait] = useState(false),
    [error, report] = useState(false),
    [q, search] = useState("");
  async function run(action?: () => Promise<unknown>) {
    wait(true);
    report(false);
    try {
      if (action) await action();
      const [people, ids, live] = await Promise.all([
        client.members(),
        client.shared(),
        client.openLive(),
      ]);
      set(people);
      mark(ids);
      list(
        live.data.rows.filter(
          (r) => r.kind === "document" && r.v.status === "Aktif",
        ),
      );
    } catch {
      report(true);
    } finally {
      wait(false);
    }
  }
  return (
    <details
      className="dm"
      onToggle={(e) => {
        if (e.currentTarget.open) void run();
      }}
    >
      <summary>{t("Manage access", "Kelola akses")}</summary>
      <p>
        {t(
          "Authorize an email, then create its account in Supabase Auth. No email is sent here.",
          "Beri izin email lalu buat akunnya di Supabase Auth. Menu ini tidak mengirim email.",
        )}
      </p>
      <form
        className="dm-row"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget,
            fd = new FormData(form);
          void run(async () => {
            await client.allow(String(fd.get("email")), String(fd.get("role")));
            form.reset();
          });
        }}
      >
        <input
          required
          type="email"
          name="email"
          placeholder="Email"
          aria-label="Email"
        />
        <select name="role" aria-label={t("Role", "Peran")}>
          <option value="viewer">Viewer</option>
          <option value="admin">Admin</option>
        </select>
        <button disabled={busy}>{t("Grant access", "Beri akses")}</button>
      </form>
      {members.map((m) => (
        <div key={m.email} className="dm-row">
          {m.email} · {m.role} {!m.member_id && t("(pending)", "(menunggu)")}
          {m.role !== "owner" && (
            <button
              disabled={busy}
              onClick={() => void run(() => client.revoke(m.email))}
            >
              {t("Revoke", "Cabut akses")}
            </button>
          )}
        </div>
      ))}
      <h3>
        {t("Visible to all viewers", "Terlihat oleh semua viewer")} (
        {shared.length})
      </h3>
      <input
        type="search"
        aria-label={t("Search documents", "Cari dokumen")}
        placeholder={t("Number or title", "Nomor atau judul")}
        value={q}
        onChange={(e) => search(e.target.value)}
      />
      <div style={{ maxHeight: 280, overflow: "auto" }}>
        {docs
          .filter((r) =>
            (r.v.number + " " + r.v.name)
              .toLowerCase()
              .includes(q.toLowerCase()),
          )
          .map((r) => (
            <label key={r.id}>
              <input
                type="checkbox"
                disabled={busy}
                checked={shared.includes(r.id)}
                onChange={(e) => {
                  const checked = e.target.checked;
                  void run(() => client.share(r.id, checked));
                }}
              />
              {r.v.number} · {r.v.name}
            </label>
          ))}
      </div>
      {error && (
        <p role="alert">
          {t(
            "Check access and refresh this panel.",
            "Periksa akses dan buka ulang panel.",
          )}
        </p>
      )}
    </details>
  );
}

export function Viewer({
  client,
  close,
}: {
  client: Client;
  close: () => void;
}) {
  const { t } = useApp();
  const modal = useRef<HTMLDialogElement>(null);
  const [query,search]=useState("")
  const [w, set] = useState<Workspace>(),
    [focus, select] = useState(""),
    [failed, fail] = useState(false);
  useEffect(() => {
    let active = true;
    const dialog = modal.current!;
    dialog.showModal();
    async function refresh() {
      try {
        const next = await client.view();
        if (active) {
          set(next);
          fail(false);
        }
      } catch {
        if (active) {
          set(undefined);
          fail(true);
        }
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
    void client.logout();close();
  }
  return (
    <dialog
      ref={modal}
      onCancel={exit}
      style={{
        width: "96vw",
        height: "94vh",
        margin: "auto",
        background: "var(--paper)",
        color: "var(--ink)",
        border: "1px solid var(--line)",
        padding: 20,
        borderRadius: 12,
      }}
    >
      <div className="dm">
        <div className="dm-row">
          <h2 style={{ flex: 1 }}>AMS · Viewer</h2>
          <button onClick={exit}>{t("Sign out", "Keluar")}</button>
        </div>
        {w ? (
          <>
            <details open={!focus}>
              <summary>
                {t("Shared documents", "Dokumen dibagikan")} ({w.docs.length})
              </summary>
              <div style={{ maxHeight: 200, overflow: "auto" }}>
                <input type="search" aria-label={t("Search documents","Cari dokumen")} placeholder={t("Number or title","Nomor atau judul")} value={query} onChange={e=>search(e.target.value)}/>
                {w.docs.filter(d=>(d.code+" "+d.title).toLowerCase().includes(query.trim().toLowerCase())).map((d) => (
                  <div key={d.id}>
                    <button onClick={() => select(d.id)}>
                      {d.code} · {d.title}
                    </button>
                  </div>
                ))}
              </div>
            </details>
            <VisualMapping w={w} focus={focus} onFocus={select} />
          </>
        ) : (
          <p>
            {failed
              ? t("Access unavailable", "Akses tidak tersedia")
              : t("Loading…", "Memuat…")}
          </p>
        )}
      </div>
    </dialog>
  );
}

