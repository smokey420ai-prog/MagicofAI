import CryptoAgentsClient from "@/components/CryptoAgentsClient";
export const metadata = { title: "Crypto Investment & Trading Agents — Magic of AI Multiverse" };
export default function CryptoAgentsPage() {
  return (<div className="space-y-6"><div>
    <h1 className="page-title">🪙 Crypto Investment &amp; Trading Agents</h1>
    <p className="page-sub">Agent team · live CoinGecko prices · paper trading only — included on Creator and up, the 7-day trial (everything, same as Universe $70) and owner</p>
  </div><CryptoAgentsClient /></div>);
}
