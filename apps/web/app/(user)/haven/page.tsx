import CompanionWorldClient from "@/components/CompanionWorldClient";
import CreditPackStore from "@/components/CreditPackStore";

export const metadata = { title: "Heartlight Haven — Companions & Avatars" };

/* Heartlight Haven (Dec 23, 2026): the companion & avatar world.
   Create original fictional adult companions (friend / mentor / coach /
   creative partner / story guide), customize their procedural avatar and
   signature effect, chat with voice, keep on-device memories, check in
   daily, earn quest stars, make scene cards and send companions into
   every studio. Parent integrates nav/worlds entries. */
export default function HavenPage() {
  return (
    <div className="relative space-y-8">
      <section className="text-center">
        <p className="hud-chip">Heartlight Haven · Companions &amp; Avatars</p>
        <h1 className="page-title mx-auto mt-4 max-w-3xl">
          A little world where your <span className="galaxy-heading">companions</span> glow
        </h1>
        <p className="page-sub mx-auto mt-3 max-w-2xl">
          Create an original fictional friend, mentor, coach, creative partner or story guide —
          design their avatar and signature effect, chat by text or voice, grow a bond through
          daily check-ins and kind quests, and carry them into music, stories, games and beyond.
        </p>
      </section>
      <CompanionWorldClient />
      <CreditPackStore worldName="Heartlight Haven" returnTo="/haven" />
    </div>
  );
}
