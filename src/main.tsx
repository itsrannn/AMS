import { createRoot } from "react-dom/client";
import { App } from "./app/App";
import "./styles/app.css";
createRoot(document.getElementById("root")!).render(<App />);
if(import.meta.env.MODE==="staging" && "serviceWorker" in navigator){
 window.addEventListener("load",()=>{
  void navigator.serviceWorker.register(import.meta.env.BASE_URL+"patrol-sw.js")
    .catch(()=>console.warn("AMS offline assets unavailable"))
 })
}
