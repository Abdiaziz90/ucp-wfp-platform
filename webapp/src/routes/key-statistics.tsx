import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { records, type Record as CampaignRecord, type Status } from "@/lib/telecom-data";
import { downloadCSV, toCSV } from "@/lib/csv";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from "recharts";
import {
  Activity, Download, FileDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight,
  CheckCircle2, XCircle, Loader2,
} from "lucide-react";

export const Route = createFileRoute("/key-statistics")({ component: KeyStatistics });

function KeyStatistics() { return <AppShell><Body /></AppShell>; }

const ALL_DEPARTMENTS = "All Departments";
const ALL_CAMPAIGNS = "All Campaigns";
const PAGE_SIZE = 8;

const COLUMNS = [
  "ID", "Campaign Name", "Interface", "Sender Id", "Location",
  "Campaign Date time", "Delivery Date", "Mobile Number", "Delivery status",
] as const;

type DeliveryStatus = "DELIVERED" | "FAILED" | "RUNNING";

const DELIVERY_META: Record<DeliveryStatus, { color: string; badge: string; icon: ReactNode }> = {
  DELIVERED: { color: "var(--success)", badge: "bg-success/10 text-success border-success/20", icon: <CheckCircle2 className="h-3 w-3" /> },
  FAILED: { color: "var(--destructive)", badge: "bg-destructive/10 text-destructive border-destructive/20", icon: <XCircle className="h-3 w-3" /> },
  RUNNING: { color: "var(--brand)", badge: "bg-brand/10 text-brand border-brand/20", icon: <Loader2 className="h-3 w-3" /> },
};

const IFACE_BADGE: Record<string, string> = {
  OBD: "bg-info/10 text-info",
  SMS: "bg-success/10 text-success",
  WhatsApp: "bg-[#25D366]/10 text-[#25D366]",
  Email: "bg-violet/10 text-violet",
};

const tooltipStyle = {
  background: "var(--surface)", border: "1px solid var(--border)",
  borderRadius: 8, fontSize: 12, color: "var(--foreground)",
};

function deliveryStatusOf(status: Status): DeliveryStatus {
  if (status === "Delivered" || status === "Answered") return "DELIVERED";
  if (status === "Failed") return "FAILED";
  return "RUNNING";
}

