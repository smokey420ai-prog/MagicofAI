"use client";

import { useCallback, useEffect, useState } from "react";
import Card from "@/components/Card";
import BackgroundPicker from "@/components/BackgroundPicker";
import BlockManagerClient from "@/components/BlockManagerClient";
import {
  SYNC_GROUPS, SYNC_KEYS, deleteSyncGroup, fetchSyncExport,
  type SyncKey,
} from "@/lib/userSync";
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
  const [syncGroups, setSyncGroups] = useState<SyncKey[]>([]);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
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

  const loadSyncGroups = useCallback(async () => {
    const exported = await fetchSyncExport();
    if (exported.ok) {
      setSyncGroups(SYNC_KEYS.filter((k) => exported.sync[k]));
      setSyncMsg("Account sync is on: home galaxy, quests, friendship/journal, brain memory, ship garage/crew/hologram, avatar looks, Royale stats, settings, Starquest/Open Universe/companion/studio/search saves sync across devices. On-device copies stay as offline fallback; conflicts ask you instead of overwriting.");
    } else {
      setSyncMsg("Account sync unreachable right now — changes stay safe on this device and queue for retry. Sign in if you are signed out.");
    }
  }, []);
  useEffect(() => { void loadSyncGroups(); }, [loadSyncGroups]);

  const exportSync = async () => {
    setSyncBusy(true);
    const exported = await fetchSyncExport();
    setSyncBusy(false);
    if (!exported.ok) { setSyncMsg("Sync export failed — try again in a moment. Nothing was changed."); return; }
    const blob = new Blob([JSON.stringify({
      exported_at: new Date().toISOString(), sync: exported.sync,
      note: "Your synced Multiverse state only; no passwords, keys, or other user data.",
    }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "magic-of-ai-synced-state.json"; a.click();
    URL.revokeObjectURL(url);
    setSyncMsg("✓ Downloaded magic-of-ai-synced-state.json (your synced groups only).");
  };

  const deleteSync = async (key: SyncKey) => {
    if (!window.confirm(`Delete the server copy of "${SYNC_GROUPS[key].label}"? The on-device copy on this browser stays, and it will re-sync next time it changes unless you also clear it here. This does not delete your account, credits, creations, or block list.`)) return;
    setSyncBusy(true);
    const ok = await deleteSyncGroup(key);
    if (ok) {
      // Prevent the next page load from re-uploading the on-device
      // copy as "migration"; a later explicit change resumes sync.
      try { localStorage.setItem(`moa-sync-optout-${key}`, "1"); } catch { /* noop */ }
    }
    setSyncBusy(false);
    if (ok) {
      setSyncGroups((g) => g.filter((k) => k !== key));
      setSyncMsg(`Server copy deleted: ${SYNC_GROUPS[key].label}. On-device fallback on this browser was not touched.`);
    } else {
      setSyncMsg("Delete failed — server copy was not removed. Try again in a moment.");
    }
  };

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

      <Card title="Notifications & privacy" sub="Saved on this device right away and synced to your account across devices (offline changes queue and retry; conflicts ask you, never silent overwrite).">
        <div className="divide-y divide-white/5">
          <Toggle on={prefs.likes} onChange={setPref("likes")} label="Likes" sub="When someone likes your post" />
          <Toggle on={prefs.followers} onChange={setPref("followers")} label="New followers" />
          <Toggle on={prefs.renders} onChange={setPref("renders")} label="Render finished" sub="When a studio job completes" />
          <Toggle on={prefs.digest} onChange={setPref("digest")} label="Weekly email digest" sub="Top creations in your inbox" />
          <Toggle on={prefs.publicProfile} onChange={setPref("publicProfile")} label="Public profile" sub="Anyone can see your posts" />
          <Toggle on={prefs.sensitiveFilter} onChange={setPref("sensitiveFilter")} label="Sensitive content filter" sub="Blur flagged creations" />
        </div>
      </Card>

      <Card title="☁️ Account sync — your Multiverse follows you"
        sub="Tenant-isolated server sync with on-device fallback. Export or delete your own synced groups anytime; safety tools (block/report) are always free and server-enforced. Synced progress/cosmetics are convenience copies — credits, purchases and ownership are verified by server records, never by sync data.">
        {syncMsg && <p className="text-sm text-slate-300" role="status">{syncMsg}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => void exportSync()} disabled={syncBusy}
            className="btn-ghost btn-sm disabled:opacity-50">
            Export synced state
          </button>
          <button type="button" onClick={() => void loadSyncGroups()} disabled={syncBusy}
            className="btn-ghost btn-sm disabled:opacity-50">
            Refresh sync status
          </button>
        </div>
        {syncGroups.length > 0 ? (
          <ul className="mt-3 space-y-2">
            {syncGroups.map((key) => (
              <li key={key} className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-black/40 p-3 text-sm text-slate-200">
                <span className="flex-1">✅ {SYNC_GROUPS[key].label}</span>
                <button type="button" disabled={syncBusy}
                  onClick={() => void deleteSync(key)}
                  className="min-h-[44px] rounded-full bg-rose-500/20 px-4 text-xs font-bold text-rose-100 disabled:opacity-50">
                  Delete server copy
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-xs text-slate-400">
            No synced groups on the server yet — use the app signed in and your
            home galaxy, quests, ship, looks and settings will appear here.
            Signed-out use stays on-device only and is labelled as such.
          </p>
        )}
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
