import { Field, Notice } from "../../components/Common";
import { useApp } from "../../app/context";
import { methods, confirmations, type Config } from "./model";
import { windowFor, days } from "./engine";
import { formula, methodLabel, statusLabel } from "./dueLabels";

export function DueFields({ c, set }: { c: Config; set: (c: Config) => void }) {
  const { t } = useApp();
  function change<K extends keyof Config>(k: K, v: Config[K]) {
    set({
      ...c,
      [k]: v,
      ...(k === "method" ? { legacyOverride: false } : {}),
      ...(k === "method" ||
      (c.method === "certificate" && (k === "offset" || k === "expiry")) ||
      (c.method === "manual" && k === "official")
        ? { confirmation: "estimated" as const }
        : {}),
    });
  }
  const input = (
    k:
      | "expiry"
      | "since"
      | "issue"
      | "decision"
      | "validFrom"
      | "certificateNumber"
      | "official"
      | "confirmationDate"
      | "confirmationRef"
      | "confirmationNotes",
    en: string,
    id: string,
    type = "date",
  ) => (
    <Field name={t(en, id)}>
      <input
        type={type}
        required={
          (k === "expiry" && c.method === "certificate") ||
          (k === "official" && c.method === "manual")
        }
        value={c[k]}
        onChange={(e) => change(k, e.target.value)}
      />
    </Field>
  );
  const w = windowFor(c);
  return (
    <>
      <h3 className="wide">
        {t("Certificate information", "Informasi sertifikat")}
      </h3>
      {(["body", "scheme"] as const).map((k) => (
        <Field
          key={k}
          name={
            k === "body"
              ? t("Certification body", "Lembaga sertifikasi")
              : t("Certification scheme", "Skema sertifikasi")
          }
        >
          <input value={c[k]} onChange={(e) => change(k, e.target.value)} />
        </Field>
      ))}
      {input(
        "certificateNumber",
        "Certificate number",
        "Nomor sertifikat",
        "text",
      )}
      {input("since", "Certified since", "Tersertifikasi sejak")}
      {input("decision", "Certification decision", "Keputusan sertifikasi")}
      {input("issue", "Certificate issued", "Penerbitan sertifikat")}
      {input("validFrom", "Valid from", "Berlaku mulai")}
      {input("expiry", "Certificate expiry", "Kedaluwarsa sertifikat")}
      <h3 className="wide">{t("Audit due date", "Jatuh tempo audit")}</h3>
      <Field name={t("Intended audit year", "Tahun pelaksanaan audit")}>
        <input
          type="number"
          min="1"
          max="9999"
          required
          value={c.intendedYear ?? Number(c.end.slice(0, 4)) + 1}
          onChange={(e) =>
            change(
              "intendedYear",
              e.target.value ? Number(e.target.value) : undefined,
            )
          }
        />
      </Field>
      <Field name={t("Calculation method", "Metode perhitungan")}>
        <select
          value={c.method}
          onChange={(e) => change("method", e.target.value as Config["method"])}
        >
          {methods.map((v) => (
            <option value={v} key={v}>
              {methodLabel(v, t)}
            </option>
          ))}
        </select>
      </Field>
      {c.legacyOverride && (
        <button
          type="button"
          onClick={() =>
            set({ ...c, legacyOverride: false, confirmation: "estimated" })
          }
        >
          {t(
            "Use surveillance anniversary instead of saved override",
            "Gunakan anniversary surveillance untuk mengganti tanggal lama",
          )}
        </button>
      )}
      {c.method === "certificate" && (
        <Field
          name={t("Certificate cycle reference", "Referensi siklus sertifikat")}
        >
          <select
            value={c.offset}
            onChange={(e) =>
              change("offset", Number(e.target.value) as Config["offset"])
            }
          >
            {([24, 12, 0] as const).map((n) => (
              <option key={n} value={n}>
                {t("Expiry minus", "Kedaluwarsa dikurangi")} {n}{" "}
                {t("months", "bulan")}
              </option>
            ))}
          </select>
        </Field>
      )}
      {c.method === "manual" &&
        input("official", "Official due date", "Jatuh tempo resmi")}
      <Field name={t("Due date confirmation", "Konfirmasi jatuh tempo")}>
        <select
          value={c.confirmation}
          onChange={(e) =>
            change("confirmation", e.target.value as Config["confirmation"])
          }
        >
          {confirmations.map((s) => (
            <option key={s} value={s}>
              {statusLabel(s, t)}
            </option>
          ))}
        </select>
      </Field>
      {input("confirmationDate", "Confirmation date", "Tanggal konfirmasi")}
      {input(
        "confirmationRef",
        "Confirmation reference",
        "Referensi konfirmasi",
        "text",
      )}
      {input(
        "confirmationNotes",
        "Confirmation notes",
        "Catatan konfirmasi",
        "text",
      )}
      <div className="wide">
        <p>
          {formula(c, t)} · {t("Due date", "Jatuh tempo")}{" "}
          <strong>{w.due || "—"}</strong>
        </p>
        {w.start && (
          <p>
            UNA {w.start} – {w.end} · {days(w.start, w.end)}{" "}
            {t("calendar days", "hari kalender")}
          </p>
        )}
        <Warnings year={w.yearConflict} before={w.beforeAudit} />
      </div>
    </>
  );
}

