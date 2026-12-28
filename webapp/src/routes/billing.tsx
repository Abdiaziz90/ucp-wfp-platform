import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import {
  Receipt, Search, RotateCcw, ChevronLeft, ChevronRight,
  ChevronsLeft, ChevronsRight, Loader2,
} from "lucide-react";

export const Route = createFileRoute("/billing")({ component: BillingPage });

function BillingPage() { return <AppShell><Body /></AppShell>; }

interface BillingRow {
  department: string;
  campaignName: string;
  type: "OBD" | "SMS";
  senderId: string;
  campaignDate: string;
  primaryChargingUnit: string;
  secondaryChargingUnit: string;
  count: number;
  totalPrice: number;
}

const DEPARTMENTS = ["All", "Relief", "Baxnaano", "VAM", "Bulsho", "Idm Co"];
const COLUMNS = [
  "S. NO", "DEPARTMENT", "CAMPAIGN NAME", "TYPE", "SENDER ID", "CAMPAIGN DATE",
  "PRIMARY CHARGING UNIT", "SECONDARY CHARGING UNIT", "SMS/OBD COUNT", "TOTAL PRICE",
];
const PAGE_SIZE = 10;

const money = (n: number) =>
  `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function Body() {
  const [rows, setRows] = useState<BillingRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [department, setDepartment] = useState("All");

  // Applied (submitted) filters drive the request.
  const [query, setQuery] = useState({ startDate: "", endDate: "", department: "All" });
  const [page, setPage] = useState(1);

  const load = useCallback(async (q: { startDate: string; endDate: string; department: string }) => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.startDate) params.set("start_date", q.startDate);
    if (q.endDate) params.set("end_date", q.endDate);
    if (q.department && q.department !== "All") params.set("department", q.department);
    try {
      const res = await fetch(`/api/billing?${params.toString()}`);
      const data = (await res.json()) as BillingRow[];
      setRows(Array.isArray(data) ? data : []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(query); }, [load, query]);

  const search = () => { setPage(1); setQuery({ startDate, endDate, department }); };
  const reset = () => {
    setStartDate(""); setEndDate(""); setDepartment("All");
    setPage(1); setQuery({ startDate: "", endDate: "", department: "All" });
  };

  const totals = useMemo(() => rows.reduce(
    (a, r) => ({ count: a.count + r.count, price: a.price + r.totalPrice }),
    { count: 0, price: 0 },
  ), [rows]);

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, totalPages);
  const pageRows = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  return (
    <div className="p-4 lg:p-8 max-w-[1600px] mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
          <span className="h-10 w-10 rounded-xl bg-brand/10 text-brand grid place-items-center"><Receipt className="h-5 w-5" /></span>
          Billing
        </h1>
        <p className="text-sm text-muted-foreground mt-1">Overview of campaign charges, department usage, and telecom costs.</p>
      </div>

      {/* Filter card */}
      <div className="rounded-2xl bg-surface border border-border p-5">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <Field label="Start Date" required>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputCls} />
          </Field>
          <Field label="End Date" required>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Department">
            <select value={department} onChange={(e) => setDepartment(e.target.value)} className={inputCls}>
              {DEPARTMENTS.map((d) => <option key={d} value={d}>{d === "All" ? "All Departments" : d}</option>)}
            </select>
          </Field>
          <div className="flex gap-2">
            <button onClick={search}
              className="flex-1 h-11 px-5 rounded-lg bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 shadow-sm shadow-brand/30">
              <Search className="h-4 w-4" /> Search
            </button>
            <button onClick={reset}
              className="flex-1 h-11 px-5 rounded-lg border border-border bg-surface text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-accent">
              <RotateCcw className="h-4 w-4" /> Reset
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-surface border border-border overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <div>
            <h2 className="font-semibold">Billing Breakdown</h2>
            <p className="text-xs text-muted-foreground mt-0.5">{rows.length} charge{rows.length === 1 ? "" : "s"}</p>
          </div>
          {loading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-2 text-[11px] text-muted-foreground uppercase tracking-wider">
              <tr>{COLUMNS.map((h) => <th key={h} className="text-left px-4 py-3 whitespace-nowrap font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody>
              {pageRows.map((r, i) => (
                <tr key={`${r.campaignName}-${r.campaignDate}-${i}`} className="border-t border-border hover:bg-surface-2/60">
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{(current - 1) * PAGE_SIZE + i + 1}</td>
                  <td className="px-4 py-3 font-medium">{r.department}</td>
                  <td className="px-4 py-3">{r.campaignName}</td>
                  <td className="px-4 py-3"><TypeChip type={r.type} /></td>
                  <td className="px-4 py-3 font-mono text-xs">{r.senderId}</td>
                  <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{r.campaignDate}</td>
                  <td className="px-4 py-3 text-xs">{r.primaryChargingUnit}</td>
                  <td className="px-4 py-3 text-xs">{r.secondaryChargingUnit}</td>
                  <td className="px-4 py-3 font-mono">{r.count.toLocaleString()}</td>
                  <td className="px-4 py-3 font-mono font-medium">{money(r.totalPrice)}</td>
                </tr>
              ))}
              {!loading && pageRows.length === 0 && (
                <tr><td colSpan={COLUMNS.length} className="px-4 py-12 text-center text-muted-foreground">No billing records match your filters.</td></tr>
              )}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-border bg-surface-2/70">
                <td colSpan={8} className="px-4 py-3 text-right text-xs font-bold uppercase tracking-wider text-foreground">Total</td>
                <td className="px-4 py-3 font-mono font-bold text-foreground">{totals.count.toLocaleString()}</td>
                <td className="px-4 py-3 font-mono font-bold text-brand whitespace-nowrap">{money(totals.price)}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-5 py-4 border-t border-border flex items-center justify-between flex-wrap gap-3">
          <div className="text-xs text-muted-foreground">
            Showing {rows.length === 0 ? 0 : (current - 1) * PAGE_SIZE + 1}–{Math.min(current * PAGE_SIZE, rows.length)} of {rows.length}
          </div>
          <div className="flex items-center gap-1">
            <PageBtn onClick={() => setPage(1)} disabled={current === 1}><ChevronsLeft className="h-4 w-4" /></PageBtn>
            <PageBtn onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={current === 1}><ChevronLeft className="h-4 w-4" /></PageBtn>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <button key={p} onClick={() => setPage(p)}
                className={`h-8 min-w-8 px-2 rounded-lg text-sm font-medium transition-colors ${
                  p === current ? "bg-brand text-brand-foreground shadow-sm" : "border border-border hover:bg-accent"
                }`}>{p}</button>
            ))}
            <PageBtn onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={current === totalPages}><ChevronRight className="h-4 w-4" /></PageBtn>
            <PageBtn onClick={() => setPage(totalPages)} disabled={current === totalPages}><ChevronsRight className="h-4 w-4" /></PageBtn>
          </div>
        </div>
      </div>
    </div>
  );
}

function PageBtn({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button onClick={onClick} disabled={disabled}
      className="h-8 w-8 grid place-items-center rounded-lg border border-border text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed">
      {children}
    </button>
  );
}

function TypeChip({ type }: { type: "OBD" | "SMS" }) {
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-md text-xs font-semibold ${
      type === "OBD" ? "bg-info/10 text-info" : "bg-success/10 text-success"
    }`}>{type}</span>
  );
}

const inputCls = "w-full h-11 px-3.5 rounded-lg border border-border bg-surface text-sm outline-none focus:ring-2 focus:ring-ring/40 focus:border-ring";
function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
        {label}{required && <span className="text-destructive"> *</span>}
      </label>
      {children}
    </div>
  );
}