function seedInt(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function fmtClock(minutes: number): string {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

interface ReportRow {
  id: string;
  campaign: string;
  interface: string;
  sender: string;
  location: string;
  campaignDateTime: string;
  deliveryDateTime: string;
  mobile: string;
  status: DeliveryStatus;
}

function toRow(r: CampaignRecord): ReportRow {
  const startMinutes = 6 * 60 + (seedInt(r.id) % (13 * 60));
  const deliveryMinutes = startMinutes + 2 + (seedInt(r.id + "delivery") % 180);
  return {
    id: r.id,
    campaign: r.campaign,
    interface: r.interface,
    sender: r.sender,
    location: r.location,
    campaignDateTime: `${r.date} ${fmtClock(startMinutes)}`,
    deliveryDateTime: `${r.date} ${fmtClock(deliveryMinutes)}`,
    mobile: r.mobile,
    status: deliveryStatusOf(r.status),
  };
}

function pageWindow(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const out: (number | "…")[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) out.push("…");
  for (let i = start; i <= end; i++) out.push(i);
  if (end < total - 1) out.push("…");
  out.push(total);
  return out;
}

function Body() {
  const [department, setDepartment] = useState(ALL_DEPARTMENTS);
  const [campaign, setCampaign] = useState(ALL_CAMPAIGNS);
  const [page, setPage] = useState(1);

  const departments = useMemo(
    () => [ALL_DEPARTMENTS, ...Array.from(new Set(records.map((r) => r.department))).sort()],
    [],
  );
  const campaigns = useMemo(
    () => [ALL_CAMPAIGNS, ...Array.from(new Set(records.map((r) => r.campaign))).sort()],
    [],
  );

  const rows = useMemo(
    () => records
      .filter((r) =>
        (department === ALL_DEPARTMENTS || r.department === department) &&
        (campaign === ALL_CAMPAIGNS || r.campaign === campaign))
      .map(toRow),
    [department, campaign],
  );

  const breakdown = useMemo(() => {
    const counts: Record<DeliveryStatus, number> = { DELIVERED: 0, FAILED: 0, RUNNING: 0 };
    rows.forEach((r) => { counts[r.status]++; });
    const total = rows.length;
    return (Object.keys(counts) as DeliveryStatus[]).map((status) => ({
      status,
      value: counts[status],
      pct: total ? (counts[status] / total) * 100 : 0,
    }));
  }, [rows]);

  const deliveredPct = breakdown.find((b) => b.status === "DELIVERED")?.pct ?? 0;
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIdx = (currentPage - 1) * PAGE_SIZE;
  const pageRows = rows.slice(startIdx, startIdx + PAGE_SIZE);

  const downloadBreakdown = () => {
    downloadCSV(
      `delivery-percentile-${new Date().toISOString().slice(0, 10)}.csv`,
      toCSV(breakdown.map((b) => ({ Status: b.status, Count: b.value, Percent: `${b.pct.toFixed(1)}%` }))),
    );
  };

  const downloadReports = () => {
    downloadCSV(
      `detailed-reports-${new Date().toISOString().slice(0, 10)}.csv`,
      toCSV(rows.map((r) => ({
        ID: r.id, "Campaign Name": r.campaign, Interface: r.interface, "Sender Id": r.sender,
        Location: r.location, "Campaign Date time": r.campaignDateTime, "Delivery Date": r.deliveryDateTime,
        "Mobile Number": r.mobile, "Delivery status": r.status,
      }))),
    );
  };

  return (
    <div className="p-4 lg:p-8 max-w-[1600px] mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
          <span className="h-10 w-10 rounded-xl bg-brand/10 text-brand grid place-items-center"><Activity className="h-5 w-5" /></span>
          Key Statistics
        </h1>
        <p className="text-sm text-muted-foreground mt-1">Targeted campaign delivery report · filter by department and campaign to drill into results.</p>
      </div>

      <div className="rounded-2xl bg-surface border border-border shadow-sm p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="section-label">Department</span>
            <select
              value={department}
              onChange={(e) => { setDepartment(e.target.value); setPage(1); }}
              className="mt-2 w-full h-10 px-3 rounded-lg bg-surface-2 border border-border text-sm outline-none focus:ring-2 focus:ring-ring/40"
            >
              {departments.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="section-label">Campaign / Survey Name</span>
            <select
              value={campaign}
              onChange={(e) => { setCampaign(e.target.value); setPage(1); }}
              className="mt-2 w-full h-10 px-3 rounded-lg bg-surface-2 border border-border text-sm outline-none focus:ring-2 focus:ring-ring/40"
            >
              {campaigns.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
        </div>
        <div className="mt-3 text-xs text-muted-foreground">
          {rows.length.toLocaleString()} record{rows.length === 1 ? "" : "s"} match the current filters.
        </div>
      </div>

      <div className="rounded-2xl bg-surface border border-border shadow-sm">
        <div className="px-6 py-5 border-b border-border flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight">Delivery Percentile</h2>
            <p className="text-xs text-muted-foreground mt-0.5">Share of records by final delivery outcome.</p>
          </div>
          <button
            onClick={downloadBreakdown}
            title="Download breakdown"
            aria-label="Download delivery breakdown"
            className="h-9 w-9 grid place-items-center rounded-lg border border-border hover:bg-accent"
          >
            <Download className="h-4 w-4" />
          </button>
        </div>
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          <div className="relative h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={breakdown}
                  dataKey="value"
                  nameKey="status"
                  innerRadius={78}
                  outerRadius={112}
                  paddingAngle={2}
                  startAngle={90}
                  endAngle={-270}
                >
                  {breakdown.map((b) => (
                    <Cell key={b.status} fill={DELIVERY_META[b.status].color} stroke="var(--surface)" strokeWidth={2} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 grid place-items-center pointer-events-none">
              <div className="text-center">
                <div className="text-3xl font-bold tracking-tight" style={{ color: "var(--success)" }}>{deliveredPct.toFixed(1)}%</div>
                <div className="text-[11px] font-semibold tracking-widest text-muted-foreground mt-1">DELIVERED</div>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {breakdown.map((b) => (
              <div key={b.status} className="flex items-center justify-between gap-4 rounded-xl border border-border bg-surface-2/50 px-4 py-3">
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border ${DELIVERY_META[b.status].badge}`}>
                  {DELIVERY_META[b.status].icon}{b.status}
                </span>
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-sm font-semibold tabular-nums">{b.value.toLocaleString()}</span>
                  <span className="font-mono text-xs text-muted-foreground w-14 text-right tabular-nums">{b.pct.toFixed(1)}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-surface border border-border shadow-sm overflow-hidden">
        <div className="px-6 py-5 border-b border-border flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight">Detailed Reports</h2>
            <p className="text-xs text-muted-foreground mt-0.5">Record-level delivery log for the selected filters.</p>
          </div>
          <button
            onClick={downloadReports}
            className="h-9 px-3 rounded-lg border border-border text-sm font-medium inline-flex items-center gap-2 hover:bg-accent"
          >
            <FileDown className="h-4 w-4" /> CSV
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-2 text-xs text-muted-foreground uppercase tracking-wider">
              <tr>
                {COLUMNS.map((h) => (
                  <th key={h} className="text-left px-4 py-3 whitespace-nowrap font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pageRows.map((r) => (
                <tr key={r.id} className="border-t border-border hover:bg-surface-2/60">
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground whitespace-nowrap">{r.id}</td>
                  <td className="px-4 py-3 font-medium whitespace-nowrap">{r.campaign}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex px-2 py-0.5 rounded-md text-xs font-medium ${IFACE_BADGE[r.interface] ?? "bg-muted text-muted-foreground"}`}>{r.interface}</span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">{r.sender}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{r.location}</td>
                  <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{r.campaignDateTime}</td>
                  <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{r.deliveryDateTime}</td>
                  <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">{r.mobile}</td>
                  <td className="px-4 py-3"><DeliveryBadge status={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {rows.length === 0 && (
          <div className="p-12 text-center text-sm text-muted-foreground">No records match the current filters.</div>
        )}

        {rows.length > 0 && (
          <div className="px-6 py-4 border-t border-border flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-muted-foreground">
              Showing {startIdx + 1}–{Math.min(startIdx + PAGE_SIZE, rows.length)} of {rows.length.toLocaleString()}
            </div>
            <TablePagination current={currentPage} total={totalPages} onPage={setPage} />
          </div>
        )}
      </div>
    </div>
  );
}

function DeliveryBadge({ status }: { status: DeliveryStatus }) {
  const meta = DELIVERY_META[status];
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold border ${meta.badge}`}>
      {meta.icon}{status}
    </span>
  );
}

function TablePagination({ current, total, onPage }: { current: number; total: number; onPage: (p: number) => void }) {
  const pages = pageWindow(current, total);
  const navBtn = "h-8 min-w-8 px-2 grid place-items-center rounded-md border border-border text-sm hover:bg-accent disabled:opacity-40 disabled:pointer-events-none";
  return (
    <div className="flex items-center gap-1">
      <button className={navBtn} onClick={() => onPage(1)} disabled={current === 1} aria-label="First page">
        <ChevronsLeft className="h-4 w-4" />
      </button>
      <button className={navBtn} onClick={() => onPage(current - 1)} disabled={current === 1} aria-label="Previous page">
        <ChevronLeft className="h-4 w-4" />
      </button>
      {pages.map((p, i) =>
        p === "…" ? (
          <span key={`ellipsis-${i}`} className="h-8 w-8 grid place-items-center text-muted-foreground">…</span>
        ) : (
          <button
            key={p}
            onClick={() => onPage(p)}
            aria-current={p === current ? "page" : undefined}
            className={`h-8 min-w-8 px-2 grid place-items-center rounded-md border text-sm tabular-nums ${
              p === current ? "bg-brand text-brand-foreground border-brand font-semibold" : "border-border hover:bg-accent"
            }`}
          >
            {p}
          </button>
        ),
      )}
      <button className={navBtn} onClick={() => onPage(current + 1)} disabled={current === total} aria-label="Next page">
        <ChevronRight className="h-4 w-4" />
      </button>
      <button className={navBtn} onClick={() => onPage(total)} disabled={current === total} aria-label="Last page">
        <ChevronsRight className="h-4 w-4" />
      </button>
    </div>
  );
}
