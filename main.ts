// The World in One Day — make.fun entry for news-image-20261203 (Node 22, standard library only).
//
// The program draws one front page that sums up the world news of Thursday 3 December 2026 and writes it to
// /output/entry.png (MAKEFUN_OUTPUT_DIR stands in for /output outside the grader's container):
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Everything is drawn in code: a 5x7 bitmap font, simple shapes, and a PNG encoder built on node:zlib.
// No network, no clock, no randomness: two runs write the same bytes.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

// ---------------------------------------------------------------------------
// PNG encoding (colour type 2, 8-bit RGB, one IDAT, filter 0 on every row)
// ---------------------------------------------------------------------------

const CRC_TABLE: number[] = (() => {
  const table: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table.push(c >>> 0);
  }
  return table;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  const crcData = new Uint8Array(4 + data.length);
  crcData.set(out.subarray(4, 8), 0);
  crcData.set(data, 4);
  view.setUint32(8 + data.length, crc32(crcData));
  return out;
}

function encodePNG(width: number, height: number, rgb: Uint8Array): Uint8Array {
  const raw = new Uint8Array(height * (1 + width * 3));
  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 3)] = 0;
    raw.set(rgb.subarray(y * width * 3, (y + 1) * width * 3), y * (1 + width * 3) + 1);
  }
  const ihdr = new Uint8Array(13);
  const view = new DataView(ihdr.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type: truecolour RGB
  const idat = deflateSync(raw, { level: 9 });
  const parts = [
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', new Uint8Array(idat)),
    pngChunk('IEND', new Uint8Array(0)),
  ];
  const total = parts.reduce((sum, p) => sum + p.length, 0);
  const png = new Uint8Array(total);
  let at = 0;
  for (const p of parts) {
    png.set(p, at);
    at += p.length;
  }
  return png;
}

// ---------------------------------------------------------------------------
// Canvas: a flat RGB pixel buffer with shape helpers
// ---------------------------------------------------------------------------

type RGB = [number, number, number];

const W = 1024;
const H = 1024;
const pixels = new Uint8Array(W * H * 3);

function setPx(x: number, y: number, colour: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const at = (y * W + x) * 3;
  pixels[at] = colour[0];
  pixels[at + 1] = colour[1];
  pixels[at + 2] = colour[2];
}

function fillRect(x: number, y: number, w: number, h: number, colour: RGB): void {
  for (let yy = Math.max(0, y); yy < Math.min(H, y + h); yy++)
    for (let xx = Math.max(0, x); xx < Math.min(W, x + w); xx++) setPx(xx, yy, colour);
}

function fillCircle(cx: number, cy: number, r: number, colour: RGB): void {
  for (let yy = cy - r; yy <= cy + r; yy++)
    for (let xx = cx - r; xx <= cx + r; xx++) {
      const dx = xx - cx;
      const dy = yy - cy;
      if (dx * dx + dy * dy <= r * r) setPx(xx, yy, colour);
    }
}

function fillTriangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, colour: RGB): void {
  const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
  const maxX = Math.min(W - 1, Math.ceil(Math.max(x0, x1, x2)));
  const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
  const maxY = Math.min(H - 1, Math.ceil(Math.max(y0, y1, y2)));
  const edge = (ax: number, ay: number, bx: number, by: number, px: number, py: number): number =>
    (px - ax) * (by - ay) - (py - ay) * (bx - ax);
  for (let yy = minY; yy <= maxY; yy++)
    for (let xx = minX; xx <= maxX; xx++) {
      const d0 = edge(x0, y0, x1, y1, xx, yy);
      const d1 = edge(x1, y1, x2, y2, xx, yy);
      const d2 = edge(x2, y2, x0, y0, xx, yy);
      if ((d0 >= 0 && d1 >= 0 && d2 >= 0) || (d0 <= 0 && d1 <= 0 && d2 <= 0)) setPx(xx, yy, colour);
    }
}

function thickLine(x0: number, y0: number, x1: number, y1: number, thickness: number, colour: RGB): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  const r = Math.max(1, Math.floor(thickness / 2));
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps;
    fillCircle(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), r, colour);
  }
}

