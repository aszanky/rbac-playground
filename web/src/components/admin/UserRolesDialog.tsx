import { useEffect, useState, type FormEvent } from "react";
import { Shield } from "lucide-react";
import { ApiError } from "../../lib/api.js";
import type { RoleWithPermissions, UserWithRoles } from "../../lib/types.js";
import { Badge } from "../ui/Badge.js";
import { Button } from "../ui/Button.js";
import { Dialog } from "../ui/Dialog.js";
import { Spinner } from "../ui/Spinner.js";

interface UserRolesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: UserWithRoles | null;
  roles: RoleWithPermissions[];
  onSave: (roleIds: number[]) => Promise<void>;
}

export function UserRolesDialog({
  open,
  onOpenChange,
  user,
  roles,
  onSave,
}: UserRolesDialogProps) {
  const [selected, setSelected] = useState<number[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && user) {
      setSelected(user.roles.map((role) => role.id));
      setError(null);
    }
  }, [open, user]);

  function toggle(roleId: number) {
    setSelected((current) =>
      current.includes(roleId)
        ? current.filter((id) => id !== roleId)
        : [...current, roleId],
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await onSave(selected);
      onOpenChange(false);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not update roles");
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Manage roles"
      description={user ? "Roles for " + user.email : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" form="user-roles-form" disabled={pending}>
            {pending ? <Spinner /> : null}
            Save roles
          </Button>
        </>
      }
    >
      <form id="user-roles-form" onSubmit={submit}>
        {error ? (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-danger/20 bg-danger-soft px-3 py-2.5 text-sm text-danger"
          >
            {error}
          </div>
        ) : null}
        <div className="space-y-2">
          {roles.map((role) => {
            const checked = selected.includes(role.id);
            return (
              <label
                key={role.id}
                className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 transition-colors hover:bg-surface-2/60"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggle(role.id)}
                  className="mt-1 h-4 w-4 rounded border-border accent-[var(--accent)]"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-fg">{role.name}</span>
                    {role.isBuiltin ? (
                      <Badge tone="accent">
                        <Shield className="h-3 w-3" />
                        Built-in
                      </Badge>
                    ) : null}
                  </div>
                  <p className="mt-0.5 text-xs text-muted">{role.description}</p>
                  <p className="mt-1 font-mono text-[11px] text-muted">
                    {role.permissions.map((permission) => permission.key).join(" · ") || "No grants"}
                  </p>
                </div>
              </label>
            );
          })}
        </div>
        <p className="mt-4 text-xs text-muted">
          Changes apply on the user's next request. The final administrator cannot be removed.
        </p>
      </form>
    </Dialog>
  );
}
