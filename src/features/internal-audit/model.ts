export const kinds = [
  "plant",
  "department",
  "person",
  "standard",
  "document",
  "program",
  "group",
  "finding",
  "template",
] as const;
export type Kind = (typeof kinds)[number];
export type Row = { id: string; kind: Kind; v: Record<string, string> };
export type FileRec = {
  id: string;
  owner: string;
  category: string;
  name: string;
  mime: string;
  data: string;
  description: string;
  at: string;
  pages: number;
  pdfFor?: string;
  source?: string;
};
export type Archive = {
  id: string;
  program: string;
  title: string;
  plant: string;
  year: string;
  standards: string;
  version: number;
  at: string;
  actor: string;
  reason: string;
  pdf: string;
  snapshot: string;
};
export type Store = {
  changes?: import("../documents/changes").Change[];
  mapping?: import("../documents/model").Meta;
  version: 1;
  rows: Row[];
  files: FileRec[];
  archives: Archive[];
  logs: { at: string; actor: string; action: string }[];
  strictObservation: boolean;
  classes: string;
  company: string;
};
export const titles: Record<Kind, string> = {
  plant: "Plant",
  department: "Departemen",
  person: "Personel",
  standard: "Standar & klausul",
  document: "Prosedur & dokumen",
  program: "Program audit",
  group: "Jadwal & grup audit",
  finding: "Temuan audit",
  template: "Template laporan",
};
export type Field = [string, string, string?];
export const fields: Record<Kind, Field[]> = {
  plant: [
    ["name", "Nama plant"],
    ["company", "Perusahaan"],
    ["location", "Lokasi"],
    ["manager", "Plant manager", "@person"],
    ["mr", "Management representative", "@person"],
    ["status", "Status", "Aktif|Nonaktif"],
  ],
  department: [
    ["name", "Departemen"],
    ["abbr", "Singkatan"],
    ["plant", "Plant", "@plant"],
    ["parent", "Departemen induk", "@department"],
    ["status", "Status", "Aktif|Nonaktif"],
  ],
  person: [
    ["name", "Nama personel"],
    ["number", "Nomor karyawan"],
    ["department", "Departemen", "@department"],
    ["position", "Jabatan"],
    ["roles", "Kategori", "*Auditor|Auditee|PIC|Approver|Verifier"],
    ["status", "Status", "Aktif|Nonaktif"],
  ],
  standard: [
    ["name", "Nama standar"],
    ["version", "Versi"],
    ["scheme", "Skema"],
    ["clause", "Nomor klausul"],
    ["title", "Judul klausul"],
    ["effective", "Berlaku mulai", "date"],
    ["status", "Status", "Aktif|Arsip"],
  ],
  document: [
    ["name", "Judul dokumen"],
    ["number", "Nomor dokumen"],
    ["revision", "Revisi"],
    ["department", "Departemen", "@department"],
    ["category", "Kategori"],
    ["standards", "Standar terkait", "*@standard"],
    ["status", "Status", "Aktif|Obsolete"],
  ],
  program: [
    ["name", "Judul audit"],
    ["type", "Jenis audit"],
    ["plant", "Plant", "@plant"],
    ["standards", "Standar dan versi", "*@standard"],
    ["objectives", "Tujuan", "long"],
    ["scope", "Ruang lingkup", "long"],
    ["criteria", "Kriteria", "long"],
    ["start", "Awal audit", "date"],
    ["end", "Akhir audit", "date"],
    ["notice", "Tanggal pemberitahuan", "date"],
    ["place", "Tempat penerbitan"],
    ["lead", "Lead auditor", "@person"],
    ["team", "Tim audit", "*@person"],
    ["mr", "Management representative", "@person"],
    ["manager", "Plant manager", "@person"],
    ["notes", "Catatan", "long"],
    [
      "status",
      "Status program",
      "Draft|Scheduled|In Progress|Audit Completed|Follow-up|Completed|Archived",
    ],
  ],
  group: [
    ["program", "Program", "@program"],
    ["name", "Grup audit"],
    ["number", "Nomor audit"],
    ["departments", "Departemen yang diaudit", "*@department"],
    ["auditors", "Auditor", "*@person"],
    ["auditees", "Auditee", "*@person"],
    ["recipients", "Penerima pemberitahuan", "*@person"],
    ["date", "Tanggal audit", "date"],
    ["start", "Jam mulai", "time"],
    ["end", "Jam selesai", "time"],
    ["documents", "Dokumen terkait", "*@document"],
    ["status", "Pelaksanaan", "Scheduled|In Progress|Completed"],
    ["notes", "Catatan", "long"],
    ["verifier", "Verifikator grup", "@person"],
    ["verificationDate", "Tanggal verifikasi grup", "date"],
    [
      "result",
      "Hasil verifikasi grup",
      "Not Yet Verified|Effective|Not Effective|Not Applicable",
    ],
    ["verificationNotes", "Catatan verifikasi grup", "long"],
  ],
  finding: [
    ["group", "Grup audit", "@group"],
    ["department", "Departemen penanggung jawab", "@department"],
    ["seq", "Nomor urut", "number"],
    ["class", "Klasifikasi", "classes"],
    ["name", "Deskripsi temuan", "long"],
    ["objective", "Bukti objektif", "long"],
    ["standard", "Standar dan klausul", "@standard"],
    ["documents", "Dokumen terkait", "*@document"],
    ["auditor", "Auditor", "@person"],
    ["auditee", "Auditee", "@person"],
    ["location", "Lokasi / proses"],
    ["notes", "Catatan", "long"],
    ["cause", "Analisis akar penyebab", "long"],
    ["correction", "Koreksi", "long"],
    ["action", "Tindakan korektif", "long"],
    ["preventive", "Tindakan preventif", "long"],
    ["pic", "PIC", "@person"],
    ["start", "Mulai tindakan", "date"],
    ["target", "Target selesai", "date"],
    ["actual", "Realisasi tindakan", "date"],
    ["approval", "Disetujui oleh", "@person"],
    ["noPhoto", "Alasan tanpa foto", "long"],
    ["verifier", "Verifikator", "@person"],
    ["verified", "Tanggal verifikasi", "date"],
    ["method", "Metode verifikasi"],
    [
      "result",
      "Hasil verifikasi",
      "Not Yet Verified|Effective|Not Effective|Not Applicable",
    ],
    ["verificationNotes", "Catatan verifikasi", "long"],
    ["closed", "Tanggal closing", "date"],
    ["status", "Status temuan", "Open|In Progress|Waiting Verification|Closed"],
  ],
  template: [
    ["name", "Nama template"],
    ["section", "Bagian", "01|02|03|04|05|06|07|08"],
    ["code", "Kode dokumen"],
    ["revision", "Revisi"],
    ["date", "Tanggal revisi", "date"],
    ["effective", "Tanggal efektif", "date"],
    ["description", "Deskripsi"],
    ["retention", "Masa simpan dokumen"],
    ["status", "Status", "Aktif|Arsip"],
  ],
};
export const uid = () => crypto.randomUUID();
export const ids = (s = "") => s.split(",").filter(Boolean);
export const of = (s: Store, k: Kind) => s.rows.filter((r) => r.kind === k);
export const lookup = (s: Store, id: string) => s.rows.find((r) => r.id === id);
export function names(s: Store, v = "") {
  return ids(v)
    .map((id) => {
      const r = lookup(s, id);
      return r
        ? [r.v.name, r.v.version, r.v.clause, r.v.title]
            .filter(Boolean)
            .join(" ")
        : id;
    })
    .join(", ");
}
export const groups = (s: Store, p: string) =>
  of(s, "group").filter((g) => g.v.program === p);
