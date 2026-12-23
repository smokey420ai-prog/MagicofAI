/* ============================================================
   Unified studio projects (Dec 23, 2026 mega-studio upgrade).
   One creation pipeline across Music / Video / Audiobook /
   Echo Orbit: assets made in one studio hand off to the next
   (song -> music video, story -> audiobook -> trailer,
   character -> voice -> avatar video). Projects + handoffs are
   kept on-device (localStorage) and labelled as such; finished
   generations themselves are saved server-side to Universe by
   the studio endpoints. Nothing here fakes a generation.
   ============================================================ */

export type StudioKind = "music" | "video" | "audiobook" | "audio" | "story" | "image";

export interface StudioAsset {
  id: string;
  kind: StudioKind;
  title: string;
  detail: string;
  href: string;
  createdAt: number;
}

export interface StudioProject {
  id: string;
  name: string;
  goal: string;
  assets: StudioAsset[];
  updatedAt: number;
}

const PROJECTS_KEY = "magic-studio-projects-v1";
const HANDOFF_KEY = "magic-studio-handoff-v1";

export interface Handoff {
  from: StudioKind;
  title: string;
  prompt: string;
  lyrics?: string;
  text?: string;
  at: number;
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full/blocked — studios still work without it */
  }
}

export function listProjects(): StudioProject[] {
  return read<StudioProject[]>(PROJECTS_KEY, []);
}

export function saveAssetToProject(asset: Omit<StudioAsset, "id" | "createdAt">, projectName = "My Galaxy Project"): StudioProject[] {
  const projects = listProjects();
  let project = projects[0];
  if (!project) {
    project = { id: `p-${Date.now()}`, name: projectName, goal: "", assets: [], updatedAt: Date.now() };
    projects.unshift(project);
  }
  project.assets.unshift({ ...asset, id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, createdAt: Date.now() });
  project.assets = project.assets.slice(0, 60);
  project.updatedAt = Date.now();
  write(PROJECTS_KEY, projects.slice(0, 12));
  return projects;
}

export function setHandoff(h: Omit<Handoff, "at">) {
  write(HANDOFF_KEY, { ...h, at: Date.now() });
}

/** Read (and clear) a cross-studio handoff, e.g. song -> video. */
export function takeHandoff(): Handoff | null {
  const h = read<Handoff | null>(HANDOFF_KEY, null);
  if (h) {
    try { localStorage.removeItem(HANDOFF_KEY); } catch { /* noop */ }
  }
  return h;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadText(text: string, filename: string, type = "text/plain") {
  downloadBlob(new Blob([text], { type }), filename);
}

/** Encode an AudioBuffer as a 16-bit PCM WAV blob (real export). */
export function audioBufferToWav(buffer: AudioBuffer): Blob {
  const channels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const frames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = channels * bytesPerSample;
  const dataSize = frames * blockAlign;
  const out = new ArrayBuffer(44 + dataSize);
  const view = new DataView(out);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF"); view.setUint32(4, 36 + dataSize, true);
  writeStr(8, "WAVE"); writeStr(12, "fmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true);
  view.setUint16(22, channels, true); view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true); view.setUint16(34, 16, true);
  writeStr(36, "data"); view.setUint32(40, dataSize, true);
  const channelData: Float32Array[] = [];
  for (let c = 0; c < channels; c++) channelData.push(buffer.getChannelData(c));
  let offset = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < channels; c++) {
      const s = Math.max(-1, Math.min(1, channelData[c][i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([out], { type: "audio/wav" });
}

/** Credit estimates shown before generating (base costs; tier
    discounts apply server-side, owner always 0). */
export const STUDIO_COSTS = {
  music: 10,
  video: 25,
  audiobookChapter: 20,
  voice: 2,
  storyboardFrame: 5,
  lyrics: 1,
  story: 1,
} as const;

export const HONEST_LANES = {
  music:
    "Free lane today: Magic of AI Multiverse's in-app composition engine (real generated WAV — chords, melody, bass, drums) + Jamendo CC stock. It does not sing yet; lyrics are written, structured and saved, and can be spoken by Starvoice Studio (labelled spoken). Stronger neural song lanes unlock when their free keys are pasted into Vercel — until then, free official music tools are one tap away in the Tools directory (1-credit launcher).",
  video:
    "Free lane today: real storyboard frames from the free image chain + a real animated video rendered in your browser (camera moves, captions, music/voice tracks, WebM export). Photoreal cinematic motion needs a GPU video model — no free lane is wired yet, so we never fake it: use the storyboard + browser render here, or launch a free official video tool from the directory.",
  audiobook:
    "Free lane today: chapter-by-chapter story writing + narration with word highlighting (browser voices always work; studio voices when the voice lane is connected), multi-voice cast by pitch/rate, bookmarks, speed and sleep timer. MP3 chapter export works when the studio voice lane returns audio; browser-voice listening is always available.",
  audio:
    "Free lanes today: browser recording + WebAudio cleanup/mastering presets, real transcription when a speech-to-text lane is connected (otherwise honest 'not connected'), sound-effect synthesis in-browser, and text-to-speech. Voice cloning of your own voice needs consent + a connected cloning lane — never faked.",
} as const;
