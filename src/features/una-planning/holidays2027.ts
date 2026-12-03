const dates = [
  ["2027-01-01", "Tahun Baru 2027 Masehi"],
  ["2027-01-05", "Isra Mi'raj Nabi Muhammad SAW (1448 H)"],
  ["2027-02-06", "Tahun Baru Imlek 2578 Kongzili"],
  ["2027-03-08", "Hari Suci Nyepi Tahun Baru Saka 1949"],
  ["2027-03-10", "Hari Raya Idul Fitri 1448 H"],
  ["2027-03-11", "Hari Raya Idul Fitri 1448 H"],
  ["2027-03-26", "Wafat Yesus Kristus (Jumat Agung)"],
  ["2027-03-28", "Kebangkitan Yesus Kristus (Paskah)"],
  ["2027-05-01", "Hari Buruh Internasional"],
  ["2027-05-06", "Kenaikan Yesus Kristus"],
  ["2027-05-17", "Hari Raya Idul Adha 1448 H"],
  ["2027-05-20", "Hari Raya Waisak 2571 BE"],
  ["2027-06-01", "Hari Lahir Pancasila"],
  ["2027-06-06", "Tahun Baru Islam 1449 H"],
  ["2027-08-15", "Maulid Nabi Muhammad SAW"],
  ["2027-08-17", "Hari Kemerdekaan Republik Indonesia"],
  ["2027-12-25", "Hari Raya Natal"],
  ["2027-12-26", "Isra Mi'raj Nabi Muhammad SAW (1449 H)"],
  ["2027-02-05", "Cuti bersama Tahun Baru Imlek"],
  ["2027-03-09", "Cuti bersama Idul Fitri"],
  ["2027-03-12", "Cuti bersama Idul Fitri"],
  ["2027-03-15", "Cuti bersama Idul Fitri"],
  ["2027-03-25", "Cuti bersama Wafat Yesus Kristus"],
  ["2027-05-18", "Cuti bersama Idul Adha"],
  ["2027-05-19", "Cuti bersama Waisak"],
  ["2027-12-24", "Cuti bersama Natal"],
] as const;

export function holidays2027() {
  return dates.map(([date, name]) => ({
    date,
    name,
    reason: (name.startsWith("Cuti bersama") ? "Cuti bersama" : "Libur nasional") + " · Tanggalans.id 2027",
    operating: false,
  }));
}
