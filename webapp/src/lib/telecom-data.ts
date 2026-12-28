// Sample telecommunications campaign data for UCP WFP dashboard.
//
// Base datasets (records, survey reports and verified caller IDs) are served
// by the FastAPI backend from
// `/api/source/bootstrap`, reproducing the original platform dataset exactly.
// Everything else in this module is pure client-side derivation.
export type Interface = "OBD" | "SMS" | "WhatsApp" | "Email";
export type Status =
  | "Delivered"
  | "Answered"
  | "Failed"
  | "No Answer"
  | "Busy"
  | "Unavailable"
  | "Congestion";

export interface Record {
  id: string;
  date: string; // YYYY-MM-DD
  interface: Interface;
  campaign: string;
  sender: string;
  location: string;
  status: Status;
  duration: number; // seconds
  mobile: string;
  telco: string;
  department: string;
}

export const THEMES = ["Drought", "DRR", "Livestock", "Nutrition", "Cash", "Health", "Protection"] as const;
export type Theme = (typeof THEMES)[number];

export const PROGRAMMES = ["Baxnano", "VAM", "Relief"] as const;

// ---------------------------------------------------------------------------
// Hydrated base datasets (populated from the FastAPI backend).
// ---------------------------------------------------------------------------
export let records: Record[] = [];

export interface SurveyResponseStats {
  campaign: string;
  theme: Theme;
  interface: "OBD" | "SMS" | "IVR";
  status: "Completed" | "Running";
  totalReached: number;
  answered: number;
  // Only the actual yes/no responses
  yes: number;
  no: number;
  // Out-of-number reasons (call could not be completed or not answered)
  busy: number;
  declined: number;
  noAnswer: number;
  failed: number;
}

export let surveyReports: SurveyResponseStats[] = [];

export interface VerifiedCallerID {
  id: string;
  displayName: string;
  displayNumber: string;
  realNumber: string;
  programme: string;
  telco: string;
  status: "Active" | "Pending" | "Suspended";
  createdAt: string;
  callsMade: number;
  callsAnswered: number;
}
export let verifiedCallerIds: VerifiedCallerID[] = [];

// Per-interface record totals supplied by the backend (OBD, SMS, WhatsApp, Email).
export let interfaceTotals: { [K in Interface]: number } = {
  OBD: 0,
  SMS: 0,
  WhatsApp: 0,
  Email: 0,
};

// ---------------------------------------------------------------------------
// Charging-unit allocation balances (shared across every campaign-creation form)
// ---------------------------------------------------------------------------
export interface UnitBalance {
  SMS: number;
  OBD: number;
  WhatsApp: number;
  Email: number;
}

export const CHARGING_UNITS = ["Baxnaano", "VAM", "Bulsho", "Relief", "Idm Co"] as const;

// Live per-unit balances, keyed by unit name. Populated from `/api/unit-balances`.
export let unitBalances: { [unit: string]: UnitBalance } = {};

/**
 * Map a form's campaign interface to the balance channel it draws from.
 * Voice interfaces (IVR) consume the OBD (voice minute) balance.
 */
export function balanceChannel(iface: string): keyof UnitBalance {
  switch (iface) {
    case "SMS":
      return "SMS";
    case "WhatsApp":
      return "WhatsApp";
    case "Email":
      return "Email";
    default:
      return "OBD";
  }
}

/** Human label used inside option text, e.g. "OBD Minutes" for voice. */
export function balanceLabel(iface: string): string {
  return iface === "IVR" ? "OBD Minutes" : balanceChannel(iface);
}

/** Options for a charging-unit <select>, with live available balances. */
export function chargingUnitOptions(iface: string): { value: string; label: string }[] {
  const channel = balanceChannel(iface);
  const label = balanceLabel(iface);
  return CHARGING_UNITS.map((u) => {
    const count = unitBalances[u]?.[channel] ?? 0;
    return { value: u, label: `${u} (Available ${label}: ${count.toLocaleString()})` };
  });
}

