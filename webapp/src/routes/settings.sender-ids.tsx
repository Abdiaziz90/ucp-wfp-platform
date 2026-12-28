import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AtSign, Pencil, Trash2 } from "lucide-react";
import {
  INTERFACES,
  invalidateSenderIds,
  senderIdsApi,
  useCollection,
  type Interface,
  type SenderId,
} from "@/lib/settings-api";
import {
  Badge,
  Banner,
  Field,
  FormActions,
  FormRow,
  IconAction,
  IFACE_BADGE,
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

export const Route = createFileRoute("/settings/sender-ids")({ component: Page });

const HEAD = ["S. NO", "INTERFACE NAME", "SENDER ID", "ACTIONS"];

interface FormState {
  interfaceName: Interface;
  sender: string;
}

const BLANK: FormState = { interfaceName: "SMS", sender: "" };

function Page() {
  const { items, loading, error, reload } = useCollection(senderIdsApi);
  const [form, setForm] = useState<FormState>(BLANK);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const reset = () => {
    setForm(BLANK);
    setEditingId(null);
  };

  const edit = (s: SenderId) => {
    setEditingId(s.id);
    setForm({ interfaceName: s.interfaceName, sender: s.sender });
    setMessage(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const save = async () => {
    const isEdit = editingId != null;
    if (!form.sender.trim()) {
      setFailed(true);
      setMessage("Sender ID is required.");
      return;
    }
    setSaving(true);
    setFailed(false);
    try {
      const payload = { interfaceName: form.interfaceName, sender: form.sender.trim() };
      if (isEdit) await senderIdsApi.update(editingId, payload);
      else await senderIdsApi.create(payload);
      await reload();
      invalidateSenderIds();
      reset();
      setMessage(isEdit ? "Sender ID updated successfully." : "Sender ID added successfully.");
    } catch (e) {
      setFailed(true);
      setMessage(e instanceof Error ? e.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (s: SenderId) => {
    if (!window.confirm(`Delete sender ID “${s.sender}”?`)) return;
    try {
      await senderIdsApi.remove(s.id);
      if (editingId === s.id) reset();
      await reload();
      invalidateSenderIds();
    } catch (e) {
      setFailed(true);
      setMessage(e instanceof Error ? e.message : "Delete failed.");
    }
  };

  return (
    <div className="p-4 lg:p-6 max-w-[1600px] mx-auto space-y-4">
      <SettingsHeader
        icon={<AtSign className="h-5 w-5" />}
        title="Sender ID Configuration"
        subtitle="Map sender IDs to the delivery interface they are broadcast from."
      />

      {message && <Banner tone={failed ? "error" : "success"}>{message}</Banner>}

      <Panel>
        <PanelHeader
          title={editingId != null ? "Edit Sender ID" : "Add Sender ID"}
          subtitle="Choose an interface name and provide the sender identifier."
        />
        <div className="p-4">
          <FormRow>
            <Field label="Interface Name" className="w-[200px]">
              <select
                className={inputCls}
                value={form.interfaceName}
                onChange={(e) => setForm((f) => ({ ...f, interfaceName: e.target.value as Interface }))}
              >
                {INTERFACES.map((i) => <option key={i} value={i}>{i}</option>)}
              </select>
            </Field>
            <Field label="Sender ID" className="flex-1 min-w-[240px]">
              <input
                className={inputCls}
                value={form.sender}
                onChange={(e) => setForm((f) => ({ ...f, sender: e.target.value }))}
                placeholder="e.g. WFP-SOM"
              />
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
        <PanelHeader title="Sender IDs" subtitle={`${items.length} sender ID${items.length === 1 ? "" : "s"}`} />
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
                items.map((s, i) => (
                  <tr key={s.id} className="border-t border-border hover:bg-surface-2/60">
                    <td className={TD_MONO}>{i + 1}</td>
                    <td className={TD_CLS}>
                      <Badge tone={IFACE_BADGE[s.interfaceName] ?? "bg-muted text-slate-600"}>
                        {s.interfaceName}
                      </Badge>
                    </td>
                    <td className={`${TD_MONO} text-slate-800`}>{s.sender}</td>
                    <td className={TD_CLS}>
                      <div className="flex items-center gap-1">
                        <IconAction title="Edit" tone="brand" onClick={() => edit(s)}>
                          <Pencil className="h-4 w-4" />
                        </IconAction>
                        <IconAction title="Delete" tone="danger" onClick={() => remove(s)}>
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
