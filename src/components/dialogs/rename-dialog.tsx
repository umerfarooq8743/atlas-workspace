"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

interface RenameDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialValue: string;
  onSubmit: (value: string) => Promise<void> | void;
  title?: string;
  label?: string;
}

function RenameForm({ initialValue, onSubmit, onOpenChange, title, label }: Omit<RenameDialogProps, "open"> & { title: string; label: string }) {
  const [value, setValue] = useState(initialValue);
  const [busy, setBusy] = useState(false);
  const error = value.trim() ? (value.length > 120 ? "Keep it under 120 characters" : undefined) : "Name can't be empty";

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (error) return;
        setBusy(true);
        try {
          await onSubmit(value.trim());
          onOpenChange(false);
        } finally {
          setBusy(false);
        }
      }}
    >
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="sr-only">Enter a new name</DialogDescription>
      </DialogHeader>
      <DialogBody>
        <Field label={label} htmlFor="rename-input" error={value !== initialValue ? error : undefined}>
          <Input id="rename-input" value={value} onChange={(e) => setValue(e.target.value)} autoFocus onFocus={(e) => e.currentTarget.select()} aria-invalid={Boolean(error) || undefined} />
        </Field>
      </DialogBody>
      <DialogFooter>
        <Button variant="secondary" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={Boolean(error)} loading={busy}>
          Save
        </Button>
      </DialogFooter>
    </form>
  );
}

export function RenameDialog({ open, onOpenChange, initialValue, onSubmit, title = "Rename", label = "Name" }: RenameDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        {/* Keyed so each opening starts from the current name. */}
        {open && <RenameForm key={initialValue} initialValue={initialValue} onSubmit={onSubmit} onOpenChange={onOpenChange} title={title} label={label} />}
      </DialogContent>
    </Dialog>
  );
}
