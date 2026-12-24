#!/usr/bin/env node
/* Starphone fake-media harness (v39) — standalone, no dependencies.
 *
 * Two modes:
 *   node scripts/starphone-fake-media-harness.mjs
 *     Automated logic tests (run anywhere, incl. this VM):
 *     imports the REAL apps/web/lib/starphoneRtc.ts and
 *     apps/web/lib/qrCode.ts (Node >=22 type stripping), asserts
 *     seq dedupe/ordering, candidate buffering, backoff/restart
 *     budgets, group cap, countdown, and verifies QR matrices by
 *     decoding them back (format BCH, unmask, zigzag extraction,
 *     deinterleave, Reed-Solomon syndrome, byte-mode payload).
 *   node scripts/starphone-fake-media-harness.mjs --serve [port]
 *     Serves a fake-media mesh smoke page + in-memory append-only
 *     signaling (POST /signal -> {seq}, GET /signals?since=N)
 *     mirroring the v39 backend contract, for 2-3 REAL browsers.
 *
 * HONEST LIMIT: the automated tests prove the sequencing/buffer/
 * QR logic only. They do NOT prove two-browser audio — that needs
 * the --serve page opened in 2-3 real browsers (instructions
 * printed at the end / shown on the page). Not proven from the VM.
 * STUN-only, no TURN guarantee, same as production Starphone. */
import assert from "node:assert/strict";
import http from "node:http";
import {
  SignalSequencer, CandidateBuffer, backoffDelay, pollDelay,
  restartDelay, canAddPeer, formatCountdown, normalizeSignal,
  chargeCopy, MAX_GROUP_PEOPLE, MAX_ICE_RESTARTS,
} from "../apps/web/lib/starphoneRtc.ts";
import { encodeQrMatrix, qrSvgPath, QR_MAX_BYTES }
  from "../apps/web/lib/qrCode.ts";

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`  ok - ${name}`);
}

/* ---------------- sequencing / dedupe ---------------- */
console.log("SignalSequencer");
check("ordered apply + replay dedupe (seq <= lastSeen ignored)", () => {
  const s = new SignalSequencer();
  const batch = [
    { seq: 3, sender_id: "b", kind: "ice", payload: "c3" },
    { seq: 1, sender_id: "b", kind: "offer", payload: "o" },
    { seq: 2, sender_id: "b", kind: "ice", payload: "c2" },
  ];
  assert.deepEqual(s.accept(batch).map((r) => r.seq), [1, 2, 3]);
  assert.equal(s.lastSeen, 3);
  /* Overlapping poll replay + one new row. */
  assert.deepEqual(
    s.accept([...batch,
      { seq: 4, sender_id: "b", kind: "ice", payload: "c4" }])
      .map((r) => r.seq), [4]);
  /* Duplicate inside one batch applied once. */
  assert.deepEqual(s.accept([
    { seq: 5, sender_id: "b", kind: "ice", payload: 1 },
    { seq: 5, sender_id: "b", kind: "ice", payload: 1 },
  ]).length, 1);
});
check("skipTo advances cursor without applying history", () => {
  const s = new SignalSequencer();
  s.skipTo(10);
  assert.deepEqual(s.accept([
    { seq: 9, sender_id: "b", kind: "offer", payload: null },
    { seq: 11, sender_id: "b", kind: "ice", payload: null },
  ]).map((r) => r.seq), [11]);
});
check("normalizeSignal maps v39 and legacy field names", () => {
  assert.deepEqual(
    normalizeSignal({ seq: 7, sender_id: "a", recipient_id: "b",
      kind: "ice", payload: { c: 1 } }),
    { seq: 7, sender_id: "a", recipient_id: "b", kind: "ice",
      payload: { c: 1 } });
  assert.deepEqual(
    normalizeSignal({ seq: 8, from: "a", to: "b", type: "offer",
      data: { sdp: "x" } }),
    { seq: 8, sender_id: "a", recipient_id: "b", kind: "offer",
      payload: { sdp: "x" } });
  assert.equal(normalizeSignal({ kind: "ice" }), null);
  assert.equal(normalizeSignal(null), null);
});

