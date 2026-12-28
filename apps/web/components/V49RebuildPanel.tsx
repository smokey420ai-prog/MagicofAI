"use client";
import { v49World } from "@/lib/v49Rebuild";
export default function V49RebuildPanel({planet}:{planet:{id:string;name:string}}){
 const w=v49World(planet.id,planet.name);
 return <section aria-label="v49 rebuilt VR world" className="epic-card v49-shell" style={{borderRadius:24,padding:20,overflow:"hidden"}}>
  <div className="cinematic-letterbox" role="img" aria-label={`${planet.name}: ${w.biome} under ${w.sky}, first-person VR view`} style={{borderRadius:18,minHeight:260,position:"relative",background:`linear-gradient(160deg,hsl(${w.hue} 85% 72%),hsl(${w.hue2} 80% 45%) 55%,#141033)`}}>
   <div aria-hidden style={{position:"absolute",inset:0,background:"radial-gradient(circle at 78% 22%,rgba(255,240,200,.95),transparent 18%),radial-gradient(circle at 20% 80%,rgba(120,220,255,.5),transparent 30%)"}}/>
   <div aria-hidden style={{position:"absolute",left:"6%",bottom:"18%",fontSize:54}}>🏝️💧✨</div>
   <div aria-hidden style={{position:"absolute",right:"8%",bottom:"14%",fontSize:64}}>🦸‍♀️⚡</div>
   <div aria-hidden style={{position:"absolute",left:"42%",bottom:"10%",fontSize:44}}>🌑✨</div>
   <p style={{position:"absolute",left:16,bottom:12,color:"#fff",fontWeight:700,textShadow:"0 2px 12px #000"}}>👁️ First-person VR · {w.biome} · {w.sky}</p>
  </div>
  <h2>🌌 v49 Rebuilt VR World — {planet.name}</h2>
  <p>Whole shell rebuilt from scratch in dreamy cinematic realistic-animation 2D: {w.hero} vs {w.foe} dissolving into sparkles, floating islands, waterfalls, spires, god-rays. Every planet different, same graphics/detail quality. Preview free; actions credits success-only, owner James 0.</p>
  <h3>Cast — movable, human-like, living faces</h3>
  <ul>{w.cast.map(c=><li key={c.role}>{c.role}: {c.look} · {c.expr} · breathe/blink/lip-sync/poses</li>)}</ul>
  <h3>Quests &amp; missions — this planet&apos;s own story</h3>
  <ul>{w.missions.map(m=><li key={m.kind}>{m.kind}: {m.goal} · reward + checkpoint</li>)}</ul>
  <h3>Micro-detail</h3><p>{w.detail.join(" · ")}</p>
  <h3>Reconnected systems</h3><p>{w.systems.join(" · ")}</p>
  <p>Studios district, mini theater, Royale, menu playlists, wrist phone, app screen and controls reconnected through your AI assistant avatar + agent companion. Adaptive HD/4K where measured; browser CPU VR-feeling, not headset/photoreal.</p>
 </section>;
}
