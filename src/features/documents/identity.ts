import type {Row} from "../internal-audit/model";

// Search may ignore separators. Identity deliberately preserves punctuation and zeros.
export const documentKey = (value = "") => value.replace(/\s+/gu, "").toUpperCase();

export function checkDocumentNumbers(before: Row[], after: Row[]) {
  const previous = new Map(before.filter(r=>r.kind==="document").map(r=>[r.id,documentKey(r.v.number)]));
  const seen = new Set<string>();
  // Keep old conflicts readable and allow gradual repairs without adding new conflicts.
  for (const r of after) {
    if (r.kind==="document" && previous.get(r.id)===documentKey(r.v.number))
      seen.add(documentKey(r.v.number));
  }
  for (const r of after) {
    if (r.kind!=="document") continue;
    const code=documentKey(r.v.number);
    if (previous.get(r.id)===code) continue;
    if (!code) throw Error("Nomor dokumen wajib diisi / Document number required");
    if (seen.has(code)) throw Error("Nomor dokumen sudah terdaftar / Duplicate document number: "+r.v.number);
    seen.add(code);
  }
}
