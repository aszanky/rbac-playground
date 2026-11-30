import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  FolderKanban,
  Lock,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../lib/auth.js";
import { ApiError, api } from "../lib/api.js";
import { formatDate } from "../lib/format.js";
import type { Project, ProjectInput } from "../lib/types.js";
import { ProjectDialog } from "../components/projects/ProjectDialog.js";
import { Badge } from "../components/ui/Badge.js";
import { Button } from "../components/ui/Button.js";
import { Card } from "../components/ui/Card.js";
import { ConfirmDialog } from "../components/ui/Dialog.js";
import { EmptyState } from "../components/ui/EmptyState.js";
import { ErrorState } from "../components/ui/ErrorState.js";
import { PageHeader } from "../components/ui/PageHeader.js";
import { TableSkeleton } from "../components/ui/Spinner.js";

const ACTION_PERMISSIONS = [
  { key: "projects:create", label: "Create" },
  { key: "projects:update", label: "Update" },
  { key: "projects:delete", label: "Delete" },
];

export function ProjectsPage() {
  const { can } = useAuth();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ["projects"], queryFn: api.listProjects });

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.deleteProject(id),
    onSuccess: async () => {
      toast.success("Project deleted");
      setDeleteTarget(null);
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
    onError: (error) => {
      toast.error(error instanceof ApiError ? error.message : "Could not delete the project");
    },
  });

  async function save(input: ProjectInput) {
    if (editing) {
      await api.updateProject(editing.id, input);
      toast.success("Project updated");
    } else {
      await api.createProject(input);
      toast.success("Project created");
    }
    await queryClient.invalidateQueries({ queryKey: ["projects"] });
  }

  function openCreate() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(project: Project) {
    setEditing(project);
    setDialogOpen(true);
  }

  const readOnly = !ACTION_PERMISSIONS.some((permission) => can(permission.key));

  return (
    <div>
      <PageHeader
        title="Projects"
        description="A small resource protected by four distinct permissions. Every write is enforced by the API."
        actions={
          can("projects:create") ? (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              New project
            </Button>
          ) : null
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted">Your access</span>
        {ACTION_PERMISSIONS.map((permission) => {
          const allowed = can(permission.key);
          return (
            <Badge key={permission.key} tone={allowed ? "success" : "neutral"}>
              {allowed ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
              {permission.label}
            </Badge>
          );
        })}
        <Badge tone="accent">projects:read</Badge>
      </div>

      {readOnly ? (
        <div className="mb-5 flex items-start gap-3 rounded-xl border border-border bg-surface px-4 py-3 text-sm text-muted">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <p>
            <span className="font-medium text-fg">Read-only access.</span> You can browse projects,
            but create, edit, and delete are unavailable. An administrator can grant you the editor
            role.
          </p>
        </div>
      ) : null}

      <Card className="overflow-hidden">
        {query.isPending ? (
          <TableSkeleton />
        ) : query.isError ? (
          query.error instanceof ApiError && query.error.status === 403 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-danger/20 bg-danger-soft text-danger">
                <Lock className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-semibold text-fg">Read access required</h3>
              <p className="mt-1 max-w-sm text-sm text-muted">
                Your account does not hold <code className="font-mono text-xs">projects:read</code>.
                Ask an administrator to assign you a role with that permission.
              </p>
            </div>
          ) : (
            <ErrorState
              message={query.error instanceof Error ? query.error.message : "Could not load projects"}
              onRetry={() => void query.refetch()}
            />
          )
        ) : query.data.length === 0 ? (
          <EmptyState
            icon={FolderKanban}
            title="No projects yet"
            description="Create the first project to see permission-gated actions in action."
            action={
              can("projects:create") ? (
                <Button onClick={openCreate}>
                  <Plus className="h-4 w-4" />
                  New project
                </Button>
              ) : null
            }
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-2/60 text-[11px] tracking-wide text-muted uppercase">
                  <tr>
                    <th className="px-5 py-3 font-medium">Project</th>
                    <th className="px-5 py-3 font-medium">Created by</th>
                    <th className="px-5 py-3 font-medium">Updated</th>
                    <th className="px-5 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {query.data.map((project) => (
                    <tr key={project.id} className="transition-colors hover:bg-surface-2/40">
                      <td className="px-5 py-4">
                        <p className="font-medium text-fg">{project.name}</p>
                        <p className="mt-0.5 line-clamp-2 max-w-md text-xs text-muted">
                          {project.description || "No description"}
                        </p>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-muted">{project.creatorName}</td>
                      <td className="px-5 py-4 whitespace-nowrap text-muted">
                        {formatDate(project.updatedAt)}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-1">
                          {can("projects:update") ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openEdit(project)}
                              aria-label={"Edit " + project.name}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                          ) : null}
                          {can("projects:delete") ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDeleteTarget(project)}
                              aria-label={"Delete " + project.name}
                              className="text-danger hover:bg-danger-soft hover:text-danger"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-border md:hidden">
              {query.data.map((project) => (
                <div key={project.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-fg">{project.name}</p>
                      <p className="mt-1 text-xs text-muted">{project.creatorName}</p>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      {can("projects:update") ? (
                        <Button variant="ghost" size="sm" onClick={() => openEdit(project)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                      ) : null}
                      {can("projects:delete") ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeleteTarget(project)}
                          className="text-danger"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      ) : null}
                    </div>
                  </div>
                  <p className="mt-2 text-sm text-muted">{project.description || "No description"}</p>
                  <p className="mt-2 text-xs text-muted">Updated {formatDate(project.updatedAt)}</p>
                </div>
              ))}
            </div>
          </>
        )}
      </Card>

      <ProjectDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        project={editing}
        onSave={save}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null);
          }
        }}
        title={"Delete " + (deleteTarget?.name ?? "project")}
        description="The project will be removed for every user. This cannot be undone."
        confirmLabel="Delete project"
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
