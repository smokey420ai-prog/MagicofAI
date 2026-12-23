import BusinessClient from "@/components/BusinessClient";
import TierGate from "@/components/TierGate";

export const metadata = { title: "Business Services — Magic of AI Multiverse" };

/** Business Services marketplace — fulfillment flow (V4 §§17, 44). */
export default function BusinessPage() {
  return (
    <TierGate feature="business-services" featureName="Business Services">
      <div className="space-y-6">
        <div>
          <h1 className="page-title">💼 Business Services</h1>
          <p className="page-sub">Services for your business — Creator plan</p>
        </div>
        <BusinessClient />
      </div>
    </TierGate>
  );
}