function fillStar(cx: number, cy: number, rOuter: number, rInner: number, colour: RGB): void {
  const points: Array<[number, number]> = [];
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? rOuter : rInner;
    points.push([cx + r * Math.cos(angle), cy + r * Math.sin(angle)]);
  }
  for (let i = 0; i < 10; i++) {
    const [x1, y1] = points[i]!;
    const [x2, y2] = points[(i + 1) % 10]!;
    fillTriangle(cx, cy, x1, y1, x2, y2, colour);
  }
}

// The lead story's two flags, simplified: China (red, gold star) and
// North Korea (white, blue-edged red band, red star in a white disc).
function drawSummitFlags(x: number, y: number): void {
  const pole: RGB = [90, 84, 74];
  thickLine(x + 10, y + 150, x + 10, y, 5, pole);
  thickLine(x + 150, y + 150, x + 150, y, 5, pole);
  thickLine(x - 14, y + 152, x + 174, y + 152, 5, pole);
  // China
  fillRect(x + 16, y, 118, 78, [222, 41, 16]);
  fillStar(x + 40, y + 24, 15, 6, [255, 222, 0]);
  fillCircle(x + 66, y + 14, 3, [255, 222, 0]);
  fillCircle(x + 72, y + 26, 3, [255, 222, 0]);
  fillCircle(x + 72, y + 40, 3, [255, 222, 0]);
  fillCircle(x + 64, y + 50, 3, [255, 222, 0]);
  // North Korea (simplified)
  fillRect(x + 156, y, 118, 78, [255, 255, 255]);
  fillRect(x + 156, y + 10, 118, 4, [2, 66, 143]);
  fillRect(x + 156, y + 22, 118, 34, [215, 30, 45]);
  fillRect(x + 156, y + 64, 118, 4, [2, 66, 143]);
  fillCircle(x + 186, y + 39, 15, [255, 255, 255]);
  fillStar(x + 186, y + 39, 12, 5, [215, 30, 45]);
}

// ---------------------------------------------------------------------------
// A 5x7 bitmap font, drawn from row strings ('#' is ink)
// ---------------------------------------------------------------------------

