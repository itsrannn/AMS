import {checkDocumentNumbers} from "../documents/identity";
import { useSyncExternalStore } from "react";
import type { Store } from "./model";
export let cloudLogout:(()=>Promise<unknown>)|undefined;
export function enterCloud(previous:Store|null, next:Store, writer:(s:Store)=>Promise<void>,logout:()=>Promise<unknown>){
 if(previous!==data||pending||cloudLogout)throw Error("STALE");
 cloudLogout=logout;
 begin(next,writer,false);
}
let data: Store | null = null,
  write: ((s: Store) => Promise<void>) | null = null,
  pending = false;
let timer: ReturnType<typeof setTimeout> | undefined;
function resetTimer() {
  clearTimeout(timer);
  timer = setTimeout(lock, 15 * 60 * 1000);
}
const listeners = new Set<() => void>();
function publish(next: Store | null) {
  data = next;
  listeners.forEach((f) => f());
}
export const useAuditStore = () =>
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    () => data,
  );
export const isSaving = () => pending;
export function begin(s: Store, save: (s: Store) => Promise<void>, autoLock = true) {
  write = save;
  publish(s);
  if (autoLock) {resetTimer();
  window.addEventListener("pointerdown", resetTimer);
  window.addEventListener("keydown", resetTimer);}
}
export function lock() {
  clearTimeout(timer);
  window.removeEventListener("pointerdown", resetTimer);
  window.removeEventListener("keydown", resetTimer);
  write = null;
  publish(null);
}
export async function commit(previous: Store, next: Store, action: string) {
  const writer = write;
  if (!writer || previous !== data || pending)
    throw Error(
      "Data berubah atau sedang disimpan. Muat ulang sebelum menyimpan.",
    );
  checkDocumentNumbers(previous.rows, next.rows);
  pending = true;
  try {
    const value = {
      ...next,
      logs: [
        ...next.logs,
        { at: new Date().toISOString(), actor: "Administrator", action },
      ],
    };
    await writer(value);
    if (write === writer) publish(value);
  } finally {
    pending = false;
  }
}

