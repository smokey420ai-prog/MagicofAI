"use client";
import { useEffect, useState } from "react";
import { backendGet } from "@/lib/backend";
type Item={id:string;name:string;what:string;pricing:string;trial:string;slots:string[]};
type Tpl={id:string;department:string;flow:string;consequential_write:boolean};
type S={catalog:Item[];templates:Tpl[];configured:string[];honest:string};
export default function SapPage(){
  const [s,setS]=useState<S|null>(null);
  useEffect(()=>{backendGet<S>("/sap/owner/status").then(r=>setS(r.data));},[]);
  return <div className="space-y-6"><div><h1 className="page-title">🏢 SAP Intelligence — Owner</h1>
  <p className="page-sub">Joule, BTP AI Core, Business AI. Enterprise paid — sandbox/trial path only, nothing signed up or bought.</p></div>
  {s && <><section className="galaxy-panel p-5"><p className="text-sm text-amber-300">{s.honest}</p></section>
  <section className="galaxy-panel p-5"><h2 className="font-bold text-white">Catalog</h2><div className="mt-3 space-y-3">
  {s.catalog.map(c=><div key={c.id} className="text-sm border-b border-slate-800 pb-2">
    <span className="badge">{s.configured.includes(c.id)?"configured":"slot-ready"}</span> <b className="text-white">{c.name}</b>
    <div className="text-slate-400">{c.what}</div><div className="text-slate-400">💲 {c.pricing}</div>
    <div className="text-slate-400">🧪 {c.trial}</div>
    <div className="text-xs text-slate-500">KeyForge/Vercel slots: {c.slots.join(", ")}</div></div>)}</div></section>
  <section className="galaxy-panel p-5"><h2 className="font-bold text-white">Business-Core Integration Templates</h2><div className="mt-3 space-y-2">
  {s.templates.map(t=><div key={t.id} className="text-sm"><span className="badge">{t.department}</span> <b className="text-white">{t.id}</b>
    <span className="text-slate-400"> {t.flow}{t.consequential_write?" · owner approval required":""}</span></div>)}</div></section></>}
  {!s && <p className="text-slate-400">Loads from live API after Dec 21 API deploy batch.</p>}</div>;
}
