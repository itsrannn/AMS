import {
  bindings,
  activeMaster,
  demonstration,
  fillMaster,
  rendered,
  nativeFile,
} from "./native";
import separator from "./separasi.pdf?inline";
import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import { PDFDocument } from "pdf-lib";
import { zipSync } from "fflate";
import {
  of,
  lookup,
  names,
  groups,
  findings,
  groupStatus,
  needsCapa,
  sectionNames,
  checks,
  type Store,
  type Row,
  type FileRec,
} from "./model";
import { bytes, base64 } from "./vault";
export type Section = {
  key: string;
  title: string;
  code: string;
  landscape: boolean;
  headers: string[];
  rows: string[][];
  sign: string;
  file?: FileRec;
  chart?: [string, number][];
};
export function sections(s: Store, p: Row) {
  const gs = groups(s, p.id),
    v = p.v,
    plant = lookup(s, v.plant),
    company = plant?.v.company || s.company || "Perusahaan",
    scheme = names(s, v.standards),
    fs = gs.flatMap((g) => findings(s, g.id));
  const out: Section[] = [];
  function add(
    n: number,
    key: string,
    headers: string[],
    rows: string[][],
    sign = "",
    landscape = false,
  ) {
    const t = of(s, "template").find(
      (t) => +t.v.section === n && t.v.status === "Aktif",
    );
    const section: Section = {
      key,
      title:
        (t?.v.name || sectionNames[n - 1]) +
        (n === 7
          ? " · " + (rows[1]?.[1] || "")
          : n === 8
            ? " · " + headers[0]
            : ""),
      code: [t?.v.code, t?.v.revision ? "Rev. " + t.v.revision : ""]
        .filter(Boolean)
        .join(" / "),
      landscape,
      headers,
      rows,
      sign,
    };
    out.push(section);
    return section;
  }
  const attach = (a: FileRec) =>
    out.push({
      key: a.id,
      title: a.description || a.name,
      code: "",
      headers: [],
      rows: [],
      sign: "",
      landscape: false,
      file: a,
    });
  add(
    1,
    "cover",
    ["Laporan internal audit", "Keterangan"],
    [
      ["Perusahaan", company],
      ["Plant", names(s, v.plant)],
      ["Standar", scheme],
      ["Periode", v.start + " – " + v.end],
      ["Tim audit", names(s, v.team)],
      ["Lead auditor", names(s, v.lead)],
      ["Tujuan", v.objectives],
      ["Lingkup", v.scope],
      ["Kriteria", v.criteria],
    ],
    "Management representative: " +
      names(s, v.mr) +
      "     Plant manager: " +
      names(s, v.manager),
  );
  add(
    2,
    "notice",
    ["Grup audit", "Departemen", "Penerima pemberitahuan"],
    gs.map((g) => [
      g.v.name,
      names(s, g.v.departments),
      names(s, g.v.recipients),
    ]),
    [v.place, v.notice, "Management representative: " + names(s, v.mr)].join(
      "  ",
    ),
  );
  add(
    3,
    "schedule",
    ["No.", "Grup / Dept.", "Auditor", "Tanggal", "Jam", "Prosedur / dokumen"],
    gs.map((g) => [
      g.v.number,
      g.v.name + " / " + names(s, g.v.departments),
      names(s, g.v.auditors),
      g.v.date,
      g.v.start + " – " + g.v.end,
      names(s, g.v.documents),
    ]),
    "Disetujui: " + names(s, v.manager),
    true,
  );
  const tally = (f: Row[], c: string) => {
    const a = f.filter((x) => x.v.class === c),
      closed = a.filter((x) => x.v.status === "Closed").length;
    return [
      ...[a.length, closed, a.length - closed].map(String),
      !a.length ? "—" : closed === a.length ? "Closed" : "Open",
    ];
  };
  const summary = add(
    4,
    "summary",
    [
      "Grup",
      "Tanggal",
      "NCR",
      "Closed",
      "Open",
      "Status NCR",
      "Observasi",
      "Closed",
      "Open",
      "Status observasi",
      "Total",
      "Status grup",
    ],
    gs.map((g) => {
      const f = findings(s, g.id);
      return [
        g.v.name,
        g.v.date,
        ...tally(f, "NCR"),
        ...tally(f, "Observation"),
        String(f.length),
        groupStatus(s, g),
      ];
    }),
    "",
    true,
  );
  summary.chart = gs.map((g) => [g.v.name, findings(s, g.id).length]);
  add(
    5,
    "combined",
    [
      "Grup / tanggal",
      "No.",
      "Klasifikasi",
      "Temuan",
      "Analisis akar penyebab",
      "Koreksi / tindakan korektif",
      "Closing",
    ],
    gs.flatMap((g) => {
      const f = findings(s, g.id);
      return f.length
        ? f.map((x) => [
            g.v.name + " / " + g.v.date,
            x.v.seq,
            x.v.class,
            x.v.name,
            x.v.cause,
            [x.v.correction, x.v.action].filter(Boolean).join("\n"),
            x.v.closed || "—",
          ])
        : [[g.v.name, g.v.number, "—", groupStatus(s, g), "N/A", "N/A", "N/A"]];
    }),
    "",
    true,
  );
  add(6, "divider", [], []);
  for (const g of gs) {
    const f = findings(s, g.id);
    const form = [
      ["Nomor audit", g.v.number],
      ["Grup dan departemen", g.v.name + " / " + names(s, g.v.departments)],
      ["Tanggal", g.v.date],
      [
        "Auditor / Auditee",
        names(s, g.v.auditors) + " / " + names(s, g.v.auditees),
      ],
      ["Standar", scheme],
      [
        "Verifikasi grup",
        [
          names(s, g.v.verifier),
          g.v.verificationDate,
          g.v.result,
          g.v.verificationNotes,
        ]
          .filter(Boolean)
          .join(" · "),
      ],
      ["Status grup", groupStatus(s, g)],
      [
        "Closing grup",
        f.length && f.every((x) => x.v.status === "Closed")
          ? f
              .map((x) => x.v.closed)
              .sort()
              .at(-1)!
          : "N/A",
      ],
    ];
    for (const c of new Set([
      "NCR",
      "Observation",
      ...f.map((x) => x.v.class),
    ])) {
      const a = f.filter((x) => x.v.class === c);
      form.push([
        c,
        a.length
          ? a
              .map(
                (x) =>
                  x.v.seq +
                  ". " +
                  x.v.name +
                  "\n" +
                  [
                    x.v.cause,
                    x.v.correction,
                    x.v.action,
                    x.v.target,
                    x.v.result,
                    x.v.verificationNotes,
                  ]
                    .filter(Boolean)
                    .join(" · "),
              )
              .join("\n")
          : g.v.status === "Completed"
            ? "No Finding"
            : "Not Audited",
      ]);
    }
    add(
      7,
      "group-" + g.id,
      ["Laporan temuan audit internal", "Keterangan"],
      [
        ...form,
        [
          "Masa simpan dokumen",
          of(s, "template").find(
            (t) => t.v.section === "07" && t.v.status === "Aktif",
          )?.v.retention || "—",
        ],
        ["Disimpan oleh / tanggal", "_____________________"],
      ],
      "Auditor: " +
        names(s, g.v.auditors) +
        "      Auditee: " +
        names(s, g.v.auditees),
    );
    for (const x of f) {
      const a = x.v;
      if (needsCapa(s, x))
        add(
          8,
          "capa-" + x.id,
          ["CAPA " + g.v.number + " / " + a.seq, "Keterangan"],
          [
            ["Departemen", names(s, a.department)],
            ["Standar / klausul", names(s, a.standard)],
            ["Temuan", a.name],
            ["Bukti objektif", a.objective],
            ["PIC", names(s, a.pic)],
            ["Mulai / target", [a.start, a.target].join(" / ")],
            [
              "Realisasi / verifikasi / closing",
              [a.actual, a.verified, a.closed].join(" / "),
            ],
            ["Status", a.status],
            ["Akar penyebab", a.cause],
            ["Koreksi", a.correction],
            ["Tindakan korektif", a.action],
            ["Tindakan preventif", a.preventive],
            [
              "Verifikasi",
              [names(s, a.verifier), a.method, a.result, a.verificationNotes]
                .filter(Boolean)
                .join(" · "),
            ],
            ["Keterangan foto", a.noPhoto],
          ],
          "Disetujui: " + names(s, a.approval),
          true,
        );
      for (const category of [
        "Before",
        "After",
        "Supporting",
        "Approval",
        "Verification",
      ])
        for (const file of s.files.filter(
          (a) => a.owner === x.id && !a.pdfFor && a.category === category,
        ))
          attach(file);
    }
  }
  for (const k of ["Opening", "Closing"]) {
    const a = s.files.find((a) => a.owner === p.id && a.category === k);
    if (a) attach(a);
  }
  return {
    out,
    company,
    scheme,
    lead: names(s, v.lead),
    plant: names(s, v.plant),
    count: fs.length,
  };
}
export async function fingerprint(s: Store, p: Row) {
  const all = sections(s, p),
    content = JSON.stringify([
      p,
      bindings(s, p, "cover"),
      [
        "cover",
        "notice",
        "schedule",
        "summary",
        "combined",
        "divider",
        "group",
        "capa",
      ].map((k) => activeMaster(s, k)?.id || ""),
      all,
      groups(s, p.id).flatMap((g) => [g, ...findings(s, g.id)]),
      s.files.filter(
        (a) => !!a.pdfFor && all.out.some((v) => v.file?.id === a.pdfFor),
      ),
      of(s, "template").filter((t) => t.v.status === "Aktif"),
    ]);
  return base64(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(content)),
    ),
  );
}
export function approvalSource(s: Store, p: Row, key: string, hash: string) {
  const proof = rendered(s, p, key, hash);
  return proof ? hash + "." + proof.id : hash;
}
export const approvalRequired = (key: string) =>
  ["cover", "schedule"].includes(key) ||
  key.startsWith("group-") ||
  key.startsWith("capa-");
