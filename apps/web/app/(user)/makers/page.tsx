import MakersClient from "@/components/MakersClient";

export const metadata = { title: "AI Makers" };

/* ============================================================
   AI Makers (Dec 11, 2026 — continue-builds 5 + 6 + 7 + 8) — logo,
   sticker, profile picture, meme, caption + hashtag, story
   idea, thumbnail, book cover, ringtone, name generator,
   prompt enhancer, coloring page, flyer, business card, poem,
   recipe, greeting card, tattoo design, interior design, pet
   portrait, workout plan, and resume makers in the Galaxy
   theme.
   ============================================================ */

export default function MakersPage() {
  return (
    <div className="relative space-y-8">
      {/* Nebula orbs */}
      <div className="pointer-events-none absolute inset-x-0 -top-6 -z-10 h-80 overflow-hidden" aria-hidden="true">
        <div className="galaxy-orb nebula-drift -left-8 top-0 h-60 w-60 bg-violet-600/30" />
        <div className="galaxy-orb nebula-drift right-0 top-20 h-52 w-52 bg-pink-500/20" style={{ animationDelay: "-9s" }} />
      </div>

      <section className="text-center">
        <p className="hud-chip">Galaxy AI · AI Makers</p>
        <h1 className="mx-auto mt-4 max-w-2xl text-4xl font-black uppercase leading-none tracking-tight sm:text-5xl">
          <span className="text-white">AI</span>{" "}
          <span className="galaxy-heading">Makers</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-slate-400">
          Logos, stickers, profile pictures, memes, captions, story ideas,
          thumbnails, book covers, ringtones, names, stronger prompts,
          coloring pages, flyers, business cards, poems, recipes,
          greeting cards, tattoo designs, room designs, pet portraits,
          workout plans, resumes, outfits, translations, brand kits, a daily idea,
          dream journals, presentations, social calendars, and comic pages —
          describe it, pick a style, and it lands in your gallery. Or just ask
          your avatar in chat to make one for you.
        </p>
      </section>

      <MakersClient />
    </div>
  );
}
