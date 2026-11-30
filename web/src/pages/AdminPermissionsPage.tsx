import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, KeyRound, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ApiError, api } from "../lib/api.js";
import type { PermissionInput, PermissionWithUsage } from "../lib/types.js";
import { PermissionDialog } from "../components/admin/PermissionDialog.js";
import { Badge } from "../components/ui/Badge.js";
import { Button } from "../components/ui/Button.js";
import { Card } from "../components/ui/Card.js";
import { ConfirmDialog } from "../components/ui/Dialog.js";
import { EmptyState } from "../components/ui/EmptyState.js";
import { ErrorState } from "../components/ui/ErrorState.js";
import { PageHeader } from "../components/ui/PageHeader.js";
import { TableSkeleton } from "../components/ui/Spinner.js";

export function AdminPermissionsPage() {
  const queryClient = useQueryClient();
  const permissions = useQuery({
    queryKey: ["admin-permissions"],
    queryFn: api.listPermissions,
  });

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PermissionWithUsage | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PermissionWithUsage | null>(null);

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin-permissions"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-roles"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-users"] }),
      queryClient.invalidateQueries({ queryKey: ["me"] }),
    ]);
  }

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.deletePermission(id),
    onSuccess: async () => {
      toast.success("Permission deleted");
      setDeleteTarget(null);
      await refresh();
    },
    onError: (error) => {
      toast.error(error instanceof ApiError ? error.message : "Could not delete the permission");
    },
  });

  async function save(input: PermissionInput) {
    if (editing) {
      await api.updatePermission(editing.id, input);
      toast.success("Permission updated");
    } else {
      await api.createPermission(input);
      toast.success("Permission created");
    }
    await refresh();
  }

  return (
    <div>
      <PageHeader
        title="Permissions"
        description="The atomic checks the API enforces. Roles receive these grants."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New permission
          </Button>
        }
      />

      <div className="mb-5 flex items-start gap-3 rounded-xl border border-warning/20 bg-warning-soft px-4 py-3 text-sm text-warning">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          Deleting a permission removes it from every role. Endpoints that require that key will
          deny all non-administrator users until the permission is recreated.
        </p>
      </div>

      <Card className="overflow-hidden">
        {permissions.isPending ? (
          <TableSkeleton />
        ) : permissions.isError ? (
          <ErrorState
            message={
              permissions.error instanceof Error
                ? permissions.error.message
                : "Could not load permissions"
            }
            onRetry={() => void permissions.refetch()}
          />
        ) : permissions.data.length === 0 ? (
          <EmptyState
            icon={KeyRound}
            title="No permissions"
            description="Create a namespaced key such as projects:read."
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-2/60 text-[11px] tracking-wide text-muted uppercase">
                  <tr>
                    <th className="px-5 py-3 font-medium">Key</th>
                    <th className="px-5 py-3 font-medium">Description</th>
                    <th className="px-5 py-3 font-medium">Roles</th>
                    <th className="px-5 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {permissions.data.map((permission) => (
                    <tr key={permission.id} className="transition-colors hover:bg-surface-2/40">
                      <td className="px-5 py-4">
                        <code className="rounded-md bg-surface-2 px-2 py-1 font-mono text-xs text-fg">
                          {permission.key}
                        </code>
                      </td>
                      <td className="max-w-md px-5 py-4 text-muted">
                        {permission.description || "No description"}
                      </td>
                      <td className="px-5 py-4">
                        <Badge tone={permission.roleCount > 0 ? "accent" : "neutral"}>
                          {permission.roleCount} {permission.roleCount === 1 ? "role" : "roles"}
                        </Badge>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditing(permission);
                              setDialogOpen(true);
                            }}
                            aria-label={"Edit " + permission.key}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeleteTarget(permission)}
                            aria-label={"Delete " + permission.key}
                            className="text-danger hover:bg-danger-soft hover:text-danger"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-border md:hidden">
              {permissions.data.map((permission) => (
                <div key={permission.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <code className="rounded-md bg-surface-2 px-2 py-1 font-mono text-xs text-fg">
                      {permission.key}
                    </code>
                    <div className="flex shrink-0 gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditing(permission);
                          setDialogOpen(true);
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeleteTarget(permission)}
                        className="text-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <p className="mt-2 text-sm text-muted">
                    {permission.description || "No description"}
                  </p>
                  <p className="mt-1 text-xs text-muted">{permission.roleCount} roles</p>
                </div>
              ))}
            </div>
          </>
        )}
      </Card>

      <PermissionDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        permission={editing}
        onSave={save}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null);
          }
        }}
        title={"Delete " + (deleteTarget?.key ?? "permission")}
        description="The permission is removed from every role and protected endpoints will deny access."
        confirmLabel="Delete permission"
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
