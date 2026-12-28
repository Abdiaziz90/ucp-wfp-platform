import { createFileRoute } from "@tanstack/react-router";
import { ClientOnly } from "@tanstack/react-router";
import { useMemo, useState, Suspense, lazy } from "react";
import { AppShell } from "@/components/AppShell";
import {
  records, summarize, byDay, statusMix,
  senderPerformance,
  programmeUsage, programmePerformance,
  type Interface,
} from "@/lib/telecom-data";
import { downloadCSV, toCSV } from "@/lib/csv";
import {
  AreaChart, Area, ResponsiveContainer, Tooltip, XAxis, YAxis,
  CartesianGrid, PieChart, Pie, Cell, BarChart, Bar, Legend, LineChart, Line,
} from "recharts";
import {
  PhoneCall, MessageSquareText, RotateCcw, Download, TrendingUp,
  CheckCircle2, XCircle, PhoneMissed, Timer, Megaphone, AlertTriangle,
  MapPin, Mail,
} from "lucide-react";

const LocationMap = lazy(() => import("@/components/LocationMap"));

const LOCATION_COORDS: Record<string, [number, number]> = {
  Mogadishu: [2.0469, 45.3182],
  Hargeisa: [9.5600, 44.0650],
  Baidoa: [3.1167, 43.6500],
  Kismayo: [-0.3582, 42.5454],
  Garowe: [8.4054, 48.4845],
  Bossaso: [11.2842, 49.1816],
};


export const Route = createFileRoute("/")({ component: Dashboard });

function Dashboard() {
  return <AppShell><DashboardBody /></AppShell>;
}

const PIE_COLORS: Record<string, string> = {
  Delivered: "var(--success)",
  Answered: "var(--brand)",
  Failed: "var(--destructive)",
  "No Answer": "var(--warning)",
  Busy: "var(--violet)",
  Unavailable: "var(--info)",
  Congestion: "var(--pink)",
};

const LOCATION_COLORS = [
  "#3b82f6", "#22c55e", "#f97316", "#a855f7", "#ef4444", "#06b6d4",
];

