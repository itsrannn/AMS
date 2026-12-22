import type {Doc,Link,Workspace} from "./model";
export const CARD_W=228,CARD_H=84,COL_GAP=100,ROW_GAP=100;
export type Point={x:number,y:number};
export type GraphNode=Point & {doc:Doc,depth:number,level:number};
export type Graph={nodes:GraphNode[],edges:Link[],width:number,height:number,total:number};

function group(code:string){return code.trim().toUpperCase().split("-")[0]}
function delta(l:Link,docs:Map<string,Doc>){
 if(l.kind==="Induk dari"||l.kind==="Menggunakan form")return 1;
 if(l.kind==="Menggunakan spesifikasi")return -1;
 if(l.kind==="Mengacu pada")return group(docs.get(l.from)?.code??"")===group(docs.get(l.to)?.code??"")?0:-1;
 return 0;
}
export function makeGraph(w:Workspace,root:string,maxDepth=Infinity):Graph{
 const docs=new Map(w.docs.map(d=>[d.id,d]));
 const empty={nodes:[],edges:[],width:0,height:0,total:0};
 if(!docs.has(root))return empty;
 const edges=w.links.filter(l=>docs.has(l.from)&&docs.has(l.to)&&l.from!==l.to);
 const order=(a:string,b:string)=>(docs.get(a)?.code??"").localeCompare(docs.get(b)?.code??"")||a.localeCompare(b);
 const adj=new Map<string,{id:string,step:number}[]>();
 for(const l of edges){
  const d=delta(l,docs);
  for(const [source,target,step] of [[l.from,l.to,d],[l.to,l.from,-d]] as const){
   const list=adj.get(source)??[];list.push({id:target,step});adj.set(source,list);
  }
 }
 for(const list of adj.values())list.sort((a,b)=>Number(b.step!==0)-Number(a.step!==0)||order(a.id,b.id)||a.step-b.step);
 // First shortest path determines position; every recorded edge retains its original direction.
 const reached=new Map<string,{depth:number,level:number}>([[root,{depth:0,level:0}]]);
 for(const [id,pos] of reached)for(const edge of adj.get(id)??[]){
  if(!reached.has(edge.id))reached.set(edge.id,{depth:pos.depth+1,level:pos.level+edge.step});
 }
 const rows=new Map<number,string[]>();
 for(const [id,pos] of reached){if(pos.depth>maxDepth)continue;const row=rows.get(pos.level)??[];row.push(id);rows.set(pos.level,row)}
 const levels=[...rows.keys()].sort((a,b)=>a-b);
 const widest=Math.max(1,...[...rows.values()].map(row=>row.includes(root)?2*Math.ceil((row.length-1)/2)+1:row.length));
 const pitch=CARD_W+COL_GAP,width=Math.max(620,widest*pitch-COL_GAP+96),height=levels.length*(CARD_H+ROW_GAP)-ROW_GAP+96;
 const nodes:GraphNode[]=[];
 for(const [r,level] of levels.entries()){
   let ids=(rows.get(level)??[]).sort(order);
   const center=(width-CARD_W)/2;
   if(level===0){
    ids=ids.filter(id=>id!==root);
    nodes.push({...reached.get(root)!,doc:docs.get(root)!,x:center,y:48+r*(CARD_H+ROW_GAP)});
    ids.forEach((id,i)=>nodes.push({...reached.get(id)!,doc:docs.get(id)!,x:center+(i%2===0?-1:1)*(Math.floor(i/2)+1)*pitch,y:48+r*(CARD_H+ROW_GAP)}));
   }else ids.forEach((id,i)=>nodes.push({...reached.get(id)!,doc:docs.get(id)!,x:center+(i-(ids.length-1)/2)*pitch,y:48+r*(CARD_H+ROW_GAP)}));
 }
 const seen=new Set(nodes.map(n=>n.doc.id));
 return {nodes,edges:edges.filter(l=>seen.has(l.from)&&seen.has(l.to)),width,height,total:reached.size-1};
}
