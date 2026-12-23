"""MCP (Model Context Protocol) servers layer — Dec 20, 2026.

Two directions, cloud/free only:
1. CLIENT: catalog of free/open remote MCP servers + owner-only connect
   (allowlisted https URL), tool discovery (tools/list) and invoke
   (tools/call) over JSON-RPC 2.0 streamable-HTTP. Consequential tools
   (write/delete/send/pay/deploy/...) require explicit owner approval
   flag per call; credentials only from env/KeyForge slots, never
   accepted in request bodies, never returned.
2. SERVER: Magic of AI's own MCP endpoint exposing safe tools
   (catalogs, GOD plan, free-tools list, pricing) to signed-in users
   and brain/KeyForge status to the owner only.

Security: https only, no private/loopback/link-local hosts (SSRF),
fixed JSON-RPC methods, timeout + size caps, no arbitrary headers.
Pricing/payouts unchanged, no refunds.
"""
from __future__ import annotations
import ipaddress, json, re
from urllib.parse import urlparse
import httpx
from core.config import settings

# Free/open remote MCP servers (verify-before-trust: status labels honest).
CATALOG=[
 {"id":"context7","name":"Context7 Docs","url":"https://mcp.context7.com/mcp","auth":"none_or_key","env":"CONTEXT7_API_KEY","category":"docs","terms":"Free tier; library docs lookup.","status":"catalog"},
 {"id":"deepwiki","name":"DeepWiki","url":"https://mcp.deepwiki.com/mcp","auth":"none","env":"","category":"code-docs","terms":"Free public repo Q&A.","status":"catalog"},
 {"id":"huggingface","name":"Hugging Face MCP","url":"https://huggingface.co/mcp","auth":"token","env":"HF_TOKEN","category":"models","terms":"Free with HF account token.","status":"catalog"},
 {"id":"github","name":"GitHub MCP (remote)","url":"https://api.githubcopilot.com/mcp/","auth":"oauth_or_pat","env":"GITHUB_MCP_TOKEN","category":"code","terms":"Owner account only; write tools approval-gated.","status":"catalog"},
 {"id":"cloudflare-docs","name":"Cloudflare Docs MCP","url":"https://docs.mcp.cloudflare.com/mcp","auth":"none","env":"","category":"docs","terms":"Free Cloudflare documentation.","status":"catalog"},
 {"id":"microsoft-learn","name":"Microsoft Learn MCP","url":"https://learn.microsoft.com/api/mcp","auth":"none","env":"","category":"docs","terms":"Free Microsoft documentation.","status":"catalog"},
 {"id":"you-search","name":"You.com Search MCP","url":"https://api.you.com/mcp","auth":"key","env":"YDC_API_KEY","category":"search","terms":"Keyless tier exists; key raises limits.","status":"catalog"},
 {"id":"exa","name":"Exa Search MCP","url":"https://mcp.exa.ai/mcp","auth":"key","env":"EXA_API_KEY","category":"search","terms":"Free tier with Exa key.","status":"catalog"},
 {"id":"sentry","name":"Sentry MCP","url":"https://mcp.sentry.dev/mcp","auth":"oauth","env":"SENTRY_MCP_TOKEN","category":"ops","terms":"Owner account only.","status":"catalog"},
 {"id":"magic-of-ai","name":"Magic of AI MCP (ours)","url":"/mcp/server","auth":"app_signin","env":"MCP_SERVER_TOKEN","category":"platform","terms":"Our own endpoint: Gody plan, makers/free-tools catalogs, pricing; brain status owner-only.","status":"operational"},
]
CONSEQUENTIAL=re.compile(r"(delete|remove|write|create|update|send|post|publish|pay|charge|refund|deploy|merge|push|execute|run_command|transfer|withdraw)",re.I)
def catalog(is_owner:bool=False):
    # Owner separation: server URLs, auth modes and env-slot names are
    # owner internals — regular users see name/category/terms/status only.
    servers=CATALOG if is_owner else [
        {k:s[k] for k in ("id","name","category","terms","status")} for s in CATALOG]
    return {"servers":servers,"count":len(CATALOG),
     "policy":"Owner connects servers; consequential tools need per-call approval; credentials env/KeyForge only; pricing/payouts unchanged; no refunds."}
def validate_url(url:str)->str:
    p=urlparse(url or "")
    if p.scheme!="https" or not p.hostname: raise ValueError("MCP server URL must be https")
    host=p.hostname.lower()
    if host in ("localhost",) or host.endswith((".local",".internal")): raise ValueError("private host blocked")
    try:
        ip=ipaddress.ip_address(host)
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved: raise ValueError("private IP blocked (SSRF)")
    except ValueError as e:
        if "blocked" in str(e): raise
    if p.username or p.password: raise ValueError("credentials in URL blocked")
    return url
def _headers(env_name:str):
    h={"Content-Type":"application/json","Accept":"application/json, text/event-stream"}
    if env_name:
        val=getattr(settings,env_name,"") or ""
        if val: h["Authorization"]=f"Bearer {val}"
    return h
