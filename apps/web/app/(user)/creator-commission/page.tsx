import CreatorCommissionClient from "@/components/CreatorCommissionClient";

export const metadata = { title: "Creator Commission — 90% you / 10% Magic of AI" };

export default function Page() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="page-title">💸 Creator Commission</h1>
        <p className="page-sub">
          Apps & websites you make and monetize through Magic of AI: you keep 90%,
          Magic of AI receives 10% commission. Fees/tax shown separately.
        </p>
      </div>
      <CreatorCommissionClient />
    </div>
  );
}
