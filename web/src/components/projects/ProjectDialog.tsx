import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ApiError } from "../../lib/api.js";
import type { Project, ProjectInput } from "../../lib/types.js";
import { Button } from "../ui/Button.js";
import { Dialog } from "../ui/Dialog.js";
import { Field, Input, Textarea } from "../ui/Form.js";
import { Spinner } from "../ui/Spinner.js";

interface ProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project | null;
  onSave: (input: ProjectInput) => Promise<void>;
}

export function ProjectDialog({ open, onOpenChange, project, onSave }: ProjectDialogProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (open) {
      setName(project?.name ?? "");
      setDescription(project?.description ?? "");
      setErrors({});
    }
  }, [open, project]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!name.trim()) {
      next.name = "Name is required";
    } else if (name.trim().length > 100) {
      next.name = "Name must be 100 characters or fewer";
    }
    if (description.length > 500) {
      next.description = "Description must be 500 characters or fewer";
    }
    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }

    setPending(true);
    setErrors({});
    try {
      await onSave({ name: name.trim(), description: description.trim() });
      onOpenChange(false);
    } catch (error) {
      if (error instanceof ApiError) {
        setErrors(error.fields ?? {});
        if (!error.fields) {
          toast.error(error.message);
        }
      } else {
        toast.error("Could not save the project");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={project ? "Edit project" : "New project"}
      description={
        project
          ? "Update the project details. The change is saved immediately."
          : "Create a record to demonstrate permission-gated writes."
      }
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" form="project-form" disabled={pending}>
            {pending ? <Spinner /> : null}
            {project ? "Save changes" : "Create project"}
          </Button>
        </>
      }
    >
      <form id="project-form" onSubmit={submit} className="space-y-4">
        <Field label="Name" htmlFor="project-name" error={errors.name}>
          <Input
            id="project-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Apollo migration"
            maxLength={100}
            autoFocus
          />
        </Field>
        <Field
          label="Description"
          htmlFor="project-description"
          error={errors.description}
          hint={`${description.length}/500 characters`}
        >
          <Textarea
            id="project-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What is this project about?"
            maxLength={500}
          />
        </Field>
      </form>
    </Dialog>
  );
}
