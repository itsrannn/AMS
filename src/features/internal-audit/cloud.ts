import type { Workspace } from "../documents/model";
export type Member = {
  email: string;
  role: "admin" | "viewer" | "owner";
  member_id: string | null;
};
import { blank, type Store as LiveStore } from "./model";
import type { readEnvelope } from "./vault";
type Store = NonNullable<Awaited<ReturnType<typeof readEnvelope>>>;
type Head = { name: string; snapshot: string; revision: number };
export const authKey =
  import.meta.env.MODE === "staging"
    ? "ams.staging.team.v1"
    : "ams.production.team.v1";
export const companyKey = authKey + ".company";
export const selectedCompany = () =>
  typeof window === "undefined"
    ? "primary"
    : sessionStorage.getItem(companyKey) || "primary";
const planBase =
  import.meta.env.MODE === "staging"
    ? "ams.team.plan"
    : "ams.production.team.plan";
export const planKey =
  planBase + (selectedCompany() === "primary" ? "" : "." + selectedCompany());
export function clearPlans() {
  for (const k of Object.keys(sessionStorage))
    if (k === planBase || k.startsWith(planBase + "."))
      sessionStorage.removeItem(k);
  sessionStorage.removeItem(companyKey);
}
export type Company = { id: string; name: string };
export type Feature = "documents" | "tracker" | "una" | "audit" | "patrol";
export type Access = { email: string; company: string; features: Feature[] };
export type ReadSpace = Workspace &
  Company & { features: Feature[] } & Partial<
    Record<Exclude<Feature, "documents">, string[][]>
  >;
