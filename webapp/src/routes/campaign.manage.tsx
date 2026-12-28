import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useSession, can } from "@/lib/auth";
import {
  useManageCampaigns,
  approveCampaign,
  rejectCampaign,
  removeCampaign,
  refreshCampaigns,
  type ManageCampaign,
  type ManageStatus,
} from "@/lib/manage-campaigns";
import {
  ClipboardList, RefreshCw, Search, RotateCcw, Info, Trash2, X,
  Check, XCircle, ChevronDown,
} from "lucide-react";

export const Route = createFileRoute("/campaign/manage")({ component: ManageCampaignPage });

const REFRESH_SECONDS = 21;

const fieldCls =
  "w-full h-10 px-3 rounded-lg border border-border bg-surface text-sm text-slate-900 outline-none focus:ring-2 focus:ring-ring/40 focus:border-ring";

const HEAD = [
  "ID", "Campaign Name", "Campaign type", "Department", "Interface", "Sender Id",
  "Location", "Unit", "Start Date & Time", "Created By", "Status", "Action",
];

const STATUS_BADGE: Record<ManageStatus, string> = {
  COMPLETED: "bg-success/10 text-success border-success/20",
  REJECTED: "bg-destructive/10 text-destructive border-destructive/20",
  EXPIRED: "bg-destructive/10 text-destructive border-destructive/20",
  "PENDING APPROVAL": "bg-warning/15 text-warning border-warning/25",
  APPROVED: "bg-brand/10 text-brand border-brand/20",
};

const IFACE_BADGE: Record<string, string> = {
  OBD: "bg-info/10 text-info",
  SMS: "bg-success/10 text-success",
  WhatsApp: "bg-[#25D366]/10 text-[#25D366]",
  Email: "bg-violet/10 text-violet",
};

interface Filters {
  department: string;
  location: string;
  unit: string;
  start: string;
  end: string;
}

const EMPTY: Filters = { department: "", location: "", unit: "", start: "", end: "" };

function ManageCampaignPage() {
  return (
    <AppShell>
      <Body />
    </AppShell>
  );
}

