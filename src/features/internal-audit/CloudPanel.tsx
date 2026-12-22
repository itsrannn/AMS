import { useState } from "react";
import { useApp } from "../../app/context";
import { connectCloud } from "./cloud";
import {
  chooseSpace,
  currentSpace,
  guestPassphrase,
  readEnvelope,
  spaceLabel,
  unlock,
} from "./vault";
import { isSaving } from "./session";
const url = "https://cohwxpbgrirwaadauvgg.supabase.co";
const key = "sb_publishable_URObOdvqiSSNAqACsg2ufQ_YASvEwMq";
type Client = Awaited<ReturnType<typeof connectCloud>>;
export function CloudPanel() {
  const { t } = useApp();
  const [client, setClient] = useState<Client>();
  const [items, setItems] = useState<Awaited<ReturnType<Client["list"]>>>([]);
  const [message, show] = useState("");
  const [busy, setBusy] = useState(false);
  const [signup, register] = useState(false);
  async function run(job: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    show("");
    try {
      await job();
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      show(
        code === "AUTH"
          ? t(
              "Check credentials or sign in again.",
              "Periksa email dan kata sandi atau masuk kembali.",
            )
          : code === "CONFLICT"
            ? t(
                "Name already used. Choose another.",
                "Nama sudah dipakai. Pilih nama lain.",
              )
            : t(
                "Cloud operation failed. Keep your local backup.",
                "Operasi cloud gagal. Simpan cadangan lokal.",
              ),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <details style={{ marginBlock: 20 }}>
      <summary style={{ cursor: "pointer", fontWeight: 600 }}>
        Supabase · {t("Cloud backups", "Cadangan cloud")}
      </summary>
      <p>
        {t(
          "Manual copies of audit and document data including files. Use test data only. UNA plans stay local.",
          "Salinan manual data audit dan dokumen termasuk lampiran. Gunakan data simulasi saja. Rencana UNA tetap lokal.",
        )}
      </p>
      {!client ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const fd = new FormData(form);
            const email = String(fd.get("email")).trim(),
              password = String(fd.get("password"));
            form.reset();
            void run(async () => {
              if (signup) {
                const response = await fetch(url + "/auth/v1/signup", {
                  method: "POST",
                  headers: { apikey: key, "Content-Type": "application/json" },
                  body: JSON.stringify({ email, password }),
                });
                if (!response.ok) throw Error();
                register(false);
                show(
                  t(
                    "Check your email for confirmation, then sign in.",
                    "Cek email untuk konfirmasi, lalu masuk.",
                  ),
                );
                return;
              }
              const c = await connectCloud(url, key, email, password);
              setItems(await c.list());
              setClient(c);
            });
          }}
        >
          <label>
            Email
            <input type="email" autoComplete="username" required name="email" />
          </label>
          <label>
            {t("Password", "Kata sandi")}
            <input
              required
              type="password"
              autoComplete={signup ? "new-password" : "current-password"}
              name="password"
            />
          </label>
          <div className="button-list">
            <button disabled={busy}>
              {signup
                ? t("Create account", "Buat akun")
                : t("Sign in", "Masuk")}
            </button>
            <button
              disabled={busy}
              type="button"
              onClick={() => register(!signup)}
            >
              {signup ? t("Back", "Kembali") : t("Register", "Daftar")}
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="button-list">
            <button
              disabled={busy}
              onClick={() => {
                const name = prompt(
                  t("New cloud copy name", "Nama salinan cloud baru"),
                  spaceLabel(currentSpace()) + " " + new Date().toISOString(),
                )?.trim();
                if (!name) return;
                void run(async () => {
                  if (isSaving() || name.length > 160) throw Error();
                  const data = await readEnvelope();
                  if (!data) throw Error();
                  const head = await client.save(name, data);
                  const check = await client.load(head);
                  if (
                    check.data !== data.data ||
                    check.iv !== data.iv ||
                    check.salt !== data.salt
                  )
                    throw Error();
                  setItems((old) => [head, ...old]);
                  show(
                    t("Cloud copy verified.", "Salinan cloud terverifikasi."),
                  );
                });
              }}
            >
              {t("Save cloud copy", "Simpan salinan cloud")}
            </button>
            <button
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  setClient(undefined);
                  setItems([]);
                  await client.logout();
                })
              }
            >
              {t("Sign out", "Keluar")}
            </button>
          </div>
          {items.map((item) => (
            <p key={item.snapshot}>
              {item.name}{" "}
              <button
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    const old = currentSpace(),
                      next =
                        "demo:" +
                        item.name +
                        " " +
                        crypto.randomUUID().slice(0, 8);
                    const data = await client.load(item);
                    if (isSaving() || old !== currentSpace()) throw Error();
                    try {
                      chooseSpace(next);
                      await unlock(guestPassphrase, data);
                      location.reload();
                    } catch (e) {
                      chooseSpace(old);
                      throw e;
                    }
                  })
                }
              >
                {t("Restore as new workspace", "Pulihkan ke workspace baru")}
              </button>
            </p>
          ))}
        </>
      )}
      <p role="status">{busy ? t("Working…", "Memproses…") : message}</p>
    </details>
  );
}
