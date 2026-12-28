import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { records } from "@/lib/telecom-data";
import { downloadCSV, toCSV } from "@/lib/csv";
import {
  Search, FileDown, RotateCcw, FileSpreadsheet,
  ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight,
} from "lucide-react";

export const Route = createFileRoute("/reports/campaign")({ component: CampaignReportsPage });

const INTERFACES = ["OBD", "SMS", "WhatsApp", "Email"] as const;

const COLUMNS = [
  "ID",
  "Campaign Name",
  "Campaign type",
  "Interface",
  "Sender Id",
  "Location",
  "Unit",
  "Campaign Date time",
  "Last Retry date",
  "Delivery Date",
  "Mobile Number",
  "Delivery status",
] as const;

const PAGE_SIZE = 10;

const fieldCls =
  "w-full h-11 px-3.5 rounded-lg border border-border bg-surface text-sm text-slate-900 outline-none focus:ring-2 focus:ring-ring/40 focus:border-ring";
const selectCls = `${fieldCls} appearance-none font-medium pr-8`;

interface ReportRow {
  id: string;
  campaign: string;
  campaignType: string;
  iface: string;
  sender: string;
  location: string;
  unit: string;
  campaignDateTime: string;
  lastRetry: string;
  deliveryDate: string;
  mobile: string;
  status: string;
  date: string;
}

interface Filters {
  from: string;
  till: string;
  mobile: string;
  department: string;
  iface: string;
  sender: string;
  location: string;
  unit: string;
}

const EMPTY_FILTERS: Filters = {
  from: "",
  till: "",
  mobile: "",
  department: "",
  iface: "",
  sender: "",
  location: "",
  unit: "",
};

function timeFor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) h = (h * 31 + seed.charCodeAt(i)) % 9973;
  const hh = 7 + (h % 12);
  const mm = (h * 7) % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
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

const unique = (values: string[]) => Array.from(new Set(values.filter(Boolean))).sort();

function toRows(): ReportRow[] {
  return records.map((r) => {
    const time = timeFor(r.id);
    const terminal = r.status === "Delivered" || r.status === "Answered";
    const retried =
      r.status === "Failed" ||
      r.status === "No Answer" ||
      r.status === "Busy" ||
      r.status === "Unavailable" ||
      r.status === "Congestion";
    return {
      id: r.id,
      campaign: r.campaign,
      campaignType: campaignType(r.interface),
      iface: r.interface,
      sender: r.sender,
      location: r.location,
      unit: r.department,
      campaignDateTime: `${r.date} ${time}`,
      lastRetry: retried ? `${addDays(r.date, 1)} ${time}` : "—",
      deliveryDate: terminal ? `${r.date} ${time}` : "—",
      mobile: r.mobile,
      status: r.status,
      date: r.date,
    };
  });
}

