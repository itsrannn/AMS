import { createRoot } from "react-dom/client";
import { App } from "./app/App";
import "./styles/app.css";
import "./styles/studio.css";
import {installControls} from "./app/interaction"
import "./styles/interaction.css"
installControls()
createRoot(document.getElementById("root")!).render(<App />);
if(import.meta.env.PROD && "serviceWorker" in navigator){
 window.addEventListener("load",()=>{
  void navigator.serviceWorker.register(import.meta.env.BASE_URL+"patrol-sw.js")
    .catch(()=>console.warn("AMS offline assets unavailable"))
 })
}
if(import.meta.env.PROD){
 window.addEventListener("vite:preloadError",event=>{
  event.preventDefault()
  if(document.getElementById("ams-reload"))return
  const button=document.createElement("button")
  button.id="ams-reload"
  button.textContent=document.documentElement.lang==="id"?"Modul tidak termuat. Periksa koneksi lalu muat ulang":"Module unavailable. Check connection and reload"
  button.onclick=()=>location.reload()
  document.body.append(button)
  button.focus()
 })
}
