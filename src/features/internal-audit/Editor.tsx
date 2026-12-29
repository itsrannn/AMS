import { askConfirm } from "../../app/interaction";
import { useAuditLanguage } from "./language";
import { useEffect, useState } from "react";
import { Field, Modal } from "../../components/Common";
import { useApp } from "../../app/context";
import {
  fields,
  ids,
  of,
  names,
  findings,
  lookup,
  validate,
  titles,
  type Store,
  type Row,
  type Field as Spec,
} from "./model";
import { Attachments, type Save } from "./Attachments";
export function Editor({
  s,
  record,
  save,
  close,
}: {
  s: Store;
  record: Row;
  save: Save;
  close: () => void;
}) {
  const { ui } = useAuditLanguage();
  const { p } = useApp();
  const [r, set] = useState<Row>(record),
    [tab, pick] = useState("Informasi"),
    [err, error] = useState(""),
    [dirty, mark] = useState(false),
    [search, query] = useState("");
  const old = lookup(s, r.id),
    v = r.v;
  function change(k: string, val: string) {
    mark(true);
    set({
      ...r,
      v: {
        ...v,
        [k]: val,
        ...(r.kind === "finding" && k === "group"
          ? {
              department: "",
              seq: String(
                Math.max(0, ...findings(s, val).map((f) => +f.v.seq)) + 1,
              ),
            }
          : {}),
        ...(k === "status" &&
        old?.v.status === "Closed" &&
        val === "In Progress"
          ? {
              closed: "",
              verified: "",
              result: "Not Yet Verified",
              verificationNotes: "",
            }
          : {}),
      },
    });
  }
  useEffect(() => {
    const f = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", f);
    return () => window.removeEventListener("beforeunload", f);
  }, [dirty]);
  const tabs =
    r.kind === "finding"
      ? ["Informasi", "CAPA", "Evidence", "Verifikasi"]
      : r.kind === "program"
        ? ["Informasi", "Meeting Attendance"]
        : ["Informasi"];
  function field([k, title, type = "text"]: Spec) {
    const val = v[k] || "",
      multi = type.startsWith("*"),
      ref = type.includes("@") && (type.split("@")[1] as Row["kind"]);
    let options: { id: string; label: string }[] = [];
    if (ref) {
      options = of(s, ref)
        .filter(
          (x) =>
            x.id !== r.id &&
            (!["Nonaktif", "Arsip", "Obsolete"].includes(x.v.status) ||
              ids(val).includes(x.id)) &&
            !(
              r.kind === "finding" &&
              k === "department" &&
              !ids(lookup(s, v.group)?.v.departments).includes(x.id)
            ) &&
            !(
              r.kind === "finding" &&
              k === "standard" &&
              !ids(
                lookup(s, lookup(s, v.group)?.v.program || "")?.v.standards,
              ).includes(x.id)
            ),
        )
        .map((x) => ({ id: x.id, label: names(s, x.id) }));
    } else if (type.includes("|") || type === "classes")
      options = (
        type === "classes"
          ? s.classes.split(",")
          : type.replace(/^\*/, "").split("|")
      ).map((x) => ({ id: x, label: x }));
    if (ref || options.length) {
      return (
        <Field key={k} name={ui(title)}>
          <select
            multiple={multi}
            value={multi ? ids(val) : val}
            onChange={(e) =>
              change(
                k,
                multi
                  ? Array.from(e.target.selectedOptions, (o) => o.value).join(
                      ",",
                    )
                  : e.target.value,
              )
            }
          >
            {!multi && <option value="">—</option>}
            {options
              .filter(
                (x) =>
                  !ref ||
                  !search ||
                  ids(val).includes(x.id) ||
                  x.label.toLowerCase().includes(search.toLowerCase()),
              )
              .map((x) => (
                <option value={x.id} key={x.id}>
                  {ref ? x.label : ui(x.label)}
                </option>
              ))}
          </select>
        </Field>
      );
    }
    return (
      <Field key={k} name={ui(title)} wide={type === "long"}>
        {type === "long" ? (
          <textarea value={val} onChange={(e) => change(k, e.target.value)} />
        ) : (
          <input
            type={type}
            value={val}
            onChange={(e) => change(k, e.target.value)}
          />
        )}
      </Field>
    );
  }
  async function submit() {
    try {
      validate(s, r, old);
      if (
        old?.kind === "group" &&
        old.v.program !== v.program &&
        findings(s, r.id).length
      )
        throw Error("Grup berisi temuan tidak dapat dipindah program.");
      if (r.kind === "group") {
        const conflict = of(s, "group").filter(
          (g) =>
            g.id !== r.id &&
            g.v.date === v.date &&
            g.v.start < v.end &&
            g.v.end > v.start &&
            ids(g.v.auditors).some((x) => ids(v.auditors).includes(x)),
        );
        const holiday = p.holidays.find(
          (h) => h.date === v.date && !h.operating,
        );
        if (
          (conflict.length || holiday) &&
          !(await askConfirm(
            "Peringatan jadwal: " +
              [...conflict.map((g) => "Bentrok " + g.v.name), holiday?.name]
                .filter(Boolean)
                .join(", ") +
              ". Tetap simpan?",
          ))
        )
          return;
      }
      await save(
        {
          ...s,
          rows: old
            ? s.rows.map((x) => (x.id === r.id ? r : x))
            : [...s.rows, r],
        },
        "Simpan " + titles[r.kind] + " " + r.id,
      );
      mark(false);
      close();
    } catch (e) {
      error((e as Error).message);
    }
  }
  const spec = fields[r.kind],
    visible =
      r.kind === "finding"
        ? tab === "CAPA"
          ? spec.slice(11, 21)
          : tab === "Verifikasi"
            ? spec.slice(21)
            : spec.slice(0, 11)
        : spec;
  return (
    <Modal
      title={ui(titles[r.kind]) + " · " + ui(old ? "Detail" : "Baru")}
      close={async () => {
        if (!dirty || (await askConfirm(ui("Buang perubahan yang belum disimpan?"))))
          close();
      }}
    >
      <div className="tabs">
        {tabs.map((k) => (
          <button key={k} aria-pressed={k === tab} onClick={() => pick(k)}>
            {ui(k)}
          </button>
        ))}
      </div>
      {tab === "Evidence" || tab === "Meeting Attendance" ? (
        old ? (
          <>
            <p>
              {tab === "Meeting Attendance"
                ? s.files.filter(
                    (a) =>
                      a.owner === r.id &&
                      ["Opening", "Closing"].includes(a.category),
                  ).length + "/2 PDF"
                : r.v.name}
            </p>
            <Attachments
              s={s}
              save={save}
              owner={r.id}
              categories={
                tab === "Evidence"
                  ? [
                      "Before",
                      "After",
                      "Supporting",
                      "Approval",
                      "Verification",
                    ]
                  : ["Opening", "Closing"]
              }
              single={tab === "Meeting Attendance"}
            />
          </>
        ) : (
          <p>
            {ui("Simpan informasi terlebih dahulu untuk mengaitkan lampiran.")}
          </p>
        )
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          className="form-grid"
        >
          <Field wide name={ui("Cari pilihan master")}>
            <input
              type="search"
              value={search}
              onChange={(e) => query(e.target.value)}
            />
          </Field>
          {visible.map(field)}
          <div className="actions wide">
            <button className="primary">{ui("Simpan")}</button>
          </div>
        </form>
      )}
      {err && (
        <p role="alert" className="warn">
          {err}
        </p>
      )}
    </Modal>
  );
}
