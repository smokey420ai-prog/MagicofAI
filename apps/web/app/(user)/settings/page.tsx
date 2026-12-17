"use client";

import { useState } from "react";
import Card from "@/components/Card";
import BackgroundPicker from "@/components/BackgroundPicker";
import { accounts } from "@/lib/mock";

function Toggle({ on, onClick, label, sub }: { on: boolean; onClick: () => void; label: string; sub?: string }) {
  return (
    <button onClick={onClick} className="flex w-full items-center justify-between gap-4 py-3 text-left">
      <span>
        <span className="block text-sm font-medium text-white">{label}</span>
        {sub && <span className="block text-xs text-slate-500">{sub}</span>}
      </span>
      <span
        className={`relative h-6 w-11 shrink-0 rounded-full transition-[background-color] ${on ? "bg-gradient-to-r from-violet-600 to-fuchsia-600" : "bg-white/10"}`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-[left] duration-200 ${on ? "left-[22px]" : "left-0.5"}`}
        />
      </span>
    </button>
  );
}

export default function SettingsPage() {
  const me = accounts[0];
  const [prefs, setPrefs] = useState({
    notifLikes: true,
    notifFollows: true,
    notifRenders: true,
    emailDigest: false,
    publicProfile: true,
    nsfwFilter: true,
  });
  const [saved, setSaved] = useState(false);

  const flip = (k: keyof typeof prefs) => setPrefs((p) => ({ ...p, [k]: !p[k] }));

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="page-title">Settings</h1>
        <p className="page-sub">Tune your experience</p>
      </div>

      <Card title="Profile">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="sname">Display name</label>
            <input id="sname" className="input" defaultValue={me.name} />
          </div>
          <div>
            <label className="label" htmlFor="sloc">Location</label>
            <input id="sloc" className="input" defaultValue={me.location} />
          </div>
        </div>
        <div className="mt-4">
          <label className="label" htmlFor="sbio">Bio</label>
          <textarea id="sbio" className="input" rows={3} defaultValue={me.bio} />
        </div>
      </Card>

      <Card
        title="App background"
        sub="Change the background of the whole app — Galaxy presets for everyone, or make your own with AI."
      >
        <BackgroundPicker />
      </Card>

      <Card title="Notifications">
        <div className="divide-y divide-white/5">
          <Toggle on={prefs.notifLikes} onClick={() => flip("notifLikes")} label="Likes" sub="When someone likes your post" />
          <Toggle on={prefs.notifFollows} onClick={() => flip("notifFollows")} label="New followers" />
          <Toggle on={prefs.notifRenders} onClick={() => flip("notifRenders")} label="Render finished" sub="When a studio job completes" />
          <Toggle on={prefs.emailDigest} onClick={() => flip("emailDigest")} label="Weekly email digest" sub="Top creations in your inbox" />
        </div>
      </Card>

      <Card title="Privacy & safety">
        <div className="divide-y divide-white/5">
          <Toggle on={prefs.publicProfile} onClick={() => flip("publicProfile")} label="Public profile" sub="Anyone can see your posts" />
          <Toggle on={prefs.nsfwFilter} onClick={() => flip("nsfwFilter")} label="Sensitive content filter" sub="Blur flagged creations" />
        </div>
      </Card>

      <Card title="Voice & data">
        <p className="text-sm text-slate-400">
          Your voice models and Gody&apos;s memory live here. Deleting them is permanent and
          also removes them from every audit trail copy you control.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button className="btn-ghost btn-sm">Export my data</button>
          <button className="btn-ghost btn-sm !border-red-400/30 !text-red-300">Delete voice models</button>
        </div>
      </Card>

      <div className="flex items-center gap-3">
        <button
          onClick={() => {
            setSaved(true);
            setTimeout(() => setSaved(false), 2000);
          }}
          className="btn-primary"
        >
          Save changes
        </button>
        {saved && <span className="text-sm text-emerald-300">✓ Saved</span>}
      </div>
    </div>
  );
}
