import { PDFDocument, PDFName, PDFDict } from "pdf-lib";
import { unzipSync, strFromU8 } from "fflate";
import { z } from "zod";
import { ingest } from "./files";
import { uid, sectionNames, type Store, type FileRec } from "./model";
import { bytes } from "./vault";
import { inspectMaster } from "./native";

export async function pdfFonts(file: FileRec) {
  const doc = await PDFDocument.load(bytes(file.data)),
    names = new Set<string>();
  for (const [, obj] of doc.context.enumerateIndirectObjects())
    if (obj instanceof PDFDict) {
      const name = obj.get(PDFName.of("BaseFont"));
      if (name instanceof PDFName)
        names.add(name.decodeText().replace(/^[A-Z]{6}\+/, ""));
    }
  return [...names].sort();
}
const record = z.object({
  section: z.string().regex(/^0[1-8]$/),
  source: z.string(),
  proof: z.string(),
  original: z.string(),
  code: z.string(),
  revision: z.string().min(1),
  fonts: z.array(z.string()),
  notes: z.string().default(""),
});
export async function importMasterPack(s: Store, f: File) {
  if (f.size > 24 * 1024 * 1024) throw Error("Template package exceeds 24 MB");
  let size = 0;
  const zip = unzipSync(new Uint8Array(await f.arrayBuffer()), {
    filter: (e) => {
      size += e.originalSize;
      if (size > 64 * 1024 * 1024)
        throw Error("Template package exceeds 64 MB");
      return true;
    },
  });
  if (!zip["manifest.json"]) throw Error("Missing template manifest");
  const manifest = z
    .object({ version: z.literal(1), templates: z.array(record).min(1).max(8) })
    .parse(JSON.parse(strFromU8(zip["manifest.json"])));
  const next = { ...s, rows: [...s.rows], files: [...s.files] };
  let n = 0;
  for (const m of manifest.templates) {
    if (
      next.rows.some(
        (r) =>
          r.kind === "template" &&
          r.v.section === m.section &&
          r.v.revision === m.revision &&
          r.v.nativeFile,
      )
    )
      continue;
    const id = uid(),
      ext =
        m.section === "06"
          ? "pdf"
          : ["03", "04", "08"].includes(m.section)
            ? "xlsx"
            : "docx";
    if (!m.source.endsWith("." + ext) || !zip[m.source] || !zip[m.proof])
      throw Error("Missing master or PDF proof");
    const source = await ingest(
      new File([new Uint8Array(zip[m.source])], m.source.split("/").pop()!),
      id,
      "master",
    );
    const proof =
      ext === "pdf"
        ? source
        : await ingest(
            new File([new Uint8Array(zip[m.proof])], "proof.pdf"),
            id,
            "master-preview",
            true,
          );
    const mapping = ext === "pdf" ? [] : inspectMaster(bytes(source.data));
    const fonts = await pdfFonts(proof);
    next.rows.push({
      id,
      kind: "template",
      v: {
        section: m.section,
        name: sectionNames[+m.section - 1],
        code: m.code,
        revision: m.revision,
        effective: "",
        status: "Arsip",
        validation: "pending",
        nativeFile: source.id,
        preview: proof.id,
        original: m.original,
        mapping: mapping.join(", "),
        fonts: fonts.join(", "),
        requiredFonts: m.fonts.join(", "),
        notes: m.notes,
      },
    });
    next.files.push(source);
    if (proof !== source) next.files.push(proof);
    n++;
  }
  return { next, n };
}
export function missingFonts(required: string, found: string) {
  const canonical = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .replace(/(bolditalic|bold|italic|regular|psmt|mt)$/g, "");
  const present = found.split(", ").map(canonical);
  return required
    .split(", ")
    .filter(Boolean)
    .filter(
      (f) =>
        !present.some(
          (name) => name === canonical(f) || name === canonical(f) + "ps",
        ),
    );
}
