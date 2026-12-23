"use client";
/* Fifty Ships fleet (Dec 23, 2026 — James: "Make 50 ships that they
 * can buy with credits or they can make their own one for a lower
 * amount of credits but I get all shipped for free or I can make my
 * own for free").
 * - 50 original prebuilt ships, 5 classes × 10, credit prices by class
 *   (Scout 25 / Cruiser 50 / Royal 100 / Legend 175 / Mythic 250 base;
 *   tier discounts apply server-side, owner 0). Success-only charge,
 *   idempotent per ship — re-tapping never double-charges.
 * - Build your own in the Shipyard below for 10 credits — lower than
 *   the cheapest prebuilt (25). Owner: all 50 free + build free.
 * - Cosmetics/rooms/convenience only, no pay-to-win stats. Original
 *   archetype designs/names — no exact movie ship designs or names. */
import { useEffect, useMemo, useState } from "react";
import Card from "@/components/Card";
import { godPost } from "@/lib/god";
import { useIsOwner } from "@/lib/useIsOwner";

export const BUILD_OWN_CREDITS = 10;
const CLASSES = [
  { kind: "ship_scout", label: "Scout", price: 25, rooms: "Bridge + bunk", effect: "Comet trail" },
  { kind: "ship_cruiser", label: "Cruiser", price: 50, rooms: "Bridge + lounge + workshop", effect: "Aurora wake" },
  { kind: "ship_royal", label: "Royal", price: 100, rooms: "Bridge + lounge + garden dome", effect: "Golden halo rings" },
  { kind: "ship_legend", label: "Legend", price: 175, rooms: "Bridge + trophy wall + companion quarters", effect: "Crystal prism flare" },
  { kind: "ship_mythic", label: "Mythic", price: 250, rooms: "Full palace deck + music cabin + observatory", effect: "Living nebula aura" },
] as const;
const NAME_A = ["Moonberry", "Starhaven", "Nebula", "Comet", "Aurora", "Crystal", "Ember", "Tidepool", "Thornwood", "Lantern"];
const NAME_B = ["Voyager", "Wanderer", "Dancer", "Keeper", "Runner", "Singer", "Guardian", "Drifter", "Herald", "Dreamer"];
const HULLS = ["Saucer Disc", "Arrow Fighter", "Ring Ship", "Cathedral Cruiser", "Crystal Shard", "Dragon-Wing", "Organic Seed", "Steampunk Brass", "Neon Racer", "Royal Yacht", "Explorer Frigate", "Colony Ark"];
const COLORS = ["#7c3aed", "#0ea5e9", "#f59e0b", "#ec4899", "#10b981", "#f43f5e", "#6366f1", "#14b8a6", "#eab308", "#a855f7"];

export interface FleetShip {
  id: string; name: string; cls: (typeof CLASSES)[number];
  hull: string; color: string; glow: string; speed: number; cargo: number; wonder: number;
}
export const FLEET_50: FleetShip[] = CLASSES.flatMap((cls, ci) =>
  NAME_A.map((a, i) => ({
    id: `fleet-${ci * 10 + i + 1}`,
    name: `${a} ${NAME_B[(i + ci * 3) % NAME_B.length]}`,
    cls,
    hull: HULLS[(i * 5 + ci * 7) % HULLS.length],
    color: COLORS[(i + ci * 3) % COLORS.length],
    glow: COLORS[(i * 3 + ci + 4) % COLORS.length],
    speed: 40 + ci * 12 + ((i * 7) % 18),
    cargo: 30 + ci * 14 + ((i * 5) % 16),
    wonder: 50 + ci * 11 + ((i * 9) % 20),
  })));

