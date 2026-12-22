import {it,expect} from "vitest";
import {checkDocumentNumbers as check} from "./identity";
const doc=(id:string,number:string)=>({kind:"document" as const,id,v:{number,status:"Obsolete"}});
const a=doc("1","FR-TEST-001"), b=doc("2"," fr-TEST- 001 ");
it("blocks duplicates across insert, edit and batch including obsolete records",()=>{
 expect(()=>check([a],[b,a])).toThrow(/Duplicate/);
 expect(()=>check([a,doc("2","B")],[a,b])).toThrow(/Duplicate/);
 expect(()=>check([], [a,b])).toThrow(/Duplicate/);
 expect(()=>check([], [doc("3"," ")])).toThrow(/required/);
});
it("retains IDs, independent workspaces and legacy conflicts during repair",()=>{
 check([a],[doc("1",b.v.number)]);
 check([], [b]);
 check([a,b],[a,b]);
 check([a,b],[a,doc("2","FR-TEST-01")]);
 expect(()=>check([a,b],[a,b,doc("3",a.v.number)])).toThrow(/Duplicate/);
});