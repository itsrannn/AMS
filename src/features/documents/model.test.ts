import {it,expect} from "vitest";
import {trace,type Workspace} from "./model";
const w:Workspace={docs:["FR","WI","SOP","Manual","Other"].map(id=>({id,code:id,title:id})),links:[["WI","FR"],["SOP","WI"],["Manual","SOP"],["WI","Manual"],["SOP","Missing"]].map(([from,to])=>({from,to,kind:"reference",note:""})),projects:[],checked:[],assessments:[]};
it("finds reverse paths, ignores cycles and missing edges",()=>{
 const p=trace(w,"FR");
 expect(p.size).toBe(3);
 expect(p.get("SOP")).toEqual(["FR","WI","SOP"]);
 expect(p.get("Manual")).toEqual(["FR","WI","SOP","Manual"]);
 expect(trace(w,"Other").size).toBe(0);
});
