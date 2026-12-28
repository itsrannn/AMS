import {sample} from "./demo"
import {uid} from "./model"

export async function showcase(){
 const s=await sample()
 const plant=s.rows.find(r=>r.kind==="plant")!.id
 const departments=new Map<string,string>()
 for(const [abbr,name] of [["SYS","Sistem Manajemen"],["ENG","Teknik"],["QAS","Jaminan Mutu"],["PRO","Produksi"]]){
  const id=uid()
  departments.set(abbr,id)
  s.rows.push({id,kind:"department",v:{abbr,name,plant,status:"Aktif"}})
 }
 const data=[
 ["FR-ENG-100","Catatan perawatan mesin seamer","02"],
 ["WI-ENG-021","Pelumasan dan pemeriksaan mesin seamer","03"],
 ["IPR-ENG-010","Pemeliharaan mesin produksi","04"],
 ["IM-SYS-001","Manual sistem manajemen pabrik kemasan","05"],
 ["FR-ENG-101","Daftar periksa pelumasan","01"],
 ["WI-ENG-022","Penggantian rol penutup","01"],
 ["FR-ENG-102","Riwayat penggantian suku cadang","00"],
 ["IPR-QAS-020","Pengendalian mutu kemasan","03"],
 ["WI-QAS-031","Pemeriksaan sambungan ganda","02"],
 ["FR-QAS-110","Hasil pengukuran sambungan ganda","01"],
 ["IPR-PRO-030","Pengendalian proses produksi","02"],
 ["WI-PRO-041","Penyetelan awal mesin penutup","01"],
 ["FR-PRO-120","Persetujuan produk pertama","00"]
 ]
 const ids=data.map(([number,name,revision])=>{
  const id=uid(),dept=number.split("-")[1]
  s.rows.push({id,kind:"document",v:{name,number,revision,status:"Aktif",department:departments.get(dept)!,registryDept:dept}})
  return id
 })
 const edges=[[3,2],[2,1],[1,0],[1,4],[2,5],[5,6],[3,7],[7,8],[8,9],[3,10],[10,11],[11,12],[11,8]]
 s.mapping={attachments:{},assessments:[],checked:ids.slice(0,3),
 projects:[{id:uid(),name:"Review perawatan mesin seamer",scope:[0,1,2,4,5,6].map(i=>ids[i]),done:ids.slice(0,3)}],
 links:edges.map(([a,b])=>({from:ids[a],to:ids[b],note:"",kind:b===8&&a===11?"Mengacu pada":data[b][0].startsWith("FR-")?"Menggunakan form":"Induk dari"}))}
 return s
}
