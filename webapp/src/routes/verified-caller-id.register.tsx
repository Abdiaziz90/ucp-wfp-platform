import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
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
  ArrowLeft, AlertCircle, CheckCircle2, ChevronDown, Clock3, Download, FileSpreadsheet,
  PhoneOutgoing, RotateCcw, ShieldCheck, Upload, X,
} from "lucide-react";

export const Route = createFileRoute("/verified-caller-id/register")({ component: RegisterCallerId });

function RegisterCallerId() {
  return <AppShell><Body /></AppShell>;
}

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

function Body() {
  const navigate = useNavigate();
  const [config, setConfig] = useState<CallerIdServiceConfig | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    getCallerIdConfig()
      .then((cfg) => {
        if (!active) return;
        setConfig(cfg);
        setForm({
          ...EMPTY_FORM,
          charging_method: cfg.defaults?.chargingMethod ?? "",
          offer_code: cfg.defaults?.offerCode ?? "",
          notification_start_time: cfg.defaults?.notificationStartTime ?? "",
          notification_end_time: cfg.defaults?.notificationEndTime ?? "",
          charging_option: cfg.defaults?.chargingOption ?? "",
        });
      })
      .catch((e: unknown) => {
        if (active) setConfigError(e instanceof Error ? e.message : "Failed to load service configuration");
      });
    return () => {
      active = false;
    };
  }, []);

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
        ? `Auto-renews every ${cycle} according to the selected plan.`
        : `Manual renewal required every ${cycle} according to the selected plan.`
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
    if (!form.notification_start_time) next.notification_start_time = "Select a notification start time";
    if (!form.notification_end_time) next.notification_end_time = "Select a notification end time";
    if (form.notification_start_time && form.notification_end_time &&
        form.notification_end_time <= form.notification_start_time) {
      next.notification_end_time = "End time must be later than start time";
    }
    if (!form.charging_option) next.charging_option = "Select a charging option";
    if (!normalizedAdmin) next.admin_number = "Enter a valid phone number, e.g. +25261XXXXXXXX";
    const company = form.company_name.trim();
    if (!company) next.company_name = "Company Name is required";
    else if (company.length > cfg.companyNameMaxLength) {
      next.company_name = `Company Name must not exceed ${cfg.companyNameMaxLength} characters`;
    }

    const message = form.status_message.trim();
    if (!message) next.status_message = "Status Message is required";
    else if (message.length > cfg.statusMessageMaxLength) {
      next.status_message = `Status Message must not exceed ${cfg.statusMessageMaxLength} characters`;
    } else {
      const allowed = new Set(cfg.placeholders);
      const unknown = Array.from(new Set(message.match(/<[^<>]*>/g) ?? [])).filter((p) => !allowed.has(p));
      if (unknown.length) {
        next.status_message = `Unsupported placeholder(s): ${unknown.join(", ")}. Allowed: ${cfg.placeholders.join(", ")}`;
      }
    }

    if (!form.numbers_file) next.numbers_file = "Upload an Excel (.xlsx) file with numbers";
    else {
      const fileError = validateExcelFile(form.numbers_file, cfg);
      if (fileError) next.numbers_file = fileError;
    }
    return next;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    const next = validate(config);
    setErrors(next);
    setSubmitError(null);
    if (Object.values(next).some(Boolean)) {
      setSubmitError("Please correct the highlighted fields before registering.");
      return;
    }
    if (!form.numbers_file) return;
    setSubmitting(true);
    try {
      const created: CorporateCallerIdRegistration = await registerCorporateCallerId({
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
      await navigate({
        to: "/verified-caller-id",
        state: {
          flash: `${created.reference} registered for ${created.company_name} with ${created.numbers_count} number${created.numbers_count === 1 ? "" : "s"}.`,
        },
      });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Registration failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setForm(EMPTY_FORM);
    setErrors({});
    setSubmitError(null);
  };

  const insertPlaceholder = (token: string) => {
    set("status_message", `${form.status_message}${form.status_message && !form.status_message.endsWith(" ") ? " " : ""}${token}`);
  };

  return (
    <div className="p-4 lg:p-8 max-w-[1500px] mx-auto space-y-6">
      <div className="text-xs text-muted-foreground flex items-center gap-2">
        <Link to="/verified-caller-id" className="hover:text-foreground">Verified Caller ID</Link>
        <span>/</span>
        <span className="text-foreground">Register Caller ID</span>
      </div>

      <div className="rounded-2xl bg-surface border border-border shadow-sm overflow-hidden">
        <div className="px-6 lg:px-8 py-6 border-b border-border flex items-center justify-between gap-4 bg-gradient-to-r from-surface to-surface-2">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-brand/10 text-brand grid place-items-center shrink-0">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Register Corporate Caller ID</h1>
              <p className="text-sm text-muted-foreground mt-0.5">
                Configure charging, notification windows, status messaging and bulk numbers for corporate Caller IDs.
              </p>
            </div>
          </div>
          <Link to="/verified-caller-id"
            className="h-10 px-4 rounded-lg border border-border text-sm font-medium inline-flex items-center gap-2 hover:bg-accent shrink-0">
            <ArrowLeft className="h-4 w-4" /> Back to Caller ID
          </Link>
        </div>

        {configError && (
          <div className="mx-6 lg:mx-8 mt-6 rounded-xl border border-destructive/30 bg-destructive/5 p-4 flex items-start gap-3 text-sm">
            <AlertCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-destructive">Unable to load service configuration</div>
              <div className="text-muted-foreground mt-0.5">{configError}</div>
            </div>
          </div>
        )}

        {config && (
          <div className="p-6 lg:p-8 space-y-8">
            <div className="rounded-xl border border-border bg-surface-2/60 p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-lg bg-info/10 text-info grid place-items-center shrink-0">
                  <FileSpreadsheet className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-semibold text-sm">Download Sample Excel File</h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Use the official bulk registration template ({config.templateColumns.join(", ")}) ·
                    {config.allowedExtensions.join(" / ")} · max {config.maxUploadRows.toLocaleString()} rows
                  </p>
                </div>
              </div>
              <a href="/api/caller-id/sample-excel" download="corporate_caller_id_sample.xlsx"
                className="h-10 px-5 rounded-lg border border-border bg-surface text-sm font-semibold inline-flex items-center gap-2 hover:bg-accent shadow-sm">
                <Download className="h-4 w-4 text-brand" /> Download Sample Excel File
              </a>
            </div>

            <form onSubmit={submit} noValidate className="space-y-8">
              <Section title="Service & Charging">
                <Field label="Charging Method" required error={errors.charging_method}>
                  <SelectInput
                    value={form.charging_method}
                    onChange={(v) => set("charging_method", v)}
                    placeholder="Select charging method"
                    options={config.chargingMethods.map((m) => ({ value: m.value, label: m.label }))}
                    invalid={!!errors.charging_method}
                  />
                </Field>

                <Field label="Offers" required error={errors.offer_code}>
                  <SelectInput
                    value={form.offer_code}
                    onChange={(v) => set("offer_code", v)}
                    placeholder="Select offer"
                    options={config.offers.map((o) => ({ value: o.code, label: o.label }))}
                    invalid={!!errors.offer_code}
                  />
                </Field>

                {chargingSummary && (
                  <div className="rounded-lg bg-info/5 border border-info/20 p-3.5 flex items-start gap-2.5 text-xs">
                    <CheckCircle2 className="h-4 w-4 text-info shrink-0 mt-0.5" />
                    <span className="text-foreground">{chargingSummary}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <Field label="Notification Start Time" required error={errors.notification_start_time}>
                    <div className="relative">
                      <Clock3 className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                      <input type="time" value={form.notification_start_time}
                        onChange={(e) => set("notification_start_time", e.target.value)}
                        className={`${inputCls} pl-10 ${errors.notification_start_time ? "border-destructive" : ""}`} />
                    </div>
                  </Field>
                  <Field label="Notification End Time" required error={errors.notification_end_time}>
                    <div className="relative">
                      <Clock3 className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                      <input type="time" value={form.notification_end_time}
                        onChange={(e) => set("notification_end_time", e.target.value)}
                        className={`${inputCls} pl-10 ${errors.notification_end_time ? "border-destructive" : ""}`} />
                    </div>
                  </Field>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <Field label="Charging Option" required error={errors.charging_option}>
                    <SelectInput
                      value={form.charging_option}
                      onChange={(v) => set("charging_option", v)}
                      placeholder="Select charging option"
                      options={config.chargingOptions.map((o) => ({ value: o.value, label: o.label }))}
                      invalid={!!errors.charging_option}
                    />
                    {selectedOption && (
                      <p className="text-xs text-muted-foreground mt-1.5">{selectedOption.description}</p>
                    )}
                  </Field>
                  <Field label="Admin Number" required error={errors.admin_number}>
                    <input type="tel" value={form.admin_number}
                      onChange={(e) => set("admin_number", e.target.value)}
                      placeholder="+25261XXXXXXXX"
                      className={`${inputCls} ${errors.admin_number ? "border-destructive" : ""}`} />
                    {normalizedAdmin && normalizedAdmin !== form.admin_number.trim() && (
                      <p className="text-xs text-muted-foreground mt-1.5">Normalized: <span className="font-mono text-foreground">{normalizedAdmin}</span></p>
                    )}
                  </Field>
                </div>
              </Section>

              <Section title="Corporate Identity & Messaging">
                <Field label="Company Name" required error={errors.company_name}>
                  <input type="text" value={form.company_name}
                    onChange={(e) => set("company_name", e.target.value)}
                    maxLength={config.companyNameMaxLength}
                    placeholder="e.g. WFP Somalia"
                    className={`${inputCls} ${errors.company_name ? "border-destructive" : ""}`} />
                </Field>

                <Field label="Status Message" required error={errors.status_message}>
                  <textarea rows={5} value={form.status_message}
                    onChange={(e) => set("status_message", e.target.value)}
                    maxLength={config.statusMessageMaxLength}
                    placeholder="e.g. <company> is calling <name> regarding your <calleridname> registration."
                    className={`w-full p-3.5 rounded-lg border border-border bg-surface text-sm outline-none focus:ring-2 focus:ring-ring/40 focus:border-ring resize-y ${errors.status_message ? "border-destructive" : ""}`} />
                  <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs text-muted-foreground mr-1">Insert placeholder:</span>
                      {config.placeholders.map((token) => (
                        <button key={token} type="button" onClick={() => insertPlaceholder(token)}
                          className="px-2 py-0.5 rounded-md bg-surface-2 border border-border font-mono text-xs text-brand hover:bg-brand/10">
                          {token}
                        </button>
                      ))}
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {form.status_message.length} / {config.statusMessageMaxLength}
                    </span>
                  </div>
                  {messagePreview && !errors.status_message && (
                    <div className="mt-3 rounded-lg bg-surface-2 border border-border p-3 text-xs">
                      <span className="font-semibold text-muted-foreground uppercase tracking-wider mr-2">Preview</span>
                      <span className="text-foreground">{messagePreview}</span>
                    </div>
                  )}
                </Field>
              </Section>

              <Section title="Bulk Numbers">
                <Field label="Upload Numbers" required error={errors.numbers_file}>
                  {form.numbers_file ? (
                    <div className="rounded-xl border-2 border-brand/40 bg-brand/5 p-5 flex items-center gap-3">
                      <FileSpreadsheet className="h-6 w-6 text-brand shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-sm truncate">{form.numbers_file.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {(form.numbers_file.size / 1024).toFixed(1)} KB · Ready to validate on submit
                        </div>
                      </div>
                      <button type="button" onClick={() => set("numbers_file", null)}
                        aria-label="Remove file"
                        className="h-8 w-8 grid place-items-center rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <label className={`group border-2 border-dashed rounded-xl p-7 cursor-pointer hover:border-brand hover:bg-brand/5 transition-colors block text-center ${
                      errors.numbers_file ? "border-destructive" : "border-border"
                    }`}>
                      <Upload className="h-6 w-6 text-brand mx-auto mb-2" />
                      <div className="font-semibold text-sm">Upload Excel (.xlsx) File</div>
                      <div className="text-xs text-muted-foreground mt-1">
                        Columns: {config.templateColumns.join(", ")} · max {config.maxUploadRows.toLocaleString()} rows · {Math.round(config.maxUploadBytes / (1024 * 1024))} MB
                      </div>
                      <input type="file" accept={config.allowedExtensions.join(",")} className="hidden"
                        onChange={(e) => set("numbers_file", e.target.files?.[0] ?? null)} />
                    </label>
                  )}
                </Field>
              </Section>

              {submitError && (
                <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 flex items-start gap-3 text-sm">
                  <AlertCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
                  <span className="text-destructive font-medium">{submitError}</span>
                </div>
              )}

              <div className="pt-5 border-t border-border flex flex-wrap items-center justify-end gap-3">
                <button type="button" onClick={() => navigate({ to: "/verified-caller-id" })}
                  className="h-11 px-6 rounded-lg border border-border bg-surface text-sm font-medium hover:bg-accent min-w-[120px]">
                  Cancel
                </button>
                <button type="button" onClick={reset}
                  className="h-11 px-6 rounded-lg border border-border bg-surface text-sm font-medium hover:bg-accent inline-flex items-center justify-center gap-2 min-w-[120px]">
                  <RotateCcw className="h-4 w-4" /> Reset
                </button>
                <button type="submit" disabled={submitting}
                  className="h-11 px-8 rounded-lg bg-brand text-brand-foreground text-sm font-semibold hover:opacity-90 disabled:opacity-50 inline-flex items-center justify-center gap-2 min-w-[180px] shadow-sm shadow-brand/30">
                  <PhoneOutgoing className="h-4 w-4" /> {submitting ? "Registering…" : "Register"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-5">
      <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground border-b border-border pb-2.5">{title}</h2>
      <div className="space-y-5">{children}</div>
    </div>
  );
}

function Field({ label, required, error, children }: {
  label: string;
  required?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-sm font-medium mb-1.5">{label} {required && <span className="text-destructive">*</span>}</label>
      {children}
      {error && <p className="text-xs text-destructive mt-1.5 flex items-center gap-1"><AlertCircle className="h-3.5 w-3.5" />{error}</p>}
    </div>
  );
}

function SelectInput({ value, onChange, placeholder, options, invalid }: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  options: { value: string; label: string }[];
  invalid?: boolean;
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
