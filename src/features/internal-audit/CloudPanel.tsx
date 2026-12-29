import { askConfirm } from "../../app/interaction";
import { useState, useEffect, type ReactNode } from "react";
import { useApp } from "../../app/context";
import { connectCloud, authKey, planKey, clearPlans, day, resetTeam } from "./cloud";
import { Sharing, Viewer } from "./Sharing";
import { commit, enterCloud, isSaving, useAuditStore } from "./session";
import { guestPassphrase, snapshot, unlock } from "./vault";
const url = "https://cohwxpbgrirwaadauvgg.supabase.co";
const key = "sb_publishable_URObOdvqiSSNAqACsg2ufQ_YASvEwMq";
type Client = Awaited<ReturnType<typeof connectCloud>>;
export let team: Client | undefined;
let startup: Promise<Client> | undefined;
async function resume() {
  const c = await connectCloud(url, key);
  if (c.role !== "viewer") {
    if(c.role==="owner"&&!sessionStorage.getItem(planKey)){
      const plan=await c.loadPlan()
      if(plan)sessionStorage.setItem(planKey+".rev",String(plan.plan_rev))
      if(plan?.plan){
        sessionStorage.setItem(planKey,JSON.stringify(plan.plan))
        location.reload()
        return new Promise<Client>(()=>{})
      }
    }
    const live = await c.openLive();
    enterCloud(null, live.data, live.write, async () => {
      await c.logout();
    });
  }
  team = c;
  return c;
}
export default function TeamGate({ children }: { children: ReactNode }) {
  const { t } = useApp();
  const [client, set] = useState<Client>(),
    [busy, wait] = useState(!!sessionStorage.getItem(authKey)),
    [error, fail] = useState(false);
  useEffect(() => {
    if (!sessionStorage.getItem(authKey)) return;
    let alive = true;
    void (startup ??= resume())
      .then((c) => {
        if (alive) set(c);
      })
      .catch(() => {
        if (alive) {
          sessionStorage.removeItem(authKey);
          clearPlans();
          fail(true);
          wait(false);
        }
      });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (!client) return;
    const expire = () => {
      document.documentElement.style.visibility = "hidden";
      resetTeam();
    };
    function check() {
      if (client && day() !== client.date) expire();
    }
    const timer = setTimeout(
      expire,
      (client.date + 1) * 86400000 - 7 * 3600000 - Date.now(),
    );
    const poll = setInterval(() => {
      check();
      void client
        .check()
        .then((ok) => {
          if (!ok) expire();
        })
        .catch(() => {
          if (!navigator.onLine) return;
          void client
            .check()
            .then((ok) => {
              if (!ok) expire();
            })
            .catch(expire);
        });
    }, 30000);
    window.addEventListener("pageshow", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(timer);
      clearInterval(poll);
      window.removeEventListener("pageshow", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [client]);
  if(busy&&!client)return <main className="ams-opening" role="status" aria-live="polite"><strong>AMS</strong><span>{t("Opening workspace…","Membuka workspace…")}</span></main>
  if (client)
    return client.role === "viewer" ? (
      <Viewer client={client} close={() => resetTeam(false)} />
    ) : (
      children
    );
  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "grid",
        placeItems: "center",
        padding: 16,
      }}
    >
      <form
        className="panel panel-pad"
        style={{ width: "min(100%,390px)", display: "grid", gap: 18 }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const fd = new FormData(e.currentTarget);
          wait(true);
          fail(false);
          try {
            await connectCloud(
              url,
              key,
              String(fd.get("email")).trim(),
              String(fd.get("password")),
            );
            history.replaceState(null, "", "#/dashboard");
            location.reload();
          } catch {
            fail(true);
            wait(false);
          }
        }}
      >
        <strong>AMS · {t("Team workspace", "Ruang kerja tim")}</strong>
        <h1 style={{ fontSize: 28, margin: 0 }}>{t("Sign in", "Masuk")}</h1>
        <label>
          Email
          <input
            style={{ width: "100%", marginTop: 6 }}
            name="email"
            type="email"
            autoComplete="username"
            required
          />
        </label>
        <label>
          {t("Password", "Kata sandi")}
          <input
            style={{ width: "100%", marginTop: 6 }}
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        {error && (
          <span role="alert">
            {t(
              "Check your credentials, membership and connection.",
              "Periksa akun, hak akses, dan koneksi.",
            )}
          </span>
        )}
        <button className="primary" disabled={busy}>
          {busy ? "…" : t("Sign in", "Masuk")}
        </button>
        <small>
          {t("Session ends at midnight WIB.", "Sesi berakhir pukul 00.00 WIB.")}
        </small>
      </form>
    </main>
  );
}
export function CloudPanel() {
  const c = team,
    s = useAuditStore(),
    { t } = useApp();
  const [items, list] = useState<Awaited<ReturnType<Client["list"]>>>([]),
    [message, show] = useState(""),
    [busy, wait] = useState(false);
  if (!c || c.role !== "owner" || !s) return null;
  async function run(fn: () => Promise<void>) {
    if (busy || isSaving()) return;
    wait(true);
    show("");
    try {
      await fn();
      show(t("Done", "Selesai"));
    } catch {
      show(
        t(
          "Operation failed. Check access and revision.",
          "Gagal. Periksa akses dan revisi.",
        ),
      );
    } finally {
      wait(false);
    }
  }
  async function backup() {
    if (!c || !s) throw Error();
    const copy = await snapshot(s);
    const head = await c.save((c.company==="primary"?"AMS ":"PT-"+c.company+" ") + new Date().toISOString(), copy);
    if ((await c.load(head)).data !== copy.data) throw Error();
    list(await c.list());
  }
  return (
    <>
      <Sharing client={c} />
      <details className="ws-panel"
        onToggle={(e) => {
          if (e.currentTarget.open) void run(async () => list(await c.list()));
        }}
      >
        <summary>{t("Internal backups", "Cadangan internal")}</summary>
        <button disabled={busy} onClick={() => void run(backup)}>
          {t("Create backup", "Buat cadangan")}
        </button>
        {items.filter(item=>c.company==="primary"?!item.name.startsWith("PT-"):item.name.startsWith("PT-"+c.company+" ")).map((item) => (
          <p key={item.snapshot}>
            {item.name}{" "}
            <button
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  const next = await unlock(
                    guestPassphrase,
                    await c.load(item),
                    true,
                  );
                  if (
                    !(await askConfirm(
                      t(
                        "Replace internal data after backup? Rows: ",
                        "Ganti data internal setelah pencadangan? Baris: ",
                      ) + next.data.rows.length,
                    ))
                  )
                    return;
                  await backup();
                  await commit(s, next.data, "Restore " + item.snapshot);
                  location.reload();
                })
              }
            >
              {t("Restore", "Pulihkan")}
            </button>
          </p>
        ))}
        <p role="status">{busy ? "…" : message}</p>
      </details>
    </>
  );
}
