import ShipAiCrewClient from "@/components/ShipAiCrewClient";
import CreditPackStore from "@/components/CreditPackStore";

export const metadata = {
  title: "Ship AI Crew + Hologram Assistant — Magic of AI Multiverse",
  description:
    "Build your own little robot AI agents with faces, bodies, roles and voices aboard your spaceship, and design your personal AI assistant as a hologram that looks however you want. Crew stations, speech-to-speech, ship commands, briefings. Tier caps apply, owner unlimited free.",
};

export default function ShipAiPage() {
  return (<div className="space-y-4"><ShipAiCrewClient /><CreditPackStore worldName="your spaceship" returnTo="/ship-ai" /></div>);
}
