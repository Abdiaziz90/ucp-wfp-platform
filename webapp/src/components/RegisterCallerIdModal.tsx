import { useEffect, useMemo, useState } from "react";
import {
  getCallerIdConfig,
  normalizePhone,
  registerCorporateCallerId,
  renderStatusMessage,
  validateExcelFile,
  type CallerIdServiceConfig,
  type CorporateCallerIdRegistration,
} from "@/lib/caller-id-api";
import {
  AlertCircle, CheckCircle2, ChevronDown, Clock3, Download, FileSpreadsheet,
  PhoneOutgoing, RotateCcw, Upload, X,
} from "lucide-react";

interface FormState {
  charging_method: string;
  offer_code: string;
  notification_start_time: string;
  notification_end_time: string;
  charging_option: string;
  admin_number: string;
  company_name: string;
  status_message: string;
  numbers_file: File | null;
}

const EMPTY_FORM: FormState = {
  charging_method: "",
  offer_code: "",
  notification_start_time: "",
  notification_end_time: "",
  charging_option: "",
  admin_number: "",
  company_name: "",
  status_message: "",
  numbers_file: null,
};

type FieldErrors = Partial<Record<keyof FormState, string>>;

const inputCls =
  "w-full h-11 px-3.5 rounded-lg border border-border bg-surface text-sm outline-none focus:ring-2 focus:ring-ring/40 focus:border-ring";