function Body() {
  const session = useSession();
  const rows = useManageCampaigns();
  const canApprove = session?.role === "Checker" || session?.role === "Superadmin";

  const [draft, setDraft] = useState<Filters>(EMPTY);
  const [applied, setApplied] = useState<Filters>(EMPTY);
  const [infoId, setInfoId] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(REFRESH_SECONDS);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    timerRef.current = window.setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) {
          refreshCampaigns();
          return REFRESH_SECONDS;
        }
        return c - 1;
      });
    }, 1000);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  const manualRefresh = () => {
    refreshCampaigns();
    setCountdown(REFRESH_SECONDS);
  };

  const set = <K extends keyof Filters>(key: K, value: Filters[K]) =>
    setDraft((f) => ({ ...f, [key]: value }));

  const departments = useMemo(() => Array.from(new Set(rows.map((r) => r.department))).sort(), [rows]);
  const locations = useMemo(() => Array.from(new Set(rows.map((r) => r.location))).sort(), [rows]);
  const units = useMemo(() => Array.from(new Set(rows.map((r) => r.unit))).sort(), [rows]);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (applied.department && r.department !== applied.department) return false;
      if (applied.location && r.location !== applied.location) return false;
      if (applied.unit && r.unit !== applied.unit) return false;
      const day = r.startDateTime.slice(0, 10);
      if (applied.start && day < applied.start) return false;
      if (applied.end && day > applied.end) return false;
      return true;
    });
  }, [rows, applied]);

  const search = () => setApplied(draft);
  const reset = () => {
    setDraft(EMPTY);
    setApplied(EMPTY);
  };

  return (
    <div className="p-4 lg:p-8 max-w-[1600px] mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="h-11 w-11 rounded-xl bg-brand/10 text-brand grid place-items-center">
            <ClipboardList className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Manage Campaign</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Review, filter and action campaign requests across every programme.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 bg-surface border border-border rounded-lg px-3 h-10">
            <span className="h-1.5 w-1.5 rounded-full bg-success animate-pulse" />
            Page will refresh in: <span className="font-semibold text-slate-800 tabular-nums">{countdown}s</span>
          </div>
          <button
            type="button"
            onClick={manualRefresh}
            title="Refresh now"
            className="h-10 px-3.5 rounded-lg border border-border bg-surface text-sm font-medium text-slate-700 inline-flex items-center gap-2 hover:bg-accent"
          >
            <RefreshCw className="h-4 w-4" /> Refresh
          </button>
        </div>
      </div>

      {/* Filter card */}
      <div className="rounded-2xl bg-surface border border-border shadow-sm p-5">
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
          <Field label="Department">
            <Select value={draft.department} onChange={(v) => set("department", v)} placeholder="All departments" options={departments} />
          </Field>
          <Field label="Location">
            <Select value={draft.location} onChange={(v) => set("location", v)} placeholder="All locations" options={locations} />
          </Field>
          <Field label="Unit">
            <Select value={draft.unit} onChange={(v) => set("unit", v)} placeholder="All units" options={units} />
          </Field>
          <Field label="Start Date">
            <input type="date" className={fieldCls} value={draft.start} onChange={(e) => set("start", e.target.value)} />
          </Field>
          <Field label="End Date">
            <input type="date" className={fieldCls} value={draft.end} onChange={(e) => set("end", e.target.value)} />
          </Field>
        </div>
        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={reset}
            className="h-10 px-4 rounded-lg border border-border bg-surface text-sm font-medium text-slate-700 inline-flex items-center gap-2 hover:bg-accent"
          >
            <RotateCcw className="h-4 w-4" /> Reset
          </button>
          <button
            type="button"
            onClick={search}
            className="h-10 px-5 rounded-lg bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center gap-2 hover:opacity-90 shadow-sm shadow-brand/30"
          >
            <Search className="h-4 w-4" /> Search
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-surface border border-border shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3">
          <h2 className="text-base font-bold tracking-tight text-slate-900">Campaign Requests</h2>
          <span className="text-xs text-slate-500">
            {filtered.length.toLocaleString()} campaign{filtered.length === 1 ? "" : "s"}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-2 text-[11px] text-slate-600 uppercase tracking-wider">
              <tr>
                {HEAD.map((h) => (
                  <th key={h} className="text-left px-3 py-2.5 whitespace-nowrap font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <Row
                  key={r.id}
                  row={r}
                  canApprove={canApprove}
                  canDelete={can(session?.role, "campaign:manage")}
                  open={infoId === r.id}
                  onInfo={() => setInfoId((id) => (id === r.id ? null : r.id))}
                />
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={HEAD.length} className="px-3 py-12 text-center text-sm text-slate-500">
                    No campaigns match the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function Row({
  row,
  canApprove,
  canDelete,
  open,
  onInfo,
}: {
  row: ManageCampaign;
  canApprove: boolean;
  canDelete: boolean;
  open: boolean;
  onInfo: () => void;
}) {
  const pending = row.status === "PENDING APPROVAL";
  return (
    <>
      <tr className="border-t border-border hover:bg-surface-2/60">
        <td className="px-3 py-2.5 font-mono text-xs text-slate-500 whitespace-nowrap">{row.id}</td>
        <td className="px-3 py-2.5 font-medium text-slate-900 whitespace-nowrap">{row.name}</td>
        <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">{row.campaignType}</td>
        <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">{row.department}</td>
        <td className="px-3 py-2.5 whitespace-nowrap">
          <span className={`inline-flex px-2 py-0.5 rounded-md text-xs font-semibold ${IFACE_BADGE[row.iface] ?? "bg-muted text-slate-600"}`}>
            {row.iface}
          </span>
        </td>
        <td className="px-3 py-2.5 font-mono text-xs text-slate-800 whitespace-nowrap">{row.senderId}</td>
        <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">{row.location}</td>
        <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">{row.unit}</td>
        <td className="px-3 py-2.5 font-mono text-xs text-slate-600 whitespace-nowrap">{row.startDateTime}</td>
        <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">{row.createdBy}</td>
        <td className="px-3 py-2.5 whitespace-nowrap">
          <span className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-bold tracking-wide ${STATUS_BADGE[row.status]}`}>
            {row.status}
          </span>
        </td>
        <td className="px-3 py-2.5 whitespace-nowrap">
          <div className="flex items-center gap-1">
            {canApprove && pending && (
              <>
                <ActionBtn title="Approve" tone="success" onClick={() => approveCampaign(row.id)}>
                  <Check className="h-4 w-4" />
                </ActionBtn>
                <ActionBtn title="Reject" tone="danger" onClick={() => rejectCampaign(row.id)}>
                  <XCircle className="h-4 w-4" />
                </ActionBtn>
              </>
            )}
            <ActionBtn title="Details" tone="brand" onClick={onInfo}>
              {open ? <X className="h-4 w-4" /> : <Info className="h-4 w-4" />}
            </ActionBtn>
            {canDelete && (
              <ActionBtn
                title="Delete"
                tone="danger"
                onClick={() => {
                  if (window.confirm(`Delete campaign “${row.name}”?`)) removeCampaign(row.id);
                }}
              >
                <Trash2 className="h-4 w-4" />
              </ActionBtn>
            )}
          </div>
        </td>
      </tr>
      {open && (
        <tr className="border-t border-border bg-surface-2/40">
          <td colSpan={HEAD.length} className="px-3 py-3">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
              <Detail label="Campaign Name" value={row.name} />
              <Detail label="Interface" value={row.iface} />
              <Detail label="Sender ID" value={row.senderId} />
              <Detail label="Department" value={row.department} />
              <Detail label="Location" value={row.location} />
              <Detail label="Unit" value={row.unit} />
              <Detail label="Start Date & Time" value={row.startDateTime} />
              <Detail label="Created By" value={row.createdBy} />
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="section-label mb-0.5">{label}</div>
      <div className="text-slate-800">{value}</div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="section-label">{label}</span>
      <div className="mt-1.5">{children}</div>
    </label>
  );
}

function Select({
  value,
  onChange,
  options,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  options: string[];
  placeholder: string;
}) {
  return (
    <div className="relative">
      <select value={value} onChange={(e) => onChange(e.target.value)} className={`${fieldCls} appearance-none pr-8`}>
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o} value={o}>{o}</option>
        ))}
      </select>
      <ChevronDown className="h-4 w-4 absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
    </div>
  );
}

function ActionBtn({
  title,
  tone = "default",
  onClick,
  children,
}: {
  title: string;
  tone?: "default" | "brand" | "danger" | "success";
  onClick: () => void;
  children: React.ReactNode;
}) {
  const tones: Record<string, string> = {
    default: "hover:bg-accent text-slate-500 hover:text-slate-900",
    brand: "hover:bg-brand/10 text-brand",
    danger: "hover:bg-destructive/10 text-destructive",
    success: "hover:bg-success/10 text-success",
  };
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className={`h-7 w-7 grid place-items-center rounded-md transition-colors ${tones[tone]}`}
    >
      {children}
    </button>
  );
}
