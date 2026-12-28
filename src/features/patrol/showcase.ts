import {day,type Book,type Finding,type Round} from "./model"

export const demoScope="demo:demo:Demo Factory"
export function demoBook(now=new Date()):Book{
 const rounds:Round[]=[],items:Finding[]=[]
 function date(offset:number,hour=9,minute=0){
  const d=new Date(now)
  d.setDate(d.getDate()+offset)
  d.setHours(hour,minute,0,0)
  return d
 }
 const locations=[
  ["PRO","Seamer 02","Dina • Produksi"],
  ["ENG","Bengkel 01","Arga • Teknik"],
  ["QAS","Lab inspeksi","Nara • Mutu"],
  ["PRO","Area sortir","Dina • Produksi"]
 ]
 function round(days:number,location:number){
  const [dept,area,pic]=locations[location]
  const id="demo-round-"+days
  rounds.unshift({id,dept,area,start:date(-days).toISOString(),end:date(-days,9,40).toISOString()})
  let seq=0
  return (category:string,description:string,risk:string,action:string,due:number,repeat?:string)=>{
   const item:Finding={
    id:id+"-"+(++seq),at:date(-days,9,seq*8).toISOString(),round:id,dept,area,pic,category,description,risk,
    status:action?"closed":"open",before:[],after:[],action,repeat,due:day(date(due)),
    closed:action?date(-days,14).toISOString():undefined
   }
   items.unshift(item)
   return item
  }
 }
 const a=round(28,0)
 const initial=a("5R","Kunci pas tertinggal di meja seamer","medium","Kunci dikembalikan. Meja diperiksa ulang saat serah terima.",-27)
 a("GMP","Baki komponen bersih tanpa penutup","medium","Penutup dipasang dan kebersihan diperiksa ulang.",-27)
 const b=round(24,1)
 const label=b("5R","Rak suku cadang belum berlabel","low","Label dipasang sesuai kode rak. Seluruh posisi dicocokkan dengan daftar lokasi.",-22)
 label.before=["sample-rack-before"]
 label.after=["sample-rack-after"]
 b("MT","Catatan pelumasan tidak mencantumkan jam pemeriksaan","medium","Jam diverifikasi dari log mesin dan dicatat pada FR-ENG-100.",-22)
 round(21,2)
 const c=round(16,0)
 const repeat=c("5R","Kunci pas kembali tertinggal setelah penyetelan","medium","Papan alat bernomor dipasang. Pengawas memeriksa kelengkapan saat pergantian sif.",-13,initial.id)
 repeat.bones=["Operator berganti sif","Tidak ada dudukan alat","Label posisi belum tersedia","Serah terima tanpa hitung alat","Jumlah alat tidak dicatat","Meja dipakai bersama"]
 repeat.why=["Alat tidak dikembalikan.","Posisi penyimpanan tidak ditandai.","Papan alat belum disiapkan.","Persiapan mesin hanya mencakup parameter proses.","Standar serah terima belum mencakup inventaris alat."]
 repeat.cause="Daftar periksa serah terima belum menetapkan pemeriksaan alat."
 repeat.effect="Tiga pemeriksaan lanjutan selama dua pekan menunjukkan semua alat kembali ke posisinya."
 c("GMP","Wadah contoh terbuka di dekat jalur produk","medium","Wadah diganti dan ditutup. Kondisi diperiksa ulang.",-15)
 const d=round(10,3)
 d("GMP","Penutup baki tidak terpasang setelah sortir","medium","Baki diganti dengan model bertutup engsel dan dicek saat akhir sif.",-9)
 d("5R","Batas area palet memudar","low","Garis batas diperbarui dan posisi palet diperiksa.",-8)
 const e=round(6,2)
 e("DOC","Nomor revisi instruksi di meja inspeksi perlu dikonfirmasi","medium","",-1)
 e("5R","Sampel uji tercampur dengan sampel arsip","medium","Rak dipisahkan dan identitas sampel dicocokkan.",-5)
 const f=round(4,1)
 f("MT","Jadwal pemeriksaan rol belum diperbarui","medium","",0)
 f("5R","Rak suku cadang pengganti belum berlabel","low","",2,label.id)
 const g=round(1,3)
 g("GMP","Penutup baki kembali terbuka saat pergantian sif","medium","",1,"demo-round-10-1")
 const draft=g("OTHER","Catatan awal area sortir","low","",2)
 Object.assign(draft,{status:"draft",risk:"",category:"",due:"",pic:""})
 return {rounds,items,version:0}
}

// A clearly labelled illustration, generated locally without external media.
export function rackImage(after:boolean){
 const canvas=document.createElement("canvas")
 canvas.width=800;canvas.height=500
 const c=canvas.getContext("2d")!
 c.fillStyle="#e5edf1";c.fillRect(0,0,800,500)
 c.fillStyle="#153347";c.fillRect(0,0,800,80)
 c.font="bold 26px system-ui";c.fillStyle="white"
 c.fillText("DEMO  /  ILUSTRASI    •    "+(after?"SESUDAH":"SEBELUM"),40,51)
 for(let i=0;i<6;i++){
  const x=72+i%3*224,y=118+Math.floor(i/3)*168
  c.fillStyle="#1b414d";c.fillRect(x-10,y+119,225,15)
  c.fillStyle="#297a80";c.fillRect(x,y,202,112)
  c.fillStyle="#19535d";c.fillRect(x-5,y,212,18)
  c.fillStyle="#fff";c.fillRect(x+38,y+40,126,48)
  c.fillStyle="#143546";c.font="bold 24px system-ui"
  if(after)c.fillText("SP – 0"+(i+1),x+57,y+73)
 }
 return canvas.toDataURL("image/jpeg",0.88)
}
