"use client";
/* Menu music library (v45): playlists built from the songs you made
 * in the studio, playable from the Menu Library while you keep
 * playing. Songs come from your on-device studio library
 * ("moa-music-library-v45", entries {id, title, url}; the studio's
 * older on-device playlist is read too so songs you already made
 * show up). Playlists themselves live on this device only
 * ("moa-playlists-v45") — they do not sync to your account yet;
 * studio creations saved to your account library stay there as
 * before. No songs are invented: an empty library links to Nebula
 * Songforge to make your first one.
 *
 * This component is mounted once in the HUD (never inside the
 * open/closed menu dialog), so the audio element keeps playing
 * while you play with the menu closed. Its full library UI is
 * portalled into the Menu Library section when the menu is open,
 * and a compact player bar stays under the Menu button otherwise.
 *
 * Listening to your own music is free. Making new songs uses the
 * usual Nebula Songforge generation credits, charged only on
 * success; the owner is always 0.
 *
 * Audiobooks (separate section below the music): playlists built
 * from the Lunachapter Tales audiobooks you made, saved on this
 * device ("moa-audiobook-library-v45", entries
 * {id, title, chapters: [{title, url, transcript?}]}). Audiobook
 * playlists ("moa-audiobook-playlists-v45") and per title+chapter
 * resume positions ("moa-audiobook-resume-v45") also live on this
 * device only. No titles are invented: an empty library links to
 * Lunachapter Tales to make your first one. Listening to your own
 * audiobooks is free (owner James 0); browser-voice narration is
 * free, and Rewind synthesis keeps its existing Lunachapter
 * credit charge and key-pending label in the studio. Music shows
 * headphones on your avatar; audiobooks show earbuds instead. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";

const LIBRARY_KEY = "moa-music-library-v45";
const LEGACY_STUDIO_KEY = "magic-music-playlist";
const PLAYLISTS_KEY = "moa-playlists-v45";
const AUDIOBOOK_LIBRARY_KEY = "moa-audiobook-library-v45";
const AUDIOBOOK_PLAYLISTS_KEY = "moa-audiobook-playlists-v45";
const AUDIOBOOK_RESUME_KEY = "moa-audiobook-resume-v45";
export const MENU_MUSIC_SLOT_ID = "moa-menu-music-library-slot";

interface Song {
  id: string;
  title: string;
  url: string;
  lyrics?: string;
}

interface Playlist {
  id: string;
  name: string;
  songIds: string[];
}

function asSong(raw: unknown): Song | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  /* Current entries are {id, title, url}; older studio entries carry
   * creation_id instead, whose audio the studio already serves. */
  const creationId = typeof r.creation_id === "string" ? r.creation_id : "";
  const id = typeof r.id === "string" && r.id ? r.id : creationId;
  const url =
    typeof r.url === "string" && r.url
      ? r.url
      : creationId
        ? `/api/backend/v1/makers/creations/${creationId}/audio`
        : "";
  if (!id || !url) return null;
  const lyrics =
    typeof r.lyrics === "string" && r.lyrics.trim()
      ? r.lyrics
      : typeof r.captions === "string" && r.captions.trim()
        ? r.captions
        : undefined;
  return {
    id,
    title: typeof r.title === "string" && r.title.trim() ? r.title : "Untitled song",
    url,
    lyrics,
  };
}

function loadSongs(): Song[] {
  const byId = new Map<string, Song>();
  for (const key of [LIBRARY_KEY, LEGACY_STUDIO_KEY]) {
    try {
      const raw = JSON.parse(localStorage.getItem(key) || "[]");
      if (!Array.isArray(raw)) continue;
      for (const entry of raw) {
        const song = asSong(entry);
        if (song && !byId.has(song.id)) byId.set(song.id, song);
      }
    } catch { /* a broken entry never blocks the rest of the library */ }
  }
  return Array.from(byId.values());
}

