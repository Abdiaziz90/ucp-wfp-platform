import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import {
  MessageSquareText, Search, RotateCcw, ChevronDown, CalendarDays,
  Layers, CheckCircle2, Loader2, TrendingUp,
} from "lucide-react";

export const Route = createFileRoute("/survey")({ component: SurveyManagementPage });

interface SurveyRow {
  id: number;
  name: string;
  theme: string;
  channel: string;
  reached: number;
  answered: number;
  yes_count: number;
  no_count: number;
  no_answer: number;
  busy: number;
  declined: number;
  failed: number;
  out_of_number: number;
  status: string;
  created_at: string;
}

const fieldCls =
  "w-full h-10 px-3 rounded-lg border border-border bg-surface text-sm text-slate-900 outline-none focus:ring-2 focus:ring-ring/40 focus:border-ring";

const THEME_COLOR: Record<string, string> = {
  Drought: "var(--warning)", DRR: "var(--info)", Livestock: "var(--violet)",
  Nutrition: "var(--success)", Cash: "var(--brand)", Health: "var(--pink)", Protection: "var(--destructive)",
};

const IFACE_BADGE: Record<string, string> = {
  OBD: "bg-info/10 text-info",
  IVR: "bg-info/10 text-info",
  SMS: "bg-success/10 text-success",
  WhatsApp: "bg-[#25D366]/10 text-[#25D366]",
  Email: "bg-violet/10 text-violet",
};

interface Filters {
  theme: string;
  channel: string;
  status: string;
  q: string;
}

const EMPTY: Filters = { theme: "", channel: "", status: "", q: "" };

function SurveyManagementPage() {
  return (
    <AppShell>
      <Body />
    </AppShell>
  );
}