function ShipGlyph({ ship }: { ship: FleetShip }) {
  const saucer = ship.hull.includes("Saucer");
  const ring = ship.hull.includes("Ring");
  return (
    <svg viewBox="0 0 200 110" className="w-full" role="img" aria-label={`${ship.name}, ${ship.hull} spaceship`}>
      <defs>
        <radialGradient id={`g-${ship.id}`} cx="50%" cy="40%">
          <stop offset="0%" stopColor={ship.glow} stopOpacity=".8" />
          <stop offset="100%" stopColor={ship.glow} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="100" cy="58" rx="88" ry="44" fill={`url(#g-${ship.id})`} />
      {ring && <ellipse cx="100" cy="58" rx="76" ry="20" fill="none" stroke={ship.glow} strokeWidth="5" opacity=".85" />}
      {saucer ? (
        <>
          <ellipse cx="100" cy="66" rx="72" ry="18" fill={ship.color} />
          <path d="M62 62 Q100 22 138 62 Z" fill={ship.glow} opacity=".9" />
        </>
      ) : (
        <>
          <path d="M18 72 Q100 18 184 58 Q120 84 44 84 Z" fill={ship.color} />
          <path d="M52 84 L20 100 L78 88 Z M148 82 L182 98 L124 88 Z" fill={ship.glow} opacity=".85" />
          <circle cx="118" cy="54" r="11" fill="#e0f2fe" opacity=".95" />
        </>
      )}
      <circle cx="70" cy="72" r="3.5" fill="#fff" /><circle cx="100" cy="76" r="3.5" fill="#fff" /><circle cx="130" cy="72" r="3.5" fill="#fff" />
    </svg>
  );
}