export const day = () => Math.floor((Date.now() + 7 * 3600000) / 86400000);
type Ticket = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  until: number;
  date: number;
  user: { id: string };
};
export function resetTeam(login = true) {
  sessionStorage.removeItem(authKey);
  clearPlans();
  history.replaceState(null, "", login ? "#/login" : "#/dashboard");
  location.reload();
}
export async function connectCloud(
  url: string,
  key: string,
  email?: string,
  password?: string,
) {
  const date = day();
  async function token(refresh?: string): Promise<Ticket> {
    const res = await fetch(
      url +
        "/auth/v1/token?grant_type=" +
        (refresh ? "refresh_token" : "password"),
      {
        method: "POST",
        headers: { apikey: key, "Content-Type": "application/json" },
        body: JSON.stringify(
          refresh ? { refresh_token: refresh } : { email, password },
        ),
      },
    );
    if (!res.ok) throw Error("AUTH");
    const data = await res.json();
    if (day() !== date || !data.refresh_token || !data.access_token)
      throw Error("AUTH");
    return { ...data, date, until: Date.now() + data.expires_in * 1000 };
  }
  let ticket: Ticket = email
    ? await token()
    : JSON.parse(sessionStorage.getItem(authKey) || "null");
  if (!ticket || ticket.date !== date) throw Error("AUTH");
  const user = ticket.user;
  let renewing: Promise<void> | undefined,
    ended = false,
    active = false;
  async function refresh() {
    const next = await token(ticket.refresh_token);
    if (ended || next.user.id !== user.id) throw Error("AUTH");
    ticket = next;
    if (active) sessionStorage.setItem(authKey, JSON.stringify(ticket));
  }
  async function api(path: string, method = "GET", body?: unknown) {
    if (ended || day() !== date) throw Error("AUTH");
    if (Date.now() > ticket.until - 60000)
      await (renewing ??= refresh().finally(() => {
        renewing = undefined;
      }));
    const headers = {
      apikey: key,
      Authorization: "Bearer " + ticket.access_token,
    };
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
  const members = "/rest/v1/ams_access";
  const companies = "/rest/v1/ams_companies",
    grants = "/rest/v1/ams_feature_access";
  const role: Member["role"] | undefined = (
    await (
      await api(
        members + "?select=role&member_id=eq." + encodeURIComponent(user.id),
      )
    ).json()
  )[0]?.role;
  if (!role) {
    await api("/auth/v1/logout?scope=local", "POST");
    throw Error("DENIED");
  }
  if (email) clearPlans();
  const company = role === "owner" ? selectedCompany() : "primary";
  if (company !== "primary" && !/^[a-f0-9-]{36}$/.test(company))
    throw Error("COMPANY");
  const where = "?id=eq." + company;
  const prefix =
    company === "primary" ? "patrol-v1-" : "pt-" + company + "-rounds-";
  const spaces: Company[] =
    role === "owner"
      ? await (await api(companies + "?select=id,name&order=name")).json()
      : [];
  if (!spaces.length) spaces.push({ id: "primary", name: "PT A" });
  if (!spaces.some((w) => w.id === company)) throw Error("COMPANY");
  active = true;
  sessionStorage.setItem(authKey, JSON.stringify(ticket));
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
  async function patrolAccess() {
    if (
      role === "viewer" ||
      (await (await api("/auth/v1/user")).json()).id !== user.id
    )
      throw Error("DENIED");
    const path = (id: string) => {
      if (!/^[a-z0-9-]+$/.test(id)) throw Error("ID");
      return object(prefix + id);
    };
    return {
      scope: "cloud:" + user.id + (company === "primary" ? "" : ":" + company),
      async get(id: string) {
        return (await api(path(id))).json();
      },
      async put(id: string, data: unknown) {
        await api(path(id), "POST", data);
      },
      async latest() {
        const rows = await (
          await api("/storage/v1/object/list/ams-staging", "POST", {
            prefix: user.id + "/",
            search: prefix + "book-",
            limit: 1,
            sortBy: { column: "name", order: "desc" },
          })
        ).json();
        if (!rows.length) return 0;
        if (!rows[0].name.startsWith(prefix)) throw Error("FORMAT");
        const m = /^book-([0-9]+)\.json$/.exec(
          rows[0].name.slice(prefix.length),
        );
        if (!m) throw Error("FORMAT");
        return Number(m[1]);
      },
    };
  }
  return {
    patrolAccess,
    role,
    date,
    check: async () =>
      (
        await (
          await api(
            members +
              "?select=role&member_id=eq." +
              encodeURIComponent(user.id),
          )
        ).json()
      )[0]?.role === role,
    members: async (): Promise<Member[]> =>
      (await api(members + "?order=email")).json(),
    allow: (email: string, role: string) =>
      api(members, "POST", { email: email.trim().toLowerCase(), role }),
    revoke: (email: string) =>
      api(members + "?email=eq." + encodeURIComponent(email), "DELETE"),
    spaces,
    company,
    async addCompany(name: string) {
      const id = crypto.randomUUID();
      await api(companies, "POST", {
        id,
        name,
        payload: { ...blank(), company: name },
      });
      return id;
    },
    async rename(name: string) {
      if (
        !(await (await api(companies + where, "PATCH", { name })).json()).length
      )
        throw Error("DENIED");
    },
    async rights(): Promise<Access[]> {
      return (await api(grants + "?company=eq." + company)).json();
    },
    async saveRights(email: string, features: Feature[], exists: boolean) {
      const url =
        grants +
        "?company=eq." +
        company +
        "&email=eq." +
        encodeURIComponent(email);
      const result = await (
        await (exists
          ? api(url, "PATCH", { features })
          : api(grants, "POST", { email, company, features }))
      ).json();
      if (result.length !== 1) throw Error("DENIED");
    },
    async view(): Promise<ReadSpace[]> {
      const result = await (
        await api("/rest/v1/rpc/ams_viewer_features", "POST", {})
      ).json();
      return result.map(({ data }: { data: ReadSpace }) => ({
        ...data,
        features: data.features ?? [],
        projects: [],
        checked: data.checked??[],
        assessments: [],
      }));
    },
    async loadPlan() {
      return (
        await (await api(companies + where + "&select=plan,plan_rev")).json()
      )[0] as { plan: unknown; plan_rev: number } | undefined;
    },
    async savePlan(plan: unknown, rev: number) {
      if (
        !(
          await (
            await api(
              companies + where + "&plan_rev=eq." + rev + "&select=plan_rev",
              "PATCH",
              { plan, plan_rev: rev + 1 },
            )
          ).json()
        ).length
      )
        throw Error("CONFLICT");
    },
    async publishRounds(summary: string[][]) {
      if (
        !(
          await (
            await api(companies + where + "&select=id", "PATCH", {
              patrol_summary: summary,
            })
          ).json()
        ).length
      )
        throw Error("DENIED");
    },
    async openLive() {
      const primary = company === "primary",
        path = primary ? "/rest/v1/ams_live" : companies + where,
        select = primary ? "?" : "&";
      const rows = await (
        await api(path + select + "select=revision,payload")
      ).json();
      if (!rows.length && (!primary || role !== "owner")) throw Error("EMPTY");
      const first =
        rows[0] ??
        (await (await api(path, "POST", { payload: blank() })).json())[0];
      let revision: number = first.revision;
      return {
        data: first.payload as LiveStore,
        write: async (payload: LiveStore) => {
          const saved = await (
            await api(
              path + select + "select=revision&revision=eq." + revision,
              "PATCH",
              { payload, revision: revision + 1 },
            )
          ).json();
          if (saved.length !== 1)
            throw Error(
              "Cloud conflict. Reopen workspace / Konflik data. Buka ulang workspace.",
            );
          revision = saved[0].revision;
        },
      };
    },
    load,
    save,
    list: async (): Promise<Head[]> =>
      (await api(table + "?select=name,snapshot,revision&order=name")).json(),
    logout: async () => {
      ended = true;
      sessionStorage.removeItem(authKey);
      clearPlans();
      await fetch(url + "/auth/v1/logout?scope=local", {
        method: "POST",
        keepalive: true,
        headers: {
          apikey: key,
          Authorization: "Bearer " + ticket.access_token,
        },
      }).catch(() => {});
    },
  };
}
