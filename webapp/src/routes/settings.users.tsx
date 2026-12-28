import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Lock, Pencil, Trash2, Unlock, Users } from "lucide-react";
import {
  departmentsApi,
  USER_ROLES,
  USER_STATUSES,
  usersApi,
  useCollection,
  type SettingsUser,
  type UserRole,
  type UserStatus,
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
  ROLE_BADGE,
  SettingsHeader,
  STATUS_BADGE,
  TableState,
  TD_CLS,
  TD_MONO,
  TH_CLS,
  THEAD_CLS,
} from "@/components/SettingsUI";

export const Route = createFileRoute("/settings/users")({ component: Page });

const HEAD = ["S. NO", "USERNAME", "ROLE", "DEPARTMENT", "EMAIL", "PHONE", "STATUS", "ACTIONS"];

interface FormState {
  username: string;
  role: UserRole;
  department: string;
  email: string;
  phone: string;
  password: string;
  status: UserStatus;
}

const BLANK: FormState = {
  username: "",
  role: "Campaign Manager",
  department: "",
  email: "",
  phone: "",
  password: "",
  status: "Active",
};

function Page() {
  const { items, loading, error, reload } = useCollection(usersApi);
  const { items: departments } = useCollection(departmentsApi);

  const [form, setForm] = useState<FormState>(BLANK);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const reset = () => {
    setForm(BLANK);
    setEditingId(null);
  };

  const edit = (u: SettingsUser) => {
    setEditingId(u.id);
    setForm({
      username: u.username,
      role: u.role,
      department: u.department,
      email: u.email,
      phone: u.phone,
      password: "",
      status: u.status,
    });
    setMessage(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const save = async () => {
    const isEdit = editingId != null;
    if (!form.username.trim()) {
      setFailed(true);
      setMessage("Username is required.");
      return;
    }
    setSaving(true);
    setFailed(false);
    try {
      const payload = {
        username: form.username.trim(),
        role: form.role,
        department: form.department,
        email: form.email.trim(),
        phone: form.phone.trim(),
        status: form.status,
        ...(form.password ? { password: form.password } : {}),
      };
      if (isEdit) await usersApi.update(editingId, payload);
      else await usersApi.create(payload);
      await reload();
      reset();
      setMessage(isEdit ? "User updated successfully." : "User added successfully.");
    } catch (e) {
      setFailed(true);
      setMessage(e instanceof Error ? e.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (u: SettingsUser) => {
    if (!window.confirm(`Delete user “${u.username}”?`)) return;
    try {
      await usersApi.remove(u.id);
      if (editingId === u.id) reset();
      await reload();
    } catch (e) {
      setFailed(true);
      setMessage(e instanceof Error ? e.message : "Delete failed.");
    }
  };

  const toggleLock = async (u: SettingsUser) => {
    try {
      await usersApi.toggleLock(u.id);
      await reload();
    } catch (e) {
      setFailed(true);
      setMessage(e instanceof Error ? e.message : "Failed to change lock state.");
    }
  };

  return (
    <div className="p-4 lg:p-6 max-w-[1600px] mx-auto space-y-4">
      <SettingsHeader
        icon={<Users className="h-5 w-5" />}
        title="User Administration"
        subtitle="Create platform users, assign roles and departments, and lock accounts when needed."
      />

      {message && <Banner tone={failed ? "error" : "success"}>{message}</Banner>}

      <Panel>
        <PanelHeader
          title={editingId != null ? "Edit User" : "Add User"}
          subtitle="Assign a role and department. Leave the password blank to keep the existing one."
        />
        <div className="p-4 space-y-3">
          <FormRow>
            <Field label="Username" className="flex-1 min-w-[160px]">
              <input className={inputCls} value={form.username} onChange={(e) => set("username", e.target.value)} placeholder="e.g. comm" />
            </Field>
            <Field label="Role" className="w-[150px]">
              <select className={inputCls} value={form.role} onChange={(e) => set("role", e.target.value as UserRole)}>
                {USER_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </Field>
            <Field label="Department" className="flex-1 min-w-[170px]">
              <select className={inputCls} value={form.department} onChange={(e) => set("department", e.target.value)}>
                <option value="">Select department…</option>
                {departments.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}
              </select>
            </Field>
            <Field label="Status" className="w-[140px]">
              <select className={inputCls} value={form.status} onChange={(e) => set("status", e.target.value as UserStatus)}>
                {USER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
          </FormRow>

          <FormRow>
            <Field label="Email" className="flex-1 min-w-[200px]">
              <input type="email" className={inputCls} value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="name@wfp.org" />
            </Field>
            <Field label="Phone" className="w-[180px]">
              <input className={inputCls} value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+252…" />
            </Field>
            <Field label={editingId != null ? "Password (blank = keep)" : "Password"} className="flex-1 min-w-[200px]">
              <input
                type="password"
                className={inputCls}
                value={form.password}
                onChange={(e) => set("password", e.target.value)}
                placeholder="••••••••"
                autoComplete="new-password"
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
        <PanelHeader title="Users" subtitle={`${items.length} user${items.length === 1 ? "" : "s"}`} />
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
                  <tr key={u.id} className="border-t border-border hover:bg-surface-2/60">
                    <td className={TD_MONO}>{i + 1}</td>
                    <td className={`${TD_CLS} font-medium whitespace-nowrap`}>{u.username}</td>
                    <td className={TD_CLS}>
                      <Badge tone={ROLE_BADGE[u.role] ?? "bg-muted text-slate-600"}>{u.role}</Badge>
                    </td>
                    <td className={`${TD_CLS} whitespace-nowrap`}>{u.department || "—"}</td>
                    <td className={`${TD_CLS} text-slate-600 whitespace-nowrap`}>{u.email || "—"}</td>
                    <td className={`${TD_MONO} whitespace-nowrap`}>{u.phone || "—"}</td>
                    <td className={TD_CLS}>
                      <Badge tone={STATUS_BADGE[u.status] ?? STATUS_BADGE.Inactive}>{u.status}</Badge>
                    </td>
                    <td className={TD_CLS}>
                      <div className="flex items-center gap-1">
                        <IconAction title="Edit" tone="brand" onClick={() => edit(u)}>
                          <Pencil className="h-4 w-4" />
                        </IconAction>
                        <IconAction
                          title={u.status === "Locked" ? "Unlock account" : "Lock account"}
                          tone={u.status === "Locked" ? "success" : "warning"}
                          onClick={() => toggleLock(u)}
                        >
                          {u.status === "Locked" ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                        </IconAction>
                        <IconAction title="Delete" tone="danger" onClick={() => remove(u)}>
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
