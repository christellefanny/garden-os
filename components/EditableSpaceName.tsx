"use client";

import { useId, useRef, useState } from "react";

export default function EditableSpaceName({ name, updatedAt, busy, onSave }: {
  name: string;
  updatedAt: string;
  busy: boolean;
  onSave: (name: string, updatedAt: string) => Promise<string | null>;
}) {
  const helpId = useId();
  const opener = useRef<HTMLButtonElement>(null);
  const editSession = useRef({ name, updatedAt });
  const pending = useRef(false);
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function finish(restoreFocus: boolean) {
    setDraft(null);
    setError("");
    // Don't steal focus from the control the person clicked or tabbed to.
    if (restoreFocus) requestAnimationFrame(() => opener.current?.focus());
  }

  async function save(value: string, restoreFocus: boolean) {
    if (pending.current || draft === null) return;
    const next = value.trim();
    if (!next) {
      // Clearing the field and clicking away should never erase the name.
      finish(restoreFocus);
      return;
    }
    if (next === editSession.current.name) {
      finish(restoreFocus);
      return;
    }
    if (busy) {
      setError("The bed is busy. Click the name field and try again.");
      return;
    }
    pending.current = true;
    setSaving(true);
    setError("");
    try {
      const failure = await onSave(next, editSession.current.updatedAt);
      if (failure) setError(failure);
      else finish(restoreFocus);
    } catch {
      setError("The name wasn’t saved. Try again.");
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  if (draft === null) return <h2 className="seasonal-heading min-w-0 max-w-full break-words text-2xl font-bold">
    <button ref={opener} type="button" disabled={busy} title="Click to edit name" onClick={() => {
      editSession.current = { name, updatedAt };
      setDraft(name);
    }} className="min-h-11 max-w-full rounded-lg text-left break-words hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--primary)]">
      {name}
    </button>
  </h2>;

  return <div className="min-w-0 flex-1 space-y-1">
    <input aria-label="Bed name" aria-describedby={helpId} aria-invalid={!!error}
      className="seasonal-input min-h-11 w-full rounded-lg border px-3 py-2 text-xl font-semibold"
      autoFocus maxLength={100} value={draft} readOnly={saving}
      onFocus={event => event.currentTarget.select()}
      onChange={event => { setDraft(event.target.value); setError(""); }}
      onBlur={event => { void save(event.currentTarget.value, false); }}
      onKeyDown={event => {
        if (event.key === "Enter") {
          event.preventDefault();
          if (!event.nativeEvent.isComposing) void save(event.currentTarget.value, true);
        } else if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          if (!pending.current) finish(true);
        }
      }}
    />
    <p id={helpId} className="seasonal-muted text-xs" role={error ? "alert" : "status"}>
      {error || (saving ? "Saving…" : "Click outside the field to save.")}
    </p>
  </div>;
}