export async function readiness(s: Store, p: Row) {
  const issues = checks(s, p),
    hash = await fingerprint(s, p);
  for (const sec of sections(s, p).out) {
    if (
      approvalRequired(sec.key) &&
      !s.files.some(
        (a) =>
          a.owner === p.id &&
          a.category === "signed:" + sec.key &&
          a.source === approvalSource(s, p, sec.key, hash),
      )
    )
      issues.push(
        "PDF pengesahan diperlukan: " +
          sec.title +
          " · " +
          (sec.rows[0]?.[1] || sec.key),
      );
    if (
      sec.file?.mime.includes("officedocument") &&
      !s.files.some((a) => a.pdfFor === sec.file!.id)
    )
      issues.push("Versi PDF diperlukan: " + sec.file.name);
  }
  for (const sec of sections(s, p).out) {
    if (sec.file || sec.key === "divider") continue;
    const master = activeMaster(s, sec.key);
    if (!master && !demonstration(p)) issues.push("Master: " + sec.title);
    if (master && !rendered(s, p, sec.key, hash))
      issues.push("Office PDF: " + sec.title);
  }
  return issues;
}
function render(
  sec: Section,
  p: Row,
  meta: ReturnType<typeof sections>,
  draft: boolean,
) {
  const doc = new jsPDF({
      orientation: sec.landscape ? "landscape" : "portrait",
    }),
    width = doc.internal.pageSize.getWidth();
  doc.setFontSize(10);
  doc.text(
    doc.splitTextToSize(meta.company + " · " + meta.plant, width - 32),
    16,
    16,
  );
  const heading = doc.splitTextToSize(sec.title, width - 32);
  doc.setFontSize(16);
  const head = doc.splitTextToSize(sec.title, width - 32);
  doc.text(head, 16, 30);
  const y = 34 + head.length * 6;
  doc.setFontSize(10);
  const info = doc.splitTextToSize(
    [p.v.name, meta.scheme, sec.code].filter(Boolean).join(" · "),
    width - 32,
  );
  doc.text(info, 16, y);
  if (sec.key === "notice") {
    const narrative =
      "Dengan ini disampaikan rencana " +
      p.v.name +
      " pada " +
      p.v.start +
      " sampai " +
      p.v.end +
      ". Lead auditor: " +
      meta.lead +
      " .";
    doc.text(
      doc.splitTextToSize(narrative, width - 32),
      16,
      y + info.length * 4 + 5,
    );
  }
  if (sec.headers.length)
    autoTable(doc, {
      startY:
        y +
        info.length * 4 +
        (sec.key === "notice"
          ? 15 +
            doc.splitTextToSize(
              "Dengan ini disampaikan rencana " +
                p.v.name +
                " pada " +
                p.v.start +
                " sampai " +
                p.v.end +
                ". Lead auditor: " +
                meta.lead +
                " .",
              width - 32,
            ).length *
              4
          : 4),
      head: [sec.headers],
      body: sec.rows.map((r) => r.map((v) => v || "—")),
      styles: { fontSize: 9, overflow: "linebreak" },
      margin: { top: 14, bottom: 18 },
      headStyles: { fillColor: [28, 53, 72] },
      showHead: "everyPage",
    });
  if (sec.chart?.length) {
    doc.addPage();
    doc.text("Jumlah temuan per grup", 16, 18);
    let pos = 29;
    const max = Math.max(1, ...sec.chart.map((x) => x[1]));
    for (const [name, n] of sec.chart) {
      for (const line of doc.splitTextToSize(name, width - 90)) {
        if (pos > doc.internal.pageSize.getHeight() - 25) {
          doc.addPage();
          pos = 20;
        }
        doc.text(line, 16, pos);
        pos += 5;
      }
      doc.setFillColor(209, 102, 45);
      doc.rect(16, pos, (width * 0.55 * n) / max, 3, "F");
      doc.text(String(n), 20 + (width * 0.55 * n) / max, pos + 3);
      pos += 12;
    }
  }
  if (sec.sign) {
    autoTable(doc, {
      body: [[sec.sign + "\n\n\nTanda tangan / tanggal: __________________"]],
      theme: "plain",
      styles: { fontSize: 10 },
      margin: { bottom: 18 },
    });
  }
  for (let i = 1; i <= doc.getNumberOfPages(); i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.text(
      (draft ? "DRAF · " : "") +
        (sec.code || heading[0]) +
        "  |  " +
        i +
        "/" +
        doc.getNumberOfPages(),
      15,
      doc.internal.pageSize.getHeight() - 8,
    );
  }
  return new Uint8Array(doc.output("arraybuffer"));
}
export async function generate(
  s: Store,
  p: Row,
  selected: string[],
  final = false,
  signatureCopy = false,
) {
  if (final) {
    const issues = await readiness(s, p);
    if (issues.length) throw Error(issues[0]);
  }
  const meta = sections(s, p),
    hash = await fingerprint(s, p),
    out = await PDFDocument.create();
  for (const sec of meta.out.filter(
    (x) =>
      final ||
      selected.includes(x.key) ||
      (!signatureCopy &&
        x.file &&
        ["Before", "After"].includes(x.file.category) &&
        selected.includes("capa-" + x.file.owner)),
  )) {
    const signed =
      !signatureCopy &&
      s.files
        .slice()
        .reverse()
        .find(
          (a) =>
            a.owner === p.id &&
            a.category === "signed:" + sec.key &&
            a.source === approvalSource(s, p, sec.key, hash),
        );
    const master = activeMaster(s, sec.key);
    const proof = rendered(s, p, sec.key, hash);
    if (!sec.file && sec.key !== "divider" && !master && !demonstration(p))
      throw Error("Import and activate master: " + sec.title);
    if (master && !sec.file && sec.key !== "divider" && !proof)
      throw Error("Office PDF: " + sec.title);
    let file =
      signed ||
      sec.file ||
      proof ||
      (sec.key === "divider" ? nativeFile(s, master) : undefined);
    if (file?.mime.includes("officedocument")) {
      const converted = s.files.find((a) => a.pdfFor === file!.id);
      if (!converted) {
        if (final || !demonstration(p))
          throw Error("PDF belum tersedia: " + file.name);
        const note = out.addPage();
        note.drawText(
          "Lampiran menunggu versi PDF: " +
            file.name.replace(/[^ -~]/g, "?").slice(0, 75),
          { x: 25, y: 700, size: 10 },
        );
        continue;
      }
      file = converted;
    }
    if (file?.mime.startsWith("image/")) {
      const image =
        file.mime === "image/png"
          ? await out.embedPng(bytes(file.data))
          : await out.embedJpg(bytes(file.data));
      const page = out.addPage(),
        fit = image.scaleToFit(page.getWidth() - 48, page.getHeight() - 100);
      page.drawImage(image, {
        x: 24,
        y: 48,
        width: fit.width,
        height: fit.height,
      });
      page.drawText(
        (file.category + " - " + file.name)
          .replace(/[^ -~]/g, "?")
          .slice(0, 75),
        { x: 24, y: page.getHeight() - 32, size: 11 },
      );
      continue;
    }
    const pdf = await PDFDocument.load(
      file
        ? bytes(file.data)
        : sec.key === "divider"
          ? bytes(separator.split(",")[1])
          : render(sec, p, meta, !final && !signatureCopy),
    );
    for (const page of await out.copyPages(pdf, pdf.getPageIndices()))
      out.addPage(page);
  }
  if (!out.getPageCount()) throw Error("Pilih minimal satu bagian.");
  return new Uint8Array(await out.save());
}
export async function editable(s: Store, p: Row, sec: Section) {
  if (activeMaster(s, sec.key) || !demonstration(p))
    return fillMaster(s, p, sec.key);
  const excel =
    ["schedule", "summary"].includes(sec.key) || sec.key.startsWith("capa-");
  const meta = sections(s, p);
  if (excel) {
    const { Workbook } = await import("exceljs");
    const w = new Workbook(),
      sh = w.addWorksheet("Laporan");
    sh.addRows([
      [meta.company, p.v.name],
      [meta.plant, meta.scheme],
      [sec.title, sec.code],
      sec.headers,
      ...sec.rows,
      [sec.sign],
    ]);
    sh.columns.forEach((c) => (c.width = 30));
    sh.eachRow((r) => {
      r.alignment = { vertical: "top", wrapText: true };
    });
    sh.pageSetup = {
      orientation: sec.landscape ? "landscape" : "portrait",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    };
    sh.pageSetup.printTitlesRow = "4:4";
    if (sec.key.startsWith("capa-")) {
      const files = s.files.filter(
        (a) =>
          a.owner === sec.key.slice(5) &&
          ["Before", "After"].includes(a.category) &&
          !a.pdfFor,
      );
      for (const [i, a] of files.entries()) {
        const sheet = w.addWorksheet(a.category + " " + (i + 1));
        sheet.addRows([[a.category, a.name], [a.description]]);
        if (a.mime.startsWith("image/")) {
          const img = w.addImage({
            base64: a.data,
            extension: a.mime === "image/png" ? "png" : "jpeg",
          });
          const pdf = await PDFDocument.create();
          const embedded =
            a.mime === "image/png"
              ? await pdf.embedPng(bytes(a.data))
              : await pdf.embedJpg(bytes(a.data));
          sheet.addImage(img, {
            tl: { col: 0, row: 3 },
            ext: embedded.scaleToFit(600, 400),
          });
        }
      }
    }
    return { ext: "xlsx", data: new Uint8Array(await w.xlsx.writeBuffer()) };
  }
  const { Document, Paragraph, Table, TableRow, TableCell, Packer } =
    await import("docx");
  const body = [
    ...[
      meta.company,
      p.v.name,
      meta.plant,
      meta.scheme,
      sec.title,
      sec.code,
    ].map((v) => new Paragraph(v)),
    new Table({
      rows: [sec.headers, ...sec.rows].map(
        (row, index) =>
          new TableRow({
            tableHeader: index === 0,
            children: row.map(
              (v) => new TableCell({ children: [new Paragraph(v || "—")] }),
            ),
          }),
      ),
    }),
    new Paragraph(sec.sign),
  ];
  return {
    ext: "docx",
    data: new Uint8Array(
      await (
        await Packer.toBlob(
          new Document({
            sections: [
              {
                properties: {
                  page: {
                    size: {
                      orientation: sec.landscape ? "landscape" : "portrait",
                    },
                  },
                },
                children: body,
              },
            ],
          }),
        )
      ).arrayBuffer(),
    ),
  };
}
export async function bundle(s: Store, p: Row) {
  const map: Record<string, Uint8Array> = {};
  let n = 0;
  for (const sec of sections(s, p).out) {
    const key = String(++n).padStart(3, "0") + "-" + sec.key;
    map[key + ".pdf"] = await generate(s, p, [sec.key]);
    if (sec.file) {
      map[key + "-" + sec.file.name.replace(/[^\w.-]/g, "_")] = bytes(
        sec.file.data,
      );
    } else if (sec.headers.length) {
      const x = await editable(s, p, sec);
      map[key + "." + x.ext] = x.data;
    }
  }
  return zipSync(map);
}
