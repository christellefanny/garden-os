"use client";

import { useId, useRef, useState, type FormEvent } from "react";

export default function EditableSpaceName({ name, updatedAt, busy, heading: Heading, onSave }: {
  name: string;
  updatedAt: string;
  busy: boolean;
  heading: "h2" | "h3";
  onSave: (name: string, updatedAt: string) => Promise<string | null>;
}) {
  const field = useId();
  const opener = useRef<HTMLButtonElement>(null);
  const [draft,setDraft]=useState<string|null>(null);
  const [error,setError]=useState("");
  const version=useRef(updatedAt);
  const original=useRef(name);
  function finish() {
    setDraft(null);
    setError("");
    requestAnimationFrame(()=>opener.current?.focus());
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || draft===null) return;
    const next=draft.trim();
    if (!next || next.length>100) {
      setError("Enter a name between 1 and 100 characters.");
      return;
    }
    if (next===original.current) {
      finish();
      return;
    }
    const failure=await onSave(next,version.current);
    if(failure) setError(failure);
    else finish();
  }
  if(draft===null) return <Heading className="seasonal-heading min-w-0 max-w-full break-words text-2xl font-bold">
    <button ref={opener} type="button" disabled={busy} title="Click to edit name" onClick={()=>{
      version.current=updatedAt;
      original.current=name;
      setDraft(name);
    }} className="min-h-11 max-w-full rounded-lg text-left break-words hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--primary)]">
      {name}<span className="sr-only"> (edit name)</span>
    </button>
  </Heading>;
  return <form onSubmit={submit} aria-label="Edit growing space name" className="min-w-0 max-w-full basis-full space-y-1">
    <label className="sr-only" htmlFor={field}>Name</label>
    <div className="flex flex-wrap items-center gap-2">
      <input id={field} name="name" className="seasonal-input min-h-11 min-w-0 max-w-full flex-1 basis-40 rounded-lg border px-3 py-2 font-semibold"
        autoFocus required maxLength={100} value={draft} disabled={busy} aria-invalid={!!error}
        onFocus={event=>event.currentTarget.select()}
        onKeyDown={event=>{if(event.key==="Escape"&&!busy){event.preventDefault();event.stopPropagation();finish();}}}
        onChange={event=>{setDraft(event.target.value);setError("");}}/>
      <button type="submit" className="seasonal-button min-h-11 rounded-lg px-3 text-sm font-bold" disabled={busy || !draft.trim()}>
        {busy ? "Saving…" : "Save"}
      </button>
      <button type="button" className="seasonal-link min-h-11 px-1.5 text-sm underline" disabled={busy} onClick={finish}>Cancel</button>
    </div>
    {error && <p role="alert" className="text-sm font-semibold">{error}</p>}
  </form>;
}
