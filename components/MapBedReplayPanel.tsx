"use client";

import {useState, type ReactNode} from "react";

export default function MapBedReplayPanel({replay,children}:{replay:ReactNode;children:ReactNode}){
  const [view,setView]=useState<"replay"|"details">("replay");
  if(!replay)return children;
  return <>
    <div className="detail-tabs" role="group" aria-label="Selected bed view">
      <button type="button" aria-pressed={view==="replay"} onClick={()=>setView("replay")}>Replay</button>
      <button type="button" aria-pressed={view==="details"} onClick={()=>setView("details")}>Bed details</button>
    </div>
    <div hidden={view!=="replay"}>{replay}</div>
    <div hidden={view!=="details"}>{children}</div>
  </>;
}
