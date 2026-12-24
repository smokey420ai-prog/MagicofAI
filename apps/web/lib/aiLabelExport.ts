/* AI label + disclosure export helpers (v40, James approved).
 *
 * When a creation leaves Magic of AI Multiverse for Instagram,
 * Facebook, TikTok or YouTube, the creator gets (a) the exact
 * in-app step to turn that platform's own AI label on, (b) a
 * copyable caption disclosure line, and (c) a PNG whose text
 * metadata carries the disclosure. Label steps + caption copy are
 * FREE; existing export charges are unchanged (this module adds
 * no charge of its own).
 *
 * Honest limits, stated in the UI wherever these helpers surface:
 *  - No platform is guaranteed to preserve file metadata on
 *    upload — the platform's own AI-label toggle is the label
 *    that counts there; embedded text is a travelling disclosure,
 *    not a substitute.
 *  - Re-encoding an image through a canvas can strip existing
 *    provenance/metadata (e.g. C2PA credentials). Where an
 *    original file exists, offer the original download too; when
 *    the source is already PNG bytes we insert text chunks
 *    without touching pixels.
 *  - Realistic content (could be mistaken for a real photo,
 *    video or person) should use the platform toggle. Clearly
 *    cartoon/fantastical content gets the in-file disclosure +
 *    caption line without toggle nagging (YouTube only asks for
 *    realistic altered/synthetic content).
 *
 * No new dependencies: PNG tEXt chunk insertion is implemented
 * here (CRC-32 + chunk walk, insert after IHDR, replace any
 * existing chunk with the same keyword, preserve every other
 * chunk byte-for-byte).
 */

export type AiDestination =
  | "instagram" | "facebook" | "tiktok" | "youtube" | "save-file";

export interface AiDestinationGuide {
  id: AiDestination;
  label: string;
  icon: string;
  /** Exact steps, one per surface where they differ. */
  steps: { surface: string; step: string }[];
  note: string;
}

export const AI_DESTINATION_GUIDES: AiDestinationGuide[] = [
  {
    id: "instagram",
    label: "Instagram",
    icon: "📸",
    steps: [
      {
        surface: "Post / Reel",
        step: "In the Instagram app, on the final share screen before you tap Share, turn on “Add AI label”.",
      },
      {
        surface: "Story",
        step: "Open Options (⋯) → Label AI → Add AI label, then share your story.",
      },
    ],
    note: "The “Add AI label” toggle lives in the Instagram app — it is not available when posting from a browser/desktop, so post from the app to label it.",
  },
  {
    id: "facebook",
    label: "Facebook",
    icon: "📘",
    steps: [
      {
        surface: "Post",
        step: "On the create-post screen, tap the “AI label off” indicator → Add AI label, then post.",
      },
      {
        surface: "Reels / Stories",
        step: "Open the left-hand menu → Add AI label, then share.",
      },
    ],
    note: "If you don't see the AI label option, update the Facebook app and check again before posting.",
  },
  {
    id: "tiktok",
    label: "TikTok",
    icon: "🎵",
    steps: [
      {
        surface: "Video",
        step: "Tap Next → More options → turn on “AI-generated content”, then post.",
      },
      {
        surface: "Photo post",
        step: "Open Post settings → turn on “AI-generated content”, then post.",
      },
    ],
    note: "TikTok may also auto-label content it detects as AI-generated — turning the toggle on yourself keeps the label accurate either way.",
  },
  {
    id: "youtube",
    label: "YouTube",
    icon: "▶️",
    steps: [
      {
        surface: "Upload (YouTube Studio)",
        step: "In YouTube Studio during upload: Attributes → AI use → select Yes, then finish publishing.",
      },
    ],
    note: "YouTube asks this for realistic altered or synthetic content (looks/sounds like a real person, place or event). Clearly cartoon or fantastical content does not need the toggle — the in-file disclosure and caption line still travel with it.",
  },
  {
    id: "save-file",
    label: "Save file",
    icon: "💾",
    steps: [
      {
        surface: "Download",
        step: "Download the labelled PNG below — the AI disclosure is embedded in the file's text metadata — and keep the caption line with it wherever you post.",
      },
    ],
    note: "Some apps and platforms strip file metadata on upload, so when you post it, also use that platform's own AI-label step above.",
  },
];

export function aiDestinationGuide(id: AiDestination): AiDestinationGuide {
  return AI_DESTINATION_GUIDES.find((g) => g.id === id)
    ?? AI_DESTINATION_GUIDES[AI_DESTINATION_GUIDES.length - 1];
}