def _rpc(url,method,params,env_name=""):
    validate_url(url)
    payload={"jsonrpc":"2.0","id":1,"method":method,"params":params or {}}
    try:
        r=httpx.post(url,json=payload,headers=_headers(env_name),timeout=20)
    except Exception as e: raise ValueError(f"MCP server unreachable: {type(e).__name__}")
    if r.status_code>=400: raise ValueError(f"MCP server HTTP {r.status_code}")
    text=r.text[:200000]
    # streamable HTTP may answer SSE: take last data: line
    if "data:" in text and not text.lstrip().startswith("{"):
        lines=[l[5:].strip() for l in text.splitlines() if l.startswith("data:")]
        text=lines[-1] if lines else text
    try: data=json.loads(text)
    except Exception: raise ValueError("MCP server returned non-JSON")
    if "error" in data: raise ValueError(f"MCP error: {str(data['error'])[:300]}")
    return data.get("result",data)
def discover(server_id:str="",url:str=""):
    srv=next((s for s in CATALOG if s["id"]==server_id),None)
    target=url or (srv or {}).get("url","")
    if not target or target.startswith("/"): raise ValueError("pick a catalog server or https URL")
    env=(srv or {}).get("env","")
    init=_rpc(target,"initialize",{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"Magic of AI","version":"2.0"}},env)
    tools=_rpc(target,"tools/list",{},env)
    lst=tools.get("tools",tools) if isinstance(tools,dict) else tools
    return {"server":server_id or target,"server_info":(init or {}).get("serverInfo",{}),
      "tools":[{"name":t.get("name"),"description":(t.get("description") or "")[:300],
        "consequential":bool(CONSEQUENTIAL.search(t.get("name") or ""))} for t in (lst or []) if isinstance(t,dict)]}
def invoke(server_id:str,tool:str,arguments:dict,approved:bool=False,url:str=""):
    if CONSEQUENTIAL.search(tool or "") and not approved:
        raise PermissionError("consequential MCP tool requires owner approval for this call")
    srv=next((s for s in CATALOG if s["id"]==server_id),None)
    target=url or (srv or {}).get("url","")
    if not target or target.startswith("/"): raise ValueError("pick a catalog server or https URL")
    return {"server":server_id or target,"tool":tool,
      "result":_rpc(target,"tools/call",{"name":tool,"arguments":arguments or {}},(srv or {}).get("env",""))}
# ---- Magic of AI as MCP server ----
OWN_TOOLS=[
 {"name":"magic_pricing","description":"Magic of AI plans $5/$10/$20/$50/$70/$100 (Universe = all features; Multiverse $100 = all features + most credits/lowest costs/highest caps), 7-day trial, no refunds","inputSchema":{"type":"object","properties":{}}},
 {"name":"magic_god_plan","description":"GOD AI plan for a request","inputSchema":{"type":"object","properties":{"request":{"type":"string"}},"required":["request"]}},
 {"name":"magic_free_tools","description":"Free tools catalog","inputSchema":{"type":"object","properties":{}}},
 {"name":"magic_mcp_catalog","description":"MCP servers catalog","inputSchema":{"type":"object","properties":{}}},
 {"name":"magic_blueprint_ledger","description":"OWNER ONLY blueprint implementation ledger","inputSchema":{"type":"object","properties":{}}},
 {"name":"magic_brain_status","description":"OWNER ONLY brain/KeyForge status","inputSchema":{"type":"object","properties":{}}},
]
def own_call(name:str,args:dict,is_owner:bool):
    args=args or {}
    if name=="magic_pricing": return {"plans":[{"name":"Starter","usd_month":5},{"name":"Creator","usd_month":10},{"name":"Pro","usd_month":20},{"name":"Studio","usd_month":50},{"name":"Universe","usd_month":70,"everything":True}],"trial_days":7,"refunds":"none — all sales final"}
    if name=="magic_god_plan":
        from core import blueprint as bp; return bp.god_plan(str(args.get("request","")))
    if name=="magic_free_tools":
        from core import free_tools; return {"tools":free_tools.catalog()}
    if name=="magic_mcp_catalog": return catalog(is_owner)
    if name=="magic_blueprint_ledger":
        if not is_owner: raise PermissionError("owner only")
        from core import blueprint as bp; return {"ledger":bp.ledger()}
    if name=="magic_brain_status":
        if not is_owner: raise PermissionError("owner only")
        from core import blueprint_cycles as bc; return bc.core_health()
    raise ValueError(f"unknown tool {name}")
def own_rpc(body:dict,is_owner:bool):
    method=body.get("method"); mid=body.get("id",1); params=body.get("params") or {}
    try:
        if method=="initialize": result={"protocolVersion":"2025-03-26","capabilities":{"tools":{}},"serverInfo":{"name":"Magic of AI MCP","version":"2.0"}}
        elif method=="tools/list": result={"tools":[t for t in OWN_TOOLS if is_owner or t["name"] not in ("magic_brain_status","magic_blueprint_ledger")]}
        elif method=="tools/call":
            out=own_call(params.get("name",""),params.get("arguments") or {},is_owner)
            result={"content":[{"type":"text","text":json.dumps(out)[:50000]}],"structuredContent":out}
        elif method=="ping": result={}
        else: return {"jsonrpc":"2.0","id":mid,"error":{"code":-32601,"message":"method not found"}}
        return {"jsonrpc":"2.0","id":mid,"result":result}
    except PermissionError as e: return {"jsonrpc":"2.0","id":mid,"error":{"code":-32001,"message":str(e)}}
    except Exception as e: return {"jsonrpc":"2.0","id":mid,"error":{"code":-32000,"message":str(e)[:300]}}
