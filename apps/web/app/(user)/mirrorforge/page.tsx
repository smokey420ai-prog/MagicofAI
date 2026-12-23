import SimilarAppPlanetsClient from "@/components/SimilarAppPlanetsClient";

export const metadata = { title: "🪞 Mirrorforge App Planets · Magic of AI Multiverse" };

/* Mirrorforge (Dec 23, 2026): paid AI app categories rebuilt as
   Magic of AI Multiverse's own original similar-app planets. Paid apps are not
   listed/launched; each planet is a distinct usable mini-app with
   its own cast, 1 credit per generation, honest limits labelled. */
export default function MirrorforgePage() {
  return (
    <div className="relative space-y-8">
      <section className="text-center">
        <p className="hud-chip">Mirrorforge · Magic-made app planets</p>
        <h1 className="page-title mx-auto mt-4 max-w-3xl text-4xl font-black uppercase leading-none tracking-tight sm:text-5xl">
          <span className="text-white">Paid-app magic,</span>{" "}
          <span className="galaxy-heading">rebuilt as planets</span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-slate-400">
          Eighteen original mini-apps for the categories people usually pay for —
          marketing, docs, data, language access, games, app prototypes,
          research, money school, wellness, legal explainers, remix, voice emotion, flashcards, brand kits, citations, mastering, avatar talk and storyboards. Each one is
          its own planet with its own character cast, running inside Magic
          of AI for 1 credit a generation.
        </p>
      </section>
      <SimilarAppPlanetsClient />
    </div>
  );
}
