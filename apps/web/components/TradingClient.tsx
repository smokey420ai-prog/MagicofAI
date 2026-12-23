"use client";

/**
 * Trading Intelligence — research + paper trading ONLY (V4 §§20, 46).
 * Read-only market data from CoinGecko's free public API (no key),
 * every quote labelled with source + timestamp + delayed-vs-real-time.
 * Paper portfolio lives in localStorage and is clearly simulated:
 * fills are simulated fills, balances are simulated balances.
 * There is NO live-order UI by design, and no endpoint here can
 * place or imply a live order.
 */

import { useEffect, useMemo, useState } from "react";
import { loadLocal, saveLocal } from "@/lib/god";

interface Quote { id: string; symbol: string; name: string; price: number; change24h: number; }

interface PaperFill {
  id: string; symbol: string; side: "buy" | "sell"; qty: number; price: number; at: string; simulated: true;
}

const COINS = [
  { id: "bitcoin", symbol: "BTC", name: "Bitcoin" },
  { id: "ethereum", symbol: "ETH", name: "Ethereum" },
  { id: "solana", symbol: "SOL", name: "Solana" },
];

export default function TradingClient() {
  const [quotes, setQuotes] = useState<Quote[] | null>(null);
  const [quoteAt, setQuoteAt] = useState<string | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [balance, setBalance] = useState(10000);
  const [fills, setFills] = useState<PaperFill[]>([]);
  const [holdings, setHoldings] = useState<Record<string, number>>({});
  const [selected, setSelected] = useState("bitcoin");
  const [qty, setQty] = useState("0.01");
  const [killSwitch, setKillSwitch] = useState(false);

  useEffect(() => {
    setBalance(loadLocal<number>("trading.paper_balance", 10000));
    setFills(loadLocal<PaperFill[]>("trading.paper_fills", []));
    setHoldings(loadLocal<Record<string, number>>("trading.holdings", {}));
    setKillSwitch(loadLocal<boolean>("trading.kill_switch", false));
    fetchQuotes();
  }, []);

  async function fetchQuotes() {
    try {
      const res = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana&vs_currencies=usd&include_24hr_change=true");
      if (!res.ok) throw new Error(`CoinGecko ${res.status}`);
      const d = await res.json() as Record<string, { usd: number; usd_24h_change?: number }>;
      setQuotes(COINS.map((c) => ({ ...c, price: d[c.id]?.usd ?? 0, change24h: d[c.id]?.usd_24h_change ?? 0 })));
      setQuoteAt(new Date().toISOString());
      setQuoteError(null);
    } catch (e) {
      setQuoteError(e instanceof Error ? e.message : "Market data unreachable");
    }
  }

  const selectedQuote = quotes?.find((q) => q.id === selected);
  const portfolioValue = useMemo(() => {
    if (!quotes) return null;
    let v = balance;
    for (const [id, q] of Object.entries(holdings)) {
      const quote = quotes.find((x) => x.id === id);
      if (quote) v += q * quote.price;
    }
    return v;
  }, [quotes, balance, holdings]);

  function trade(side: "buy" | "sell") {
    if (!selectedQuote || killSwitch) return;
    const n = Number(qty);
    if (!n || n <= 0) return;
    const cost = n * selectedQuote.price;
    if (side === "buy" && cost > balance) return;
    if (side === "sell" && (holdings[selected] ?? 0) < n) return;
    const fill: PaperFill = { id: `fill_${Date.now().toString(36)}`, symbol: selectedQuote.symbol, side, qty: n, price: selectedQuote.price, at: new Date().toISOString(), simulated: true };
    const nb = side === "buy" ? balance - cost : balance + cost;
    const nh = { ...holdings, [selected]: (holdings[selected] ?? 0) + (side === "buy" ? n : -n) };
    setBalance(nb); setHoldings(nh); setFills([fill, ...fills]);
    saveLocal("trading.paper_balance", nb);
    saveLocal("trading.holdings", nh);
    saveLocal("trading.paper_fills", [fill, ...fills]);
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-amber-400/30 bg-amber-400/[0.07] p-4">
        <p className="text-sm font-semibold text-amber-200">⚠️ Research + paper trading only — no real money, no live orders</p>
        <p className="mt-1 text-sm text-slate-300">
          Model outputs are research, not guaranteed predictions. Magic of AI Multiverse is not an investment
          adviser. Live trading (if ever enabled) needs a separate owner opt-in, a supported exchange
          API, trade-only keys with withdrawals disabled, position/risk limits and a kill switch.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button className={`btn-ghost min-h-[48px] ${killSwitch ? "!border-red-400/50 !bg-red-400/10 !text-red-300" : ""}`} onClick={() => { const v = !killSwitch; setKillSwitch(v); saveLocal("trading.kill_switch", v); }}>
          {killSwitch ? "🛑 Kill switch ON — paper trading halted" : "Kill switch: off (tap to halt paper trading)"}
        </button>
        <button className="btn-ghost min-h-[48px]" onClick={fetchQuotes}>↻ Refresh market data</button>
      </div>

      {/* Market data */}
      <section>
        <h2 className="text-lg font-bold text-white">Market data (read-only)</h2>
        {quoteError && <p className="mt-2 rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-2.5 text-sm text-red-200">Market data unavailable: {quoteError}. No prices are shown rather than invented ones.</p>}
        {quoteAt && <p className="mt-1 text-xs text-slate-500">Source: CoinGecko public API · retrieved {new Date(quoteAt).toLocaleString()} · delayed / indicative — not real-time exchange data.</p>}
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {COINS.map((c) => {
            const q = quotes?.find((x) => x.id === c.id);
            return (
              <button key={c.id} type="button" onClick={() => setSelected(c.id)} className={`galaxy-panel p-4 text-left ${selected === c.id ? "ring-2 ring-fuchsia-400/60" : ""}`}>
                <p className="font-semibold text-white">{c.name} ({c.symbol})</p>
                {q ? (
                  <>
                    <p className="mt-1 text-xl font-bold text-white">${q.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}</p>
                    <p className={`text-sm ${q.change24h >= 0 ? "text-emerald-300" : "text-red-300"}`}>{q.change24h >= 0 ? "+" : ""}{q.change24h.toFixed(2)}% / 24h</p>
                  </>
                ) : <p className="mt-1 text-sm text-slate-400">Price unavailable — no figure invented.</p>}
              </button>
            );
          })}
        </div>
      </section>

      {/* Paper portfolio */}
      <section className="galaxy-panel p-5">
        <h2 className="text-lg font-bold text-white">Paper portfolio — simulated</h2>
        <p className="mt-1 text-sm text-slate-400">Simulated balance: <b className="text-white">${balance.toLocaleString(undefined, { maximumFractionDigits: 2 })}</b> (simulated USD — not real money). {portfolioValue !== null && <>Total simulated value: <b className="text-white">${portfolioValue.toLocaleString(undefined, { maximumFractionDigits: 2 })}</b>.</>}</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {COINS.map((c) => (
            <div key={c.id} className="rounded-xl bg-black/30 p-3">
              <p className="text-xs text-slate-500">{c.symbol} holding (simulated)</p>
              <p className="mt-1 text-lg font-bold text-white">{(holdings[c.id] ?? 0).toFixed(4)}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-2">
          <label className="block">
            <span className="text-sm font-semibold text-slate-300">Quantity ({selectedQuote?.symbol ?? "—"})</span>
            <input className="input mt-1 min-h-[48px] w-32" type="number" min={0} step="any" value={qty} onChange={(e) => setQty(e.target.value)} aria-label="Quantity" />
          </label>
          <button className="btn-primary min-h-[48px]" disabled={!selectedQuote || killSwitch} onClick={() => trade("buy")}>Simulated buy</button>
          <button className="btn-ghost min-h-[48px]" disabled={!selectedQuote || killSwitch} onClick={() => trade("sell")}>Simulated sell</button>
          {killSwitch && <span className="badge badge-red">Kill switch on — trading halted</span>}
        </div>
        <p className="mt-2 text-xs text-slate-500">Fills are simulated against the simulated balance at the last retrieved price. Nothing here touches a real exchange.</p>
      </section>

      {/* Paper fills / journal */}
      <section>
        <h2 className="text-lg font-bold text-white">Paper fills &amp; decision journal</h2>
        {fills.length === 0 ? (
          <p className="galaxy-panel mt-3 p-5 text-sm text-slate-400">No simulated fills yet.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {fills.map((f) => (
              <li key={f.id} className="galaxy-panel flex flex-wrap items-center justify-between gap-2 p-4">
                <p className="text-sm text-white"><b>{f.side.toUpperCase()}</b> {f.qty} {f.symbol} @ ${f.price.toLocaleString(undefined, { maximumFractionDigits: 2 })} <span className="badge badge-violet ml-2">simulated fill</span></p>
                <p className="text-xs text-slate-500">{new Date(f.at).toLocaleString()}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
