import CryptoAgentsClient from "@/components/CryptoAgentsClient";
export const metadata = { title: "Crypto Investment & Trading Agents — Magic of AI" };
export default function CryptoAgentsPage() {
  return (<div className="space-y-6"><div>
    <h1 className="page-title">🪙 Crypto Investment &amp; Trading Agents</h1>
    <p className="page-sub">Agent team · live CoinGecko prices · paper trading only — Creator/trial &amp; Studio everything included</p>
  </div><CryptoAgentsClient /></div>);
}
