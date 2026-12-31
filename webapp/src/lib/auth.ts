import { useSyncExternalStore } from "react";

/**
 * Role-Based Access Control for UCP WFP.
 *
 * The active session is persisted to localStorage and mirrored in a tiny
 * external store so both React components (via `useSession`) and the router's
 * synchronous `beforeLoad` guards (via `getSession`) observe the same value.
 */

export type Role = "Superadmin" | "Campaign Manager" | "Checker" | "Report User";

export interface Session {
  username: string;
  role: Role;
  email?: string;
  department?: string;
}

export type Perm =
  | "dashboard"
  | "campaign:create"
  | "campaign:manage"
  | "survey:create"
  | "survey:view"
  | "reports:campaign"
  | "reports:records"
  | "reports:survey"
  | "reports:key-stats"
  | "crbt"
  | "caller-id"
  | "bulk-email"
  | "billing"
  | "activity-logs"
  | "settings:departments"
  | "settings:units"
  | "settings:sender-ids"
  | "settings:users"
  | "settings:departments:edit"
  | "settings:units:edit"
  | "settings:sender-ids:edit"
  | "settings:users:edit";

const ALL_PERMS: Perm[] = [
  "dashboard",
  "campaign:create",
  "campaign:manage",
  "survey:create",
  "survey:view",
  "reports:campaign",
  "reports:records",
  "reports:survey",
  "reports:key-stats",
  "crbt",
  "caller-id",
  "bulk-email",
  "billing",
  "activity-logs",
  "settings:departments",
  "settings:units",
  "settings:sender-ids",
  "settings:users",
  "settings:departments:edit",
  "settings:units:edit",
  "settings:sender-ids:edit",
  "settings:users:edit",
];

/**
 * Permission matrix.
 *  - Superadmin       → everything.
 *  - Campaign Manager → Dashboard, Campaign (create + manage), Survey, Reports
 *                       and Settings *except* Sender ID + User Administration.
 *  - Checker          → Manage Campaign (approvals), Manage Surveys, read-only Units.
 *  - Report User      → Dashboard + Reports only.
 */
const ROLE_PERMS: Record<Role, Perm[]> = {
  Superadmin: ALL_PERMS,
  "Campaign Manager": [
    "dashboard",
    "campaign:create",
    "campaign:manage",
    "survey:create",
    "survey:view",
    "reports:campaign",
    "reports:records",
    "reports:survey",
    "reports:key-stats",
    "crbt",
    "settings:departments",
    "settings:units",
    "settings:departments:edit",
    "settings:units:edit",
  ],
  Checker: ["campaign:manage", "survey:view", "settings:units"],
  "Report User": [
    "dashboard",
    "reports:campaign",
    "reports:records",
    "reports:survey",
    "reports:key-stats",
  ],
};

export const ROLE_LABELS: Record<Role, string> = {
  Superadmin: "Superadmin",
  "Campaign Manager": "Campaign Manager",
  Checker: "Checker",
  "Report User": "Report User",
};

export function can(role: Role | undefined | null, perm: Perm): boolean {
  if (!role) return false;
  return ROLE_PERMS[role]?.includes(perm) ?? false;
}

/** Landing route for a role once authenticated. */
export function homeFor(role: Role | undefined | null): string {
  return role === "Checker" ? "/campaign/manage" : "/";
}

/** Maps an app pathname to the permission required to view it. */
export function permForPath(pathname: string): Perm | null {
  const p = pathname.replace(/\/+$/, "") || "/";
  switch (p) {
    case "/":
      return "dashboard";
    case "/create-campaign":
      return "campaign:create";
    case "/campaign/manage":
      return "campaign:manage";
    case "/m-survey":
      return "survey:create";
    case "/survey":
      return "survey:view";
    case "/m-survey-reports":
      return "reports:survey";
    case "/key-statistics":
      return "reports:key-stats";
    case "/crbt":
      return "crbt";
    case "/verified-caller-id":
    case "/verified-caller-id/register":
      return "caller-id";
    case "/bulk-email":
      return "bulk-email";
    case "/billing":
    case "/purchase-order":
      return "billing";
    case "/activity-logs":
      return "activity-logs";
    case "/settings/departments":
      return "settings:departments";
    case "/settings/units":
      return "settings:units";
    case "/settings/sender-ids":
      return "settings:sender-ids";
    case "/settings/users":
      return "settings:users";
    default:
      if (p.startsWith("/reports/campaign")) return "reports:campaign";
      if (p.startsWith("/reports/records")) return "reports:records";
      if (p.startsWith("/reports")) return "reports:campaign";
      return null;
  }
}

// ---------------------------------------------------------------------------
// External session store
// ---------------------------------------------------------------------------
const STORAGE_KEY = "ucp.auth.session";

function read(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

let session: Session | null = read();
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

function persist() {
  try {
    if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable — session stays in memory only */
  }
  emit();
}

export function getSession(): Session | null {
  return session;
}

export function setSession(next: Session | null): void {
  session = next;
  persist();
}

export function logout(): void {
  setSession(null);
}

export function useSession(): Session | null {
  return useSyncExternalStore(subscribe, getSession, getSession);
}

/** Authenticate against the backend and persist the session. */
export async function login(username: string, password: string): Promise<Session> {
  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) {
    let detail = "Invalid username or password";
    try {
      const body = (await res.json()) as { detail?: unknown };
      if (typeof body.detail === "string") detail = body.detail;
    } catch {
      /* keep default */
    }
    throw new Error(detail);
  }
  const data = (await res.json()) as {
    username: string;
    role: Role;
    user?: { email?: string; department?: string };
  };
  const next: Session = {
    username: data.username,
    role: data.role,
    email: data.user?.email,
    department: data.user?.department,
  };
  setSession(next);
  return next;
}

export interface DemoAccount {
  role: Role;
  label: string;
  username: string;
  password: string;
  blurb: string;
}

/** One-click demo accounts used by the login screen. */
export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    role: "Superadmin",
    label: "Superadmin",
    username: "innoviiadmin",
    password: "changeme",
    blurb: "Full, unrestricted access",
  },
  {
    role: "Campaign Manager",
    label: "Campaign Manager",
    username: "comm",
    password: "changeme",
    blurb: "Campaigns, surveys & reports",
  },
  {
    role: "Checker",
    label: "Checker",
    username: "CHECKER2",
    password: "changeme",
    blurb: "Approvals & read-only units",
  },
  {
    role: "Report User",
    label: "Report User",
    username: "report",
    password: "changeme",
    blurb: "Dashboard & reports only",
  },
];