function DashboardBody() {
  const [iface, setIface] = useState<Interface | "All">("All");
  const [loc, setLoc] = useState("All");
  const [unit, setUnit] = useState("All");
  const [camp, setCamp] = useState("All");
  const [sender, setSender] = useState("All");
  const [status, setStatus] = useState("All");

  const filtered = useMemo(() => records.filter(r =>
    (iface === "All" || r.interface === iface) &&
    (loc === "All" || r.location === loc) &&
    (unit === "All" || r.department === unit) &&
    (camp === "All" || r.campaign === camp) &&
    (sender === "All" || r.sender === sender) &&
    (status === "All" || r.status === status)
  ), [iface, loc, unit, camp, sender, status]);

  const s = useMemo(() => summarize(filtered), [filtered]);
  const trend = useMemo(() => byDay(filtered), [filtered]);
  const mix = useMemo(() => statusMix(filtered), [filtered]);
  const locationPoints = useMemo(() => {
    const counts = new Map<string, number>();
    filtered.forEach(r => counts.set(r.location, (counts.get(r.location) ?? 0) + 1));
    return Array.from(counts.entries())
      .filter(([name]) => LOCATION_COORDS[name])
      .map(([name, value]) => ({ name, value, lat: LOCATION_COORDS[name][0], lng: LOCATION_COORDS[name][1] }));
  }, [filtered]);

  const senderPerf = useMemo(() => senderPerformance(filtered), [filtered]);
  const programmePerf = useMemo(() => programmePerformance(filtered), [filtered]);
  const progUse = useMemo(() => programmeUsage(filtered), [filtered]);

  const locations = Array.from(new Set(records.map(r => r.location)));
  const units = Array.from(new Set(records.map(r => r.department)));
  const campaigns = Array.from(new Set(records.map(r => r.campaign)));
  const senders = Array.from(new Set(records.map(r => r.sender)));
  const statuses = Array.from(new Set(records.map(r => r.status)));

  const reset = () => { setIface("All"); setLoc("All"); setUnit("All"); setCamp("All"); setSender("All"); setStatus("All"); };

  return (
    <div className="p-4 lg:p-8 space-y-8 max-w-[1600px] mx-auto">
      {/* Title */}
      <div className="flex items-end justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">UCP Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-1">Real-time telecommunications campaign analytics · WFP Somalia</p>
        </div>
        <button className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90">
          <Download className="h-4 w-4" /> Export Report
        </button>
      </div>

      {/* Filters */}
      <section className="rounded-2xl bg-surface border border-border p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="section-label">Filters</div>
          <button onClick={reset} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-8 gap-3">
          <div className="col-span-2">
            <PillGroup label="Interface" value={iface} onChange={(v) => setIface(v as any)}
              options={[
                { v: "All", l: "All" }, { v: "OBD", l: "OBD" }, { v: "SMS", l: "SMS" },
                { v: "WhatsApp", l: "WhatsApp" }, { v: "Email", l: "Email" },
              ]} />
          </div>
          <Select label="Location" value={loc} onChange={setLoc} options={["All", ...locations]} />
          <Select label="Program Unit" value={unit} onChange={setUnit} options={["All", ...units]} />
          <Select label="Campaign" value={camp} onChange={setCamp} options={["All", ...campaigns]} />
          <Select label="Sender ID" value={sender} onChange={setSender} options={["All", ...senders]} />
          <Select label="Status" value={status} onChange={setStatus} options={["All", ...statuses]} />
          <DateField label="Date" />
        </div>
      </section>

      {/* Interface overview */}
      <section className="space-y-3">
        <div className="section-label">Interface Overview</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <OverviewCard
            icon={<PhoneCall className="h-5 w-5" />}
            color="#0066FF"
            title="OBD — Outbound Calls"
            value={s.obd}
            footer={`${((s.obd / (s.total || 1)) * 100).toFixed(1)}% of total records`}
            ratio={(s.obd / (s.total || 1)) * 100}
          />
          <OverviewCard
            icon={<MessageSquareText className="h-5 w-5" />}
            color="#10B981"
            title="SMS — Messages"
            value={s.sms}
            footer={`${((s.sms / (s.total || 1)) * 100).toFixed(1)}% of total records`}
            ratio={(s.sms / (s.total || 1)) * 100}
          />
          <OverviewCard
            icon={<WhatsAppIcon className="h-5 w-5" />}
            color="#25D366"
            title="WhatsApp — Messages"
            value={s.whatsapp}
            footer={`${((s.whatsapp / (s.total || 1)) * 100).toFixed(1)}% of total records`}
            ratio={(s.whatsapp / (s.total || 1)) * 100}
          />
          <OverviewCard
            icon={<Mail className="h-5 w-5" />}
            color="#7C3AED"
            title="Email — Bulk Emails"
            value={s.email}
            footer={`${((s.email / (s.total || 1)) * 100).toFixed(1)}% of total records`}
            ratio={(s.email / (s.total || 1)) * 100}
          />
        </div>
      </section>

      {/* KPI grid */}
      <section className="space-y-3">
        <div className="section-label">Performance KPIs</div>
        <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-3">
          <Kpi color="var(--foreground)" label="Total Records" value={s.total.toLocaleString()} sub={`${s.dates} unique dates`} icon={<TrendingUp className="h-4 w-4" />} />
          <Kpi color="var(--success)" label="Delivery Rate" value={`${s.deliveryRate.toFixed(1)}%`} sub={`${s.delivered} delivered`} icon={<CheckCircle2 className="h-4 w-4" />} />
          <Kpi color="var(--brand)" label="Answer Rate" value={`${s.answerRate.toFixed(1)}%`} sub={`${s.answered} answered`} icon={<PhoneCall className="h-4 w-4" />} />
          <Kpi color="var(--violet)" label="Avg Duration" value={`${s.avgDuration.toFixed(1)}s`} sub={`${s.answered} calls`} icon={<Timer className="h-4 w-4" />} />
          <Kpi color="var(--destructive)" label="Failed Rate" value={`${s.failedRate.toFixed(1)}%`} sub={`${s.failed} failed`} icon={<XCircle className="h-4 w-4" />} />
          <Kpi color="var(--info)" label="Campaigns" value={s.campaigns.toString()} sub={`${s.senders} senders`} icon={<Megaphone className="h-4 w-4" />} />
          <Kpi color="var(--warning)" label="No Answer" value={`${s.noAnswerRate.toFixed(1)}%`} sub={`${s.noAnswer} records`} icon={<PhoneMissed className="h-4 w-4" />} />
          <Kpi color="var(--pink)" label="Others" value={`${s.othersRate.toFixed(1)}%`} sub={`${s.others} busy/unavail.`} icon={<AlertTriangle className="h-4 w-4" />} />
        </div>
      </section>

      {/* Analytics — restructured rows */}
      <section className="space-y-4">
        <div className="section-label">Analytics</div>

        {/* Row 1: Daily Volume (wide) + Status Mix */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <ChartCard className="lg:col-span-2" title="Daily Volume Trend" subtitle="Records over time, by status" badge="AREA">
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={trend} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="gTot" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--brand)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="var(--brand)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tt} />
                <Area dataKey="Total" stroke="var(--brand)" strokeWidth={2} fill="url(#gTot)" />
                <Line type="monotone" dataKey="Answered" stroke="var(--success)" strokeWidth={2} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title="Status Mix" subtitle="Share by status type" badge="DONUT">
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={mix} dataKey="value" nameKey="name" innerRadius={60} outerRadius={100} paddingAngle={2}>
                  {mix.map((e, i) => <Cell key={i} fill={PIE_COLORS[e.name] ?? "var(--muted-foreground)"} />)}
                </Pie>
                <Tooltip contentStyle={tt} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 10 }} />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        {/* Row 2: Sender Performance */}
        <div className="grid grid-cols-1">
          <ChartCard title="Sender Performance" subtitle="Answered vs Other per sender" badge="SENDERS">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={senderPerf} layout="vertical" margin={{ top: 10, right: 12, left: 20, bottom: 0 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} />
                <YAxis dataKey="sender" type="category" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} width={70} />
                <Tooltip contentStyle={tt} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Answered" stackId="x" fill="var(--success)" />
                <Bar dataKey="Others" stackId="x" fill="var(--warning)" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        {/* Row 3: Programme Usage circular gauges */}
        <ChartCard title="Programme Usage" subtitle="Share of total requests per WFP programme" badge="GAUGES">
          <ProgrammeGauges data={progUse} />
        </ChartCard>

        {/* Row 4: Location Over Time (wide) + Sender Performance */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <ChartCard className="lg:col-span-2" title="Location Over Time" subtitle="Record volume by location on OpenStreetMap" badge="MAP" icon={<MapPin className="h-4 w-4" />}>
            <ClientOnly fallback={<div className="h-[280px] rounded-xl bg-surface-2/40 animate-pulse" />}>
              <Suspense fallback={<div className="h-[280px] rounded-xl bg-surface-2/40 animate-pulse" />}>
                <LocationMap points={locationPoints} />
              </Suspense>
            </ClientOnly>
          </ChartCard>


          <ChartCard title="Programme Performance — Trend" subtitle="Answered vs Other per programme" badge="PROGRAMME">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={programmePerf} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="programme" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                <YAxis tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} />
                <Tooltip contentStyle={tt} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Answered" fill="var(--success)" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Others" fill="var(--warning)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>
      </section>

    </div>
  );
}

