"use client";
import { useState } from "react";
import { backendPost } from "@/lib/backend";
export default function OwnerMcpPage(){
  const [server,setServer]=useState("context7"); const [url,setUrl]=useState("");
  const [tool,setTool]=useState(""); const [args,setArgs]=useState("{}"); const [approved,setApproved]=useState(false);
  const [out,setOut]=useState<unknown>(null);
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
  {out!=null && <pre className="max-h-96 overflow-auto text-xs text-slate-300">{JSON.stringify(out,null,2)}</pre>}</section></div>;
}
