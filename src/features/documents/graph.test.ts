import {it,expect} from "vitest";
import {makeGraph,CARD_W,CARD_H} from "./graph";
import {trace,type Workspace,type Link} from "./model";
const docs=["IM-MRV-001","IPR-MRV-001","IPR-MRV-002","WI-ENG-001","FR-ENG-001","FR-ENG-002","UNRELATED"].map(code=>({id:code,code,title:code}));
const links:Link[]=[
 ["IM-MRV-001","IPR-MRV-001","Induk dari"],
 ["IPR-MRV-001","IPR-MRV-002","Proses terkait"],
 ["IPR-MRV-001","WI-ENG-001","Induk dari"],
 ["WI-ENG-001","FR-ENG-001","Menggunakan form"],
 ["WI-ENG-001","FR-ENG-002","Menggunakan form"],
 ["FR-ENG-001","MISSING","Mengacu pada"]
].map(([from,to,kind])=>({from,to,kind,note:""}));
const w:Workspace={docs,links,projects:[],checked:[],assessments:[]};
it("places recorded upstream, lateral and downstream links around a centered focus",()=>{
 const g=makeGraph(w,"IPR-MRV-001");
 const positions=new Map(g.nodes.map(n=>[n.doc.id,n]));
 expect(positions.get("IM-MRV-001")?.level).toBe(-1);
 expect(positions.get("IPR-MRV-002")?.level).toBe(0);
 expect(positions.get("WI-ENG-001")?.level).toBe(1);
 expect(positions.get("FR-ENG-001")?.level).toBe(2);
 expect(g.nodes.length).toBe(6);
 expect(g.edges).toEqual(links.slice(0,5));
 expect(positions.get("IPR-MRV-001")?.x).toBe((g.width-CARD_W)/2);
 expect(g.nodes.every(n=>n.x>=0&&n.y>=0&&n.x+CARD_W<=g.width&&n.y+CARD_H<=g.height)).toBe(true);
});
it("supports reverse focus, depth, isolated documents, and cyclic links without duplicates",()=>{
 const g=makeGraph(w,"FR-ENG-001",1);
 expect(g.nodes.map(n=>n.doc.id).sort()).toEqual(["FR-ENG-001","WI-ENG-001"]);
 expect(g.total).toBe(3);
 expect(makeGraph(w,"UNRELATED").nodes.length).toBe(1);
 expect(makeGraph(w,"invalid").nodes.length).toBe(0);
 const cyclic={...w,links:[...links,{from:"FR-ENG-001",to:"IPR-MRV-001",kind:"Proses terkait",note:""}]};
 expect(makeGraph(cyclic,"IPR-MRV-001").nodes.length).toBe(6);
});

it("never turns at a common parent, but a manual focus includes every branch",()=>{
 const root="IM-MRV-001",a="IPR-MRV-001",b="IPR-MRV-002";
 const hierarchy={...w,links:[...links.filter(l=>l.kind!=="Proses terkait"),{from:root,to:b,kind:"Induk dari",note:""}]};
 expect([...trace(hierarchy,b).keys()]).toEqual([root]);
 expect(makeGraph(hierarchy,b).total).toBe(1);
 expect(makeGraph(hierarchy,root).total).toBe(5);
 expect(trace(hierarchy,a).has(b)).toBe(false);
 expect(trace(hierarchy,"FR-ENG-001").has("FR-ENG-002")).toBe(false);
 expect(trace(hierarchy,"FR-ENG-001").get(root)).toEqual(["FR-ENG-001","WI-ENG-001",a,root]);
 const cross={...hierarchy,links:[...hierarchy.links,{from:b,to:a,kind:"Mengacu pada",note:""}]};
 expect(trace(cross,b).get(a)).toEqual([b,a]);
 expect(makeGraph(cross,b).total).toBe(2);
});