export function RegisterCallerIdModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (reg: CorporateCallerIdRegistration) => void;
}) {
  const [config, setConfig] = useState<CallerIdServiceConfig | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    getCallerIdConfig()
      .then((cfg) => {
        if (!active) return;
        setConfig(cfg);
        const toDateTimeLocal = (v: string) => {
          if (!v) return "";
          if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) return v.slice(0, 16);
          if (/^\d{2}:\d{2}$/.test(v)) {
            const d = new Date();
            const pad = (n: number) => String(n).padStart(2, "0");
            return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${v}`;
          }
          return v;
        };
        setForm((prev) => ({
          ...EMPTY_FORM,
          ...prev,
          charging_method: prev.charging_method || cfg.defaults?.chargingMethod || "",
          offer_code: prev.offer_code || cfg.defaults?.offerCode || "",
          notification_start_time: prev.notification_start_time || toDateTimeLocal(cfg.defaults?.notificationStartTime || ""),
          notification_end_time: prev.notification_end_time || toDateTimeLocal(cfg.defaults?.notificationEndTime || ""),
          charging_option: prev.charging_option || cfg.defaults?.chargingOption || "",
        }));
      })
      .catch((e: unknown) => {
        if (active) setConfigError(e instanceof Error ? e.message : "Failed to load service configuration");
      });
    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setSubmitError(null);
  };

  const selectedOffer = config?.offers.find((o) => o.code === form.offer_code);
  const selectedOption = config?.chargingOptions.find((o) => o.value === form.charging_option);
  const normalizedAdmin = useMemo(
    () => (form.admin_number ? normalizePhone(form.admin_number) : null),
    [form.admin_number],
  );

  const chargingSummary = useMemo(() => {
    if (!selectedOffer || !selectedOption) return null;
    const cycleDays = selectedOffer.billingCycleDays;
    const cycle = cycleDays >= 365 ? "year" : cycleDays >= 90 ? `${Math.round(cycleDays / 30)} months` : "month";
    const renewal = selectedOption.renewable && selectedOffer.autoRenewable
      ? selectedOption.autoRenew
        ? `Auto-renews every ${cycle}.`
        : `Manual renewal every ${cycle}.`
      : "One-time charge for the current subscription period.";
    return `${selectedOffer.price} ${selectedOffer.currency} per ${cycle} charged to the admin number. ${renewal}`;
  }, [selectedOffer, selectedOption]);

  const messagePreview = useMemo(() => {
    if (!form.status_message.trim()) return "";
    return renderStatusMessage(form.status_message, form.company_name || "<company>");
  }, [form.status_message, form.company_name]);

  const validate = (cfg: CallerIdServiceConfig): FieldErrors => {
    const next: FieldErrors = {};
    if (!form.charging_method) next.charging_method = "Select a charging method";
    if (!form.offer_code) next.offer_code = "Select an offer";
    if (!form.notification_start_time) next.notification_start_time = "Select notification start time";
    if (!form.notification_end_time) next.notification_end_time = "Select notification end time";
    if (form.notification_start_time && form.notification_end_time && form.notification_end_time <= form.notification_start_time) {
      next.notification_end_time = "End time must be later than start time";
    }
    if (!form.charging_option) next.charging_option = "Select a charging option";
    if (!normalizedAdmin) next.admin_number = "Enter a valid phone number, e.g. +25261XXXXXXX";
    const company = form.company_name.trim();
    if (!company) next.company_name = "Company Name is required";
    else if (company.length > cfg.companyNameMaxLength) next.company_name = `Company Name must not exceed ${cfg.companyNameMaxLength} characters`;
    const message = form.status_message.trim();
    if (!message) next.status_message = "Status Message is required";
    else if (message.length > cfg.statusMessageMaxLength) next.status_message = `Status Message must not exceed ${cfg.statusMessageMaxLength} characters`;
    else {
      const allowed = new Set(cfg.placeholders);
      const unknown = Array.from(new Set(message.match(/<[^<>]*>/g) ?? [])).filter((p) => !allowed.has(p));
      if (unknown.length) next.status_message = `Unsupported placeholder(s): ${unknown.join(", ")}. Allowed: ${cfg.placeholders.join(", ")}`;
    }
    if (!form.numbers_file) next.numbers_file = "Upload an Excel (.xlsx) file with numbers";
    else {
      const fileError = validateExcelFile(form.numbers_file, cfg);
      if (fileError) next.numbers_file = fileError;
    }
    return next;
  };

  const reset = () => {
    setForm(EMPTY_FORM);
    setErrors({});
    setSubmitError(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    const next = validate(config);
    setErrors(next);
    if (Object.values(next).some(Boolean)) {
      setSubmitError("Please correct the highlighted fields before adding.");
      return;
    }
    if (!form.numbers_file) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const created = await registerCorporateCallerId({
        charging_method: form.charging_method,
        offer_code: form.offer_code,
        notification_start_time: form.notification_start_time,
        notification_end_time: form.notification_end_time,
        charging_option: form.charging_option,
        admin_number: form.admin_number,
        company_name: form.company_name.trim(),
        status_message: form.status_message.trim(),
        numbers_file: form.numbers_file,
      });
      onCreated(created);
      setForm(EMPTY_FORM);
      setErrors({});
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Registration failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const insertPlaceholder = (token: string) => {
    set("status_message", `${form.status_message}${form.status_message && !form.status_message.endsWith(" ") ? " " : ""}${token}`);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-foreground/40 backdrop-blur-sm flex items-start justify-center p-4 sm:p-6 overflow-y-auto" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Register Caller ID"
        className="w-full max-w-[820px] rounded-2xl bg-surface border border-border shadow-2xl my-auto">
        <div className="px-6 py-5 border-b border-border flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-brand/10 text-brand grid place-items-center shrink-0">
              <PhoneOutgoing className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight">Register Caller ID</h2>
              <p className="text-xs text-muted-foreground mt-0.5">Configure charging, notification window, status message and number upload.</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close"
            className="h-9 w-9 grid place-items-center rounded-lg hover:bg-accent text-muted-foreground hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>

        {configError && (
          <div className="mx-6 mt-5 rounded-xl border border-destructive/30 bg-destructive/5 p-4 flex items-start gap-3 text-sm">
            <AlertCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-destructive">Unable to load service configuration</div>
              <div className="text-muted-foreground mt-0.5">{configError}</div>
            </div>
          </div>
        )}

        <form onSubmit={submit} noValidate className="p-6 space-y-5">
          <Field label="Charging Method" required error={errors.charging_method}>
            <SelectInput value={form.charging_method} onChange={(v) => set("charging_method", v)}
              placeholder="Select charging method" options={(config?.chargingMethods ?? []).map((m) => ({ value: m.value, label: m.label }))} invalid={!!errors.charging_method} />
          </Field>

          <Field label="Offers" required error={errors.offer_code}>
            <SelectInput value={form.offer_code} onChange={(v) => set("offer_code", v)}
              placeholder="Select offer" options={(config?.offers ?? []).map((o) => ({ value: o.code, label: o.label }))} invalid={!!errors.offer_code} />
          </Field>

          {chargingSummary && (
            <div className="rounded-lg bg-info/5 border border-info/20 p-3 flex items-start gap-2.5 text-xs -mt-1">
              <CheckCircle2 className="h-4 w-4 text-info shrink-0 mt-0.5" />
              <span className="text-foreground">{chargingSummary}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Field label="Notification Start Time" required error={errors.notification_start_time}>
              <div className="relative">
                <Clock3 className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                <input type="datetime-local" value={form.notification_start_time}
                  onChange={(e) => set("notification_start_time", e.target.value)}
                  className={`${inputCls} pl-10 ${errors.notification_start_time ? "border-destructive" : ""}`} />
              </div>
            </Field>
            <Field label="Notification End Time" required error={errors.notification_end_time}>
              <div className="relative">
                <Clock3 className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                <input type="datetime-local" value={form.notification_end_time}
                  onChange={(e) => set("notification_end_time", e.target.value)}
                  className={`${inputCls} pl-10 ${errors.notification_end_time ? "border-destructive" : ""}`} />
              </div>
            </Field>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Field label="Charging Option" required error={errors.charging_option}>
              <SelectInput value={form.charging_option} onChange={(v) => set("charging_option", v)}
                placeholder="Select charging option" options={(config?.chargingOptions ?? []).map((o) => ({ value: o.value, label: o.label }))} invalid={!!errors.charging_option} />
              {selectedOption && <p className="text-xs text-muted-foreground mt-1.5">{selectedOption.description}</p>}
            </Field>
            <Field label="Admin Number" required error={errors.admin_number}>
              <input type="tel" inputMode="numeric" value={form.admin_number}
                onChange={(e) => set("admin_number", e.target.value)}
                placeholder="+25261XXXXXXX"
                className={`${inputCls} ${errors.admin_number ? "border-destructive" : ""}`} />
              {normalizedAdmin && normalizedAdmin !== form.admin_number.trim() && (
                <p className="text-xs text-muted-foreground mt-1.5">Normalized: <span className="font-mono text-foreground">{normalizedAdmin}</span></p>
              )}
            </Field>
          </div>

          <Field label="Company Name" required error={errors.company_name}>
            <input type="text" value={form.company_name} onChange={(e) => set("company_name", e.target.value)}
              maxLength={config?.companyNameMaxLength ?? 120} placeholder="Company name"
              className={`${inputCls} ${errors.company_name ? "border-destructive" : ""}`} />
          </Field>

          <Field label="Status Message" required error={errors.status_message}>
            <input type="text" value={form.status_message} onChange={(e) => set("status_message", e.target.value)}
              maxLength={config?.statusMessageMaxLength ?? 500}
              placeholder="e.g. <company> is calling <name> regarding your <calleridname> registration."
              className={`${inputCls} ${errors.status_message ? "border-destructive" : ""}`} />
            <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-muted-foreground mr-1">Placeholders:</span>
                {(config?.placeholders ?? ["<company>", "<name>", "<calleridname>"]).map((token) => (
                  <button key={token} type="button" onClick={() => insertPlaceholder(token)}
                    className="px-2 py-0.5 rounded-md bg-surface-2 border border-border font-mono text-[11px] text-brand hover:bg-brand/10">
                    {token}
                  </button>
                ))}
              </div>
              <span className="text-xs text-muted-foreground">{form.status_message.length} / {config?.statusMessageMaxLength ?? 500}</span>
            </div>
            {messagePreview && !errors.status_message && (
              <div className="mt-2 rounded-lg bg-surface-2 border border-border p-2.5 text-xs">
                <span className="font-semibold text-muted-foreground uppercase tracking-wider mr-2">Preview</span>
                <span className="text-foreground">{messagePreview}</span>
              </div>
            )}
          </Field>

          <Field label="Upload Numbers" required error={errors.numbers_file}>
            {form.numbers_file ? (
              <div className="rounded-xl border border-brand/30 bg-brand/5 p-4 flex items-center gap-3">
                <FileSpreadsheet className="h-5 w-5 text-brand shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-sm truncate">{form.numbers_file.name}</div>
                  <div className="text-xs text-muted-foreground">{(form.numbers_file.size / 1024).toFixed(1)} KB · Ready to validate on submit</div>
                </div>
                <button type="button" onClick={() => set("numbers_file", null)} aria-label="Remove file"
                  className="h-8 w-8 grid place-items-center rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <label className={`group border-2 border-dashed rounded-xl p-5 cursor-pointer hover:border-brand hover:bg-brand/5 transition-colors flex items-center gap-4 ${errors.numbers_file ? "border-destructive" : "border-border"}`}>
                <div className="h-10 w-10 rounded-lg bg-surface-2 grid place-items-center text-brand shrink-0 group-hover:bg-brand/10">
                  <Upload className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-sm">Upload Excel (.xlsx) File</div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    Columns: {(config?.templateColumns ?? ["phone_number", "name", "calleridname"]).join(", ")} · max {(config?.maxUploadRows ?? 5000).toLocaleString()} rows
                  </div>
                </div>
                <input type="file" accept={(config?.allowedExtensions ?? [".xlsx"]).join(",")} className="hidden"
                  onChange={(e) => set("numbers_file", e.target.files?.[0] ?? null)} />
              </label>
            )}
          </Field>

          {submitError && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-3.5 flex items-start gap-3 text-sm">
              <AlertCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
              <span className="text-destructive font-medium">{submitError}</span>
            </div>
          )}

          <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-3">
            <a href="/api/caller-id/sample-excel" download="corporate_caller_id_sample.xlsx"
              className="h-10 px-4 rounded-lg border border-border bg-surface text-sm font-medium inline-flex items-center gap-2 hover:bg-accent">
              <Download className="h-4 w-4 text-brand" /> Download Sample Excel File
            </a>
            <div className="flex items-center gap-3 ml-auto">
              <button type="button" onClick={reset}
                className="h-10 px-5 rounded-lg border border-border bg-surface text-sm font-medium hover:bg-accent inline-flex items-center gap-2">
                <RotateCcw className="h-4 w-4" /> Reset
              </button>
              <button type="submit" disabled={submitting || !config}
                className="h-10 px-6 rounded-lg bg-brand text-brand-foreground text-sm font-semibold hover:opacity-90 disabled:opacity-50 inline-flex items-center gap-2 shadow-sm shadow-brand/30 min-w-[120px] justify-center">
                <PhoneOutgoing className="h-4 w-4" /> {submitting ? "Adding..." : "Add"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({ label, required, error, children }: { label: string; required?: boolean; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium mb-1.5">{label} {required && <span className="text-destructive">*</span>}</label>
      {children}
      {error && <p className="text-xs text-destructive mt-1.5 flex items-center gap-1"><AlertCircle className="h-3.5 w-3.5" />{error}</p>}
    </div>
  );
}

function SelectInput({ value, onChange, placeholder, options, invalid }: {
  value: string; onChange: (value: string) => void; placeholder: string; options: { value: string; label: string }[]; invalid?: boolean;
}) {
  const optionStyle = { color: "#0F172A", background: "#FFFFFF", fontWeight: 600 } as const;
  return (
    <div className="relative">
      <select value={value} onChange={(e) => onChange(e.target.value)}
        className={`w-full h-11 pl-3.5 pr-9 appearance-none rounded-lg border bg-surface text-sm font-semibold text-[#0F172A] outline-none focus:ring-2 focus:ring-ring/40 focus:border-ring ${invalid ? "border-destructive" : "border-border"}`}>
        <option value="" disabled style={optionStyle}>{placeholder}</option>
        {options.map((o) => <option key={o.value} value={o.value} style={optionStyle}>{o.label}</option>)}
      </select>
      <ChevronDown className="h-4 w-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
    </div>
  );
}
