import {useEffect,useRef,type ReactNode} from "react";
import {useApp} from "../../app/context";

export function Dialog({title,busy,close,children}:{title:string,busy:boolean,close:()=>void,children:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null);
 const {t}=useApp();
 useEffect(()=>{
   const el=ref.current!;
   el.showModal();
   el.querySelector<HTMLElement>("input:not([type=file])")?.focus();
   return ()=>el.close();
 },[]);
 return <dialog ref={ref} className="dm-dialog" aria-label={title}
   onCancel={e=>{e.preventDefault();if(!busy)close()}}>
   <header><h2>{title}</h2><button type="button" disabled={busy} aria-label={t("Close","Tutup")} onClick={close}>×</button></header>
   {children}
 </dialog>
}