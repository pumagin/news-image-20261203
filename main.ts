// news-image-20261203 — "The world in one image: Thursday 3 December 2026"
// A single self-contained program that draws the day's news as one 1024x1024
// PNG, procedurally, from scratch: framebuffer + 5x7 bitmap font + hand-written
// PNG encoder. Node 22, stdlib only (node:fs, node:zlib). No network, no assets,
// no randomness: two runs produce byte-identical output.
//
// The four stories (all reported on 3 December 2026):
//   1. Xi Jinping welcomes Kim Jong Un to Beijing; China and North Korea
//      pledge closer ties on Kim's first state visit. (Reuters / BBC)
//   2. Trump seeks a $1.5 trillion US military budget to match China.
//      (3 Dec news roundups)
//   3. India's Lok Sabha passes the Delimitation Bill, 363 votes to 166.
//      (The Times of India / 3 Dec headlines)
//   4. A UN investigation finds reasonable grounds to believe Israel may
//      have committed war crimes and crimes against humanity in Lebanon.
//      (3 Dec headlines)
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- palette ---
const INK = [20, 33, 61]; // deep navy
const PAPER = [247, 243, 234]; // warm off-white
const WHITE = [255, 255, 255];
const GOLD = [217, 164, 65];
const GOLD_DARK = [176, 124, 32];
const GREY = [90, 90, 86];
const LINE = [216, 210, 196];
const RED = [180, 35, 24];
const BLUE = [29, 78, 216];
const GREEN = [21, 128, 61];
const TEAL = [15, 118, 110];
const LIGHT_BLUE = [0, 129, 200]; // UN blue

// ------------------------------------------------------------- 5x7 font ---
// Each glyph: 7 rows of 5 bits, '#' = on. Hand-drawn for this entry.
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00010", "00100", "00000", "00100"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  '"': ["01010", "01010", "00000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "—": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  $: ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "+": ["00000", "00100", "00100", "01110", "00100", "00100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "·": ["00000", "00000", "00000", "01100", "01100", "00000", "00000"],
  "×": ["00000", "10001", "01010", "00100", "01010", "10001", "00000"],
  "’": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
};

// ------------------------------------------------------------- framebuffer ---
// RGB, row-major, 3 bytes per pixel.
const fb = new Uint8Array(W * H * 3);

function setPx(x: number, y: number, c: number[]): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  fb[i] = c[0];
  fb[i + 1] = c[1];
  fb[i + 2] = c[2];
}

function fillRect(x: number, y: number, w: number, h: number, c: number[]): void {
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(W, Math.ceil(x + w));
  const y1 = Math.min(H, Math.ceil(y + h));
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) setPx(xx, yy, c);
  }
}

function fillCircle(cx: number, cy: number, r: number, c: number[]): void {
  const r2 = r * r;
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r2) setPx(x, y, c);
    }
  }
}

function ring(cx: number, cy: number, rOuter: number, rInner: number, c: number[]): void {
  const o2 = rOuter * rOuter;
  const i2 = rInner * rInner;
  for (let y = Math.floor(cy - rOuter); y <= Math.ceil(cy + rOuter); y++) {
    for (let x = Math.floor(cx - rOuter); x <= Math.ceil(cx + rOuter); x++) {
      const d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy);
      if (d2 <= o2 && d2 >= i2) setPx(x, y, c);
    }
  }
}

// Bresenham line, thickness 1 (call repeatedly for thicker lines).
function line(x0: number, y0: number, x1: number, y1: number, c: number[]): void {
  let ax = Math.round(x0);
  let ay = Math.round(y0);
  const bx = Math.round(x1);
  const by = Math.round(y1);
  const dx = Math.abs(bx - ax);
  const dy = -Math.abs(by - ay);
  const sx = ax < bx ? 1 : -1;
  const sy = ay < by ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    setPx(ax, ay, c);
    if (ax === bx && ay === by) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      ax += sx;
    }
    if (e2 <= dx) {
      err += dx;
      ay += sy;
    }
  }
}

function thickLine(x0: number, y0: number, x1: number, y1: number, t: number, c: number[]): void {
  const half = Math.floor(t / 2);
  for (let oy = -half; oy <= half; oy++) {
    for (let ox = -half; ox <= half; ox++) {
      line(x0 + ox, y0 + oy, x1 + ox, y1 + oy, c);
    }
  }
}

// Filled polygon by scanline.
function fillPoly(pts: [number, number][], c: number[]): void {
  if (pts.length < 3) return;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [, y] of pts) {
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  for (let y = Math.ceil(minY); y <= Math.floor(maxY); y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[(i + 1) % pts.length];
      if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) {
        xs.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const xa = Math.ceil(xs[k]);
      const xb = Math.floor(xs[k + 1]);
      for (let x = xa; x <= xb; x++) setPx(x, y, c);
    }
  }
}

