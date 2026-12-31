import { createFileRoute, useLocation } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { verifiedCallerIds, type VerifiedCallerID } from "@/lib/telecom-data";
import {
  listCorporateCallerIdRegistrations,
  type CorporateCallerIdRegistration,
} from "@/lib/caller-id-api";
import { RegisterCallerIdModal } from "@/components/RegisterCallerIdModal";
import { downloadCSV, toCSV } from "@/lib/csv";
import {
  PhoneOutgoing, Plus, Search, FileDown, CheckCircle2, Clock, XCircle,
  ShieldCheck, PhoneCall, AlertCircle, X, Eye,
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell,
} from "recharts";

export const Route = createFileRoute("/verified-caller-id/")({ component: Body });

type Row = VerifiedCallerID & { registration?: CorporateCallerIdRegistration };

function toRow(reg: CorporateCallerIdRegistration): Row {
  return {
    id: reg.reference,
    displayName: reg.company_name,
    displayNumber: reg.admin_number,
    realNumber: reg.admin_number,
    programme: reg.offer_label,
    telco: reg.charging_method,
    status: reg.status,
    createdAt: reg.created_at.slice(0, 10),
    callsMade: 0,
    callsAnswered: 0,
    registration: reg,
  };
}

function Body() {
  const location = useLocation();
  const flash = (location.state as { flash?: string } | null)?.flash;
  const [list, setList] = useState<Row[]>(verifiedCallerIds);
  const [q, setQ] = useState("");
  const [detail, setDetail] = useState<CorporateCallerIdRegistration | null>(null);
  const [openRegister, setOpenRegister] = useState(false);
  const [notice, setNotice] = useState<string | null>(flash ?? null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = () => {
    listCorporateCallerIdRegistrations()
      .then((regs) => setList([...regs.map(toRow), ...verifiedCallerIds]))
      .catch((e: unknown) => setLoadError(e instanceof Error ? e.message : "Failed to load corporate registrations"));
  };

  useEffect(() => { load(); }, []);
  useEffect(() => { if (flash) setNotice(flash); }, [flash]);

  const filtered = useMemo(() => list.filter(v =>
    [v.id, v.displayName, v.displayNumber, v.realNumber, v.programme, v.telco, v.registration?.charging_option_label]
      .join(" ").toLowerCase().includes(q.toLowerCase())
  ), [list, q]);

  const totals = useMemo(() => ({
    total: list.length,
    active: list.filter(v => v.status === "Active").length,
    pending: list.filter(v => v.status === "Pending").length,
    calls: list.reduce((s, v) => s + v.callsMade, 0),
    answered: list.reduce((s, v) => s + v.callsAnswered, 0),
  }), [list]);

  const chart = list.map(v => ({ name: v.displayName, Made: v.callsMade, Answered: v.callsAnswered }));

  const exportCsv = () => {
    downloadCSV(`verified-caller-ids-${new Date().toISOString().slice(0, 10)}.csv`,
      toCSV(filtered.map(v => ({
        ID: v.id, "Display Name": v.displayName, "Displayed Number": v.displayNumber,
        "Real Number": v.realNumber, Programme: v.programme, Telco: v.telco,
        Status: v.status, "Created": v.createdAt, "Calls Made": v.callsMade,
        "Calls Answered": v.callsAnswered,
        "Answer Rate %": v.callsMade ? ((v.callsAnswered / v.callsMade) * 100).toFixed(2) : "0",
        "Charging Method": v.registration?.charging_method ?? "",
        "Charging Option": v.registration?.charging_option_label ?? "",
        "Notification Window": v.registration
          ? `${v.registration.notification_start_time}-${v.registration.notification_end_time}` : "",
        "Admin Number": v.registration?.admin_number ?? "",
        "Numbers Uploaded": v.registration?.numbers_count ?? "",
      }))));
  };

  return (
    <div className="p-4 lg:p-8 max-w-[1500px] mx-auto space-y-6">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
            <span className="h-10 w-10 rounded-xl bg-brand/10 text-brand grid place-items-center"><PhoneOutgoing className="h-5 w-5" /></span>
            Verified Caller ID
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Register the numbers WFP Somalia teams display when calling beneficiaries. The real number stays masked.
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={exportCsv} className="h-10 px-4 rounded-lg border border-border text-sm font-medium inline-flex items-center gap-2 hover:bg-accent">
            <FileDown className="h-4 w-4" /> Export
          </button>
          <button type="button" onClick={() => setOpenRegister(true)} className="h-10 px-5 rounded-lg bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center gap-2 hover:opacity-90 shadow-sm shadow-brand/30">
            <Plus className="h-4 w-4" /> Register Caller ID
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-success/30 bg-success/5 p-4 flex items-center gap-3 text-sm">
          <CheckCircle2 className="h-5 w-5 text-success shrink-0" />
          <span className="text-foreground font-medium flex-1">{notice}</span>
          <button type="button" onClick={() => setNotice(null)}
            aria-label="Dismiss" className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
        </div>
      )}

      {loadError && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 flex items-center gap-3 text-sm">
          <AlertCircle className="h-5 w-5 text-destructive shrink-0" />
          <span className="text-destructive">{loadError}</span>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Stat label="Registered" value={totals.total} color="var(--brand)" icon={<ShieldCheck className="h-4 w-4" />} />
        <Stat label="Active" value={totals.active} color="var(--success)" icon={<CheckCircle2 className="h-4 w-4" />} />
        <Stat label="Pending" value={totals.pending} color="var(--warning)" icon={<Clock className="h-4 w-4" />} />
        <Stat label="Calls Made" value={totals.calls.toLocaleString()} color="var(--info)" icon={<PhoneCall className="h-4 w-4" />} />
        <Stat label="Answered" value={totals.answered.toLocaleString()} color="var(--violet)" icon={<CheckCircle2 className="h-4 w-4" />} />
      </div>

      <div className="rounded-2xl bg-surface border border-border p-5">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h2 className="font-semibold">Caller ID Performance</h2>
            <p className="text-xs text-muted-foreground mt-0.5">Calls placed using each verified display number</p>
          </div>
          <span className="text-[10px] tracking-widest text-muted-foreground bg-surface-2 px-2 py-1 rounded">BAR</span>
        </div>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={chart} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
            <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
            <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} />
            <Bar dataKey="Made" fill="var(--info)" radius={[6, 6, 0, 0]} />
            <Bar dataKey="Answered" fill="var(--success)" radius={[6, 6, 0, 0]}>
              {chart.map((_, i) => <Cell key={i} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="rounded-2xl bg-surface border border-border overflow-hidden">
        <div className="p-4 border-b border-border flex items-center gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search display name, number, programme…"
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-surface-2 border border-border text-sm outline-none focus:ring-2 focus:ring-ring/40" />
          </div>
          <span className="text-xs text-muted-foreground">{filtered.length} of {list.length}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-2 text-xs text-muted-foreground uppercase tracking-wider">
              <tr>{["ID", "Display Name", "Displayed Number", "Real Number", "Programme", "Telco", "Calls", "Answered", "Answer Rate", "Status", "Created", ""].map(h =>
                <th key={h} className="text-left px-4 py-3 whitespace-nowrap">{h}</th>
              )}</tr>
            </thead>
            <tbody>
              {filtered.map(v => {
                const rate = v.callsMade ? (v.callsAnswered / v.callsMade) * 100 : 0;
                return (
                  <tr key={v.id} className="border-t border-border hover:bg-surface-2/60">
                    <td className="px-4 py-3 font-mono text-xs">{v.id}</td>
                    <td className="px-4 py-3 font-semibold">{v.displayName}</td>
                    <td className="px-4 py-3 font-mono text-brand">{v.displayNumber}</td>
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">•••••{v.realNumber.slice(-4)}</td>
                    <td className="px-4 py-3">{v.programme}</td>
                    <td className="px-4 py-3">{v.telco}</td>
                    <td className="px-4 py-3 font-mono">{v.callsMade.toLocaleString()}</td>
                    <td className="px-4 py-3 font-mono text-success">{v.callsAnswered.toLocaleString()}</td>
                    <td className="px-4 py-3 font-semibold" style={{ color: "var(--brand)" }}>{rate.toFixed(1)}%</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium ${
                        v.status === "Active" ? "bg-success/10 text-success" :
                        v.status === "Pending" ? "bg-warning/10 text-warning" : "bg-destructive/10 text-destructive"
                      }`}>
                        {v.status === "Active" ? <CheckCircle2 className="h-3 w-3" /> :
                         v.status === "Pending" ? <Clock className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                        {v.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{v.createdAt}</td>
                    <td className="px-4 py-3 text-right">
                      {v.registration && (
                        <button type="button" onClick={() => setDetail(v.registration!)} title="View corporate registration"
                          className="h-8 w-8 grid place-items-center rounded-lg border border-border hover:bg-accent text-muted-foreground hover:text-brand">
                          <Eye className="h-4 w-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {detail && <RegistrationDetails reg={detail} onClose={() => setDetail(null)} />}

      <RegisterCallerIdModal
        open={openRegister}
        onClose={() => setOpenRegister(false)}
        onCreated={(created) => {
          setOpenRegister(false);
          setNotice(`${created.reference} registered for ${created.company_name} with ${created.numbers_count} number${created.numbers_count === 1 ? "" : "s"}.`);
          load();
        }}
      />
    </div>
  );
}

function RegistrationDetails({ reg, onClose }: { reg: CorporateCallerIdRegistration; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 bg-foreground/40 backdrop-blur-sm grid place-items-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl bg-surface border border-border shadow-xl p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-brand/10 text-brand grid place-items-center"><ShieldCheck className="h-5 w-5" /></div>
            <div>
              <h2 className="font-semibold">{reg.reference} · {reg.company_name}</h2>
              <p className="text-xs text-muted-foreground">Corporate Verified Caller ID Registration</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="h-8 w-8 grid place-items-center rounded-lg hover:bg-accent text-muted-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <Detail label="Charging Method" value={reg.charging_method} />
          <Detail label="Offer" value={reg.offer_label} />
          <Detail label="Notification Window" value={`${reg.notification_start_time} – ${reg.notification_end_time}`} />
          <Detail label="Charging Option" value={reg.charging_option_label} />
          <Detail label="Admin Number" value={reg.admin_number} mono />
          <Detail label="Uploaded Numbers" value={`${reg.numbers_count} (${reg.upload_file_name})`} />
          <Detail label="Charge" value={reg.charge_amount != null ? `${reg.charge_amount} ${reg.charge_currency ?? ""}`.trim() : "—"} />
          <Detail label="Next Renewal" value={reg.auto_renew && reg.next_renewal_at ? `${reg.next_renewal_at} (auto)` : reg.next_renewal_at ?? "—"} />
        </div>
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Status Message</div>
          <div className="rounded-lg bg-surface-2 border border-border p-3 text-sm whitespace-pre-wrap">{reg.status_message}</div>
        </div>
        {reg.numbers.length > 0 && (
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Registered Numbers</div>
            <div className="max-h-40 overflow-y-auto rounded-lg border border-border divide-y divide-border">
              {reg.numbers.map((n) => (
                <div key={n.id} className="px-3 py-2 text-xs flex items-center justify-between gap-3">
                  <span className="font-mono text-brand">{n.phone_number}</span>
                  <span className="text-muted-foreground truncate">{[n.name, n.calleridname].filter(Boolean).join(" · ")}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Detail({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={`mt-1 font-medium ${mono ? "font-mono" : ""}`}>{value}</div>
    </div>
  );
}

function Stat({ label, value, color, icon }: { label: string; value: string | number; color: string; icon?: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-surface border border-border p-4 relative overflow-hidden">
      <div className="absolute top-0 left-0 right-0 h-1" style={{ background: color }} />
      <div className="flex items-center justify-between">
        <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{label}</div>
        {icon && <div style={{ color }}>{icon}</div>}
      </div>
      <div className="text-2xl font-bold mt-2" style={{ color }}>{value}</div>
    </div>
  );
}
