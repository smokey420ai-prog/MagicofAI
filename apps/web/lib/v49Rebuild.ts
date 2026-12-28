/* v49 complete rebuild: seeded VR world/character/quest engine.
   Reference grammar (similar-not-exact): dreamy cinematic fantasy,
   pastel nebula/sunset god-rays, floating islands/waterfalls/spires,
   glowing sparkle detail, caped heroes, shadow creatures dissolving
   into sparkles. Original Magic designs only. */
export function v49Seed(s:string){let h=2166136261;for(const c of s){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return()=>{h=Math.imul(h^h>>>15,2246822507);h^=h>>>13;return(h>>>0)/4294967296}}
const pick=(rnd:()=>number,a:string[])=>a[Math.floor(rnd()*a.length)];
export function v49World(id:string,name:string){
 const rnd=v49Seed(id+name);
 const biomes=["floating-island falls","nebula spire city","sunset crystal coast","aurora forest kingdom","desert star oasis","moonlit harbor","volcano garden","sky-whale reef"];
 const skies=["pastel nebula dawn","golden god-ray sunset","violet aurora night","rose comet dusk","teal moonrise"];
 const heroes=["caped star-knight","sparkle elf ranger","crystal mage","sky-pirate captain","robot guardian","dragonkin scout"];
 const foes=["shadow wisp","mist serpent","void golem","thorn wraith"];
 const quests=["main story mission","side quest","citizen mini-quest","faction mission","exploration quest","daily mission","weekly mission","companion mission"];
 return {biome:pick(rnd,biomes),sky:pick(rnd,skies),hero:pick(rnd,heroes),foe:pick(rnd,foes),
 hue:Math.floor(rnd()*360),hue2:Math.floor(rnd()*360),
 cast:Array.from({length:6},(_,i)=>({role:["avatar guide","companion","villager","citizen","keeper","merchant"][i],look:pick(rnd,heroes),expr:pick(rnd,["joy","wonder","determined","calm","brave","curious"])})),
 missions:quests.map(q=>({kind:q,goal:pick(rnd,["restore the falls","light the spires","befriend the shadow","guard the theater","map the islands","forge a star emblem","rescue the sky-whale","open the studio district"])})),
 detail:Array.from({length:8},()=>pick(rnd,["glowing runes","embroidered capes","lit windows","waterfall mist","sparkle jewelry","painted stone texture","floating lanterns","crystal reflections","signage glyphs","god-ray bands"])),
 systems:["AI servers (cloud serverless)","AI databases (15 logical stores)","AI systems (96 cores / 4 motherboards)","AI support agent (avatar + companion)","apps/tools/skills reconnected via app screen"]};
}