export default function ShipFleetClient() {
  const isOwner = useIsOwner();
  const [owned, setOwned] = useState<string[]>([]);
  const [filter, setFilter] = useState("All");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [buildUnlocked, setBuildUnlocked] = useState(false);

  useEffect(() => {
    try {
      setOwned(JSON.parse(localStorage.getItem("magic-fleet-owned") || "[]"));
      setBuildUnlocked(localStorage.getItem("magic-shipyard-unlocked") === "1");
    } catch { /* ignore */ }
  }, []);
  const ships = useMemo(() => filter === "All" ? FLEET_50 : FLEET_50.filter((s) => s.cls.label === filter), [filter]);
  const owns = (id: string) => isOwner || owned.includes(id);

  const buy = async (ship: FleetShip) => {
    if (owns(ship.id)) { setMsg(`🛸 ${ship.name} is already in your garage${isOwner ? " — owner: all 50 ships free" : ""}. Board it in the Shipyard flight deck below.`); return; }
    setBusy(ship.id); setMsg("");
    const r = await godPost<{ ok: boolean; credits_charged: number; owner_free?: boolean }>(
      "tools/ship/charge",
      { kind: ship.cls.kind, ship_id: ship.id, idempotency_key: `ship-buy:${ship.id}` }, true);
    setBusy("");
    if (!r.data) { setMsg(`${r.error || "Could not complete the purchase — sign in / check credit balance, then retry."} Nothing was charged.`); return; }
    const next = Array.from(new Set([...owned, ship.id]));
    setOwned(next);
    try { localStorage.setItem("magic-fleet-owned", JSON.stringify(next)); } catch { /* ignore */ }
    setMsg(`🎉 ${ship.name} (${ship.cls.label}) is yours — ${r.data.credits_charged} credits charged. Fly it to any planet your subscription explores; revisits free.`);
  };

  const buildOwn = async () => {
    if (isOwner || buildUnlocked) {
      document.getElementById("shipyard")?.scrollIntoView({ behavior: "smooth" });
      setMsg(isOwner ? "👑 Owner: build your own free — the Shipyard below is yours, unlimited ships." : "🛠️ Shipyard unlocked — build below; saving designs to your garage is included.");
      return;
    }
    setBusy("build"); setMsg("");
    const r = await godPost<{ ok: boolean; credits_charged: number }>(
      "tools/ship/charge",
      { kind: "ship_build_own", ship_id: "custom-shipyard", idempotency_key: "ship-build-own:unlock" }, true);
    setBusy("");
    if (!r.data) { setMsg(`${r.error || "Could not unlock the Shipyard — sign in / check credit balance."} Nothing was charged.`); return; }
    setBuildUnlocked(true);
    try { localStorage.setItem("magic-shipyard-unlocked", "1"); } catch { /* ignore */ }
    setMsg(`🛠️ Shipyard unlocked for ${r.data.credits_charged} credits — cheaper than any prebuilt ship. Build below and save designs to your garage.`);
    document.getElementById("shipyard")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <Card title="🚀 Fifty Ships Fleet — buy with credits, or build your own for less">
      <p className="text-sm text-slate-300">
        50 original prebuilt ships in 5 classes. Buy one with credits (higher tiers pay less,
        charged only on success, never double-charged), or unlock the Shipyard and{" "}
        <b className="text-white">build your own for {BUILD_OWN_CREDITS} credits — less than the cheapest prebuilt (25)</b>.
        {isOwner
          ? " 👑 Owner: all 50 ships are free and building your own is free, unlimited garage."
          : " Ships are cosmetics, rooms and convenience — never pay-to-win. Fly to any planet your subscription explores."}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => void buildOwn()} disabled={busy === "build"}
          className="btn-primary min-h-[48px] px-4 text-sm font-bold disabled:opacity-50">
          🛠️ {isOwner ? "Build your own — FREE (owner)" : buildUnlocked ? "Open my Shipyard (unlocked)" : `Build your own — ${BUILD_OWN_CREDITS} credits`}
        </button>
        {["All", ...CLASSES.map((c) => c.label)].map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}
            className={`min-h-[48px] rounded-full px-3 text-xs font-bold ${filter === f ? "bg-violet-500 text-white" : "bg-white/10 text-white hover:bg-white/20"}`}>
            {f}{f !== "All" ? ` · ${CLASSES.find((c) => c.label === f)?.price}cr` : " · 50"}
          </button>
        ))}
        <span className="self-center text-xs font-bold text-violet-200">
          {isOwner ? "👑 50/50 owned (owner free)" : `${owned.length}/50 owned`}
        </span>
      </div>
      {msg && <p className="mt-2 text-sm font-semibold text-amber-100" aria-live="polite">{msg}</p>}
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Fifty prebuilt spaceships">
        {ships.map((ship) => (
          <li key={ship.id} className="rounded-3xl border border-white/10 bg-black/40 p-3">
            <ShipGlyph ship={ship} />
            <p className="mt-1 text-sm font-black text-white">{ship.name}</p>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-violet-300">
              {ship.cls.label} class · {ship.hull}
            </p>
            <p className="mt-1 text-xs text-slate-300">{ship.cls.rooms} · {ship.cls.effect}</p>
            <p className="mt-1 text-[11px] text-slate-400">
              Speed {ship.speed} · Cargo {ship.cargo} · Wonder {ship.wonder} (cosmetic class stats)
            </p>
            <button type="button" onClick={() => void buy(ship)} disabled={busy === ship.id}
              aria-label={owns(ship.id) ? `${ship.name} owned` : `Buy ${ship.name} for ${ship.cls.price} credits`}
              className={`mt-2 min-h-[48px] w-full rounded-xl px-3 text-sm font-bold disabled:opacity-50 ${owns(ship.id) ? "bg-emerald-500/20 text-emerald-100" : "btn-primary"}`}>
              {busy === ship.id ? "Docking…" : owns(ship.id)
                ? `✓ In your garage${isOwner ? " (owner free)" : ""}`
                : `Buy for ${ship.cls.price} credits`}
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[11px] text-slate-400">
        Original Magic of AI Multiverse archetype designs and names — inspired by general sci-fi ship vibes,
        never exact movie ships. Sell your own designs in the creator marketplace at 90/10.
        Credit packs refill credits; planet allowance comes from your subscription.
      </p>
    </Card>
  );
}
