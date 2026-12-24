/* Local QR encoder (v39 Starphone) — generated entirely on-device;
 * invite links are never sent to a third-party QR service.
 *
 * Compact byte-mode QR encoder (error-correction level M,
 * versions 1-10, up to 213 UTF-8 bytes — plenty for a Starphone
 * invite link/code) written for this project. The algorithm
 * structure (Reed-Solomon over GF(256), function-module layout,
 * mask penalty scoring) follows the well-known design of Project
 * Nayuki's QR Code generator.
 *
 * Copyright (c) Project Nayuki (algorithm design reference)
 * Copyright (c) Magic of AI Multiverse (this implementation)
 * SPDX-License-Identifier: MIT
 *
 * MIT License: permission is hereby granted, free of charge, to
 * any person obtaining a copy of this software and associated
 * documentation files, to deal in the software without
 * restriction, including without limitation the rights to use,
 * copy, modify, merge, publish, distribute, sublicense, and/or
 * sell copies, subject to including the above copyright notice
 * and this permission notice in all copies or substantial
 * portions. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY
 * OF ANY KIND, EXPRESS OR IMPLIED.
 *
 * Lazy-load this module with dynamic import() so it stays out of
 * the initial bundle; it is only needed when a user taps
 * "Show QR code". */

export interface QrMatrix {
  version: number;
  size: number;
  /** modules[y][x], true = dark. No quiet zone included. */
  modules: boolean[][];
}

/* EC level M tables, versions 1..10 (index 0 unused). */
const ECC_PER_BLOCK_M =
  [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
const NUM_BLOCKS_M =
  [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
export const QR_MAX_VERSION = 10;
/** Max UTF-8 bytes at version 10-M byte mode. */
export const QR_MAX_BYTES = 213;

function rawDataModules(version: number): number {
  let result = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const numAlign = Math.floor(version / 7) + 2;
    result -= (25 * numAlign - 10) * numAlign - 55;
    if (version >= 7) result -= 36;
  }
  return result;
}

function dataCapacityBits(version: number): number {
  return Math.floor(rawDataModules(version) / 8) * 8
    - ECC_PER_BLOCK_M[version] * NUM_BLOCKS_M[version] * 8;
}

/* ---------- Reed-Solomon over GF(256), primitive 0x11D ---------- */
function reedSolomonDivisor(degree: number): number[] {
  const result = new Array<number>(degree).fill(0);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < result.length; j++) {
      result[j] = gfMultiply(result[j], root);
      if (j + 1 < result.length) result[j] ^= result[j + 1];
    }
    root = gfMultiply(root, 0x02);
  }
  return result;
}

function reedSolomonRemainder(data: number[], divisor: number[]): number[] {
  const result = new Array<number>(divisor.length).fill(0);
  for (const b of data) {
    const factor = b ^ result.shift()!;
    result.push(0);
    divisor.forEach((coef, i) => {
      result[i] ^= gfMultiply(coef, factor);
    });
  }
  return result;
}

function gfMultiply(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    if (((y >>> i) & 1) !== 0) z ^= x;
  }
  return z & 0xff;
}

/* ---------- bit buffer ---------- */
class BitBuffer {
  bits: number[] = [];
  append(value: number, length: number): void {
    for (let i = length - 1; i >= 0; i--) {
      this.bits.push((value >>> i) & 1);
    }
  }
}

