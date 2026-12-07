"use client";

import { useId, useEffect, useRef, useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";
import { useSeason } from "@/components/seasonal/SeasonProvider";
import type { Season } from "@/lib/seasons";
import { SAGE_CONTEXT_TURNS, SAGE_MAX_QUESTION, type SageMessage } from "@/lib/sage-input";
import styles from "./AskSage.module.css";

const suggestions: Record<Season, string[]> = {
  spring: ["What can I plant in March?", "When should I harden off my seedlings?", "How do I prepare a new raised bed?"],
  summer: ["How do I water containers in hot weather?", "How can I tell when tomatoes are ripe?", "Why are my plant’s leaves yellow?"],
  fall: ["When should I plant garlic?", "Which seeds can I save for next year?", "How should I prepare my beds for winter?"],
  winter: ["What can I grow indoors this winter?", "How should I store leftover seeds?", "How can I plan my spring garden?"],
};

export default function AskSage() {
  const { season } = useSeason();
  const label = useId(), zoneId = useId(), questionId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const output = useRef<HTMLDivElement>(null);
  const question = useRef<HTMLTextAreaElement>(null);
  const request = useRef<AbortController|null>(null);
  const [isOpen,setOpen] = useState(false);
  const [draft,setDraft] = useState("");
  const [zone,setZone] = useState("");
  const [history,setHistory] = useState<SageMessage[]>([]);
  const [waiting,setWaiting] = useState(false);
  const [error,setError] = useState("");
  useEffect(()=>()=>request.current?.abort(),[]);
  useEffect(()=>{ if (output.current) output.current.scrollTop = output.current.scrollHeight; },[history,waiting]);

  const show = () => { dialog.current?.showModal(); setOpen(true); };
  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };
  const reset = () => {
    request.current?.abort();
    request.current = null;
    setHistory([]); setDraft(""); setZone(""); setError(""); setWaiting(false);
    question.current?.focus();
  };
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const content = draft.trim();
    if (!content || request.current) return;
    const controller = new AbortController(); request.current = controller;
    setWaiting(true); setError("");
    const next: SageMessage[] = [...history,{role:"user",content}];
    try {
      const { data } = await supabase.auth.getSession();
      const headers: Record<string,string> = {"Content-Type":"application/json"};
      if (data.session?.access_token) headers.Authorization = `Bearer ${data.session.access_token}`;
      const response = await fetch("/api/sage", {
        method:"POST", headers, body:JSON.stringify({messages:next.slice(-SAGE_CONTEXT_TURNS),zone:zone.trim() || undefined}),
        signal:AbortSignal.any([controller.signal,AbortSignal.timeout(24000)]),
      });
      const result = await response.json();
      if (!response.ok || typeof result.answer !== "string") throw Error(typeof result.error === "string" ? result.error : "Sage couldn’t answer just now. Try again in a little while.");
      if (controller.signal.aborted) return;
      const reply: SageMessage = {role:"assistant",content:result.answer};
      setHistory([...next,reply].slice(-14));
      setDraft("");
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error && err.name === "Error" ? err.message : "Sage couldn’t answer just now. Try again in a little while.");
    } finally {
      if (request.current === controller) { request.current = null; setWaiting(false); }
    }
  }

  return <>
    <button ref={trigger} type="button" className={styles.launcher} data-sage-launcher onClick={show} aria-haspopup="dialog" aria-expanded={isOpen}>
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M5 20c2-6 6-10 12-13M8 16C2 10 9 4 20 4c0 10-5 14-12 12Z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
      Ask Sage
    </button>
    <dialog ref={dialog} className={styles.dialog} aria-labelledby={label} onClose={close}>
      <div className={styles.panel}>
        <header className={styles.top}>
          <div><p>Garden Atelier</p><h2 id={label}>Ask Sage</h2></div>
          <button type="button" onClick={()=>dialog.current?.close()} aria-label="Close Ask Sage" className={styles.close}>×</button>
        </header>
        <div ref={output} className={styles.conversation} role="log" aria-label="Sage conversation">
          <p className={styles.intro}>What’s growing in your garden? Ask me about planting, care or harvest.</p>
          {history.map((item,i)=><p key={i} className={item.role==="user" ? styles.you : styles.answer}><strong>{item.role==="user" ? "You" : "Sage"}</strong>{item.content}</p>)}
          {waiting && <p className={styles.intro}>Sage is thinking…</p>}
        </div>
        {!history.length && <div className={styles.suggestions} aria-label="Suggested questions">
          {suggestions[season].map(s=><button type="button" key={s} onClick={()=>{setDraft(s);question.current?.focus();}} disabled={waiting}>{s}</button>)}
        </div>}
        <form className={styles.form} onSubmit={submit}>
          <div className={styles.zone}><label htmlFor={zoneId}>USDA zone <span>(optional)</span></label><input id={zoneId} value={zone} maxLength={3} placeholder="5b" disabled={waiting} onChange={e=>setZone(e.target.value)} /></div>
          <label htmlFor={questionId}>Your question</label>
          <textarea id={questionId} ref={question} maxLength={SAGE_MAX_QUESTION} rows={2} value={draft} readOnly={waiting} onChange={e=>setDraft(e.target.value)} placeholder="Ask about your garden…" />
          {error && <p className={styles.error} role="alert">{error}</p>}
          <div className={styles.actions}><button type="button" onClick={reset}>New chat</button><button type="submit" disabled={waiting||!draft.trim()} className={styles.send}>{waiting?"Sending…":"Send question"}</button></div>
          <p className={styles.disclosure}>Your messages and any zone you enter go to an AI provider. Sage doesn’t access your saved garden or save this chat in Garden Atelier. Please don’t enter private information.</p>
        </form>
      </div>
    </dialog>
  </>;
}
