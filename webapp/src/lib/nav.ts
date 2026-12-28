import type { ComponentType } from "react";
import { can, type Perm, type Role } from "./auth";
import {
  LayoutDashboard, MessageSquareText, Megaphone, FileSpreadsheet, Mail,
  Settings, BarChart3, PhoneOutgoing, ScrollText, TrendingUp,
  Receipt, ClipboardList, Building2, Layers, AtSign, Users, Music2,
} from "lucide-react";

export type Icon = ComponentType<{ className?: string }>;

export interface NavLeaf {
  to: string;
  label: string;
  icon: Icon;
  perm?: Perm;
}

export interface NavGroup {
  label: string;
  icon: Icon;
  /**
   * When true and only one child survives role filtering, the group is rendered
   * as a direct link (using the group label) instead of an expandable section.
   * This is what turns the Checker's "Campaign" group into a single link to
   * `/campaign/manage` and "Survey" into a link to `/survey`.
   */
  collapseWhenSingle?: boolean;
  children: NavLeaf[];
}

export type NavNode = NavLeaf | NavGroup;

export interface ResolvedNode {
  to?: string;
  label: string;
  icon: Icon;
  children?: NavLeaf[];
}

export const NAV: NavNode[] = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, perm: "dashboard" },
  {
    label: "Campaign",
    icon: Megaphone,
    collapseWhenSingle: true,
    children: [
      { to: "/create-campaign", label: "Create Campaign", icon: Megaphone, perm: "campaign:create" },
      { to: "/campaign/manage", label: "Manage Campaign", icon: ClipboardList, perm: "campaign:manage" },
    ],
  },
  {
    label: "Survey",
    icon: MessageSquareText,
    collapseWhenSingle: true,
    children: [
      { to: "/m-survey", label: "Create Survey", icon: MessageSquareText, perm: "survey:create" },
      { to: "/survey", label: "Manage Surveys", icon: BarChart3, perm: "survey:view" },
    ],
  },
  { to: "/m-survey-reports", label: "M-Survey Reports", icon: BarChart3, perm: "reports:survey" },
  { to: "/crbt", label: "CRBT", icon: Music2, perm: "crbt" },
  { to: "/verified-caller-id", label: "Verified Caller ID", icon: PhoneOutgoing, perm: "caller-id" },
  { to: "/bulk-email", label: "Bulk Email", icon: Mail, perm: "bulk-email" },
  {
    label: "Reports",
    icon: FileSpreadsheet,
    children: [
      { to: "/reports/campaign", label: "Campaign Reports", icon: FileSpreadsheet, perm: "reports:campaign" },
      { to: "/reports/records", label: "All Records", icon: ClipboardList, perm: "reports:records" },
      { to: "/m-survey-reports", label: "Survey Reports", icon: BarChart3, perm: "reports:survey" },
      { to: "/key-statistics", label: "Key Statistics", icon: TrendingUp, perm: "reports:key-stats" },
    ],
  },
  {
    label: "Billing",
    icon: Receipt,
    children: [
      { to: "/billing", label: "Billing", icon: Receipt, perm: "billing" },
      { to: "/purchase-order", label: "Purchase Order", icon: ClipboardList, perm: "billing" },
    ],
  },
  { to: "/activity-logs", label: "Activity Logs", icon: ScrollText, perm: "activity-logs" },
  {
    label: "Settings",
    icon: Settings,
    children: [
      { to: "/settings/departments", label: "Departments", icon: Building2, perm: "settings:departments" },
      { to: "/settings/units", label: "Units", icon: Layers, perm: "settings:units" },
      { to: "/settings/sender-ids", label: "Sender ID Configuration", icon: AtSign, perm: "settings:sender-ids" },
      { to: "/settings/users", label: "User Administration", icon: Users, perm: "settings:users" },
    ],
  },
];

/** Filter the static nav tree down to what a role is allowed to see. */
export function buildNav(role: Role | undefined): ResolvedNode[] {
  const out: ResolvedNode[] = [];
  for (const node of NAV) {
    if ("children" in node) {
      const children = node.children.filter((c) => !c.perm || can(role, c.perm));
      if (children.length === 0) continue;
      if (node.collapseWhenSingle && children.length === 1) {
        out.push({ to: children[0].to, label: node.label, icon: node.icon });
      } else {
        out.push({ label: node.label, icon: node.icon, children });
      }
    } else if (!node.perm || can(role, node.perm)) {
      out.push({ to: node.to, label: node.label, icon: node.icon });
    }
  }
  return out;
}
