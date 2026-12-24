"use client";
import { useEffect, useState } from "react";
import { godGet, godPost } from "@/lib/god";
type Coin={symbol:string;name:string;price_usd:number;change_24h_pct:number;change_7d_pct:number;sparkline:number[]};
const money=(n?:number)=>n==null?"—":"$"+n.toLocaleString(undefined,{maximumFractionDigits:n<1?4:2});
function Spark({data}:{data:number[]}){
  if(!data?.length) return null;
  const min=Math.min(...data),max=Math.max(...data),r=max-min||1;
  const pts=data.map((v,i)=>`${(i/(data.length-1))*100},${28-((v-min)/r)*26}`).join(" ");
  return <svg viewBox="0 0 100 30" className="h-8 w-24"><polyline points={pts} fill="none" stroke="#22d3ee" strokeWidth="2"/></svg>;
}
export default function CryptoAgentsClient(){
  const [coins,setCoins]=useState<Coin[]>([]);const [port,setPort]=useState<any>(null);
  const [run,setRun]=useState<any>(null);const [err,setErr]=useState("");const [msg,setMsg]=useState("");
  const [asOf,setAsOf]=useState<string|null>(null);
  const [sym,setSym]=useState("BTC");const [amt,setAmt]=useState("1000");const [watch,setWatch]=useState<string[]>([]);
  const [alerts,setAlerts]=useState<any[]>([]);const [target,setTarget]=useState("");
  async function load(){
    const [m,p,w,a]=await Promise.all([godGet<any>("v1/crypto-agents/market",true),
      godGet<any>("v1/crypto-agents/portfolio",true),godGet<any>("v1/crypto-agents/watchlist",true),
      godGet<any>("v1/crypto-agents/alerts",true)]);
    if(m.data){setCoins(m.data.coins);setAsOf(m.data.as_of||null);} else setErr(m.error||"Market unavailable");
    if(p.data) setPort(p.data); if(w.data) setWatch(w.data.symbols); if(a.data) setAlerts(a.data.alerts);
  }
  useEffect(()=>{load();},[]);
  async function trade(side:string){
    const r=await godPost<any>("v1/crypto-agents/paper-trade",{symbol:sym,side,usd_amount:Number(amt)},true);
    setMsg(r.data?`Paper ${side} filled: ${r.data.quantity} ${sym} @ ${money(r.data.price_usd)} (simulated)`:(r.error||"Trade failed")); load();
  }
  async function runAgents(){
    setMsg("Agents working… (1 credit)");
    const r=await godPost<any>("v1/crypto-agents/run",{},true);
    if(r.data){setRun(r.data);setMsg("Agent team report ready — research only.");}else setMsg(r.error||"Run failed");
  }
  async function toggleWatch(s:string){
    const next=watch.includes(s)?watch.filter(x=>x!==s):[...watch,s];setWatch(next);
    await godPost("v1/crypto-agents/watchlist",{symbols:next},true);
  }
  async function addAlert(){
    const r=await godPost<any>("v1/crypto-agents/alerts",{symbol:sym,direction:"above",target_usd:Number(target)},true);
    if(r.data) setAlerts(r.data.alerts); setMsg(r.data?"Alert set (paper).":(r.error||"Alert failed"));
  }
  const agents=[["🔭","Market Scout","Live movers"],["📈","Analyst","7-day signals"],["🛡️","Risk Guardian","Concentration checks"],["🧭","Portfolio Planner","Allocation research"],["🤖","Trading Agent","Paper trades & P&L"],["📰","News Sentiment","Crypto headlines"]];
  return <div className="space-y-6">
    <div className="galaxy-panel p-4 text-sm text-amber-200">⚠️ Paper trading &amp; research only — simulated $100,000, no real money, no live orders, no exchange keys, not financial advice. No profit is guaranteed. Talk-to-talk: use the floating Talk button on this page.</div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{agents.map(([i,n,r])=>
      <div key={n} className="galaxy-panel p-4"><div className="font-bold text-white">{i} {n}</div><div className="text-sm text-slate-300">{r}</div></div>)}</div>
    <button onClick={runAgents} className="rounded-full bg-fuchsia-600 px-5 py-2 font-bold text-white">▶ Run agent team (1 credit)</button>
    {msg&&<p className="text-sm text-cyan-200">{msg}</p>}{err&&<p className="text-sm text-red-300">{err}</p>}
    {run&&<div className="galaxy-panel space-y-2 p-4 text-sm text-slate-200">
      <h2 className="font-bold text-white">Agent team report</h2>
      <p>🔭 Top movers: {run.scout.top_movers.map((c:any)=>`${c.symbol} ${c.change_24h_pct?.toFixed(1)}%`).join(" · ")}</p>
      <p>📈 Signals: {run.analyst.signals.map((s:any)=>`${s.symbol}: ${s.signal} (${s.score})`).join(" · ")}</p>
      <p>🛡️ Risk: {run.risk.note} Cash {run.risk.cash_pct}%</p>
      <p>🧭 Allocation research: {run.planner.suggested_allocation_research.map((a:any)=>`${a.symbol} ${a.weight_pct}%`).join(" · ")} — not a recommendation.</p>
      <p>📰 {(run.sentiment.articles||[]).slice(0,3).map((a:any)=>a.title).join(" | ")||run.sentiment.note||"No headlines."}</p>
    </div>}
    <div className="galaxy-panel p-4"><h2 className="mb-3 font-bold text-white">Live market (CoinGecko){asOf?` · as of ${new Date(asOf).toLocaleTimeString()}`:""}</h2>
      <div className="space-y-2">{coins.map(c=><div key={c.symbol} className="flex flex-wrap items-center gap-3 border-b border-white/5 py-2 text-sm">
        <button onClick={()=>toggleWatch(c.symbol)} aria-pressed={watch.includes(c.symbol)} aria-label={`${watch.includes(c.symbol) ? "Remove" : "Add"} ${c.symbol} ${watch.includes(c.symbol) ? "from" : "to"} watchlist`}>{watch.includes(c.symbol)?"⭐":"☆"}</button>
        <b className="w-16 text-white">{c.symbol}</b><span className="w-28">{money(c.price_usd)}</span>
        <span className={(c.change_24h_pct||0)>=0?"text-emerald-300":"text-red-300"}>{c.change_24h_pct?.toFixed(2)}% 24h</span>
        <Spark data={c.sparkline}/></div>)}</div></div>
    <div className="galaxy-panel space-y-3 p-4"><h2 className="font-bold text-white">🤖 Trading Agent — paper trade at live price</h2>
      <div className="flex flex-wrap gap-2">
        <select value={sym} onChange={e=>setSym(e.target.value)} className="rounded bg-slate-900 p-2">{coins.map(c=><option key={c.symbol}>{c.symbol}</option>)}</select>
        <input value={amt} onChange={e=>setAmt(e.target.value)} type="number" className="w-32 rounded bg-slate-900 p-2" aria-label="USD amount (paper)"/>
        <button onClick={()=>trade("buy")} className="rounded-full bg-emerald-600 px-4 py-2 font-bold text-white">Paper Buy</button>
        <button onClick={()=>trade("sell")} className="rounded-full bg-red-600 px-4 py-2 font-bold text-white">Paper Sell</button>
        <input value={target} onChange={e=>setTarget(e.target.value)} type="number" placeholder="Alert above $" className="w-36 rounded bg-slate-900 p-2"/>
        <button onClick={addAlert} className="rounded-full bg-cyan-700 px-4 py-2 font-bold text-white">Set alert</button>
      </div>
      {alerts.map((a,i)=><p key={i} className="text-sm">{a.triggered?"🔔":"⏳"} {a.symbol} {a.direction} {money(a.target_usd)} (now {money(a.price_usd)})</p>)}
    </div>
    {port&&<div className="galaxy-panel space-y-2 p-4 text-sm text-slate-200">
      <h2 className="font-bold text-white">Paper portfolio (simulated)</h2>
      <p>Cash {money(port.cash_usd)} · Positions {money(port.positions_value_usd)} · Total {money(port.total_value_usd)} · P&amp;L {money(port.total_pnl_usd)}</p>
      {port.positions.map((p:any)=><p key={p.symbol}>{p.symbol}: {p.quantity} @ avg {money(p.avg_cost_usd)} → {money(p.value_usd)} (unrealized {money(p.unrealized_pnl_usd)}, realized {money(p.realized_pnl_usd)})</p>)}
      <h3 className="font-bold text-white">Trade history (paper)</h3>
      {port.trades.map((t:any,i:number)=><p key={i}>{t.side.toUpperCase()} {t.quantity} {t.symbol} @ {money(t.price_usd)} — simulated</p>)}
    </div>}
  </div>;
}
