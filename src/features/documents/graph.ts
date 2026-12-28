import {walk} from "./model";
import type {Doc,Link,Workspace} from "./model";
export const CARD_W=228,CARD_H=84,COL_GAP=100,ROW_GAP=100;
export type Point={x:number,y:number};
export type GraphNode=Point & {doc:Doc,depth:number,level:number};
export type Graph={nodes:GraphNode[],edges:Link[],width:number,height:number,total:number};

export function makeGraph(w:Workspace,root:string,maxDepth=Infinity):Graph{
 const docs=new Map(w.docs.map(d=>[d.id,d]));
 const empty={nodes:[],edges:[],width:0,height:0,total:0};
 if(!docs.has(root))return empty;
 const edges=w.links.filter(l=>docs.has(l.from)&&docs.has(l.to)&&l.from!==l.to);
 const order=(a:string,b:string)=>(docs.get(a)?.code??"").localeCompare(docs.get(b)?.code??"")||a.localeCompare(b);
 const reached=walk(w,root);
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
    nodes.push({level:0,depth:0,doc:docs.get(root)!,x:center,y:48+r*(CARD_H+ROW_GAP)});
    ids.forEach((id,i)=>nodes.push({level,depth:reached.get(id)!.depth,doc:docs.get(id)!,x:center+(i%2===0?-1:1)*(Math.floor(i/2)+1)*pitch,y:48+r*(CARD_H+ROW_GAP)}));
   }else ids.forEach((id,i)=>nodes.push({level,depth:reached.get(id)!.depth,doc:docs.get(id)!,x:center+(i-(ids.length-1)/2)*pitch,y:48+r*(CARD_H+ROW_GAP)}));
 }
 const seen=new Set(nodes.map(n=>n.doc.id));
 return {nodes,edges:edges.filter(l=>seen.has(l.from)&&seen.has(l.to)),width,height,total:reached.size-1};
}
