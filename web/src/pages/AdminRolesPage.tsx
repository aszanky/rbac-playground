import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock, Plus, Shield, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ApiError, api } from "../lib/api.js";
import type { RoleInput, RoleWithPermissions } from "../lib/types.js";
import { RoleDialog } from "../components/admin/RoleDialog.js";
import { Badge } from "../components/ui/Badge.js";
import { Button } from "../components/ui/Button.js";
import { Card } from "../components/ui/Card.js";
import { ConfirmDialog } from "../components/ui/Dialog.js";
import { EmptyState } from "../components/ui/EmptyState.js";
import { ErrorState } from "../components/ui/ErrorState.js";
import { PageHeader } from "../components/ui/PageHeader.js";
import { TableSkeleton } from "../components/ui/Spinner.js";

export function AdminRolesPage() {
  const queryClient = useQueryClient();
  const roles = useQuery({ queryKey: ["admin-roles"], queryFn: api.listRoles });
  const permissions = useQuery({
    queryKey: ["admin-permissions"],
    queryFn: api.listPermissions,
  });

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<RoleWithPermissions | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RoleWithPermissions | null>(null);

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin-roles"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-permissions"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-users"] }),
      queryClient.invalidateQueries({ queryKey: ["me"] }),
    ]);
  }

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.deleteRole(id),
    onSuccess: async () => {
      toast.success("Role deleted");
      setDeleteTarget(null);
      await refresh();
    },
    onError: (error) => {
      toast.error(error instanceof ApiError ? error.message : "Could not delete the role");
    },
  });

  async function save(input: RoleInput) {
    if (editing) {
      await api.updateRole(editing.id, {
        name: input.name,
        description: input.description,
      });
      await api.setRolePermissions(editing.id, input.permissionIds);
      toast.success("Role updated");
    } else {
      await api.createRole(input);
      toast.success("Role created");
    }
    await refresh();
  }

  return (
    <div>
      <PageHeader
        title="Roles"
        description="Roles bundle permissions. Assign roles to users from the Users page."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New role
          </Button>
        }
      />

      <Card className="overflow-hidden">
        {roles.isPending ? (
          <TableSkeleton />
        ) : roles.isError ? (
          <ErrorState
            message={roles.error instanceof Error ? roles.error.message : "Could not load roles"}
            onRetry={() => void roles.refetch()}
          />
        ) : roles.data.length === 0 ? (
          <EmptyState
            icon={Shield}
            title="No roles yet"
            description="Create a role and attach the permissions it should grant."
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-2/60 text-[11px] tracking-wide text-muted uppercase">
                  <tr>
                    <th className="px-5 py-3 font-medium">Role</th>
                    <th className="px-5 py-3 font-medium">Permissions</th>
                    <th className="px-5 py-3 font-medium">Users</th>
                    <th className="px-5 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {roles.data.map((role) => (
                    <tr key={role.id} className="transition-colors hover:bg-surface-2/40">
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-fg">{role.name}</span>
                          {role.isBuiltin ? (
                            <Badge tone="accent">
                              <Shield className="h-3 w-3" />
                              Built-in
                            </Badge>
                          ) : null}
                        </div>
                        <p className="mt-0.5 max-w-md text-xs text-muted">{role.description}</p>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex max-w-md flex-wrap gap-1.5">
                          {role.permissions.slice(0, 4).map((permission) => (
                            <Badge key={permission.id} tone="outline" className="font-mono">
                              {permission.key}
                            </Badge>
                          ))}
                          {role.permissions.length > 4 ? (
                            <Badge tone="neutral">+{role.permissions.length - 4}</Badge>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-muted">{role.userCount}</td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          {role.isBuiltin ? (
                            <Badge tone="neutral" title="The built-in administrator role is read-only">
                              <Lock className="h-3 w-3" />
                              Read-only
                            </Badge>
                          ) : (
                            <>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => {
                                  setEditing(role);
                                  setDialogOpen(true);
                                }}
                              >
                                Edit
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setDeleteTarget(role)}
                                aria-label={"Delete " + role.name}
                                className="text-danger hover:bg-danger-soft hover:text-danger"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-border md:hidden">
              {roles.data.map((role) => (
                <div key={role.id} className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-fg">{role.name}</span>
                      {role.isBuiltin ? <Badge tone="accent">Built-in</Badge> : null}
                    </div>
                    <span className="text-xs text-muted">{role.userCount} users</span>
                  </div>
                  <p className="mt-1 text-xs text-muted">{role.description}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {role.permissions.slice(0, 3).map((permission) => (
                      <Badge key={permission.id} tone="outline" className="font-mono">
                        {permission.key}
                      </Badge>
                    ))}
                    {role.permissions.length > 3 ? (
                      <Badge>+{role.permissions.length - 3}</Badge>
                    ) : null}
                  </div>
                  {!role.isBuiltin ? (
                    <div className="mt-3 flex gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setEditing(role);
                          setDialogOpen(true);
                        }}
                      >
                        Edit
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(role)}>
                        Delete
                      </Button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </>
        )}
      </Card>

      <RoleDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        role={editing}
        permissions={permissions.data ?? []}
        onSave={save}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null);
          }
        }}
        title={"Delete " + (deleteTarget?.name ?? "role")}
        description="Users holding this role lose its permissions immediately. This cannot be undone."
        confirmLabel="Delete role"
        pending={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) {
            deleteMutation.mutate(deleteTarget.id);
          }
        }}
      />
    </div>
  );
}
