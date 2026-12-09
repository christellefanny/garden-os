"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import Dialog from "@/components/ui/Dialog";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { GUEST_ID, readGuest, saveGuestSpaces, writeGuest } from "@/lib/guest";
import { supabase } from "@/lib/supabase";
import AddTaskButton from "@/components/AddTaskButton";
import FirstGardenSteps from "@/components/FirstGardenSteps";
import { transact } from "@/lib/photo-local";
import { uploadCloudEntry, type PhotoEntry } from "@/lib/photo-cloud";
import InteriorHeader from "@/components/InteriorHeader";
import GardenCollection from "@/components/GardenCollection";
import {artBed} from "@/lib/illustrated-garden";
import {explicitSpace,replaySeason,type GardenMonth,type ReplayOrigin} from "@/lib/garden-progression";
import {nineBedLayout} from "@/lib/garden-layout";
import { replayFrost } from "@/lib/replay-frost";
import BedReplay from "@/components/BedReplay";
import SeasonMemory from "@/components/SeasonMemory";
import {isSeasonPin,type SeasonPin} from "@/lib/season-memory";
import SpacePortrait from "@/components/SpacePortrait";
import LegacySpaces from "@/components/LegacySpaces";
import { connectGardenPlants } from "@/lib/connected-garden";
import { useCloudData } from "@/components/CloudDataBoundary";
import {
  ConservatoryNavigation,
  ConservatoryTopbar,
  ModernDashboard,
  TasksPage,
  JournalPage,
  useVault,
  destinations,
  type Destination,
} from "@/components/ConservatoryUI";
import { usePlantingLocation } from "@/lib/planting-location-store";
import GuidedGardenSetup, { type GuidedGardenDraft } from "@/components/GuidedGardenSetup";
import { loadCalendarOptions } from "@/lib/growing-calendar";
import NewGardenModal from "@/components/NewGardenModal";
import SpaceEditor, { type SpaceInput } from "@/components/SpaceEditor";
import SpacePanel from "@/components/SpacePanel";
import { clearReplayPage, monthForGarden, readReplayPage, type ReplayPage } from "@/lib/garden-replay";
import {materializeBedDraft,type BedDraft} from "@/lib/bed-draft";
import PlantPlanner from "@/components/PlantPlanner";
import GrowingCalendarNavigation from "@/components/GrowingCalendarNavigation";
import { isGrowingCalendarDestination } from "@/lib/navigation";
import GrowingCalendar from "@/components/GrowingCalendar";
import PlantVault from "@/components/PlantVault";
import FlowersPage from "@/components/FlowersPage";
import { stableLayoutSpaceDrafts } from "@/lib/garden-space-layout";
import { layoutSpaceDrafts, type Bed } from "@/lib/garden-layout";
import GardenLayout from "@/components/GardenLayout";
import {loadCustomLayouts} from "@/components/BlankGardenLayout";
import {clearGardenLayoutEntry,findSpaceOnLayout,readGardenLayoutEntry} from "@/lib/garden-layout-bridge";
import {
  readDetails,
  spaceSize,
  spaceSummary,
  type Garden,
  type Space,
  type SpaceDetails,
} from "@/lib/garden";

const FlowerCorner = dynamic(() => import("@/components/FlowerCorner"), { loading: () => <p role="status">Opening Flower Corner…</p> });

const GardenLearning = dynamic(() => import("@/components/GardenLearning"), { loading: () => <p role="status">Opening garden guides…</p> });

const GardenPictures = dynamic(() => import("@/components/PhotoJournal"), { loading: () => <p role="status">Opening garden pictures…</p> });

function pageView(page: Destination) {
  return page === "Beginner’s Guide" ? "beginners-guide" : page === "Growing Calendar" ? "calendar" : page.toLowerCase().replaceAll(" ", "-");
}

function readPageFromUrl(guest = false): Destination {
  if (typeof window === "undefined") return "Dashboard";
  const requestedView = new URLSearchParams(window.location.search).get("view");
  // Keep old Vision Board bookmarks opening the same saved inspiration collection.
  const view = requestedView === "vision-board" ? "garden-inspiration" : requestedView === "flower-library" ? "flower-corner" : requestedView;
  return destinations.find((destination) => pageView(destination) === view && (!guest || destination !== "Plant Vault")) ?? "Dashboard";
}

function readGardenPageFromUrl(): string | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  return params.get("view") === "my-gardens" ? params.get("garden") : null;
}

function replayFromUrl() {
  return typeof window === "undefined" ? null : readReplayPage(new URLSearchParams(window.location.search));
}

function inspect(space: Space) {
  try {
    return { ...spaceSummary(space), error: "" };
  } catch (error) {
    return {
      plants: 0,
      capacity: null,
      area: 0,
      details: null,
      error: error instanceof Error ? error.message : "Unsupported record",
    };
  }
}