export function Warnings({ year, before }: { year: boolean; before: boolean }) {
  const { t } = useApp();
  return (
    <>
      {year && (
        <Notice>
          {t(
            "Window extends outside the intended audit year. Review with SGS.",
            "Jendela di luar tahun pelaksanaan audit. Tinjau bersama SGS.",
          )}
        </Notice>
      )}
      {before && (
        <Notice>
          {t(
            "Window begins before the last completed audit ended. Review the cycle reference.",
            "Jendela dimulai sebelum audit terakhir selesai. Tinjau referensi siklus.",
          )}
        </Notice>
      )}
    </>
  );
}
export function DueComparison() {
  const { p, t, fmt } = useApp(),
    c = p.config;
  const rows = methods.map((method) => {
    const ref =
      method === "certificate"
        ? c.expiry
        : method === "surveillance"
          ? c.end
          : c.official;
    return {
      method,
      ref,
      w: ref
        ? windowFor({ ...c, method, legacyOverride: false }, "current")
        : null,
    };
  });
  const starts = rows.flatMap((r) => (r.w ? [r.w.start] : [])).sort(),
    ends = rows.flatMap((r) => (r.w ? [r.w.end] : [])).sort();
  const start = starts[0],
    end = ends.at(-1)!,
    span = days(start, end);
  return (
    <article className="panel">
      <header className="panel-head">
        <h2>
          {t("Due date method comparison", "Perbandingan metode jatuh tempo")}
        </h2>
      </header>
      <p className="panel-pad">
        {t(
          "Internal planning assumptions using the current SGS window (due date minus 6 to 3 months).",
          "Asumsi perencanaan internal memakai jendela SGS saat ini (6 hingga 3 bulan sebelum jatuh tempo).",
        )}
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {[
                t("Method", "Metode"),
                t("Reference date", "Tanggal acuan"),
                t("Due date", "Jatuh tempo"),
                t("UNA window", "Jendela UNA"),
                t("Days", "Hari"),
                t("Intended year", "Tahun rencana"),
                t("Confirmation", "Konfirmasi"),
              ].map((v) => (
                <th key={v}>{v}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ method, ref, w }) => (
              <tr
                key={method}
                className={method === c.method ? "selected-method" : ""}
              >
                <td>
                  {methodLabel(method, t)}
                  {method === c.method && " ✓"}
                </td>
                <td>{ref ? fmt(ref) : "—"}</td>
                <td>{w ? fmt(w.due) : "—"}</td>
                <td>
                  {w && (
                    <>
                      {fmt(w.start)} – {fmt(w.end)}
                      <div className="track">
                        <i
                          className="current"
                          style={{
                            left:
                              (100 * (days(start, w.start) - 1)) / span + "%",
                            width: (100 * days(w.start, w.end)) / span + "%",
                          }}
                        />
                      </div>
                    </>
                  )}
                </td>
                <td>{w ? days(w.start, w.end) : "—"}</td>
                <td>
                  {w
                    ? w.yearConflict
                      ? t("Review", "Tinjau")
                      : t("Matches", "Sesuai")
                    : "—"}
                </td>
                <td>
                  {w
                    ? statusLabel(
                        method === c.method && !c.legacyOverride
                          ? c.confirmation
                          : "estimated",
                        t,
                      )
                    : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </article>
  );
}
