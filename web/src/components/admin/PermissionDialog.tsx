import { useEffect, useState, type FormEvent } from "react";
import { ApiError } from "../../lib/api.js";
import type { PermissionInput, PermissionWithUsage } from "../../lib/types.js";
import { Button } from "../ui/Button.js";
import { Dialog } from "../ui/Dialog.js";
import { Field, Input, Textarea } from "../ui/Form.js";
import { Spinner } from "../ui/Spinner.js";

interface PermissionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  permission: PermissionWithUsage | null;
  onSave: (input: PermissionInput) => Promise<void>;
}

const KEY_PATTERN = /^[a-z0-9-]+(?::[a-z0-9*-]+)+$/;

export function PermissionDialog({
  open,
  onOpenChange,
  permission,
  onSave,
}: PermissionDialogProps) {
  const [key, setKey] = useState("");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (open) {
      setKey(permission?.key ?? "");
      setDescription(permission?.description ?? "");
      setErrors({});
    }
  }, [open, permission]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!key.trim()) {
      next.key = "Key is required";
    } else if (!KEY_PATTERN.test(key.trim())) {
      next.key = "Use lowercase namespaced segments, for example projects:read";
    }
    if (description.length > 300) {
      next.description = "Description must be 300 characters or fewer";
    }
    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }

    setPending(true);
    setErrors({});
    try {
      await onSave({ key: key.trim(), description: description.trim() });
      onOpenChange(false);
    } catch (caught) {
      if (caught instanceof ApiError) {
        setErrors(caught.fields ?? { form: caught.message });
      } else {
        setErrors({ form: "Could not save the permission" });
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={permission ? "Edit permission" : "New permission"}
      description="Permissions are the atomic checks enforced by the API."
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" form="permission-form" disabled={pending}>
            {pending ? <Spinner /> : null}
            {permission ? "Save permission" : "Create permission"}
          </Button>
        </>
      }
    >
      <form id="permission-form" onSubmit={submit} className="space-y-4">
        {errors.form ? (
          <div
            role="alert"
            className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2.5 text-sm text-danger"
          >
            {errors.form}
          </div>
        ) : null}
        <Field
          label="Key"
          htmlFor="permission-key"
          error={errors.key}
          hint="Lowercase, colon-separated. Example: reports:export"
        >
          <Input
            id="permission-key"
            value={key}
            onChange={(event) => setKey(event.target.value)}
            placeholder="reports:export"
            className="font-mono"
            maxLength={100}
            autoFocus
          />
        </Field>
        <Field label="Description" htmlFor="permission-description" error={errors.description}>
          <Textarea
            id="permission-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What this permission allows"
            maxLength={300}
          />
        </Field>
      </form>
    </Dialog>
  );
}
