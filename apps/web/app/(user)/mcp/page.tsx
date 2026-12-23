"use client";
import { useEffect, useState } from "react";
import { backendGet, backendPost } from "@/lib/backend";
import { useIsOwner } from "@/lib/useIsOwner";
type Srv={id:string;name:string;url:string;auth:string;category:string;terms:string;status:string};
export default function McpPage(){
  const isOwner=useIsOwner();
  const [servers,setServers]=useState<Srv[]>([]); const [out,setOut]=useState<unknown>(null);
  useEffect(()=>{backendGet<{servers:Srv[]}>("/mcp/catalog").then(r=>setServers(r.data?.servers||[]));},[]);
  return <div className="space-y-6"><div><h1 className="page-title">🔌 MCP / AI Servers</h1>
  <p className="page-sub">Model Context Protocol servers connected to Magic of AI Multiverse — free/open catalog, owner-connected, approval-gated. Magic of AI Multiverse is also an MCP server itself. Pricing unchanged, no refunds.</p></div>
  <section className="galaxy-panel p-5"><h2 className="font-bold text-white">Try our MCP server</h2>
  <div className="mt-3 flex flex-wrap gap-2">
  <button className="btn-primary" onClick={async()=>setOut((await backendPost("/mcp/server",{jsonrpc:"2.0",id:1,method:"tools/list"})).data)}>List Magic MCP tools</button>
  <button className="btn-primary" onClick={async()=>setOut((await backendPost("/mcp/server",{jsonrpc:"2.0",id:1,method:"tools/call",params:{name:"magic_pricing",arguments:{}}})).data)}>Call pricing tool</button>
  </div>{out!=null && <pre className="mt-3 max-h-64 overflow-auto text-xs text-slate-300">{JSON.stringify(out,null,2)}</pre>}</section>
  <section className="galaxy-panel p-5"><h2 className="font-bold text-white">Server catalog ({servers.length})</h2>
  <div className="mt-3 grid gap-2 md:grid-cols-2">{servers.map(s=><div key={s.id} className="text-sm">
  <span className="badge">{s.status}</span> <b className="text-white">{s.name}</b> <span className="text-slate-400">{s.category}{isOwner ? ` · auth: ${s.auth}` : ""}</span>
  <div className="text-slate-400">{s.terms}</div>{isOwner && <div className="text-xs text-slate-500">{s.url}</div>}</div>)}</div>
  {!servers.length && <p className="text-slate-400">Catalog loads from the live API (next API deploy).</p>}</section></div>;
}
