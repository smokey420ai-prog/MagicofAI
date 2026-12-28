"use client";
import { useState } from "react";
import { v49World } from "@/lib/v49Rebuild";
export default function V49RebuildPanel({planet}:{planet:{id:string;name:string}}){
 const w=v49World(planet.id,planet.name);
 const [haptics,setHaptics]=useState(false);
 const buzz=()=>{if(haptics&&typeof navigator!=="undefined"&&"vibrate" in navigator)navigator.vibrate(30)};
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
  <h3>✨ Hologram avatar + volumetric HUD</h3>
  <p>Particle hologram avatar effect, floating volumetric HUD/UI panels in first-person, avatar AI assistant + companion controls (stick, buttons, voice, wrist phone, app screen). Realistic-animation throughout.</p>
  <h3>🪙 Coin loot + outfitter artifacts (original)</h3>
  <p>Family-safe coin loot drops on defeat — no real-money loss, credit rules unchanged. Outfitter shops with original artifacts: Chrono Cube (time-rewind), Radiant Orb (holy-light burst), Nova Seed (planet-scale spectacle) — renamed/redesigned, no licensed skins, weapons or cameos.</p>
  <h3>🌙 Three Hidden Moons challenges (original)</h3>
  <p>Comet race challenge · Starlight hotel mystery · Retro arcade secret — clues only, locations never revealed, no pay-to-win.</p>
  <h3>👑 Battle Royale planet</h3>
  <p>Magic Royale: sky-drop, glider, harvest, build or Zero-Build, Nebula Storm, rarity loot, knock/revive, ranked — original feeling, labelled bots, human lobby.</p>
  <button type="button" aria-pressed={haptics} onClick={()=>{setHaptics(!haptics);buzz()}} style={{minHeight:44,borderRadius:12,padding:"8px 14px"}}>📳 Haptic feedback {haptics?"on":"off"} (opt-in)</button>
  <h3>🎮 Stylized VR worlds + sector zones</h3>
  <p>Stylized video-game aesthetic, enlarged expressive avatar eyes, digital-glow skin, massive crowds with LOD, voxel/hologram blue-particle materialize, genre-blending environments. Sector cube zones with custom physics/rules: magic, tech, social-school no-PvP safe hubs. Cross-world inventory, artifacts and vehicles carry with you. Teleport, fuel and skins use existing credits — pricing unchanged. Optional hardcore permadeath mode only; default family-safe respawn, never lose paid credits, creations or subscription.</p>
  <h3>🛠️ Build, submit, create</h3>
  <p>Quests and missions, builder/creator submissions, things you can build in home galaxy and World Maker, studios on every planet. Tell your AI assistant avatar or agent companion to build or edit on command — cost shown first, credits success-only, owner James 0, moderation and 90/10 creator split preserved.</p>
  <h3>☁️ Up to 4 TB cloud, light phone</h3>
  <p>Everything in the cloud with a up to 4 TB logical capacity target, generated/streamed/sharded, generated and streamed on demand; phone install stays small with a capped cache. Honest label: current free quotas are far below 4 TB and object storage is key-pending, no paid storage.</p>
  <h3>🔍 Headset sharpness + textures</h3>
  <p>WebXR/headset detection with render-scale and super-sampling where supported (targeting high per-eye resolution such as 1832×1920-class headsets), texture detail layers and material grain, center sweet-spot calibration guide, sharpness settings, adaptive FPS. Honest label: phone/computer has no Fresnel lens — lens sharpness applies only in a real headset.</p>
  <h3>⚙️ Menu VR quality — HD+ profiles</h3>
  <p>Render resolution up to 200% with sharpening, texture sizes, CPU levels, 90/120 Hz where your display supports it, brightness and black levels, IPD lens-spacing guide, PCVR streaming guidance, battery-saver-off tip for best quality. Headset-class quality target for phone and computer, no Developer Mode or sideloading, CPU-first with no GPU requirement, honest device limits.</p>
  <p>Studios district, mini theater, Royale, menu playlists, wrist phone, app screen and controls reconnected through your AI assistant avatar + agent companion. Adaptive HD/4K where measured; browser CPU VR-feeling, not headset/photoreal.</p>
 </section>;
}
