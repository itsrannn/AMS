import { useState } from "react";
import { useApp } from "../../app/context";
import { Field, Save, Notice } from "../../components/Common";
import { auditTypes, type Config } from "./model";
import { DueFields } from "./DueDates";
export function Configuration() {
  const { p, save, t, label, open } = useApp();
  const [c, set] = useState(p.config);
  const update = <K extends keyof Config>(k: K, v: Config[K]) =>
    set({
      ...c,
      [k]: v,
      ...(k === "end" && c.method === "surveillance"
        ? { confirmation: "estimated" as const }
        : {}),
    });
  const text = (
    k: "site" | "body" | "scheme" | "cycle" | "start" | "end" | "official",
    en: string,
    id: string,
    type = "text",
  ) => (
    <Field name={t(en, id)}>
      <input
        type={type}
        required={type === "date" && k !== "official"}
        value={c[k]}
        onChange={(e) => update(k, e.target.value)}
        min={k === "end" ? c.start : undefined}
      />
    </Field>
  );
  return (
    <form
      className="form-grid"
      onSubmit={(e) => {
        e.preventDefault();
        if (save({ ...p, config: c })) open(null);
      }}
    >
      {text("site", "Site / factory name", "Nama lokasi / pabrik")}
      {text("cycle", "Planning reference", "Referensi perencanaan")}
      <DueFields c={c} set={set} />
      <Field name={t("Previous audit type", "Jenis audit terakhir")}>
        <select
          value={c.auditType}
          onChange={(e) =>
            update("auditType", e.target.value as Config["auditType"])
          }
        >
          {auditTypes.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </Field>
      <Field name={t("Planning status", "Status rencana")}>
        <select
          value={c.status}
          onChange={(e) => update("status", e.target.value as Config["status"])}
        >
          {(["draft", "submitted", "confirmed"] as const).map((x) => (
            <option key={x} value={x}>
              {label(x)}
            </option>
          ))}
        </select>
      </Field>
      {text("start", "Previous audit start", "Awal audit terakhir", "date")}
      {text("end", "Previous audit end", "Akhir audit terakhir", "date")}
      <Field name={t("Scheduling preset", "Aturan penjadwalan")}>
        <select
          value={c.rule}
          onChange={(e) => update("rule", e.target.value as Config["rule"])}
        >
          {["current", "previous"].map((r) => (
            <option key={r} value={r}>
              {label(r)}
            </option>
          ))}
        </select>
      </Field>
      <Field name={t("Blackout counting method", "Cara menghitung blackout")}>
        <select
          value={c.counting}
          onChange={(e) =>
            update("counting", e.target.value as Config["counting"])
          }
        >
          <option value="operating">
            {t("Operating days", "Hari operasi")}
          </option>
          <option value="calendar">
            {t("Calendar days", "Hari kalender")}
          </option>
        </select>
      </Field>
      <div className="wide">
        <Notice>
          {t(
            "SGS specifies a maximum of 15 days. Confirm the counting basis with SGS. Calendar-day mode also counts explicitly selected regular days off.",
            "SGS menetapkan maksimum 15 hari. Konfirmasikan dasar perhitungan kepada SGS. Mode kalender turut menghitung hari libur rutin yang dipilih.",
          )}
        </Notice>
      </div>
      <Field wide name={t("Notes", "Catatan")}>
        <textarea
          value={c.notes}
          onChange={(e) => update("notes", e.target.value)}
        />
      </Field>
      <Save />
    </form>
  );
}
export function Schedule() {
  const { p, t, weekday, save, open } = useApp();
  const [shifts, set] = useState(p.shifts);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (save({ ...p, shifts })) open(null);
      }}
    >
      {[6, 0, 1, 2, 3, 4, 5].map((n) => {
        const s = shifts[n];
        const change = (patch: Partial<typeof s>) =>
          set(shifts.map((v, i) => (i === n ? { ...v, ...patch } : v)));
        return (
          <fieldset key={n}>
            <legend>{weekday(n)}</legend>
            <label>
              <input
                type="checkbox"
                checked={s.on}
                onChange={(e) => change({ on: e.target.checked })}
              />{" "}
              {t("Operating", "Beroperasi")}
            </label>
            <div className="form-grid">
              {(
                [
                  ["pattern", "Shift pattern", "Pola shift"],
                  ["hours", "Operating hours", "Jam operasi"],
                  ["notes", "Notes", "Catatan"],
                ] as const
              ).map(([k, en, id]) => (
                <Field key={k} name={t(en, id)}>
                  <input
                    value={s[k]}
                    onChange={(e) => change({ [k]: e.target.value })}
                  />
                </Field>
              ))}
            </div>
            <div className="checks">
              {(
                [
                  ["day", "Day shift", "Shift siang"],
                  ["night", "Night shift", "Shift malam"],
                  ["continuous", "24-hour operation", "Operasi 24 jam"],
                ] as const
              ).map(([k, en, id]) => (
                <label key={k}>
                  <input
                    type="checkbox"
                    checked={s[k]}
                    onChange={(e) => change({ [k]: e.target.checked })}
                  />{" "}
                  {t(en, id)}
                </label>
              ))}
            </div>
          </fieldset>
        );
      })}
      <Save />
    </form>
  );
}
