export type Round={id:string,start:string,end?:string,dept:string,area:string}
export type Finding={
 id:string,round:string,at:string,dept:string,area:string,description:string,
 category:string,risk:string,pic:string,due:string,before:string[],after:string[],
 status:"draft"|"open"|"closed",action:string,closed?:string,repeat?:string,
 bones?:string[],cause?:string,why?:string[],effect?:string
}
export type Book={trash?:{round:Round,items:Finding[]}[],rounds:Round[],items:Finding[],version:number}
export function day(date=new Date()){
 return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,10)
}
export function pareto(labels:string[]){
 const counts=new Map<string,number>()
 for(const l of labels) counts.set(l,(counts.get(l)||0)+1)
 let n=0
 return Array.from(counts).sort((a,b)=>b[1]-a[1]).map(([label,count])=>({label,count,percent:Math.round((n+=count)*100/labels.length)}))
}
export function candidates(f:Finding,items:Finding[]){
 const key=(s:string)=>s.trim().toLowerCase().replace(/\s+/g," ")
 return items.filter(i=>i.id!==f.id&&i.at<f.at&&i.status!=="draft"&&i.category===f.category&&key(i.dept)===key(f.dept)&&key(i.area)===key(f.area))
}
export function apply(book:Book,r:Round,f?:Finding):Book{
 const rounds=book.rounds.some(x=>x.id===r.id)?book.rounds.map(x=>x.id===r.id?r:x):[r,...book.rounds]
 const items=!f?book.items:book.items.some(x=>x.id===f.id)?book.items.map(x=>x.id===f.id?f:x):[f,...book.items]
 return {...book,rounds,items,version:book.version+1}
}

export function removeRound(book:Book,id:string):Book{
 const round=book.rounds.find(r=>r.id===id)
 if(!round)throw Error("CONFLICT")
 const items=book.items.filter(i=>i.round===id)
 return {...book,version:book.version+1,rounds:book.rounds.filter(r=>r.id!==id),items:book.items.filter(i=>i.round!==id),trash:[{round,items},...book.trash||[]]}
}
export function restoreRound(book:Book,id:string):Book{
 const record=book.trash?.find(t=>t.round.id===id)
 if(!record||book.rounds.some(r=>r.id===id||(!record.round.end&&!r.end)))throw Error("CONFLICT")
 return {...book,version:book.version+1,rounds:[record.round,...book.rounds].sort((a,b)=>b.start.localeCompare(a.start)),items:[...record.items,...book.items],trash:book.trash?.filter(t=>t.round.id!==id)}
}