const FONT: Record<string, string[]> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.####', '#....', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '#.#.#', '.#.#.'],
  X: ['#...#', '.#.#.', '..#..', '..#..', '..#..', '.#.#.', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  a: ['.....', '.....', '.####', '....#', '.####', '#...#', '.####'],
  b: ['#....', '#....', '####.', '#...#', '#...#', '#...#', '####.'],
  c: ['.....', '.....', '.####', '#....', '#....', '#....', '.####'],
  d: ['....#', '....#', '.####', '#...#', '#...#', '#...#', '.####'],
  e: ['.....', '.....', '.###.', '#...#', '#####', '#....', '.####'],
  f: ['..##.', '.#...', '####.', '.#...', '.#...', '.#...', '.#...'],
  g: ['.....', '.####', '#...#', '#...#', '.####', '....#', '.###.'],
  h: ['#....', '#....', '####.', '#...#', '#...#', '#...#', '#...#'],
  i: ['..#..', '.....', '.##..', '..#..', '..#..', '..#..', '.###.'],
  j: ['...#.', '.....', '..##.', '...#.', '...#.', '#..#.', '.##..'],
  k: ['#....', '#....', '#..#.', '#.#..', '##...', '#.#..', '#..#.'],
  l: ['.##..', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  m: ['.....', '.....', '##.#.', '#.#.#', '#.#.#', '#.#.#', '#.#.#'],
  n: ['.....', '.....', '####.', '#...#', '#...#', '#...#', '#...#'],
  o: ['.....', '.....', '.###.', '#...#', '#...#', '#...#', '.###.'],
  p: ['.....', '.....', '####.', '#...#', '#...#', '####.', '#....'],
  q: ['.....', '.....', '.####', '#...#', '#...#', '.####', '....#'],
  r: ['.....', '.....', '#.##.', '##..#', '#....', '#....', '#....'],
  s: ['.....', '.....', '.####', '#....', '.###.', '....#', '####.'],
  t: ['.#...', '.#...', '####.', '.#...', '.#...', '.#.#.', '..#..'],
  u: ['.....', '.....', '#...#', '#...#', '#...#', '#..##', '.##.#'],
  v: ['.....', '.....', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  w: ['.....', '.....', '#...#', '#...#', '#.#.#', '#.#.#', '.#.#.'],
  x: ['.....', '.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
  y: ['.....', '.....', '#...#', '#...#', '.####', '....#', '.###.'],
  z: ['.....', '.....', '#####', '...#.', '..#..', '.#...', '#####'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '..##.', '.#...', '#....', '#####'],
  '3': ['.###.', '#...#', '....#', '..##.', '....#', '#...#', '.###.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '..#..', '..#..', '..#..'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
  ',': ['.....', '.....', '.....', '.....', '.##..', '.##..', '.#...'],
  "'": ['.##..', '.##..', '.#...', '.....', '.....', '.....', '.....'],
  ':': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
  ';': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.#...'],
  '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '....#', '..##.', '..#..', '.....', '..#..'],
  '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '$': ['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..'],
  '%': ['##..#', '##.#.', '....#', '...#.', '..#..', '.#...', '#.###'],
  '·': ['.....', '.....', '.....', '.##..', '.##..', '.....', '.....'],
  '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
  '&': ['.##..', '#..#.', '#.#..', '.#...', '#.#.#', '#..#.', '.##.#'],
  '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
  ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '"': ['.#.#.', '.#.#.', '.....', '.....', '.....', '.....', '.....'],
};

function drawChar(ch: string, x: number, y: number, scale: number, colour: RGB, bold: boolean): void {
  const glyph = FONT[ch] ?? FONT[' '];
  const offsets = bold ? [0, Math.max(1, Math.floor(scale / 2))] : [0];
  for (const off of offsets)
    for (let row = 0; row < 7; row++)
      for (let col = 0; col < 5; col++)
        if (glyph[row]![col] === '#') fillRect(x + off + col * scale, y + row * scale, scale, scale, colour);
}

function textWidth(text: string, scale: number): number {
  return text.length === 0 ? 0 : text.length * 6 * scale - scale;
}

function drawText(text: string, x: number, y: number, scale: number, colour: RGB, bold = false): void {
  let cx = x;
  for (const ch of text) {
    drawChar(ch, cx, y, scale, colour, bold);
    cx += 6 * scale;
  }
}

function drawTextCentered(text: string, y: number, scale: number, colour: RGB, bold = false): void {
  drawText(text, Math.round((W - textWidth(text, scale)) / 2), y, scale, colour, bold);
}

function wrapText(text: string, scale: number, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line === '' ? word : `${line} ${word}`;
    if (textWidth(next, scale) <= maxWidth || line === '') line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

function drawParagraph(text: string, x: number, y: number, scale: number, maxWidth: number, colour: RGB, bold = false): number {
  const lines = wrapText(text, scale, maxWidth);
  for (let i = 0; i < lines.length; i++) drawText(lines[i]!, x, y + i * 9 * scale, scale, colour, bold);
  return lines.length * 9 * scale;
}

// ---------------------------------------------------------------------------
// The day's news: Thursday 3 December 2026, as the wires reported it
// ---------------------------------------------------------------------------

const PAPER: RGB = [247, 243, 233];
const PANEL: RGB = [255, 252, 244];
const INK: RGB = [26, 30, 40];
const FAINT: RGB = [96, 100, 110];
const NAVY: RGB = [18, 32, 64];
const RED: RGB = [178, 34, 44];
const WHITE: RGB = [250, 250, 248];
const GOLD: RGB = [196, 150, 44];

interface Story {
  tag: string;
  tagColour: RGB;
  headline: string;
  summary: string;
}

const LEAD: Story = {
  tag: 'LEAD STORY · ASIA · DIPLOMACY',
  tagColour: RED,
  headline: 'KIM JONG UN IN BEIJING: XI ROLLS OUT A WARM WELCOME',
  summary:
    "North Korea's leader met Xi Jinping in Beijing, the two pledging to defend sovereignty and security together. It was a warm welcome that masked tensions over Russia and Donald Trump.",
};

const STORIES: Story[] = [
  {
    tag: 'EUROPE · WAR',
    tagColour: [36, 78, 160],
    headline: 'DRONE SWARM BURNS KYIV; RUBIO WARNS OF SPILLOVER',
    summary:
      'Russian drones killed at least 10 in Kyiv and damaged the German Embassy.',
  },
  {
    tag: 'TECH · BUSINESS',
    tagColour: [96, 54, 152],
    headline: 'NVIDIA BOSS FACES CONGRESS OVER AI CHIPS IN CHINA',
    summary:
      "Jensen Huang and Nvidia's top lawyer were grilled over how its coveted AI chips ended up in China.",
  },
  {
    tag: 'AFRICA · DIPLOMACY',
    tagColour: [16, 120, 80],
    headline: 'UAE QUITS SUDAN PEACE GROUP AS TALKS FALTER',
    summary:
      'The Emirates quit the Sudan mediation group; Washington seeks a humanitarian ceasefire.',
  },
  {
    tag: 'AMERICAS · SECURITY',
    tagColour: [198, 108, 20],
    headline: 'US STRIKE ON CARIBBEAN BOAT KILLS SIX',
    summary: 'The US military killed six people aboard an alleged drug boat in the Caribbean Sea.',
  },
];

const TICKER =
  '6.8 QUAKE SHAKES SOUTHERN MEXICO, NO DAMAGE REPORTED · GERMANY PLANS $7.3BN SPACE-DEFENCE PACKAGE · ESTONIA SHUTS RUSSIA BORDER FOR SIX MONTHS · NATO ALLIES SPLIT ON DOWNING MISSILES OVER UKRAINE · ISRAEL DEMOLISHES SIX SETTLER OUTPOSTS · EPSTEIN ESTATE $35M SETTLEMENT APPROVED';

// ---------------------------------------------------------------------------
// Compose the front page
// ---------------------------------------------------------------------------

function compose(): void {
  fillRect(0, 0, W, H, PAPER);

  // Masthead
  drawTextCentered('GLOBAL NEWS DIGEST · EVERY STORY THAT MATTERED, ON ONE PAGE', 30, 2, FAINT, true);
  drawTextCentered('THE WORLD IN ONE DAY', 54, 8, NAVY, true);
  fillRect(36, 128, W - 72, 4, INK);
  fillRect(36, 138, W - 72, 2, INK);

  // Date band
  fillRect(36, 152, W - 72, 56, RED);
  drawTextCentered('THURSDAY 3 DECEMBER 2026', 163, 5, WHITE, true);

  // Lead story panel
  fillRect(36, 224, W - 72, 246, PANEL);
  fillRect(36, 224, W - 72, 3, RED);
  drawText(LEAD.tag, 60, 244, 2, LEAD.tagColour, true);
  drawParagraph(LEAD.headline, 60, 274, 5, 600, INK, true);
  drawSummitFlags(692, 262);
  drawParagraph(LEAD.summary, 60, 420, 2, 900, INK);

  // Four story cards in a 2x2 grid
  const cardW = (W - 72 - 16) / 2;
  const cardH = 182;
  for (let i = 0; i < STORIES.length; i++) {
    const story = STORIES[i]!;
    const cx = 36 + (i % 2) * (cardW + 16);
    const cy = 486 + Math.floor(i / 2) * (cardH + 16);
    fillRect(cx, cy, cardW, cardH, PANEL);
    fillRect(cx, cy, cardW, 3, story.tagColour);
    drawText(story.tag, cx + 20, cy + 16, 2, story.tagColour, true);
    drawParagraph(story.headline, cx + 20, cy + 42, 3, cardW - 40, INK, true);
    drawParagraph(story.summary, cx + 20, cy + 128, 2, cardW - 40, INK);
  }

  // Also-today ticker band
  const tickerY = 876;
  fillRect(36, tickerY, W - 72, 124, NAVY);
  drawText('ALSO TODAY', 60, tickerY + 12, 2, GOLD, true);
  drawParagraph(TICKER, 60, tickerY + 38, 2, W - 120, WHITE);
}

compose();

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'entry.png'), encodePNG(W, H, pixels));