/* ---------------- candidate buffer ---------------- */
console.log("CandidateBuffer");
check("candidates before remoteDescription queue, flush in order", () => {
  const buf = new CandidateBuffer();
  assert.equal(buf.push("peer1", "cand-a"), "queued");
  assert.equal(buf.push("peer1", "cand-b"), "queued");
  assert.equal(buf.push("peer2", "cand-x"), "queued");
  assert.deepEqual(buf.markReady("peer1"), ["cand-a", "cand-b"]);
  assert.equal(buf.push("peer1", "cand-c"), "apply");
  assert.equal(buf.queuedCount("peer2"), 1); // per-peer isolation
  buf.clear("peer2");
  assert.equal(buf.push("peer2", "cand-y"), "queued"); // rejoin clean
  buf.clearAll();
  assert.equal(buf.isReady("peer1"), false);
});

/* ---------------- synthetic 3-peer signaling queue ---------------- */
console.log("Synthetic append-only signaling (3 peers)");
check("ICE-before-offer is buffered, then flushed after remote desc", () => {
  /* In-memory server log mirroring POST /signal + GET ?since=. */
  const log = [];
  const post = (sender_id, recipient_id, kind, payload) => {
    const row = { seq: log.length + 1, sender_id, recipient_id,
      kind, payload };
    log.push(row);
    return { seq: row.seq };
  };
  const since = (n) => log.filter((r) => r.seq > n);

  /* Host A, joiners B and C. B's candidates race ahead of the
   * offer A sends B (polling reordering at the application layer
   * is simulated by delivering B's inbox offer-last). */
  post("B", null, "join", {});
  post("C", null, "join", {});
  post("A", "B", "ice", "a-cand-1");
  post("A", "B", "offer", "a-offer");
  post("A", "C", "offer", "a-offer-c");

  const applied = [];
  const buf = new CandidateBuffer();
  const seq = new SignalSequencer();
  /* Deliver to B in scrambled order; sequencer must reorder. */
  const inbox = since(0).filter((r) => !r.recipient_id
    || r.recipient_id === "B");
  const scrambled = [inbox[3], inbox[2], inbox[0], inbox[1],
    inbox[2]]; // duplicate included
  for (const row of seq.accept(scrambled)) {
    if (row.sender_id === "B") continue;
    if (row.kind === "ice"
        && buf.push(row.sender_id, row.payload) === "queued") {
      applied.push(`queued:${row.payload}`);
    } else if (row.kind === "offer") {
      applied.push(`remote-desc:${row.payload}`);
      for (const c of buf.markReady(row.sender_id)) {
        applied.push(`addIce:${c}`);
      }
    }
  }
  assert.deepEqual(applied, [
    "queued:a-cand-1", // seq order: ice(3) before offer(4)...
    "remote-desc:a-offer", // ...but applied only after remote desc
    "addIce:a-cand-1",
  ]);
});

/* ---------------- budgets / cap / copy ---------------- */
console.log("Backoff, restart budget, cap, countdown, copy");
check("exponential backoff + poll delay", () => {
  assert.deepEqual([0, 1, 2, 3].map((a) => backoffDelay(a)),
    [1000, 2000, 4000, 8000]);
  assert.equal(backoffDelay(99), 15000);
  assert.equal(pollDelay(0), 1500);
  assert.ok(pollDelay(3) > pollDelay(1));
});
check("ICE restart budget is exactly MAX_ICE_RESTARTS attempts", () => {
  assert.equal(MAX_ICE_RESTARTS, 3);
  assert.deepEqual([1, 2, 3].map(restartDelay), [1000, 2000, 4000]);
  assert.equal(restartDelay(4), null);
  assert.equal(restartDelay(0), null);
});
check("group mesh cap is 4 people total", () => {
  assert.equal(MAX_GROUP_PEOPLE, 4);
  assert.equal(canAddPeer(3), true);
  assert.equal(canAddPeer(4), false);
});
check("countdown formatting", () => {
  assert.equal(formatCountdown(600_000), "10:00");
  assert.equal(formatCountdown(61_000), "1:01");
  assert.equal(formatCountdown(0), "0:00");
  assert.equal(formatCountdown(-5000), "0:00");
});
check("charge copy: only on connect, failed-before-connect free", () => {
  assert.match(chargeCopy(false, false), /1 credit only when/);
  assert.match(chargeCopy(true, false), /2 credits only when/);
  assert.match(chargeCopy(false, false),
    /failed-before-connect calls are never charged/);
  assert.match(chargeCopy(true, true), /0 credits/);
});

