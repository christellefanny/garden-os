"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import CloudDataBoundary from "@/components/CloudDataBoundary";
import GardenWorkspace from "@/components/GardenWorkspace";
import GardenHeader from "@/components/GardenHeader";
import LandingProductPreview from "@/components/LandingProductPreview";
import GardenIcon from "@/components/ui/GardenIcon";
import {readTimelineCalendarDraft} from "@/lib/harvest-calendar-draft";
import { GUEST_ID, readGuest, type GuestData } from "@/lib/guest";
import { transferGuest } from "@/lib/guest-transfer";
import { type Garden, type Space } from "@/lib/garden";

export default function GardenApp() {
  const [session, setSession] = useState<Session | null>(null);
  const [guest, setGuest] = useState<GuestData | null>(null);
  const [accountForm, setAccountForm] = useState<false | "signin" | "signup">(false);
  const [transferError, setTransferError] = useState("");
  const [transferAttempt, setTransferAttempt] = useState(0);
  const [guestWarning, setGuestWarning] = useState(false);
  const [checking, setChecking] = useState(true);
  const [data, setData] = useState<{
    gardens: Garden[];
    spaces: Space[];
    error: string;
    userId: string;
  } | null>(null);
  const [authError, setAuthError] = useState("");
  const [recovering, setRecovering] = useState(false);
  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!alive) return;
      try {
        if (!data.session && localStorage.getItem("garden-os-guest-active")) {
          setGuest(readGuest());
          setGuestWarning(!localStorage.getItem("garden-os-guest-warning-seen"));
        }
      } catch { setAuthError("Could not read guest storage. Existing data has been retained."); }
      setSession(data.session);
      setChecking(false);
      if (error) setAuthError(error.message);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, current) => {
      if (alive) {
        setSession(current);
        setChecking(false);
        if (event === "PASSWORD_RECOVERY") setRecovering(true);
      }
    });
    return () => {
      alive = false;
      subscription.unsubscribe();
    };
  }, []);
  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    (async () => {
      const email = localStorage.getItem("garden-os-guest-transfer-email");
      if (email && email.toLowerCase() === session?.user.email?.toLowerCase()) {
        try { await transferGuest(userId, session!.access_token); }
        catch (error) {
          if (alive) setTransferError(error instanceof Error ? error.message : "Could not save guest work to your account.");
          return;
        }
      }
      if (alive) { setGuest(null); setAccountForm(false); setTransferError(""); }
      const g = await supabase
        .from("gardens")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      if (g.error) {
        if (alive)
          setData({
            userId,
            gardens: [],
            spaces: [],
            error:
              g.error.code === "42703"
                ? "Private garden setup is needed in Supabase before you can save. Follow docs/PRIVATE_GARDEN_SETUP.md."
                : g.error.message,
          });
        return;
      }
      const ids = g.data.map((item) => item.id);
      const s = ids.length
        ? await supabase
            .from("growing_spaces")
            .select("*")
            .in("garden_id", ids)
            .order("created_at", { ascending: true })
        : { data: [], error: null };
      if (alive)
        setData({
          userId,
          gardens: g.data as Garden[],
          spaces: (s.data ?? []) as Space[],
          error: s.error?.message ?? "",
        });
    })().catch(() => {
      if (alive)
        setData({
          userId,
          gardens: [],
          spaces: [],
          error: "Could not connect to your garden. Refresh to try again.",
        });
    });
    return () => {
      alive = false;
    };
  }, [userId, transferAttempt, session]);
  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) {
      setAuthError(error.message);
      return;
    }
    if("serviceWorker" in navigator){try{const registration=await navigator.serviceWorker.getRegistration("/");const subscription=await registration?.pushManager.getSubscription();await subscription?.unsubscribe();localStorage.removeItem(`garden-os-reminders-${userId}`);}catch{/* Signing out still succeeds if the browser cannot reach its push service. */}}
    setData(null);
    setSession(null);
  }
  function startGuest() {
    try {
      const saved = readGuest();
      localStorage.setItem("garden-os-guest-active", "true");
      if (!guest) {
        // A signed-out page can still have the previous workspace's URL (for
        // example, after signing out from Settings). Fresh guest entry starts at Home.
        const url = new URL(window.location.href);
        const timelineDraft = readTimelineCalendarDraft(url.searchParams);
        for (const key of ["view", "garden", "brief"]) url.searchParams.delete(key);
        if (timelineDraft) url.searchParams.set("view","calendar");
        else for (const key of ["timelinePlant","timelineStage","timelineDate"]) url.searchParams.delete(key);
        if (url.hash === "#planner-preview") url.hash = "";
        if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
        window.scrollTo({ top: 0, behavior: "instant" });
      }
      setGuest(saved); setAccountForm(false);
      setGuestWarning(!localStorage.getItem("garden-os-guest-warning-seen"));
    } catch { setAuthError("Browser storage is unavailable. Enable site storage to save guest work, or sign in."); }
  }
  if (transferError && session) return <main className="seasonal-page min-h-screen p-8"><h1 className="editorial-title text-3xl">Your guest garden is still safe on this device.</h1><p role="alert" className="my-5">{transferError}</p><button className="seasonal-button rounded-xl p-3" onClick={() => { setTransferError(""); setTransferAttempt(n => n + 1); }}>Retry account save</button><button className="ml-5 underline" onClick={() => void signOut()}>Return to sign in</button></main>;
  if (!session && guest && !accountForm) {
    const guestNotice = (
      <section className="guest-storage-notice seasonal-card border-b px-5 py-3" aria-label="Guest storage">
        <div className="flex flex-wrap items-center justify-between gap-3"><p className="font-semibold">Guest · Saved on this device</p><button className="seasonal-button rounded-xl px-4 py-2" onClick={() => setAccountForm("signup")}>Save to an account</button></div>
        {guestWarning && <div className="mt-4 max-w-2xl"><h2 className="font-bold">Keep your garden safe</h2><p className="my-3 text-sm leading-6">You’re using Garden Atelier as a guest. Your work is saved only in this browser. Clearing browser data, using private browsing, or changing devices could mean losing access to it. Create an account to back up and sync your garden.</p><div className="flex flex-wrap items-center gap-x-5 gap-y-2"><button className="min-h-11 underline" onClick={() => setAccountForm("signup")}>Create an account</button><button className="min-h-11 underline" onClick={() => { try { localStorage.setItem("garden-os-guest-warning-seen", "true"); } catch {} setGuestWarning(false); }}>Continue as guest</button><button className="min-h-11 underline" onClick={() => setAccountForm("signin")}>Sign in</button></div></div>}
      </section>
    );
    return (
      <CloudDataBoundary key={GUEST_ID} userId={GUEST_ID}><GardenWorkspace key="guest" initialGardens={guest.gardens} initialSpaces={guest.spaces} initialError="" userId={GUEST_ID} guestNotice={guestNotice} guestWarning={guestWarning} onSignOut={async () => { setGuest(null); try { localStorage.removeItem("garden-os-guest-active"); } catch {} }} /></CloudDataBoundary>
    );
  }
  if (recovering && session)
    return <PasswordRecovery onDone={() => setRecovering(false)} />;
  if (checking || (session && (!data || data.userId !== userId)))
    return (
      <main className="seasonal-page min-h-screen px-5 py-8">
        <div className="mx-auto max-w-7xl">
          <GardenHeader gardenYear={new Date().getFullYear()} />
          <p role="status" className="seasonal-muted mt-12">
            Opening your garden…
          </p>
        </div>
      </main>
    );
  if (session && data && data.userId === userId)
    return (
      <CloudDataBoundary key={userId} userId={userId!}>
        <GardenWorkspace
          key={userId}
          initialGardens={data.gardens}
          initialSpaces={data.spaces}
          initialError={data.error}
          userId={userId!}
          onSignOut={signOut}
        />
        {authError && (
          <p role="alert" className="mx-auto max-w-7xl p-5">
            {authError}
          </p>
        )}
      </CloudDataBoundary>
    );
  return <Welcome authError={authError} onGuest={startGuest} savingGuest={!!guest} initialMode={accountForm || "signin"} />;
}

