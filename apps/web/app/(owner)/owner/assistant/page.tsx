import OwnerAssistantClient from "@/components/OwnerAssistantClient";
import AgentOrgPanel from "@/components/AgentOrgPanel";
import OwnerGatewayClient from "@/components/OwnerGatewayClient";
import OwnerCreationStudioClient from "@/components/OwnerCreationStudioClient";

export const metadata = { title: "Sovereign — Owner Assistant" };

/**
 * Owner-only personal assistant (Dec 23, 2026): Sovereign Steward briefs
 * James by voice/text, reads back consequential commands for explicit
 * confirmation, and dispatches squads from the 5,000-agent roster
 * (standby agents, pooled within free limits — not 5,000 simultaneous
 * calls). Members never see this page; enforced by the owner layout and
 * server-side require_owner on every /owner-assistant endpoint.
 * Parent wiring: register routers/owner_assistant.py in main.py and
 * allowlist "owner-assistant" in the web backend proxy.
 */
export default function Page() {
  return (
    <div className="relative space-y-8">
      <section className="text-center">
        <p className="hud-chip">Owner · Personal Assistant</p>
        <h1 className="mx-auto mt-4 max-w-2xl text-4xl font-black uppercase leading-none tracking-tight sm:text-5xl">
          <span className="galaxy-heading">Sovereign</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-slate-400">
          Sovereign Steward, your chief of staff: talk to him, hear what needs
          done, approve the low-risk batch, and dispatch squads from your
          5,000-agent team. Hard bounds — money, credentials, billing,
          security, deletion, publishing, pricing — always stay on their
          explicit confirmation through Sovereign only — finances, revenue, all users and withdrawals live in his gateway below, withdrawals behind your passkey.
        </p>
      </section>
      <OwnerGatewayClient />
      <OwnerCreationStudioClient />
      <AgentOrgPanel />
      <OwnerAssistantClient />
    </div>
  );
}