export async function hydrateUnitBalances(): Promise<void> {
  try {
    const res = await fetch("/api/unit-balances");
    if (!res.ok) throw new Error(`unit-balances request failed (${res.status})`);
    unitBalances = (await res.json()) as { [unit: string]: UnitBalance };
  } catch (error) {
    console.error("[UCP] Failed to load unit balances:", error);
    unitBalances = Object.fromEntries(
      CHARGING_UNITS.map((u) => [u, { SMS: 0, OBD: 0, WhatsApp: 0, Email: 0 }]),
    );
  }
}

let hydrated = false;

/**
 * Load the exact platform dataset from the FastAPI backend. Called once before
 * the router renders so every page has the same data the original app shipped.
 */
export async function hydrateFromApi(): Promise<void> {
  if (hydrated) return;
  const res = await fetch("/api/source/bootstrap");
  if (!res.ok) throw new Error(`bootstrap request failed (${res.status})`);
  const data = (await res.json()) as {
    records: Record[];
    surveyReports: SurveyResponseStats[];
    verifiedCallerIds: VerifiedCallerID[];
    interfaceTotals?: { [K in Interface]: number };
  };
  records = data.records ?? [];
  surveyReports = data.surveyReports ?? [];
  verifiedCallerIds = data.verifiedCallerIds ?? [];
  interfaceTotals = data.interfaceTotals ?? {
    OBD: records.filter((r) => r.interface === "OBD").length,
    SMS: records.filter((r) => r.interface === "SMS").length,
    WhatsApp: records.filter((r) => r.interface === "WhatsApp").length,
    Email: records.filter((r) => r.interface === "Email").length,
  };
  hydrated = true;
}

// ---------------------------------------------------------------------------
// Derivations
// ---------------------------------------------------------------------------
export function summarize(rs: Record[]) {
  const total = rs.length;
  const obd = rs.filter((r) => r.interface === "OBD");
  const sms = rs.filter((r) => r.interface === "SMS");
  const whatsapp = rs.filter((r) => r.interface === "WhatsApp");
  const email = rs.filter((r) => r.interface === "Email");
  const delivered = sms.filter((r) => r.status === "Delivered").length;
  const answered = obd.filter((r) => r.status === "Answered").length;
  const failed = rs.filter((r) => r.status === "Failed").length;
  const noAnswer = obd.filter((r) => r.status === "No Answer").length;
  const others = obd.filter((r) => ["Busy", "Unavailable", "Congestion"].includes(r.status)).length;
  const avgDuration = answered
    ? obd.filter((r) => r.status === "Answered").reduce((s, r) => s + r.duration, 0) / answered
    : 0;
  const campaigns = new Set(rs.map((r) => r.campaign)).size;
  const senders = new Set(rs.map((r) => r.sender)).size;
  const dates = new Set(rs.map((r) => r.date)).size;
  return {
    total, obd: obd.length, sms: sms.length, whatsapp: whatsapp.length, email: email.length,
    delivered, answered, failed, noAnswer, others,
    avgDuration, campaigns, senders, dates,
    deliveryRate: sms.length ? (delivered / sms.length) * 100 : 0,
    answerRate: obd.length ? (answered / obd.length) * 100 : 0,
    failedRate: total ? (failed / total) * 100 : 0,
    noAnswerRate: obd.length ? (noAnswer / obd.length) * 100 : 0,
    othersRate: obd.length ? (others / obd.length) * 100 : 0,
  };
}