/* ---------- encoding ---------- */
export function encodeQrMatrix(text: string): QrMatrix {
  const bytes = Array.from(new TextEncoder().encode(text));
  let version = 0;
  for (let v = 1; v <= QR_MAX_VERSION; v++) {
    const headerBits = 4 + (v >= 10 ? 16 : 8);
    if (headerBits + bytes.length * 8 <= dataCapacityBits(v)) {
      version = v;
      break;
    }
  }
  if (version === 0) {
    throw new Error(
      `Text too long for local QR (max ${QR_MAX_BYTES} bytes); ` +
      "use copy link/code instead.");
  }

  const bb = new BitBuffer();
  bb.append(0x4, 4); // byte mode
  bb.append(bytes.length, version >= 10 ? 16 : 8);
  for (const b of bytes) bb.append(b, 8);

  const capacityBits = dataCapacityBits(version);
  bb.append(0, Math.min(4, capacityBits - bb.bits.length));
  bb.append(0, (8 - (bb.bits.length % 8)) % 8);
  for (let pad = 0xec; bb.bits.length < capacityBits; pad ^= 0xec ^ 0x11) {
    bb.append(pad, 8);
  }
  const dataCodewords: number[] = [];
  for (let i = 0; i < bb.bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bb.bits[i + j];
    dataCodewords.push(byte);
  }

  /* Split into blocks, compute ECC, interleave. */
  const numBlocks = NUM_BLOCKS_M[version];
  const eccLen = ECC_PER_BLOCK_M[version];
  const totalCodewords = Math.floor(rawDataModules(version) / 8);
  const shortBlockLen = Math.floor(totalCodewords / numBlocks);
  const longBlocks = totalCodewords % numBlocks;
  const divisor = reedSolomonDivisor(eccLen);
  const blocks: number[][] = [];
  let k = 0;
  for (let i = 0; i < numBlocks; i++) {
    const datLen = shortBlockLen - eccLen
      + (i >= numBlocks - longBlocks ? 1 : 0);
    const block = dataCodewords.slice(k, k + datLen);
    k += datLen;
    const ecc = reedSolomonRemainder(block, divisor);
    /* Short blocks get a dummy pad byte at the data/ECC boundary
     * so every block has equal length; the interleave below skips
     * that slot (it is never transmitted). */
    if (i < numBlocks - longBlocks) block.push(0);
    blocks.push([...block, ...ecc]);
  }
  const finalCodewords: number[] = [];
  const maxBlockLen = Math.max(...blocks.map((b) => b.length));
  for (let i = 0; i < maxBlockLen; i++) {
    blocks.forEach((block, j) => {
      /* Skip the padding slot of short blocks (data/ECC boundary). */
      if (i !== shortBlockLen - eccLen
          || j >= numBlocks - longBlocks) {
        if (i < block.length) finalCodewords.push(block[i]);
      }
    });
  }

  /* Draw function modules, place data, choose best mask. */
  const size = version * 4 + 17;
  let best: QrMatrix | null = null;
  let bestPenalty = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const modules: (boolean | null)[][] = Array.from(
      { length: size }, () => new Array<boolean | null>(size).fill(null));
    drawFunctionModules(modules, version);
    placeData(modules, finalCodewords, mask);
    drawFormatBits(modules, mask);
    const filled = modules.map((row) => row.map((m) => m === true));
    const penalty = penaltyScore(filled);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      best = { version, size, modules: filled };
    }
  }
  return best!;
}

function setFn(modules: (boolean | null)[][], x: number, y: number,
               dark: boolean): void {
  if (0 <= x && x < modules.length && 0 <= y && y < modules.length) {
    modules[y][x] = dark;
  }
}

function drawFunctionModules(modules: (boolean | null)[][],
                             version: number): void {
  const size = modules.length;
  for (let i = 0; i < size; i++) {
    setFn(modules, 6, i, i % 2 === 0);
    setFn(modules, i, 6, i % 2 === 0);
  }
  drawFinder(modules, 3, 3);
  drawFinder(modules, size - 4, 3);
  drawFinder(modules, 3, size - 4);

  const align = alignmentPositions(version);
  for (const y of align) {
    for (const x of align) {
      if (!((x === align[0] && y === align[0])
          || (x === align[0] && y === align[align.length - 1])
          || (x === align[align.length - 1] && y === align[0]))) {
        drawAlignment(modules, x, y);
      }
    }
  }

  /* Reserve format bits (drawn for real after masking). */
  drawFormatBits(modules, 0);
  if (version >= 7) drawVersionBits(modules, version);
}

function drawFinder(modules: (boolean | null)[][], cx: number,
                    cy: number): void {
  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -4; dx <= 4; dx++) {
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      setFn(modules, cx + dx, cy + dy, dist !== 2 && dist !== 4);
    }
  }
}

function drawAlignment(modules: (boolean | null)[][], cx: number,
                       cy: number): void {
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      setFn(modules, cx + dx, cy + dy,
        Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
  }
}

function alignmentPositions(version: number): number[] {
  if (version === 1) return [];
  const num = Math.floor(version / 7) + 2;
  const step = version === 32
    ? 26
    : Math.ceil((version * 4 + 4) / (num * 2 - 2)) * 2;
  const result = [6];
  for (let pos = version * 4 + 10, i = 0; i < num - 1; i++, pos -= step) {
    result.splice(1, 0, pos);
  }
  return result;
}

