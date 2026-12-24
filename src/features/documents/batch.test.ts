import { Workbook } from "exceljs";
import { it, expect } from "vitest";
import { defaults, parse, preview } from "./batch";
import type { Workspace } from "./model";
it("imports selected worksheets, keeps zeros and checks codes across files and previous batches", async () => {
  const b = new Workbook();
  const wi = b.addWorksheet("WI");
  wi.addRow(["Title page"]);
  wi.addRow(["number", "name", "revision"]);
  wi.addRow(["WI-ENG-001", "Demo", 6]).getCell(3).numFmt = "00";
  wi.addRow(["WI-ENG-002", "", 7]);
  const form = b.addWorksheet("FR");
  form.addRow(["Nomor Dokumen", "Nama Dokumen", "Revisi", "Departemen"]);
  form.addRow(["FR-ENG-001", "Record", "00", " eng "]);
  form.addRow(["fr-eng- 001", "Again", "00", "ENG"]);
  form.addRow(["FR-QAS-006", "Old", "00", "QAS"]);
  const pm = b.addWorksheet("PM");
  pm.addRow(["number", "name"]);
  pm.addRow(["PM-QAS-002", "Conflict"]);
  const reload = new Workbook();
  await reload.xlsx.load(await b.xlsx.writeBuffer());
  const sheets = parse(reload, "07 - ENG.xlsx", defaults);
  const w: Workspace = {
    docs: [{ id: "old", code: "FR-QAS-006", title: "Old" }],
    departments: [{ name: "Engineering", abbr: "ENG", id: "1" }],
    projects: [],
    assessments: [],
    links: [],
    checked: [],
  };
  const result = preview(w, [...sheets, ...sheets], defaults, (x) => x);
  expect(result.docs.map((x) => [x.code, x.rev, x.dept, x.category])).toEqual([
    ["WI-ENG-001", "06", "ENG", "WI"],
    ["FR-ENG-001", "00", "ENG", "FR"],
  ]);
  expect(result.skipped).toBe(10);
  sheets[0].enabled = false;
  expect(preview(w, sheets, defaults, (x) => x).docs.length).toBe(1);
  sheets[1].rows[0].doc.dept="Engineering";
  expect(preview(w,sheets,defaults,x=>x).issues.join(" ")).toContain("ABBR");
  expect(defaults.length).toBe(25);
});

it("infers alphanumeric department and type without a file hint",()=>{
 const book=new Workbook();
 const sheet=book.addWorksheet("Records");
 sheet.addRow(["number","name"]);
 sheet.addRow(["fr-wh1-001","Warehouse"]);
 sheet.addRow(["WI-XYZ-002","Unknown"]);
 const w:Workspace={docs:[],departments:[{abbr:"WH1",name:"Warehouse",id:"1"}],links:[],checked:[],assessments:[],projects:[]};
 const result=preview(w,parse(book,"Records.xlsx",defaults),defaults,x=>x);
 expect(result.docs.map(d=>[d.dept,d.category])).toEqual([["WH1","FR"]]);
 expect(result.issues).toHaveLength(1);
 expect(result.issues[0]).toContain("XYZ");
});

it("allows PP, SP and other types across departments while checking ABBRs and duplicates",()=>{
 const book=new Workbook();
 const sheet=book.addWorksheet("Master dokumen");
 sheet.addRow(["number","name","department"]);
 const codes=["PP-GLN-100","PP-OTB-100","PP-OTP-100","SP-GLN-100","SP-OTP-101","PM-OTB-002"];
 codes.forEach((code,i)=>sheet.addRow([code,"Sample",i%2?code.split("-")[1]:""]));
 sheet.addRow(["pp-gln- 100","Duplicate"]);
 sheet.addRow(["PP-OTB-102","Mismatch","GLN"]);
 sheet.addRow(["XYZ-OTB-103","Unknown type"]);
 const w:Workspace={docs:[],departments:["GLN","OTB","OTP"].map(abbr=>({id:abbr,name:abbr,abbr})),links:[],checked:[],assessments:[],projects:[]};
 const result=preview(w,parse(book,"09. pp sp bgr.xlsx",defaults),defaults,x=>x);
 expect(result.docs.map(d=>d.code)).toEqual(codes);
 expect(result.docs.map(d=>d.dept)).toEqual(codes.map(c=>c.split("-")[1]));
 expect(result.skipped).toBe(3);
});