/** One copyable caption disclosure line. Free to copy, always. */
export function aiCaptionDisclosure(opts: {
  realistic: boolean;
  title?: string;
}): string {
  const what = opts.title?.trim() ? `“${opts.title.trim()}”` : "This";
  return opts.realistic
    ? `🤖 AI-generated: ${what} was created with AI in Magic of AI Multiverse. #AIgenerated #MagicOfAIMultiverse`
    : `🤖 Made with AI in Magic of AI Multiverse (cartoon/fantasy art). #AIgenerated #MagicOfAIMultiverse`;
}

export const AI_PROVENANCE_NOTE =
  "Heads-up: re-encoding through a canvas can strip existing " +
  "provenance/metadata (such as C2PA credentials), so prefer the " +
  "original download when one is offered. The labelled PNG adds a " +
  "text disclosure inside the file, but no platform is guaranteed " +
  "to preserve file metadata on upload — always also turn on the " +
  "platform's own AI label using the step above.";

export interface AiDisclosureMeta {
  title?: string;
  realistic: boolean;
  description?: string;
}

/** PNG tEXt entries carrying the disclosure. DigitalSourceType uses
 * the IPTC trainedAlgorithmicMedia value for AI-generated media. */
export function aiDisclosureEntries(
  meta: AiDisclosureMeta,
): { keyword: string; text: string }[] {
  const disclosure = meta.realistic
    ? "AI-generated realistic content created with AI in Magic of AI Multiverse."
    : "AI-generated cartoon/fantasy content created with AI in Magic of AI Multiverse.";
  return [
    { keyword: "AI Disclosure", text: disclosure },
    {
      keyword: "Description",
      text: meta.description?.trim()
        || `${meta.title?.trim() || "Magic of AI Multiverse creation"} - ${disclosure}`,
    },
    { keyword: "Software", text: "Magic of AI Multiverse" },
    { keyword: "DigitalSourceType", text: "trainedAlgorithmicMedia" },
  ];
}

/* ---------- PNG tEXt chunk insertion (no dependencies) ---------- */

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function pngCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/* tEXt keyword/text are Latin-1. Map common punctuation to ASCII
 * and drop anything else outside printable Latin-1. */
function latin1Bytes(value: string): Uint8Array {
  const cleaned = value
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[—–]/g, "-")
    .replace(/…/g, "...")
    .replace(/[^\x20-\x7e\xa0-\xff]/g, "");
  const out = new Uint8Array(cleaned.length);
  for (let i = 0; i < cleaned.length; i++) out[i] = cleaned.charCodeAt(i) & 0xff;
  return out;
}

function latin1Decode(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i++) out += String.fromCharCode(bytes[i]);
  return out;
}

function textChunk(keyword: string, text: string): Uint8Array {
  const kw = latin1Bytes(keyword).slice(0, 79);
  const body = latin1Bytes(text);
  const data = new Uint8Array(kw.length + 1 + body.length);
  data.set(kw, 0);
  data[kw.length] = 0; // keyword/text separator
  data.set(body, kw.length + 1);
  const chunk = new Uint8Array(12 + data.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);
  chunk.set([0x74, 0x45, 0x58, 0x74], 4); // "tEXt"
  chunk.set(data, 8);
  view.setUint32(8 + data.length, pngCrc32(chunk.subarray(4, 8 + data.length)));
  return chunk;
}

interface PngChunk { type: string; start: number; end: number; dataStart: number; dataEnd: number }

function walkPngChunks(png: Uint8Array): PngChunk[] {
  if (png.length < 8 || PNG_SIGNATURE.some((b, i) => png[i] !== b)) {
    throw new Error("Not a PNG file (bad signature).");
  }
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  const chunks: PngChunk[] = [];
  let offset = 8;
  while (offset + 12 <= png.length) {
    const length = view.getUint32(offset);
    const type = String.fromCharCode(
      png[offset + 4], png[offset + 5], png[offset + 6], png[offset + 7]);
    const end = offset + 12 + length;
    if (end > png.length) throw new Error(`Truncated PNG chunk ${type}.`);
    chunks.push({ type, start: offset, end, dataStart: offset + 8, dataEnd: offset + 8 + length });
    offset = end;
    if (type === "IEND") break;
  }
  if (!chunks.length || chunks[0].type !== "IHDR") {
    throw new Error("Not a PNG file (missing IHDR).");
  }
  return chunks;
}