function loadPlaylists(): Playlist[] {
  try {
    const raw = JSON.parse(localStorage.getItem(PLAYLISTS_KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    return raw.flatMap((entry) => {
      if (!entry || typeof entry !== "object") return [];
      const r = entry as Record<string, unknown>;
      if (typeof r.id !== "string" || !r.id) return [];
      return [{
        id: r.id,
        name: typeof r.name === "string" && r.name.trim() ? r.name : "My playlist",
        songIds: Array.isArray(r.songIds)
          ? r.songIds.filter((s): s is string => typeof s === "string")
          : [],
      }];
    });
  } catch { return []; }
}

interface Chapter {
  title: string;
  url: string;
  transcript?: string;
}

interface Audiobook {
  id: string;
  title: string;
  chapters: Chapter[];
}

interface AudiobookPlaylist {
  id: string;
  name: string;
  bookIds: string[];
}

/* What happens when a chapter ends: keep going to the next
 * chapter (and then the next title in the playlist), loop this
 * chapter, or loop this title from its first chapter. */
type BookEndMode = "continue" | "loop-chapter" | "loop-title";

function loadAudiobooks(): Audiobook[] {
  try {
    const raw = JSON.parse(localStorage.getItem(AUDIOBOOK_LIBRARY_KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    const byId = new Map<string, Audiobook>();
    for (const entry of raw) {
      if (!entry || typeof entry !== "object") continue;
      const r = entry as Record<string, unknown>;
      if (typeof r.id !== "string" || !r.id || byId.has(r.id)) continue;
      const chapters: Chapter[] = Array.isArray(r.chapters)
        ? r.chapters.flatMap((c, i) => {
            if (!c || typeof c !== "object") return [];
            const ch = c as Record<string, unknown>;
            if (typeof ch.url !== "string" || !ch.url) return [];
            return [{
              title: typeof ch.title === "string" && ch.title.trim()
                ? ch.title : `Chapter ${i + 1}`,
              url: ch.url,
              transcript: typeof ch.transcript === "string" && ch.transcript.trim()
                ? ch.transcript : undefined,
            }];
          })
        : [];
      byId.set(r.id, {
        id: r.id,
        title: typeof r.title === "string" && r.title.trim() ? r.title : "Untitled audiobook",
        chapters,
      });
    }
    return Array.from(byId.values());
  } catch { return []; }
}

function loadAudiobookPlaylists(): AudiobookPlaylist[] {
  try {
    const raw = JSON.parse(localStorage.getItem(AUDIOBOOK_PLAYLISTS_KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    return raw.flatMap((entry) => {
      if (!entry || typeof entry !== "object") return [];
      const r = entry as Record<string, unknown>;
      if (typeof r.id !== "string" || !r.id) return [];
      return [{
        id: r.id,
        name: typeof r.name === "string" && r.name.trim() ? r.name : "My audiobook playlist",
        bookIds: Array.isArray(r.bookIds)
          ? r.bookIds.filter((s): s is string => typeof s === "string")
          : [],
      }];
    });
  } catch { return []; }
}

/* Resume positions, one per title+chapter, on this device. */
function resumeKey(book: Audiobook, chapterIndex: number): string {
  const chapter = book.chapters[chapterIndex];
  return `${book.id}|${book.title}|${chapterIndex}|${chapter?.title ?? ""}`;
}

function loadResumePositions(): Record<string, number> {
  try {
    const raw = JSON.parse(localStorage.getItem(AUDIOBOOK_RESUME_KEY) || "{}");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const out: Record<string, number> = {};
    for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof value === "number" && Number.isFinite(value) && value > 0) out[key] = value;
    }
    return out;
  } catch { return {}; }
}

function saveResumePosition(key: string, seconds: number | null) {
  try {
    const positions = loadResumePositions();
    if (seconds === null || seconds <= 3) delete positions[key];
    else positions[key] = Math.floor(seconds);
    localStorage.setItem(AUDIOBOOK_RESUME_KEY, JSON.stringify(positions));
  } catch { /* resume still works this session via the player itself */ }
}

/* Earbuds indicator for audiobooks — deliberately different from
 * the 🎧 headphones music shows on your avatar. */
function EarbudsIcon({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <circle cx="6.5" cy="7.5" r="4" />
      <rect x="8.2" y="9.5" width="2.6" height="10" rx="1.3" transform="rotate(14 9.5 14.5)" />
      <circle cx="17.5" cy="7.5" r="4" />
      <rect x="13.2" y="9.5" width="2.6" height="10" rx="1.3" transform="rotate(-14 14.5 14.5)" />
    </svg>
  );
}

const BTN =
  "grid min-h-[44px] min-w-[44px] place-items-center rounded-full bg-white/10 px-3 text-base text-white hover:bg-violet-600/50 disabled:opacity-40";
const SMALL_BTN =
  "grid min-h-[44px] min-w-[44px] place-items-center rounded-full bg-white/5 px-2 text-sm text-white hover:bg-violet-600/50 disabled:opacity-40";

export default function MenuMusicLibrary({
  menuOpen,
  isOwner = false,
}: {
  menuOpen: boolean;
  isOwner?: boolean;
}) {
  const [songs, setSongs] = useState<Song[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [activeId, setActiveId] = useState<string>("all");
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeatOne, setRepeatOne] = useState(false);
  const [volume, setVolume] = useState(0.9);
  const [muted, setMuted] = useState(false);
  const [showLyrics, setShowLyrics] = useState(true);
  const [newName, setNewName] = useState("");
  const [rename, setRename] = useState("");
  const [status, setStatus] = useState("");
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  /* Audiobooks: separate library, playlists and player. */
  const [books, setBooks] = useState<Audiobook[]>([]);
  const [bookPlaylists, setBookPlaylists] = useState<AudiobookPlaylist[]>([]);
  const [activeBookPlaylistId, setActiveBookPlaylistId] = useState<string>("all");
  const [currentBookId, setCurrentBookId] = useState<string | null>(null);
  const [chapterIndex, setChapterIndex] = useState(0);
  const [bookPlaying, setBookPlaying] = useState(false);
  const [bookEndMode, setBookEndMode] = useState<BookEndMode>("continue");
  const [showTranscript, setShowTranscript] = useState(true);
  const [newBookPlaylistName, setNewBookPlaylistName] = useState("");
  const [renameBookPlaylist, setRenameBookPlaylist] = useState("");
  const [bookStatus, setBookStatus] = useState("");

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const wantPlayRef = useRef(false);
  const loadedRef = useRef(false);
  const bookAudioRef = useRef<HTMLAudioElement | null>(null);
  const wantBookPlayRef = useRef(false);
  const pendingSeekRef = useRef<number | null>(null);
  const bookStopRef = useRef(false);
  const lastResumeSaveRef = useRef(0);

  /* Load on-device library + playlists; refresh songs when the
   * studio saves a new one in another tab or you return here. */
  useEffect(() => {
    const refresh = () => { setSongs(loadSongs()); setBooks(loadAudiobooks()); };
    refresh();
    setPlaylists(loadPlaylists());
    setBookPlaylists(loadAudiobookPlaylists());
    loadedRef.current = true;
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  useEffect(() => {
    if (!loadedRef.current) return;
    try { localStorage.setItem(PLAYLISTS_KEY, JSON.stringify(playlists)); } catch { /* playlists still work this session */ }
  }, [playlists]);

  useEffect(() => {
    if (!loadedRef.current) return;
    try { localStorage.setItem(AUDIOBOOK_PLAYLISTS_KEY, JSON.stringify(bookPlaylists)); } catch { /* playlists still work this session */ }
  }, [bookPlaylists]);

  /* The full UI lives in the Menu Library section; find its slot
   * each time the menu opens. The audio element below never moves. */
  useEffect(() => {
    setSlot(menuOpen ? document.getElementById(MENU_MUSIC_SLOT_ID) : null);
    if (menuOpen) { setSongs(loadSongs()); setBooks(loadAudiobooks()); }
  }, [menuOpen]);

  const activePlaylist = playlists.find((p) => p.id === activeId) ?? null;
  const queue = useMemo<Song[]>(() => {
    if (!activePlaylist) return songs;
    const byId = new Map(songs.map((s) => [s.id, s]));
    return activePlaylist.songIds.flatMap((id) => {
      const song = byId.get(id);
      return song ? [song] : [];
    });
  }, [activePlaylist, songs]);
  const current = songs.find((s) => s.id === currentId) ?? null;

  const activeBookPlaylist = bookPlaylists.find((p) => p.id === activeBookPlaylistId) ?? null;
  const bookQueue = useMemo<Audiobook[]>(() => {
    if (!activeBookPlaylist) return books;
    const byId = new Map(books.map((b) => [b.id, b]));
    return activeBookPlaylist.bookIds.flatMap((id) => {
      const book = byId.get(id);
      return book ? [book] : [];
    });
  }, [activeBookPlaylist, books]);
  const currentBook = books.find((b) => b.id === currentBookId) ?? null;
  const currentChapter = currentBook?.chapters[chapterIndex] ?? null;

  /* One thing listens at a time: starting music pauses the
   * audiobook (keeping its place), and the other way round. */
  const pauseBookAudio = useCallback(() => {
    wantBookPlayRef.current = false;
    bookAudioRef.current?.pause();
  }, []);
  const pauseMusicAudio = useCallback(() => {
    wantPlayRef.current = false;
    audioRef.current?.pause();
  }, []);

  const startSong = useCallback((song: Song) => {
    pauseBookAudio();
    wantPlayRef.current = true;
    setStatus("");
    if (song.id === currentId) {
      const audio = audioRef.current;
      if (audio) { audio.currentTime = 0; void audio.play().catch(() => setStatus("Playback was blocked — press play again.")); }
      return;
    }
    setCurrentId(song.id);
  }, [currentId, pauseBookAudio]);

  /* New current song: load it and play if that is what was asked. */
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !current) return;
    audio.volume = volume;
    audio.muted = muted;
    if (wantPlayRef.current) {
      void audio.play().catch(() => {
        setPlaying(false);
        setStatus("Playback was blocked — press play again.");
      });
    }
    // volume/muted are applied by their own effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentId]);

  useEffect(() => {
    const audio = audioRef.current;
    if (audio) { audio.volume = volume; audio.muted = muted; }
  }, [volume, muted]);

  const step = useCallback((dir: 1 | -1, auto = false) => {
    if (!queue.length) return;
    if (auto && repeatOne && current) { startSong(current); return; }
    if (shuffle && queue.length > 1) {
      const others = queue.filter((s) => s.id !== currentId);
      startSong(others[Math.floor(Math.random() * others.length)]);
      return;
    }
    const idx = queue.findIndex((s) => s.id === currentId);
    /* Wraps around: after the last song comes the first again. */
    const next = idx === -1
      ? queue[dir === 1 ? 0 : queue.length - 1]
      : queue[(idx + dir + queue.length) % queue.length];
    startSong(next);
  }, [queue, repeatOne, current, shuffle, currentId, startSong]);

  /* Explicit Play / Pause / Stop for the music player. Play
   * resumes (or starts the playlist), Pause keeps your place in
   * the song, Stop halts and returns the song to its beginning. */
  const playMusic = () => {
    pauseBookAudio();
    const audio = audioRef.current;
    if (!current) {
      if (queue.length) startSong(queue[0]);
      else setStatus("No songs here yet — make one in Nebula Songforge first.");
      return;
    }
    if (!audio || playing) return;
    wantPlayRef.current = true;
    setStatus("");
    void audio.play().catch(() => setStatus("Playback was blocked — press Play again."));
  };

  const pauseMusic = () => {
    wantPlayRef.current = false;
    audioRef.current?.pause();
  };

  const stopMusic = () => {
    wantPlayRef.current = false;
    const audio = audioRef.current;
    if (audio) { audio.pause(); audio.currentTime = 0; }
    setPlaying(false);
    if (current) setStatus(`Stopped “${current.title}” — press Play to hear it from the beginning.`);
  };

  /* --- playlist editing (all on this device) --- */
  const createPlaylist = () => {
    const name = newName.trim() || `My playlist ${playlists.length + 1}`;
    const playlist: Playlist = {
      id: `pl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name,
      songIds: [],
    };
    setPlaylists((prev) => [...prev, playlist]);
    setActiveId(playlist.id);
    setNewName("");
    setRename(name);
    setStatus(`Playlist “${name}” created on this device — add songs below.`);
  };

  const selectPlaylist = (id: string) => {
    setActiveId(id);
    const found = playlists.find((p) => p.id === id);
    setRename(found ? found.name : "");
  };

  const saveRename = () => {
    if (!activePlaylist || !rename.trim()) return;
    setPlaylists((prev) => prev.map((p) =>
      p.id === activePlaylist.id ? { ...p, name: rename.trim() } : p));
    setStatus(`Playlist renamed to “${rename.trim()}”.`);
  };

  const deletePlaylist = () => {
    if (!activePlaylist) return;
    setPlaylists((prev) => prev.filter((p) => p.id !== activePlaylist.id));
    setActiveId("all");
    setStatus(`Playlist “${activePlaylist.name}” deleted from this device. Your songs are untouched.`);
  };

  const movePlaylist = (id: string, dir: 1 | -1) => {
    setPlaylists((prev) => {
      const idx = prev.findIndex((p) => p.id === id);
      const swap = idx + dir;
      if (idx === -1 || swap < 0 || swap >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[swap]] = [next[swap], next[idx]];
      return next;
    });
  };

  const moveSongInPlaylist = (songId: string, dir: 1 | -1) => {
    if (!activePlaylist) return;
    setPlaylists((prev) => prev.map((p) => {
      if (p.id !== activePlaylist.id) return p;
      const idx = p.songIds.indexOf(songId);
      const swap = idx + dir;
      if (idx === -1 || swap < 0 || swap >= p.songIds.length) return p;
      const songIds = [...p.songIds];
      [songIds[idx], songIds[swap]] = [songIds[swap], songIds[idx]];
      return { ...p, songIds };
    }));
  };

  const addToPlaylist = (song: Song) => {
    if (!activePlaylist) {
      setStatus("Pick or create a playlist first, then add songs to it.");
      return;
    }
    if (activePlaylist.songIds.includes(song.id)) {
      setStatus(`“${song.title}” is already in “${activePlaylist.name}”.`);
      return;
    }
    setPlaylists((prev) => prev.map((p) =>
      p.id === activePlaylist.id ? { ...p, songIds: [...p.songIds, song.id] } : p));
    setStatus(`Added “${song.title}” to “${activePlaylist.name}”.`);
  };

  const removeFromPlaylist = (song: Song) => {
    if (!activePlaylist) return;
    setPlaylists((prev) => prev.map((p) =>
      p.id === activePlaylist.id
        ? { ...p, songIds: p.songIds.filter((id) => id !== song.id) }
        : p));
    setStatus(`Removed “${song.title}” from “${activePlaylist.name}”. The song itself is untouched.`);
  };

  /* --- audiobooks: player (all on this device) --- */
  const persistBookPosition = useCallback(() => {
    const audio = bookAudioRef.current;
    /* Never save mid-switch: a pause fired by the src change would
     * otherwise wipe the incoming chapter's saved position. */
    if (!audio || !currentBook || !currentChapter || bookStopRef.current
      || pendingSeekRef.current !== null || audio.readyState === 0) return;
    const nearEnd = Number.isFinite(audio.duration) && audio.duration > 0
      && audio.currentTime >= audio.duration - 5;
    saveResumePosition(
      resumeKey(currentBook, chapterIndex),
      nearEnd ? null : audio.currentTime,
    );
  }, [currentBook, currentChapter, chapterIndex]);

  /* Start (or resume) one chapter of one title. A saved position
   * for that title+chapter is picked up where you left off. */
  const startChapter = useCallback((book: Audiobook, index: number, fromStart = false) => {
    const chapter = book.chapters[index];
    if (!chapter) {
      setBookStatus(`“${book.title}” has no narrated chapters saved on this device yet — open Lunachapter Tales to narrate one.`);
      return;
    }
    pauseMusicAudio();
    wantBookPlayRef.current = true;
    bookStopRef.current = false;
    setBookStatus("");
    const saved = fromStart ? 0 : (loadResumePositions()[resumeKey(book, index)] ?? 0);
    if (book.id === currentBookId && index === chapterIndex) {
      const audio = bookAudioRef.current;
      if (audio) {
        if (fromStart) audio.currentTime = 0;
        else if (saved > 3 && Math.abs(audio.currentTime - saved) > 2) audio.currentTime = saved;
        void audio.play().catch(() => setBookStatus("Playback was blocked — press Play again."));
      }
      return;
    }
    /* Switching away keeps the place in the chapter you leave. */
    persistBookPosition();
    pendingSeekRef.current = saved > 3 ? saved : null;
    setCurrentBookId(book.id);
    setChapterIndex(index);
  }, [currentBookId, chapterIndex, pauseMusicAudio, persistBookPosition]);

  /* New current chapter: load it, restore its saved position and
   * play if that is what was asked. */
  useEffect(() => {
    const audio = bookAudioRef.current;
    if (!audio || !currentChapter) return;
    if (pendingSeekRef.current !== null && audio.readyState >= 1) {
      audio.currentTime = pendingSeekRef.current;
      pendingSeekRef.current = null;
    }
    if (wantBookPlayRef.current) {
      void audio.play().catch(() => {
        setBookPlaying(false);
        setBookStatus("Playback was blocked — press Play again.");
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentBookId, chapterIndex]);

  /* Explicit Play / Pause / Stop for the audiobook player. Pause
   * keeps your place (saved on this device); Stop returns this
   * chapter to its beginning and clears its saved position. */
  const playBook = () => {
    if (!currentBook || !currentChapter) {
      const first = bookQueue.find((b) => b.chapters.length > 0);
      if (first) startChapter(first, 0);
      else setBookStatus("No audiobooks here yet — make one in Lunachapter Tales first.");
      return;
    }
    if (bookPlaying) return;
    startChapter(currentBook, chapterIndex);
  };

  const pauseBook = () => {
    wantBookPlayRef.current = false;
    bookAudioRef.current?.pause();
    persistBookPosition();
  };

  const stopBook = () => {
    wantBookPlayRef.current = false;
    bookStopRef.current = true;
    const audio = bookAudioRef.current;
    if (audio) { audio.pause(); audio.currentTime = 0; }
    if (currentBook && currentChapter) {
      saveResumePosition(resumeKey(currentBook, chapterIndex), null);
      setBookStatus(`Stopped “${currentBook.title}” — ${currentChapter.title} is back at its beginning. Press Play to listen again.`);
    }
    setBookPlaying(false);
  };

  /* Skip a chapter, crossing into the next/previous title in the
   * playlist at a title's edge (wrapping at the playlist's ends). */
  const stepChapter = useCallback((dir: 1 | -1) => {
    const playable = bookQueue.filter((b) => b.chapters.length > 0);
    if (!playable.length) return;
    if (!currentBook) {
      const book = dir === 1 ? playable[0] : playable[playable.length - 1];
      startChapter(book, dir === 1 ? 0 : book.chapters.length - 1);
      return;
    }
    const nextIndex = chapterIndex + dir;
    if (nextIndex >= 0 && nextIndex < currentBook.chapters.length) {
      startChapter(currentBook, nextIndex);
      return;
    }
    const at = playable.findIndex((b) => b.id === currentBook.id);
    const book = at === -1
      ? playable[dir === 1 ? 0 : playable.length - 1]
      : playable[(at + dir + playable.length) % playable.length];
    startChapter(book, dir === 1 ? 0 : book.chapters.length - 1);
  }, [bookQueue, currentBook, chapterIndex, startChapter]);

  const onChapterEnded = () => {
    if (!currentBook || !currentChapter) return;
    saveResumePosition(resumeKey(currentBook, chapterIndex), null);
    if (bookEndMode === "loop-chapter") {
      startChapter(currentBook, chapterIndex, true);
    } else if (bookEndMode === "loop-title") {
      const next = chapterIndex + 1 < currentBook.chapters.length ? chapterIndex + 1 : 0;
      startChapter(currentBook, next, next === 0);
    } else {
      /* Continue: next chapter, then the next title in the
       * playlist, wrapping back to the first title. */
      stepChapter(1);
    }
  };

  /* --- audiobook playlist editing (all on this device) --- */
  const createBookPlaylist = () => {
    const name = newBookPlaylistName.trim() || `My audiobook playlist ${bookPlaylists.length + 1}`;
    const playlist: AudiobookPlaylist = {
      id: `abpl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name,
      bookIds: [],
    };
    setBookPlaylists((prev) => [...prev, playlist]);
    setActiveBookPlaylistId(playlist.id);
    setNewBookPlaylistName("");
    setRenameBookPlaylist(name);
    setBookStatus(`Audiobook playlist “${name}” created on this device — add titles below.`);
  };

  const selectBookPlaylist = (id: string) => {
    setActiveBookPlaylistId(id);
    const found = bookPlaylists.find((p) => p.id === id);
    setRenameBookPlaylist(found ? found.name : "");
  };

  const saveRenameBookPlaylist = () => {
    if (!activeBookPlaylist || !renameBookPlaylist.trim()) return;
    setBookPlaylists((prev) => prev.map((p) =>
      p.id === activeBookPlaylist.id ? { ...p, name: renameBookPlaylist.trim() } : p));
    setBookStatus(`Audiobook playlist renamed to “${renameBookPlaylist.trim()}”.`);
  };

  const deleteBookPlaylist = () => {
    if (!activeBookPlaylist) return;
    setBookPlaylists((prev) => prev.filter((p) => p.id !== activeBookPlaylist.id));
    setActiveBookPlaylistId("all");
    setBookStatus(`Audiobook playlist “${activeBookPlaylist.name}” deleted from this device. Your audiobooks are untouched.`);
  };

  const moveBookPlaylist = (id: string, dir: 1 | -1) => {
    setBookPlaylists((prev) => {
      const idx = prev.findIndex((p) => p.id === id);
      const swap = idx + dir;
      if (idx === -1 || swap < 0 || swap >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[swap]] = [next[swap], next[idx]];
      return next;
    });
  };

  const moveBookInPlaylist = (bookId: string, dir: 1 | -1) => {
    if (!activeBookPlaylist) return;
    setBookPlaylists((prev) => prev.map((p) => {
      if (p.id !== activeBookPlaylist.id) return p;
      const idx = p.bookIds.indexOf(bookId);
      const swap = idx + dir;
      if (idx === -1 || swap < 0 || swap >= p.bookIds.length) return p;
      const bookIds = [...p.bookIds];
      [bookIds[idx], bookIds[swap]] = [bookIds[swap], bookIds[idx]];
      return { ...p, bookIds };
    }));
  };

  const addBookToPlaylist = (book: Audiobook) => {
    if (!activeBookPlaylist) {
      setBookStatus("Pick or create an audiobook playlist first, then add titles to it.");
      return;
    }
    if (activeBookPlaylist.bookIds.includes(book.id)) {
      setBookStatus(`“${book.title}” is already in “${activeBookPlaylist.name}”.`);
      return;
    }
    setBookPlaylists((prev) => prev.map((p) =>
      p.id === activeBookPlaylist.id ? { ...p, bookIds: [...p.bookIds, book.id] } : p));
    setBookStatus(`Added “${book.title}” to “${activeBookPlaylist.name}”.`);
  };

  const removeBookFromPlaylist = (book: Audiobook) => {
    if (!activeBookPlaylist) return;
    setBookPlaylists((prev) => prev.map((p) =>
      p.id === activeBookPlaylist.id
        ? { ...p, bookIds: p.bookIds.filter((id) => id !== book.id) }
        : p));
    setBookStatus(`Removed “${book.title}” from “${activeBookPlaylist.name}”. The audiobook itself is untouched.`);
  };

  const controls = (
    <div className="mt-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="Music playback controls">
      <button type="button" className={BTN} aria-label="Previous song"
        disabled={!queue.length} onClick={() => step(-1)}>
        <span aria-hidden>⏮️</span>
      </button>
      <button type="button" className={BTN}
        aria-label={`Play ${current?.title ?? queue[0]?.title ?? "music"}`}
        disabled={(!queue.length && !current) || playing} onClick={playMusic}>
        <span aria-hidden>▶️</span> Play
      </button>
      <button type="button" className={BTN}
        aria-label={`Pause ${current?.title ?? "music"}`}
        disabled={!playing} onClick={pauseMusic}>
        <span aria-hidden>⏸️</span> Pause
      </button>
      <button type="button" className={BTN}
        aria-label={`Stop ${current?.title ?? "music"}`}
        disabled={!current} onClick={stopMusic}>
        <span aria-hidden>⏹️</span> Stop
      </button>
      <button type="button" className={BTN} aria-label="Next song"
        disabled={!queue.length} onClick={() => step(1)}>
        <span aria-hidden>⏭️</span>
      </button>
      <button type="button" className={BTN} aria-pressed={shuffle}
        aria-label={shuffle ? "Shuffle on — turn shuffle off" : "Shuffle off — turn shuffle on"}
        onClick={() => setShuffle((v) => !v)}>
        <span aria-hidden>🔀{shuffle ? " ✓" : ""}</span>
      </button>
      <button type="button" className={BTN} aria-pressed={repeatOne}
        aria-label={repeatOne ? "Repeat this song on — turn repeat-one off" : "Repeat this song off — turn repeat-one on"}
        onClick={() => setRepeatOne((v) => !v)}>
        <span aria-hidden>🔂{repeatOne ? " ✓" : ""}</span>
      </button>
      <button type="button" className={BTN} aria-pressed={muted}
        aria-label={muted ? "Unmute music" : "Mute music"}
        onClick={() => setMuted((v) => !v)}>
        <span aria-hidden>{muted ? "🔇" : "🔊"}</span>
      </button>
      <label className="flex min-h-[44px] items-center gap-2 text-[12px] text-slate-300">
        Volume
        <input type="range" min={0} max={1} step={0.05} value={volume}
          aria-label="Music volume"
          onChange={(e) => { setVolume(Number(e.target.value)); setMuted(false); }}
          className="min-h-[44px] w-24 accent-fuchsia-400" />
      </label>
    </div>
  );

  const panel = (
    <div className="mt-3 rounded-2xl border border-fuchsia-300/25 bg-fuchsia-400/5 px-3 py-3">
      <h4 className="font-semibold text-white">
        {playing ? "🎧 " : "🎵 "}My music — playlists
      </h4>
      <p className="mt-1 text-[13px] text-slate-300">
        Songs you made in the studio, saved on this device. Playlists
        you build here also live on this device and do not sync to
        your account yet — studio creations saved to your account
        library stay there as before. Listening to your own music is
        free, and it keeps playing while you play with this menu
        closed. Making new songs in Nebula Songforge uses the usual
        generation credits, charged only on success.
        {isOwner ? " Owner James: always 0 credits." : ""}
      </p>

      {playing && current && (
        <p role="status" className="mt-2 rounded-xl bg-white/5 px-2.5 py-2 text-[12px] text-fuchsia-100">
          🎧 Headphones on — your avatar puts its headphones on, so
          people nearby can see you are listening. In first-person
          view this 🎧 shows on your wrist HUD instead, and your
          companion grooves along beside you.
        </p>
      )}

      {songs.length === 0 ? (
        <div className="mt-2">
          <p className="text-[13px] text-slate-300">
            No songs on this device yet — nothing fake here. Make your
            first song and it will show up in this library, ready to
            playlist and play anywhere.
          </p>
          <Link href="/music"
            aria-label="Open Nebula Songforge to make your first song"
            className="mt-2 flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-fuchsia-600/80 px-3 py-2 font-semibold text-white hover:bg-fuchsia-500/80">
            <span aria-hidden>🎵</span> Make a song in Nebula Songforge
          </Link>
        </div>
      ) : (
        <>
          <p className="mt-2 text-sm text-slate-200" role="status">
            {current
              ? <>{playing ? "🎧 Now playing: " : "Paused: "}<span className="font-semibold">{current.title}</span>
                  {activePlaylist ? <> · from “{activePlaylist.name}”</> : <> · from all my songs</>}</>
              : "Pick any song below to start listening."}
          </p>
          {controls}
          <p className="mt-1 text-[11px] text-slate-400">
            Playlists loop: after the last song, the first one plays
            again{shuffle ? " (shuffle picks the next song at random)" : ""}
            {repeatOne ? ", and repeat-one keeps this song going" : ""}.
          </p>

          {current?.lyrics ? (
            <div className="mt-2">
              <button type="button" className={SMALL_BTN} aria-pressed={showLyrics}
                aria-label={showLyrics ? "Hide captions and lyrics" : "Show captions and lyrics"}
                onClick={() => setShowLyrics((v) => !v)}>
                <span aria-hidden>💬</span> Captions / lyrics {showLyrics ? "✓" : ""}
              </button>
              {showLyrics && (
                <div aria-label={`Lyrics for ${current.title}`}
                  className="mt-1.5 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-xl bg-black/30 px-3 py-2 text-[13px] text-slate-100">
                  {current.lyrics}
                </div>
              )}
            </div>
          ) : current ? (
            <p className="mt-1.5 text-[11px] text-slate-400">
              No captions or lyrics were saved with this song.
            </p>
          ) : null}

          {/* Playlists: create, name, reorder */}
          <h5 className="mt-4 font-semibold text-white">Playlists on this device</h5>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <input value={newName} onChange={(e) => setNewName(e.target.value)}
              aria-label="Name for a new playlist" placeholder="New playlist name"
              className="min-h-[44px] min-w-0 flex-1 rounded-2xl bg-white/10 px-3 py-2 text-sm text-white placeholder:text-slate-400" />
            <button type="button" onClick={createPlaylist}
              aria-label="Create a new playlist with the name you typed"
              className="flex min-h-[44px] items-center rounded-2xl bg-fuchsia-600/80 px-4 font-semibold text-white hover:bg-fuchsia-500/80">
              Create playlist
            </button>
          </div>
          <ul className="mt-2 space-y-1.5" aria-label="Your playlists">
            <li className="flex items-center gap-1.5">
              <button type="button" aria-pressed={activeId === "all"}
                aria-label={`All my songs, ${songs.length} song${songs.length === 1 ? "" : "s"}`}
                onClick={() => selectPlaylist("all")}
                className={`flex min-h-[44px] flex-1 items-center gap-2 rounded-2xl px-3 py-2 text-left font-medium ${activeId === "all" ? "bg-fuchsia-600/70 text-white" : "bg-white/5 hover:bg-fuchsia-600/40"}`}>
                <span aria-hidden>🎶</span> All my songs ({songs.length})
              </button>
            </li>
            {playlists.map((p, i) => (
              <li key={p.id} className="flex items-center gap-1.5">
                <button type="button" aria-pressed={activeId === p.id}
                  aria-label={`Playlist ${p.name}, ${p.songIds.length} song${p.songIds.length === 1 ? "" : "s"}`}
                  onClick={() => selectPlaylist(p.id)}
                  className={`flex min-h-[44px] min-w-0 flex-1 items-center gap-2 rounded-2xl px-3 py-2 text-left font-medium ${activeId === p.id ? "bg-fuchsia-600/70 text-white" : "bg-white/5 hover:bg-fuchsia-600/40"}`}>
                  <span aria-hidden>🎧</span>
                  <span className="truncate">{p.name} ({p.songIds.length})</span>
                </button>
                <button type="button" className={SMALL_BTN} disabled={i === 0}
                  aria-label={`Move playlist ${p.name} up`}
                  onClick={() => movePlaylist(p.id, -1)}>
                  <span aria-hidden>⬆️</span>
                </button>
                <button type="button" className={SMALL_BTN} disabled={i === playlists.length - 1}
                  aria-label={`Move playlist ${p.name} down`}
                  onClick={() => movePlaylist(p.id, 1)}>
                  <span aria-hidden>⬇️</span>
                </button>
              </li>
            ))}
          </ul>

          {activePlaylist && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              <input value={rename} onChange={(e) => setRename(e.target.value)}
                aria-label={`Rename playlist ${activePlaylist.name}`}
                className="min-h-[44px] min-w-0 flex-1 rounded-2xl bg-white/10 px-3 py-2 text-sm text-white" />
              <button type="button" onClick={saveRename}
                aria-label={`Save the new name for playlist ${activePlaylist.name}`}
                className="flex min-h-[44px] items-center rounded-2xl bg-white/10 px-4 font-medium text-white hover:bg-fuchsia-600/50">
                Rename
              </button>
              <button type="button" onClick={deletePlaylist}
                aria-label={`Delete playlist ${activePlaylist.name} from this device`}
                className="flex min-h-[44px] items-center rounded-2xl bg-white/5 px-4 font-medium text-rose-200 hover:bg-rose-600/40">
                Delete playlist
              </button>
            </div>
          )}

          {/* Songs in the selected playlist, in play order */}
          {activePlaylist && (
            <>
              <h5 className="mt-4 font-semibold text-white">
                In “{activePlaylist.name}” — play order
              </h5>
              {queue.length === 0 ? (
                <p className="mt-1 text-[13px] text-slate-300">
                  This playlist is empty. Add songs from “All my songs”
                  below.
                </p>
              ) : (
                <ul className="mt-1.5 space-y-1.5" aria-label={`Songs in playlist ${activePlaylist.name}`}>
                  {queue.map((song, i) => (
                    <li key={song.id} className="flex items-center gap-1.5">
                      <button type="button"
                        aria-label={`Play ${song.title} from playlist ${activePlaylist.name}`}
                        aria-current={currentId === song.id || undefined}
                        onClick={() => startSong(song)}
                        className={`flex min-h-[44px] min-w-0 flex-1 items-center gap-2 rounded-2xl px-3 py-2 text-left font-medium ${currentId === song.id ? "bg-fuchsia-600/70 text-white" : "bg-white/5 hover:bg-fuchsia-600/40"}`}>
                        <span aria-hidden>{currentId === song.id && playing ? "🎧" : "▶️"}</span>
                        <span className="truncate">{i + 1}. {song.title}</span>
                      </button>
                      <button type="button" className={SMALL_BTN} disabled={i === 0}
                        aria-label={`Move ${song.title} up in playlist ${activePlaylist.name}`}
                        onClick={() => moveSongInPlaylist(song.id, -1)}>
                        <span aria-hidden>⬆️</span>
                      </button>
                      <button type="button" className={SMALL_BTN} disabled={i === queue.length - 1}
                        aria-label={`Move ${song.title} down in playlist ${activePlaylist.name}`}
                        onClick={() => moveSongInPlaylist(song.id, 1)}>
                        <span aria-hidden>⬇️</span>
                      </button>
                      <button type="button" className={SMALL_BTN}
                        aria-label={`Remove ${song.title} from playlist ${activePlaylist.name}`}
                        onClick={() => removeFromPlaylist(song)}>
                        <span aria-hidden>✕</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {/* Every song you made on this device */}
          <h5 className="mt-4 font-semibold text-white">All my songs</h5>
          <ul className="mt-1.5 space-y-1.5" aria-label="All songs you made on this device">
            {songs.map((song) => (
              <li key={song.id} className="flex items-center gap-1.5">
                <button type="button"
                  aria-label={`Play ${song.title}`}
                  aria-current={currentId === song.id || undefined}
                  onClick={() => { setActiveId("all"); startSong(song); }}
                  className={`flex min-h-[44px] min-w-0 flex-1 items-center gap-2 rounded-2xl px-3 py-2 text-left font-medium ${currentId === song.id ? "bg-fuchsia-600/70 text-white" : "bg-white/5 hover:bg-fuchsia-600/40"}`}>
                  <span aria-hidden>{currentId === song.id && playing ? "🎧" : "▶️"}</span>
                  <span className="truncate">{song.title}</span>
                </button>
                <button type="button" className={SMALL_BTN}
                  aria-label={activePlaylist
                    ? `Add ${song.title} to playlist ${activePlaylist.name}`
                    : `Add ${song.title} to a playlist — pick or create one first`}
                  onClick={() => addToPlaylist(song)}>
                  <span aria-hidden>＋</span> Add
                </button>
              </li>
            ))}
          </ul>
          <Link href="/music"
            aria-label="Open Nebula Songforge to make more songs"
            className="mt-3 flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-white/5 px-3 py-2 font-medium text-white hover:bg-fuchsia-600/40">
            <span aria-hidden>🎵</span> Make more in Nebula Songforge
          </Link>
        </>
      )}

      {status && (
        <p role="status" className="mt-2 rounded-xl bg-white/5 px-2.5 py-2 text-[12px] text-cyan-100">
          {status}
        </p>
      )}

      {/* Audiobooks: a separate section with its own playlists and
          player, earbuds instead of headphones. */}
      <div className="mt-5 border-t border-cyan-300/25 pt-4">
        <h4 className="flex items-center gap-2 font-semibold text-white">
          <EarbudsIcon className={`h-6 w-6 ${bookPlaying ? "text-cyan-300" : "text-slate-300"}`} />
          My audiobooks — playlists
          {bookPlaying && (
            <span role="status" className="rounded-full bg-cyan-500/30 px-2.5 py-1 text-[11px] font-semibold text-cyan-100">
              Earbuds in — listening
            </span>
          )}
        </h4>
        <p className="mt-1 text-[13px] text-slate-300">
          Audiobooks you made in Lunachapter Tales, saved on this
          device. Playlists you build here and your place in each
          chapter also live on this device and do not sync to your
          account yet. Listening to your own audiobooks is free
          {isOwner ? " — owner James: always 0 credits" : ""}, and
          it keeps playing while you play with this menu closed.
          Chapters narrated with your browser voice are free;
          chapters made with Rewind synthesis keep the existing
          Lunachapter charge (20-credit base with tier discounts,
          success-only) and that lane is key-pending until its key
          is connected, so nothing is charged for it yet.
        </p>

        {bookPlaying && currentBook && currentChapter && (
          <p role="status" className="mt-2 flex items-start gap-2 rounded-xl bg-white/5 px-2.5 py-2 text-[12px] text-cyan-100">
            <EarbudsIcon className="mt-0.5 h-5 w-5 shrink-0 text-cyan-300" />
            <span>
              Earbuds in — your avatar pops its earbuds in, so people
              nearby can see you are listening to a story (music
              shows 🎧 headphones instead). In first-person view the
              earbuds show on your wrist HUD, and your companion
              listens along beside you.
            </span>
          </p>
        )}

        {books.length === 0 ? (
          <div className="mt-2">
            <p className="text-[13px] text-slate-300">
              No audiobooks on this device yet — nothing fake here.
              Make your first one and it will show up in this
              library, ready to playlist and listen to anywhere.
            </p>
            <Link href="/audiobooks"
              aria-label="Open Lunachapter Tales to make your first audiobook"
              className="mt-2 flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-cyan-600/80 px-3 py-2 font-semibold text-white hover:bg-cyan-500/80">
              <span aria-hidden>📚</span> Make an audiobook in Lunachapter Tales
            </Link>
          </div>
        ) : (
          <>
            <p className="mt-2 text-sm text-slate-200" role="status">
              {currentBook && currentChapter
                ? <>{bookPlaying ? "Now listening: " : "Paused: "}
                    <span className="font-semibold">{currentBook.title}</span>
                    {" — "}{currentChapter.title}
                    {activeBookPlaylist ? <> · from “{activeBookPlaylist.name}”</> : <> · from all my audiobooks</>}</>
                : "Pick any title or chapter below to start listening."}
            </p>

            <div className="mt-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="Audiobook playback controls">
              <button type="button" className={BTN} aria-label="Previous chapter"
                disabled={!bookQueue.some((b) => b.chapters.length > 0)}
                onClick={() => stepChapter(-1)}>
                <span aria-hidden>⏮️</span>
              </button>
              <button type="button" className={BTN}
                aria-label={`Play ${currentBook?.title ?? bookQueue[0]?.title ?? "audiobook"}${currentChapter ? `, ${currentChapter.title}` : ""}`}
                disabled={bookPlaying || !bookQueue.some((b) => b.chapters.length > 0)}
                onClick={playBook}>
                <span aria-hidden>▶️</span> Play
              </button>
              <button type="button" className={BTN}
                aria-label={`Pause ${currentBook?.title ?? "audiobook"}`}
                disabled={!bookPlaying} onClick={pauseBook}>
                <span aria-hidden>⏸️</span> Pause
              </button>
              <button type="button" className={BTN}
                aria-label={`Stop ${currentBook?.title ?? "audiobook"}`}
                disabled={!currentBook} onClick={stopBook}>
                <span aria-hidden>⏹️</span> Stop
              </button>
              <button type="button" className={BTN} aria-label="Next chapter"
                disabled={!bookQueue.some((b) => b.chapters.length > 0)}
                onClick={() => stepChapter(1)}>
                <span aria-hidden>⏭️</span>
              </button>
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              Pause keeps your place in the chapter, saved on this
              device for each title and chapter. Stop returns the
              chapter to its beginning.
            </p>

            <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="What happens when a chapter ends">
              {([
                ["continue", "Continue: next chapter, then next title"],
                ["loop-chapter", "Loop this chapter"],
                ["loop-title", "Loop this title"],
              ] as [BookEndMode, string][]).map(([mode, label]) => (
                <button key={mode} type="button" aria-pressed={bookEndMode === mode}
                  aria-label={`${label}${bookEndMode === mode ? " (selected)" : ""}`}
                  onClick={() => setBookEndMode(mode)}
                  className={`flex min-h-[44px] items-center rounded-full px-3 text-sm font-medium text-white ${bookEndMode === mode ? "bg-cyan-600/80" : "bg-white/5 hover:bg-cyan-600/40"}`}>
                  {label}{bookEndMode === mode ? " ✓" : ""}
                </button>
              ))}
            </div>

            {currentChapter?.transcript ? (
              <div className="mt-2">
                <button type="button" className={SMALL_BTN} aria-pressed={showTranscript}
                  aria-label={showTranscript ? "Hide captions and transcript" : "Show captions and transcript"}
                  onClick={() => setShowTranscript((v) => !v)}>
                  <span aria-hidden>💬</span> Captions / transcript {showTranscript ? "✓" : ""}
                </button>
                {showTranscript && (
                  <div aria-label={`Transcript for ${currentBook?.title ?? "audiobook"}, ${currentChapter.title}`}
                    className="mt-1.5 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-xl bg-black/30 px-3 py-2 text-[13px] text-slate-100">
                    {currentChapter.transcript}
                  </div>
                )}
              </div>
            ) : currentChapter ? (
              <p className="mt-1.5 text-[11px] text-slate-400">
                No captions or transcript were saved with this chapter.
              </p>
            ) : null}

            {/* Audiobook playlists: create, name, reorder */}
            <h5 className="mt-4 font-semibold text-white">Audiobook playlists on this device</h5>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <input value={newBookPlaylistName} onChange={(e) => setNewBookPlaylistName(e.target.value)}
                aria-label="Name for a new audiobook playlist" placeholder="New audiobook playlist name"
                className="min-h-[44px] min-w-0 flex-1 rounded-2xl bg-white/10 px-3 py-2 text-sm text-white placeholder:text-slate-400" />
              <button type="button" onClick={createBookPlaylist}
                aria-label="Create a new audiobook playlist with the name you typed"
                className="flex min-h-[44px] items-center rounded-2xl bg-cyan-600/80 px-4 font-semibold text-white hover:bg-cyan-500/80">
                Create playlist
              </button>
            </div>
            <ul className="mt-2 space-y-1.5" aria-label="Your audiobook playlists">
              <li className="flex items-center gap-1.5">
                <button type="button" aria-pressed={activeBookPlaylistId === "all"}
                  aria-label={`All my audiobooks, ${books.length} title${books.length === 1 ? "" : "s"}`}
                  onClick={() => selectBookPlaylist("all")}
                  className={`flex min-h-[44px] flex-1 items-center gap-2 rounded-2xl px-3 py-2 text-left font-medium ${activeBookPlaylistId === "all" ? "bg-cyan-600/70 text-white" : "bg-white/5 hover:bg-cyan-600/40"}`}>
                  <span aria-hidden>📚</span> All my audiobooks ({books.length})
                </button>
              </li>
              {bookPlaylists.map((p, i) => (
                <li key={p.id} className="flex items-center gap-1.5">
                  <button type="button" aria-pressed={activeBookPlaylistId === p.id}
                    aria-label={`Audiobook playlist ${p.name}, ${p.bookIds.length} title${p.bookIds.length === 1 ? "" : "s"}`}
                    onClick={() => selectBookPlaylist(p.id)}
                    className={`flex min-h-[44px] min-w-0 flex-1 items-center gap-2 rounded-2xl px-3 py-2 text-left font-medium ${activeBookPlaylistId === p.id ? "bg-cyan-600/70 text-white" : "bg-white/5 hover:bg-cyan-600/40"}`}>
                    <EarbudsIcon className="h-5 w-5 shrink-0" />
                    <span className="truncate">{p.name} ({p.bookIds.length})</span>
                  </button>
                  <button type="button" className={SMALL_BTN} disabled={i === 0}
                    aria-label={`Move audiobook playlist ${p.name} up`}
                    onClick={() => moveBookPlaylist(p.id, -1)}>
                    <span aria-hidden>⬆️</span>
                  </button>
                  <button type="button" className={SMALL_BTN} disabled={i === bookPlaylists.length - 1}
                    aria-label={`Move audiobook playlist ${p.name} down`}
                    onClick={() => moveBookPlaylist(p.id, 1)}>
                    <span aria-hidden>⬇️</span>
                  </button>
                </li>
              ))}
            </ul>

            {activeBookPlaylist && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                <input value={renameBookPlaylist} onChange={(e) => setRenameBookPlaylist(e.target.value)}
                  aria-label={`Rename audiobook playlist ${activeBookPlaylist.name}`}
                  className="min-h-[44px] min-w-0 flex-1 rounded-2xl bg-white/10 px-3 py-2 text-sm text-white" />
                <button type="button" onClick={saveRenameBookPlaylist}
                  aria-label={`Save the new name for audiobook playlist ${activeBookPlaylist.name}`}
                  className="flex min-h-[44px] items-center rounded-2xl bg-white/10 px-4 font-medium text-white hover:bg-cyan-600/50">
                  Rename
                </button>
                <button type="button" onClick={deleteBookPlaylist}
                  aria-label={`Delete audiobook playlist ${activeBookPlaylist.name} from this device`}
                  className="flex min-h-[44px] items-center rounded-2xl bg-white/5 px-4 font-medium text-rose-200 hover:bg-rose-600/40">
                  Delete playlist
                </button>
              </div>
            )}

            {/* Titles in the selected playlist, in play order, with
                every chapter pickable. */}
            <h5 className="mt-4 font-semibold text-white">
              {activeBookPlaylist ? <>In “{activeBookPlaylist.name}” — play order</> : "All my audiobooks"}
            </h5>
            {bookQueue.length === 0 ? (
              <p className="mt-1 text-[13px] text-slate-300">
                This playlist is empty. Add titles from “All my
                audiobooks” below.
              </p>
            ) : (
              <ul className="mt-1.5 space-y-2" aria-label={activeBookPlaylist ? `Audiobooks in playlist ${activeBookPlaylist.name}` : "All audiobooks you made on this device"}>
                {bookQueue.map((book, i) => (
                  <li key={book.id} className="rounded-2xl bg-white/5 px-2 py-2">
                    <div className="flex items-center gap-1.5">
                      <button type="button"
                        aria-label={`Play ${book.title}`}
                        aria-current={currentBookId === book.id || undefined}
                        disabled={book.chapters.length === 0}
                        onClick={() => startChapter(book, 0)}
                        className={`flex min-h-[44px] min-w-0 flex-1 items-center gap-2 rounded-2xl px-3 py-2 text-left font-medium disabled:opacity-40 ${currentBookId === book.id ? "bg-cyan-600/70 text-white" : "bg-white/5 hover:bg-cyan-600/40"}`}>
                        {currentBookId === book.id && bookPlaying
                          ? <EarbudsIcon className="h-5 w-5 shrink-0 text-cyan-200" />
                          : <span aria-hidden>▶️</span>}
                        <span className="truncate">
                          {activeBookPlaylist ? `${i + 1}. ` : ""}{book.title}
                          <span className="text-slate-300"> · {book.chapters.length} chapter{book.chapters.length === 1 ? "" : "s"}</span>
                        </span>
                      </button>
                      {activeBookPlaylist ? (
                        <>
                          <button type="button" className={SMALL_BTN} disabled={i === 0}
                            aria-label={`Move ${book.title} up in audiobook playlist ${activeBookPlaylist.name}`}
                            onClick={() => moveBookInPlaylist(book.id, -1)}>
                            <span aria-hidden>⬆️</span>
                          </button>
                          <button type="button" className={SMALL_BTN} disabled={i === bookQueue.length - 1}
                            aria-label={`Move ${book.title} down in audiobook playlist ${activeBookPlaylist.name}`}
                            onClick={() => moveBookInPlaylist(book.id, 1)}>
                            <span aria-hidden>⬇️</span>
                          </button>
                          <button type="button" className={SMALL_BTN}
                            aria-label={`Remove ${book.title} from audiobook playlist ${activeBookPlaylist.name}`}
                            onClick={() => removeBookFromPlaylist(book)}>
                            <span aria-hidden>✕</span>
                          </button>
                        </>
                      ) : null}
                    </div>
                    {book.chapters.length === 0 ? (
                      <p className="mt-1 px-2 text-[12px] text-slate-400">
                        No narrated chapters saved on this device yet —
                        open Lunachapter Tales to narrate one.
                      </p>
                    ) : (
                      <ul className="mt-1.5 max-h-48 space-y-1 overflow-y-auto" aria-label={`Chapters of ${book.title}`}>
                        {book.chapters.map((chapter, ci) => (
                          <li key={`${book.id}-${ci}`}>
                            <button type="button"
                              aria-label={`Play ${book.title}, ${chapter.title}`}
                              aria-current={(currentBookId === book.id && chapterIndex === ci) || undefined}
                              onClick={() => startChapter(book, ci)}
                              className={`flex min-h-[44px] w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium ${currentBookId === book.id && chapterIndex === ci ? "bg-cyan-600/70 text-white" : "bg-black/20 hover:bg-cyan-600/40"}`}>
                              {currentBookId === book.id && chapterIndex === ci && bookPlaying
                                ? <EarbudsIcon className="h-5 w-5 shrink-0 text-cyan-200" />
                                : <span aria-hidden>▶️</span>}
                              <span className="truncate">{ci + 1}. {chapter.title}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {/* Add any title to the selected playlist. */}
            {activeBookPlaylist && (
              <>
                <h5 className="mt-4 font-semibold text-white">All my audiobooks</h5>
                <ul className="mt-1.5 space-y-1.5" aria-label="All audiobooks you made on this device">
                  {books.map((book) => (
                    <li key={book.id} className="flex items-center gap-1.5">
                      <span className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 rounded-2xl bg-white/5 px-3 py-2 font-medium">
                        <span aria-hidden>📚</span>
                        <span className="truncate">{book.title}</span>
                      </span>
                      <button type="button" className={SMALL_BTN}
                        aria-label={`Add ${book.title} to audiobook playlist ${activeBookPlaylist.name}`}
                        onClick={() => addBookToPlaylist(book)}>
                        <span aria-hidden>＋</span> Add
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <Link href="/audiobooks"
              aria-label="Open Lunachapter Tales to make more audiobooks"
              className="mt-3 flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-white/5 px-3 py-2 font-medium text-white hover:bg-cyan-600/40">
              <span aria-hidden>📚</span> Make more in Lunachapter Tales
            </Link>
          </>
        )}

        {bookStatus && (
          <p role="status" className="mt-2 rounded-xl bg-white/5 px-2.5 py-2 text-[12px] text-cyan-100">
            {bookStatus}
          </p>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* The one audio element: always mounted in the HUD, so music
          keeps playing while you play with the menu closed. */}
      <audio
        ref={audioRef}
        src={current?.url}
        preload="auto"
        aria-label={current ? `Music player — ${current.title}` : "Music player"}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => step(1, true)}
        onError={() => {
          if (current) {
            setPlaying(false);
            setStatus(`Could not play “${current.title}” from this device — try the next song.`);
          }
        }}
      />
      {/* The audiobook audio element: also always mounted in the
          HUD, so a story keeps playing while you play with the
          menu closed. Starting one player pauses the other. */}
      <audio
        ref={bookAudioRef}
        src={currentChapter?.url}
        preload="auto"
        aria-label={currentBook && currentChapter
          ? `Audiobook player — ${currentBook.title}, ${currentChapter.title}`
          : "Audiobook player"}
        onPlay={() => { pauseMusicAudio(); setBookPlaying(true); }}
        onPause={() => { setBookPlaying(false); persistBookPosition(); }}
        onLoadedMetadata={(e) => {
          if (pendingSeekRef.current !== null) {
            e.currentTarget.currentTime = pendingSeekRef.current;
            pendingSeekRef.current = null;
          }
        }}
        onTimeUpdate={(e) => {
          const now = e.currentTarget.currentTime;
          if (Math.abs(now - lastResumeSaveRef.current) >= 5) {
            lastResumeSaveRef.current = now;
            persistBookPosition();
          }
        }}
        onEnded={onChapterEnded}
        onError={() => {
          if (currentBook && currentChapter) {
            setBookPlaying(false);
            setBookStatus(`Could not play “${currentBook.title}” — ${currentChapter.title} from this device. Try the next chapter.`);
          }
        }}
      />
      {/* Compact players under the Menu button while the menu is
          closed: 🎧 headphones for music, earbuds for audiobooks —
          the indicators other people see on your avatar, and on
          your wrist HUD in first-person view. */}
      {!menuOpen && (current || (currentBook && currentChapter)) && (
        <div className="flex flex-col gap-1.5">
          {current && (
            <div role="region" aria-label={`Music player — ${current.title}`}
              className="flex w-[min(92vw,380px)] items-center gap-1.5 rounded-full border border-fuchsia-300/40 bg-[#160b33]/90 py-1 pl-3 pr-1 text-white shadow-glow backdrop-blur">
              <span aria-hidden className="text-lg">{playing ? "🎧" : "🎵"}</span>
              <span className="min-w-0 flex-1 truncate text-sm font-medium">
                {current.title}
                <span className="sr-only">{playing ? " — now playing, headphones on" : " — paused"}</span>
              </span>
              <button type="button" className={BTN} aria-label="Previous song" onClick={() => step(-1)}>
                <span aria-hidden>⏮️</span>
              </button>
              <button type="button" className={BTN}
                aria-label={`Play ${current.title}`} disabled={playing} onClick={playMusic}>
                <span aria-hidden>▶️</span>
              </button>
              <button type="button" className={BTN}
                aria-label={`Pause ${current.title}`} disabled={!playing} onClick={pauseMusic}>
                <span aria-hidden>⏸️</span>
              </button>
              <button type="button" className={BTN}
                aria-label={`Stop ${current.title}`} onClick={stopMusic}>
                <span aria-hidden>⏹️</span>
              </button>
              <button type="button" className={BTN} aria-label="Next song" onClick={() => step(1)}>
                <span aria-hidden>⏭️</span>
              </button>
            </div>
          )}
          {currentBook && currentChapter && (
            <div role="region" aria-label={`Audiobook player — ${currentBook.title}, ${currentChapter.title}`}
              className="flex w-[min(92vw,380px)] items-center gap-1.5 rounded-full border border-cyan-300/40 bg-[#0b1e33]/90 py-1 pl-3 pr-1 text-white shadow-glow backdrop-blur">
              <EarbudsIcon className={`h-6 w-6 shrink-0 ${bookPlaying ? "text-cyan-300" : "text-slate-400"}`} />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">
                {currentBook.title} — {currentChapter.title}
                <span className="sr-only">{bookPlaying ? " — now listening, earbuds in" : " — paused"}</span>
              </span>
              <button type="button" className={BTN} aria-label="Previous chapter" onClick={() => stepChapter(-1)}>
                <span aria-hidden>⏮️</span>
              </button>
              <button type="button" className={BTN}
                aria-label={`Play ${currentBook.title}, ${currentChapter.title}`}
                disabled={bookPlaying} onClick={playBook}>
                <span aria-hidden>▶️</span>
              </button>
              <button type="button" className={BTN}
                aria-label={`Pause ${currentBook.title}`} disabled={!bookPlaying} onClick={pauseBook}>
                <span aria-hidden>⏸️</span>
              </button>
              <button type="button" className={BTN}
                aria-label={`Stop ${currentBook.title}`} onClick={stopBook}>
                <span aria-hidden>⏹️</span>
              </button>
              <button type="button" className={BTN} aria-label="Next chapter" onClick={() => stepChapter(1)}>
                <span aria-hidden>⏭️</span>
              </button>
            </div>
          )}
        </div>
      )}
      {menuOpen && slot ? createPortal(panel, slot) : null}
    </>
  );
}
