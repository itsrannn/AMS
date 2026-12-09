import { PDFDocument } from "pdf-lib";
import { blank, uid, type Row, type Kind, type FileRec } from "./model";
import { base64 } from "./vault";
import { sections, generate, fingerprint, approvalRequired } from "./report";
export async function sample() {
  const s = blank();
  s.company = "Perusahaan Contoh";
  const add = (kind: Kind, v: Record<string, string>) => {
    const r: Row = { id: uid(), kind, v };
    s.rows.push(r);
    return r.id;
  };
  const plant = add("plant", {
      name: "Plant Demo",
      company: s.company,
      status: "Aktif",
    }),
    standard = add("standard", {
      name: "Skema contoh",
      version: "1",
      clause: "A.1",
      title: "Pencatatan",
      status: "Aktif",
    }),
    person = add("person", {
      name: "Personel Contoh",
      roles: "Auditor,PIC,Verifier,Approver",
      status: "Aktif",
    });
  const program = add("program", {
    name: "Audit internal simulasi",
    outputMode: "synthetic-demo",
    plant,
    standards: standard,
    type: "Internal",
    scope: "Produksi contoh",
    criteria: "Prosedur demonstrasi",
    objectives: "Menilai konsistensi catatan",
    start: "2026-10-12",
    end: "2026-10-14",
    notice: "2026-10-01",
    place: "Kantor contoh",
    lead: person,
    team: person,
    manager: person,
    mr: person,
    status: "Completed",
  });
  const fake = async (owner: string, category: string, text: string) => {
    const pdf = await PDFDocument.create();
    pdf.addPage().drawText("SIMULASI - " + text, { x: 25, y: 710, size: 15 });
    const file: FileRec = {
      id: uid(),
      owner,
      category,
      name: category + "-contoh.pdf",
      mime: "application/pdf",
      data: base64(await pdf.save()),
      description: text,
      at: new Date().toISOString(),
      pages: 1,
    };
    s.files.push(file);
  };
  for (const [i, n] of [3, 2, 0, 3, 3, 2, 0, 0].entries()) {
    const department = add("department", {
        name: "Departemen " + (i + 1),
        plant,
        status: "Aktif",
      }),
      group = add("group", {
        program,
        number: String(i + 1),
        name: "Grup " + (i + 1),
        departments: department,
        auditors: person,
        auditees: person,
        recipients: person,
        date: "2026-10-" + (12 + (i % 3)),
        start: "08:00",
        end: "09:00",
        status: "Completed",
        verifier: person,
        result: "Effective",
        verificationDate: "2026-10-28",
      });
    for (let j = 1; j <= n; j++) {
      const id = add("finding", {
        group,
        department,
        seq: String(j),
        class: "NCR",
        name:
          "Simulasi " +
          (i + 1) +
          "." +
          j +
          " — formulir inspeksi belum lengkap",
        objective: "Kolom hasil kosong pada rekaman contoh",
        standard,
        cause: "Form dapat disimpan tanpa hasil",
        correction: "Melengkapi hasil pemeriksaan contoh",
        action: "Validasi kolom hasil sebelum simpan",
        pic: person,
        approval: person,
        start: "2026-10-15",
        target: "2026-10-25",
        actual: "2026-10-22",
        verified: "2026-10-27",
        closed: "2026-10-28",
        result: "Effective",
        verifier: person,
        method: "Sampling catatan",
        verificationNotes: "Tiga rekaman simulasi lengkap",
        status: "Closed",
        noPhoto: "Bukti berupa catatan",
      });
      await fake(id, "Supporting", "Rekaman tindakan " + (i + 1) + "." + j);
    }
  }
  await fake(program, "Opening", "Daftar hadir opening");
  await fake(program, "Closing", "Daftar hadir closing");
  const p = s.rows.find((r) => r.id === program)!,
    hash = await fingerprint(s, p);
  for (const sec of sections(s, p).out.filter((x) => approvalRequired(x.key))) {
    const raw = await generate(s, p, [sec.key], false, true);
    const pdf = await PDFDocument.load(raw);
    pdf
      .getPages()[0]
      .drawText("PENGESAHAN SIMULASI", { x: 20, y: 30, size: 8 });
    s.files.push({
      id: uid(),
      owner: program,
      category: "signed:" + sec.key,
      name: "simulasi.pdf",
      source: hash,
      mime: "application/pdf",
      data: base64(await pdf.save()),
      description: "Pengesahan dummy untuk uji",
      at: new Date().toISOString(),
      pages: pdf.getPageCount(),
    });
  }
  return s;
}
