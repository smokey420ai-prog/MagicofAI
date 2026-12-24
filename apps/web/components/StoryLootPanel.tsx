"use client";
/* StoryLootPanel (v36, Dec 24, 2026). Story loot on every planet:
 * weapons, powers, special skills and items earned through main
 * chapters, side quests, citizen mini-quests, exploration,
 * boss/rival arcs and mini-games — for avatar OR companion.
 * Pickup/equip/learn from earned loot is free (anti-farm: each
 * planet item claims once into the on-device inventory, repeats
 * show owned); crafting/upgrading costs 1 credit via server
 * receipt shown first, success-only, owner free. No gambling,
 * no paid loot boxes, no pay-to-win. */
import { useEffect, useMemo, useState } from "react";
import Card from "@/components/Card";
import {
  planetLootTable, LOOT_CREDITS_NOTE, LOOT_INVENTORY_KEY,
  type InventoryEntry, type LootItem,
} from "@/lib/storyLootV36";
import { chargeLocalTool, localChargeNote } from "@/lib/localToolCharge";
import { claimLootOnServer } from "@/lib/serverSyncV41";

/* v41: item ids the server has validated (claim-once). Anything not
 * in this set is honestly labelled on-device only. */
const SERVER_VALIDATED_KEY = "moa-loot-server-validated-v41";
function loadValidated(): Set<string> {
  try {
    return new Set(JSON.parse(
      localStorage.getItem(SERVER_VALIDATED_KEY) ?? "[]") as string[]);
  } catch { return new Set(); }
}

function loadInventory(): InventoryEntry[] {
  try {
    return JSON.parse(localStorage.getItem(LOOT_INVENTORY_KEY) ?? "[]") as InventoryEntry[];
  } catch { return []; }
}

