"use client";

import { useCallback, useEffect, useState } from "react";
import Card from "@/components/Card";
import BackgroundPicker from "@/components/BackgroundPicker";
import BlockManagerClient from "@/components/BlockManagerClient";
import {
  displayName, errorText, getAccountExport, getMe, listVoiceClones,
  updateMe, type RealUser,
} from "@/lib/social";

const PREF_KEY = "magic-of-ai:device-prefs";
type DevicePrefs = Record<string, boolean>;
function Toggle({ on, label, sub, onChange }: {
  on: boolean; label: string; sub?: string; onChange: (v: boolean) => void;
}) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label}
      onClick={() => onChange(!on)}
      className="flex min-h-[52px] w-full items-center justify-between gap-4 py-3 text-left">
      <span>
        <span className="block text-sm font-medium text-white">{label}</span>
        {sub && <span className="block text-xs text-slate-500">{sub}</span>}
      </span>
      <span className={`relative h-6 w-11 shrink-0 rounded-full ${on ? "bg-gradient-to-r from-violet-600 to-fuchsia-600" : "bg-white/10"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white ${on ? "left-[22px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}

export default function SettingsPage() {
  const [me, setMe] = useState<RealUser | null>(null);
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [bio, setBio] = useState("");
  const [state, setState] = useState<"loading" | "live" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState<string | null>(null);
  const [cloneCount, setCloneCount] = useState<number | null>(null);
  const [prefs, setPrefs] = useState<DevicePrefs>({
    likes: true, followers: true, renders: true, digest: false,
    publicProfile: true, sensitiveFilter: true,
  });
  useEffect(() => {
    try {
      const raw = localStorage.getItem(PREF_KEY);
      if (raw) setPrefs((p) => ({ ...p, ...(JSON.parse(raw) as DevicePrefs) }));
    } catch { /* device prefs are best-effort */ }
  }, []);
  const setPref = (key: string) => (v: boolean) =>
    setPrefs((p) => {
      const next = { ...p, [key]: v };
      try { localStorage.setItem(PREF_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });

  const load = useCallback(async () => {
    setState("loading"); setError(null);
    const r = await getMe();
    if (r.live && r.data) {
      setMe(r.data);
      setName(displayName(r.data));
      setLocation(r.data.location ?? "");
      setBio(r.data.bio ?? "");
      setState("live");
    } else {
      setState("error");
      setError(errorText(r, "Could not load your account from the backend."));
    }
    const c = await listVoiceClones();
    if (c.live && c.data) setCloneCount(c.data.clones.length);
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async () => {
    setSaving(true); setSaved(false); setError(null);
    const r = await updateMe({ display_name: name.trim(), location: location.trim(), bio: bio.trim() });
    setSaving(false);
    if (r.live && r.data) { setMe(r.data); setSaved(true); setTimeout(() => setSaved(false), 2500); }
    else setError(errorText(r, "Save failed — nothing was changed."));
  };

  const exportData = async () => {
    setExporting(true); setExportMsg(null);
    const r = await getAccountExport();
    setExporting(false);
    if (!r.live || !r.data) {
      setExportMsg(errorText(r, "Export failed — try again in a moment."));
      return;
    }
    const blob = new Blob([JSON.stringify(r.data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "magic-of-ai-my-data.json"; a.click();
    URL.revokeObjectURL(url);
    setExportMsg("✓ Downloaded magic-of-ai-my-data.json (your data only, no secrets).");
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="page-title">Settings</h1>
        <p className="page-sub">Tune your experience</p>
      </div>

      {state === "loading" && <Card><p className="text-sm text-slate-400">Loading your account…</p></Card>}
      {state === "error" && (
        <Card>
          <p className="text-sm text-red-300">{error}</p>
          <button onClick={load} className="btn-ghost btn-sm mt-3">Retry</button>
        </Card>
      )}

      {state === "live" && me && (
        <Card title="Profile" sub={`Signed in as ${me.email} · ${me.role}`}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="sname">Display name</label>
              <input id="sname" className="input" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="sloc">Location</label>
              <input id="sloc" className="input" value={location} onChange={(e) => setLocation(e.target.value)} />
            </div>
          </div>
          <div className="mt-4">
            <label className="label" htmlFor="sbio">Bio</label>
            <textarea id="sbio" className="input" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} />
          </div>
          <div className="mt-4 flex items-center gap-3">
            <button onClick={save} disabled={saving || !name.trim()} className="btn-primary disabled:opacity-50">
              {saving ? "Saving…" : "Save profile"}
            </button>
            {saved && <span className="text-sm text-emerald-300">✓ Saved to your account</span>}
          </div>
          {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
        </Card>
      )}

      <Card title="App background" sub="Change the background of the whole app — Galaxy presets for everyone, or make your own with AI.">
        <BackgroundPicker />
      </Card>

      <Card title="Notifications & privacy" sub="Saved on this device right away. Account-wide sync is queued for owner approval — until then these apply to this browser/app only.">
        <div className="divide-y divide-white/5">
          <Toggle on={prefs.likes} onChange={setPref("likes")} label="Likes" sub="When someone likes your post" />
          <Toggle on={prefs.followers} onChange={setPref("followers")} label="New followers" />
          <Toggle on={prefs.renders} onChange={setPref("renders")} label="Render finished" sub="When a studio job completes" />
          <Toggle on={prefs.digest} onChange={setPref("digest")} label="Weekly email digest" sub="Top creations in your inbox" />
          <Toggle on={prefs.publicProfile} onChange={setPref("publicProfile")} label="Public profile" sub="Anyone can see your posts" />
          <Toggle on={prefs.sensitiveFilter} onChange={setPref("sensitiveFilter")} label="Sensitive content filter" sub="Blur flagged creations" />
        </div>
      </Card>

      <BlockManagerClient />

      <Card title="Voice & data">
        <p className="text-sm text-slate-400">
          Export downloads a JSON file of your own account data (profile, creations,
          posts, characters, worlds, stories, subscription state — never passwords or keys).
          {cloneCount !== null && <> You have {cloneCount} cloned voice{cloneCount === 1 ? "" : "s"} on file.</>}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button onClick={exportData} disabled={exporting} className="btn-ghost btn-sm disabled:opacity-50">
            {exporting ? "Preparing…" : "Export my data"}
          </button>
          <button disabled aria-disabled="true"
            title="No voice-clone delete endpoint exists yet — contact support to remove a cloned voice"
            className="btn-ghost btn-sm cursor-not-allowed !border-red-400/30 !text-red-300 opacity-50">
            Delete voice models (not available yet)
          </button>
        </div>
        {exportMsg && <p className="mt-3 text-sm text-slate-300">{exportMsg}</p>}
        <p className="mt-2 text-xs text-slate-500">
          Deleting cloned voices is not wired yet (no delete endpoint) — use Support and
          we&apos;ll remove them for you. Nothing is deleted by the disabled button above.
        </p>
      </Card>
    </div>
  );
}