/* ---------------- QR decode-back verification ---------------- */
console.log("QR matrix decode-back (format/unmask/RS/payload)");
const ECC_PER_BLOCK_M = [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
const NUM_BLOCKS_M = [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
function gfMul(x, y) {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    if (((y >>> i) & 1) !== 0) z ^= x;
  }
  return z & 0xff;
}
function rsDivisor(degree) {
  const result = new Array(degree).fill(0);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < result.length; j++) {
      result[j] = gfMul(result[j], root);
      if (j + 1 < result.length) result[j] ^= result[j + 1];
    }
    root = gfMul(root, 0x02);
  }
  return result;
}
function rsRemainder(data, divisor) {
  const result = new Array(divisor.length).fill(0);
  for (const b of data) {
    const factor = b ^ result.shift();
    result.push(0);
    divisor.forEach((coef, i) => { result[i] ^= gfMul(coef, factor); });
  }
  return result;
}
function alignmentPositions(version) {
  if (version === 1) return [];
  const num = Math.floor(version / 7) + 2;
  const step = Math.ceil((version * 4 + 4) / (num * 2 - 2)) * 2;
  const result = [6];
  for (let pos = version * 4 + 10, i = 0; i < num - 1; i++, pos -= step) {
    result.splice(1, 0, pos);
  }
  return result;
}
function functionMap(version, size) {
  const fn = Array.from({ length: size },
    () => new Array(size).fill(false));
  const mark = (x, y) => {
    if (0 <= x && x < size && 0 <= y && y < size) fn[y][x] = true;
  };
  for (let i = 0; i < size; i++) { mark(6, i); mark(i, 6); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) mark(cx + dx, cy + dy);
    }
  }
  const align = alignmentPositions(version);
  for (const y of align) for (const x of align) {
    if ((x === align[0] && y === align[0])
        || (x === align[0] && y === align[align.length - 1])
        || (x === align[align.length - 1] && y === align[0])) continue;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) mark(x + dx, y + dy);
    }
  }
  for (let i = 0; i <= 5; i++) mark(8, i);
  mark(8, 7); mark(8, 8); mark(7, 8);
  for (let i = 9; i < 15; i++) mark(14 - i, 8);
  for (let i = 0; i < 8; i++) mark(size - 1 - i, 8);
  for (let i = 8; i < 15; i++) mark(8, size - 15 + i);
  mark(8, size - 8);
  if (version >= 7) {
    for (let i = 0; i < 18; i++) {
      mark(size - 11 + (i % 3), Math.floor(i / 3));
      mark(Math.floor(i / 3), size - 11 + (i % 3));
    }
  }
  return fn;
}
function maskBit(mask, x, y) {
  switch (mask) {
    case 0: return (x + y) % 2 === 0;
    case 1: return y % 2 === 0;
    case 2: return x % 3 === 0;
    case 3: return (x + y) % 3 === 0;
    case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
    case 5: return ((x * y) % 2) + ((x * y) % 3) === 0;
    case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
    case 7: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
    default: throw new Error("mask");
  }
}
function decodeQr(text) {
  const { version, size, modules } = encodeQrMatrix(text);
  /* Finder patterns + timing sanity. */
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    assert.equal(modules[cy][cx], true, "finder center dark");
    assert.equal(modules[cy - 2][cx], false, "finder ring light");
    assert.equal(modules[cy - 3][cx], true, "finder edge dark");
  }
  assert.equal(modules[6][8], true, "timing even dark");
  assert.equal(modules[6][9], false, "timing odd light");
  /* Format info: BCH + EC level M + mask. */
  let bits = 0;
  const getBit = (i, x, y) => { if (modules[y][x]) bits |= 1 << i; };
  for (let i = 0; i <= 5; i++) getBit(i, 8, i);
  getBit(6, 8, 7); getBit(7, 8, 8); getBit(8, 7, 8);
  for (let i = 9; i < 15; i++) getBit(i, 14 - i, 8);
  const unmasked = bits ^ 0x5412;
  const formatData = unmasked >>> 10;
  assert.equal(formatData >>> 3, 0b00, "EC level M indicator");
  const mask = formatData & 7;
  let rem = formatData;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  assert.equal(unmasked & 0x3ff, rem, "format BCH remainder");
  /* Zigzag extraction + unmask. */
  const fn = functionMap(version, size);
  const codewords = [];
  let current = 0, bitCount = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (fn[y][x]) continue;
        let dark = modules[y][x];
        if (maskBit(mask, x, y)) dark = !dark;
        current = (current << 1) | (dark ? 1 : 0);
        if (++bitCount === 8) {
          codewords.push(current);
          current = 0; bitCount = 0;
        }
      }
    }
  }
  /* Deinterleave + RS syndrome per block. */
  const numBlocks = NUM_BLOCKS_M[version];
  const eccLen = ECC_PER_BLOCK_M[version];
  const total = codewords.length;
  const shortBlockLen = Math.floor(total / numBlocks);
  const longBlocks = total % numBlocks;
  /* Stored block length includes the short-block dummy pad slot
   * at the data/ECC boundary (never transmitted). */
  const blocks = Array.from({ length: numBlocks }, () =>
    new Array(shortBlockLen + 1).fill(0));
  let k = 0;
  const maxLen = Math.max(...blocks.map((b) => b.length));
  for (let i = 0; i < maxLen; i++) {
    blocks.forEach((block, j) => {
      if (i === shortBlockLen - eccLen && j < numBlocks - longBlocks) {
        return; // short-block pad slot, not transmitted
      }
      if (i < block.length) block[i] = codewords[k++];
    });
  }
  assert.equal(k, total, "all codewords consumed");
  const divisor = rsDivisor(eccLen);
  const dataBytes = [];
  blocks.forEach((stored, j) => {
    const boundary = shortBlockLen - eccLen;
    const block = j < numBlocks - longBlocks
      ? [...stored.slice(0, boundary), ...stored.slice(boundary + 1)]
      : stored;
    assert.deepEqual(rsRemainder(block, divisor),
      new Array(eccLen).fill(0), "RS syndrome zero");
    dataBytes.push(...block.slice(0, block.length - eccLen));
  });
  /* Byte-mode payload parse. */
  const bitAt = (i) => (dataBytes[i >>> 3] >>> (7 - (i & 7))) & 1;
  const read = (start, len) => {
    let v = 0;
    for (let i = 0; i < len; i++) v = (v << 1) | bitAt(start + i);
    return v;
  };
  assert.equal(read(0, 4), 0b0100, "byte mode indicator");
  const lenBits = version >= 10 ? 16 : 8;
  const length = read(4, lenBits);
  const payload = [];
  for (let i = 0; i < length; i++) {
    payload.push(read(4 + lenBits + i * 8, 8));
  }
  assert.equal(new TextDecoder().decode(new Uint8Array(payload)), text);
  return version;
}
for (const sample of [
  "STAR-ABCD-1234-WXYZ",
  "https://magic-of-ai-ai-open-world.vercel.app/starphone" +
    "?tab=friends&add=STAR-ABCD-1234-WXYZ",
  "héllo ✨ multiverse friend invite",
  "x".repeat(200),
  "y".repeat(QR_MAX_BYTES),
]) {
  check(`QR round-trips ${sample.length} chars`, () => {
    const version = decodeQr(sample);
    console.log(`       (version ${version}, ` +
      `${new TextEncoder().encode(sample).length} bytes)`);
  });
}
check("QR rejects over-capacity text instead of drawing garbage", () => {
  assert.throws(() => encodeQrMatrix("z".repeat(QR_MAX_BYTES + 1)),
    /too long/);
  const svg = qrSvgPath("STAR-ABCD-1234-WXYZ");
  assert.match(svg.d, /^M[\d,]+h1v1h-1z/);
  assert.match(svg.viewBox, /^0 0 \d+ \d+$/);
});

