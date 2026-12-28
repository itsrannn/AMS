import { holidays2027 } from "./holidays2027";
import { z } from "zod";
import { addMonths, format, parseISO, isValid } from "date-fns";

export const key = (d: Date) => format(d, "yyyy-MM-dd");
export const isDate = (s: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  isValid(parseISO(s)) &&
  key(parseISO(s)) === s;
const date = z.string().refine(isDate);
const str = z.string().max(10000);
export const approvals = ["proposed", "submitted", "confirmed"] as const;
const approval = z.enum(approvals);
export const auditTypes = [
  "Surveillance 1",
  "Surveillance 2",
  "Recertification",
  "Other",
] as const;
export const methods = ["certificate", "surveillance", "manual"] as const;
export const confirmations = ["estimated", "pending", "confirmed"] as const;
const optionalDate = z.union([z.literal(""), date]).default("");
const config = z
  .object({
    method: z.enum(methods).default("surveillance"),
    legacyOverride: z.boolean().default(false),
    expiry: optionalDate,
    since: optionalDate,
    decision: optionalDate,
    issue: optionalDate,
    validFrom: optionalDate,
    certificateNumber: str.default(""),
    offset: z.union([z.literal(24), z.literal(12), z.literal(0)]).default(12),
    intendedYear: z.number().int().min(1).max(9999).optional(),
    confirmation: z.enum(confirmations).default("estimated"),
    confirmationDate: optionalDate,
    confirmationRef: str.default(""),
    confirmationNotes: str.default(""),
    site: str,
    body: str,
    scheme: str,
    cycle: str,
    auditType: z.enum(auditTypes),
    start: date,
    end: date,
    official: z.union([z.literal(""), date]),
    rule: z.enum(["current", "previous"]),
    status: z.enum(["draft", "submitted", "confirmed"]),
    counting: z.enum(["operating", "calendar"]),
    notes: str,
  })
  .refine(
    (c) =>
      c.start <= c.end &&
      (c.method !== "manual" || !!c.official) &&
      (c.method !== "certificate" || !!c.expiry || c.status === "draft"),
  );
const shift = z.object({
  on: z.boolean(),
  pattern: str,
  hours: str,
  day: z.boolean(),
  night: z.boolean(),
  continuous: z.boolean(),
  notes: str,
});
const blackout = z.object({ date, reason: str, status: approval });
const event = z.object({
  date,
  name: str,
  reason: str,
  operating: z.boolean(),
});
const shutdown = z
  .object({
    id: str.min(1),
    name: str.min(1),
    start: date,
    end: date,
    reason: str,
    status: approval,
    notes: str,
  })
  .refine((s) => s.end >= s.start);
const unique = (v: string[]) => new Set(v).size === v.length;
export const schema = z.object({
  version: z.literal(1),
  holidayCalendar: z.literal("ID-2027").optional(),
  demo: z.boolean(),
  config,
  shifts: z.array(shift).length(7),
  blackouts: z.array(blackout).refine((a) => unique(a.map((i) => i.date))),
  shutdowns: z.array(shutdown).refine((a) => unique(a.map((i) => i.id))),
  holidays: z.array(event).refine((a) => unique(a.map((i) => i.date))),
  off: z
    .array(event)
    .refine(
      (a) => unique(a.map((i) => i.date)) && a.every((i) => !i.operating),
    ),
  submission: z.object({
    location: str,
    contact: str,
    instructions: str,
    safety: str,
    ppe: str,
  }),
  lang: z.enum(["en", "id"]),
  theme: z.enum(["light", "dark"]),
});
export type Plan = z.infer<typeof schema>;
export type Config = Plan["config"];
export type Shutdown = Plan["shutdowns"][number];
export type Approval = (typeof approvals)[number];
export type Scenario = "proposed" | "confirmed";
export type Lang = Plan["lang"];
export const estimate = (c: Config) => key(addMonths(parseISO(c.end), 12));
export function fresh(end = key(new Date())): Plan {
  return {
    version: 1,
    holidayCalendar: "ID-2027",
    demo: false,
    lang: "en",
    theme: "light",
    config: {
      method: "certificate",
      legacyOverride: false,
      expiry: "",
      since: "",
      decision: "",
      issue: "",
      validFrom: "",
      certificateNumber: "",
      offset: 12,
      confirmation: "estimated",
      confirmationDate: "",
      confirmationRef: "",
      confirmationNotes: "",
      site: "",
      body: "SGS",
      scheme: "FSSC 22000",
      cycle: "",
      auditType: "Surveillance 1",
      start: end,
      end,
      official: "",
      rule: "current",
      status: "draft",
      counting: "operating",
      notes: "",
    },
    shifts: Array.from({ length: 7 }, (_, i) => ({
      on: i > 0 && i < 6,
      pattern: "",
      hours: "",
      day: false,
      night: false,
      continuous: false,
      notes: "",
    })),
    blackouts: [],
    shutdowns: [],
    holidays: holidays2027(),
    off: [],
    submission: {
      location: "",
      contact: "",
      instructions: "",
      safety: "",
      ppe: "",
    },
  };
}
export function demo(): Plan {
  const p = fresh("2026-11-24");
  p.demo = true;
  p.config = {
    ...p.config,
    expiry: key(addMonths(parseISO(p.config.end), 24)),
    start: "2026-11-23",
    site: "Sample manufacturing site",
    cycle: "2026–2027",
  };
  p.blackouts = ["2027-05-27", "2027-07-12", "2027-08-02"].map((date) => ({
    date,
    reason: "Internal management review",
    status: "proposed",
  }));
  p.shutdowns = [
    {
      id: "annual-maintenance",
      name: "Annual maintenance",
      start: "2027-06-01",
      end: "2027-06-30",
      reason: "Planned annual maintenance",
      status: "proposed",
      notes: "",
    },
  ];
  return p;
}
