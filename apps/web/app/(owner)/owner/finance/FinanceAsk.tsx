"use client";

/* Ask the Financial Agent a plain-language money question. Posts to the
 * owner-only POST /finance/ask; when the backend is unreachable or the
 * viewer isn't the owner, it says so honestly instead of inventing an answer.
 */
import { useState } from "react";
import { financeAsk } from "@/lib/promoFinance";

export default function FinanceAsk() {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function ask() {
    if (!question.trim() || asking) return;
    setAsking(true);
    setError(null);
    setAnswer(null);
    const r = await financeAsk(question.trim());
    setAsking(false);
    if (!r.live || !r.data) {
      setError(
        r.status === 403
          ? "Only the platform owner can ask the Financial Agent."
          : "The finance backend is not connected right now — check that the API is running and you're signed in as the owner."
      );
      return;
    }
    setAnswer(r.data.answer);
  }

  return (
    <div>
      <div className="flex gap-2">
        <input
          className="input flex-1"
          placeholder="Ask about the money — e.g. How much did we make? What did it cost to run? What's available to withdraw?"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") ask();
          }}
        />
        <button className="btn-primary" onClick={ask} disabled={asking || !question.trim()}>
          {asking ? "Asking…" : "Ask"}
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-red-300">{error}</p>}
      {answer && <p className="mt-3 whitespace-pre-wrap text-sm text-slate-200">{answer}</p>}
      <p className="mt-2 text-xs text-slate-500">
        Answers are computed from the live ledger — no numbers are invented. Try: revenue, costs,
        withdrawals, refunds, tax, problems.
      </p>
    </div>
  );
}
