import { useSyncExternalStore } from "react";

/**
 * Manage Campaign dataset.
 *
 * The Create Campaign form and the analytics dataset model *delivery* status,
 * whereas Manage Campaign is an *approval* workflow (pending → approved /
 * rejected). This module owns that workflow with a small external store so the
 * Checker can approve/reject/delete rows and every viewer sees the change.
 */

export type ManageStatus =
  | "PENDING APPROVAL"
  | "APPROVED"
  | "COMPLETED"
  | "REJECTED"
  | "EXPIRED";

export interface ManageCampaign {
  id: string;
  name: string;
  campaignType: string;
  department: string;
  iface: string;
  senderId: string;
  location: string;
  unit: string;
  startDateTime: string;
  createdBy: string;
  status: ManageStatus;
}

function campaignType(iface: string): string {
  switch (iface) {
    case "OBD":
      return "Voice Call";
    case "SMS":
      return "Bulk SMS";
    case "WhatsApp":
      return "WhatsApp";
    case "Email":
      return "Bulk Email";
    default:
      return iface;
  }
}

interface SeedRow {
  name: string;
  department: string;
  iface: string;
  senderId: string;
  location: string;
  unit: string;
  startDateTime: string;
  createdBy: string;
  status: ManageStatus;
}

const SEED: SeedRow[] = [
  { name: "December Distribution Alert", department: "Programme", iface: "SMS", senderId: "WFP SOMALIA", location: "Mogadishu", unit: "Baxnaano", startDateTime: "2026-10-06 09:15", createdBy: "comm", status: "COMPLETED" },
  { name: "Nutrition Screening Reminder", department: "Nutrition", iface: "OBD", senderId: "3100", location: "Baidoa", unit: "VAM", startDateTime: "2026-10-05 14:40", createdBy: "innovii", status: "PENDING APPROVAL" },
  { name: "Cash Transfer Verification", department: "Cash & Voucher", iface: "SMS", senderId: "WFP-CASH", location: "Kismayo", unit: "Relief", startDateTime: "2026-10-05 11:05", createdBy: "comm", status: "APPROVED" },
  { name: "Drought Early Warning", department: "VAM", iface: "OBD", senderId: "WFP-OPS", location: "Garowe", unit: "VAM", startDateTime: "2026-10-04 16:20", createdBy: "innovii", status: "PENDING APPROVAL" },
  { name: "Measles Vaccination Drive", department: "Health", iface: "SMS", senderId: "WFP-NUTR", location: "Hargeisa", unit: "Bulsho", startDateTime: "2026-10-03 08:00", createdBy: "comm", status: "REJECTED" },
  { name: "Food Basket Notification", department: "Relief", iface: "SMS", senderId: "WFP Retailers", location: "Mogadishu", unit: "Relief", startDateTime: "2026-10-02 13:30", createdBy: "innovii", status: "EXPIRED" },
  { name: "Beneficiary PIN Reset", department: "Programme", iface: "OBD", senderId: "3100", location: "Bossaso", unit: "Baxnaano", startDateTime: "2026-10-02 10:10", createdBy: "comm", status: "COMPLETED" },
  { name: "Livelihood Support Survey", department: "Livelihoods", iface: "SMS", senderId: "WFP SOMALIA", location: "Baidoa", unit: "VAM", startDateTime: "2026-10-01 15:45", createdBy: "innovii", status: "PENDING APPROVAL" },
  { name: "Water Point Renovation", department: "WASH", iface: "SMS", senderId: "WFP-CASH", location: "Kismayo", unit: "Relief", startDateTime: "2026-09-30 09:00", createdBy: "comm", status: "APPROVED" },
  { name: "IDP Camp Registration", department: "Protection", iface: "OBD", senderId: "WFP-OPS", location: "Mogadishu", unit: "Bulsho", startDateTime: "2026-09-29 12:25", createdBy: "innovii", status: "COMPLETED" },
  { name: "School Feeding Notice", department: "Education", iface: "SMS", senderId: "WFP-NUTR", location: "Hargeisa", unit: "Baxnaano", startDateTime: "2026-09-28 07:50", createdBy: "comm", status: "REJECTED" },
  { name: "Flood Response Alert", department: "Emergency", iface: "OBD", senderId: "WFP-OPS", location: "Bossaso", unit: "Relief", startDateTime: "2026-09-27 18:05", createdBy: "innovii", status: "EXPIRED" },
  { name: "Market Price Monitoring", department: "VAM", iface: "SMS", senderId: "WFP Retailers", location: "Garowe", unit: "VAM", startDateTime: "2026-09-26 11:35", createdBy: "comm", status: "PENDING APPROVAL" },
  { name: "Gender Inclusion Campaign", department: "Programme", iface: "SMS", senderId: "WFP SOMALIA", location: "Mogadishu", unit: "Bulsho", startDateTime: "2026-09-25 14:00", createdBy: "innovii", status: "COMPLETED" },
];

function makeSeed(): ManageCampaign[] {
  return SEED.map((row, i) => ({
    id: `CMP-${(1001 + i).toString()}`,
    name: row.name,
    campaignType: campaignType(row.iface),
    department: row.department,
    iface: row.iface,
    senderId: row.senderId,
    location: row.location,
    unit: row.unit,
    startDateTime: row.startDateTime,
    createdBy: row.createdBy,
    status: row.status,
  }));
}

let items: ManageCampaign[] = makeSeed();
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getManageCampaigns(): ManageCampaign[] {
  return items;
}

export function useManageCampaigns(): ManageCampaign[] {
  return useSyncExternalStore(subscribe, getManageCampaigns, getManageCampaigns);
}

export function approveCampaign(id: string): void {
  items = items.map((c) => (c.id === id ? { ...c, status: "APPROVED" } : c));
  emit();
}

export function rejectCampaign(id: string): void {
  items = items.map((c) => (c.id === id ? { ...c, status: "REJECTED" } : c));
  emit();
}

export function removeCampaign(id: string): void {
  items = items.filter((c) => c.id !== id);
  emit();
}

/** Recompute the view (used by the auto-refresh countdown). */
export function refreshCampaigns(): void {
  emit();
}

export const MANAGE_STATUSES: ManageStatus[] = [
  "PENDING APPROVAL",
  "APPROVED",
  "COMPLETED",
  "REJECTED",
  "EXPIRED",
];
