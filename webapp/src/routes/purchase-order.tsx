import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppShell } from "@/components/AppShell";
import {
  ClipboardList, Plus, Search, RotateCcw, Info, FileDown, X, Trash2,
  Upload, Loader2,
} from "lucide-react";

export const Route = createFileRoute("/purchase-order")({ component: PurchaseOrderPage });

function PurchaseOrderPage() { return <AppShell><Body /></AppShell>; }

interface PurchaseOrder {
  poNumber: string;
  poDate: string;
  unit: string;
  availableSms: number;
  totalSms: number;
  availableObd: number;
  totalObd: number;
  totalAmount: number;
  discount: number;
  finalAmount: number;
  fileName?: string | null;
}

const UNITS = ["All", "Baxnaano", "VAM", "Bulsho", "Idm Co", "Relief"];
const UNIT_OPTIONS = ["Baxnaano", "VAM", "Bulsho", "Idm Co", "Relief"];
const COLUMNS = [
  "S. NO", "PO NUMBER", "PO DATE", "UNIT", "AVAILABLE SMS", "TOTAL SMS",
  "AVAILABLE OBD", "TOTAL OBD", "TOTAL AMOUNT", "DISCOUNT %", "FINAL AMOUNT PAID", "ACTIONS",
];

const money = (n: number) =>
  `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function Body() {
  const [list, setList] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);

  const [poNumber, setPoNumber] = useState("");
  const [poDate, setPoDate] = useState("");
  const [unit, setUnit] = useState("All");
  const [query, setQuery] = useState({ poNumber: "", poDate: "", unit: "All" });

  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<PurchaseOrder | null>(null);

  const load = useCallback(async (q: { poNumber: string; poDate: string; unit: string }) => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.poNumber) params.set("po_number", q.poNumber);
    if (q.poDate) params.set("po_date", q.poDate);
    if (q.unit && q.unit !== "All") params.set("unit", q.unit);
    try {
      const res = await fetch(`/api/purchase-orders?${params.toString()}`);
      const data = (await res.json()) as PurchaseOrder[];
      setList(Array.isArray(data) ? data : []);
    } catch {
      setList([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(query); }, [load, query]);

  const search = () => setQuery({ poNumber, poDate, unit });
  const reset = () => { setPoNumber(""); setPoDate(""); setUnit("All"); setQuery({ poNumber: "", poDate: "", unit: "All" }); };

  return (
    <div className="p-4 lg:p-8 max-w-[1600px] mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
            <span className="h-10 w-10 rounded-xl bg-brand/10 text-brand grid place-items-center"><ClipboardList className="h-5 w-5" /></span>
            Purchase Order
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Manage purchase orders, allocation units, and discount limits.</p>
        </div>
        <button onClick={() => setCreateOpen(true)}
          className="h-11 px-5 rounded-lg bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center gap-2 hover:opacity-90 shadow-sm shadow-brand/30">
          <Plus className="h-4 w-4" /> Create Purchase Order
        </button>
      </div>

      {/* Search & filter bar */}
      <div className="rounded-2xl bg-surface border border-border p-5">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
          <Field label="PO Number">
            <input value={poNumber} onChange={(e) => setPoNumber(e.target.value)} placeholder="e.g. PO-2024-9-2026" className={inputCls} />
          </Field>
          <Field label="PO Date">
            <input type="date" value={poDate} onChange={(e) => setPoDate(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Unit">
            <select value={unit} onChange={(e) => setUnit(e.target.value)} className={inputCls}>
              {UNITS.map((u) => <option key={u} value={u}>{u === "All" ? "All Units" : u}</option>)}
            </select>
          </Field>
          <button onClick={search}
            className="h-11 px-5 rounded-lg bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 shadow-sm shadow-brand/30">
            <Search className="h-4 w-4" /> Search
          </button>
          <button onClick={reset}
            className="h-11 px-5 rounded-lg border border-border bg-surface text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-accent">
            <RotateCcw className="h-4 w-4" /> Reset
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-surface border border-border overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <div>
            <h2 className="font-semibold">Purchase Orders</h2>
            <p className="text-xs text-muted-foreground mt-0.5">{list.length} order{list.length === 1 ? "" : "s"}</p>
          </div>
          {loading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-2 text-[11px] text-muted-foreground uppercase tracking-wider">
              <tr>{COLUMNS.map((h) => <th key={h} className="text-left px-4 py-3 whitespace-nowrap font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody>
              {list.map((po, i) => (
                <tr key={`${po.poNumber}-${i}`} className="border-t border-border hover:bg-surface-2/60">
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{i + 1}</td>
                  <td className="px-4 py-3 font-semibold font-mono text-brand">{po.poNumber}</td>
                  <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{po.poDate}</td>
                  <td className="px-4 py-3">{po.unit}</td>
                  <td className="px-4 py-3 font-mono">{po.availableSms.toLocaleString()}</td>
                  <td className="px-4 py-3 font-mono">{po.totalSms.toLocaleString()}</td>
                  <td className="px-4 py-3 font-mono">{po.availableObd.toLocaleString()}</td>
                  <td className="px-4 py-3 font-mono">{po.totalObd.toLocaleString()}</td>
                  <td className="px-4 py-3 font-mono">{money(po.totalAmount)}</td>
                  <td className="px-4 py-3 font-mono">{po.discount.toFixed(1)}%</td>
                  <td className="px-4 py-3 font-mono font-semibold text-success">{money(po.finalAmount)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <button onClick={() => setDetail(po)} title="View details"
                        className="h-8 w-8 grid place-items-center rounded-lg border border-border text-info hover:bg-info/10">
                        <Info className="h-4 w-4" />
                      </button>
                      <button onClick={() => downloadPdf(po)} title="Download PDF"
                        className="h-8 w-8 grid place-items-center rounded-lg border border-border text-muted-foreground hover:bg-accent hover:text-foreground">
                        <FileDown className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && list.length === 0 && (
                <tr><td colSpan={COLUMNS.length} className="px-4 py-12 text-center text-muted-foreground">No purchase orders match your filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {createOpen && <CreateModal onClose={() => setCreateOpen(false)} onCreated={(q) => { setCreateOpen(false); void load(q); }} />}
      {detail && <DetailsModal po={detail} onClose={() => setDetail(null)} />}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Create Purchase Order modal
// ---------------------------------------------------------------------------
interface UnitRow { unit: string; smsCount: number; smsPrice: number; obdMinutes: number; obdPrice: number; }

function CreateModal({ onClose, onCreated }: { onClose: () => void; onCreated: (q: { poNumber: string; poDate: string; unit: string }) => void }) {
  const [poNumber, setPoNumber] = useState("");
  const [poDate, setPoDate] = useState("");
  const [rows, setRows] = useState<UnitRow[]>([{ unit: "Baxnaano", smsCount: 0, smsPrice: 0, obdMinutes: 0, obdPrice: 0 }]);
  const [discount, setDiscount] = useState(0);
  const [fileName, setFileName] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const totalAmount = useMemo(
    () => rows.reduce((a, r) => a + r.smsCount * r.smsPrice + r.obdMinutes * r.obdPrice, 0),
    [rows],
  );
  const finalAmount = useMemo(() => totalAmount * (1 - discount / 100), [totalAmount, discount]);

  const updateRow = (idx: number, patch: Partial<UnitRow>) =>
    setRows((rs) => rs.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  const addRow = () => setRows((rs) => [...rs, { unit: "VAM", smsCount: 0, smsPrice: 0, obdMinutes: 0, obdPrice: 0 }]);
  const removeRow = (idx: number) => setRows((rs) => rs.filter((_, i) => i !== idx));

  const canSubmit = poNumber.trim() !== "" && poDate !== "" && rows.length > 0;

  const submit = async () => {
    if (!canSubmit || submitting) return;
    setSubmitting(true);
    const payload = {
      poNumber: poNumber.trim(),
      poDate,
      unit: rows[0]?.unit ?? "",
      smsCount: rows.reduce((a, r) => a + r.smsCount, 0),
      obdMinutes: rows.reduce((a, r) => a + r.obdMinutes, 0),
      totalAmount: Math.round(totalAmount * 100) / 100,
      discount,
      finalAmount: Math.round(finalAmount * 100) / 100,
      fileName,
      units: rows,
    };
    try {
      await fetch("/api/purchase-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch {
      // ignore network errors in the demo environment
    } finally {
      setSubmitting(false);
      onCreated({ poNumber: "", poDate: "", unit: "All" });
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-foreground/40 backdrop-blur-sm grid place-items-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl rounded-2xl bg-surface border border-border shadow-xl p-6 space-y-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-brand/10 text-brand grid place-items-center"><ClipboardList className="h-5 w-5" /></div>
            <div>
              <h2 className="font-semibold">Create Purchase Order</h2>
              <p className="text-xs text-muted-foreground">Allocate SMS and OBD units and record the amount paid.</p>
            </div>
          </div>
          <button onClick={onClose} className="h-8 w-8 grid place-items-center rounded-lg hover:bg-accent"><X className="h-4 w-4" /></button>
        </div>

        {/* Row 1 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="PO Number" required>
            <input value={poNumber} onChange={(e) => setPoNumber(e.target.value)} placeholder="e.g. PO-2024-9-2026" className={inputCls} />
          </Field>
          <Field label="PO Date" required>
            <input type="date" value={poDate} onChange={(e) => setPoDate(e.target.value)} className={inputCls} />
          </Field>
        </div>

        {/* Units allocation */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">Units Allocation</h3>
            <button onClick={addRow}
              className="h-9 px-3 rounded-lg border border-border text-sm font-medium inline-flex items-center gap-1.5 hover:bg-accent">
              <Plus className="h-4 w-4" /> Add Unit
            </button>
          </div>

          <div className="space-y-3">
            {rows.map((r, idx) => (
              <div key={idx} className="grid grid-cols-2 md:grid-cols-12 gap-3 items-end rounded-xl border border-border bg-surface-2/40 p-3">
                <div className="md:col-span-3">
                  <Field label="Unit" required>
                    <select value={r.unit} onChange={(e) => updateRow(idx, { unit: e.target.value })} className={inputCls}>
                      {UNIT_OPTIONS.map((u) => <option key={u} value={u}>{u}</option>)}
                    </select>
                  </Field>
                </div>
                <div className="md:col-span-2">
                  <Field label="SMS Count">
                    <input type="number" min={0} value={r.smsCount} onChange={(e) => updateRow(idx, { smsCount: Number(e.target.value) })} className={inputCls} />
                  </Field>
                </div>
                <div className="md:col-span-2">
                  <Field label="SMS Price">
                    <input type="number" min={0} step="0.001" value={r.smsPrice} onChange={(e) => updateRow(idx, { smsPrice: Number(e.target.value) })} className={inputCls} />
                  </Field>
                </div>
                <div className="md:col-span-2">
                  <Field label="OBD Minutes">
                    <input type="number" min={0} value={r.obdMinutes} onChange={(e) => updateRow(idx, { obdMinutes: Number(e.target.value) })} className={inputCls} />
                  </Field>
                </div>
                <div className="md:col-span-2">
                  <Field label="OBD Price / Min">
                    <input type="number" min={0} step="0.001" value={r.obdPrice} onChange={(e) => updateRow(idx, { obdPrice: Number(e.target.value) })} className={inputCls} />
                  </Field>
                </div>
                <div className="md:col-span-1 flex md:justify-center">
                  <button onClick={() => removeRow(idx)} disabled={rows.length === 1}
                    className="h-11 w-11 grid place-items-center rounded-lg border border-border text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-40">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Row 3 — totals */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 rounded-xl border border-border bg-surface-2/40 p-4">
          <Field label="Total Amount" required>
            <input readOnly value={`$${totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} className={`${inputCls} font-mono bg-surface-2`} />
          </Field>
          <Field label="Discount %">
            <input type="number" min={0} max={100} value={discount} onChange={(e) => setDiscount(Number(e.target.value))} className={inputCls} />
          </Field>
          <Field label="Final Amount Paid" required>
            <input readOnly value={`$${finalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} className={`${inputCls} font-mono font-semibold text-success bg-surface-2`} />
          </Field>
        </div>

        {/* File upload */}
        <Field label="PO File Upload" required>
          <label className="flex items-center gap-3 h-14 px-4 rounded-xl border-2 border-dashed border-border cursor-pointer hover:border-brand hover:bg-brand/5 transition-colors">
            <Upload className="h-5 w-5 text-brand" />
            <span className="text-sm flex-1 truncate">{fileName ?? "Drag & drop or click to upload PO file (PDF, XLSX, CSV)"}</span>
            <input ref={fileRef} type="file" accept=".pdf,.xlsx,.xls,.csv" className="hidden"
              onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)} />
          </label>
        </Field>

        {/* Footer */}
        <div className="flex justify-end gap-3 pt-2">
          <button onClick={onClose} className="h-11 px-6 rounded-lg border border-border bg-surface text-sm font-medium hover:bg-accent">Cancel</button>
          <button onClick={submit} disabled={!canSubmit || submitting}
            className="h-11 px-6 rounded-lg bg-success text-white text-sm font-semibold inline-flex items-center gap-2 hover:opacity-90 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed">
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />} Submit
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Details modal
// ---------------------------------------------------------------------------
function DetailsModal({ po, onClose }: { po: PurchaseOrder; onClose: () => void }) {
  const items: [string, string][] = [
    ["PO Number", po.poNumber],
    ["PO Date", po.poDate],
    ["Unit", po.unit],
    ["Available SMS", po.availableSms.toLocaleString()],
    ["Total SMS", po.totalSms.toLocaleString()],
    ["Available OBD", po.availableObd.toLocaleString()],
    ["Total OBD", po.totalObd.toLocaleString()],
    ["Total Amount", money(po.totalAmount)],
    ["Discount", `${po.discount.toFixed(1)}%`],
    ["Final Amount Paid", money(po.finalAmount)],
  ];
  return (
    <div className="fixed inset-0 z-50 bg-foreground/40 backdrop-blur-sm grid place-items-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-2xl bg-surface border border-border shadow-xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-info/10 text-info grid place-items-center"><Info className="h-5 w-5" /></div>
            <div>
              <h2 className="font-semibold">{po.poNumber}</h2>
              <p className="text-xs text-muted-foreground">Purchase order details</p>
            </div>
          </div>
          <button onClick={onClose} className="h-8 w-8 grid place-items-center rounded-lg hover:bg-accent"><X className="h-4 w-4" /></button>
        </div>
        <div className="divide-y divide-border rounded-xl border border-border overflow-hidden">
          {items.map(([k, v]) => (
            <div key={k} className="flex items-center justify-between px-4 py-2.5 text-sm">
              <span className="text-muted-foreground">{k}</span>
              <span className="font-medium font-mono">{v}</span>
            </div>
          ))}
        </div>
        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 h-10 rounded-lg border border-border text-sm font-medium hover:bg-accent">Close</button>
          <button onClick={() => downloadPdf(po)} className="flex-1 h-10 rounded-lg bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90">
            <FileDown className="h-4 w-4" /> Download PDF
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Minimal client-side PDF generator
// ---------------------------------------------------------------------------
function downloadPdf(po: PurchaseOrder) {
  const lines = [
    `Purchase Order: ${po.poNumber}`,
    `PO Date: ${po.poDate}`,
    `Unit: ${po.unit}`,
    `Available SMS: ${po.availableSms}`,
    `Total SMS: ${po.totalSms}`,
    `Available OBD: ${po.availableObd}`,
    `Total OBD: ${po.totalObd}`,
    `Total Amount: ${money(po.totalAmount)}`,
    `Discount: ${po.discount.toFixed(1)}%`,
    `Final Amount Paid: ${money(po.finalAmount)}`,
  ];
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const content = `BT /F1 14 Tf 50 800 Td 20 TL (${esc("UCP WFP - Purchase Order")}) Tj T* 0 -10 Td /F1 11 Tf ${lines
    .map((l) => `(${esc(l)}) Tj T*`)
    .join(" ")} ET`;

  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((of) => { pdf += `${String(of).padStart(10, "0")} 00000 n \n`; });
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  const url = URL.createObjectURL(new Blob([pdf], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${po.poNumber}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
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
