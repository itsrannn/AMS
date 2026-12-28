import { openDB } from "idb";
import { blank, type Store } from "./model";
type Envelope = {
  version: 1;
  salt: string;
  iv: string;
  data: string;
  revision: number;
};
export function base64(bytes: Uint8Array) {
  let str = "";
  for (let i = 0; i < bytes.length; i += 16000)
    str += String.fromCharCode(...bytes.subarray(i, i + 16000));
  return btoa(str);
}
export const bytes = (s: string) =>
  Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const db = () =>
  openDB(import.meta.env.MODE==="staging"?"ams-staging-internal-v1":"ams-production-internal-v1", 1, {
    upgrade(d) {
      d.createObjectStore("vault");
    },
  });
const workspaceKey=import.meta.env.MODE==="staging"?"ams.staging.workspace":"ams.production.workspace"
let active = typeof window==="undefined" ? "admin" : sessionStorage.getItem(workspaceKey) || "demo:Demo Factory";
export const guestSpace = () => active.startsWith("demo:");
// Public demo key: convenience only, not protection for company data.
export const guestPassphrase = "ams-public-staging-demo-only";
export const spaceLabel = (id:string) => id === "admin" ? "Legacy Default" : id.slice(id.indexOf(":")+1);
export const currentSpace = () => active;
export const spaces = async () => (await (await db()).getAllKeys("vault")).map(String);
export function chooseSpace(id:string){active=id; sessionStorage.setItem(workspaceKey,id)}
export const readEnvelope = async () =>
  (await (await db()).get("vault", active)) as Envelope | undefined;
async function derive(pass: string, salt: string) {
  const k = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pass),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: bytes(salt), iterations: 600000, hash: "SHA-256" },
    k,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function unlock(pass: string, backup?: Envelope,preview=false) {
  const keyId = active;
  const existing = await readEnvelope(),
    envelope = backup || existing;
  if (!envelope && pass.length < 12)
    throw Error("Gunakan minimal 12 karakter.");
  const salt =
      envelope?.salt || base64(crypto.getRandomValues(new Uint8Array(16))),
    key = await derive(pass, salt);
  let revision = existing?.revision || 0;
  const data: Store = envelope
    ? JSON.parse(
        new TextDecoder().decode(
          await crypto.subtle.decrypt(
            { name: "AES-GCM", iv: bytes(envelope.iv) },
            key,
            bytes(envelope.data),
          ),
        ),
      )
    : keyId==="demo:Demo Factory" && !preview
      ? await (await import("./showcase")).showcase()
      : blank();
  if (
    data.version !== 1 ||
    !Array.isArray(data.rows) ||
    !Array.isArray(data.logs) ||
    !Array.isArray(data.archives) ||
    !Array.isArray(data.files)
  )
    throw Error("Format cadangan tidak sesuai.");
  async function save(next: Store) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cipher = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      new TextEncoder().encode(JSON.stringify(next)),
    );
    const connection = await db(),
      tx = connection.transaction("vault", "readwrite");
    const prev = await tx.store.get(keyId);
    if ((prev?.revision || 0) !== revision) {
      tx.abort();
      throw Error("Data berubah di tab lain. Kunci dan buka kembali.");
    }
    await tx.store.put(
      {
        version: 1,
        salt,
        iv: base64(iv),
        revision: revision + 1,
        data: base64(new Uint8Array(cipher)),
      },
      keyId,
    );
    await tx.done;
    revision++;
  }
  if (!preview && (!existing || backup)) await save(data);
  return { data, save };
}


export async function snapshot(data:Store):Promise<Envelope>{
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12))
 const key=await derive(guestPassphrase,base64(salt))
 const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(JSON.stringify(data)))
 return {version:1,salt:base64(salt),iv:base64(iv),data:base64(new Uint8Array(cipher)),revision:1}
}
