"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import HarvestBloom from "@/components/HarvestBloom";
import { ConservatoryNavigation, type Destination } from "@/components/ConservatoryUI";
import Dialog from "@/components/ui/Dialog";
import { supabase } from "@/lib/supabase";
import { savePlantingLocation, usePlantingLocation } from "@/lib/planting-location-store";
import { friendlyDate, validClimate, validDay } from "@/lib/planting-now";
import styles from "./HarvestWorkspace.module.css";

function destinationHref(page: Destination) {
  if(page==="Dashboard")return "/";
  if(page==="Flower Corner")return "/flower-corner";
  if(page==="Beginner’s Guide")return "/?view=beginners-guide";
  if(page==="Growing Calendar")return "/?view=calendar";
  return "/?view="+page.toLowerCase().replaceAll(" ","-");
}

function storedIdentity(id?:string) {
  try {return id || (localStorage.getItem("garden-os-guest-active") ? "guest" : null);}
  catch {return id || null;}
}
function savedFrost(userId: string | null) {
  if(!userId)return null;
  try {
    const value: unknown = JSON.parse(localStorage.getItem(`garden-os-calendar-${userId}`) || "null")?.lastFrost;
    return typeof value==="string" && validDay("2024-"+value) ? value : null;
  } catch {return null;}
}

export default function HarvestWorkspace() {
  const location=usePlantingLocation();
  const [userId,setUserId]=useState<string|null>(null);
  const [calendarFrost,setCalendarFrost]=useState<string|null>(null);
  const [editing,setEditing]=useState(false);
  const [zip,setZip]=useState("");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  useEffect(()=>{
    let active=true, observedAuth=false;
    function update(id?:string){
      if(!active)return;
      const current=storedIdentity(id);
      setUserId(current);
      setCalendarFrost(savedFrost(current));
    }
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{
      observedAuth=true; update(session?.user.id);
    });
    void supabase.auth.getSession().then(({data})=>{if(!observedAuth)update(data.session?.user.id);}).catch(()=>{});
    return()=>{active=false;subscription.unsubscribe();};
  },[]);
  useEffect(()=>{
    function refresh(){setCalendarFrost(savedFrost(userId));}
    window.addEventListener("garden-os-data-change",refresh);
    window.addEventListener("storage",refresh);
    return()=>{window.removeEventListener("garden-os-data-change",refresh);window.removeEventListener("storage",refresh);};
  },[userId]);
  const isGuest=userId==="guest", isAccount=Boolean(userId&&!isGuest);
  const frost=calendarFrost||location?.lastSpringFrost;
  function openEditor(){setZip(location?.zip||"");setMessage("");setEditing(true);}
  async function lookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(busy||!/^\d{5}$/.test(zip.trim()))return;
    setBusy(true);setMessage("");
    try{
      const res=await fetch("/api/planting-location",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({zip:zip.trim()}),signal:AbortSignal.timeout(30000)});
      const data:unknown=await res.json();
      if(!res.ok||!validClimate(data))throw Error("We couldn’t look up that ZIP code. Try another U.S. ZIP code.");
      savePlantingLocation(data);
      setMessage(calendarFrost ? "Location updated. Your Calendar frost date was not changed." : "Growing location updated.");
    }catch(e){setMessage(e instanceof Error && e.name!=="TimeoutError" ? e.message : "The lookup timed out. Try again.");}
    finally {setBusy(false);}
  }
  return <div className={`seasonal-page min-h-screen text-[var(--foreground)] ${styles.workspace}`}>
    <ConservatoryNavigation page="Plant Vault" guest={!isAccount} guideActive hideAccountExit navigate={page=>window.location.assign(destinationHref(page))} onSignOut={()=>{}} />
    <div className="conservatory-content">
      <div className="mx-auto max-w-[1500px] px-4 py-6 sm:px-7 lg:px-9">
        <HarvestBloom frost={frost} workspaceHeader={
          <div className={styles.context}>
            <nav aria-label="Guide breadcrumbs" className={styles.crumbs}>
              <Link href="/?view=beginners-guide">← Beginner’s Guide</Link>
              <span aria-hidden="true">/</span>
              {isAccount ? <Link href="/?view=plant-vault">Plant Vault</Link> : <span>Plant Library</span>}
            </nav>
            <button type="button" className={styles.location} onClick={openEditor} aria-haspopup="dialog">
              <svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2"/></svg>
              <span className={styles.locationText}>
                <strong>{location ? `${location.place} · Zone ${location.zone}` : "Set your growing location"}</strong>
                {frost && <small>{calendarFrost ? "Spring frost (Calendar)" : "Estimated last spring frost"}: {friendlyDate("2024-"+frost)}</small>}
                {!frost && location && <small>No dependable annual frost date</small>}
              </span>
              <span className={styles.edit}>{location ? "Edit" : "Set"}</span>
            </button>
          </div>
        } />
      </div>
    </div>
    {editing&&<Dialog title="Growing location & frost dates" onClose={()=>{if(!busy)setEditing(false);}}>
      <p className="seasonal-muted text-sm">Look up local growing conditions by ZIP. Your Calendar’s hand-set dates won’t change unless you choose to update them.</p>
      <form onSubmit={lookup} className="mt-4">
        <label className="block text-sm font-bold">U.S. ZIP code<input className="seasonal-input mt-1 block min-h-11 w-full rounded-lg border px-3" inputMode="numeric" autoComplete="postal-code" value={zip} onChange={event=>setZip(event.target.value)} pattern="[0-9]{5}" maxLength={5} required /></label>
        <button type="submit" className="seasonal-button mt-3 min-h-11 rounded-lg px-4" disabled={busy}>{busy ? "Looking up your ZIP…" : "Update growing location"}</button>
      </form>
      {message&&<p className="mt-3 text-sm" role="status">{message}</p>}
      {userId&&<Link className="seasonal-link mt-3 inline-flex min-h-11 items-center underline" href="/?view=calendar#calendar-frost-planning">Edit frost dates in Calendar →</Link>}
    </Dialog>}
  </div>;
}