function RateBar({ value, color }: { value: number; color: string }) {
  return (
    <div className="min-w-[100px]">
      <div className="flex items-center justify-between text-xs mb-1">
        <span className="font-semibold" style={{ color }}>{value.toFixed(1)}%</span>
      </div>
      <div className="h-1.5 bg-surface-2 rounded-full overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${Math.min(value,100)}%`, background: color }} />
      </div>
    </div>
  );
}

const tt = {
  background: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  fontSize: 12,
  color: "var(--foreground)",
};


function ChartCard({ title, subtitle, badge, children, className = "", icon }: { title: string; subtitle: string; badge: string; children: React.ReactNode; className?: string; icon?: React.ReactNode }) {
  return (
    <div className={`rounded-2xl bg-surface border border-border p-5 ${className}`}>
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-start gap-2">
          {icon && <span className="text-brand mt-0.5">{icon}</span>}
          <div>
            <h3 className="font-semibold">{title}</h3>
            <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>
          </div>
        </div>
        <span className="text-[10px] tracking-widest text-muted-foreground bg-surface-2 px-2 py-1 rounded">{badge}</span>
      </div>
      {children}
    </div>
  );
}

function ProgrammeGauges({ data }: { data: { name: string; value: number }[] }) {
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
      {data.map((d) => {
        const pct = (d.value / total) * 100;
        return <HalfGauge key={d.name} name={d.name} pct={pct} value={d.value} total={total} />;
      })}
    </div>
  );
}

