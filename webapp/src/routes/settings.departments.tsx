import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Building2, Pencil, Trash2, X } from "lucide-react";
import {
  departmentsApi,
  senderIdsApi,
  useCollection,
  type Department,
} from "@/lib/settings-api";
import {
  Banner,
  Field,
  FormActions,
  FormRow,
  IconAction,
  inputCls,
  Panel,
  PanelHeader,
  SettingsHeader,
  TableState,
  TD_CLS,
  TD_MONO,
  TH_CLS,
  THEAD_CLS,
} from "@/components/SettingsUI";

export const Route = createFileRoute("/settings/departments")({ component: Page });

const HEAD = ["S. NO", "NAME", "SENDER ID", "ACTIONS"];

function Page() {
  const { items, loading, error, reload } = useCollection(departmentsApi);
  const { items: senderOptions } = useCollection(senderIdsApi);

  const [name, setName] = useState("");
  const [senderIds, setSenderIds] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const availableSenders = useMemo(
    () => Array.from(new Set(senderOptions.map((s) => s.sender))).sort(),
    [senderOptions],
  );

  const reset = () => {
    setName("");
    setSenderIds([]);
    setEditingId(null);
  };

  const edit = (d: Department) => {
    setEditingId(d.id);
    setName(d.name);
    setSenderIds(d.senderIds);
    setMessage(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const save = async () => {
    const isEdit = editingId != null;
    if (!name.trim()) {
      setFailed(true);
      setMessage("Department name is required.");
      return;
    }
    setSaving(true);
    setFailed(false);
    try {
      const payload = { name: name.trim(), senderIds };
      if (isEdit) await departmentsApi.update(editingId, payload);
      else await departmentsApi.create(payload);
      await reload();
      reset();
      setMessage(isEdit ? "Department updated successfully." : "Department added successfully.");
    } catch (e) {
      setFailed(true);
      setMessage(e instanceof Error ? e.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (d: Department) => {
    if (!window.confirm(`Delete department “${d.name}”?`)) return;
    try {
      await departmentsApi.remove(d.id);
      if (editingId === d.id) reset();
      await reload();
    } catch (e) {
      setFailed(true);
      setMessage(e instanceof Error ? e.message : "Delete failed.");
    }
  };

  return (
    <div className="p-4 lg:p-6 max-w-[1600px] mx-auto space-y-4">
      <SettingsHeader
        icon={<Building2 className="h-5 w-5" />}
        title="Departments"
        subtitle="Manage organisational departments and the sender IDs they may operate with."
      />

      {message && <Banner tone={failed ? "error" : "success"}>{message}</Banner>}

      <Panel>
        <PanelHeader
          title={editingId != null ? "Edit Department" : "Add Department"}
          subtitle="Each department can be linked to one or more sender IDs."
        />
        <div className="p-4">
          <FormRow>
            <Field label="Name" className="w-[240px]">
              <input
                className={inputCls}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Logistics"
              />
            </Field>
            <Field label="Sender IDs" className="flex-1 min-w-[320px]">
              <div className="flex items-center gap-2 flex-wrap">
                <select
                  className={`${inputCls} w-[210px]`}
                  value=""
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v && !senderIds.includes(v)) setSenderIds((s) => [...s, v]);
                  }}
                >
                  <option value="">Add sender ID…</option>
                  {availableSenders
                    .filter((s) => !senderIds.includes(s))
                    .map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                </select>
                {senderIds.length > 0 ? (
                  senderIds.map((s) => (
                    <span
                      key={s}
                      className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg bg-brand/10 text-brand text-xs font-semibold"
                    >
                      {s}
                      <button
                        type="button"
                        aria-label={`Remove ${s}`}
                        onClick={() => setSenderIds((list) => list.filter((x) => x !== s))}
                        className="hover:opacity-70"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-400">No sender IDs linked</span>
                )}
              </div>
            </Field>
            <FormActions
              className="ml-auto"
              editing={editingId != null}
              saving={saving}
              onReset={reset}
              onSave={save}
            />
          </FormRow>
        </div>
      </Panel>

      <Panel className="overflow-hidden">
        <PanelHeader title="Departments" subtitle={`${items.length} department${items.length === 1 ? "" : "s"}`} />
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
                items.map((d, i) => (
                  <tr key={d.id} className="border-t border-border hover:bg-surface-2/60">
                    <td className={TD_MONO}>{i + 1}</td>
                    <td className={`${TD_CLS} font-medium`}>{d.name}</td>
                    <td className={TD_CLS}>
                      {d.senderIds.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {d.senderIds.map((s) => (
                            <span key={s} className="inline-flex px-2 py-0.5 rounded-md bg-surface-2 border border-border font-mono text-xs text-slate-700">
                              {s}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className={TD_CLS}>
                      <div className="flex items-center gap-1">
                        <IconAction title="Edit" tone="brand" onClick={() => edit(d)}>
                          <Pencil className="h-4 w-4" />
                        </IconAction>
                        <IconAction title="Delete" tone="danger" onClick={() => remove(d)}>
                          <Trash2 className="h-4 w-4" />
                        </IconAction>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