export default function GardenWorkspace({
  initialGardens,
  initialSpaces,
  initialError,
  guestNotice,
  guestWarning = false,
  userId,
  onSignOut,
}: {
  initialGardens: Garden[];
  initialSpaces: Space[];
  initialError: string;
  guestNotice?: ReactNode;
  guestWarning?: boolean;
  userId: string;
  onSignOut: () => Promise<void>;
}) {
  const sync = useCloudData();
  const guestMode = userId === GUEST_ID;
  const [page, setPage] = useState<Destination>(() => readPageFromUrl(guestMode));
  const [vaultQuery,setVaultQuery]=useState("");
  const [searchInput, setSearchInput] = useState<{ gardenId: string; value: string } | null>(null);
  const vault = useVault(userId, page);
  const [allGardens, setGardens] = useState(initialGardens);
  const gardens = useMemo(() => allGardens.filter((g) => !/^garden os verification(?:\s*\(temporary\))?$/i.test(g.name.trim())), [allGardens]);
  const [storedSpaces, setSpaces] = useState(initialSpaces);
  const spaces = useMemo(
    () =>
      storedSpaces.map((space) => {
        try {
          const d = spaceSummary(space).details;
          const plants = d.plants.map((plant) => {
            const record = vault.find((p) => p.id === plant.vaultPlantId);
            return record
              ? { ...plant, name: record.name, variety: record.variety }
              : plant;
          });
          return { ...space, notes: JSON.stringify({ ...d, plants }) };
        } catch {
          return space;
        }
      }),
    [storedSpaces, vault],
  );
  const [layoutVisit,setLayoutVisit]=useState(0);
  const [layoutTemplate,setLayoutTemplate]=useState<string|undefined>();
  const [layoutSpace, setLayoutSpace] = useState<string | undefined>();
  const [layoutBed, setLayoutBed] = useState<string | undefined>();
  const [rotationRequest,openRotation]=useState(0);
  const readLayoutEntry=()=>typeof window==="undefined"?null:readGardenLayoutEntry(new URLSearchParams(window.location.search));
  const [layoutEntry,setLayoutEntry]=useState(readLayoutEntry);
  const [mapOrigin,setMapOrigin]=useState<ReplayOrigin|null>(null);
  const [mapMonth,setMapMonth]=useState<GardenMonth|null>(()=>{
    if(typeof window==="undefined")return null;
    const match=new URLSearchParams(window.location.search).get("mapMonth")?.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
    return match?{year:Number(match[1]),month:Number(match[2])}:null;
  });
  const [replayPage,setReplayPage] = useState<ReplayPage|null>(replayFromUrl);
  const [gardenPageId, setGardenPageId] = useState<string | null>(readGardenPageFromUrl);
  const [selectedGardenId, setGardenId] = useState(initialGardens[0]?.id ?? "");
  const gardenId = gardenPageId ?? (layoutEntry&&gardens.some(g=>g.id===layoutEntry.garden)?layoutEntry.garden:null) ?? (replayPage?.map&&typeof window!=="undefined"?new URLSearchParams(window.location.search).get("garden"):null) ?? (gardens.some((g) => g.id === selectedGardenId) ? selectedGardenId : (gardens[0]?.id ?? ""));
  const [error, setError] = useState(initialError);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [importCandidate, setImportCandidate] = useState<Space | null>(null);
  const [editor, setEditor] = useState<"new" | string | null>(null);
  const [openId, setOpenId] = useState<string|null>(null);
  const [plannerCrop, setPlannerCrop] = useState("");
  const [plantSpacing, setPlantSpacing] = useState<number | undefined>();
  const [planner, setPlanner] = useState(false);
  const [addingFirstPlant, setAddingFirstPlant] = useState(false);
  const [savingGarden, setSavingGarden] = useState(false);
  const [picturesGardenId, setPicturesGardenId] = useState<string | null>(null);
  const [picturesSpaceId, setPicturesSpaceId] = useState<string | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(
    () =>
      typeof window !== "undefined" &&
      page === "Growing Calendar",
  );
  const [vaultOpen, setVaultOpen] = useState(() => page === "Plant Vault");
  const [layoutOpen, setLayoutOpen] = useState(() => page === "Garden Layout");
  const [gardenForm, setGardenForm] = useState<"new" | "edit" | null>(
    initialGardens.length ? null : "new",
  );
  const focusGardenSection = useRef(false);
  function navigateGardenSection(next: "My Gardens" | "Garden Inspiration") {
    focusGardenSection.current = true;
    navigate(next);
  }
  function gardenSectionRef(section: HTMLElement | null) {
    if (section && focusGardenSection.current) {
      focusGardenSection.current = false;
      section.focus({ preventScroll: true });
    }
  }
  function navigate(next: Destination) {
    if (guestMode && next === "Plant Vault") next = "Dashboard";
    setLayoutEntry(null);
    setLayoutTemplate(undefined);
    setLayoutBed(undefined);
    setLayoutSpace(undefined);
    if(next==="Garden Layout")setLayoutVisit(visit=>visit+1);
    const url = new URL(window.location.href);
    url.searchParams.set("view", pageView(next));
    url.searchParams.delete("garden");
    clearGardenLayoutEntry(url.searchParams);
    clearReplayPage(url.searchParams);
    setReplayPage(null);setMapOrigin(null);setMapMonth(null);openRotation(0);
    setGardenPageId(null);
    setEditor(null);
    setAddingFirstPlant(false);
    setOpenId(null);
    setGardenForm(null);
    if (url.href !== window.location.href) window.history.pushState(null, "", url);
    setPage(next);
    setVaultOpen(next === "Plant Vault");
    setLayoutOpen(next === "Garden Layout");
    setCalendarOpen(next === "Growing Calendar");
    setSearchInput(null);
    window.scrollTo({ top: 0, behavior: "auto" });
  }
  useEffect(() => {
    function restorePage() {
      const next = readPageFromUrl(guestMode);
      setPage(next);
      setGardenPageId(readGardenPageFromUrl());
      setLayoutEntry(typeof window==="undefined"?null:readGardenLayoutEntry(new URLSearchParams(window.location.search)));
      setLayoutTemplate(undefined);setLayoutBed(undefined);setLayoutSpace(undefined);
      setLayoutVisit(n=>n+1);
      const restoredMonth=new URLSearchParams(window.location.search).get("mapMonth")?.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
      setMapMonth(restoredMonth?{year:Number(restoredMonth[1]),month:Number(restoredMonth[2])}:null);
      setMapOrigin(null);
      setReplayPage(replayFromUrl());
      setEditor(null);
      setAddingFirstPlant(false);
      setOpenId(null);
      setGardenForm(null);
      setVaultOpen(next === "Plant Vault");
      setLayoutOpen(next === "Garden Layout");
      setCalendarOpen(next === "Growing Calendar");
      setSearchInput(null);
    }
    window.addEventListener("popstate", restorePage);
    return () => window.removeEventListener("popstate", restorePage);
  }, [guestMode]);
  const [loaded, setLoaded] = useState(!initialError);
  useEffect(() => {
    Promise.resolve().then(() => {
      try {
        const saved = localStorage.getItem(`garden-os-active-garden-${userId}`);
        if (initialGardens.some((g) => g.id === saved)) setGardenId(saved!);
      } catch {
        /* Garden selection remains available for this visit. */
      }
    });
  }, [initialGardens, userId]);
  const garden = gardens.find((g) => g.id === gardenId);
  const picturesGarden = gardens.find(g => g.id === picturesGardenId);
  const gardenSpaces = spaces.filter((s) => s.garden_id === gardenId);
  const summaries = useMemo(
    () => new Map(spaces.map((s) => [s.id, inspect(s)])),
    [spaces],
  );
  const activeSpaces = gardenSpaces.filter(
    (s) => !summaries.get(s.id)?.details?.archived,
  );
  const layoutTargets=new Map<string,NonNullable<ReturnType<typeof findSpaceOnLayout>>>();
  if(typeof window!=="undefined"&&gardenPageId&&gardenId){
    try{
      const custom=loadCustomLayouts(`garden-os-custom-layouts-v1-${userId}-${gardenId}`);
      const originalRaw=localStorage.getItem(`garden-os-layout-2027-${userId}-${gardenId}`);
      const original={id:"original",items:nineBedLayout(JSON.parse(originalRaw??"null"))};
      const preferred=localStorage.getItem(`garden-os-layout-selection-${userId}-${gardenId}`)??undefined;
      for(const space of activeSpaces){
        const target=findSpaceOnLayout(space.id,gardenId,activeSpaces,[...custom,original],preferred);
        if(target)layoutTargets.set(space.id,target);
      }
    }catch{/* Invalid or unavailable storage never links a bed by guesswork. */}
  }
  const showSearch = !guestMode || activeSpaces.some(space => Boolean(space.name?.trim() || space.notes?.trim()));
  const search = showSearch && searchInput?.gardenId === gardenId ? searchInput.value : "";
  const archivedSpaces = gardenSpaces.filter(
    (s) => summaries.get(s.id)?.details?.archived,
  );
  const sourceYear=garden?.year??new Date().getFullYear();
  const [cardReplayDates,setCardReplayDates]=useState<Record<string,GardenMonth>>({});
  const replayRegion=/\bPlainfield\s*,?\s+(?:IL|Illinois)\b/i.test(garden?.location ?? "") ? "northern-il" : undefined;
  const mapDate=mapMonth&&((mapMonth.year===sourceYear-1&&mapMonth.month>=10)||mapMonth.year===sourceYear)?mapMonth:{year:sourceYear,month:monthForGarden(sourceYear)};
  const mapOpen=page==="Garden Layout"&&Boolean(replayPage?.map);
  const replayYear=replayPage?.year!==undefined&&Math.abs(replayPage.year-sourceYear)<=1?replayPage.year:sourceYear;
  const replayMonth = replayPage?.month ?? monthForGarden(garden?.year ?? new Date().getFullYear());
  const requestedBed = ((page==="My Gardens" && gardenPageId)||mapOpen) && replayPage?.bed
    ? activeSpaces.find(space=>space.id===replayPage.bed)
    : undefined;
  const replayBed = requestedBed && !summaries.get(requestedBed.id)?.error ? requestedBed : undefined;
  function originalArtwork(spaceId:string){
    try {
      const beds=nineBedLayout(JSON.parse(localStorage.getItem(`garden-os-layout-2027-${userId}-${gardenId}`)??"null"));
      const linked=beds.filter(bed=>explicitSpace(bed,activeSpaces)?.id===spaceId);
      return linked.length===1?artBed(linked[0].id):undefined;
    }catch{return undefined;}
  }
  const modalSpace = activeSpaces.find(space=>space.id===openId);
  const opened = modalSpace ?? replayBed;
  function writeReplay(bed:string,month:number,replace:boolean,year?:number,origin?:ReplayOrigin) {
    if (!garden) return;
    const url = new URL(window.location.href);
    const isMap=Boolean(origin||replayPage?.map)&&page==="Garden Layout";
    url.searchParams.set("view",isMap?pageView("Garden Layout"):"my-gardens");
    if(isMap){
      const from=origin?.layout??replayPage?.layout;
      if(from)url.searchParams.set("layoutFrom",from);
      if(origin?.item)url.searchParams.set("mapItem",origin.item);
      if(origin)url.searchParams.set("mapMonth",origin.date.year+"-"+String(origin.date.month).padStart(2,"0"));
    }
    if(year!==undefined)url.searchParams.set("replayYear",String(year));
    else if(!replace)url.searchParams.delete("replayYear");
    url.searchParams.set("garden",garden.id);
    url.searchParams.set("replay","1");
    url.searchParams.set("month",String(month));
    url.searchParams.set("bed",bed);
    if (url.href!==window.location.href) {
      if (replace) window.history.replaceState(null,"",url);
      else window.history.pushState(null,"",url);
    }
    setReplayPage({bed,month,...(year!==undefined?{year}:{}),...(isMap?{map:true,layout:origin?.layout??replayPage?.layout}:{})});
  }
  function openMapReplay(bed:string,origin:ReplayOrigin){
    if(!garden||!activeSpaces.some(space=>space.id===bed&&!summaries.get(space.id)?.error))return;
    setMapOrigin(origin);setOpenId(null);setEditor(null);setPlantSpacing(undefined);setPlannerCrop("");
    focusGardenSection.current=true;
    writeReplay(bed,origin.date.month,false,origin.date.year,origin);
    window.scrollTo({top:0,behavior:"auto"});
  }
  function closeMapReplay(){
    setGardenId(gardenId);
    const url=new URL(window.location.href);
    const from=replayPage?.layout;
    const item=url.searchParams.get("mapItem");
    const month=url.searchParams.get("mapMonth");
    const match=month?.match(/^(\d{4})-(\d{2})$/);
    if(match)setMapMonth({year:Number(match[1]),month:Number(match[2])});
    clearReplayPage(url.searchParams);
    if(from)url.searchParams.set("layoutFrom",from);
    if(item)url.searchParams.set("mapItem",item);
    if(match&&month)url.searchParams.set("mapMonth",month);
    window.history.replaceState(null,"",url);
    setReplayPage(null);setMapOrigin(null);
  }
  function openRotationPlan(){
    if(!garden)return;
    if(mapOpen){closeMapReplay();openRotation(n=>n+1);return;}
    setLayoutEntry(null);setLayoutSpace(undefined);setLayoutBed(undefined);setLayoutTemplate(undefined);setLayoutVisit(n=>n+1);
    setGardenId(garden.id);setOpenId(null);setEditor(null);setReplayPage(null);setGardenPageId(null);
    setPage("Garden Layout");setLayoutOpen(true);setVaultOpen(false);setCalendarOpen(false);
    const url=new URL(window.location.href);
    clearReplayPage(url.searchParams);clearGardenLayoutEntry(url.searchParams);
    url.searchParams.set("view",pageView("Garden Layout"));
    url.searchParams.set("layoutFrom","growing-spaces");
    url.searchParams.set("garden",garden.id);
    window.history.pushState(null,"",url);
    openRotation(n=>n+1);
    window.scrollTo({top:0,behavior:"auto"});
  }
  function openReplay(bed:string,date?:GardenMonth) {
    if (!garden) return;
    focusGardenSection.current=true;
    setGardenPageId(garden.id);
    setPage("My Gardens"); setVaultOpen(false); setCalendarOpen(false); setLayoutOpen(false);
    setOpenId(null); setEditor(null); setPlantSpacing(undefined); setPlannerCrop("");
    setGardenForm(null); setSearchInput(null); setNotice("");
    writeReplay(bed,date?.month??replayMonth,false,date?.year);
    window.scrollTo({top:0,behavior:"auto"});
  }
  const editing = activeSpaces.find((s) => s.id === editor);

  function openSavedLayouts(id:string,target?:{layout:string;item:string}){
    if(!gardens.some(g=>g.id===id))return;
    const url=new URL(window.location.href);
    clearReplayPage(url.searchParams);clearGardenLayoutEntry(url.searchParams);
    url.searchParams.set("view","garden-layout");url.searchParams.set("garden",id);url.searchParams.set("layoutEntry","saved");
    if(target){url.searchParams.set("layoutTarget",target.layout);url.searchParams.set("layoutItem",target.item);}
    if(url.href!==window.location.href)window.history.pushState(null,"",url);
    setLayoutEntry({garden:id,layout:target?.layout,item:target?.item});
    setLayoutTemplate(undefined);setLayoutBed(undefined);setLayoutSpace(undefined);setLayoutVisit(n=>n+1);
    setReplayPage(null);setMapOrigin(null);setMapMonth(null);openRotation(0);
    setGardenPageId(null);setOpenId(null);setEditor(null);setGardenForm(null);setSearchInput(null);
    setPage("Garden Layout");setLayoutOpen(true);setVaultOpen(false);setCalendarOpen(false);
    window.scrollTo({top:0,behavior:"auto"});
  }
  function openGarden(id: string) {
    selectGarden(id);
    const url = new URL(window.location.href);
    url.searchParams.set("view", "my-gardens");
    url.searchParams.set("garden", id);
    clearGardenLayoutEntry(url.searchParams);setLayoutEntry(null);
    clearReplayPage(url.searchParams);
    setReplayPage(null);
    if (url.href !== window.location.href) window.history.pushState(null, "", url);
    setGardenPageId(id);
    setPage("My Gardens");
    setVaultOpen(false); setCalendarOpen(false); setLayoutOpen(false); setSearchInput(null);
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function selectGarden(id: string) {
    setGardenId(id);
    setOpenId(null);
    setEditor(null);
    setGardenForm(null);
    setNotice("");
    try {
      localStorage.setItem(`garden-os-active-garden-${userId}`, id);
    } catch {
      /* Selection works without browser storage. */
    }
  }
  function startGarden() {
    navigate("My Gardens");
    setGardenForm("new");
  }
  function addFirstPlant() {
    if (!garden) { startGarden(); return; }
    openGarden(garden.id);
    setPlannerCrop("");
    setPlantSpacing(12);
    if (activeSpaces.length) setOpenId(activeSpaces[0].id);
    else { setAddingFirstPlant(true); setEditor("new"); }
  }
  const firstGardenSteps = gardens.length <= 1 && loaded && !error ? <FirstGardenSteps
    userId={userId}
    garden={garden}
    hasPlants={vault.length > 0 || activeSpaces.some(space => Boolean(summaries.get(space.id)?.plants))}
    hasSpaces={activeSpaces.length > 0}
    onGarden={startGarden}
    onPlant={addFirstPlant}
    onCalendar={() => navigate("Growing Calendar")}
  /> : null;

  async function reload() {
    setBusy(true);
    try {
      if (userId === GUEST_ID) {
        const local = readGuest();
        setGardens(local.gardens); setSpaces(local.spaces);
        setNotice("Garden refreshed from this device.");
        return;
      }
      const g = await supabase
        .from("gardens")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      if (g.error) throw new Error(g.error.message);
      const ids = g.data.map((item) => item.id);
      const s = ids.length
        ? await supabase
            .from("growing_spaces")
            .select("*")
            .in("garden_id", ids)
            .order("created_at", { ascending: true })
        : { data: [], error: null };
      if (s.error) throw new Error(s.error.message);
      setGardens(g.data as Garden[]);
      setSpaces(s.data as Space[]);
      setLoaded(true);
      setError("");
      setNotice("Saved garden refreshed.");
      if (!g.data.some((item) => item.id === gardenId))
        setGardenId(g.data[0]?.id ?? "");
    } catch (error) {
      setError(
        `Could not refresh: ${error instanceof Error ? error.message : "Connection failed"}`,
      );
    } finally {
      setBusy(false);
    }
  }
  async function saveSpace(
    input: SpaceInput,
    existing?: Space,
    photoFiles: File[] = [],
    onCreated?: (id: string) => void,
    targetGardenId = gardenId,
  ): Promise<boolean> {
    if (busy || !garden || !loaded) return false;
    setBusy(true);
    setNotice("");
    setError("");
    async function saveProgressPhotos(spaceId: string) {
      if (!photoFiles.length) return;
      const date = new Date().toISOString().slice(0, 10);
      const entry: PhotoEntry = {
        id: userId + ":" + crypto.randomUUID(), gardenId, gardenName: garden?.name || "",
        spaceId, date, category: "Plant Progress", caption: "", plant: "", bed: input.name,
        photos: photoFiles, photoDetails: Object.fromEntries(photoFiles.map((file, index) => [String(index), {
          name: file.name.slice(0, 150), description: "", date, category: "Plant Progress", folderId: "",
        }])),
      };
      // Persist originals before attempting remote upload.
      await transact("entries", "readwrite", store => store.put(entry));
      if (userId !== GUEST_ID) {
        try {
          const synced = await uploadCloudEntry(supabase, entry);
          await transact("entries", "readwrite", store => store.put(synced));
        } catch {
          setNotice("Growing space saved. Pictures are safe on this device and will sync when you open its gallery.");
        }
      }
    }
    try {
      if (userId === GUEST_ID) {
        const saved = { ...input, id: existing?.id ?? crypto.randomUUID(), garden_id: existing ? gardenId : targetGardenId, updated_at: new Date().toISOString() } as Space;
        saveGuestSpaces([saved]);
        setSpaces(readGuest().spaces);
        await saveProgressPhotos(saved.id);
        setNotice("Changes and selected pictures saved on this device.");
        if (!existing) onCreated?.(saved.id);
        return true;
      }
      const query = existing
        ? supabase
            .from("growing_spaces")
            .update({ ...input, updated_at: new Date().toISOString() })
            .eq("id", existing.id)
            .eq("garden_id", gardenId)
            .eq("updated_at", existing.updated_at)
        : supabase
            .from("growing_spaces")
            .insert({ ...input, garden_id: targetGardenId });
      const { data, error } = await query.select("*").maybeSingle();
      if (error) throw new Error(error.message);
      if (!data)
        throw new Error(
          "This space changed in another tab or you no longer have access. Close the editor, refresh your garden, and try again.",
        );
      setSpaces((current) =>
        existing
          ? current.map((s) => (s.id === existing.id ? (data as Space) : s))
          : [...current, data as Space],
      );
      setNotice("Changes saved.");
      if (photoFiles.length) await saveProgressPhotos((data as Space).id);
      if (!existing) onCreated?.((data as Space).id);
      return true;
    } catch (error) {
      setError(
        `Not saved: ${error instanceof Error ? error.message : "Connection failed. Your changes have not been saved."}`,
      );
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function createLayoutSpaces(
    beds: Bed[],
    excludePeppers = true,
    stableIdsOnly = false,
  ): Promise<number | null> {
    if (busy || !garden || !loaded) return null;
    setBusy(true);
    setError("");
    const draftsFor = (existing: Space[]) => stableIdsOnly
      ? stableLayoutSpaceDrafts(beds, existing, gardenId)
      : layoutSpaceDrafts(beds, existing, excludePeppers);
    try {
      if (userId === GUEST_ID) {
        const drafts = draftsFor(readGuest().spaces.filter(s => s.garden_id === gardenId));
        const next = drafts.map(draft => ({ ...draft, id: crypto.randomUUID(), garden_id: gardenId, updated_at: new Date().toISOString() })) as Space[];
        saveGuestSpaces(next); setSpaces(readGuest().spaces);
        setNotice(`${next.length} growing spaces saved on this device.`);
        return next.length;
      }
      const current = await supabase
        .from("growing_spaces")
        .select("*")
        .eq("garden_id", gardenId);
      if (current.error) throw new Error(current.error.message);
      const drafts = draftsFor(current.data as Space[]);
      if (!drafts.length) return 0;
      const { data, error } = await supabase
        .from("growing_spaces")
        .insert(drafts.map((draft) => ({ ...draft, garden_id: gardenId })))
        .select("*");
      if (error) throw new Error(error.message);
      setSpaces((previous) => [
        ...previous.filter((space) => space.garden_id !== gardenId),
        ...(current.data as Space[]),
        ...(data as Space[]),
      ]);
      setNotice(`${data.length} growing spaces created from your layout.`);
      return data.length;
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Spaces could not be saved.",
      );
      return null;
    } finally {
      setBusy(false);
    }
  }
  async function saveSpaceName(id:string,name:string,updatedAt:string):Promise<string|null> {
    const source=storedSpaces.find(space=>space.id===id && space.garden_id===gardenId);
    if(busy || !source || !loaded)return "This space isn’t available. Reopen it and try again.";
    if(source.updated_at!==updatedAt)return "This space changed. Reopen the name editor, then try again.";
    setBusy(true);
    setNotice("");
    try {
      if(userId===GUEST_ID) {
        const current=readGuest().spaces.find(space=>space.id===source.id && space.garden_id===source.garden_id);
        if(!current || current.updated_at!==source.updated_at)return "This space changed in another tab. Refresh your garden, then try again.";
        saveGuestSpaces([{...current,name,updated_at:new Date().toISOString()}]);
        setSpaces(readGuest().spaces);
      } else {
        const {data,error}=await supabase.from("growing_spaces")
          .update({name,updated_at:new Date().toISOString()})
          .eq("id",source.id).eq("garden_id",source.garden_id).eq("updated_at",source.updated_at)
          .select("*").maybeSingle();
        if(error)return "The name wasn’t saved. Try again.";
        if(!data)return "This space changed or is no longer available. Refresh your garden, then try again.";
        setSpaces(current=>current.map(space=>space.id===source.id?data as Space:space));
      }
      setNotice("Name saved.");
      return null;
    } catch {
      return "The name wasn’t saved. Check your connection and try again.";
    } finally {
      setBusy(false);
    }
  }
  async function createBedFromDraft(source:Space,draft:BedDraft,destinationId:string,name:string) {
    const destination=gardens.find(g=>g.id===destinationId && g.id!==source.garden_id && g.year===draft.year);
    const title=name.trim();
    if(!destination || !garden || draft.year!==garden.year+1 || !title || title.length>100 || !draft.plants.length)return false;
    if(spaces.some(space=>space.garden_id===destinationId && space.name.trim().toLowerCase()===title.toLowerCase())){
      return false;
    }
    return saveSpace(materializeBedDraft(source,draft,title,()=>crypto.randomUUID()),undefined,[],undefined,destination.id);
  }
  async function saveReplayPins(spaceId:string,seasonPins:SeasonPin[]) {
    const source=storedSpaces.find(space=>space.id===spaceId);
    if(!source)return false;
    const {id:_id,garden_id:_gardenId,updated_at:_updated,...input}=source;
    void _id; void _gardenId; void _updated;
    return saveSpace({...input,notes:JSON.stringify({...readDetails(source.notes),seasonPins})},source);
  }
  async function saveDetails(space: Space, details: SpaceDetails) {
    const {
      id: _id,
      garden_id: _gardenId,
      updated_at: _updated,
      ...input
    } = space;
    void _id;
    void _gardenId;
    void _updated;
    let vault = [];
    try {
      vault = JSON.parse(
        localStorage.getItem(`garden-os-plant-vault-${userId}`) || "[]",
      );
    } catch {}
    const connected = connectGardenPlants(details, vault, () =>
      crypto.randomUUID(),
    );
    const saved = await saveSpace(
      { ...input, notes: JSON.stringify(connected.details) },
      space,
    );
    if (saved) {
      try {
        localStorage.setItem(
          `garden-os-plant-vault-${userId}`,
          JSON.stringify(connected.vault),
        );
        window.dispatchEvent(new Event("garden-os-data-change"));
      } catch {
        setNotice(
          "Growing-space plants saved. Browser storage prevented updating the vault; try again after exporting a backup.",
        );
      }
    }
    return saved;
  }
  function finishGardenForm(saved: Garden) {
    setGardens(current => [saved, ...current.filter(item => item.id !== saved.id)]);
    openGarden(saved.id);
    setNotice("Garden saved.");
  }
  async function saveGuidedGarden(draft: GuidedGardenDraft): Promise<Garden> {
    const proposedGarden = { ...draft.garden, id: draft.gardenId };
    const vaultKey = `garden-os-plant-vault-${userId}`;
    const calendarKey = `garden-os-calendar-${userId}`;
    let proposedSpace: Space | undefined;
    let updatedVault: ReturnType<typeof connectGardenPlants>["vault"] | undefined;
    let selectedIds: string[] = [];
    let originalVault: string | null = null;
    let originalCalendar: string | null = null;
    if (draft.space) {
      const details = readDetails(draft.space.input.notes);
      if (details.plants.length) {
        originalVault = localStorage.getItem(vaultKey);
        const existing: unknown = JSON.parse(originalVault || "[]");
        if (!Array.isArray(existing)) throw new Error("Your saved Plant Vault couldn’t be read. It was not changed.");
        const connected = connectGardenPlants({
          ...details, plants: details.plants.map(plant => ({...plant, vaultPlantId: plant.vaultPlantId || plant.id})),
        }, existing, () => crypto.randomUUID());
        selectedIds = connected.details.plants.flatMap(plant => plant.vaultPlantId ? [plant.vaultPlantId] : []);
        updatedVault = connected.vault;
        proposedSpace = {...draft.space.input, notes: JSON.stringify(connected.details), id: draft.space.id, garden_id: proposedGarden.id, updated_at: new Date().toISOString()};
      } else {
        proposedSpace = {...draft.space.input, id: draft.space.id, garden_id: proposedGarden.id, updated_at: new Date().toISOString()};
      }
    }
    let calendar: ReturnType<typeof loadCalendarOptions> | undefined;
    if (selectedIds.length) {
      originalCalendar = localStorage.getItem(calendarKey);
      if (originalCalendar) {
        const saved = JSON.parse(originalCalendar);
        if (!saved || !saved.tasks || !saved.plants || !/^\d{2}-\d{2}$/.test(saved.lastFrost) || !/^\d{2}-\d{2}$/.test(saved.firstFrost) || (saved.reminders !== undefined && !Array.isArray(saved.reminders)))
          throw new Error("Your calendar couldn’t be read. Its existing data was not changed.");
      }
      calendar = loadCalendarOptions(userId);
      calendar = {...calendar, plants: {...calendar.plants}};
      // Suggestions for plants chosen here aren't saved tasks or phone reminders.
      for (const id of selectedIds) if (calendar.plants[id]?.included === undefined)
        calendar.plants[id] = {...calendar.plants[id], included: true};
    }
    let savedGarden = proposedGarden;
    if (guestMode) {
      const state = readGuest();
      savedGarden = state.gardens.find(g => g.id === proposedGarden.id) || proposedGarden;
      const existingSpace = proposedSpace && state.spaces.find(s => s.id === proposedSpace!.id);
      if (existingSpace && existingSpace.garden_id !== savedGarden.id) throw new Error("This growing space belongs to a different garden.");
      const nextSpaces = proposedSpace && !existingSpace ? [...state.spaces, proposedSpace] : state.spaces;
      writeGuest({gardens: [savedGarden, ...state.gardens.filter(g => g.id !== savedGarden.id)], spaces: nextSpaces});
      setSpaces(nextSpaces);
    } else {
      const readGarden = () => supabase.from("gardens").select("*").eq("id",proposedGarden.id).eq("user_id",userId).maybeSingle();
      const current = await readGarden();
      if (current.error) throw new Error(current.error.message);
      if (current.data) savedGarden = current.data as Garden;
      else {
        const result = await supabase.from("gardens").insert({...proposedGarden,user_id:userId}).select("*").single();
        const stored = result.error?.code === "23505" ? await readGarden() : result;
        if (stored.error || !stored.data) throw new Error(stored.error?.message || "The garden did not save. Try again.");
        savedGarden = stored.data as Garden;
      }
      if (proposedSpace) {
        const space = proposedSpace;
        const readSpace = () => supabase.from("growing_spaces").select("*").eq("id",space.id).eq("garden_id",savedGarden.id).maybeSingle();
        const currentSpace = await readSpace();
        if (currentSpace.error) throw new Error(currentSpace.error.message);
        let savedSpace = currentSpace.data as Space | null;
        if (!savedSpace) {
          const inserted = await supabase.from("growing_spaces").insert(space).select("*").single();
          const stored = inserted.error?.code === "23505" ? await readSpace() : inserted;
          if (stored.error || !stored.data) throw new Error(stored.error?.message || "The growing space did not save. Retry to finish this garden.");
          savedSpace = stored.data as Space;
        }
        const saved = savedSpace;
        setSpaces(current => [...current.filter(s => s.id !== saved.id), saved]);
      }
    }
    if (updatedVault || calendar) {
      try {
        if ((updatedVault && localStorage.getItem(vaultKey) !== originalVault) || (calendar && localStorage.getItem(calendarKey) !== originalCalendar)) throw new Error("Data changed in another tab.");
        if (updatedVault) localStorage.setItem(vaultKey, JSON.stringify(updatedVault));
        if (calendar) localStorage.setItem(calendarKey, JSON.stringify(calendar));
        window.dispatchEvent(new Event("garden-os-data-change"));
      } catch {
        throw new Error("Your garden was saved, but this browser couldn’t save the plant collection or Calendar suggestions. Retry to finish without creating a duplicate.");
      }
    }
    return savedGarden;
  }
  function exportGarden() {
    const url = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            {
              version: 1,
              exportedAt: new Date().toISOString(),
              garden,
              spaces: gardenSpaces,
            },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `garden-os-${garden?.year ?? "backup"}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice("Garden backup downloaded.");
  }

  const growingLocation = usePlantingLocation();
  const springFrost=replayFrost(userId,growingLocation?.lastSpringFrost);
  const fallFrost=replayFrost(userId,growingLocation?.firstFallFrost,'fall');
  function renderMapBedReplay(spaceId:string,origin:ReplayOrigin){
    const space=activeSpaces.find(space=>space.id===spaceId), summary=summaries.get(spaceId);
    if(!space||!summary?.details||summary.error)return null;
    const details=summary.details, season=replaySeason(origin.date.month);
    return <div className="map-inline-replay" data-growing-season={season} data-season={season}>
      <BedReplay onCard mapInline crossYear bed={space.name} year={sourceYear} plants={details.plants} entries={details.entries}
        artwork={origin.art} replayMonth={origin.date.month} replayYear={origin.date.year} onReplayDate={setMapMonth}
        frost={springFrost} fallFrost={fallFrost} region={replayRegion}
        memory={(month,canvas)=><SeasonMemory canvas={canvas} bed={space.name} year={sourceYear}
          plants={details.plants} pins={Array.isArray(details.seasonPins)?details.seasonPins.filter(isSeasonPin):[]}
          month={month} dimensions={space} busy={busy}
          context={{owner:userId,garden:space.garden_id,space:space.id}}
          onPins={pins=>saveReplayPins(space.id,pins)} onRotationPlan={()=>openRotation(n=>n+1)}
          draftGardens={gardens.filter(g=>g.year===sourceYear+1&&g.id!==space.garden_id)}
          onCreateDraftBed={(draft,id,name)=>createBedFromDraft(space,draft,id,name)}/>}/>
      <button type="button" className="seasonal-link min-h-11 text-sm font-semibold underline underline-offset-4"
        aria-label={`Open full Bed Replay for ${space.name}`} onClick={()=>openMapReplay(space.id,origin)}>Open full Bed Replay</button>
    </div>;
  }
  const [locationRequested, setLocationRequested] = useState(false);
  const closeLocationRequest = useCallback(() => setLocationRequested(false), []);
  function openGrowingLocation() {
    if (page !== "Dashboard") navigate("Dashboard");
    setLocationRequested(true);
  }
  const topbar = (
      <ConservatoryTopbar
        location={growingLocation ? `${growingLocation.place} · Zone ${growingLocation.zone}` : garden?.location ?? ""}
        onLocation={openGrowingLocation}
        showSearch={showSearch}
        search={search}
        onSearch={value => setSearchInput({ gardenId, value })}
        navigate={navigate}
      />
  );
  const searchAndError = <>
      {search && (
        <section className="modern-card search-results">
          <h2>Search results</h2>
          {(guestMode ? [] : vault)
            .filter((plant) =>
              `${plant.name} ${plant.variety} ${plant.notes}`
                .toLowerCase()
                .includes(search.toLowerCase()),
            )
            .map((plant) => (
              <button
                key={plant.id}
                onClick={() => navigate("Plant Vault")}
              >
                {plant.name} · {plant.variety} <small>Plant Vault →</small>
              </button>
            ))}
          {activeSpaces
            .filter((space) =>
              `${space.name} ${space.notes}`
                .toLowerCase()
                .includes(search.toLowerCase()),
            )
            .map((space) => (
              <button
                key={space.id}
                onClick={() => {
                  setSearchInput(null);
                  setOpenId(space.id);
                }}
              >
                {space.name}
                <small>Growing space →</small>
              </button>
            ))}
          <p className="empty-copy">
            Search checks your saved plants, spaces, and notes.
          </p>
        </section>
      )}
      {error&&page!=="My Gardens"&&<p role="alert" className="modern-card mb-4">{error}</p>}
  </>;

  return (
    <>
    {page !== "Dashboard" && guestNotice}
    <main data-season={replayBed?replaySeason(replayMonth):undefined} className="seasonal-page min-h-screen text-[var(--foreground)]">
      <ConservatoryNavigation
        page={page}
        navigate={navigate}
        guest={guestMode}
        onSignOut={() => void onSignOut()}
      />
      <div className="conservatory-content">
        <div className="mx-auto max-w-[1500px] px-4 py-6 sm:px-7 lg:px-9">
          {page !== "Dashboard" && topbar}
          {isGrowingCalendarDestination(page) && <GrowingCalendarNavigation page={page} navigate={navigate} />}
          {page === "Garden Inspiration" && <section className="interior-page" aria-label="Inspiration Board" tabIndex={-1} ref={gardenSectionRef}>
            <button type="button" onClick={() => navigateGardenSection("My Gardens")} className="seasonal-outline mb-2 min-h-11 rounded-lg border px-4 text-sm">← Back to My Gardens</button>
            <GardenPictures key="garden-inspiration" userId={userId} collection="inspiration" gardenName="Inspiration Board" gardens={gardens.map(g => ({ id: g.id, name: g.name }))} />
          </section>}
          {page !== "Dashboard" && searchAndError}
          {page === "Dashboard" && (
            <ModernDashboard
              userId={userId}
              garden={garden}
              gardens={gardens}
              spaces={activeSpaces}
              allSpaces={spaces}
              vault={vault}
              navigate={navigate}
              onGarden={openGarden}
              onSavedLayouts={garden?()=>openSavedLayouts(garden.id):undefined}
              onNewGarden={startGarden}
              firstGardenSteps={firstGardenSteps}
              afterHero={guestWarning ? guestNotice : null}
              locationRequested={locationRequested}
              onLocationShown={closeLocationRequest}
              afterLead={<div className="home-workspace-tools">{!guestWarning && guestNotice}{topbar}{searchAndError}</div>}
              onSpace={setOpenId}
              onEditExample={id=>{navigate("Garden Layout");setLayoutTemplate(id);setLayoutBed(undefined);}}
              onSignOut={() => void onSignOut()}
              onVault={query=>{setVaultQuery(query);navigate("Plant Vault");}}
              onBed={(id) => {
                navigate("Garden Layout");
                setLayoutBed(id);
              }}
            />
          )}
          {page === "Tasks" && (
            <TasksPage
              spaces={activeSpaces}
              userId={userId}
              vault={vault}
              onCalendar={() => navigate("Growing Calendar")}
            />
          )}
          {page === "Journal" && (
            <JournalPage
              userId={userId}
              gardenName={garden?.name}
              historySpaces={gardenSpaces}
              spaces={activeSpaces}
              busy={busy}
              onSave={saveDetails}
            />
          )}
          {page === "Settings" && (
            <section className="interior-page settings-page">
              <InteriorHeader title="Settings" eyebrow="A garden that feels like yours" description="Your account, saved collection, appearance, and reminders — together in one calm place."/>
              <div className="settings-grid">
                <section className="settings-card"><p className="modern-eyebrow">Safe and connected</p><h2>{guestMode ? "Device storage" : "Cloud storage"}</h2><p role="status" className="sync-status">{sync.status}</p><p>{guestMode ? "Your work is saved only in this browser. Use Save to an account above to back up and sync across devices." : "Plants, layouts and calendar preferences stay with your account. Local backups protect your changes when you are offline."}</p>
                  {sync.conflicts.map(key=><div className="interior-notice" key={key}><p>{key.startsWith("garden-os-plant-vault")?"Plant Vault":key.includes("calendar")?"Calendar preferences":"Saved layout"} has local and cloud versions. Both are preserved.</p><button className="seasonal-outline" onClick={()=>sync.useCloud(key)}>Use cloud version (keep local backup)</button></div>)}
                  <details className="settings-recovery"><summary>Recovery & backups</summary><div className="settings-action-list">{!guestMode && <button onClick={sync.retry}>Retry cloud synchronization</button>}<button onClick={sync.download}>Download full browser backup</button><button onClick={exportGarden}>Download garden backup</button></div></details>
                </section>
                <section className="settings-card"><p className="modern-eyebrow">Your growing world</p><h2>Garden account</h2><p>{gardens.length} {gardens.length===1?"garden":"gardens"} · {spaces.length} {spaces.length===1?"growing space":"growing spaces"}</p><p>Manage locations, gardening years, bed dimensions and growing spaces in My Gardens.</p><div className="interior-actions"><button className="seasonal-button" onClick={()=>navigate("My Gardens")}>Manage gardens</button><button className="seasonal-outline" onClick={()=>void onSignOut()}>{guestMode ? "Leave guest garden" : "Sign out"}</button></div></section>
                <section className="settings-card appearance-card"><p className="modern-eyebrow">The rhythm of the year</p><h2>Seasonal appearance</h2><p>Choose Automatic or your favorite season in the top navigation. The conservatory stays familiar as its accents change.</p><div className="season-swatches" aria-hidden="true"><span>Spring</span><span>Summer</span><span>Fall</span><span>Winter</span></div></section>
                <section className="settings-card"><p className="modern-eyebrow">A gentle nudge</p><h2>Care reminders & weekly emails</h2><p>Open Calendar for weekly email settings. In Calendar, open Add task → Phone reminders to manage notifications on this device.</p><button className="seasonal-outline" onClick={()=>navigate("Growing Calendar")}>Notification settings</button></section>
              </div>
            </section>
          )}
          {page === "Help" && (
            <section className="interior-page help-page">
              <InteriorHeader title="A little guidance" eyebrow="Grow with confidence" description="A few simple ways to make Garden Atelier part of your growing routine."/>
              <div className="modern-card">
                <h2>Your connected garden</h2>
                <p>
                  Start with My Gardens to create a garden and growing spaces.
                  Keep your seeds and varieties in Plant Vault. Select a layout
                  bed and link it to a growing space to see the same plants in
                  both places.
                </p>
                <h2 className="mt-6">Planning dates, not promises</h2>
                <p>
                  Calendar recommendations use adjustable frost anchors. Check
                  seed packets, soil temperature, and your local forecast.
                  Garden Atelier does not invent weather observations.
                </p>
                <h2 className="mt-6">Remember your season</h2>
                <p>
                  Journal records notes, watering, pests, and measured harvests.
                  Enter a quantity and unit for harvest comparisons. Previous
                  years remain visible in Season History.
                </p>
                <button
                  className="seasonal-button rounded-xl px-4 py-3 mt-4"
                  onClick={() => navigate("My Gardens")}
                >
                  Start in My Gardens
                </button>
              </div>
            </section>
          )}
          {!vaultOpen && !calendarOpen && layoutOpen && (
            <div hidden={Boolean(replayBed)}><GardenLayout
              key={`${userId}-${gardenId || "planning"}-${layoutVisit}`}
              userId={userId}
              gardenId={gardenId || "planning"}
              initialBedId={(typeof window!=="undefined"?new URLSearchParams(window.location.search).get("mapItem"):null)??layoutEntry?.item??layoutBed}
              savedEntry={Boolean(layoutEntry)}
              targetLayout={layoutEntry?.layout}
              onBackToGarden={garden?()=>openGarden(garden.id):undefined}
              initialSpaceId={layoutSpace}
              initialTemplateId={layoutTemplate}
              gardenName={garden?.name ?? "your garden"}
              spaces={activeSpaces}
              year={garden?.year} frost={replayFrost(userId,growingLocation?.lastSpringFrost)}
              mapDate={mapDate} onMapDate={setMapMonth} onReplay={openMapReplay} renderReplay={renderMapBedReplay} rotationRequest={rotationRequest}
              reopenLayout={typeof window!=="undefined"?new URLSearchParams(window.location.search).get("layoutFrom")||undefined:undefined}
              onOpenSpace={(spaceId) => {
                setPlannerCrop(""); setPlantSpacing(undefined);
                setOpenId(spaceId);
              }}
              onCreateSpaces={createLayoutSpaces}
              onCreateLinkedSpaces={beds=>createLayoutSpaces(beds,false,true)}
              onClose={() => navigate("Dashboard")}
            /></div>
          )}
          {calendarOpen && (
            <GrowingCalendar
              onAddPlant={addFirstPlant}
              garden={garden}
              gardens={gardens}
              location={growingLocation?.place || garden?.location || undefined}
              growingLocation={growingLocation}
              spaces={activeSpaces}
              userId={userId}
            />
          )}
          {!guestMode && vaultOpen && (
            <PlantVault key={vaultQuery} initialQuery={vaultQuery} userId={userId} />
          )}
          {page === "Flower Corner" && <FlowerCorner/>}
          {page === "Beginner’s Guide" && <>
            <GardenLearning key={`${userId}:${page}`} userId={userId} garden={garden} kind="beginner" onFlowerGarden={()=>navigate("Flower Garden")} onPlan={()=>navigate("Garden Layout")} onExplorePlants={()=>{setVaultQuery("");navigate("Plant Vault");}}/>
            <div className="beginner-guide-task"><AddTaskButton userId={userId} announceSaved secondary /></div>
          </>}
          {page === "Flower Garden" && <><button type="button" onClick={()=>navigate("My Gardens")} className="seasonal-outline mb-2 min-h-11 rounded-lg border px-4 text-sm">← Back to My Gardens</button><FlowersPage plants={vault} userId={userId} /></>}
          {page === "My Gardens" && !replayBed && (
            <section className="interior-page gardens-page" aria-label="My Gardens" tabIndex={-1} ref={gardenSectionRef}>
              {gardenPageId && <button type="button" onClick={() => navigate("My Gardens")} className="seasonal-outline mb-2 min-h-11 rounded-lg border px-4 text-sm">← All gardens</button>}
              {gardenPageId && !garden ? <InteriorHeader title="Garden unavailable" eyebrow="Your garden" description="Return to All gardens to choose another garden." /> : <GardenCollection
                gardens={(gardenPageId && garden ? [garden] : gardens).map((g) => {
                  const beds = spaces.filter((s) => s.garden_id === g.id && !summaries.get(s.id)?.details?.archived);
                  return { garden: g, spaces: beds.length, plants: beds.reduce((total, s) => total + (summaries.get(s.id)?.plants || 0), 0) };
                })}
                detail={Boolean(gardenPageId)}
                disabled={busy || !loaded}
                onBlooms={() => navigate("Flower Garden")}
                onInspiration={() => navigateGardenSection("Garden Inspiration")}
                taskAction={<AddTaskButton userId={userId} secondary announceSaved />}
                onOpen={openGarden}
                onNew={() => setGardenForm("new")}
              />}
              {loaded && !gardenPageId && !gardens.length && <p className="seasonal-muted mt-3 text-sm">Not ready to add a garden? <Link href="/season-replay-preview" className="seasonal-link inline-flex min-h-11 items-center font-semibold underline">Try the sample Bed Replay</Link>.</p>}
              {gardenPageId && garden && <div
                className={
                  vaultOpen || layoutOpen || calendarOpen
                    ? "hidden"
                    : "interior-toolbar garden-selection-bar"
                }
              >
                <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{garden?.name || "Create your first garden"}</p><p className="seasonal-muted mt-1 text-xs">A place for your plans, plants, and progress.</p></div>
                <div className="flex flex-wrap gap-3">
                  <button type="button" onClick={()=>garden ? openSavedLayouts(garden.id) : navigate("Garden Layout")} className="seasonal-outline min-h-11 rounded-xl border px-4">View / Edit Layout</button>
                  <button type="button" onClick={()=>navigate("Growing Calendar")} className="seasonal-outline min-h-11 rounded-xl border px-4">Calendar</button>
                  <button type="button" onClick={()=>setPlanner(true)} className="seasonal-outline min-h-11 rounded-xl border px-4">Plant planner</button>
                  {garden && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          setGardenForm(gardenForm === "edit" ? null : "edit")
                        }
                        className="seasonal-link min-h-11 px-2 text-sm font-bold"
                      >
                        Edit garden
                      </button>
                    </>
                  )}
                  <button type="button" onClick={() => setPicturesGardenId(garden.id)} className="seasonal-button min-h-11 rounded-xl px-4 text-sm font-bold">Pictures</button>
                  <details className="relative"><summary className="seasonal-link min-h-11 cursor-pointer px-2 py-3 text-sm">More</summary><button type="button" disabled={busy} onClick={reload} className="seasonal-outline min-h-11 rounded-xl border px-4 text-sm">{busy ? "Working…" : "Refresh garden"}</button></details>
                </div>
              </div>}

              {error && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-[var(--accent-2)] bg-[var(--surface)] p-4 text-sm font-semibold"
                >
                  {error}
                </div>
              )}
              {notice && (
                <p role="status" className="seasonal-muted mt-3 text-sm">
                  {notice}
                </p>
              )}
              {gardenPageId && garden && <details className="vault-backup-tools"><summary>Recover older growing spaces</summary>              <LegacySpaces
                gardenId={gardenId}
                busy={busy}
                importedIds={Array.from(summaries.values())
                  .map((s) => s.details?.sourceLegacyId)
                  .filter((id): id is string => !!id)}
                onImport={setImportCandidate}
              />
</details>}
              {gardenForm && loaded && (
                <Dialog title={gardenForm === "edit" ? "Edit garden" : "Create your garden"} onClose={() => { if (!savingGarden) setGardenForm(null); }}>
                  {gardenForm === "new" ? <GuidedGardenSetup
                    guest={guestMode}
                    vault={vault}
                    locationDefault={growingLocation}
                    onBusyChange={setSavingGarden}
                    onSave={saveGuidedGarden}
                    onSaved={finishGardenForm}
                    onCancel={() => setGardenForm(null)}
                  /> : <NewGardenModal
                    embedded
                    onBusyChange={setSavingGarden}
                    guest={guestMode}
                    key={`edit-${gardenId}`}
                    garden={garden}
                    onCancel={() => setGardenForm(null)}
                    onSaved={finishGardenForm}
                  />}
                </Dialog>
              )}
              {gardenPageId && garden && <><section className="spaces-section">
                <div className="section-heading">
                  <div>

                    <h2 className="seasonal-heading mt-2 text-3xl font-bold">
                      Growing Spaces
                    </h2>
                    <p className="seasonal-muted mt-2 text-sm">
                      {garden?.location ? `${garden.location} · ` : ""}
                      {garden?.hardiness_zone
                        ? `Zone ${garden.hardiness_zone} · `
                        : ""}
                      Beds, containers, and the plants you’re tending.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!garden || busy || !loaded}
                    onClick={() => setEditor("new")}
                    className="seasonal-button rounded-xl px-5 py-3 font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    + Add Growing Space
                  </button>
                </div>
                {!activeSpaces.length && (
                  <div className="seasonal-card mt-6 rounded-3xl border p-8">
                    <p className="seasonal-heading text-xl font-bold">
                      A little space. A lot of possibility.
                    </p>
                    <p className="seasonal-muted mt-2">
                      {garden
                        ? guestMode ? "Add your first bed or container. Your spaces and plants are saved in this browser." : "Add your first bed or container. Your spaces and plant records will stay together in your account."
                        : "Create a garden to start planning your beds and containers."}
                    </p>
                    <Link href="/season-replay-preview" className="seasonal-link mt-2 inline-flex min-h-11 items-center text-sm font-semibold underline">Try the sample Bed Replay</Link>
                  </div>
                )}
                {activeSpaces.some(space=>!summaries.get(space.id)?.error) && (
                  <p id="garden-bed-replay-hint" className="seasonal-muted mt-3 mb-3 text-sm">Use the timeline on each card to see what’s growing and what could grow next.</p>
                )}
                <div className="growing-space-grid">
                  {activeSpaces.map((s) => {
                    const summary = summaries.get(s.id)!;
                    const details=summary.details;
                    const layoutTarget=layoutTargets.get(s.id);
                    const remembered=cardReplayDates[s.id];
                    const date=remembered&&(remembered.year===sourceYear||(remembered.year===sourceYear-1&&remembered.month>=10))
                      ? remembered : {year:sourceYear,month:monthForGarden(sourceYear)};
                    const season=replaySeason(date.month);
                    return (
                      <article
                        key={s.id}
                        className="growing-space-card"
                        data-growing-season={!summary.error?season:undefined}
                        data-season={!summary.error?season:undefined}
                      >
                        <SpacePortrait name={s.name} details={summary.details} vault={vault}/>
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex min-w-0 flex-wrap items-center gap-x-3">
                            <h3 className="seasonal-heading break-words text-2xl font-bold">
                              <button
                                type="button"
                                disabled={!!summary.error}
                                onClick={() => {
                                  setPlannerCrop(""); setPlantSpacing(undefined);
                                  setOpenId(s.id);
                                }}
                                className="min-h-11 max-w-full rounded-lg text-left break-words hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed"
                              >
                                {s.name}
                              </button>
                            </h3>
                            {layoutTarget&&<button type="button" onClick={()=>openSavedLayouts(s.garden_id,layoutTarget)} aria-label={`Show ${s.name} on layout`} className="seasonal-link min-h-11 text-xs font-semibold underline underline-offset-4">Show on layout</button>}
                          </div>
                          <button type="button" disabled={busy || !!summary.error} onClick={() => { setPlannerCrop(""); setPlantSpacing(12); setOpenId(s.id); }} className="seasonal-button rounded-lg whitespace-nowrap" style={{ minHeight: 30, padding: "5px 10px", fontSize: 12 }} aria-label={`Add plant to ${s.name}`}>+ Add plant</button>
                          {(summary.capacity ?? 0) >= 75 && (
                            <span className="rounded-full bg-[var(--highlight)] px-3 py-1 text-xs font-bold text-[var(--foreground)]">
                              Review spacing
                            </span>
                          )}
                        </div>
                        <div className="mt-5 grid grid-cols-2 gap-4 rounded-2xl bg-[var(--primary-soft)]/50 p-4">
                          <div>
                            <p className="seasonal-muted text-xs">Dimensions</p>
                            <p className="mt-1 text-sm font-semibold">
                              {spaceSize(s)}
                            </p>
                          </div>
                          <div>
                            <p className="seasonal-muted text-xs">
                              Active / planned plants
                            </p>
                            <p className="mt-1 text-sm font-semibold">
                              {summary.error
                                ? "Unavailable"
                                : summary.plants || "Ready to plant"}
                            </p>
                          </div>
                        </div>
                        {summary.error ? (
                          <p className="mt-4 text-sm" role="alert">
                            {summary.error}
                          </p>
                        ) : (
                          <>
                            <div className="mt-5 flex items-center justify-between text-sm">
                              <span className="seasonal-muted">
                                Estimated space used
                              </span>
                              <b>
                                {summary.capacity === null
                                  ? "Dimensions needed"
                                  : `${summary.capacity}%`}
                              </b>
                            </div>
                            <div
                              role="progressbar"
                              aria-label={`${s.name} estimated space used`}
                              aria-valuemin={0}
                              aria-valuemax={100}
                              aria-valuenow={Math.min(
                                summary.capacity ?? 0,
                                100,
                              )}
                              aria-valuetext={
                                summary.capacity === null
                                  ? "Dimensions needed"
                                  : `${summary.capacity}% estimated space used`
                              }
                              className="mt-2 h-2 overflow-hidden rounded-full bg-black/10"
                            >
                              <div
                                className={`h-full rounded-full ${(summary.capacity ?? 0) > 98 ? "bg-red-600" : (summary.capacity ?? 0) >= 75 ? "bg-orange-500" : "bg-green-600"}`}
                                style={{
                                  width: `${Math.min(summary.capacity ?? 0, 100)}%`,
                                }}
                              />
                            </div>
                            <p className="seasonal-muted mt-2 text-xs leading-5">
                              {summary.capacity === null
                                ? "Add dimensions to estimate how much planting space is available."
                                : summary.capacity > 100
                                  ? "Planned plants exceed this space. Open the growing space to review quantities and spacing."
                                  : `${Math.max(0, Math.round(100 - summary.capacity))}% estimated space remaining. Plant quantities and spacing determine usage.`}
                            </p>
                          </>
                        )}
                        {!summary.error&&details&&<div className="space-card-replay">
                          <BedReplay onCard crossYear bed={s.name} year={sourceYear} plants={details.plants} entries={details.entries}
                            replayMonth={date.month} replayYear={date.year}
                            onReplayDate={next=>setCardReplayDates(prev=>({...prev,[s.id]:next}))}
                            frost={springFrost} fallFrost={fallFrost} region={replayRegion}
                            memory={(month,canvas)=><SeasonMemory canvas={canvas} bed={s.name} year={sourceYear}
                              plants={details.plants} pins={Array.isArray(details.seasonPins)?details.seasonPins.filter(isSeasonPin):[]}
                              month={month} dimensions={s} busy={busy}
                              context={{owner:userId,garden:s.garden_id,space:s.id}}
                              onPins={pins=>saveReplayPins(s.id,pins)} onRotationPlan={openRotationPlan}
                              draftGardens={gardens.filter(g=>g.year===sourceYear+1&&g.id!==s.garden_id)}
                              onCreateDraftBed={(draft,id,name)=>createBedFromDraft(s,draft,id,name)}/>}/>
                          <button type="button" className="seasonal-link min-h-11 text-sm font-semibold underline underline-offset-4"
                            aria-label={`Open full Bed Replay for ${s.name}`} onClick={()=>openReplay(s.id,date)}>Open full Bed Replay</button>
                        </div>}
                      </article>
                    );
                  })}
                </div>
                {!!archivedSpaces.length && (
                  <details className="vault-backup-tools mt-5">
                    <summary>
                      Archived spaces ({archivedSpaces.length})
                    </summary>
                    <ul className="mt-3 space-y-3">
                      {archivedSpaces.map((s) => (
                        <li
                          key={s.id}
                          className="flex flex-wrap items-center justify-between gap-3"
                        >
                          <span>{s.name}</span>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              saveDetails(s, {
                                ...summaries.get(s.id)!.details!,
                                archived: false,
                              })
                            }
                            className="seasonal-link min-h-11 font-bold"
                          >
                            Restore {s.name}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </section>
              <div className="interior-related"><div><h3>Your garden journal</h3><p>Observations, watering and harvest history live together in one place.</p></div><button className="seasonal-outline" onClick={()=>navigate("Journal")}>Open Journal →</button></div></>}
              <footer className="seasonal-muted mt-12 border-t border-[var(--border)] pt-5 text-sm">
                Garden Atelier · Grow smarter. Harvest better.{" "}
                <span className="block mt-1">
                  {guestMode ? "Your guest garden, plants and tasks are saved only in this browser. Save to an account to keep them across devices." : "Garden records sync across devices. Vault entries, layouts and calendar settings sync when cloud storage is connected. Your theme preference stays on this browser."}
                </span>
              </footer>
            </section>
          )}
          {importCandidate && (
            <SpaceEditor
              space={importCandidate}
              title="Import Growing Space"
              busy={busy}
              onClose={() => setImportCandidate(null)}
              onSave={(input) => saveSpace(input)}
            />
          )}
          {editor && (
            <SpaceEditor
              key={editor}
              space={editing}
              busy={busy}
              onClose={() => { setEditor(null); setAddingFirstPlant(false); }}
              onAddPlant={editing ? () => { setEditor(null); setPlannerCrop(""); setPlantSpacing(12); setOpenId(editing.id); } : undefined}
              onSave={(input, photos) => saveSpace(input, editing, photos, addingFirstPlant ? (id) => {
                setPlannerCrop(""); setPlantSpacing(12); setOpenId(id);
              } : undefined)}
            />
          )}
          {opened && !summaries.get(opened.id)?.error && (
            <SpacePanel
              key={`${opened.id}:${modalSpace?"modal":"page"}`}
              space={opened}
              vault={vault}
              gardenName={garden?.name ?? ""}
              gardenYear={garden?.year}
              userId={userId}
              replayRegion={replayRegion}
              springFrost={springFrost}
              fallFrost={fallFrost}
              busy={busy}
              initialSpacing={plantSpacing}
              initialCrop={plannerCrop}
              fullPage={!modalSpace}
              initialPanel={modalSpace ? "plants" : "replay"}
              replayMonth={modalSpace ? undefined : replayMonth}
              replayYear={modalSpace?undefined:replayYear}
              crossYear={!modalSpace&&mapOpen}
              artwork={!modalSpace?(mapOpen?(mapOrigin?.art??(replayPage?.layout==="original"?originalArtwork(opened.id):undefined)):originalArtwork(opened.id)):undefined}
              onReplayDate={modalSpace ? undefined : date=>writeReplay(opened.id,date.month,true,date.year)}
              onOpenReplay={modalSpace ? ()=>openReplay(opened.id) : undefined}
              onRotationPlan={modalSpace?undefined:openRotationPlan}
              focusPage={modalSpace ? undefined : gardenSectionRef}
              onClose={() => modalSpace ? setOpenId(null) : mapOpen?closeMapReplay():openGarden(opened.garden_id)}
              onRename={(name,updatedAt)=>saveSpaceName(opened.id,name,updatedAt)}
              onEdit={() => {
                setOpenId(null);
                setEditor(opened.id);
              }}
              onSave={(details) => saveDetails(opened, details)}
              draftGardens={gardens.filter(g=>g.year===(garden?.year ?? 0)+1 && g.id!==opened.garden_id)}
              onCreateDraftBed={(draft,id,name)=>createBedFromDraft(opened,draft,id,name)}
              onSaveDates={(id,planted,cleared)=>{
                const source=storedSpaces.find(s=>s.id===opened.id);
                if(!source)return Promise.resolve(false);
                const {id:_id,garden_id:_gardenId,updated_at:_updated,...input}=source;
                void _id; void _gardenId; void _updated;
                const details=readDetails(source.notes);
                if(!details.plants.some(p=>p.id===id))return Promise.resolve(false);
                const plants=details.plants.map(plant=>plant.id===id ? {...plant,planted,cleared:cleared||undefined} : plant);
                return saveSpace({...input,notes:JSON.stringify({...details,plants})},source);
              }}
              onSavePins={pins=>saveReplayPins(opened.id,pins)}
            />
          )}
          {planner && (
            <PlantPlanner
              spaces={activeSpaces}
              onClose={() => setPlanner(false)}
              onPlant={(space, spacing, crop) => {
                setPlannerCrop(crop);
                setPlanner(false);
                setPlantSpacing(spacing);
                setOpenId(space.id);
              }}
            />
          )}
        </div>
      </div>
      {picturesGarden && <Dialog title={`${picturesGarden.name} · ${picturesGarden.year} pictures`} onClose={() => setPicturesGardenId(null)}><GardenPictures key={`${userId}:${picturesGarden.id}`} userId={userId} gardenId={picturesGarden.id} gardenName={picturesGarden.name} embedded /></Dialog>}
    </main>
    </>
  );
}
