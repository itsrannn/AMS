export type Doc={id:string,code:string,title:string,rev?:string,dept?:string,category?:string,status?:string,file?:File}
export type Project={id:string,name:string,scope:string[],done:string[]}
export type Assessment={id:string,source:string,reason:string,created:string,items:{path:string[],status:string,note:string}[]}
export type Link={from:string,to:string,kind:string,note:string}
export type Category={code:string,name:string,dept:string,group:string,active:boolean}
export type Meta={types?:Category[],history?:{at:string,label:string,count:number,skipped:number}[],projects:Project[],assessments:Assessment[],links:Link[],checked:string[],attachments:Record<string,{name:string,data:string,type:string}>}
export type Workspace={departments?:{id:string,name:string,abbr:string}[]} & Omit<Meta,'attachments'> & {docs:Doc[]}
export type Props={w:Workspace,save:(next:Workspace)=>Promise<void>,select:(id:string)=>void}

function group(code:string){return code.trim().toUpperCase().split("-")[0]}
function delta(l:Link,docs:Map<string,Doc>){
 if(l.kind==="Induk dari"||l.kind==="Menggunakan form")return 1;
 if(l.kind==="Menggunakan spesifikasi")return -1;
 if(l.kind==="Mengacu pada")return group(docs.get(l.from)?.code??"")===group(docs.get(l.to)?.code??"")?0:-1;
 if(l.kind==='reference')return -1;
 return 0;
}

type Visit={id:string,depth:number,level:number,parent?:Visit};

// Explore each direction independently. A short lateral link must not hide
// a longer valid vertical route to the same document.
export function walk(w:Workspace,root:string){
 const docs=new Map(w.docs.map(d=>[d.id,d]));
 const reached=new Map<string,Visit>();
 if(!docs.has(root))return reached;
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

 const queue:Visit[]=[{id:root,depth:0,level:0}];
 reached.set(root,queue[0]);
 const up=new Set<string>(),down=new Set<string>();
 for(const pos of queue){
  if(pos.level<0 && ["IM","IMN","MAN","MANUAL"].includes(group(docs.get(pos.id)!.code)))continue;
  for(const {id,step} of adj.get(pos.id)??[]){
   if(id===root || (pos.depth && step!==Math.sign(pos.level)))continue;
   const visit={id,depth:pos.depth+1,level:pos.level+step,parent:pos};
   if(!reached.has(id))reached.set(id,visit);
   if(!step)continue; // Only direct lateral relationships, never their branches.
   const seen=step<0?up:down;
   if(seen.has(id))continue;
   seen.add(id);
   queue.push(visit);
  }
 }
 return reached;
}

export function trace(w:Workspace,start:string){
 const paths=new Map<string,string[]>();
 for(const [id,visit] of walk(w,start)){
  if(id===start)continue;
  const path:string[]=[];
  for(let v:Visit|undefined=visit;v;v=v.parent)path.push(v.id);
  paths.set(id,path.reverse());
 }
 return paths;
}
