import type { Config } from "./model";
export type Translate = (en: string, id: string) => string;
export function methodLabel(v: Config["method"], t: Translate) {
  if (v === "certificate")
    return t("Certificate anniversary", "Anniversary sertifikat");
  if (v === "surveillance")
    return t("Surveillance anniversary", "Anniversary surveillance");
  return t("Manual official due date", "Jatuh tempo resmi manual");
}
export function statusLabel(v: Config["confirmation"], t: Translate) {
  if (v === "pending")
    return t("Pending SGS confirmation", "Menunggu konfirmasi SGS");
  if (v === "confirmed") return t("Confirmed by SGS", "Dikonfirmasi SGS");
  return t("Estimated", "Estimasi");
}
export function formula(c: Config, t: Translate) {
  if (c.method === "certificate")
    return (
      t("Certificate expiry minus", "Kedaluwarsa sertifikat dikurangi") +
      " " +
      c.offset +
      " " +
      t("months", "bulan")
    );
  if (c.method === "manual")
    return t("Entered official due date", "Tanggal jatuh tempo yang diinput");
  if (c.legacyOverride && c.official)
    return t(
      "Previous plan’s official date override",
      "Tanggal resmi tersimpan dari rencana lama",
    );
  return t(
    "Previous audit end plus 12 months",
    "Akhir audit terakhir ditambah 12 bulan",
  );
}
