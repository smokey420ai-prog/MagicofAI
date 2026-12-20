"use client";

import { useState } from "react";
import Card from "@/components/Card";
import Link from "next/link";
import { platformSettings } from "@/lib/mock";

function ToggleRow({ label, sub, on, onClick }: { label: string; sub: string; on: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex w-full items-center justify-between gap-4 py-3 text-left">
      <span>
        <span className="block text-sm font-medium text-white">{label}</span>
        <span className="block text-xs text-slate-500">{sub}</span>
      </span>
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition-[background-color] ${on ? "bg-gradient-to-r from-violet-600 to-fuchsia-600" : "bg-white/10"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-[left] duration-200 ${on ? "left-[22px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}

export default function OwnerSettingsPage() {
  const [maintenance, setMaintenance] = useState(platformSettings.maintenance);
  const [signupOpen, setSignupOpen] = useState(platformSettings.signupOpen);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="page-title">Platform Settings</h1>
        <p className="page-sub">Brand, billing policy, integrations & danger zone</p>
      </div>

      <Card title="Brand & billing policy">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="pname">Platform name</label>
            <input id="pname" className="input" defaultValue={platformSettings.platformName} />
          </div>
          <div>
            <label className="label" htmlFor="semail">Support email</label>
            <input id="semail" className="input" defaultValue={platformSettings.supportEmail} />
          </div>
          <div>
            <label className="label" htmlFor="trial">Trial length (days)</label>
            <input id="trial" type="number" className="input" defaultValue={platformSettings.trialDays} />
          </div>
          <div>
            <label className="label" htmlFor="price-starter">Starter price (USD/mo)</label>
            <input id="price-starter" type="number" className="input" defaultValue={platformSettings.starterPrice} />
          </div>
          <div>
            <label className="label" htmlFor="price-creator">Creator price (USD/mo)</label>
            <input id="price-creator" type="number" className="input" defaultValue={platformSettings.creatorPrice} />
          </div>
        </div>
      </Card>

      <Card title="Access">
        <div className="divide-y divide-white/5">
          <ToggleRow label="Open signup" sub="Allow new registrations" on={signupOpen} onClick={() => setSignupOpen(!signupOpen)} />
          <ToggleRow label="Maintenance mode" sub="Show the downtime page to users" on={maintenance} onClick={() => setMaintenance(!maintenance)} />
        </div>
      </Card>

      <Card title="Integrations" sub="Connectors for payments, comms & AI">
        <ul className="space-y-2.5">
          {[
            ["💳 Stripe", "Payments & subscriptions — LIVE (real checkout, Managed Payments tax)", "Live"],
            ["🏦 Stripe business account", "Daily settlement; business debit card ••••8365 spends from it", "Stripe"],
            ["📧 Brevo", "Transactional email — LIVE (password reset verified)", "Live"],
            ["🤖 AI gateway", "Model routing & guardrails — LIVE (cloud providers)", "Live"],
            ["📺 TV app", "Big-screen experience (later phase)", "Off"],
          ].map(([name, desc, status]) => (
            <li key={name as string} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-white">{name}</p>
                <p className="text-xs text-slate-500">{desc}</p>
              </div>
              <span className={`badge ${status === "Stub" ? "badge-amber" : ""}`}>{status}</span>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Danger zone" className="!border-red-400/20">
        <div className="flex flex-wrap gap-3">
          <button disabled aria-disabled="true" title="No render-cache purge endpoint exists yet"
            className="btn-ghost btn-sm cursor-not-allowed !border-red-400/30 !text-red-300 opacity-50">
            Purge render cache (not available yet)
          </button>
          <Link href="/owner/keyforge" className="btn-ghost btn-sm !border-red-400/30 !text-red-300">
            Rotate API keys in KeyForge →
          </Link>
        </div>
      </Card>

      <div className="flex items-center gap-3">
        <button disabled aria-disabled="true" title="Demo UI — settings are not saved from this screen"
          className="btn-primary cursor-not-allowed opacity-50">
          Save settings (demo — not saved)
        </button>
      </div>
    </div>
  );
}
