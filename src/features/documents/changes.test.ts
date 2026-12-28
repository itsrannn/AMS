import {it,expect} from "vitest"
import {preview} from "./changes"
import type {Row} from "../internal-audit/model"
const rows:Row[]=[{id:"1",kind:"document",v:{number:"WI-01",revision:"09"}}]
const input={number:"wi-01;missing",revision:"",status:"Belum diupload",line:2,date:"31/01/2026"}
it("matches a registry key, increments only pending items and keeps the latest date",()=>{
 const r=preview(rows,[],[input,{...input,number:"WI-01",date:"2026-02-01"}])
 expect(r.issues).toHaveLength(1)
 expect(r.ready).toEqual([{id:"1",revision:"10",date:"2026-02-01",code:"WI-01",status:input.status}])
 expect(rows[0].v.revision).toBe("09")
 expect(preview(rows,r.next,[input]).ready).toHaveLength(0)
})
it("retains uploaded revision and flags ambiguous revisions",()=>{
 expect(preview(rows,[],[{...input,status:"Uploaded"}]).ready[0].revision).toBe("09")
 expect(preview(rows,[],[{...input,status:"?"}]).ready).toHaveLength(0)
})
