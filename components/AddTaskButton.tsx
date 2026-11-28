"use client";

import {useState,type FormEvent} from "react";
import Dialog from "@/components/ui/Dialog";
import {loadCalendarOptions,localDay,type CalendarOptions} from "@/lib/growing-calendar";

export default function AddTaskButton({userId,onSaved,floating=false,announceSaved=false,secondary=false,label="+ Add task"}:{userId:string;onSaved?:(options:CalendarOptions)=>void;floating?:boolean;announceSaved?:boolean;secondary?:boolean;label?:string}){
  const [open,setOpen]=useState(false),[title,setTitle]=useState(""),[date,setDate]=useState(localDay),[notes,setNotes]=useState(""),[error,setError]=useState(""),[saved,setSaved]=useState(false);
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
    <button type="button" className={`${secondary?"seasonal-outline":"seasonal-button"} add-task-button${floating?" floating-add-task":""}`} onClick={()=>{setSaved(false);setTitle("");setNotes("");setReminder(null);setDate(localDay());setError("");setOpen(true);}} aria-haspopup="dialog">{label}</button>
    {(floating||announceSaved)&&<p role="status" className={floating?"floating-task-status":"inline-task-status"}>{saved?"Task saved. Find it in Tasks and Calendar.":""}</p>}
    {open&&<Dialog title="Add a task" onClose={()=>setOpen(false)}><form onSubmit={save} className="personal-task-form">
      <p>{userId==="guest"?"Saved in this browser for your next visit. No account or plant needed.":"Save anything you want to remember. Tasks use your existing account synchronization."}</p>
      <label>Task<input required maxLength={200} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Order seeds, clean tools, plan next spring…" className="seasonal-input"/></label>
      <label>Due date<input required type="date" value={date} onChange={e=>setDate(e.target.value)} className="seasonal-input"/></label>
      <label>Phone reminder<select aria-label="Phone reminder" className="seasonal-input min-h-11 rounded-lg border p-3" value={reminder ?? "none"} onChange={e => setReminder(e.target.value === "none" ? null : e.target.value === "1" ? 1 : 0)}>
        <option value="none">No reminder</option><option value="0">On the due date</option><option value="1">One day before</option>
      </select></label>
      {reminder !== null && <p>{userId === "guest" ? "This date will appear on your calendar. Phone notifications require an account." : "Enable phone notifications in Calendar → Add reminder for delivery."}</p>}
      <label>Notes (optional)<textarea maxLength={1000} rows={3} value={notes} onChange={e=>setNotes(e.target.value)} className="seasonal-input"/></label>
      {error&&<p role="alert" className="text-red-800">{error}</p>}
      <div className="personal-task-actions"><button type="button" className="seasonal-outline" onClick={()=>setOpen(false)}>Cancel</button><button type="submit" className="seasonal-button">Save task</button></div>
    </form></Dialog>}
  </>;
}