function Welcome({ authError, onGuest, savingGuest, initialMode }: { authError: string; onGuest: () => void; savingGuest: boolean; initialMode: "signin" | "signup" }) {
  const [mode, setMode] = useState<"signin" | "signup" | "reset">(initialMode);
  const [accountOpen, setAccountOpen] = useState(savingGuest || initialMode === "signup");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const f = new FormData(event.currentTarget),
      email = String(f.get("email") || "").trim(),
      password = String(f.get("password") || "");
    setBusy(true);
    setMessage("");
    try {
      if (mode === "reset") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin,
        });
        if (error) throw new Error(error.message);
        setMessage(
          "If an account exists for this email, a password reset link will arrive shortly.",
        );
        return;
      }
      if (savingGuest) localStorage.setItem("garden-os-guest-transfer-email", email.toLowerCase());
      const result =
        mode === "signin"
          ? await supabase.auth.signInWithPassword({ email, password })
          : await supabase.auth.signUp({
              email,
              password,
              options: { emailRedirectTo: window.location.origin },
            });
      if (result.error) throw new Error(result.error.message);
      if (mode === "signup" && !result.data.session)
        setMessage(
          "Check your email to confirm your account. Then return here and sign in.",
        );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not connect. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="seasonal-page min-h-screen text-[var(--foreground)]">
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
        <GardenHeader gardenYear={new Date().getFullYear()} />
        <section className="landing-welcome-grid mt-6 grid items-center gap-8 py-5 lg:mt-10 lg:grid-cols-[1.2fr_1fr] lg:gap-10 lg:py-12">
          <div className="landing-garden-hero">
            <div className="landing-garden-art" aria-hidden="true" />
            <div className="landing-garden-copy">
              <p className="eyebrow seasonal-muted">A garden worth remembering</p>
              <div className="relative mt-5">
                <h2 className="editorial-title seasonal-heading max-w-xl text-5xl leading-[1.08] sm:text-6xl">
                  More growing.
                  <br />
                  Less guessing.
                </h2>
              </div>
              <p className="seasonal-muted mt-6 max-w-lg text-lg leading-8">
                A thoughtful home for your beds, plants, and little discoveries.
                Plan with confidence. Keep a record. Enjoy what grows.
              </p>
              <div className="landing-garden-season mt-8">
                <p className="eyebrow seasonal-muted">Made for every season</p>
                <p className="editorial-title seasonal-heading relative mt-3 max-w-xs text-3xl leading-tight">
                  Your garden changes.
                  <br />
                  Your companion grows with it.
                </p>
                <div className="seasonal-heading relative mt-5 flex flex-wrap gap-5 text-xs">
                  <span className="flex items-center gap-2">
                    <GardenIcon kind="bed" />
                    Plan your spaces
                  </span>
                  <span className="flex items-center gap-2">
                    <GardenIcon kind="log" />
                    Remember the season
                  </span>
                </div>
              </div>
            </div>
          </div>
          <div className="landing-welcome-card seasonal-card rounded-3xl border p-6 sm:p-8">
            <p className="eyebrow seasonal-muted">Your own patch of possibility</p>
            <h3 className="editorial-title seasonal-heading mt-3 text-3xl">
              Welcome to your garden.
            </h3>
            <p className="seasonal-muted mt-3 text-sm leading-6">
              Explore, plan, and make yourself at home. No account needed.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={onGuest}
              className="landing-guest-button seasonal-button mt-5 min-h-12 w-full rounded-xl px-4 py-3 font-bold"
            >
              {savingGuest ? "Back to my guest garden" : "Try it as a guest"}
            </button>
            <p className="seasonal-muted mt-3 text-center text-xs leading-5">
              Garden Atelier is currently free, including accounts.
            </p>
            {!savingGuest && <div className="mt-1 text-center"><a href="#planner-preview" className="seasonal-link inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">See the planner preview</a></div>}
            {!savingGuest && <div className="text-center"><Link href="/season-replay-preview" className="seasonal-link inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">Try the sample Bed Replay</Link></div>}
            <p className="seasonal-muted mt-4 text-xs leading-5">
              Guest work is saved only in this browser. Clearing browser data or switching devices can mean losing access to it. Create an account to back up and sync your garden.
            </p>
            {savingGuest && <p className="mt-3 text-sm leading-6">Your guest work will be added to this account after you sign in. Keep this browser’s data until the transfer finishes.</p>}
            {authError && <p role="alert" className="seasonal-icon mt-4 rounded-xl p-3 text-sm">{authError}</p>}
            <div className="mt-6 border-t border-[var(--border)] pt-2">
              <h4>
                <button
                  type="button"
                  disabled={busy}
                  aria-expanded={accountOpen}
                  aria-controls="welcome-account-form"
                  onClick={() => {
                    setAccountOpen(open => !open);
                    if (accountOpen) { setMode("signin"); setMessage(""); }
                  }}
                  className="landing-account-toggle seasonal-heading flex min-h-12 w-full items-center justify-between gap-4 rounded-lg text-left text-sm font-bold"
                >
                  {mode === "signup" ? "Create your account" : mode === "reset" ? "Reset your password" : "Already have an account?"}
                  <span aria-hidden="true" className="text-xl font-normal">{accountOpen ? "−" : "+"}</span>
                </button>
              </h4>
              <div id="welcome-account-form" hidden={!accountOpen}>
                <p className="seasonal-muted mt-2 text-sm leading-6">
                  {mode === "reset"
                    ? "Enter your account email to receive a password reset link."
                    : mode === "signin"
                      ? "Sign in to keep your garden records together."
                      : "Create an account to back up your garden and open it on your other devices."}
                </p>
                <form onSubmit={submit} className="mt-6 space-y-4">
                  <fieldset
                    disabled={busy}
                    className="space-y-4 disabled:opacity-60"
                  >
                    <label className="block text-sm font-bold">
                      Email
                      <input
                        name="email"
                        type="email"
                        required
                        autoComplete="email"
                        className="seasonal-input mt-2 w-full rounded-xl border p-3"
                      />
                    </label>
                    {mode !== "reset" && (
                      <label className="block text-sm font-bold">
                        Password
                        <input
                          name="password"
                          type="password"
                          minLength={mode === "signup" ? 8 : undefined}
                          required
                          autoComplete={
                            mode === "signup" ? "new-password" : "current-password"
                          }
                          className="seasonal-input mt-2 w-full rounded-xl border p-3"
                        />
                      </label>
                    )}
                    {mode === "signup" && (
                      <p className="seasonal-muted text-xs">
                        Use at least 8 characters.
                      </p>
                    )}
                    <button
                      type="submit"
                      className="seasonal-outline min-h-12 w-full rounded-xl border py-3 font-bold"
                    >
                      {busy
                        ? "One moment…"
                        : mode === "reset"
                          ? "Send reset link"
                          : mode === "signin"
                            ? "Open my garden"
                            : "Create my account"}
                    </button>
                  </fieldset>
                  {message && (
                    <p
                      role="status"
                      className="seasonal-icon rounded-xl p-3 text-sm"
                    >
                      {message}
                    </p>
                  )}
                </form>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setMode(mode === "signin" ? "signup" : "signin");
                    setMessage("");
                  }}
                  className="seasonal-link mt-5 min-h-11 text-sm font-semibold underline"
                >
                  {mode === "signin"
                    ? "New here? Create an account"
                    : "Already growing with us? Sign in"}
                </button>
                {mode === "signin" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setMode("reset");
                      setMessage("");
                    }}
                    className="seasonal-muted ml-3 min-h-11 text-sm underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
            </div>
            {!accountOpen && <button
              type="button"
              disabled={busy}
              onClick={() => { setMode("signup"); setAccountOpen(true); setMessage(""); }}
              className="seasonal-link min-h-11 text-sm font-semibold underline"
            >
              Prefer an account? Create one
            </button>}
          </div>
        </section>
        {!savingGuest && <LandingProductPreview onGuest={onGuest} busy={busy} />}
      </div>
    </main>
  );
}

