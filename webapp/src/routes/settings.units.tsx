import { createFileRoute } from "@tanstack/react-router";
import { Fragment, useState } from "react";
import { Info, Layers, Pencil, Trash2, X } from "lucide-react";
import { useSession, can } from "@/lib/auth";
import {
  UNIT_STATUSES,
  unitsApi,
  useCollection,
  type Unit,
  type UnitStatus,
} from "@/lib/settings-api";
import {
  Badge,
  Banner,
  Field,
  FormActions,
  FormRow,
  IconAction,
  inputCls,
  Panel,
  PanelHeader,
  SettingsHeader,
  STATUS_BADGE,
  TableState,
  TD_CLS,
  TD_MONO,
  TH_CLS,
  THEAD_CLS,
} from "@/components/SettingsUI";

export const Route = createFileRoute("/settings/units")({ component: Page });

const HEAD = [
  "S. NO", "UNIT NAME", "STATUS",
  "AVAILABLE SMS COUNT", "AVAILABLE OBD COUNT",
  "AVAILABLE WHATSAPP COUNT", "AVAILABLE EMAIL COUNT",
  "DESCRIPTION", "ACTIONS",
];

type QuotaKey = "availableSms" | "availableObd" | "availableWhatsapp" | "availableEmail";

const QUOTA_FIELDS: { key: QuotaKey; label: string }[] = [
  { key: "availableSms", label: "SMS" },
  { key: "availableObd", label: "OBD" },
  { key: "availableWhatsapp", label: "WhatsApp" },
  { key: "availableEmail", label: "Email" },
];

interface FormState {
  name: string;
  status: UnitStatus;
  description: string;
}

const BLANK: FormState = { name: "", status: "Active", description: "" };

