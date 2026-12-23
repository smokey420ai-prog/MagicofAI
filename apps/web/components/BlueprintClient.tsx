/* Blueprint client. Owner-exclusivity: brain cores, implementation
 * ledger, canonical rules/NEXUS internals and core-health are rendered
 * only for the owner (server session via the page wrapper); regular
 * users see the planner, skills library and business marketplace. */
"use client";
import { useEffect, useState } from "react";
import { backendGet, backendPost } from "@/lib/backend";

type Core = { number:number; id:string; name:string; responsibility:string; status:string };
type Row = { system:string; status:string; evidence:string };
type Data = { canonical_overrides:Record<string,unknown>; cores:Core[]; core_count:number;
  skills:{name:string;category:string;status:string}[]; ledger:Row[];
  business_services:Record<string,string[]>; nexus:Record<string,unknown> };

export default function BlueprintClient({ isOwner = false }: { isOwner?: boolean }){
  const [data,setData]=useState<Data|null>(null);
  const [req,setReq]=useState("Make me an animated television show about an alien civilization");
  const [plan,setPlan]=useState<Record<string,unknown>|null>(null);
  const [cycles,setCycles]=useState<Record<string,unknown>|null>(null);
  const [toolOut,setToolOut]=useState<Record<string,unknown>|null>(null);
  useEffect(()=>{if(isOwner)backendGet<Record<string,unknown>>("/blueprint/cycles").then(r=>setCycles(r.data));},[isOwner]);
  useEffect(()=>{backendGet<Data>("/blueprint").then(r=>setData(r.data));},[]);
  const badge=(s:string)=>s==="operational"?"badge badge-green":s==="tested"?"badge badge-amber":"badge";
  return <div className="space-y-6">
    <div><h1 className="page-title">🌌 Magic of AI Multiverse 2.0 — Expanded Master Blueprint</h1>
    <p className="page-sub">{isOwner
      ? "GOD AI orchestration, 72 brain cores, native skills, GENESIS creative universe, business marketplace, NEXUS cloud infrastructure — with an honest implementation ledger. Everything in the cloud. Pricing $5/$10/$20/$50/$70/$100 (Universe = all features; Multiverse = all features + most credits/lowest costs/highest caps) with 7-day trial, Stripe only, no refunds."
      : "Plan any creation, explore the native skills library and business services marketplace. Everything in the cloud. Pricing $5/$10/$20/$50/$70/$100 (Universe = all features; Multiverse = all features + most credits/lowest costs/highest caps) with 7-day trial, no refunds."}</p></div>

    <section className="galaxy-panel p-5"><h2 className="font-bold text-white">🧠 GOD AI — plan any request</h2>
      <div className="mt-3 flex gap-2"><input className="input flex-1" value={req} onChange={e=>setReq(e.target.value)}/>
      <button className="btn-primary" onClick={async()=>setPlan((await backendPost<Record<string,unknown>>("/blueprint/god-plan",{request:req})).data)}>Plan it</button></div>
      {plan && <pre className="mt-3 max-h-96 overflow-auto text-xs text-slate-300">{JSON.stringify(plan,null,2)}</pre>}
    </section>

    <section className="galaxy-panel p-5"><h2 className="font-bold text-white">🔄 Blueprint Cycles A · B · C</h2>
      <p className="text-sm text-slate-400">{isOwner
        ? "A foundations (GOD AI states, skill gates, model selection) · B creative universe (GENESIS manifest, character package, episode runtime, storyboard, game, social) · C business/owner/NEXUS (order flow, owner metrics, incidents, adaptive learning, notifications). Pricing/payouts unchanged, no refunds."
        : "Creative-universe tools: episode runtime checks and adaptive learning plans. Pricing unchanged, no refunds."}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="btn-primary" onClick={async()=>setToolOut((await backendPost<Record<string,unknown>>("/blueprint/cycles/episode-runtime",{data:{scenes:[{title:"Opening",dialogue:"We came in peace to explore this alien world together",action_seconds:120}],target_minutes:15}})).data)}>⏱️ Episode runtime check</button>
        <button className="btn-primary" onClick={async()=>setToolOut((await backendPost<Record<string,unknown>>("/blueprint/cycles/learning-plan",{data:{profile:{subject:"math"},results:[{topic:"fractions",correct:false}]}})).data)}>🎓 Adaptive learning plan</button>
        {isOwner && <button className="btn-primary" onClick={async()=>setToolOut((await backendGet<Record<string,unknown>>("/blueprint/cycles/core-health")).data)}>⚙️ Core health</button>}
      </div>
      {toolOut && <pre className="mt-3 max-h-64 overflow-auto text-xs text-slate-300">{JSON.stringify(toolOut,null,2)}</pre>}
      {isOwner && cycles && <pre className="mt-3 max-h-64 overflow-auto text-xs text-slate-300">{JSON.stringify(cycles,null,2)}</pre>}
    </section>

    {!data && <p className="text-slate-400">Loading blueprint from the live API…</p>}
    {data && <>
      {isOwner && <section className="galaxy-panel p-5"><h2 className="font-bold text-white">📋 Implementation Ledger — honest status</h2>
        <div className="mt-3 space-y-2">{data.ledger.map(r=><div key={r.system} className="flex flex-wrap items-center gap-2 text-sm">
          <span className={badge(r.status)}>{r.status}</span><b className="text-white">{r.system}</b>
          <span className="text-slate-400">{r.evidence}</span></div>)}</div></section>}

      {isOwner && <section className="galaxy-panel p-5"><h2 className="font-bold text-white">⚙️ {data.core_count} Brain Cores</h2>
        <div className="mt-3 grid gap-2 md:grid-cols-2">{data.cores.map(c=><div key={c.id} className="text-sm">
          <span className={badge(c.status)}>{c.status}</span> <b className="text-white">#{c.number} {c.name}</b>
          <div className="text-slate-400">{c.responsibility}</div></div>)}</div></section>}

      <section className="galaxy-panel p-5"><h2 className="font-bold text-white">🛠️ Native Skills Library ({data.skills.length})</h2>
        <p className="text-xs text-slate-400">Lifecycle: proposed → specified → built → tested → reviewed → approved → published → monitored → retired.</p>
        <div className="mt-3 flex flex-wrap gap-2">{data.skills.map(s=><span key={s.name} className="badge">{s.category}: {s.name}</span>)}</div></section>

      <section className="galaxy-panel p-5"><h2 className="font-bold text-white">💼 Business Services Marketplace</h2>
        {Object.entries(data.business_services).map(([cat,items])=><div key={cat} className="mt-2 text-sm">
          <b className="capitalize text-white">{cat}</b><span className="text-slate-400"> — {items.join(", ")}</span></div>)}
        <p className="mt-2 text-xs text-slate-400">Intake → scope → quote → Stripe payment → production → QC → delivery → revisions. All sales final.</p></section>

      {isOwner && <section className="galaxy-panel p-5"><h2 className="font-bold text-white">☁️ NEXUS Cloud & Canonical Rules</h2>
        <pre className="mt-2 max-h-96 overflow-auto text-xs text-slate-300">{JSON.stringify({canonical:data.canonical_overrides,nexus:data.nexus},null,2)}</pre></section>}
    </>}
  </div>;
}
