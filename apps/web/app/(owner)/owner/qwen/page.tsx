"use client";
import { useEffect, useState } from "react";
import { backendGet } from "@/lib/backend";
type C={family:string;honest:string;dashscope:{configured:boolean;free_terms:string;slots:string[];models:{id:string;note:string}[]};openrouter:{note:string};huggingface:{models:string[];note:string};free_routes:{provider:string;model:string;role:string;access:string}[]};
export default function QwenPage(){
  const [c,setC]=useState<C|null>(null);
  useEffect(()=>{backendGet<C>("/qwen/catalog").then(r=>setC(r.data));},[]);
  return <div className="space-y-6"><div><h1 className="page-title">🐉 Qwen (Alibaba)</h1>
  <p className="page-sub">DashScope trial adapter, OpenRouter/Hugging Face status, and the free Qwen routes already powering your avatar assistant, brain, and coding.</p></div>
  {c && <><section className="galaxy-panel p-5"><h2 className="font-bold text-white">DashScope {c.dashscope.configured?"✅ configured":"🔑 key pending"}</h2>
  <p className="text-sm text-amber-300">{c.dashscope.free_terms}</p>
  <p className="text-sm text-slate-400">Slots: {c.dashscope.slots.join(" · ")} (Vercel env, never chat)</p>
  <div className="mt-2 space-y-1">{c.dashscope.models.map(m=><div key={m.id} className="text-sm text-slate-300"><b className="text-white">{m.id}</b> — {m.note}</div>)}</div></section>
  <section className="galaxy-panel p-5"><h2 className="font-bold text-white">Free Qwen routes in routing</h2>
  <div className="mt-2 space-y-1">{c.free_routes.map(r=><div key={r.provider+r.model} className="text-sm text-slate-300"><span className="badge">{r.access}</span> <b className="text-white">{r.model}</b> via {r.provider} — {r.role}</div>)}</div>
  <p className="mt-3 text-sm text-slate-400">OpenRouter: {c.openrouter.note}</p>
  <p className="text-sm text-slate-400">Hugging Face: {c.huggingface.models.join(", ")} — {c.huggingface.note}</p>
  <p className="text-sm text-amber-300">{c.honest}</p></section></>}
  {!c && <p className="text-slate-400">Loads from live API after Dec 21 API deploy batch.</p>}</div>;
}