function CampaignReportsPage() {
  const rows = useMemo(() => toRows(), []);
  const [draft, setDraft] = useState<Filters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<Filters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);

  const set =
    <K extends keyof Filters>(key: K, value: Filters[K]) =>
      setDraft((f) => ({ ...f, [key]: value }));

  const departmentOptions = useMemo(() => unique(rows.map((r) => r.unit)), [rows]);
  const interfaceOptions = useMemo(() => unique(rows.map((r) => r.iface)), [rows]);
  const locationOptions = useMemo(() => unique(rows.map((r) => r.location)), [rows]);
  const unitOptions = useMemo(() => unique(rows.map((r) => r.unit)), [rows]);

  // Sender IDs are context-aware: narrow them by the interface chosen above.
  const senderOptions = useMemo(() => {
    const source = draft.iface ? rows.filter((r) => r.iface === draft.iface) : rows;
    return unique(source.map((r) => r.sender));
  }, [rows, draft.iface]);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (applied.from && r.date < applied.from) return false;
      if (applied.till && r.date > applied.till) return false;
      if (applied.mobile && !r.mobile.includes(applied.mobile.replace(/\s+/g, ""))) return false;
      if (applied.department && r.unit !== applied.department) return false;
      if (applied.iface && r.iface !== applied.iface) return false;
      if (applied.sender && r.sender !== applied.sender) return false;
      if (applied.location && r.location !== applied.location) return false;
      if (applied.unit && r.unit !== applied.unit) return false;
      return true;
    });
  }, [rows, applied]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const search = () => {
    setApplied(draft);
    setPage(1);
  };
  const reset = () => {
    setDraft(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
    setPage(1);
  };
  const goTo = (p: number) => setPage(Math.min(Math.max(1, p), totalPages));

  const exportCsv = () => {
    const csv = toCSV(
      filtered.map((r) => ({
        ID: r.id,
        "Campaign Name": r.campaign,
        "Campaign type": r.campaignType,
        Interface: r.iface,
        "Sender Id": r.sender,
        Location: r.location,
        Unit: r.unit,
        "Campaign Date time": r.campaignDateTime,
        "Last Retry date": r.lastRetry,
        "Delivery Date": r.deliveryDate,
        "Mobile Number": r.mobile,
        "Delivery status": r.status,
      })),
    );
    downloadCSV(`campaign-reports-${new Date().toISOString().slice(0, 10)}.csv`, csv);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 flex items-center gap-3">
          <span className="h-10 w-10 rounded-xl bg-brand/10 text-brand grid place-items-center">
            <FileSpreadsheet className="h-5 w-5" />
          </span>
          Campaign Reports
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Filter, review and export campaign delivery records across every interface.
        </p>
      </div>

      {/* Comprehensive filter card */}
      <div className="rounded-2xl bg-surface border border-border shadow-sm p-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FilterField label="From Date">
            <input type="date" className={fieldCls} value={draft.from} onChange={(e) => set("from", e.target.value)} />
          </FilterField>
          <FilterField label="Till Date">
            <input type="date" className={fieldCls} value={draft.till} onChange={(e) => set("till", e.target.value)} />
          </FilterField>
          <FilterField label="Mobile Number">
            <input type="text" inputMode="tel" placeholder="e.g. +252612345678" className={fieldCls} value={draft.mobile} onChange={(e) => set("mobile", e.target.value)} />
          </FilterField>

          <FilterField label="Department">
            <select className={selectCls} value={draft.department} onChange={(e) => set("department", e.target.value)}>
              <option value="">All departments</option>
              {departmentOptions.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </FilterField>
          <FilterField label="Interface Name">
            <select className={selectCls} value={draft.iface} onChange={(e) => set("iface", e.target.value)}>
              <option value="">All interfaces</option>
              {(interfaceOptions.length ? interfaceOptions : [...INTERFACES]).map((i) => <option key={i} value={i}>{i}</option>)}
            </select>
          </FilterField>
          <FilterField label="Sender ID">
            <select className={selectCls} value={draft.sender} onChange={(e) => set("sender", e.target.value)}>
              <option value="">All sender IDs</option>
              {senderOptions.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </FilterField>

          <FilterField label="Location">
            <select className={selectCls} value={draft.location} onChange={(e) => set("location", e.target.value)}>
              <option value="">All locations</option>
              {locationOptions.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </FilterField>
          <FilterField label="Unit">
            <select className={selectCls} value={draft.unit} onChange={(e) => set("unit", e.target.value)}>
              <option value="">All units</option>
              {unitOptions.map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          </FilterField>
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={search}
              className="h-11 flex-1 rounded-lg bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 shadow-sm shadow-brand/30"
            >
              <Search className="h-4 w-4" /> Search
            </button>
            <button
              type="button"
              onClick={reset}
              className="h-11 px-4 rounded-lg border border-border bg-surface text-sm font-medium text-slate-700 inline-flex items-center justify-center gap-2 hover:bg-accent"
            >
              <RotateCcw className="h-4 w-4" /> Reset
            </button>
          </div>
        </div>
      </div>

      {/* Detailed campaign reports table */}
      <div className="rounded-2xl bg-surface border border-border shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold tracking-tight text-slate-900">Detailed Campaign Reports</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {filtered.length.toLocaleString()} record{filtered.length === 1 ? "" : "s"}
            </p>
          </div>
          <button
            type="button"
            onClick={exportCsv}
            title="Export CSV"
            aria-label="Export CSV"
            className="h-9 w-9 grid place-items-center rounded-lg border border-border text-slate-600 hover:bg-accent"
          >
            <FileDown className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-2 text-[11px] text-slate-600 uppercase tracking-wider">
              <tr>
                {COLUMNS.map((h) => (
                  <th key={h} className="text-left px-3 py-2.5 whitespace-nowrap font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pageRows.map((r) => (
                <tr key={r.id} className="border-t border-border hover:bg-surface-2/60">
                  <td className="px-3 py-2.5 font-mono text-xs text-slate-600 whitespace-nowrap">{r.id}</td>
                  <td className="px-3 py-2.5 font-medium text-slate-900 whitespace-nowrap">{r.campaign}</td>
                  <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">{r.campaignType}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap"><IfaceBadge iface={r.iface} /></td>
                  <td className="px-3 py-2.5 font-mono text-xs text-slate-800 whitespace-nowrap">{r.sender}</td>
                  <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">{r.location}</td>
                  <td className="px-3 py-2.5 text-slate-700 whitespace-nowrap">{r.unit}</td>
                  <td className="px-3 py-2.5 font-mono text-xs text-slate-600 whitespace-nowrap">{r.campaignDateTime}</td>
                  <td className="px-3 py-2.5 font-mono text-xs text-slate-600 whitespace-nowrap">{r.lastRetry}</td>
                  <td className="px-3 py-2.5 font-mono text-xs text-slate-600 whitespace-nowrap">{r.deliveryDate}</td>
                  <td className="px-3 py-2.5 font-mono text-xs text-slate-800 whitespace-nowrap">{r.mobile}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap"><DeliveryBadge status={r.status} /></td>
                </tr>
              ))}
              {pageRows.length === 0 && (
                <tr>
                  <td colSpan={COLUMNS.length} className="px-3 py-12 text-center text-sm text-slate-500">
                    No records match the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-5 py-3 border-t border-border flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            Showing {pageRows.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0}
            –{Math.min(currentPage * PAGE_SIZE, filtered.length)} of {filtered.length.toLocaleString()}
          </div>
          <div className="flex items-center gap-1">
            <PgButton title="First page" disabled={currentPage === 1} onClick={() => goTo(1)}>
              <ChevronsLeft className="h-4 w-4" />
            </PgButton>
            <PgButton title="Previous page" disabled={currentPage === 1} onClick={() => goTo(currentPage - 1)}>
              <ChevronLeft className="h-4 w-4" />
            </PgButton>
            <span className="h-9 min-w-9 px-3 grid place-items-center rounded-lg bg-brand text-brand-foreground text-sm font-semibold tabular-nums">
              {currentPage}
            </span>
            <PgButton title="Next page" disabled={currentPage === totalPages} onClick={() => goTo(currentPage + 1)}>
              <ChevronRight className="h-4 w-4" />
            </PgButton>
            <PgButton title="Last page" disabled={currentPage === totalPages} onClick={() => goTo(totalPages)}>
              <ChevronsRight className="h-4 w-4" />
            </PgButton>
          </div>
        </div>
      </div>
    </div>
  );
}

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="section-label">{label}</span>
      <div className="mt-1.5">{children}</div>
    </label>
  );
}

function PgButton({
  title,
  disabled,
  onClick,
  children,
}: {
  title: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      className="h-9 w-9 grid place-items-center rounded-lg border border-border text-slate-600 hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed"
    >
      {children}
    </button>
  );
}

function IfaceBadge({ iface }: { iface: string }) {
  const map: Record<string, string> = {
    OBD: "bg-info/10 text-info",
    SMS: "bg-success/10 text-success",
    WhatsApp: "bg-[#25D366]/10 text-[#25D366]",
    Email: "bg-violet/10 text-violet",
  };
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-md text-xs font-semibold ${map[iface] ?? "bg-muted text-slate-600"}`}>
      {iface}
    </span>
  );
}

function DeliveryBadge({ status }: { status: string }) {
  const upper = status.toUpperCase();
  const map: Record<string, string> = {
    DELIVERED: "bg-success text-white",
    ANSWERED: "bg-brand text-brand-foreground",
    FAILED: "bg-destructive text-white",
    "NO ANSWER": "bg-warning/15 text-warning",
    BUSY: "bg-violet/15 text-violet",
    UNAVAILABLE: "bg-info/15 text-info",
    CONGESTION: "bg-pink/15 text-pink",
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold tracking-wide ${map[upper] ?? "bg-muted text-slate-600"}`}>
      {upper}
    </span>
  );
}