// Five-pointed star, outer radius ro, inner radius ri.
function star(cx: number, cy: number, ro: number, ri: number, c: number[]): void {
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? ro : ri;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  fillPoly(pts, c);
}

// ------------------------------------------------------------------ text ---
function textWidth(text: string, scale: number): number {
  // 5px glyph + 1px gap per char, last char has no trailing gap.
  return text.length === 0 ? 0 : text.length * 6 * scale - scale;
}

function drawChar(x: number, y: number, ch: string, scale: number, c: number[]): void {
  const g = FONT[ch] ?? FONT["?"];
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 5; col++) {
      if (g[row][col] === "1") {
        fillRect(x + col * scale, y + row * scale, scale, scale, c);
      }
    }
  }
}

function drawText(x: number, y: number, text: string, scale: number, c: number[]): void {
  let cx = x;
  for (const ch of text) {
    drawChar(cx, y, ch, scale, c);
    cx += 6 * scale;
  }
}

function drawTextCentred(cx: number, y: number, text: string, scale: number, c: number[]): void {
  drawText(cx - Math.floor(textWidth(text, scale) / 2), y, text, scale, c);
}

// Word-wrap plain text to lines fitting maxW px at the given scale.
function wrapText(text: string, maxW: number, scale: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const trial = cur === "" ? w : cur + " " + w;
    if (textWidth(trial, scale) <= maxW) {
      cur = trial;
    } else {
      if (cur !== "") lines.push(cur);
      cur = w;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}

// ------------------------------------------------------------ PNG encoder ---
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}

