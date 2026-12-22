import type {Workspace} from "../documents/model";
export type Member={email:string,role:"admin"|"viewer"|"owner",member_id:string|null}
import {blank,type Store as LiveStore} from "./model";
import type { readEnvelope } from "./vault";
type Store = NonNullable<Awaited<ReturnType<typeof readEnvelope>>>;
type Head = { name: string; snapshot: string; revision: number };
export async function connectCloud(
  url: string,
  key: string,
  email: string,
  password: string,
) {
  const login = await fetch(url + "/auth/v1/token?grant_type=password", {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!login.ok) throw Error("AUTH");
  const { access_token, user } = await login.json();
  const headers = { apikey: key, Authorization: "Bearer " + access_token };
  async function api(path: string, method = "GET", body?: unknown) {
    const response = await fetch(url + path, {
      method,
      headers: {
        ...headers,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    if (!response.ok)
      throw Error(
        response.status === 409
          ? "CONFLICT"
          : response.status === 401
            ? "Session expired / Sesi berakhir"
            : "Cloud save failed / Gagal menyimpan ke cloud",
      );
    return response;
  }
  const members="/rest/v1/ams_access";
  const shared="/rest/v1/ams_shared_docs";
  const role:Member["role"]|undefined=(await (await api(members+"?select=role&member_id=eq."+encodeURIComponent(user.id))).json())[0]?.role;
  if(!role) {await api("/auth/v1/logout?scope=local","POST");throw Error("DENIED")}
  const table = "/rest/v1/ams_workspaces";
  const object = (id: string) =>
    "/storage/v1/object/ams-staging/" + user.id + "/" + id + ".json";
  async function load(head: Head): Promise<Store> {
    const data = await (await api(object(head.snapshot))).json();
    if (data.version !== 1 || !data.salt || !data.iv || !data.data)
      throw Error("FORMAT");
    return data;
  }
  async function save(
    name: string,
    data: Store,
    previous?: Head,
  ): Promise<Head> {
    if (previous && previous.name !== name) throw Error("CONFLICT");
    const snapshot = crypto.randomUUID();
    await api(object(snapshot), "POST", data);
    const params = new URLSearchParams({
      name: 'eq."' + name.replace(/["\\]/g, "\\$&") + '"',
      revision: "eq." + previous?.revision,
    });
    const result = previous
      ? await api(table + "?" + params, "PATCH", {
          snapshot,
          revision: previous.revision + 1,
        })
      : await api(table, "POST", { snapshot, name });
    const rows = await result.json();
    if (rows.length !== 1) throw Error("CONFLICT");
    return rows[0];
  }
  return {
    role,
    members:async():Promise<Member[]>=> (await api(members+"?order=email")).json(),
    allow:(email:string,role:string)=>api(members,"POST",{email:email.trim().toLowerCase(),role}),
    revoke:(email:string)=>api(members+"?email=eq."+encodeURIComponent(email),"DELETE"),
    shared:async():Promise<string[]>=> (await (await api(shared)).json()).map((r:{doc_id:string})=>r.doc_id),
    share:(id:string,show:boolean)=>show?api(shared,"POST",{doc_id:id}):api(shared+"?doc_id=eq."+encodeURIComponent(id),"DELETE"),
    async view():Promise<Workspace>{
      const row=(await (await api("/rest/v1/ams_viewer")).json())[0]
      if(!row)throw Error("DENIED")
      return {...row.data,projects:[],checked:[],assessments:[]}
    },
    async openLive(){
      const path="/rest/v1/ams_live";
      const rows=await (await api(path+"?select=revision,payload")).json();
      if(!rows.length&&role!=="owner")throw Error("EMPTY")
      const first=rows[0]??(await (await api(path,"POST",{payload:blank()})).json())[0];
      let revision:number=first.revision;
      return {data:first.payload as LiveStore,write:async(payload:LiveStore)=>{
        const saved=await (await api(path+"?select=revision&revision=eq."+revision,"PATCH",{payload,revision:revision+1})).json();
        if(saved.length!==1)throw Error("Cloud conflict. Reopen workspace / Konflik data. Buka ulang workspace.");
        revision=saved[0].revision;
      }}
    },
    load,
    save,
    list: async (): Promise<Head[]> =>
      (await api(table + "?select=name,snapshot,revision&order=name")).json(),
    logout: () => api("/auth/v1/logout?scope=local", "POST"),
  };
}
