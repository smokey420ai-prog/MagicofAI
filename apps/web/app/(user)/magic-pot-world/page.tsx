import MagicPotWorldClient from "@/components/MagicPotWorldClient";
import CreditPackStore from "@/components/CreditPackStore";

export const metadata = {
  title: "Magic Pot World — Wizard Academy Planet",
  description:
    "Featured wizard-academy movie-scene planet inside Magic of AI Multiverse: Potion Lab and Spellbook creator core, original houses/cast/classes, quest chain and potion mini-games on top. Similar spirit, never copied. Owner all free.",
};

export default function MagicPotWorldPage() {
  return (<div className="space-y-4"><MagicPotWorldClient /><CreditPackStore worldName="Magic Pot World" returnTo="/magic-pot-world" /></div>);
}