export function byDay(rs: Record[]) {
  const map = new Map<string, { date: string; OBD: number; SMS: number; WhatsApp: number; Email: number; Answered: number; Delivered: number; Failed: number; Total: number }>();
  rs.forEach((r) => {
    const e = map.get(r.date) ?? { date: r.date, OBD: 0, SMS: 0, WhatsApp: 0, Email: 0, Answered: 0, Delivered: 0, Failed: 0, Total: 0 };
    e[r.interface]++;
    e.Total++;
    if (r.status === "Answered") e.Answered++;
    if (r.status === "Delivered") e.Delivered++;
    if (r.status === "Failed") e.Failed++;
    map.set(r.date, e);
  });
  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export function statusMix(rs: Record[]) {
  const m = new Map<string, number>();
  rs.forEach((r) => m.set(r.status, (m.get(r.status) ?? 0) + 1));
  return Array.from(m, ([name, value]) => ({ name, value }));
}

export function campaignSummary(rs: Record[]) {
  const map = new Map<string, Record[]>();
  rs.forEach((r) => {
    const arr = map.get(r.campaign) ?? [];
    arr.push(r);
    map.set(r.campaign, arr);
  });
  return Array.from(map.entries()).map(([campaign, list]) => {
    const obd = list.filter((r) => r.interface === "OBD");
    const sms = list.filter((r) => r.interface === "SMS");
    const answered = obd.filter((r) => r.status === "Answered").length;
    const delivered = sms.filter((r) => r.status === "Delivered").length;
    const failed = list.filter((r) => r.status === "Failed").length;
    const lastDate = list.map((r) => r.date).sort().pop() ?? "";
    const ifaceLabel = obd.length && sms.length ? "OBD+SMS" : obd.length ? "OBD" : "SMS";
    const status = failed > list.length * 0.5 ? "Failed" : answered + delivered >= list.length * 0.9 ? "Completed" : "Running";
    return {
      campaign, interface: ifaceLabel,
      total: list.length, answered, delivered, failed,
      answerRate: obd.length ? (answered / obd.length) * 100 : 0,
      deliveryRate: sms.length ? (delivered / sms.length) * 100 : 0,
      lastDate, status,
      sender: list[0]?.sender ?? "",
      location: list[0]?.location ?? "",
      department: list[0]?.department ?? "",
    };
  }).sort((a, b) => b.total - a.total);
}

export function statusOverTime(rs: Record[]) {
  const map = new Map<string, any>();
  rs.forEach((r) => {
    const e = map.get(r.date) ?? { date: r.date };
    e[r.status] = (e[r.status] ?? 0) + 1;
    map.set(r.date, e);
  });
  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export function locationOverTime(rs: Record[]) {
  const map = new Map<string, any>();
  rs.forEach((r) => {
    const e = map.get(r.date) ?? { date: r.date };
    e[r.location] = (e[r.location] ?? 0) + 1;
    map.set(r.date, e);
  });
  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export function senderPerformance(rs: Record[]) {
  const map = new Map<string, { sender: string; Answered: number; Others: number }>();
  rs.forEach((r) => {
    const e = map.get(r.sender) ?? { sender: r.sender, Answered: 0, Others: 0 };
    if (r.status === "Answered" || r.status === "Delivered") e.Answered++;
    else e.Others++;
    map.set(r.sender, e);
  });
  return Array.from(map.values());
}

export function programmeUsage(rs: Record[]) {
  const map = new Map<string, number>();
  rs.forEach((r) => map.set(r.department, (map.get(r.department) ?? 0) + 1));
  return Array.from(map, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
}

export function programmePerformance(rs: Record[]) {
  const map = new Map<string, { programme: string; Answered: number; Others: number }>();
  rs.forEach((r) => {
    const e = map.get(r.department) ?? { programme: r.department, Answered: 0, Others: 0 };
    if (r.status === "Answered" || r.status === "Delivered") e.Answered++;
    else e.Others++;
    map.set(r.department, e);
  });
  return Array.from(map.values());
}

export function heatmap(rs: Record[]) {
  const dows = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const camps = Array.from(new Set(rs.map((r) => r.campaign))).slice(0, 6);
  return camps.map((c) => {
    const row: any = { campaign: c };
    dows.forEach((d, di) => {
      row[d] = rs.filter((r) => r.campaign === c && (new Date(r.date).getDay() + 6) % 7 === di).length;
    });
    return row;
  });
}

export function ifaceByStatus(rs: Record[]) {
  const statuses = ["Answered", "Delivered", "Failed", "No Answer", "Busy", "Unavailable", "Congestion"];
  return statuses.map((s) => ({
    status: s,
    OBD: rs.filter((r) => r.interface === "OBD" && r.status === s).length,
    SMS: rs.filter((r) => r.interface === "SMS" && r.status === s).length,
  })).filter((r) => r.OBD || r.SMS);
}
