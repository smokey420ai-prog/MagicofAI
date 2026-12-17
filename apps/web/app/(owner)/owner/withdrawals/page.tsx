import WithdrawalsPageClient from "./Client";

export const metadata = { title: "Withdrawals" };

/**
 * Owner withdrawals — wired to the real API through the client, which
 * fetches live balances, debit-card status and history via the signed-in
 * /api/backend proxy. When the backend is down the client says so
 * honestly; demo/mock data is never presented as real.
 */
export default function Page() {
  return <WithdrawalsPageClient />;
}