function drawFormatBits(modules: (boolean | null)[][],
                        mask: number): void {
  const size = modules.length;
  /* EC level M format indicator = 0b00. */
  const data = (0b00 << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i++) {
    rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  }
  const bits = ((data << 10) | rem) ^ 0x5412;
  const get = (i: number) => ((bits >>> i) & 1) !== 0;
  for (let i = 0; i <= 5; i++) setFn(modules, 8, i, get(i));
  setFn(modules, 8, 7, get(6));
  setFn(modules, 8, 8, get(7));
  setFn(modules, 7, 8, get(8));
  for (let i = 9; i < 15; i++) setFn(modules, 14 - i, 8, get(i));
  for (let i = 0; i < 8; i++) setFn(modules, size - 1 - i, 8, get(i));
  for (let i = 8; i < 15; i++) {
    setFn(modules, 8, size - 15 + i, get(i));
  }
  setFn(modules, 8, size - 8, true); // dark module
}

function drawVersionBits(modules: (boolean | null)[][],
                         version: number): void {
  const size = modules.length;
  let rem = version;
  for (let i = 0; i < 12; i++) {
    rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
  }
  const bits = (version << 12) | rem;
  for (let i = 0; i < 18; i++) {
    const dark = ((bits >>> i) & 1) !== 0;
    setFn(modules, size - 11 + (i % 3), Math.floor(i / 3), dark);
    setFn(modules, Math.floor(i / 3), size - 11 + (i % 3), dark);
  }
}

function placeData(modules: (boolean | null)[][], codewords: number[],
                   mask: number): void {
  const size = modules.length;
  let bitIndex = 0;
  const totalBits = codewords.length * 8;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (modules[y][x] === null) {
          let dark = false;
          if (bitIndex < totalBits) {
            dark = ((codewords[bitIndex >>> 3]
              >>> (7 - (bitIndex & 7))) & 1) !== 0;
            bitIndex++;
          }
          if (maskBit(mask, x, y)) dark = !dark;
          modules[y][x] = dark;
        }
      }
    }
  }
}

function maskBit(mask: number, x: number, y: number): boolean {
  switch (mask) {
    case 0: return (x + y) % 2 === 0;
    case 1: return y % 2 === 0;
    case 2: return x % 3 === 0;
    case 3: return (x + y) % 3 === 0;
    case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
    case 5: return ((x * y) % 2) + ((x * y) % 3) === 0;
    case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
    case 7: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
    default: throw new Error("mask out of range");
  }
}

/* Mask penalty scoring (spec rules 1-4, simplified weights). */
function penaltyScore(m: boolean[][]): number {
  const size = m.length;
  let score = 0;
  const runs = (line: boolean[]) => {
    let s = 0, runColor = line[0], runLen = 1;
    for (let i = 1; i <= line.length; i++) {
      if (i < line.length && line[i] === runColor) runLen++;
      else {
        if (runLen >= 5) s += 3 + (runLen - 5);
        if (i < line.length) { runColor = line[i]; runLen = 1; }
      }
    }
    return s;
  };
  for (let y = 0; y < size; y++) {
    score += runs(m[y]);
    score += runs(m.map((row) => row[y]));
  }
  for (let y = 0; y < size - 1; y++) {
    for (let x = 0; x < size - 1; x++) {
      if (m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x]
          && m[y][x] === m[y + 1][x + 1]) score += 3;
    }
  }
  const finderLike = [true, false, true, true, true, false, true,
    false, false, false, false];
  const finderLikeRev = [...finderLike].reverse();
  const matches = (line: boolean[], pat: boolean[], at: number) =>
    pat.every((v, i) => line[at + i] === v);
  for (let y = 0; y < size; y++) {
    const col = m.map((row) => row[y]);
    for (let i = 0; i + 11 <= size; i++) {
      if (matches(m[y], finderLike, i)
          || matches(m[y], finderLikeRev, i)) score += 40;
      if (matches(col, finderLike, i)
          || matches(col, finderLikeRev, i)) score += 40;
    }
  }
  const dark = m.flat().filter(Boolean).length;
  const percent = (dark * 100) / (size * size);
  score += Math.floor(Math.abs(percent - 50) / 5) * 10;
  return score;
}

/** SVG path `d` for dark modules, with quiet-zone margin. */
export function qrSvgPath(text: string, margin = 4): {
  d: string; viewBox: string; version: number; size: number;
} {
  const { modules, size, version } = encodeQrMatrix(text);
  let d = "";
  modules.forEach((row, y) => {
    row.forEach((dark, x) => {
      if (dark) d += `M${x + margin},${y + margin}h1v1h-1z`;
    });
  });
  const total = size + margin * 2;
  return { d, viewBox: `0 0 ${total} ${total}`, version, size };
}
