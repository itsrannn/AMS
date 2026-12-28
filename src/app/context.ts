import { createContext, useContext } from "react";
import type { Plan, Scenario } from "../features/una-planning/model";
import type { Metrics } from "../features/una-planning/engine";
export type Page = "patrol" | "documents" | "internal" | "dashboard" | "planning" | "settings";
export type Dialog =
  | "config"
  | "schedule"
  | "shutdown"
  | "dates"
  | "submission"
  | "blackouts"
  | null;
export type Mode = "blackout" | "shutdown" | "holiday" | "off" | "remove";
export type AppState = {
  p: Plan;
  save: (p: Plan) => boolean;
  clear: () => void;
  scenario: Scenario;
  setScenario: (s: Scenario) => void;
  m: Metrics;
  t: (en: string, id: string) => string;
  label: (s: string) => string;
  fmt: (d: string, opts?: Intl.DateTimeFormatOptions) => string;
  weekday: (n: number, short?: boolean) => string;
  present: boolean;
  setPresent: (b: boolean) => void;
  open: (d: Dialog) => void;
  message: string;
  notify: (s: string) => void;
  go: (p: Page) => void;
};
export const Context = createContext<AppState | null>(null);
export function useApp() {
  const c = useContext(Context);
  if (!c) throw Error("Missing app context");
  return c;
}
export const vocabulary: Record<string, [string, string]> = {
  potential: ["Potential UNA", "Potensi UNA"],
  blackout: ["Blackout", "Blackout"],
  shutdown: ["Plant shutdown", "Shutdown pabrik"],
  holiday: ["Public holiday", "Hari libur"],
  off: ["Additional closure", "Libur tambahan"],
  regular: ["Non-operating", "Nonoperasional"],
  outside: ["Outside window", "Di luar jendela"],
  proposed: ["Proposed", "Diusulkan"],
  submitted: ["Submitted", "Diajukan"],
  confirmed: ["Confirmed by SGS", "Dikonfirmasi SGS"],
  draft: ["Draft", "Draf"],
  limit: ["15-day allowance exceeded", "Melebihi batas 15 hari"],
  duplicate: ["Date already exists", "Tanggal sudah tercatat"],
  current: ["Current SGS rule", "Aturan SGS saat ini"],
  previous: ["Previous SGS rule", "Aturan SGS sebelumnya"],
  remove: ["Remove classification", "Hapus klasifikasi"],
};
