import {expect,it} from "vitest"
import {apply,candidates,pareto,type Finding} from "./model"
const r={id:"r",start:"1",dept:"A",area:"2"}
const b=apply({rounds:[],items:[],version:0},r)
const f:Finding={id:"f",at:"2",round:"r",dept:"A",area:"2",description:"Test",category:"5R",risk:"low",status:"open",pic:"",due:"",before:[],after:[],action:""}
it("keeps empty rounds and updates the same finding once",()=>{
 expect(apply(b,{...r,end:"2"}).items).toHaveLength(0)
 const x=apply(apply(b,r,f),r,{...f,status:"closed"})
 expect(x.rounds).toHaveLength(1)
 expect(x.items.map(i=>i.status)).toEqual(["closed"])
})
it("excludes self, drafts and other areas from recurrence suggestions",()=>{
 expect(candidates({...f,id:"new",at:"3"},[f,{...f,status:"draft"},{...f,area:"3"},{...f,at:"4"}])).toEqual([f])
})
it("calculates cumulative share and handles empty periods",()=>{
 expect(pareto(["a","b","b"]).map(x=>x.percent)).toEqual([67,100])
 expect(pareto([])).toEqual([])
})
