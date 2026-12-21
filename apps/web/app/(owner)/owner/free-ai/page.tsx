"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { backendGet } from "@/lib/backend";
type E={id:string;name:string;category:string;free_kind:string;free_terms:string;slot:string;caution:string;configured:boolean;free_equivalent?:string;skill?:string};
type C={entries:E[];count:number;honest:string;excluded_paid:string[]};
export default function FreeAiPage(){
  const [c,setC]=useState<C|null>(null);
  useEffect(()=>{backendGet<C>("/free-ai/catalog").then(r=>setC(r.data));},[]);
  return <div className="space-y-6"><div><h1 className="page-title">🆓 Free AI — Everything Free</h1>
  <p className="page-sub">Models, tools, automation, SAP/n8n free paths. Trial credits labeled fallback-only; paid excluded.</p></div>
  <section className="galaxy-panel p-5"><h2 className="font-bold text-white">🗝️ 16 provider keys verified Dec 20–21, 2026 — paste pending</h2>
  <p className="text-sm text-amber-300">Resend, Exa, SiliconFlow, Z.ai, Gonka, Agnes, TinyFish, Diffbot, Linkup, You.com, Speechmatics, Requesty, Soniox, AIHubMix, Cerebras, and Brave Search were all proven working through their connectors, but none is in the app until its env name is pasted into Vercel magic-of-ai-api (Production). Dec 21 provider universe below is catalog only: paid_api_slot never routed, catalog_only_no_api has no API to call, api_key_pending queued after Monday/HubSpot/Wrike/GoDaddy/Lovable/Krisp (wave 2 adds Airtop + Tally at the end of that queue). Cataloging is not integration — every catalog card names its free in-app equivalent.</p>
  <p className="mt-2 text-sm"><Link href="/owner/provider-keys" className="text-fuchsia-300 underline">Open Provider Keys — env names, spend guards, and paste state for all 16 →</Link></p></section>
  {c && <><section className="galaxy-panel p-5"><h2 className="font-bold text-white">{c.count} free entries in this sweep</h2>
  <p className="text-sm text-amber-300">{c.honest}</p>
  <p className="text-sm text-slate-400">Excluded paid: {c.excluded_paid.join(" · ")}</p></section>
  <section className="galaxy-panel p-5"><div className="space-y-2">
  {c.entries.map(e=><div key={e.id} className="text-sm border-b border-slate-800 pb-2">
    <span className="badge">{e.free_kind}</span> <b className="text-white">{e.name}</b>
    <span className="text-slate-400"> {e.category} · {e.free_terms}{e.configured?" · ✅ configured":""}</span>
    <div className="text-xs text-slate-500">{e.slot?`Slot: ${e.slot} · `:""}{e.caution}</div>
    {e.free_equivalent && <div className="text-xs text-emerald-300">Free in-app equivalent: {e.free_equivalent}</div>}</div>)}
  </div></section></>}
  {!c && <p className="text-slate-400">Loads from live API after Dec 21 API deploy batch.</p>}</div>;
}
