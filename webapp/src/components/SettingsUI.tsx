import type { ReactNode } from "react";
import { Loader2, RotateCcw, Save } from "lucide-react";

export const inputCls =
  "w-full h-9 px-3 rounded-lg bg-surface-2 border border-border text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-ring/40";

export const THEAD_CLS = "bg-surface-2 text-[11px] text-slate-600 uppercase tracking-wider";
export const TH_CLS = "text-left px-3 py-2.5 whitespace-nowrap font-semibold";
export const TD_CLS = "px-3 py-2.5 text-slate-800 align-middle";
export const TD_MONO = "px-3 py-2.5 font-mono text-xs text-slate-600 align-middle";

export const IFACE_BADGE: Record<string, string> = {
  OBD: "bg-info/10 text-info",
  SMS: "bg-success/10 text-success",
  WhatsApp: "bg-[#25D366]/10 text-[#25D366]",
  Email: "bg-violet/10 text-violet",
};

export const ROLE_BADGE: Record<string, string> = {
  Superadmin: "bg-brand/10 text-brand",
  "Campaign Manager": "bg-info/10 text-info",
  Checker: "bg-violet/10 text-violet",
  "Report User": "bg-success/10 text-success",
};

export const STATUS_BADGE: Record<string, string> = {
  Active: "bg-success/10 text-success",
  Inactive: "bg-muted text-slate-600",
  Locked: "bg-destructive/10 text-destructive",
};

export function SettingsHeader({
  icon,
  title,
  subtitle,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="h-9 w-9 rounded-xl bg-brand/10 text-brand grid place-items-center shrink-0">{icon}</span>
      <div className="min-w-0">
        <h1 className="text-xl font-bold tracking-tight text-slate-900 leading-tight">{title}</h1>
        <p className="text-xs text-slate-500 mt-0.5 truncate">{subtitle}</p>
      </div>
    </div>
  );
}

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl bg-surface border border-border shadow-sm ${className}`}>{children}</div>
  );
}

export function PanelHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-3">
      <div>
        <h2 className="text-sm font-bold tracking-tight text-slate-900">{title}</h2>
        {subtitle && <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function FormRow({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-end gap-3">{children}</div>;
}

export function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="section-label">{label}</span>
      <div className="mt-1.5">{children}</div>
    </label>
  );
}

export function FormActions({
  onReset,
  onSave,
  saveLabel = "Save",
  saving = false,
  editing = false,
  className = "",
}: {
  onReset: () => void;
  onSave: () => void;
  saveLabel?: string;
  saving?: boolean;
  editing?: boolean;
  className?: string;
}) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <button
        type="button"
        onClick={onReset}
        className="h-9 px-3.5 rounded-lg border border-border text-sm font-medium text-slate-700 inline-flex items-center gap-1.5 hover:bg-accent"
      >
        <RotateCcw className="h-3.5 w-3.5" /> {editing ? "Cancel" : "Reset"}
      </button>
      <button
        type="button"
        onClick={onSave}
        disabled={saving}
        className="h-9 px-4 rounded-lg bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center gap-1.5 hover:opacity-90 shadow-sm shadow-brand/30 disabled:opacity-60"
      >
        {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
        {saveLabel}
      </button>
    </div>
  );
}

export function Badge({ children, tone = "bg-muted text-slate-600" }: { children: ReactNode; tone?: string }) {
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-md text-xs font-semibold ${tone}`}>{children}</span>
  );
}

export function Banner({ tone, children }: { tone: "error" | "success"; children: ReactNode }) {
  const cls =
    tone === "error"
      ? "bg-destructive/10 text-destructive border-destructive/20"
      : "bg-success/10 text-success border-success/20";
  return <div className={`rounded-lg border px-4 py-2 text-sm ${cls}`}>{children}</div>;
}

export function IconAction({
  title,
  onClick,
  tone = "default",
  children,
}: {
  title: string;
  onClick: () => void;
  tone?: "default" | "brand" | "danger" | "warning" | "success";
  children: ReactNode;
}) {
  const tones: Record<string, string> = {
    default: "hover:bg-accent text-slate-500 hover:text-slate-900",
    brand: "hover:bg-brand/10 text-brand",
    danger: "hover:bg-destructive/10 text-destructive",
    warning: "hover:bg-warning/10 text-warning",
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

export function TableState({
  loading,
  error,
  empty,
  colSpan,
}: {
  loading: boolean;
  error: string | null;
  empty: boolean;
  colSpan: number;
}) {
  if (loading) {
    return (
      <tr>
        <td colSpan={colSpan} className="px-3 py-10 text-center text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin inline mr-2" /> Loading…
        </td>
      </tr>
    );
  }
  if (error) {
    return (
      <tr>
        <td colSpan={colSpan} className="px-3 py-10 text-center text-sm text-destructive">{error}</td>
      </tr>
    );
  }
  if (empty) {
    return (
      <tr>
        <td colSpan={colSpan} className="px-3 py-10 text-center text-sm text-slate-500">
          No records yet.
        </td>
      </tr>
    );
  }
  return null;
}
