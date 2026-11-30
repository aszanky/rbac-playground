import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, Shield, Users } from "lucide-react";
import { toast } from "sonner";
import { api } from "../lib/api.js";
import { useDebouncedValue } from "../lib/use-debounced-value.js";
import { formatDate } from "../lib/format.js";
import type { UserWithRoles } from "../lib/types.js";
import { UserRolesDialog } from "../components/admin/UserRolesDialog.js";
import { Avatar } from "../components/ui/Avatar.js";
import { Badge } from "../components/ui/Badge.js";
import { Button } from "../components/ui/Button.js";
import { Card } from "../components/ui/Card.js";
import { EmptyState } from "../components/ui/EmptyState.js";
import { ErrorState } from "../components/ui/ErrorState.js";
import { Input } from "../components/ui/Form.js";
import { PageHeader } from "../components/ui/PageHeader.js";
import { TableSkeleton } from "../components/ui/Spinner.js";

export function AdminUsersPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const [selected, setSelected] = useState<UserWithRoles | null>(null);

  const users = useQuery({
    queryKey: ["admin-users", debouncedSearch],
    queryFn: () => api.listUsers(debouncedSearch || undefined),
  });
  const roles = useQuery({ queryKey: ["admin-roles"], queryFn: api.listRoles });

  async function saveRoles(roleIds: number[]) {
    if (!selected) {
      return;
    }
    await api.setUserRoles(selected.id, roleIds);
    toast.success("Roles updated for " + selected.email);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin-users"] }),
      queryClient.invalidateQueries({ queryKey: ["me"] }),
    ]);
  }

  return (
    <div>
      <PageHeader
        title="Users"
        description="Accounts provisioned from Casdoor on first sign-in. Assign or revoke roles here."
      />

      <div className="relative mb-4 max-w-sm">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by name or email"
          className="pl-9"
          aria-label="Search users"
        />
      </div>

      <Card className="overflow-hidden">
        {users.isPending ? (
          <TableSkeleton />
        ) : users.isError ? (
          <ErrorState
            message={users.error instanceof Error ? users.error.message : "Could not load users"}
            onRetry={() => void users.refetch()}
          />
        ) : users.data.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No users found"
            description={
              debouncedSearch
                ? "No account matches that search. Try a different name or email."
                : "Users appear here after their first Casdoor sign-in."
            }
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-2/60 text-[11px] tracking-wide text-muted uppercase">
                  <tr>
                    <th className="px-5 py-3 font-medium">User</th>
                    <th className="px-5 py-3 font-medium">Roles</th>
                    <th className="px-5 py-3 font-medium">Last sign-in</th>
                    <th className="px-5 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {users.data.map((user) => (
                    <tr key={user.id} className="transition-colors hover:bg-surface-2/40">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <Avatar name={user.name} src={user.avatarUrl} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate font-medium text-fg">{user.name}</p>
                            <p className="truncate text-xs text-muted">{user.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap gap-1.5">
                          {user.roles.length === 0 ? (
                            <span className="text-xs text-muted">No roles</span>
                          ) : (
                            user.roles.map((role) => (
                              <Badge key={role.id} tone={role.isBuiltin ? "accent" : "neutral"}>
                                {role.isBuiltin ? <Shield className="h-3 w-3" /> : null}
                                {role.name}
                              </Badge>
                            ))
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-muted">
                        {formatDate(user.lastLoginAt)}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Button variant="secondary" size="sm" onClick={() => setSelected(user)}>
                          Manage roles
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-border md:hidden">
              {users.data.map((user) => (
                <div key={user.id} className="p-4">
                  <div className="flex items-center gap-3">
                    <Avatar name={user.name} src={user.avatarUrl} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-fg">{user.name}</p>
                      <p className="truncate text-xs text-muted">{user.email}</p>
                    </div>
                    <Button variant="secondary" size="sm" onClick={() => setSelected(user)}>
                      Roles
                    </Button>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {user.roles.length === 0 ? (
                      <span className="text-xs text-muted">No roles</span>
                    ) : (
                      user.roles.map((role) => (
                        <Badge key={role.id} tone={role.isBuiltin ? "accent" : "neutral"}>
                          {role.name}
                        </Badge>
                      ))
                    )}
                    <span className="ml-auto text-xs text-muted">
                      {formatDate(user.lastLoginAt)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </Card>

      <UserRolesDialog
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSelected(null);
          }
        }}
        user={selected}
        roles={roles.data ?? []}
        onSave={saveRoles}
      />
    </div>
  );
}