/**
 * Return a copy of `png` with the given tEXt entries embedded
 * right after IHDR. Existing tEXt chunks with the same keyword
 * are replaced; every other chunk (pixels included) is preserved
 * byte-for-byte, so no re-encode happens.
 */
export function insertPngTextChunks(
  png: Uint8Array,
  entries: { keyword: string; text: string }[],
): Uint8Array {
  const chunks = walkPngChunks(png);
  const replace = new Set(entries.map((e) => e.keyword.toLowerCase()));
  const kept: Uint8Array[] = [png.subarray(0, chunks[0].end)];
  for (const chunk of chunks.slice(1)) {
    if (chunk.type === "tEXt") {
      const data = png.subarray(chunk.dataStart, chunk.dataEnd);
      const sep = data.indexOf(0);
      const keyword = latin1Decode(data.subarray(0, sep < 0 ? data.length : sep));
      if (replace.has(keyword.toLowerCase())) continue;
    }
    kept.push(png.subarray(chunk.start, chunk.end));
  }
  const inserted = entries.map((e) => textChunk(e.keyword, e.text));
  const parts = [kept[0], ...inserted, ...kept.slice(1)];
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) { out.set(part, offset); offset += part.length; }
  return out;
}

/** Read tEXt entries back (verification/tests + honest UI checks). */
export function readPngTextChunks(
  png: Uint8Array,
): { keyword: string; text: string }[] {
  const out: { keyword: string; text: string }[] = [];
  for (const chunk of walkPngChunks(png)) {
    if (chunk.type !== "tEXt") continue;
    const data = png.subarray(chunk.dataStart, chunk.dataEnd);
    const sep = data.indexOf(0);
    if (sep < 0) continue;
    out.push({
      keyword: latin1Decode(data.subarray(0, sep)),
      text: latin1Decode(data.subarray(sep + 1)),
    });
  }
  return out;
}

export function isPngBytes(bytes: Uint8Array): boolean {
  return bytes.length >= 8 && PNG_SIGNATURE.every((b, i) => bytes[i] === b);
}

/* ---------- browser helpers (canvas / download) ---------- */

/** Canvas → PNG blob with the AI disclosure embedded as tEXt.
 * NOTE: canvas re-encode may strip prior provenance — see
 * AI_PROVENANCE_NOTE; offer the original download alongside. */
export async function canvasToLabelledPngBlob(
  canvas: HTMLCanvasElement,
  meta: AiDisclosureMeta,
): Promise<Blob> {
  const raw = await new Promise<Blob | null>((resolve) => {
    if (typeof canvas.toBlob === "function") canvas.toBlob(resolve, "image/png");
    else resolve(null);
  });
  let bytes: Uint8Array;
  if (raw) {
    bytes = new Uint8Array(await raw.arrayBuffer());
  } else {
    const dataUrl = canvas.toDataURL("image/png");
    const base64 = dataUrl.split(",")[1] ?? "";
    const binary = atob(base64);
    bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  }
  const labelled = insertPngTextChunks(bytes, aiDisclosureEntries(meta));
  return new Blob([labelled.buffer as ArrayBuffer], { type: "image/png" });
}

/**
 * Image URL/data-URL → labelled PNG blob. If the source is already
 * PNG bytes, text chunks are inserted without re-encoding pixels
 * (reEncoded=false). Otherwise the image is decoded and drawn to a
 * canvas (reEncoded=true — prior provenance may be stripped).
 */
export async function imageUrlToLabelledPngBlob(
  url: string,
  meta: AiDisclosureMeta,
): Promise<{ blob: Blob; reEncoded: boolean }> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load image (HTTP ${res.status}).`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (isPngBytes(bytes)) {
    const labelled = insertPngTextChunks(bytes, aiDisclosureEntries(meta));
    return {
      blob: new Blob([labelled.buffer as ArrayBuffer], { type: "image/png" }),
      reEncoded: false,
    };
  }
  const objectUrl = URL.createObjectURL(new Blob([bytes.buffer as ArrayBuffer]));
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode that image."));
      el.src = objectUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext("2d");
    if (!ctx || !canvas.width || !canvas.height) {
      throw new Error("Could not render that image on this device.");
    }
    ctx.drawImage(img, 0, 0);
    return { blob: await canvasToLabelledPngBlob(canvas, meta), reEncoded: true };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
