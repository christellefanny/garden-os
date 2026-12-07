"use client";

import {useState,type FormEvent,type ReactNode} from "react";
import type {CalendarTaskDraft} from "@/lib/harvest-calendar-draft";
import Dialog from "@/components/ui/Dialog";
import {loadCalendarOptions,localDay,type CalendarOptions} from "@/lib/growing-calendar";

export default function AddTaskButton({userId,onSaved,announceSaved=false,secondary=false,label="+ Add task",extraOptions,initialDraft}:{userId:string;onSaved?:(options:CalendarOptions)=>void;announceSaved?:boolean;secondary?:boolean;label?:string;initialDraft?:CalendarTaskDraft;extraOptions?:(close:()=>void)=>ReactNode}){
  const [open,setOpen]=useState(Boolean(initialDraft)),[title,setTitle]=useState(initialDraft?.title??""),[date,setDate]=useState(()=>initialDraft ? initialDraft.date : localDay()),[notes,setNotes]=useState(initialDraft?.notes??""),[error,setError]=useState(""),[saved,setSaved]=useState(false);
  const [reminder, setReminder] = useState<0 | 1 | null>(null);
  function save(event:FormEvent){
    event.preventDefault();
    if(!title.trim()){setError("Enter a task to remember.");return;}
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(`${date}T12:00:00`))){setError("Choose a valid due date.");return;}
    try{
      const key=`garden-os-calendar-${userId}`,raw=localStorage.getItem(key);
      if(raw){const saved=JSON.parse(raw);if(!saved||!saved.plants||!saved.tasks||(saved.reminders!==undefined&&!Array.isArray(saved.reminders))||!/^\d{2}-\d{2}$/.test(saved.lastFrost)||!/^\d{2}-\d{2}$/.test(saved.firstFrost))throw new Error("Unreadable calendar");}
      const current=loadCalendarOptions(userId);
      const next={...current,reminders:[...(current.reminders??[]),{id:`custom|${crypto.randomUUID()}`,plantId:"",title:title.trim(),date,notes:notes.trim(),reminderDaysBefore:reminder}]};
      localStorage.setItem(key,JSON.stringify(next));
      onSaved?.(next);setSaved(true);window.dispatchEvent(new Event("garden-os-data-change"));setOpen(false);
    }catch{setError("Could not save this task. Your existing reminders are unchanged. Please try again.");}
  }
  return <>
    <button type="button" className={`${secondary?"seasonal-outline":"seasonal-button"} add-task-button`} onClick={()=>{setSaved(false);setTitle("");setNotes("");setReminder(null);setDate(localDay());setError("");setOpen(true);}} aria-haspopup="dialog">{label}</button>
    {announceSaved&&<p role="status" className="inline-task-status">{saved?"Task saved. Find it in Tasks and Calendar.":""}</p>}
    {open&&<Dialog title="Add a task" onClose={()=>setOpen(false)}><form onSubmit={save} className="personal-task-form">
      <p>{userId==="guest"?"Saved in this browser for your next visit. No account or plant needed.":"Save anything you want to remember. Tasks use your existing account synchronization."}</p>
      <label>Task<input required maxLength={200} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Order seeds, clean tools, plan next spring…" className="seasonal-input"/></label>
      <label>Due date<input required type="date" value={date} onChange={e=>setDate(e.target.value)} className="seasonal-input"/></label>
      <label className="personal-task-remind"><input type="checkbox" checked={reminder !== null} onChange={e => setReminder(e.target.checked ? 0 : null)}/> Remind me</label>
      {reminder !== null && <>
        <label>Reminder timing<select aria-label="Reminder timing" className="seasonal-input min-h-11 rounded-lg border p-3" value={reminder} onChange={e => setReminder(e.target.value === "1" ? 1 : 0)}>
          <option value="0">On the due date</option><option value="1">One day before</option>
        </select></label>
        <p>{userId === "guest" ? "The reminder is saved in this browser. Sign in to enable phone notifications." : "For alerts, enable Phone reminders on this device under Calendar → Add task."}</p>
      </>}
      <label>Notes (optional)<textarea maxLength={1000} rows={3} value={notes} onChange={e=>setNotes(e.target.value)} className="seasonal-input"/></label>
      {error&&<p role="alert" className="text-red-800">{error}</p>}
      <div className="personal-task-actions"><button type="button" className="seasonal-outline" onClick={()=>setOpen(false)}>Cancel</button><button type="submit" className="seasonal-button">Save task</button></div>
    </form>{extraOptions?.(() => setOpen(false))}</Dialog>}
  </>;
}
