import { useEffect, useState, type FormEvent } from "react";
import { KeyRound } from "lucide-react";
import { ApiError } from "../../lib/api.js";
import type { Permission, RoleInput, RoleWithPermissions } from "../../lib/types.js";
import { Button } from "../ui/Button.js";
import { Dialog } from "../ui/Dialog.js";
import { Field, Input } from "../ui/Form.js";
import { Spinner } from "../ui/Spinner.js";

interface RoleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: RoleWithPermissions | null;
  permissions: Permission[];
  onSave: (input: RoleInput) => Promise<void>;
}

function groupPermissions(permissions: Permission[]): Map<string, Permission[]> {
  const groups = new Map<string, Permission[]>();
  for (const permission of permissions) {
    const namespace = permission.key.split(":")[0] || "general";
    const list = groups.get(namespace) ?? [];
    list.push(permission);
    groups.set(namespace, list);
  }
  return groups;
}

export function RoleDialog({ open, onOpenChange, role, permissions, onSave }: RoleDialogProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selected, setSelected] = useState<number[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (open) {
      setName(role?.name ?? "");
      setDescription(role?.description ?? "");
      setSelected(role?.permissions.map((permission) => permission.id) ?? []);
      setErrors({});
    }
  }, [open, role]);

  function toggle(permissionId: number) {
    setSelected((current) =>
      current.includes(permissionId)
        ? current.filter((id) => id !== permissionId)
        : [...current, permissionId],
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      setErrors({ name: "Name is required" });
      return;
    }
    setPending(true);
    setErrors({});
    try {
      await onSave({
        name: name.trim(),
        description: description.trim(),
        permissionIds: selected,
      });
      onOpenChange(false);
    } catch (caught) {
      if (caught instanceof ApiError) {
        setErrors(caught.fields ?? { form: caught.message });
      } else {
        setErrors({ form: "Could not save the role" });
      }
    } finally {
      setPending(false);
    }
  }

  const groups = groupPermissions(permissions);

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={role ? "Edit role" : "New role"}
      description="Name the role and choose the permissions it grants."
      wide
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" form="role-form" disabled={pending}>
            {pending ? <Spinner /> : null}
            {role ? "Save role" : "Create role"}
          </Button>
        </>
      }
    >
      <form id="role-form" onSubmit={submit} className="space-y-5">
        {errors.form ? (
          <div
            role="alert"
            className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2.5 text-sm text-danger"
          >
            {errors.form}
          </div>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" htmlFor="role-name" error={errors.name}>
            <Input
              id="role-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="reviewer"
              maxLength={60}
              autoFocus
            />
          </Field>
          <Field label="Description" htmlFor="role-description" error={errors.description}>
            <Input
              id="role-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What this role is for"
              maxLength={300}
            />
          </Field>
        </div>

        <div>
          <p className="mb-2 text-sm font-medium text-fg">Permissions</p>
          <div className="max-h-64 space-y-4 overflow-y-auto rounded-lg border border-border p-3">
            {groups.size === 0 ? (
              <p className="text-sm text-muted">No permissions exist yet.</p>
            ) : (
              Array.from(groups.entries()).map(([namespace, list]) => (
                <div key={namespace}>
                  <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-muted uppercase">
                    <KeyRound className="h-3 w-3" />
                    {namespace}
                  </p>
                  <div className="space-y-1">
                    {list.map((permission) => (
                      <label
                        key={permission.id}
                        className="flex cursor-pointer items-start gap-2.5 rounded-md px-2 py-1.5 hover:bg-surface-2"
                      >
                        <input
                          type="checkbox"
                          checked={selected.includes(permission.id)}
                          onChange={() => toggle(permission.id)}
                          className="mt-0.5 h-4 w-4 rounded border-border accent-[var(--accent)]"
                        />
                        <span className="min-w-0">
                          <span className="block font-mono text-xs text-fg">{permission.key}</span>
                          <span className="block text-xs text-muted">{permission.description}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
          <p className="mt-2 text-xs text-muted">
            Grants apply to every user holding this role on their next request.
          </p>
        </div>
      </form>
    </Dialog>
  );
}