console.log(`\nAll ${passed} harness checks passed.`);

/* ---------------- fake-media browser page (--serve) ---------------- */
const PAGE = `<!doctype html><meta charset="utf-8">
<title>Starphone fake-media mesh harness</title>
<body style="font-family:system-ui;background:#0b0620;color:#eee;
  max-width:760px;margin:2rem auto;padding:0 1rem">
<h1>📱 Starphone fake-media mesh harness</h1>
<p><b>NOT production, NOT proven from the VM.</b> Open this page in
2-3 real browsers (separate Chrome profiles count), press Join in
each. Existing members offer to the newcomer (same convention as
StarphoneClient); signaling is the append-only seq/since queue on
this harness server; ICE candidates arriving before the remote
description are buffered per peer (logic replicated inline here —
the production copy is apps/web/lib/starphoneRtc.ts, covered by
the node tests). Mesh cap 4. STUN only, no TURN guarantee.</p>
<p>Fake mic (no real microphone): launch Chrome with
<code>--use-fake-device-for-media-stream
--use-fake-ui-for-media-stream</code>, or tick synthetic tone.</p>
<label><input type="checkbox" id="tone"> Synthetic tone instead of
microphone</label><br>
<button id="join" style="min-height:52px;padding:0 24px">Join mesh</button>
<button id="restart" style="min-height:52px;padding:0 24px">
Simulate ICE restart (first peer)</button>
<button id="leave" style="min-height:52px;padding:0 24px">Leave</button>
<h2>Roster</h2><ul id="roster"></ul>
<div id="audios"></div>
<h2>Log</h2><pre id="log" style="white-space:pre-wrap"></pre>
<script>
const me = "peer-" + Math.random().toString(36).slice(2, 8);
const peers = new Map(); // id -> {pc, queue:[], ready:bool, initiator}
let lastSeen = 0; const seen = new Set(); let stream = null;
const log = (m) => document.getElementById("log").textContent +=
  new Date().toLocaleTimeString() + " " + m + "\\n";
const roster = () => document.getElementById("roster").innerHTML =
  ["<li>" + me + " (me)</li>", ...[...peers].map(([id, p]) =>
    "<li>" + id + " — " + p.pc.iceConnectionState + "</li>")].join("");
async function send(kind, payload, recipient_id) {
  const r = await fetch("/signal", { method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sender_id: me, recipient_id, kind,
      payload }) });
  log("sent " + kind + " seq=" + (await r.json()).seq);
}
function makePeer(id, initiator) {
  if (peers.has(id)) return peers.get(id);
  if (peers.size + 1 >= 4) { log("mesh full (cap 4), ignoring " + id);
    return null; }
  const pc = new RTCPeerConnection({ iceServers:
    [{ urls: "stun:stun.cloudflare.com:3478" }] });
  const entry = { pc, queue: [], ready: false, initiator };
  peers.set(id, entry);
  stream.getTracks().forEach((t) => pc.addTrack(t, stream));
  pc.onicecandidate = (e) => { if (e.candidate)
    send("ice", e.candidate.toJSON(), id); };
  pc.ontrack = (e) => {
    let el = document.getElementById("audio-" + id);
    if (!el) { el = document.createElement("audio");
      el.id = "audio-" + id; el.autoplay = true; el.controls = true;
      document.getElementById("audios").append(el); }
    el.srcObject = e.streams[0]; log("track from " + id);
  };
  pc.oniceconnectionstatechange = () => {
    log(id + " ice=" + pc.iceConnectionState); roster(); };
  roster();
  return entry;
}
async function flush(entry) {
  entry.ready = true;
  for (const c of entry.queue.splice(0))
    await entry.pc.addIceCandidate(c).catch((e) => log("ice err " + e));
}
async function offerTo(id, iceRestart) {
  const entry = makePeer(id, true); if (!entry) return;
  if (iceRestart) entry.pc.restartIce();
  const offer = await entry.pc.createOffer(
    iceRestart ? { iceRestart: true } : undefined);
  await entry.pc.setLocalDescription(offer);
  await send(iceRestart ? "ice-restart" : "offer", offer, id);
}
async function apply(row) {
  if (row.sender_id === me) return;
  if (row.recipient_id && row.recipient_id !== me) return;
  log("recv seq=" + row.seq + " " + row.kind + " from " + row.sender_id);
  if (row.kind === "join") { await offerTo(row.sender_id, false); }
  else if (row.kind === "offer" || row.kind === "ice-restart") {
    const entry = makePeer(row.sender_id, false); if (!entry) return;
    await entry.pc.setRemoteDescription(row.payload);
    await flush(entry);
    const answer = await entry.pc.createAnswer();
    await entry.pc.setLocalDescription(answer);
    await send("answer", answer, row.sender_id);
  } else if (row.kind === "answer") {
    const entry = peers.get(row.sender_id); if (!entry) return;
    await entry.pc.setRemoteDescription(row.payload);
    await flush(entry);
  } else if (row.kind === "ice") {
    const entry = makePeer(row.sender_id, false); if (!entry) return;
    if (entry.ready)
      await entry.pc.addIceCandidate(row.payload).catch(() => {});
    else { entry.queue.push(row.payload);
      log("buffered candidate from " + row.sender_id +
        " (before remote description)"); }
  } else if (row.kind === "bye" || row.kind === "leave") {
    const entry = peers.get(row.sender_id);
    if (entry) { entry.pc.close(); peers.delete(row.sender_id); }
    roster();
  }
}
async function poll() {
  try {
    const r = await fetch("/signals?since=" + lastSeen);
    const { signals } = await r.json();
    for (const row of signals.sort((a, b) => a.seq - b.seq)) {
      if (row.seq <= lastSeen || seen.has(row.seq)) continue;
      seen.add(row.seq); lastSeen = Math.max(lastSeen, row.seq);
      await apply(row);
    }
  } catch (e) { log("poll error " + e); }
  setTimeout(poll, 1200);
}
document.getElementById("join").onclick = async () => {
  if (document.getElementById("tone").checked) {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator(); osc.frequency.value =
      220 + Math.random() * 440;
    const dest = ctx.createMediaStreamDestination();
    osc.connect(dest); osc.start(); stream = dest.stream;
    log("synthetic tone stream (not a microphone)");
  } else {
    stream = await navigator.mediaDevices.getUserMedia(
      { audio: true, video: false });
    log("microphone/fake-device stream acquired");
  }
  log("I am " + me);
  poll();
  await send("join", {}, null);
};
document.getElementById("restart").onclick = async () => {
  const first = [...peers.keys()][0];
  if (first) await offerTo(first, true);
};
document.getElementById("leave").onclick = async () => {
  await send("bye", {}, null);
  peers.forEach((p) => p.pc.close()); peers.clear(); roster();
};
</script>`;

