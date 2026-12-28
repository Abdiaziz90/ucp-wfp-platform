import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { UnitSelect } from "@/components/UnitSelect";
import { SenderIdSelect } from "@/components/SenderIdSelect";
import {
  Megaphone, Upload, ChevronDown, Calendar, Check, Users, Globe, Send, Download,
} from "lucide-react";

export const Route = createFileRoute("/create-campaign")({ component: CreateCampaign });

function CreateCampaign() {
  return <AppShell><Body /></AppShell>;
}

function Body() {
  const [scheduleLater, setScheduleLater] = useState(false);
  const [iface, setIface] = useState<"OBD" | "SMS">("OBD");
  const [senderId, setSenderId] = useState("");
  const [primaryUnit, setPrimaryUnit] = useState("");
  const [secondaryUnit, setSecondaryUnit] = useState("");

  return (
    <div className="p-4 lg:p-8 max-w-[1500px] mx-auto space-y-6">
      <div className="text-xs text-muted-foreground">
        <Link to="/" className="hover:text-foreground">Dashboard</Link>
        <span className="mx-2">/</span>
        <span className="text-foreground">Create Campaign</span>
      </div>

      <div className="rounded-2xl bg-surface border border-border shadow-sm overflow-hidden">
        <div className="px-8 py-6 border-b border-border flex items-center justify-between bg-gradient-to-r from-surface to-surface-2">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-violet/10 text-violet grid place-items-center">
              <Megaphone className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Create Campaign</h1>
              <p className="text-sm text-muted-foreground">One-way outbound communication (OBD · SMS)</p>
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-2">
          {/* LEFT — Survey-style config */}
          <div className="p-8 space-y-6 border-r border-border">
            <Section title="Campaign Details">
              <Field label="Name" required>
                <input placeholder="e.g. December Distribution Alert" className={inputCls} />
              </Field>
              <Field label="Department" required>
                <SelectInput placeholder="Select department" options={["Baxnano", "VAM", "Relief"]} />
              </Field>
            </Section>

            <Section title="Schedule">
              <div className="grid grid-cols-2 gap-3">
                <RadioCard checked={!scheduleLater} onClick={() => setScheduleLater(false)} icon={<Check className="h-4 w-4" />} title="Schedule Now" desc="Send immediately upon submit" />
                <RadioCard checked={scheduleLater} onClick={() => setScheduleLater(true)} icon={<Calendar className="h-4 w-4" />} title="Schedule Later" desc="Pick a future date & time" />
              </div>
              {scheduleLater && (
                <div className="grid grid-cols-2 gap-3 mt-3">
                  <Field label="Date"><input type="date" className={inputCls} /></Field>
                  <Field label="Time"><input type="time" className={inputCls} /></Field>
                </div>
              )}
            </Section>

            <Section title="Channel">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Campaign Interface" required>
                  <div className="relative">
                    <select value={iface} onChange={e => setIface(e.target.value as "OBD" | "SMS")}
                      className="w-full h-11 pl-3.5 pr-9 appearance-none rounded-lg border border-border bg-surface text-sm font-semibold text-[#0F172A] outline-none focus:ring-2 focus:ring-ring/40 focus:border-ring">
                      <option value="OBD" style={{ color: "#0F172A", background: "#FFFFFF", fontWeight: 600 }}>OBD</option>
                      <option value="SMS" style={{ color: "#0F172A", background: "#FFFFFF", fontWeight: 600 }}>SMS</option>
                    </select>
                    <ChevronDown className="h-4 w-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                  </div>
                </Field>
                <Field label="Sender ID" required>
                  <SenderIdSelect iface={iface} value={senderId} onChange={setSenderId} placeholder="Select sender ID" required />
                </Field>
                <Field label="Primary Charging Unit">
                  <UnitSelect iface={iface} value={primaryUnit} onChange={setPrimaryUnit} placeholder="Select unit" />
                </Field>
                <Field label="Secondary Charging Unit">
                  <UnitSelect iface={iface} value={secondaryUnit} onChange={setSecondaryUnit} placeholder="Select unit (optional)" includeNone />
                </Field>
              </div>
            </Section>

            <Section title="Location">
              <Field label="Target Location">
                <input placeholder="e.g. Mogadishu, Banadir" className={inputCls} />
              </Field>
            </Section>
          </div>

          {/* RIGHT — Audience & message */}
          <div className="p-8 space-y-6 bg-surface-2/40">
            <div>
              <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
                <Users className="h-5 w-5 text-brand" /> Target Audience
              </h2>
              <p className="text-sm text-muted-foreground mt-1">Upload contacts and craft your campaign content</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="group border-2 border-dashed border-border rounded-xl p-5 cursor-pointer hover:border-brand hover:bg-brand/5 transition-colors block">
                <Upload className="h-5 w-5 text-brand mb-2" />
                <div className="font-semibold text-sm">Upload Audience</div>
                <div className="text-xs text-muted-foreground mt-0.5">XLSX or CSV · max 50k rows</div>
                <input type="file" accept=".csv,.xlsx" className="hidden" />
              </label>
              <button className="border-2 border-border rounded-xl p-5 text-left bg-surface hover:bg-accent transition-colors">
                <Download className="h-5 w-5 text-muted-foreground mb-2" />
                <div className="font-semibold text-sm">Sample XLSX</div>
                <div className="text-xs text-muted-foreground mt-0.5">Download template</div>
              </button>
            </div>

            {iface === "SMS" ? (
              <Field label="Message Content" required>
                <textarea rows={6} placeholder="Type your SMS message…" className={`${inputCls} h-auto py-3 resize-none`} />
                <div className="text-xs text-muted-foreground mt-1">0 / 160 characters · 1 segment</div>
              </Field>
            ) : (
              <div>
                <label className="block text-sm font-semibold mb-2">Voice Recording</label>
                <label className="flex flex-col items-center justify-center border-2 border-dashed border-border rounded-xl p-6 text-center cursor-pointer hover:border-brand hover:bg-brand/5">
                  <Upload className="h-5 w-5 text-brand mb-2" />
                  <div className="font-semibold text-sm">Upload voice file (MP3/WAV)</div>
                  <div className="text-xs text-muted-foreground mt-0.5">Used as the OBD message</div>
                  <input type="file" accept="audio/*" className="hidden" />
                </label>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <Field label="Retry Count"><input type="number" defaultValue={3} className={inputCls} /></Field>
              <Field label={<span className="flex items-center gap-1.5"><Globe className="h-3.5 w-3.5" /> Language</span>}>
                <SelectInput placeholder="English" options={["English", "Somali", "Arabic"]} />
              </Field>
            </div>
          </div>
        </div>

        <div className="px-8 py-5 border-t border-border bg-surface flex flex-wrap gap-3 justify-end">
          <button className="h-11 px-6 rounded-lg border border-border bg-surface text-sm font-medium hover:bg-accent min-w-[160px]">Save as Draft</button>
          <button className="h-11 px-6 rounded-lg bg-brand text-brand-foreground text-sm font-semibold hover:opacity-90 min-w-[200px] shadow-sm shadow-brand/30 inline-flex items-center justify-center gap-2">
            <Send className="h-4 w-4" /> Launch Campaign
          </button>
        </div>
      </div>
    </div>
  );
}

const inputCls = "w-full h-11 px-3.5 rounded-lg border border-border bg-surface text-sm outline-none focus:ring-2 focus:ring-ring/40 focus:border-ring";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">{title}</h3>
      <div className="space-y-3">{children}</div>
    </div>
  );
}
function Field({ label, required, children }: { label: React.ReactNode; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium mb-1.5">{label} {required && <span className="text-destructive">*</span>}</label>
      {children}
    </div>
  );
}
function SelectInput({ placeholder, options }: { placeholder: string; options: string[] }) {
  const optionStyle = { color: "#0F172A", background: "#FFFFFF", fontWeight: 600 } as const;
  return (
    <div className="relative">
      <select defaultValue="" className="w-full h-11 pl-3.5 pr-9 appearance-none rounded-lg border border-border bg-surface text-sm font-semibold text-[#0F172A] outline-none focus:ring-2 focus:ring-ring/40 focus:border-ring">
        <option value="" disabled style={optionStyle}>{placeholder}</option>
        {options.map(o => <option key={o} value={o} style={optionStyle}>{o}</option>)}
      </select>
      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
    </div>
  );
}
function RadioCard({ checked, onClick, icon, title, desc }: { checked: boolean; onClick: () => void; icon: React.ReactNode; title: string; desc: string }) {
  return (
    <button type="button" onClick={onClick}
      className={`text-left p-4 rounded-xl border-2 transition-all ${checked ? "border-brand bg-brand/5 shadow-sm" : "border-border bg-surface hover:border-muted-foreground/30"}`}>
      <div className="flex items-start gap-3">
        <div className={`h-5 w-5 rounded-full border-2 grid place-items-center mt-0.5 ${checked ? "border-brand bg-brand text-brand-foreground" : "border-border"}`}>
          {checked && icon}
        </div>
        <div className="flex-1">
          <div className="font-semibold text-sm">{title}</div>
          <div className="text-xs text-muted-foreground mt-0.5">{desc}</div>
        </div>
      </div>
    </button>
  );
}
