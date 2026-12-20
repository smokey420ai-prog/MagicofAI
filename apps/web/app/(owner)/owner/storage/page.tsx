"use client";
import { useEffect, useState } from "react";
import { backendGet } from "@/lib/backend";
type Tier={id:string;name:string;kind:string;free_gb:number;status:string;notes:string};
type Connector={id:string;name:string;free_gb:number;free_note:string;api_status:string;connect_mode:string;env_slots:string[];counts_toward_app_capacity:boolean;notes:string};
type Adapter={id:string;state:string;missing_slots:string[];operations:string[]};
type Cap={free_total_gb:number;gap_gb:number;percent_of_1tb:number;honest:string;tiers:Tier[];migration_path:string[];cloud_connectors?:{connectors:Connector[];honest:string;manual_consumer_gb:number}};
export default function StoragePage(){
  const [cap,setCap]=useState<Cap|null>(null); const [ads,setAds]=useState<Record<string,Adapter>>({});
  useEffect(()=>{backendGet<Cap>("/storage/capacity").then(r=>setCap(r.data)); backendGet<{adapters:Adapter[]}>("/storage/adapters").then(r=>{if(r.data) setAds(Object.fromEntries(r.data.adapters.map(a=>[a.id,a])));});},[]);
  return <div className="space-y-6"><div><h1 className="page-title">💾 Storage Manager — Terabyte-Ready</h1>
  <p className="page-sub">TeraBox + cloud storage apps, honest API status. Nothing bought, no cookies/passwords.</p></div>
  {cap && <><section className="galaxy-panel p-5"><h2 className="font-bold text-white">{cap.free_total_gb}GB live free capacity of 1TB ({cap.percent_of_1tb}%) — gap {cap.gap_gb}GB</h2>
  <p className="text-sm text-slate-400">{cap.honest}</p>
  <div className="mt-3 h-3 rounded bg-slate-800"><div className="h-3 rounded bg-violet-500" style={{width:`${Math.max(cap.percent_of_1tb,1)}%`}}/></div></section>
  {cap.cloud_connectors && <section className="galaxy-panel p-5"><h2 className="font-bold text-white">☁️ Cloud Storage Apps</h2>
  <p className="text-sm text-amber-300">{cap.cloud_connectors.honest}</p><div className="mt-3 space-y-3">
  {cap.cloud_connectors.connectors.map(c=><div key={c.id} className="text-sm border-b border-slate-800 pb-2">
    <span className="badge">{ads[c.id]?.state||c.api_status}</span> <b className="text-white">{c.name}</b> <span className="text-slate-400">{c.free_note} · {c.connect_mode}{c.counts_toward_app_capacity?" · counts toward app capacity":" · not live app capacity"}</span>
    <div className="text-slate-400">{c.notes}</div>
    {c.env_slots.length>0 && <div className="text-xs text-slate-500">KeyForge/Vercel slots: {c.env_slots.join(", ")}{ads[c.id]?.missing_slots?.length?` · missing: ${ads[c.id].missing_slots.join(", ")}`:""}{ads[c.id]?` · ops: ${ads[c.id].operations.join("/")}`:""}</div>}
  </div>)}</div></section>}
  <section className="galaxy-panel p-5"><h2 className="font-bold text-white">Tiers</h2><div className="mt-3 space-y-2">
  {cap.tiers.map(t=><div key={t.id} className="text-sm"><span className="badge">{t.status}</span> <b className="text-white">{t.name}</b> <span className="text-slate-400">{t.free_gb}GB free · {t.kind}</span><div className="text-slate-400">{t.notes}</div></div>)}</div></section>
  <section className="galaxy-panel p-5"><h2 className="font-bold text-white">Path to 1TB</h2>
  {cap.migration_path.map(s=><div key={s} className="text-sm text-slate-300">{s}</div>)}
  <div className="text-sm text-slate-300">TeraBox cold copy: export bundle → upload yourself in TeraBox → download + import to restore.</div></section></>}
  {!cap && <p className="text-slate-400">Loads from live API after next API deploy (Dec 21 batch).</p>}</div>;
}