if (process.argv.includes("--serve")) {
  const port = Number(process.argv[process.argv.indexOf("--serve") + 1])
    || 8791;
  const log = [];
  http.createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/signal" && req.method === "POST") {
      let body = "";
      req.on("data", (c) => { body += c; });
      req.on("end", () => {
        const row = { ...JSON.parse(body || "{}"),
          seq: log.length + 1 };
        log.push(row);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ seq: row.seq }));
      });
    } else if (url.pathname === "/signals") {
      const since = Number(url.searchParams.get("since") || 0);
      const signals = log.filter((r) => r.seq > since);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ signals,
        next_since: log.length }));
    } else {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(PAGE);
    }
  }).listen(port, () => {
    console.log(`\nFake-media harness serving on ` +
      `http://localhost:${port}/`);
    console.log("Open it in 2-3 real browsers/profiles, press " +
      "Join mesh in each (fake-mic flags or synthetic tone on " +
      "the page). Ctrl+C to stop. This is the step that proves " +
      "real-browser audio — it has NOT been run from the VM.");
  });
} else {
  console.log("\nTwo/three-browser proof (manual, real browsers):");
  console.log("  node scripts/starphone-fake-media-harness.mjs " +
    "--serve 8791");
  console.log("  then open http://localhost:8791/ in 2-3 browsers " +
    "(Chrome fake mic: --use-fake-device-for-media-stream " +
    "--use-fake-ui-for-media-stream, separate --user-data-dir " +
    "per browser), press Join mesh in each, confirm roster + " +
    "ice=connected + audible tone/voice, try Simulate ICE " +
    "restart, then Leave. Not proven from the VM.");
}