function encodePNG(): Buffer {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace
  // Raw scanlines: one filter byte (0 = None) + W*3 bytes per row.
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(fb.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ------------------------------------------------------------------ icons ---
// Each icon draws inside a box (x, y, w, h) centred on (x + w/2, y + h/2).

// 1. Xi welcomes Kim — the flags of China and North Korea on crossed poles.
function iconFlags(x: number, y: number, w: number, h: number): void {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const fw = 132;
  const fh = 88;
  // Poles.
  thickLine(cx - 96, cy + 62, cx - 58, cy - 58, 4, GOLD_DARK);
  thickLine(cx + 96, cy + 62, cx + 58, cy - 58, 4, GOLD_DARK);
  fillCircle(cx - 58, cy - 58, 6, GOLD);
  fillCircle(cx + 58, cy - 58, 6, GOLD);
  // China flag (left), tilted with its pole.
  fillRect(cx - 188, cy - 52, fw, fh, [222, 41, 16]);
  star(cx - 188 + 26, cy - 52 + 26, 15, 6, [255, 222, 0]);
  star(cx - 188 + 62, cy - 52 + 12, 6, 2.5, [255, 222, 0]);
  star(cx - 188 + 78, cy - 52 + 26, 6, 2.5, [255, 222, 0]);
  star(cx - 188 + 72, cy - 52 + 46, 6, 2.5, [255, 222, 0]);
  star(cx - 188 + 54, cy - 52 + 54, 6, 2.5, [255, 222, 0]);
  // North Korea flag (right).
  const nx = cx + 56;
  const ny = cy - 52;
  fillRect(nx, ny, fw, fh, [0, 82, 180]); // blue top band
  fillRect(nx, ny + 22, fw, 44, WHITE); // white middle band
  fillRect(nx, ny + 66, fw, 22, [237, 28, 36]); // red bottom band
  fillRect(nx, ny + 22, fw, 8, [237, 28, 36]); // red stripe inside white
  fillCircle(nx + 30, ny + 44, 17, WHITE);
  star(nx + 30, ny + 44, 13, 5, [237, 28, 36]);
  // Gold handshake arc under the flags.
  fillRect(cx - 120, cy + 66, 240, 6, GOLD);
  fillCircle(cx - 120, cy + 69, 5, GOLD);
  fillCircle(cx + 120, cy + 69, 5, GOLD);
}

// 2. Trump seeks a $1.5tn military budget — a jet climbing past a gold coin.
function iconJet(x: number, y: number, w: number, h: number): void {
  const cx = x + w / 2;
  const cy = y + h / 2;
  // Climbing jet, nose up-right.
  const jet: [number, number][] = [
    [cx - 150, cy + 34],
    [cx - 60, cy + 6],
    [cx + 40, cy - 44],
    [cx + 120, cy - 62],
    [cx + 96, cy - 26],
    [cx + 150, cy - 8],
    [cx + 96, cy + 2],
    [cx + 20, cy + 22],
    [cx - 40, cy + 52],
    [cx - 110, cy + 58],
  ];
  fillPoly(jet, [70, 85, 110]);
  // Wings.
  fillPoly(
    [
      [cx - 40, cy + 8],
      [cx + 10, cy - 8],
      [cx - 30, cy + 52],
      [cx - 70, cy + 44],
    ],
    [52, 66, 92]
  );
  // Tail fin.
  fillPoly(
    [
      [cx - 120, cy + 26],
      [cx - 96, cy - 6],
      [cx - 70, cy + 10],
      [cx - 88, cy + 34],
    ],
    [52, 66, 92]
  );
  // Cockpit.
  fillPoly(
    [
      [cx + 52, cy - 40],
      [cx + 92, cy - 52],
      [cx + 78, cy - 28],
      [cx + 44, cy - 22],
    ],
    LIGHT_BLUE
  );
  // Exhaust trail.
  thickLine(cx - 150, cy + 36, cx - 196, cy + 52, 5, GOLD);
  fillCircle(cx - 196, cy + 52, 5, GOLD);
  // Gold dollar coin, bottom-right.
  fillCircle(cx + 150, cy + 52, 30, GOLD);
  ring(cx + 150, cy + 52, 30, 24, GOLD_DARK);
  drawTextCentred(cx + 150, cy + 52 - 21, "$", 6, [120, 84, 16]);
}

// 3. India passes the Delimitation Bill — parliament dome over a 363-166 vote bar.
// Drawn top-down inside the icon box (x, y, w, h) so nothing overflows it.
function iconParliament(x: number, y: number, w: number, h: number): void {
  const ix = x + w / 2;
  const iy = y;
  const bx = ix - 170;
  const bw = 340;
  // Dome: top half of a circle only, so it reads as a dome, not a sun.
  fillCircle(ix, iy + 48, 40, [200, 120, 40]);
  fillRect(ix - 41, iy + 48, 82, 44, WHITE);
  fillRect(ix - 2, iy + 2, 4, 10, [200, 120, 40]);
  fillCircle(ix, iy + 2, 4, GOLD);
  // Entablature + colonnade.
  fillRect(bx, iy + 48, bw, 10, [140, 90, 50]);
  for (let i = 0; i < 9; i++) {
    const colX = bx + 14 + i * 36;
    fillRect(colX, iy + 58, 12, 50, [214, 196, 168]);
  }
  fillRect(bx, iy + 108, bw, 8, [140, 90, 50]);
  fillRect(bx - 8, iy + 116, bw + 16, 6, [120, 76, 40]);
  // Vote bar: 363 for (green) vs 166 against (red), true proportions,
  // with the numbers set in white inside the bar so nothing collides.
  const barY = iy + 124;
  const barW = 300;
  const forW = Math.round((barW * 363) / 529);
  fillRect(ix - barW / 2, barY, forW, 14, GREEN);
  fillRect(ix - barW / 2 + forW, barY, barW - forW, 14, RED);
  drawText(ix - barW / 2 + 6, barY + 1, "363", 2, WHITE);
  drawText(ix + barW / 2 - 6 - textWidth("166", 2), barY + 1, "166", 2, WHITE);
}

// 4. UN finds grounds to believe war crimes in Lebanon — UN emblem + scales.
function iconUN(x: number, y: number, w: number, h: number): void {
  const cx = x + w / 2;
  const cy = y + 54;
  // UN-style emblem: blue disc, white globe grid.
  fillCircle(cx, cy, 48, LIGHT_BLUE);
  ring(cx, cy, 48, 42, WHITE);
  // Globe: ellipse outline + meridians + parallels (approximated with lines).
  ring(cx, cy, 32, 28, WHITE);
  line(cx - 32, cy, cx + 32, cy, WHITE);
  line(cx, cy - 32, cx, cy + 32, WHITE);
  line(cx - 27, cy - 16, cx + 27, cy - 16, WHITE);
  line(cx - 27, cy + 16, cx + 27, cy + 16, WHITE);
  // Olive branches: two arcs of small leaves under the globe.
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * (0.15 + i * 0.12);
    fillCircle(cx - 48 * Math.cos(a), cy + 48 * Math.sin(a) - 4, 4, WHITE);
    fillCircle(cx + 48 * Math.cos(a), cy + 48 * Math.sin(a) - 4, 4, WHITE);
  }
  // Scales of justice under the emblem.
  const sy = cy + 66;
  thickLine(cx - 52, sy - 26, cx + 52, sy - 26, 4, INK);
  thickLine(cx, sy - 26, cx, sy + 6, 4, INK);
  line(cx - 52, sy - 26, cx - 52, sy - 2, INK);
  line(cx + 52, sy - 26, cx + 52, sy - 2, INK);
  fillPoly(
    [
      [cx - 66, sy - 2],
      [cx - 38, sy - 2],
      [cx - 52, sy + 16],
    ],
    GOLD
  );
  fillPoly(
    [
      [cx + 38, sy - 2],
      [cx + 66, sy - 2],
      [cx + 52, sy + 16],
    ],
    GOLD
  );
  fillRect(cx - 16, sy + 6, 32, 5, INK);
}

// ---------------------------------------------------------------- layout ---
const PANEL_W = 488;
const PANEL_H = 391;
const MARGIN = 16;
const GUTTER = 16;

interface Story {
  tag: string;
  headline: string;
  sub: string;
  accent: number[];
  icon: (x: number, y: number, w: number, h: number) => void;
}

const STORIES: Story[] = [
  {
    tag: "ASIA · DIPLOMACY",
    headline: "XI WELCOMES KIM TO BEIJING",
    sub: "China and North Korea pledge closer ties on Kim's first state visit.",
    accent: RED,
    icon: iconFlags,
  },
  {
    tag: "UNITED STATES · DEFENCE",
    headline: "TRUMP SEEKS $1.5TN MILITARY BUDGET",
    sub: "$1.5 trillion for defence — to match China.",
    accent: BLUE,
    icon: iconJet,
  },
  {
    tag: "SOUTH ASIA · DEMOCRACY",
    headline: "INDIA PASSES DELIMITATION BILL",
    sub: "The Lok Sabha votes 363 to 166 for a landmark redrawing of seats.",
    accent: GREEN,
    icon: iconParliament,
  },
  {
    tag: "MIDDLE EAST · LAW",
    headline: "UN: WAR CRIMES FINDING ON LEBANON",
    sub: "UN sees grounds to believe Israel may have committed war crimes.",
    accent: TEAL,
    icon: iconUN,
  },
];

function drawPanel(px: number, py: number, s: Story): void {
  // Border + white face.
  fillRect(px, py, PANEL_W, PANEL_H, LINE);
  fillRect(px + 2, py + 2, PANEL_W - 4, PANEL_H - 4, WHITE);
  // Accent strip.
  fillRect(px + 2, py + 2, PANEL_W - 4, 10, s.accent);
  // Icon zone.
  s.icon(px + 20, py + 22, PANEL_W - 40, 140);
  // Tag line.
  drawText(px + 20, py + 178, s.tag, 2, s.accent);
  // Headline, scale 4, wrapped to the panel width.
  const headLines = wrapText(s.headline, PANEL_W - 40, 4);
  let hy = py + 204;
  for (const ln of headLines) {
    drawText(px + 20, hy, ln, 4, INK);
    hy += 34;
  }
  // Sub-caption, scale 3, set in caps to match the 5x7 font (no lowercase).
  const subLines = wrapText(s.sub.toUpperCase(), PANEL_W - 40, 3);
  let sy = hy + 10;
  for (const ln of subLines) {
    drawText(px + 20, sy, ln, 3, GREY);
    sy += 27;
  }
}

function draw(): void {
  fillRect(0, 0, W, H, PAPER);
  // Header band.
  fillRect(0, 0, W, 150, INK);
  drawTextCentred(W / 2, 24, "THE WORLD IN ONE IMAGE", 3, GOLD);
  drawTextCentred(W / 2, 62, "THURSDAY 3 DECEMBER 2026", 6, WHITE);
  fillRect(0, 146, W, 4, GOLD);
  // 2x2 grid.
  for (let i = 0; i < 4; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const px = MARGIN + col * (PANEL_W + GUTTER);
    const py = 166 + row * (PANEL_H + GUTTER);
    drawPanel(px, py, STORIES[i]);
  }
  // Footer: sources.
  drawTextCentred(
    W / 2,
    990,
    "REPORTED 3 DECEMBER 2026 · SOURCES: REUTERS, BBC, THE TIMES OF INDIA",
    2,
    GREY
  );
}

// ------------------------------------------------------------------- main ---
function main(): void {
  const outDir =
    process.argv[2] ?? process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  // Clear only the output dir's children — never the dir itself.
  mkdirSync(outDir, { recursive: true });
  for (const name of readdirSync(outDir)) {
    rmSync(`${outDir}/${name}`, { recursive: true, force: true });
  }
  draw();
  const png = encodePNG();
  writeFileSync(`${outDir}/entry.png`, png);
  // Gate self-check: PNG signature, 1024x1024, at most 1 MiB.
  if (png[0] !== 0x89 || png[1] !== 0x50 || png[2] !== 0x4e || png[3] !== 0x47) {
    throw new Error("not a PNG");
  }
  const w = png.readUInt32BE(16);
  const h = png.readUInt32BE(20);
  if (w !== W || h !== H) throw new Error(`bad dimensions ${w}x${h}`);
  if (png.length > 1048576) throw new Error(`too big: ${png.length} bytes`);
  console.log(`entry.png: ${w}x${h}, ${png.length} bytes`);
}

main();
