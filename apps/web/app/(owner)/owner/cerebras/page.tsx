"use client";
import { useEffect, useState } from "react";
import { backendGet } from "@/lib/backend";
type C={family:string;configured:boolean;free_terms:string;slots:string[];routing:string;honest:string;models:{id:string;note:string}[]};
export default function CerebrasPage(){
  const [c,setC]=useState<C|null>(null);
  useEffect(()=>{backendGet<C>("/cerebras/catalog").then(r=>setC(r.data));},[]);
  return <div className="space-y-6"><div><h1 className="page-title">⚡ Cerebras</h1>
  <p className="page-sub">Very fast inference wired into Speed Core and your avatar assistant's fast chain.</p></div>
  {c && <section className="galaxy-panel p-5"><h2 className="font-bold text-white">{c.configured?"✅ configured":"🔑 key pending"}</h2>
  <p className="text-sm text-amber-300">{c.free_terms}</p>
  <p className="text-sm text-slate-400">Slot: {c.slots.join(" · ")} (Vercel env, never chat) · {c.routing}</p>
  <div className="mt-2 space-y-1">{c.models.map(m=><div key={m.id} className="text-sm text-slate-300"><b className="text-white">{m.id}</b> — {m.note}</div>)}</div>
  <p className="mt-3 text-sm text-amber-300">{c.honest}</p></section>}
  {!c && <p className="text-slate-400">Loads from live API after Dec 21 API deploy batch.</p>}</div>;
}
