"use client";
/* VR video screen (v45): your avatar pulls up a bluish, clear,
 * translucent screen right in front of your eyes and your own saved
 * videos play on it, first-person and cinematic, with a playlist
 * mini-menu underneath. Videos come only from this device's Menu
 * library ("moa-video-library-v45", entries {id, title, url,
 * thumbnail?, captions?}) — nothing is invented here, and an empty
 * library says so honestly and points at Starframe Cinema. People
 * nearby see the translucent screen and can kind of see something
 * playing, but by default only the title and thumbnail are shared;
 * the picture itself stays private unless you flip the share
 * toggle. Watching your own saved videos here is free. */
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";

const LIBRARY_KEY = "moa-video-library-v45";

interface LibraryVideo {
  id: string;
  title: string;
  url: string;
  thumbnail?: string;
  captions?: string;
}

function loadLibrary(): LibraryVideo[] {
  try {
    const raw = JSON.parse(localStorage.getItem(LIBRARY_KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    const seen = new Set<string>();
    const videos: LibraryVideo[] = [];
    for (const entry of raw) {
      if (!entry || typeof entry !== "object") continue;
      const v = entry as Record<string, unknown>;
      const id = typeof v.id === "string" && v.id ? v.id : "";
      const title = typeof v.title === "string" && v.title ? v.title : "";
      const url = typeof v.url === "string" && v.url ? v.url : "";
      if (!id || !title || !url || seen.has(id)) continue;
      seen.add(id);
      videos.push({
        id,
        title,
        url,
        thumbnail: typeof v.thumbnail === "string" && v.thumbnail ? v.thumbnail : undefined,
        captions: typeof v.captions === "string" && v.captions ? v.captions : undefined,
      });
    }
    return videos;
  } catch {
    return [];
  }
}

const GRADES = [
  { id: "cinematic", label: "Cinematic", filter: "contrast(1.12) saturate(1.18) sepia(0.14) brightness(0.98)" },
  { id: "warm", label: "Warm glow", filter: "contrast(1.05) saturate(1.12) sepia(0.32) hue-rotate(-8deg)" },
  { id: "moonlight", label: "Moonlight cool", filter: "contrast(1.08) saturate(0.92) hue-rotate(12deg) brightness(1.02)" },
  { id: "none", label: "No grade", filter: "none" },
] as const;
type GradeId = (typeof GRADES)[number]["id"];

function fmt(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

const btn =
  "flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-2xl bg-white/10 px-3 py-2 text-sm font-medium text-white hover:bg-cyan-600/50 disabled:cursor-not-allowed disabled:opacity-40";
const toggleBtn = (on: boolean) =>
  `flex min-h-[44px] items-center justify-center gap-1 rounded-2xl px-3 py-2 text-sm font-medium text-white ${
    on ? "bg-cyan-600/80" : "bg-white/10 hover:bg-cyan-600/40"
  }`;

export default function VrVideoScreen({ isOwner = false }: { isOwner?: boolean }) {
  const [raised, setRaised] = useState(true);
  const [videos, setVideos] = useState<LibraryVideo[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [captionsOn, setCaptionsOn] = useState(true);
  const [grade, setGrade] = useState<GradeId>("cinematic");
  const [letterbox, setLetterbox] = useState(true);
  const [kenBurns, setKenBurns] = useState(true);
  const [autoNext, setAutoNext] = useState(true);
  const [loop, setLoop] = useState(false);
  const [shareScreen, setShareScreen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [note, setNote] = useState("");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const screenRef = useRef<HTMLDivElement | null>(null);
  const wantPlayRef = useRef(false);

  const currentIndex = videos.findIndex((v) => v.id === currentId);
  const current = currentIndex >= 0 ? videos[currentIndex] : videos[0] ?? null;
  const gradeFilter = GRADES.find((g) => g.id === grade)?.filter ?? "none";

  const refresh = useCallback(() => {
    const next = loadLibrary();
    setVideos(next);
    setCurrentId((prev) =>
      prev && next.some((v) => v.id === prev) ? prev : next[0]?.id ?? null,
    );
  }, []);

  useEffect(() => {
    refresh();
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onMq = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.("change", onMq);
    const onStorage = (e: StorageEvent) => {
      if (e.key === LIBRARY_KEY) refresh();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", refresh);
    return () => {
      mq.removeEventListener?.("change", onMq);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);

  /* Keep the element's volume and caption track in step with the
   * mini-menu, including right after switching videos. */
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.volume = volume;
    for (let i = 0; i < el.textTracks.length; i++) {
      el.textTracks[i].mode = captionsOn ? "showing" : "hidden";
    }
  }, [volume, captionsOn, current?.id]);

  const play = useCallback(async () => {
    const el = videoRef.current;
    if (!el) return;
    try {
      await el.play();
      setNote("");
    } catch {
      setPlaying(false);
      setNote("Your browser would not start playback — tap Play again, or pick the video once more.");
    }
  }, []);

  /* After picking / skipping to a new video, start it if playback
   * was already rolling (or auto-next asked for it). */
  useEffect(() => {
    if (wantPlayRef.current && current) {
      wantPlayRef.current = false;
      void play();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id]);

  const pick = (video: LibraryVideo, autoplay = true) => {
    if (video.id === current?.id) {
      if (autoplay) void play();
      return;
    }
    wantPlayRef.current = autoplay;
    setTime(0);
    setDuration(0);
    setCurrentId(video.id);
  };

  const skip = () => {
    if (videos.length === 0) return;
    const next = videos[(Math.max(0, currentIndex) + 1) % videos.length];
    pick(next, true);
    setNote(`Skipped to “${next.title}”.`);
  };

  const stop = () => {
    const el = videoRef.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
    }
    setPlaying(false);
    setTime(0);
  };

  const rewind = () => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, el.currentTime - 10);
    setTime(el.currentTime);
  };

  const onEnded = () => {
    if (loop) {
      const el = videoRef.current;
      if (el) {
        el.currentTime = 0;
        void play();
      }
      return;
    }
    if (autoNext && videos.length > 1) {
      skip();
      return;
    }
    setPlaying(false);
  };

  const fullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (screenRef.current?.requestFullscreen) {
        await screenRef.current.requestFullscreen();
      } else {
        setNote("Fullscreen is not available in this browser view — the VR screen still fills your menu.");
      }
    } catch {
      setNote("Fullscreen was blocked by the browser — the VR screen still fills your menu.");
    }
  };

  const cycleGrade = () => {
    const i = GRADES.findIndex((g) => g.id === grade);
    setGrade(GRADES[(i + 1) % GRADES.length].id);
  };

  const showPoster = Boolean(current?.thumbnail) && !playing && time < 0.1;

  return (
    <section
      aria-label="VR video screen — watch your saved videos where you stand"
      className="mt-4 rounded-2xl border border-cyan-300/30 bg-cyan-400/5 px-3 py-3"
    >
      <style>{`
        @keyframes moa-vr-kenburns {
          0% { transform: scale(1.02) translate(0%, 0%); }
          100% { transform: scale(1.18) translate(-2.5%, -2%); }
        }
        @keyframes moa-vr-screen-in {
          0% { opacity: 0; transform: perspective(700px) rotateX(9deg) translateY(14px) scale(0.96); }
          100% { opacity: 1; transform: perspective(700px) rotateX(2deg) translateY(0) scale(1); }
        }
      `}</style>

      <div className="flex items-start justify-between gap-2">
        <h4 className="font-semibold text-white">🥽 VR video screen</h4>
        <button
          type="button"
          aria-pressed={raised}
          aria-label={raised ? "Lower the VR video screen" : "Pull up the VR video screen in front of your eyes"}
          onClick={() => {
            if (raised) stop();
            setRaised((r) => !r);
          }}
          className={toggleBtn(raised)}
        >
          {raised ? "Lower screen" : "Pull up screen"}
        </button>
      </div>
      <p className="mt-1 text-[13px] text-slate-300">
        Your avatar pulls up a bluish, clear, translucent screen right in
        front of your eyes, and your video plays on it first-person,
        cinematic, wherever you are standing. Your avatar stands still
        while you watch, and its idle animations keep going for anyone
        who can see you. Watching your own saved videos here is free
        {isOwner ? " — owner James is always 0 credits" : ""}.
      </p>

      {raised && (
        <>
          {/* The screen itself: translucent blue glass floating at eye
              level, tilted a touch like a visor display. */}
          <div
            ref={screenRef}
            role="region"
            aria-label={current ? `VR screen showing ${current.title}` : "VR screen — no video picked yet"}
            className="relative mt-3 overflow-hidden rounded-[1.4rem] border-2 border-cyan-200/60 bg-cyan-300/10 shadow-[0_0_36px_rgba(56,189,248,0.45)] backdrop-blur-sm"
            style={{
              animation: reducedMotion ? undefined : "moa-vr-screen-in 0.45s ease-out",
              transform: "perspective(700px) rotateX(2deg)",
            }}
          >
            <span aria-hidden className="pointer-events-none absolute left-2 top-2 z-20 h-5 w-5 rounded-tl-xl border-l-2 border-t-2 border-cyan-100/80" />
            <span aria-hidden className="pointer-events-none absolute right-2 top-2 z-20 h-5 w-5 rounded-tr-xl border-r-2 border-t-2 border-cyan-100/80" />
            <span aria-hidden className="pointer-events-none absolute bottom-2 left-2 z-20 h-5 w-5 rounded-bl-xl border-b-2 border-l-2 border-cyan-100/80" />
            <span aria-hidden className="pointer-events-none absolute bottom-2 right-2 z-20 h-5 w-5 rounded-br-xl border-b-2 border-r-2 border-cyan-100/80" />

            {current ? (
              <div className="relative aspect-video w-full bg-black/70">
                <video
                  key={current.id}
                  ref={videoRef}
                  src={current.url}
                  poster={current.thumbnail}
                  playsInline
                  preload="metadata"
                  aria-label={`Video: ${current.title}`}
                  className="h-full w-full object-contain"
                  style={{ filter: gradeFilter }}
                  onPlay={() => setPlaying(true)}
                  onPause={() => setPlaying(false)}
                  onEnded={onEnded}
                  onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
                  onLoadedMetadata={(e) => {
                    setDuration(e.currentTarget.duration || 0);
                    e.currentTarget.volume = volume;
                    for (let i = 0; i < e.currentTarget.textTracks.length; i++) {
                      e.currentTarget.textTracks[i].mode = captionsOn ? "showing" : "hidden";
                    }
                  }}
                  onError={() =>
                    setNote("That saved video would not load on this device — it may have been moved or removed. Pick another, or refresh the library below.")
                  }
                >
                  {current.captions && (
                    <track kind="captions" src={current.captions} srcLang="en" label="Captions" default={captionsOn} />
                  )}
                </video>

                {/* Poster with a slow camera move before playback. */}
                {showPoster && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={current.thumbnail}
                    alt=""
                    aria-hidden
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                    style={{
                      filter: gradeFilter,
                      animation:
                        kenBurns && !reducedMotion
                          ? "moa-vr-kenburns 14s ease-in-out infinite alternate"
                          : undefined,
                    }}
                  />
                )}

                {/* Letterbox bars for the cinematic frame. */}
                {letterbox && (
                  <>
                    <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[9%] bg-black/90" />
                    <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[9%] bg-black/90" />
                  </>
                )}
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-b from-cyan-200/10 via-transparent to-cyan-400/10"
                />
                <p className="absolute bottom-[11%] left-3 right-3 z-20 truncate text-sm font-semibold text-white drop-shadow">
                  {playing ? "▶ " : "⏸ "}
                  {current.title}
                </p>
              </div>
            ) : (
              <div className="grid aspect-video w-full place-items-center bg-[#04121f]/80 px-4 text-center">
                <div>
                  <p className="text-3xl" aria-hidden>🎬</p>
                  <p className="mt-2 font-semibold text-white">No saved videos on this device yet</p>
                  <p className="mt-1 text-[13px] text-slate-300">
                    Your VR screen is up and ready, but your Menu library
                    holds no videos here — we never fill it with fake ones.
                    Make or save a video in Starframe Cinema and it will
                    appear on this screen.
                  </p>
                  <Link
                    href="/videos"
                    aria-label="Open Starframe Cinema — my videos"
                    className="mt-3 flex min-h-[44px] items-center justify-center rounded-2xl bg-cyan-600/80 px-4 py-2 font-semibold text-white hover:bg-cyan-500/80"
                  >
                    🎬 Open Starframe Cinema
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* What nearby people see: the translucent screen, a hint of
              motion, and only title + thumbnail unless shared. */}
          <div className="mt-3 rounded-2xl border border-cyan-200/25 bg-white/5 px-3 py-3">
            <p className="text-[13px] font-semibold text-white">👀 What people nearby see</p>
            <div
              role="img"
              aria-label={
                shareScreen
                  ? "Preview: nearby people see your translucent screen with the picture shared"
                  : "Preview: nearby people see your translucent screen and only the title and thumbnail — the picture stays private"
              }
              className="relative mt-2 overflow-hidden rounded-xl border border-cyan-200/50 bg-cyan-300/15 px-3 py-2 backdrop-blur-sm"
            >
              {current?.thumbnail && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={current.thumbnail}
                  alt=""
                  aria-hidden
                  className="absolute inset-0 h-full w-full object-cover"
                  style={{ opacity: shareScreen ? 0.85 : 0.35, filter: shareScreen ? undefined : "blur(3px) saturate(1.2)" }}
                />
              )}
              <p className="relative truncate text-sm font-medium text-white drop-shadow">
                {current ? `🥽 ${current.title}` : "🥽 VR screen up — nothing playing"}
              </p>
              <p className="relative text-[11px] text-cyan-100 drop-shadow">
                {shareScreen
                  ? "Shared: they can see the picture on your screen."
                  : "Private: they see the glowing translucent screen and can kind of tell something is playing, but only the title and thumbnail — not the picture."}
              </p>
            </div>
            <button
              type="button"
              aria-pressed={shareScreen}
              aria-label={
                shareScreen
                  ? "Stop sharing your VR screen picture with people nearby"
                  : "Share your VR screen picture with people nearby"
              }
              onClick={() => setShareScreen((s) => !s)}
              className={`${toggleBtn(shareScreen)} mt-2 w-full`}
            >
              {shareScreen ? "🔓 Screen shared — tap to make private" : "🔒 Screen private — tap to share picture"}
            </button>
            <p className="mt-2 text-[11px] text-slate-400">
              Privacy: sharing is off unless you turn it on, and it only
              ever shows this screen — never your library list. Blocking
              someone keeps you invisible and silent to each other, so a
              blocked person sees neither you nor your screen, shared or not.
            </p>
          </div>

          {/* Playlist mini-menu underneath the screen. */}
          <div className="mt-3" aria-label="VR video playlist controls">
            <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Playback controls">
              <button type="button" className={btn} disabled={!current || playing}
                aria-label={current ? `Play ${current.title}` : "Play"} onClick={() => void play()}>
                ▶ <span className="hidden sm:inline">Play</span>
              </button>
              <button type="button" className={btn} disabled={!current || !playing}
                aria-label="Pause video" onClick={() => videoRef.current?.pause()}>
                ⏸ <span className="hidden sm:inline">Pause</span>
              </button>
              <button type="button" className={btn} disabled={!current}
                aria-label="Stop video and go back to the start" onClick={stop}>
                ⏹ <span className="hidden sm:inline">Stop</span>
              </button>
              <button type="button" className={btn} disabled={videos.length < 2}
                aria-label="Skip to the next video in your library" onClick={skip}>
                ⏭ <span className="hidden sm:inline">Skip</span>
              </button>
              <button type="button" className={btn} disabled={!current}
                aria-label="Rewind 10 seconds" onClick={rewind}>
                ⏪ <span className="hidden sm:inline">Rewind</span>
              </button>
            </div>

            <label className="mt-2 block text-[12px] text-slate-300">
              Seek — {fmt(time)} of {fmt(duration)}
              <input
                type="range"
                min={0}
                max={duration > 0 ? duration : 0}
                step={0.1}
                value={Math.min(time, duration || 0)}
                disabled={!current || duration <= 0}
                aria-label={`Seek in ${current?.title ?? "video"}, at ${fmt(time)} of ${fmt(duration)}`}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  if (videoRef.current) videoRef.current.currentTime = next;
                  setTime(next);
                }}
                className="min-h-[44px] w-full accent-cyan-300"
              />
            </label>

            <label className="block text-[12px] text-slate-300">
              Volume — {Math.round(volume * 100)}%
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                aria-label={`Video volume, ${Math.round(volume * 100)} percent`}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="min-h-[44px] w-full accent-cyan-300"
              />
            </label>

            <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Video display options">
              <button type="button" aria-pressed={captionsOn} disabled={!current?.captions}
                aria-label={
                  current?.captions
                    ? captionsOn ? "Turn captions off" : "Turn captions on"
                    : "Captions unavailable — this saved video has no captions track"
                }
                onClick={() => setCaptionsOn((c) => !c)} className={toggleBtn(captionsOn && Boolean(current?.captions))}>
                💬 Captions {current?.captions ? (captionsOn ? "on" : "off") : "— none saved"}
              </button>
              <button type="button" disabled={!current}
                aria-label="Watch the VR screen fullscreen" onClick={() => void fullscreen()} className={btn}>
                ⛶ Fullscreen
              </button>
              <button type="button" aria-pressed={autoNext}
                aria-label={autoNext ? "Turn auto-next off" : "Turn auto-next on — play the next video when this one ends"}
                onClick={() => setAutoNext((a) => !a)} className={toggleBtn(autoNext)}>
                ⏭ Auto-next {autoNext ? "on" : "off"}
              </button>
              <button type="button" aria-pressed={loop}
                aria-label={loop ? "Turn loop off" : "Turn loop on — repeat this video (loop wins over auto-next)"}
                onClick={() => setLoop((l) => !l)} className={toggleBtn(loop)}>
                🔁 Loop {loop ? "on" : "off"}
              </button>
              <button type="button"
                aria-label={`Color grade: ${GRADES.find((g) => g.id === grade)?.label}. Tap for the next grade.`}
                onClick={cycleGrade} className={btn}>
                🎨 Grade: {GRADES.find((g) => g.id === grade)?.label}
              </button>
              <button type="button" aria-pressed={letterbox}
                aria-label={letterbox ? "Hide the cinematic letterbox bars" : "Show the cinematic letterbox bars"}
                onClick={() => setLetterbox((l) => !l)} className={toggleBtn(letterbox)}>
                🎞 Letterbox {letterbox ? "on" : "off"}
              </button>
              <button type="button" aria-pressed={kenBurns}
                aria-label={kenBurns ? "Turn the slow camera move on the poster off" : "Turn the slow camera move on the poster on"}
                onClick={() => setKenBurns((k) => !k)} className={toggleBtn(kenBurns)}>
                🎥 Poster camera-move {kenBurns ? "on" : "off"}
              </button>
              <button type="button"
                aria-label="Refresh your saved videos from this device"
                onClick={() => { refresh(); setNote("Library refreshed from this device."); }} className={btn}>
                ↻ Refresh library
              </button>
            </div>
            {loop && autoNext && (
              <p className="mt-1.5 text-[11px] text-slate-400">
                Loop and auto-next are both on — loop wins, so this video
                repeats instead of moving on.
              </p>
            )}

            {videos.length > 0 && (
              <>
                <h5 className="mt-3 text-sm font-semibold text-white">
                  🎬 Pick any video — your library ({videos.length})
                </h5>
                <div className="mt-1.5 grid grid-cols-1 gap-1.5" role="group" aria-label="Pick a video from your library">
                  {videos.map((video) => {
                    const active = video.id === current?.id;
                    return (
                      <button
                        key={video.id}
                        type="button"
                        aria-pressed={active}
                        aria-label={`${active ? "Now on your VR screen: " : "Watch on your VR screen: "}${video.title}`}
                        onClick={() => pick(video, true)}
                        className={`flex min-h-[44px] items-center gap-3 rounded-2xl px-3 py-2 text-left font-medium text-white ${
                          active ? "bg-cyan-600/70" : "bg-white/5 hover:bg-cyan-600/40"
                        }`}
                      >
                        {video.thumbnail ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={video.thumbnail} alt="" aria-hidden className="h-10 w-16 shrink-0 rounded-lg object-cover" />
                        ) : (
                          <span aria-hidden className="grid h-10 w-16 shrink-0 place-items-center rounded-lg bg-cyan-300/15 text-lg">🎬</span>
                        )}
                        <span className="min-w-0">
                          <span className="block truncate">{video.title}{active ? " ✓" : ""}</span>
                          <span className="block text-[11px] font-normal text-slate-300">
                            {active ? (playing ? "Playing on your screen" : "On your screen — tap Play") : "Tap to put it on your screen"}
                            {video.captions ? " · captions saved" : ""}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {note && (
              <p role="status" className="mt-2 rounded-xl bg-white/5 px-2.5 py-2 text-[12px] text-cyan-100">
                {note}
              </p>
            )}

            <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
              Honest picture: Magic-made videos are CPU animated
              storyboards / WebM renders, not photoreal motion — the
              letterbox bars, color grade, and poster camera-move are
              presentation touches on top of that. When you export or
              share a Magic-made video, keep its Starlabel AI disclosure
              with it so everyone knows it was made with AI. Your library
              lives on this device for now and does not sync to your
              account yet.{" "}
              <Link href="/videos" className="text-cyan-200 underline">
                Open Starframe Cinema
              </Link>{" "}
              to make and save more.
            </p>
          </div>
        </>
      )}
    </section>
  );
}
