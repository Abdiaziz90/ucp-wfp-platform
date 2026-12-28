import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

export const INTERFACES = ["OBD", "SMS", "WhatsApp", "Email"] as const;
export const USER_ROLES = ["Superadmin", "Campaign Manager", "Checker", "Report User"] as const;
export const UNIT_STATUSES = ["Active", "Inactive"] as const;
export const USER_STATUSES = ["Active", "Locked"] as const;

export type Interface = (typeof INTERFACES)[number];
export type UserRole = (typeof USER_ROLES)[number];
export type UnitStatus = (typeof UNIT_STATUSES)[number];
export type UserStatus = (typeof USER_STATUSES)[number];

export interface Department {
  id: number;
  name: string;
  senderIds: string[];
}

export interface Unit {
  id: number;
  name: string;
  status: UnitStatus;
  description: string;
  availableSms: number;
  availableObd: number;
  availableWhatsapp: number;
  availableEmail: number;
}

export interface SenderId {
  id: number;
  interfaceName: Interface;
  sender: string;
}

export interface SettingsUser {
  id: number;
  username: string;
  role: UserRole;
  department: string;
  email: string;
  phone: string;
  status: UserStatus;
}

const BASE = "/api/settings";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { detail?: unknown };
      if (typeof body.detail === "string") detail = body.detail;
      else if (Array.isArray(body.detail) && body.detail[0]?.msg) detail = body.detail[0].msg;
    } catch {
      /* keep default detail */
    }
    throw new Error(detail);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

interface Crud<T> {
  list: () => Promise<T[]>;
  create: (data: Partial<T>) => Promise<T>;
  update: (id: number, data: Partial<T>) => Promise<T>;
  remove: (id: number) => Promise<{ status: string; detail: string }>;
}

function crud<T extends { id: number }>(path: string): Crud<T> {
  return {
    list: () => request<T[]>(path),
    create: (data) => request<T>(path, { method: "POST", body: JSON.stringify(data) }),
    update: (id, data) => request<T>(`${path}/${id}`, { method: "PUT", body: JSON.stringify(data) }),
    remove: (id) => request<{ status: string; detail: string }>(`${path}/${id}`, { method: "DELETE" }),
  };
}

export const departmentsApi = crud<Department>("/departments");
export const unitsApi = crud<Unit>("/units");
export const senderIdsApi = crud<SenderId>("/sender-ids");
export const usersApi = {
  ...crud<SettingsUser>("/users"),
  toggleLock: (id: number) =>
    request<SettingsUser>(`/users/${id}/toggle-lock`, { method: "POST" }),
};

export function useCollection<T extends { id: number }>(api: { list: () => Promise<T[]> }) {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      setItems(await api.list());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { items, loading, error, reload };
}

// ---------------------------------------------------------------------------
// Shared, live Sender ID store
// ---------------------------------------------------------------------------
// Sender IDs are owned by the backend (`/api/settings/sender-ids`) so that any
// Sender ID added under Settings → Sender ID Configuration is immediately
// visible to every campaign/survey form. This module keeps a single in-memory
// snapshot plus a subscription so mounted forms re-render the moment the
// backend list changes — no page refresh required.
let senderIdCache: SenderId[] = [];
let senderIdsLoaded = false;
let senderIdsInflight: Promise<void> | null = null;
const senderIdListeners = new Set<() => void>();

function emitSenderIds() {
  for (const listener of senderIdListeners) listener();
}

function subscribeSenderIds(listener: () => void) {
  senderIdListeners.add(listener);
  return () => {
    senderIdListeners.delete(listener);
  };
}

/** Fetch the latest Sender IDs from the backend into the shared snapshot. */
export function loadSenderIds(): Promise<void> {
  if (!senderIdsInflight) {
    senderIdsInflight = senderIdsApi
      .list()
      .then((list) => {
        senderIdCache = list;
        senderIdsLoaded = true;
        emitSenderIds();
      })
      .catch((error) => {
        console.error("[UCP] Failed to load sender IDs:", error);
      })
      .finally(() => {
        senderIdsInflight = null;
      });
  }
  return senderIdsInflight;
}

/** Force a refresh — call after a Sender ID is created, updated or deleted. */
export function invalidateSenderIds(): void {
  senderIdsLoaded = false;
  void loadSenderIds();
}

/** Subscribe to the shared, backend-synchronised Sender ID list. */
export function useSenderIds(): SenderId[] {
  const snapshot = useSyncExternalStore(
    subscribeSenderIds,
    () => senderIdCache,
    () => senderIdCache,
  );
  useEffect(() => {
    if (!senderIdsLoaded) void loadSenderIds();
  }, []);
  return snapshot;
}

/**
 * Sender IDs configured for a given campaign interface. IVR uses the voice
 * (OBD) channel senders because it is a voice interface.
 */
export function sendersForInterface(senderIds: SenderId[], iface: string): SenderId[] {
  const target = iface === "IVR" ? "OBD" : iface;
  return senderIds.filter((s) => s.interfaceName === target);
}
