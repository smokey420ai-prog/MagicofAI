"use client";
import { useEffect, useState } from "react";
import { backendGet } from "@/lib/backend";
type Tier={id:string;name:string;kind:string;free_gb:number;status:string;notes:string};
type Cap={free_total_gb:number;gap_gb:number;percent_of_1tb:number;honest:string;tiers:Tier[];migration_path:string[]};
export default function StoragePage(){
  const [cap,setCap]=useState<Cap|null>(null);
  useEffect(()=>{backendGet<Cap>("/storage/capacity").then(r=>setCap(r.data));},[]);
  return <div className="space-y-6"><div><h1 className="page-title">💾 Storage Manager — Terabyte-Ready</h1>
  <p className="page-sub">Honest capacity: free tiers now, real 1TB when you approve a paid tier. Nothing bought.</p></div>
  {cap && <><section className="galaxy-panel p-5"><h2 className="font-bold text-white">{cap.free_total_gb}GB free of 1TB ({cap.percent_of_1tb}%) — gap {cap.gap_gb}GB</h2>
  <p className="text-sm text-slate-400">{cap.honest}</p>
  <div className="mt-3 h-3 rounded bg-slate-800"><div className="h-3 rounded bg-violet-500" style={{width:`${Math.max(cap.percent_of_1tb,1)}%`}}/></div></section>
  <section className="galaxy-panel p-5"><h2 className="font-bold text-white">Tiers</h2><div className="mt-3 space-y-2">
  {cap.tiers.map(t=><div key={t.id} className="text-sm"><span className="badge">{t.status}</span> <b className="text-white">{t.name}</b> <span className="text-slate-400">{t.free_gb}GB free · {t.kind}</span><div className="text-slate-400">{t.notes}</div></div>)}</div></section>
  <section className="galaxy-panel p-5"><h2 className="font-bold text-white">Path to 1TB</h2>
  {cap.migration_path.map(s=><div key={s} className="text-sm text-slate-300">{s}</div>)}</section></>}
  {!cap && <p className="text-slate-400">Loads from live API after next API deploy.</p>}</div>;
}