function PasswordRecovery({ onDone }: { onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") || "");
    if (password !== form.get("confirm")) {
      setMessage("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw new Error(error.message);
      onDone();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not update your password.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="seasonal-page min-h-screen px-5 py-8">
      <div className="mx-auto max-w-7xl">
        <GardenHeader gardenYear={new Date().getFullYear()} />
        <section className="seasonal-card mx-auto mt-12 max-w-md rounded-3xl border p-7">
          <h2 className="seasonal-heading editorial-title text-3xl">
            Choose a new password.
          </h2>
          <form onSubmit={save} className="mt-5 space-y-4">
            <fieldset disabled={busy} className="space-y-4">
              <label className="block text-sm font-bold">
                New password
                <input
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  className="seasonal-input mt-2 w-full rounded-xl border p-3"
                />
              </label>
              <label className="block text-sm font-bold">
                Confirm password
                <input
                  name="confirm"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  className="seasonal-input mt-2 w-full rounded-xl border p-3"
                />
              </label>
              <button
                type="submit"
                className="seasonal-button w-full rounded-xl py-3 font-bold text-white"
              >
                {busy ? "Saving…" : "Save password"}
              </button>
            </fieldset>
            {message && (
              <p role="status" className="text-sm">
                {message}
              </p>
            )}
          </form>
        </section>
      </div>
    </main>
  );
}
