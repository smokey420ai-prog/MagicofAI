"use client";
import { useEffect, useState } from "react";
import { backendGet, backendPost } from "@/lib/backend";
type LocalAI={id:string;name:string;status:string;requires:string;cloud_equivalent:string;env_slots:string[]};
export default function OwnerMcpPage(){
  const [server,setServer]=useState("context7"); const [url,setUrl]=useState("");
  const [tool,setTool]=useState(""); const [args,setArgs]=useState("{}"); const [approved,setApproved]=useState(false);
  const [out,setOut]=useState<unknown>(null);
  const [local,setLocal]=useState<LocalAI[]>([]); const [policy,setPolicy]=useState("");
  useEffect(()=>{backendGet<{servers:LocalAI[];policy:string}>("/mcp/owner/local-ai").then(r=>{if(r.data){setLocal(r.data.servers);setPolicy(r.data.policy);}});},[]);
  const call=async(path:string,body:unknown)=>setOut((await backendPost(path,body)).data);
  return <div className="space-y-6"><div><h1 className="page-title">🔌 MCP Servers — Owner</h1>
  <p className="page-sub">Connect free/open MCP servers, discover tools, invoke with approval bounds. Credentials live in Vercel env/KeyForge only — never typed here. Consequential tools need the approval box per call.</p></div>
  <section className="galaxy-panel p-5 space-y-3">
  <div className="flex flex-wrap gap-2"><input className="input" value={server} onChange={e=>setServer(e.target.value)} placeholder="catalog id"/>
  <input className="input flex-1" value={url} onChange={e=>setUrl(e.target.value)} placeholder="or https MCP URL"/>
  <button className="btn-primary" onClick={()=>call("/mcp/owner/discover",{server_id:server,url})}>Discover tools</button></div>
  <div className="flex flex-wrap gap-2"><input className="input" value={tool} onChange={e=>setTool(e.target.value)} placeholder="tool name"/>
  <input className="input flex-1" value={args} onChange={e=>setArgs(e.target.value)} placeholder='{"key":"value"}'/>
  <label className="text-sm text-slate-300"><input type="checkbox" checked={approved} onChange={e=>setApproved(e.target.checked)}/> I approve this call</label>
  <button className="btn-primary" onClick={()=>call("/mcp/owner/invoke",{server_id:server,url,tool,arguments:JSON.parse(args||"{}"),approved})}>Invoke</button></div>
  {out!=null && <pre className="max-h-96 overflow-auto text-xs text-slate-300">{JSON.stringify(out,null,2)}</pre>}</section>
  <section className="galaxy-panel p-5"><h2 className="font-bold text-white">🖥️ Local AI Servers — Catalog Only, Never Routed</h2>
  <p className="text-sm text-amber-300">{policy || "Cloud-only, no hardware: Ollama, LM Studio, vLLM, llama.cpp, GPT4All, Jan, LocalAI, text-generation-webui are catalog + connector slots only. Cloud equivalents are routed instead. Loads after Dec 21 API deploy."}</p>
  <div className="mt-3 space-y-2">{local.map(s=><div key={s.id} className="text-sm"><span className="badge">{s.status}</span> <b className="text-white">{s.name}</b> <span className="text-slate-400">requires {s.requires} · cloud instead: {s.cloud_equivalent}</span><div className="text-xs text-slate-500">Slots: {s.env_slots.join(", ")}</div></div>)}</div></section></div>;
}