export const findings = (s: Store, g: string) =>
  of(s, "finding")
    .filter((f) => f.v.group === g)
    .sort((a, b) => Number(a.v.seq) - Number(b.v.seq));
export const needsCapa = (s: Store, f: Row) =>
  f.v.class !== "Observation" || s.strictObservation;
export const overdue = (f: Row, today: string) =>
  !!f.v.target && f.v.target < today && f.v.status !== "Closed";
export function groupStatus(s: Store, g: Row) {
  const fs = findings(s, g.id);
  if (fs.length)
    return fs.every((f) => f.v.status === "Closed")
      ? "All Findings Closed"
      : "Open Finding";
  return g.v.status === "Completed" ? "No Finding" : "Not Audited";
}
export const sectionNames = [
  "Cover laporan audit internal",
  "Pemberitahuan audit",
  "Jadwal internal audit",
  "Rekapitulasi temuan",
  "Laporan audit internal gabungan",
  "Lampiran laporan temuan audit internal",
  "Laporan temuan audit internal",
  "Laporan bukti CAPA",
];
export function blank(): Store {
  return {
    version: 1,
    rows: sectionNames.map((name, i) => ({
      kind: "template",
      id: uid(),
      v: {
        name,
        section: String(i + 1).padStart(2, "0"),
        code: [
          "",
          "IFR-MRV-010-01",
          "IFR-MRV-011-01",
          "",
          "",
          "",
          "IFR-MRV-014-05",
          "",
        ][i],
        revision: "1",
        retention: i === 6 ? "2 tahun" : "",
        status: "Aktif",
      },
    })),
    files: [],
    archives: [],
    logs: [],
    strictObservation: false,
    classes: "NCR,Observation",
    company: "",
  };
}
export function closureIssues(s: Store, f: Row) {
  const v = f.v;
  const keys = needsCapa(s, f)
    ? [
        "cause",
        "correction",
        "action",
        "pic",
        "actual",
        "approval",
        "verifier",
        "verified",
        "method",
        "verificationNotes",
        "closed",
      ]
    : ["closed"];
  const issues = keys
    .filter((k) => !v[k])
    .map((k) => fields.finding.find((x) => x[0] === k)![1]);
  if (needsCapa(s, f) && v.result !== "Effective")
    issues.push("Verifikasi efektif");
  if (v.actual > v.verified || v.verified > v.closed)
    issues.push("Urutan realisasi, verifikasi, closing");
  return issues;
}
export function validate(s: Store, r: Row, old?: Row) {
  const v = r.v;
  for (const [k, label, type = "text"] of fields[r.kind]) {
    const value = v[k] || "";
    if (value.length > 20000) throw Error(label + ": nilai terlalu panjang.");
    if (value && type === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(value))
      throw Error(label + ": format tanggal YYYY-MM-DD.");
    if (value && type === "date") {
      const d = new Date(value + "T12:00:00Z");
      if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value)
        throw Error(label + ": tanggal tidak valid.");
    }
    if (
      value &&
      type.startsWith("*") &&
      type.includes("|") &&
      ids(value).some((x) => !type.slice(1).split("|").includes(x))
    )
      throw Error(label + ": pilihan tidak valid.");
    if (
      type.includes("|") &&
      !type.startsWith("*") &&
      !type.split("|").includes(value)
    )
      throw Error(label + ": pilih nilai yang tersedia.");
  }
  if (r.kind === "finding" && !s.classes.split(",").includes(v.class))
    throw Error("Klasifikasi tidak valid.");
  if (!v.name?.trim()) throw Error("Nama atau deskripsi wajib diisi.");
  for (const [k, title, type = ""] of fields[r.kind])
    if (type.includes("@"))
      for (const id of ids(v[k]))
        if (lookup(s, id)?.kind !== type.split("@")[1])
          throw Error("Referensi tidak valid: " + title);
  if (r.kind === "group" && (!v.program || v.end < v.start))
    throw Error("Periksa program dan rentang waktu.");
  if (r.kind === "program" && v.end < v.start)
    throw Error("Periksa periode audit.");
  if (r.kind === "finding") {
    const g = lookup(s, v.group);
    if (!g || !ids(g.v.departments).includes(v.department))
      throw Error("Pilih departemen dalam grup audit.");
    if (
      !Number.isInteger(+v.seq) ||
      +v.seq < 1 ||
      findings(s, v.group).some((f) => f.id !== r.id && +f.v.seq === +v.seq)
    )
      throw Error("Nomor urut harus positif dan unik per grup.");
    const transitions: Record<string, string[]> = {
      Open: ["In Progress"],
      "In Progress": ["Waiting Verification"],
      "Waiting Verification": ["Closed", "In Progress"],
      Closed: ["In Progress"],
    };
    if (
      (!old && v.status !== "Open") ||
      (old &&
        old.v.status !== v.status &&
        !transitions[old.v.status]?.includes(v.status))
    )
      throw Error(
        "Ikuti alur Open → In Progress → Waiting Verification → Closed. Reopen ke In Progress.",
      );
    if (v.status === "Closed") {
      const problems = closureIssues(s, r);
      if (problems.length) throw Error("Belum lengkap: " + problems.join(", "));
    }
  }
  if (
    r.kind === "group" &&
    findings(s, r.id).some((f) => !ids(v.departments).includes(f.v.department))
  )
    throw Error("Departemen masih digunakan oleh temuan.");
  if (
    r.kind === "template" &&
    v.status === "Aktif" &&
    of(s, "template").some(
      (t) =>
        t.id !== r.id && t.v.section === v.section && t.v.status === "Aktif",
    )
  )
    throw Error("Arsipkan revisi aktif terlebih dahulu.");
}
export function checks(s: Store, p: Row) {
  const gs = groups(s, p.id),
    fs = gs.flatMap((g) => findings(s, g.id)),
    files = s.files.filter((a) => a.owner === p.id);
  return [
    ...[
      "plant",
      "standards",
      "scope",
      "criteria",
      "objectives",
      "start",
      "end",
      "lead",
      "manager",
      "mr",
      "notice",
      "place",
    ]
      .filter((k) => !p.v[k])
      .map(
        (k) => "Program: " + (fields.program.find((x) => x[0] === k)?.[1] || k),
      ),
    ...(!gs.length ? ["Jadwal belum tersedia"] : []),
    ...gs.flatMap((g) => [
      ...[
        "number",
        "departments",
        "auditors",
        "auditees",
        "date",
        "start",
        "end",
      ]
        .filter((k) => !g.v[k])
        .map(
          (k) =>
            g.v.name + ": " + (fields.group.find((x) => x[0] === k)?.[1] || k),
        ),
      ...(g.v.status !== "Completed"
        ? [g.v.name + ": pelaksanaan belum selesai"]
        : []),
    ]),
    ...fs.flatMap((f) => [
      ...(f.v.status !== "Closed"
        ? [f.v.seq + ": temuan masih " + f.v.status]
        : []),
      ...(needsCapa(s, f) && !s.files.some((a) => a.owner === f.id && !a.pdfFor)
        ? [f.v.seq + ": bukti belum tersedia"]
        : []),
      ...(f.v.status === "Closed"
        ? closureIssues(s, f).map((x) => f.v.seq + ": " + x)
        : []),
    ]),
    ...["Opening", "Closing"]
      .filter((k) => !files.some((a) => a.category === k))
      .map((k) => "Daftar hadir " + k),
    ...sectionNames.flatMap((n, i) =>
      of(s, "template").some(
        (t) => +t.v.section === i + 1 && t.v.status === "Aktif",
      )
        ? []
        : ["Template aktif: " + n],
    ),
  ];
}
export function duplicate(s: Store, r: Row): Row[] {
  const copy = {
    ...r,
    id: uid(),
    v: {
      ...r.v,
      name: r.v.name + " (salinan)",
      ...(r.kind === "program" ? {outputMode:""} : {}),
      status: r.kind === "program" ? "Draft" : "Scheduled",
    },
  };
  const groupCopy = (g: Row, program: string) => ({
    ...g,
    id: uid(),
    v: {
      ...g.v,
      program,
      status: "Scheduled",
      verifier: "",
      verificationDate: "",
      result: "Not Yet Verified",
      verificationNotes: "",
    },
  });
  return r.kind === "program"
    ? [copy, ...groups(s, r.id).map((g) => groupCopy(g, copy.id))]
    : [groupCopy(copy, r.v.program)];
}
