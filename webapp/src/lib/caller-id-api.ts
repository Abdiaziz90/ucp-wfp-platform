export interface ChargingMethod {
  value: string;
  label: string;
}

export interface CallerIdOffer {
  code: string;
  label: string;
  price: number;
  currency: string;
  billingCycleDays: number;
  autoRenewable: boolean;
}

export interface ChargingOption {
  value: string;
  label: string;
  description: string;
  autoRenew: boolean;
  renewable: boolean;
}

export interface CallerIdServiceConfig {
  chargingMethods: ChargingMethod[];
  offers: CallerIdOffer[];
  chargingOptions: ChargingOption[];
  placeholders: string[];
  templateColumns: string[];
  maxUploadRows: number;
  maxUploadBytes: number;
  allowedExtensions: string[];
  companyNameMaxLength: number;
  statusMessageMaxLength: number;
  defaults: {
    chargingMethod: string;
    offerCode: string;
    chargingOption: string;
    notificationStartTime: string;
    notificationEndTime: string;
  };
}

export interface CorporateCallerIdNumber {
  id: number;
  registration_id: number;
  phone_number: string;
  name: string | null;
  calleridname: string | null;
}

export interface CorporateCallerIdRegistration {
  id: number;
  reference: string;
  charging_method: string;
  offer_code: string;
  offer_label: string;
  notification_start_time: string;
  notification_end_time: string;
  charging_option: string;
  charging_option_label: string;
  admin_number: string;
  company_name: string;
  status_message: string;
  upload_file_name: string;
  numbers_count: number;
  charge_amount: number | null;
  charge_currency: string | null;
  renewal_cycle_days: number | null;
  auto_renew: boolean;
  next_renewal_at: string | null;
  status: "Active" | "Pending" | "Suspended";
  created_at: string;
  numbers: CorporateCallerIdNumber[];
}

export interface CorporateCallerIdForm {
  charging_method: string;
  offer_code: string;
  notification_start_time: string;
  notification_end_time: string;
  charging_option: string;
  admin_number: string;
  company_name: string;
  status_message: string;
  numbers_file: File;
}

const BASE = "/api/caller-id";

async function parseError(res: Response): Promise<string> {
  let detail = `Request failed (${res.status})`;
  try {
    const body = (await res.json()) as { detail?: unknown };
    if (typeof body.detail === "string") detail = body.detail;
    else if (Array.isArray(body.detail) && body.detail[0]?.msg) detail = body.detail[0].msg;
  } catch {
    /* keep default */
  }
  return detail;
}

export async function getCallerIdConfig(): Promise<CallerIdServiceConfig> {
  const res = await fetch(`${BASE}/config`);
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as CallerIdServiceConfig;
}

export async function listCorporateCallerIdRegistrations(): Promise<CorporateCallerIdRegistration[]> {
  const res = await fetch(`${BASE}/registrations`);
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as CorporateCallerIdRegistration[];
}

export async function registerCorporateCallerId(
  form: CorporateCallerIdForm,
): Promise<CorporateCallerIdRegistration> {
  const body = new FormData();
  body.append("charging_method", form.charging_method);
  body.append("offer_code", form.offer_code);
  body.append("notification_start_time", form.notification_start_time);
  body.append("notification_end_time", form.notification_end_time);
  body.append("charging_option", form.charging_option);
  body.append("admin_number", form.admin_number);
  body.append("company_name", form.company_name);
  body.append("status_message", form.status_message);
  body.append("numbers_file", form.numbers_file);
  const res = await fetch(`${BASE}/registrations`, { method: "POST", body });
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as CorporateCallerIdRegistration;
}

export function normalizePhone(input: string): string | null {
  let text = input.trim();
  if (text.endsWith(".0") && /^\d+\.0$/.test(text)) text = text.slice(0, -2);
  const cleaned = text.replace(/[\s\-()]/g, "");
  if (!cleaned) return null;
  let digits: string;
  if (cleaned.startsWith("+")) digits = cleaned.slice(1);
  else if (cleaned.startsWith("00")) digits = cleaned.slice(2);
  else if (cleaned.startsWith("0")) digits = "252" + cleaned.slice(1);
  else if (cleaned.startsWith("252")) digits = cleaned;
  else if (/^61\d{7}$/.test(cleaned)) digits = "252" + cleaned;
  else digits = cleaned;
  return /^\d{9,15}$/.test(digits) ? "+" + digits : null;
}

export function renderStatusMessage(
  template: string,
  company: string,
  name = "Beneficiary",
  calleridname?: string,
): string {
  return template
    .replaceAll("<company>", company || "")
    .replaceAll("<name>", name || "Beneficiary")
    .replaceAll("<calleridname>", calleridname || company || "");
}

export function validateExcelFile(file: File, config: CallerIdServiceConfig): string | null {
  const ext = file.name.includes(".") ? "." + file.name.split(".").pop()!.toLowerCase() : "";
  const allowed = config.allowedExtensions.map((e) => e.toLowerCase());
  if (!allowed.includes(ext)) {
    return `Unsupported file type '${ext || "(none)"}'. Upload an Excel (.xlsx) file.`;
  }
  if (file.size > config.maxUploadBytes) {
    return `File is too large. Maximum allowed size is ${Math.round(config.maxUploadBytes / (1024 * 1024))} MB.`;
  }
  if (file.size === 0) return "The uploaded Excel file is empty";
  return null;
}
