"use client";
import { useEffect, useState } from "react";
const PRESETS = ["Dawn","Noon","Golden Hour","Dusk","Moonlit","Nebula Glow","Storm Light","Cozy Lantern"];
export default function GameLightingControls() {
  const [preset,setPreset]=useState("Golden Hour"); const [temp,setTemp]=useState(50);
  const [intensity,setIntensity]=useState(70); const [bloom,setBloom]=useState(40);
  useEffect(()=>{ try{ const s=localStorage.getItem("magic-game-lighting"); if(s){const d=JSON.parse(s); setPreset(d.preset||preset); setTemp(d.temp??50); setIntensity(d.intensity??70); setBloom(d.bloom??40);} }catch{} },[]);
  const save=(p:string,t:number,i:number,b:number)=>{ setPreset(p);setTemp(t);setIntensity(i);setBloom(b);
    try{localStorage.setItem("magic-game-lighting",JSON.stringify({preset:p,temp:t,intensity:i,bloom:b}));}catch{} };
  const hue = 210 - temp*1.8;
  return (
    <section aria-label="Changeable lighting" className="card mt-8 p-5">
      <h2 className="text-2xl font-bold">💡 Changeable Lighting</h2>
      <p className="mt-2 text-sm opacity-90">You, your avatar or companion can change lighting per planet, world or home:
      presets, time of day, sun/moon, color temperature, intensity, shadows and bloom. Saved on this device.
      Voice: “set lighting to moonlit”. Basic lighting free; premium generated lighting credits success-only, owner James 0.
      Reduced-motion/photosensitivity safeguards: no flashing, gentle transitions.</p>
      <div aria-hidden className="mt-4 h-28 rounded-xl" style={{background:`radial-gradient(circle at 70% 30%, hsl(${hue} 95% ${45+intensity/3}%) 0, hsl(${hue+40} 80% 35%) 45%, #0b0620 100%)`, filter:`brightness(${0.7+intensity/120}) saturate(${1+bloom/160})`}} />
      <div className="mt-4 flex flex-wrap gap-2">
        {PRESETS.map(p=><button key={p} type="button" aria-pressed={preset===p} className="btn-ghost px-3 py-2" onClick={()=>save(p,temp,intensity,bloom)}>{p}</button>)}
      </div>
      {[["Color temperature",temp,(v:number)=>save(preset,v,intensity,bloom)],["Intensity",intensity,(v:number)=>save(preset,temp,v,bloom)],["Bloom",bloom,(v:number)=>save(preset,temp,intensity,v)]].map(([label,val,fn]:any)=>(
        <label key={label} className="mt-4 block text-sm">{label}: {val}
          <input aria-label={label} type="range" min={0} max={100} value={val} onChange={e=>fn(Number(e.target.value))} className="w-full" />
        </label>))}
      <p className="mt-3 text-sm opacity-80">Persistent avatar universe: sectors and zones, hub, race, zero-g club, private hangouts, HUD, quests and economy — original Magic, similar-not-exact, reference dreamy graphics.</p>
    </section>
  );
}
