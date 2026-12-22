export type Doc={id:string,code:string,title:string,rev?:string,dept?:string,file?:File}
export type Project={id:string,name:string,scope:string[],done:string[]}
export type Assessment={id:string,source:string,reason:string,created:string,items:{path:string[],status:string,note:string}[]}
export type Link={from:string,to:string,kind:string,note:string}
export type Meta={projects:Project[],assessments:Assessment[],links:Link[],checked:string[],attachments:Record<string,{name:string,data:string,type:string}>}
export type Workspace=Omit<Meta,'attachments'> & {docs:Doc[]}
export type Props={w:Workspace,save:(next:Workspace)=>Promise<void>,select:(id:string)=>void}

export function trace(w:Workspace,start:string){
 const adj=new Map(w.docs.map(d=>[d.id,new Set<string>()] as const))
 for(const {from,to} of w.links){
  if(adj.has(from)&&adj.has(to)){
   adj.get(from)?.add(to)
   adj.get(to)?.add(from)
  }
 }
 const paths=new Map<string,string[]>()
 if(!adj.has(start)) return paths
 paths.set(start,[start])
 for(const [id,path] of paths){
  for(const next of adj.get(id)??[]) if(!paths.has(next)) paths.set(next,[...path,next])
 }
 paths.delete(start)
 return paths
}
