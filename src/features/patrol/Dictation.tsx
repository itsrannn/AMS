import {useEffect,useRef,useState} from "react"
import {Mic} from "lucide-react"
import {useApp} from "../../app/context"
type Speech={
 lang:string
 start:()=>void
 abort:()=>void
 onresult:(event:{results:{transcript:string}[][]})=>void
 onend:()=>void
 onerror:()=>void
}
type Engine=new()=>Speech
export function Dictation({append}:{append:(text:string)=>void}){
 const {t,p}=useApp()
 const api=window as Window&{SpeechRecognition?:Engine,webkitSpeechRecognition?:Engine}
 const Recognition=api.SpeechRecognition??api.webkitSpeechRecognition
 const current=useRef<Speech|null>(null)
 const [listening,set]=useState(false),[failed,fail]=useState(false)
 useEffect(()=>()=>{const mic=current.current;current.current=null;mic?.abort()},[])
 if(!Recognition)return <small>{t("Use keyboard dictation for voice input.","Gunakan mikrofon keyboard untuk mendikte.")}</small>
 function toggle(){
  if(current.current){current.current.abort();current.current=null;set(false);return}
  try{
   if(!Recognition)return;const mic=new Recognition()
   mic.lang=p.lang==="id"?"id-ID":"en-US"
   current.current=mic
   mic.onresult=e=>{if(current.current===mic)append(e.results[0][0].transcript)}
   mic.onend=()=>{if(current.current===mic){current.current=null;set(false)}}
   mic.onerror=()=>{if(current.current===mic)fail(true)}
   fail(false);mic.start();set(true)
  }catch{current.current=null;set(false);fail(true)}
 }
 return <div className="pt-line"><button type="button" onClick={toggle}><Mic size={15}/>{listening?t("Stop","Berhenti"):t("Dictate","Dikte")}</button><small>{failed?t("Use the keyboard or allow microphone access.","Pakai keyboard atau izinkan mikrofon."):t("Your browser may process audio online.","Browser dapat memproses suara secara online.")}</small></div>
}
