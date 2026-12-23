import RigBuilderClient from "@/components/RigBuilderClient";
import TierGate from "@/components/TierGate";

export const metadata = { title: "Rig Builder — Magic of AI Multiverse" };

/** Rig Builder — labelled estimates only (V4 §21.8/§47.8). */
export default function RigBuilderPage() {
  return (
    <TierGate feature="rig-builder" featureName="Rig Builder">
      <div className="space-y-6">
        <div>
          <h1 className="page-title">🔧 Rig Builder</h1>
          <p className="page-sub">Design your mining rig — estimates with assumptions, Creator plan</p>
        </div>
        <RigBuilderClient />
      </div>
    </TierGate>
  );
}
