import {it,expect} from "vitest"
import {demoBook} from "./showcase"
import {candidates,day} from "./model"

it("keeps sample sessions, follow-ups and confirmed repeats consistent",()=>{
 const now=new Date(2027,0,1,11)
 const {rounds,items}=demoBook(now)
 expect(rounds).toHaveLength(8)
 expect(rounds.every(r=>r.end)).toBe(true)
 expect(rounds.some(r=>!items.some(i=>i.round===r.id))).toBe(true)
 expect(items.filter(i=>i.status==="closed")).toHaveLength(9)
 expect(items.filter(i=>i.due===day(now))).toHaveLength(1)
 expect(items.filter(i=>i.repeat)).toHaveLength(3)
 for(const i of items){
  expect(rounds.some(r=>r.id===i.round&&r.dept===i.dept&&r.area===i.area)).toBe(true)
  if(i.repeat)expect(candidates(i,items).some(c=>c.id===i.repeat)).toBe(true)
 }
})
