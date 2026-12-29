import {demoBook,demoScope,rackImage} from "./showcase"
import {openDB} from "idb"
import type {team} from "../internal-audit/CloudPanel"
import type {Book} from "./model"
type Remote=Awaited<ReturnType<NonNullable<typeof team>["patrolAccess"]>>
type Local={book:Book,base:number,token:string,uploaded:string[]}
const db=openDB(import.meta.env.MODE==="staging"?"ams-staging-patrol-v1":"ams-production-patrol-v1",1,{upgrade(d){d.createObjectStore("entries")}})
const key=(n:number)=>"book-"+String(n).padStart(12,"0")
export async function repository(scope:string,remote?:Remote){
 const d=await db
 const demo=!remote&&scope===demoScope
 if(demo){
  const tx=d.transaction("entries","readwrite")
  const marker=scope+":sample-v1"
  if(!await tx.store.get(marker)){
   const existing:Local|undefined=await tx.store.get(scope)
   const sample=demoBook()
   const book=existing?.book??{items:[],rounds:[],version:0}
   const next:Local={
    base:0,uploaded:[],token:crypto.randomUUID(),
    book:{version:book.version+1,items:[...book.items,...sample.items],rounds:[...book.rounds,...sample.rounds]}
   }
   await tx.store.put(next,scope)
   await tx.store.put(true,marker)
  }
  await tx.done
 }
 const read=async():Promise<Local>=>await d.get("entries",scope)??{book:{version:0,rounds:[],items:[]},base:0,token:"",uploaded:[]}
 async function replace(old:Local,next:Local){
  const tx=d.transaction("entries","readwrite")
  const current:Local|undefined=await tx.store.get(scope)
  if((current?.token??"")!==old.token)throw Error("CONFLICT")
  await tx.store.put(next,scope)
  await tx.done
  return next
 }
 const photoKey=(id:string)=>scope+":"+id
 async function photo(id:string):Promise<string>{
  if(demo&&(id==="sample-rack-before"||id==="sample-rack-after"))return rackImage(id.endsWith("-after"))
  const data=await d.get("entries",photoKey(id))??(await remote?.get(id))?.jpeg
  if(typeof data!=="string"||!data.startsWith("data:image/jpeg;base64,"))throw Error("IMAGE")
  return data
 }
 async function sync(){
  const local=await read()
  if(!remote)return local
  const latest=await remote.latest()
  const dirty=local.book.version>local.base
  if(latest<local.base)throw Error("CONFLICT")
  if(latest>local.base){
   const result=await remote.get(key(latest))
   if(dirty&&result.token!==local.token)throw Error("CONFLICT")
   if(result.base!==latest||!Array.isArray(result.book?.items)||!Array.isArray(result.book?.rounds))throw Error("FORMAT")
   return replace(local,result)
  }
  if(!dirty)return local
  const uploaded=new Set(local.uploaded)
  for(const id of [...local.book.items,...(local.book.trash||[]).flatMap(t=>t.items)].flatMap(i=>[...i.before,...i.after])){
   if(uploaded.has(id))continue
   const jpeg=await photo(id)
   try{await remote.put(id,{jpeg})}catch(e){if((await remote.get(id)).jpeg!==jpeg)throw e}
   uploaded.add(id)
  }
  const base=latest+1
  const next={...local,base,book:{...local.book,version:base},uploaded:Array.from(uploaded)}
  await remote.put(key(base),next)
  return replace(local,next)
 }
 return {read,sync,photo,cloud:!!remote,
  async save(old:Local,book:Book){
   return replace(old,{...old,book,token:crypto.randomUUID()})
  },
  async attach(file:File){
   const img=await createImageBitmap(file)
   const scale=Math.min(1,1600/Math.max(img.width,img.height))
   const canvas=document.createElement("canvas")
   canvas.width=Math.max(1,Math.round(img.width*scale))
   canvas.height=Math.max(1,Math.round(img.height*scale))
   const ctx=canvas.getContext("2d")
   if(!ctx)throw Error("IMAGE")
   ctx.drawImage(img,0,0,canvas.width,canvas.height)
   img.close()
   const id=crypto.randomUUID()
   await d.put("entries",canvas.toDataURL("image/jpeg",0.82),photoKey(id))
   return id
  }
 }
}
export type Repo=Awaited<ReturnType<typeof repository>>
export type Snapshot=Awaited<ReturnType<Repo["read"]>>