function Body() {
  const [rows, setRows] = useState<SurveyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Filters>(EMPTY);
  const [applied, setApplied] = useState<Filters>(EMPTY);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setLoading(true);
        const res = await fetch("/api/surveys");
        if (!res.ok) throw new Error(`Failed to load surveys (${res.status})`);
        const data = (await res.json()) as SurveyRow[];
        if (alive) setRows(data);
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : "Failed to load surveys");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const set = <K extends keyof Filters>(key: K, value: Filters[K]) =>
    setDraft((f) => ({ ...f, [key]: value }));

  const now = new Date();
  const metrics = useMemo(() => {
    const thisMonth = rows.filter((r) => {
      const d = new Date(r.created_at);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    });
    const totalResponses = rows.reduce((s, r) => s + r.yes_count + r.no_count, 0);
    const totalReached = rows.reduce((s, r) => s + r.reached, 0);
    return { thisMonth: thisMonth.length, total: rows.length, totalResponses, totalReached };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows]);

  const themes = useMemo(() => Array.from(new Set(rows.map((r) => r.theme))).sort(), [rows]);
  const channels = useMemo(() => Array.from(new Set(rows.map((r) => r.channel))).sort(), [rows]);
  const statuses = useMemo(() => Array.from(new Set(rows.map((r) => r.status))).sort(), [rows]);

  const filtered = useMemo(() => {
    const q = applied.q.trim().toLowerCase();
    return rows.filter((r) => {
      if (applied.theme && r.theme !== applied.theme) return false;
      if (applied.channel && r.channel !== applied.channel) return false;
      if (applied.status && r.status !== applied.status) return false;
      if (q && !r.name.toLowerCase().includes(q)) return false;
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
      <div className="flex items-center gap-3">
        <span className="h-11 w-11 rounded-xl bg-brand/10 text-brand grid place-items-center">
          <MessageSquareText className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Survey Management</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Monitor two-way survey campaigns and their response performance.
          </p>
        </div>
      </div>

      {/* Metric cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MetricCard
          icon={<CalendarDays className="h-5 w-5" />}
          color="var(--brand)"
          label="Total Surveys of Current Month"
          value={metrics.thisMonth.toLocaleString()}
          sub={`${now.toLocaleString("en-US", { month: "long", year: "numeric" })}`}
        />
        <MetricCard
          icon={<Layers className="h-5 w-5" />}
          color="var(--violet)"
          label="Total Surveys"
          value={metrics.total.toLocaleString()}
          sub={`${metrics.totalReached.toLocaleString()} recipients reached`}
        />
        <MetricCard
          icon={<TrendingUp className="h-5 w-5" />}
          color="var(--success)"
          label="Total Responses"
          value={metrics.totalResponses.toLocaleString()}
          sub="Yes + No answers recorded"
        />
      </div>

      {/* Filter card */}
      <div className="rounded-2xl bg-surface border border-border shadow-sm p-5">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Field label="Theme">
            <Select value={draft.theme} onChange={(v) => set("theme", v)} placeholder="All themes" options={themes} />
          </Field>
          <Field label="Channel">
            <Select value={draft.channel} onChange={(v) => set("channel", v)} placeholder="All channels" options={channels} />
          </Field>
          <Field label="Status">
            <Select value={draft.status} onChange={(v) => set("status", v)} placeholder="All statuses" options={statuses} />
          </Field>
          <Field label="Survey Name">
            <div className="relative">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={draft.q}
                onChange={(e) => set("q", e.target.value)}
                placeholder="Search survey name…"
                className={`${fieldCls} pl-9`}
              />
            </div>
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
          <h2 className="text-base font-bold tracking-tight text-slate-900">Survey Status</h2>
          <span className="text-xs text-slate-500">
            {filtered.length.toLocaleString()} survey{filtered.length === 1 ? "" : "s"}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-2 text-[11px] text-slate-600 uppercase tracking-wider">
              <tr>
                {["ID", "Survey Name", "Theme", "Channel", "Reached", "Answered", "Responses (Yes / No)", "Status", "Created"].map((h) => (
                  <th key={h} className="text-left px-3 py-2.5 whitespace-nowrap font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={9} className="px-3 py-12 text-center text-sm text-slate-500">
                    <Loader2 className="h-5 w-5 animate-spin inline mr-2" /> Loading surveys…
                  </td>
                </tr>
              )}
              {!loading && error && (
                <tr>
                  <td colSpan={9} className="px-3 py-12 text-center text-sm text-destructive">{error}</td>
                </tr>
              )}
              {!loading && !error && filtered.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-3 py-12 text-center text-sm text-slate-500">
                    No surveys match the selected filters.
                  </td>
                </tr>
              )}
              {!loading && !error && filtered.map((r) => (
                <tr key={r.id} className="border-t border-border hover:bg-surface-2/60">
                  <td className="px-3 py-2.5 font-mono text-xs text-slate-500">{r.id}</td>
                  <td className="px-3 py-2.5 font-medium text-slate-900 whitespace-nowrap">{r.name}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span
                      className="inline-flex px-2 py-0.5 rounded-md text-xs font-medium"
                      style={{ background: `color-mix(in oklab, ${THEME_COLOR[r.theme] ?? "var(--muted-foreground)"} 14%, transparent)`, color: THEME_COLOR[r.theme] ?? "var(--muted-foreground)" }}
                    >
                      {r.theme}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-0.5 rounded-md text-xs font-semibold ${IFACE_BADGE[r.channel] ?? "bg-muted text-slate-600"}`}>
                      {r.channel}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-xs text-slate-600 tabular-nums">{r.reached.toLocaleString()}</td>
                  <td className="px-3 py-2.5 font-mono text-xs text-slate-600 tabular-nums">{r.answered.toLocaleString()}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span className="font-mono text-xs font-semibold text-brand tabular-nums">{r.yes_count}</span>
                    <span className="text-slate-400 mx-1">/</span>
                    <span className="font-mono text-xs font-semibold text-destructive tabular-nums">{r.no_count}</span>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium ${r.status === "Completed" ? "bg-success/10 text-success" : "bg-info/10 text-info"}`}>
                      {r.status === "Completed" ? <CheckCircle2 className="h-3 w-3" /> : <Loader2 className="h-3 w-3 animate-spin" />}
                      {r.status}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-xs text-slate-500 whitespace-nowrap">
                    {r.created_at.slice(0, 10)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function MetricCard({
  icon,
  color,
  label,
  value,
  sub,
}: {
  icon: React.ReactNode;
  color: string;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="rounded-2xl bg-surface border border-border shadow-sm p-5 relative overflow-hidden">
      <div className="absolute top-0 left-0 right-0 h-1" style={{ background: color }} />
      <div className="flex items-center justify-between">
        <div className="section-label text-[10px]">{label}</div>
        <div style={{ color }}>{icon}</div>
      </div>
      <div className="mt-3 text-3xl font-bold tracking-tight" style={{ color }}>{value}</div>
      <div className="text-[11px] text-slate-500 mt-1">{sub}</div>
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