export default function StoryLootPanel({ planet }: {
  planet: { id: string; name?: string; genre?: string; subcollection?: string };
}) {
  const loot = useMemo(() => planetLootTable(planet), [planet]);
  const [inv, setInv] = useState<InventoryEntry[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [validated, setValidated] = useState<Set<string>>(new Set());
  useEffect(() => { setInv(loadInventory()); setValidated(loadValidated()); }, []);
  const owned = new Set(inv.map((e) => e.itemId));

  function persist(next: InventoryEntry[]) {
    setInv(next);
    try { localStorage.setItem(LOOT_INVENTORY_KEY, JSON.stringify(next.slice(-400))); }
    catch { /* storage full/blocked: keep in-memory */ }
  }
  async function claim(item: LootItem, to: "avatar" | "companion") {
    if (owned.has(item.id)) {
      setMsg(`Already in your collection — repeats diminish, no farming. Equip it from your inventory below.${validated.has(item.id) ? " Server-validated claim-once ✓." : " On-device record only (not server-validated yet)."}`);
      return;
    }
    /* On-device first (earned pickup is free, never blocked), then
     * server claim-once validation; offline/404 keeps the honest
     * on-device label. */
    persist([...inv, {
      itemId: item.id, name: item.name, icon: item.icon,
      category: item.category, rarityLabel: item.rarityLabel,
      planetId: planet.id, planetName: planet.name ?? planet.id,
      equippedTo: to, claimedAt: new Date().toISOString(),
    }]);
    const base = `${item.icon} ${item.name} (${item.rarityLabel}) picked up for your ${to}! Free — earned through the ${item.source}. ${item.bound ? "Account-bound power/skill." : item.tradableUnique ? "Designated unique: tradable one-of-one in the marketplace (creator 90% / James 10%)." : ""}`;
    setMsg(`${base} Recording claim…`);
    const result = await claimLootOnServer({
      planetId: planet.id, planetName: planet.name,
      itemId: item.id, itemName: item.name, category: item.category,
      rarityLabel: item.rarityLabel, equippedTo: to,
    });
    if (result.status !== "on-device") {
      setValidated((prev) => {
        const next = new Set(prev); next.add(item.id);
        try {
          localStorage.setItem(SERVER_VALIDATED_KEY,
            JSON.stringify(Array.from(next).slice(-400)));
        } catch { /* in-memory badge still shows this session */ }
        return next;
      });
    }
    setMsg(`${base} ${result.note}`);
  }
  function equip(itemId: string, to: "avatar" | "companion" | "stored") {
    persist(inv.map((e) => e.itemId === itemId ? { ...e, equippedTo: to } : e));
    setMsg(`Equipped to ${to}. Free — earned loot never costs credits to use.`);
  }
  async function upgrade(item: LootItem) {
    setBusy(true);
    const receipt = await chargeLocalTool("loot-upgrade");
    setBusy(false);
    if (!receipt.ok) { setMsg(receipt.error); return; }
    setMsg(`✨ ${item.name} upgraded with ${planet.name ?? "planet"} materials — glow, trim and story effect enhanced (cosmetic/convenience, no pay-to-win stats). ${localChargeNote(receipt.creditsCharged)}`);
  }

  return (
    <Card title="🎁 Story loot — weapons, powers, special skills & items"
      sub={`Play the main story, side quests, citizen mini-quests, exploration, boss/rival arcs and mini-games on ${planet.name ?? "this planet"} to earn these for your avatar or companion. Rarity shown honestly; story rewards guaranteed.`}>
      <ul className="grid gap-3 sm:grid-cols-2">
        {loot.map((item) => (
          <li key={item.id}
            className="rounded-2xl border bg-white/5 p-3"
            style={{ borderColor: `${item.rarityColor}66` }}>
            <p className="text-sm font-bold text-white">
              <span aria-hidden>{item.icon}</span> {item.name}
            </p>
            <p className="text-xs font-semibold" style={{ color: item.rarityColor }}>
              {item.rarityLabel} · {item.category} · for {item.forWho} · power {item.powerLevel}
              {item.bound ? " · account-bound" : item.tradableUnique ? " · unique tradable" : ""}
            </p>
            <p className="mt-1 text-xs text-slate-300">
              Source: {item.source}. {item.effect} {item.lore}
            </p>
            <p className="mt-1 text-xs italic text-slate-400">{item.pickupLine}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {owned.has(item.id) ? (
                <span className="rounded-full bg-emerald-500/20 px-3 py-1.5 text-xs font-bold text-emerald-100">
                  ✓ In your collection · {validated.has(item.id)
                    ? "server-validated claim-once"
                    : "on-device only (not server-validated yet)"}
                </span>
              ) : (<>
                <button type="button" onClick={() => void claim(item, "avatar")}
                  className="btn-primary min-h-[44px] px-3 py-1.5 text-xs">
                  🎒 Pick up for avatar · free
                </button>
                <button type="button" onClick={() => void claim(item, "companion")}
                  className="min-h-[44px] rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white ring-1 ring-white/25">
                  🐾 Companion fetch · free
                </button>
              </>)}
              <button type="button" disabled={busy}
                onClick={() => void upgrade(item)}
                className="min-h-[44px] rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white ring-1 ring-white/25 disabled:opacity-60">
                ✨ Craft/upgrade · 1 credit
              </button>
            </div>
          </li>
        ))}
      </ul>
      {msg && <p role="status" className="mt-3 text-sm text-indigo-100">{msg}</p>}
      <details className="mt-3 rounded-xl bg-white/5 px-3 py-2 text-sm text-slate-300">
        <summary className="min-h-[44px] cursor-pointer font-semibold text-white">
          🎒 Your story-loot inventory ({inv.length}) — avatar &amp; companion loadouts
        </summary>
        {inv.length === 0 ? (
          <p className="py-2 text-xs">Nothing claimed yet — pick up loot above or finish a quest chapter. Claims save on this device first, then validate claim-once on the server when reachable; anything marked 📱 on-device only is not server-validated yet.</p>
        ) : (
          <ul className="space-y-1.5 py-2">
            {inv.slice(-30).reverse().map((e) => (
              <li key={e.itemId} className="flex flex-wrap items-center gap-2 text-xs">
                <span aria-hidden>{e.icon}</span>
                <span className="min-w-0 flex-1">
                  <b className="text-white">{e.name}</b> · {e.rarityLabel} {e.category}
                  {" "}· from {e.planetName} · equipped: {e.equippedTo}
                  {" "}· {validated.has(e.itemId)
                    ? "✓ server-validated"
                    : "📱 on-device only"}
                </span>
                {(["avatar", "companion", "stored"] as const).map((to) => (
                  <button key={to} type="button" onClick={() => equip(e.itemId, to)}
                    className="min-h-[36px] rounded-full bg-white/10 px-2.5 py-1 font-semibold text-white ring-1 ring-white/20">
                    {to}
                  </button>
                ))}
              </li>
            ))}
          </ul>
        )}
      </details>
      <p className="mt-3 text-xs text-slate-400">{LOOT_CREDITS_NOTE}</p>
    </Card>
  );
}
