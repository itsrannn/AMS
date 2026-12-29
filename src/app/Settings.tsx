import { askConfirm } from "./interaction";
import { useRef } from "react";
import { Download, Upload, Database, SlidersHorizontal } from "lucide-react";
import { useApp } from "./context";
import { demo, fresh } from "../features/una-planning/model";
import {
  download,
  detailsCsv,
  readBackup,
} from "../features/una-planning/data";
import { Field, Notice } from "../components/Common";
export function Settings() {
  const { p, t, save, clear, notify } = useApp();
  const file = useRef<HTMLInputElement>(null);
  const replace = (next: typeof p) =>
    save({ ...next, lang: p.lang, theme: p.theme });
  return (
    <div className="analysis">
      {import.meta.env.MODE==="staging"&&<a className="panel panel-pad" href="#/internal/templates">{t("Document templates","Template dokumen")} →</a>}
      <article className="panel">
        <header className="panel-head">
          <h2>
            <SlidersHorizontal />
            {t("Display preferences", "Preferensi tampilan")}
          </h2>
        </header>
        <div className="panel-pad form-grid">
          <Field name={t("Language", "Bahasa")}>
            <select
              value={p.lang}
              onChange={(e) =>
                save({ ...p, lang: e.target.value as typeof p.lang })
              }
            >
              <option value="en">English</option>
              <option value="id">Bahasa Indonesia</option>
            </select>
          </Field>
          <Field name={t("Theme", "Tema")}>
            <select
              value={p.theme}
              onChange={(e) =>
                save({ ...p, theme: e.target.value as typeof p.theme })
              }
            >
              <option value="light">{t("Light", "Terang")}</option>
              <option value="dark">{t("Dark", "Gelap")}</option>
            </select>
          </Field>
        </div>
      </article>
      <article className="panel">
        <header className="panel-head">
          <h2>
            <Database />
            {t("Planning data", "Data perencanaan")}
          </h2>
        </header>
        <div className="panel-pad">
          <Notice>
            {t(
              "Data stays in this browser and is not synchronized across devices or users. Backups can include site contacts and notes.",
              "Data tersimpan di browser ini dan tidak tersinkron antarperangkat atau pengguna. Cadangan dapat berisi kontak lokasi dan catatan.",
            )}
          </Notice>
          <div className="button-list">
            <button
              onClick={() =>
                download(
                  "ams-backup.json",
                  JSON.stringify(p, null, 2),
                  "application/json",
                )
              }
            >
              <Download />
              {t("Export backup (JSON)", "Ekspor cadangan (JSON)")}
            </button>
            <button onClick={() => file.current?.click()}>
              <Upload />
              {t("Import backup (JSON)", "Impor cadangan (JSON)")}
            </button>
            <button
              onClick={() =>
                download(
                  "ams-planning.csv",
                  detailsCsv(p),
                  "text/csv;charset=utf-8",
                )
              }
            >
              <Download />
              {t("Export planning CSV", "Ekspor perencanaan CSV")}
            </button>
          </div>
          <input
            type="file"
            hidden
            ref={file}
            accept=".json,application/json"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              try {
                const next = readBackup(await f.text());
                if (
                  (await askConfirm(
                    t(
                      "Replace the current plan with this backup?",
                      "Ganti rencana saat ini dengan cadangan ini?",
                    ),
                  )) &&
                  save(next)
                )
                  notify(t("Backup restored", "Cadangan dipulihkan"));
              } catch {
                notify(
                  t(
                    "Invalid or unsupported backup. The current plan was retained.",
                    "Cadangan tidak valid atau tidak didukung. Rencana saat ini tetap tersimpan.",
                  ),
                );
              }
            }}
          />
          <hr />
          <div className="button-list">
            <button
              onClick={async () => {
                if (
                  (await askConfirm(
                    t(
                      "Replace this plan with sample data?",
                      "Ganti rencana ini dengan data contoh?",
                    ),
                  ))
                )
                  replace(demo());
              }}
            >
              {t("Load demonstration data", "Muat data contoh")}
            </button>
            <button
              onClick={async () => {
                if (
                  (await askConfirm(
                    t(
                      "Reset the plan and keep display preferences?",
                      "Reset rencana dan pertahankan preferensi tampilan?",
                    ),
                  ))
                )
                  replace(fresh());
              }}
            >
              {t("Reset planning", "Reset perencanaan")}
            </button>
            <button
              className="danger"
              onClick={async () => {
                if (
                  (await askConfirm(
                    t(
                      "Clear UNA planning data from this browser, including preferences?",
                      "Hapus data perencanaan UNA dari browser ini, termasuk preferensi?",
                    ),
                  ))
                )
                  clear();
              }}
            >
              {t("Clear UNA planning data", "Hapus data perencanaan UNA")}
            </button>
          </div>
        </div>
      </article>
    </div>
  );
}