function HalfGauge({ name, pct, value, total }: { name: string; pct: number; value: number; total: number }) {
  // Semicircle gauge: -90° (left) to +90° (right). Needle angle from pct.
  const angle = -90 + (Math.min(pct, 100) / 100) * 180;
  const rad = (angle * Math.PI) / 180;
  const cx = 100, cy = 100, nLen = 70;
  const nx = cx + nLen * Math.sin(rad);
  const ny = cy - nLen * Math.cos(rad);

  // 4 colored segments
  const segs = [
    { from: -90, to: -45, color: "#ef4444", label: "Far behind" },
    { from: -45, to: 0,   color: "#f97316", label: "Getting there" },
    { from: 0,   to: 45,  color: "#fde047", label: "On track" },
    { from: 45,  to: 90,  color: "#facc15", label: "Ahead" },
  ];
  const arc = (a1: number, a2: number, r: number) => {
    const p1x = cx + r * Math.sin((a1 * Math.PI) / 180);
    const p1y = cy - r * Math.cos((a1 * Math.PI) / 180);
    const p2x = cx + r * Math.sin((a2 * Math.PI) / 180);
    const p2y = cy - r * Math.cos((a2 * Math.PI) / 180);
    return `M ${p1x} ${p1y} A ${r} ${r} 0 0 1 ${p2x} ${p2y}`;
  };

  return (
    <div className="rounded-2xl bg-surface-2/40 border border-border p-4 flex flex-col items-center">
      <div className="text-sm font-semibold text-center mb-1">{name}</div>
      <div className="text-[11px] text-muted-foreground mb-2">{value.toLocaleString()} of {total.toLocaleString()} requests</div>
      <svg viewBox="0 0 200 130" className="w-full max-w-[240px]">
        {segs.map((s, i) => (
          <path key={i} d={arc(s.from, s.to, 72)} fill="none" stroke={s.color} strokeWidth="26" strokeLinecap="butt" />
        ))}
        {/* labels */}
        <text x="20" y="118" fontSize="7" fill="var(--muted-foreground)">Far behind</text>
        <text x="60" y="50" fontSize="7" fill="var(--muted-foreground)">Getting there</text>
        <text x="110" y="50" fontSize="7" fill="var(--muted-foreground)">On track</text>
        <text x="148" y="118" fontSize="7" fill="var(--muted-foreground)">Ahead</text>
        {/* value */}
        <text x="100" y="78" textAnchor="middle" fontSize="18" fontWeight="700" fill="var(--foreground)">{pct.toFixed(0)}%</text>
        {/* needle */}
        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="var(--foreground)" strokeWidth="3" strokeLinecap="round" />
        <circle cx={cx} cy={cy} r="7" fill="var(--foreground)" />
      </svg>
    </div>
  );
}

function Kpi({ color, label, value, sub, icon }: { color: string; label: string; value: string; sub: string; icon: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-surface border border-border p-4 relative overflow-hidden">
      <div className="absolute top-0 left-0 right-0 h-1" style={{ background: color }} />
      <div className="flex items-center justify-between">
        <div className="section-label text-[10px]">{label}</div>
        <div style={{ color }}>{icon}</div>
      </div>
      <div className="mt-2 text-2xl font-bold tracking-tight" style={{ color }}>{value}</div>
      <div className="text-[11px] text-muted-foreground mt-1">{sub}</div>
    </div>
  );
}

function OverviewCard({ icon, color, title, value, footer, ratio }: { icon: React.ReactNode; color: string; title: string; value: number; footer: string; ratio: number }) {
  return (
    <div className="rounded-2xl bg-surface border border-border p-5">
      <div className="flex items-center gap-4">
        <div className="h-12 w-12 rounded-xl grid place-items-center" style={{ background: `color-mix(in oklab, ${color} 12%, transparent)`, color }}>
          {icon}
        </div>
        <div className="flex-1">
          <div className="section-label text-[10px]">{title}</div>
          <div className="text-3xl font-bold mt-1" style={{ color }}>{value.toLocaleString()}</div>
        </div>
      </div>
      <div className="mt-4">
        <div className="text-xs text-muted-foreground mb-1.5">{footer}</div>
        <div className="h-1.5 bg-surface-2 rounded-full overflow-hidden">
          <div className="h-full rounded-full" style={{ width: `${ratio}%`, background: color }} />
        </div>
      </div>
    </div>
  );
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  );
}

function PillGroup({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { v: string; l: string }[] }) {
  return (
    <div>
      <div className="section-label text-[10px] mb-1.5">{label}</div>
      <div className="inline-flex w-full p-1 bg-surface-2 rounded-lg border border-border">
        {options.map(o => (
          <button key={o.v} onClick={() => onChange(o.v)}
            className={`flex-1 px-2 py-1.5 text-[11px] rounded-md transition-colors whitespace-nowrap ${
              value === o.v ? "bg-surface shadow-sm font-semibold" : "text-muted-foreground hover:text-foreground"
            }`}>{o.l}</button>
        ))}
      </div>
    </div>
  );
}

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <div>
      <div className="section-label text-[10px] mb-1.5">{label}</div>
      <select value={value} onChange={(e) => onChange(e.target.value)}
        className="w-full h-9 px-3 rounded-lg bg-surface border border-border text-sm outline-none focus:ring-2 focus:ring-ring/40">
        {options.map(o => <option key={o} value={o}>{o === "All" ? `All ${label}s` : o}</option>)}
      </select>
    </div>
  );
}

function DateField({ label }: { label: string }) {
  return (
    <div>
      <div className="section-label text-[10px] mb-1.5">{label}</div>
      <input type="date" className="w-full h-9 px-3 rounded-lg bg-surface border border-border text-sm outline-none focus:ring-2 focus:ring-ring/40" />
    </div>
  );
}
