import { PDFDocument } from "pdf-lib";
import { unzipSync } from "fflate";
import { base64, bytes } from "./vault";
import { uid, type FileRec } from "./model";
export async function ingest(
  file: File,
  owner: string,
  category: string,
  pdfOnly = false,
): Promise<FileRec> {
  if (!file.size || file.size > 15 * 1024 * 1024)
    throw Error("Ukuran file harus 1 byte hingga 15 MB.");
  const data = new Uint8Array(await file.arrayBuffer()),
    ext = file.name.split(".").pop()?.toLowerCase();
  let mime = "",
    pages = 0;
  if (ext === "pdf") {
    mime = "application/pdf";
    pages = (await PDFDocument.load(data)).getPageCount();
    if (!pages) throw Error("PDF kosong.");
  } else if (!pdfOnly && (ext === "png" || ext === "jpg" || ext === "jpeg")) {
    mime = ext === "png" ? "image/png" : "image/jpeg";
    const doc = await PDFDocument.create();
    if (ext === "png") await doc.embedPng(data);
    else await doc.embedJpg(data);
  } else if (!pdfOnly && (ext === "docx" || ext === "xlsx")) {
    const path = ext === "docx" ? "word/document.xml" : "xl/workbook.xml";
    let found = false;
    unzipSync(data, {
      filter: (e) => {
        if (e.name === path) found = true;
        return false;
      },
    });
    if (!found) throw Error("Dokumen Office tidak valid.");
    mime =
      "application/vnd.openxmlformats-officedocument." +
      (ext === "docx" ? "wordprocessingml.document" : "spreadsheetml.sheet");
  } else throw Error("Format file tidak didukung.");
  if (
    file.type &&
    file.type !== mime &&
    file.type !== "application/octet-stream"
  )
    throw Error("Tipe file berbeda dari format dokumen.");
  return {
    id: uid(),
    owner,
    category,
    name: file.name,
    mime,
    data: base64(data),
    pages,
    at: new Date().toISOString(),
    description: "",
  };
}
export function blobOf(a: FileRec) {
  return new Blob([bytes(a.data)], { type: a.mime });
}
export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