function Page() {
  const session = useSession();
  const canEdit = can(session?.role, "settings:units:edit");
  const { items, loading, error, reload } = useCollection(unitsApi);
  const [form, setForm] = useState<FormState>(BLANK);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [balances, setBalances] = useState<Record<QuotaKey, number> | null>(null);
  const [infoId, setInfoId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const reset = () => {
    setForm(BLANK);
    setEditingId(null);
    setBalances(null);
  };

  const edit = (u: Unit) => {
    setEditingId(u.id);
    setForm({ name: u.name, status: u.status, description: u.description });
    setBalances({
      availableSms: u.availableSms,
      availableObd: u.availableObd,
      availableWhatsapp: u.availableWhatsapp,
      availableEmail: u.availableEmail,
    });
    setMessage(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const save = async () => {
    const isEdit = editingId != null;
    if (!form.name.trim()) {
      setFailed(true);
      setMessage("Unit / Programme name is required.");
      return;
    }
    setSaving(true);
    setFailed(false);
    try {
      const payload = {
        name: form.name.trim(),
        status: form.status,
        description: form.description.trim(),
        availableSms: balances?.availableSms ?? 0,
        availableObd: balances?.availableObd ?? 0,
        availableWhatsapp: balances?.availableWhatsapp ?? 0,
        availableEmail: balances?.availableEmail ?? 0,
      };
      if (isEdit) await unitsApi.update(editingId, payload);
      else await unitsApi.create(payload);
      await reload();
      reset();
      setMessage(isEdit ? "Unit updated successfully." : "Unit added successfully.");
    } catch (e) {
      setFailed(true);
      setMessage(e instanceof Error ? e.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (u: Unit) => {
    if (!window.confirm(`Delete unit “${u.name}”?`)) return;
    try {
      await unitsApi.remove(u.id);
      if (editingId === u.id) reset();
      if (infoId === u.id) setInfoId(null);
      await reload();
    } catch (e) {
      setFailed(true);
      setMessage(e instanceof Error ? e.message : "Delete failed.");
    }
  };

  return (
    <div className="p-4 lg:p-6 max-w-[1600px] mx-auto space-y-4">
      <SettingsHeader
        icon={<Layers className="h-5 w-5" />}
        title="Units"
        subtitle={canEdit ? "Manage programme units. Available balances are funded through Purchase Orders." : "Programme units (read-only). Available balances are funded through Purchase Orders."}
      />

      {message && <Banner tone={failed ? "error" : "success"}>{message}</Banner>}

      {canEdit && (
        <Panel>
          <PanelHeader
            title={editingId != null ? "Edit Unit" : "Add Unit"}
            subtitle="Balances are not set here — they are topped up via Purchase Orders."
          />
          <div className="p-4">
            <FormRow>
              <Field label="Name" className="flex-1 min-w-[190px]">
                <input className={inputCls} value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Baxnaano" />
              </Field>
              <Field label="Status" className="w-[150px]">
                <select className={inputCls} value={form.status} onChange={(e) => set("status", e.target.value as UnitStatus)}>
                  {UNIT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Description" className="flex-[2] min-w-[240px]">
                <input className={inputCls} value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="Short description of the unit" />
              </Field>
              <FormActions
                className="ml-auto"
                editing={editingId != null}
                saving={saving}
                saveLabel="Save"
                onReset={reset}
                onSave={save}
              />
            </FormRow>
          </div>
        </Panel>
      )}

      <Panel className="overflow-hidden">
        <PanelHeader title="Units" subtitle={`${items.length} unit${items.length === 1 ? "" : "s"}`} />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className={THEAD_CLS}>
              <tr>
                {HEAD.map((h) => (
                  <th key={h} className={TH_CLS}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <TableState loading={loading} error={error} empty={items.length === 0} colSpan={HEAD.length} />
              {!loading && !error &&
                items.map((u, i) => (
                  <Fragment key={u.id}>
                    <tr className="border-t border-border hover:bg-surface-2/60">
                      <td className={TD_MONO}>{i + 1}</td>
                      <td className={`${TD_CLS} font-medium whitespace-nowrap`}>{u.name}</td>
                      <td className={TD_CLS}>
                        <Badge tone={STATUS_BADGE[u.status] ?? STATUS_BADGE.Inactive}>{u.status}</Badge>
                      </td>
                      {QUOTA_FIELDS.map((q) => (
                        <td key={q.key} className={`${TD_MONO} tabular-nums`}>
                          {u[q.key].toLocaleString()}
                        </td>
                      ))}
                      <td className={`${TD_CLS} max-w-[240px]`}>
                        {u.description ? (
                          <span className="block truncate text-slate-600" title={u.description}>{u.description}</span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className={TD_CLS}>
                        <div className="flex items-center gap-1">
                          <IconAction title="Details" tone="brand" onClick={() => setInfoId((id) => (id === u.id ? null : u.id))}>
                            {infoId === u.id ? <X className="h-4 w-4" /> : <Info className="h-4 w-4" />}
                          </IconAction>
                          {canEdit && (
                            <>
                              <IconAction title="Edit" onClick={() => edit(u)}>
                                <Pencil className="h-4 w-4" />
                              </IconAction>
                              <IconAction title="Delete" tone="danger" onClick={() => remove(u)}>
                                <Trash2 className="h-4 w-4" />
                              </IconAction>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                    {infoId === u.id && (
                      <tr className="border-t border-border bg-surface-2/40">
                        <td colSpan={HEAD.length} className="px-3 py-3">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                            <div>
                              <div className="section-label mb-1">Description</div>
                              <p className="text-slate-600">{u.description || "No description provided."}</p>
                            </div>
                            <div>
                              <div className="section-label mb-1">Credit summary</div>
                              <div className="flex flex-wrap gap-2">
                                {QUOTA_FIELDS.map((q) => (
                                  <span key={q.key} className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-surface border border-border text-xs">
                                    <span className="text-slate-500">{q.label}</span>
                                    <span className="font-mono font-semibold text-slate-800 tabular-nums">{u[q.key].toLocaleString()}</span>
                                  </span>
                                ))}
                                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-brand/10 text-brand text-xs font-semibold">
                                  Total {QUOTA_FIELDS.reduce((s, q) => s + u[q.key], 0).toLocaleString()}
                                </span>
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
