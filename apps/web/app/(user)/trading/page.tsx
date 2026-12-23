import TradingClient from "@/components/TradingClient";
import TierGate from "@/components/TierGate";

export const metadata = { title: "Trading Intelligence — Magic of AI Multiverse" };

/** Trading Intelligence — research + paper trading only (V4 §§20, 46). No live-order UI by design. */
export default function TradingPage() {
  return (
    <TierGate feature="trading-intelligence" featureName="Trading Intelligence">
      <div className="space-y-6">
        <div>
          <h1 className="page-title">📈 Trading Intelligence</h1>
          <p className="page-sub">Research + paper trading — Creator plan</p>
        </div>
        <TradingClient />
      </div>
    </TierGate>
  );
}
