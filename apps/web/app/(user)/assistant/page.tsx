import AssistantSection from "@/components/AssistantSection";
import { getSession } from "@/lib/auth";

export const metadata = { title: "Your Avatar Assistant" };

export default function AssistantPage() {
  // Owner-exclusivity (Dec 7, 2026): the agent workforce is invisible to
  // non-owners — the third card never names it to them, and the chat UI
  // hides workforce run details (see ChatUI `isOwner`).
  const isOwner = getSession().role === "owner";
  const cards: [string, string][] = [
    ["Shows its work", "Plan steps, RAG citations & an explanation with every reply"],
    ["Grounded in your memory", "Your projects, canon & notes — cited, never guessed"],
    isOwner
      ? ["Routes your work", "Creation requests run the agent workforce; answers use the gateway"]
      : ["Fast answers", "Answers use the model gateway, grounded in your stuff"],
  ];
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="page-title">Your Avatar Assistant</h1>
        <p className="page-sub">Your AI companion across the platform</p>
      </div>
      <AssistantSection isOwner={isOwner} />
      <div className="grid gap-3 sm:grid-cols-3">
        {cards.map(([t, s]) => (
          <div key={t} className="glass p-4">
            <p className="text-sm font-semibold text-white">✨ {t}</p>
            <p className="mt-1 text-xs text-slate-400">{s}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
