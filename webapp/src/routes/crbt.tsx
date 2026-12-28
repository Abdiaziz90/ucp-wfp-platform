import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { downloadCSV, toCSV } from "@/lib/csv";
import {
  Music2, Plus, Search, FileDown, CheckCircle2, PauseCircle, Trash2, X, Upload,
} from "lucide-react";

export const Route = createFileRoute("/crbt")({ component: Page });

type Crbt = {
  id: number;
  code: string;
  name: string;
  category: string;
  tone_file?: string | null;
  telco: string;
  audience: number;
  active_users: number;
  failed: number;
  success_rate: number;
  start_at?: string | null;
  end_at?: string | null;
  activated?: string | null;
  status: "Active" | "Paused" | string;
};

type Summary = { campaigns: number; active: number; subscribers: number; failed: number };

function Page() {
  return <AppShell><Body /></AppShell>;
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { headers: { "Content-Type": "application/json" }, ...init });
  if (!res.ok) {
    let detail = res.statusText;
    try { const j = await res.json(); detail = j.detail || detail; } catch {}
    throw new Error(detail);
  }
  return res.json();
}

function Body() {
  const [rows, setRows] = useState<Crbt[]>([]);
  const [summary, setSummary] = useState<Summary>({ campaigns: 0, active: 0, subscribers: 0, failed: 0 });
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, list] = await Promise.all([api<Summary>("/api/crbt/summary"), api<Crbt[]>("/api/crbt")]);
      setSummary(s);
      setRows(list);
    } catch (e: any) {
      setError(e.message || "Failed to load CRBT data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const filtered = useMemo(() => rows.filter((r) =>
    [r.code, r.name, r.category, r.telco, r.tone_file ?? "", r.status].join(" ").toLowerCase().includes(q.toLowerCase())
  ), [rows, q]);

  const exportCsv = () => {
    downloadCSV(`crbt-campaigns-${new Date().toISOString().slice(0, 10)}.csv`, toCSV(filtered.map((r) => ({
      Code: r.code, Name: r.name, Category: r.category, "Tone File": r.tone_file ?? "",
      Telco: r.telco, Audience: r.audience, "Active Users": r.active_users, Failed: r.failed,
      "Success Rate %": r.success_rate, Activated: r.activated ?? "", Status: r.status,
    }))));
  };

  const toggle = async (id: number) => {
    try { await api(`/api/crbt/${id}/status`, { method: "PATCH", body: JSON.stringify({}) }); await load(); }
    catch (e: any) { setError(e.message); }
  };
  const remove = async (id: number) => {
    if (!confirm("Delete this CRBT campaign?")) return;
    try { await api(`/api/crbt/${id}`, { method: "DELETE" }); await load(); }
    catch (e: any) { setError(e.message); }
  };

  return (
    <div className="p-4 lg:p-8 max-w-[1500px] mx-auto space-y-6">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
            <span className="h-10 w-10 rounded-xl bg-brand/10 text-brand grid place-items-center"><Music2 className="h-5 w-5" /></span>
            CRBT Campaigns
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Register and manage Caller Ring Back Tone campaigns for WFP Somalia.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={exportCsv} className="h-10 px-4 rounded-lg border border-border text-sm font-medium inline-flex items-center gap-2 hover:bg-accent">
            <FileDown className="h-4 w-4" /> Export
          </button>
          <button onClick={() => setOpen(true)} className="h-10 px-5 rounded-lg bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center gap-2 hover:opacity-90 shadow-sm shadow-brand/30">
            <Plus className="h-4 w-4" /> Register CRBT Campaign
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Campaigns" value={summary.campaigns} color="var(--brand)" />
        <Stat label="Active" value={summary.active} color="var(--success)" />
        <Stat label="Subscribers" value={summary.subscribers.toLocaleString()} color="var(--violet)" />
        <Stat label="Failed" value={summary.failed.toLocaleString()} color="var(--destructive)" />
      </div>

      {error && <div className="rounded-lg border border-destructive/30 bg-destructive/5 text-destructive px-4 py-3 text-sm">{error}</div>}

      <div className="rounded-2xl bg-surface border border-border overflow-hidden">
        <div className="p-4 border-b border-border flex items-center gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search campaign, category, telco…"
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-surface-2 border border-border text-sm outline-none focus:ring-2 focus:ring-ring/40" />
          </div>
          <span className="text-xs text-muted-foreground">{filtered.length} of {rows.length}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-2 text-xs text-muted-foreground uppercase tracking-wider">
              <tr>{["Code","Name","Category","Tone File","Telco","Audience","Active Users","Failed","Success Rate","Activated","Status","Actions"].map(h =>
                <th key={h} className="text-left px-4 py-3 whitespace-nowrap">{h}</th>
              )}</tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={12} className="px-4 py-10 text-center text-muted-foreground">Loading CRBT campaigns…</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={12} className="px-4 py-10 text-center text-muted-foreground">No CRBT campaigns found.</td></tr>
              ) : filtered.map((r) => (
                <tr key={r.id} className="border-t border-border hover:bg-surface-2/60">
                  <td className="px-4 py-3 font-mono text-xs font-semibold">{r.code}</td>
                  <td className="px-4 py-3 font-semibold">{r.name}</td>
                  <td className="px-4 py-3"><span className="px-2 py-0.5 rounded-md bg-brand/10 text-brand text-xs font-medium">{r.category}</span></td>
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{r.tone_file || "—"}</td>
                  <td className="px-4 py-3">{r.telco}</td>
                  <td className="px-4 py-3 font-mono">{r.audience.toLocaleString()}</td>
                  <td className="px-4 py-3 font-mono text-success">{r.active_users.toLocaleString()}</td>
                  <td className="px-4 py-3 font-mono text-destructive">{r.failed.toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-20 rounded-full bg-surface-2 overflow-hidden"><div className="h-full bg-success rounded-full" style={{ width: `${r.success_rate}%` }} /></div>
                      <span className="text-xs font-medium">{r.success_rate}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{r.activated || "—"}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium ${r.status === "Active" ? "bg-success/10 text-success" : "bg-warning/10 text-warning"}`}>
                      {r.status === "Active" ? <CheckCircle2 className="h-3 w-3" /> : <PauseCircle className="h-3 w-3" />}
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <button onClick={() => void toggle(r.id)} className="text-xs px-2 py-1 rounded border border-border hover:bg-accent">{r.status === "Active" ? "Pause" : "Resume"}</button>
                      <button onClick={() => void remove(r.id)} className="h-8 w-8 grid place-items-center rounded border border-border text-destructive hover:bg-destructive/10" title="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {open && <RegisterModal onClose={() => setOpen(false)} onSaved={async () => { setOpen(false); await load(); }} />}
    </div>
  );
}

function RegisterModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => Promise<void> }) {
  const [form, setForm] = useState({ name: "", category: "", telco: "Hormuud", start_at: "", end_at: "" });
  const [toneName, setToneName] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async () => {
    if (!form.name.trim()) { setErr("Enter a campaign name"); return; }
    if (!form.category.trim()) { setErr("Enter a category"); return; }
    setSaving(true); setErr(null);
    try {
      await api("/api/crbt", {
        method: "POST",
        body: JSON.stringify({
          name: form.name.trim(),
          category: form.category.trim(),
          telco: form.telco,
          tone_file: toneName,
          start_at: form.start_at || null,
          end_at: form.end_at || null,
        }),
      });
      await onSaved();
    } catch (e: any) {
      setErr(e.message || "Failed to register");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-foreground/40 backdrop-blur-sm grid place-items-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-2xl bg-surface border border-border shadow-xl p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-brand/10 text-brand grid place-items-center"><Music2 className="h-5 w-5" /></div>
            <div>
              <h2 className="font-semibold">Register CRBT Campaign</h2>
              <p className="text-xs text-muted-foreground">Add a new caller ring back tone campaign.</p>
            </div>
          </div>
          <button onClick={onClose} className="h-9 w-9 grid place-items-center rounded-lg hover:bg-accent text-muted-foreground"><X className="h-4 w-4" /></button>
        </div>
        {err && <div className="rounded-lg border border-destructive/30 bg-destructive/5 text-destructive px-3 py-2 text-sm">{err}</div>}
        <div className="space-y-3">
          <Field label="Campaign Name">
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Drought Awareness Q3" className={inputCls} />
          </Field>
          <Field label="Category">
            <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="e.g. Drought, Cash, Nutrition" className={inputCls} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start">
              <input type="datetime-local" value={form.start_at} onChange={(e) => setForm({ ...form, start_at: e.target.value })} className={inputCls} />
            </Field>
            <Field label="End">
              <input type="datetime-local" value={form.end_at} onChange={(e) => setForm({ ...form, end_at: e.target.value })} className={inputCls} />
            </Field>
          </div>
          <Field label="Telco">
            <select value={form.telco} onChange={(e) => setForm({ ...form, telco: e.target.value })} className={inputCls}>
              {["Hormuud", "Somtel", "Golis", "Telesom"].map((t) => <option key={t}>{t}</option>)}
            </select>
          </Field>
          <Field label="Tone Audio (mp3/wav)">
            <label className="flex items-center gap-3 h-11 px-3 rounded-lg border-2 border-dashed border-border cursor-pointer hover:border-brand">
              <Upload className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm flex-1 truncate">{toneName || "Choose audio file"}</span>
              <input type="file" accept=".mp3,.wav" className="hidden" onChange={(e) => setToneName(e.target.files?.[0]?.name ?? null)} />
            </label>
          </Field>
        </div>
        <div className="flex gap-2">
          <button onClick={onClose} className="flex-1 h-10 rounded-lg border border-border text-sm font-medium">Cancel</button>
          <button onClick={() => void submit()} disabled={saving} className="flex-1 h-10 rounded-lg bg-brand text-brand-foreground text-sm font-semibold disabled:opacity-50">
            {saving ? "Registering…" : "Register Campaign"}
          </button>
        </div>
      </div>
    </div>
  );
}

const inputCls = "w-full h-11 px-3.5 rounded-lg border border-border bg-surface text-sm outline-none focus:ring-2 focus:ring-ring/40";
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">{label}</label>{children}</div>;
}
function Stat({ label, value, color }: { label: string; value: string | number; color: string }) {
  return (
    <div className="rounded-2xl bg-surface border border-border p-4 relative overflow-hidden">
      <div className="absolute top-0 left-0 right-0 h-1" style={{ background: color }} />
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{label}</div>
      <div className="text-2xl font-bold mt-2" style={{ color }}>{value}</div>
    </div>
  );
}
