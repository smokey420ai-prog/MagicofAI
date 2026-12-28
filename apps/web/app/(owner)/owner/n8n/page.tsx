"use client";
import { useEffect, useState } from "react";
import { backendGet, backendPost } from "@/lib/backend";
type Status={configured:boolean;state:string;base_host:string;base_url_valid:boolean;base_url_error:string;allow_localhost:boolean;env_present:Record<string,boolean>;honest:string;policy:string};
type Template={id:string;name:string;category:string;description:string;webhook_path:string;trigger:string;requires_approval:boolean;event:string;workflow:unknown};
export default function OwnerN8nPage(){
  const [status,setStatus]=useState<Status|null>(null);
  const [templates,setTemplates]=useState<Template[]>([]);
  const [templateId,setTemplateId]=useState("gody-assistant");
  const [payload,setPayload]=useState("{}");
  const [approved,setApproved]=useState(false);
  const [out,setOut]=useState<unknown>(null);
  useEffect(()=>{backendGet<Status>("/n8n/owner/status").then(r=>setStatus(r.data));},[]);
  useEffect(()=>{backendGet<{templates:Template[]}>("/n8n/owner/templates").then(r=>{if(r.data)setTemplates(r.data.templates);});},[]);
  const trigger=async()=>{
    let parsed:unknown={};
    try{parsed=JSON.parse(payload||"{}");}catch{setOut({error:"Payload must be valid JSON"});return;}
    const r=await backendPost("/n8n/owner/trigger",{template_id:templateId,payload:parsed,approved});
    setOut(r.data??{error:"Trigger refused or API not deployed yet",status:r.status});
  };
  return <div className="space-y-6"><div><h1 className="page-title">🧠 n8n AI Intelligence — Owner</h1>
  <p className="page-sub">Workflow automation for your avatar assistant, promo approval, brain cycles, notifications, and storage archive plans. Owner-only, signed webhooks, nothing bought.</p></div>
  {status && <section className="galaxy-panel p-5 space-y-2">
  <h2 className="font-bold text-white"><span className="badge">{status.state}</span> {status.configured?`Connected host: ${status.base_host}`:"Not configured yet"}</h2>
  <p className="text-sm text-amber-300">{status.honest}</p>
  <p className="text-sm text-slate-400">{status.policy}</p>
  {status.base_url_error && <p className="text-sm text-red-300">Base URL problem: {status.base_url_error}</p>}
  <div className="text-xs text-slate-500">KeyForge/Vercel slots (presence only, values never shown): {Object.entries(status.env_present).map(([k,v])=>`${k}=${v?"set":"missing"}`).join(" · ")}</div>
  <div className="text-sm text-slate-300">Setup: self-host n8n free (Community Edition) on a cloud host you control, import a template below, activate it in n8n, then set N8N_BASE_URL + N8N_WEBHOOK_SECRET in Vercel env. n8n Cloud is trial-then-paid — no plan is started here.</div>
  </section>}
  <section className="galaxy-panel p-5 space-y-3"><h2 className="font-bold text-white">Trigger a workflow</h2>
  <div className="flex flex-wrap gap-2">
  <select className="input" value={templateId} onChange={e=>setTemplateId(e.target.value)}>
  {templates.map(t=><option key={t.id} value={t.id}>{t.name}{t.requires_approval?" (approval-gated)":""}</option>)}
  </select>
  <input className="input flex-1" value={payload} onChange={e=>setPayload(e.target.value)} placeholder='{"message":"hello avatar assistant"}'/>
  <label className="text-sm text-slate-300"><input type="checkbox" checked={approved} onChange={e=>setApproved(e.target.checked)}/> I approve this trigger</label>
  <button className="btn-primary" onClick={trigger}>Send signed webhook</button></div>
  <p className="text-xs text-slate-500">Credentials are never typed here and never sent to n8n webhooks. Spending, publishing, deleting, credentials, and money actions cannot run from a webhook.</p>
  {out!=null && <pre className="max-h-96 overflow-auto text-xs text-slate-300">{JSON.stringify(out,null,2)}</pre>}</section>
  <section className="galaxy-panel p-5"><h2 className="font-bold text-white">Workflow templates (import into your n8n)</h2>
  <div className="mt-3 space-y-3">{templates.map(t=><div key={t.id} className="text-sm border-b border-slate-800 pb-2">
  <span className="badge">{t.category}</span> <b className="text-white">{t.name}</b> <span className="text-slate-400">webhook /{t.webhook_path} · {t.event}{t.requires_approval?" · approval-gated":""}</span>
  <div className="text-slate-400">{t.description}</div>
  <details><summary className="cursor-pointer text-slate-300">Workflow JSON (inactive, secret-free — review before activating)</summary>
  <pre className="max-h-80 overflow-auto text-xs text-slate-400">{JSON.stringify(t.workflow,null,2)}</pre></details>
  </div>)}</div></section>
  {!status && <p className="text-slate-400">Loads from live API after next API deploy.</p>}</div>;
}
