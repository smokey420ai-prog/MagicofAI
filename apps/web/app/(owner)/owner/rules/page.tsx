import RulesClient from "./Client";

export const metadata = { title: "Automation Rules" };

/** Owner-only: automation rules are configured by the owner. */
export default function RulesPage() {
  return <RulesClient />;
}
