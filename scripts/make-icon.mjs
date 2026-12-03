#!/usr/bin/env node

import { mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "src-tauri", "app-icon.png");

const SLATE = "#0b1220";
const GRID = "#1c2a44";
const EMERALD = "#10b981";
const EMERALD_LIGHT = "#34d399";
const AMBER = "#f59e0b";

const CANDLES = [
  [172, 690, 888, 726, 838],
  [298, 608, 848, 648, 762],
  [424, 476, 788, 522, 664],
  [550, 330, 732, 402, 558],
];
const CANDLE_W = 66;
const WICK_W = 14;

const candleSvg = CANDLES.map(([cx, wTop, wBot, bTop, bBot]) => {
  const x = cx - CANDLE_W / 2;
  return `
    <line x1="${cx}" y1="${wTop}" x2="${cx}" y2="${wBot}" stroke="${EMERALD_LIGHT}" stroke-width="${WICK_W}" stroke-linecap="round"/>
    <rect x="${x}" y="${bTop}" width="${CANDLE_W}" height="${bBot - bTop}" rx="10" fill="${EMERALD}"/>`;
}).join("");

const rupeeSvg = `
  <g stroke="${AMBER}" fill="none" stroke-linecap="round">
    <line x1="640" y1="240" x2="906" y2="240" stroke-width="40"/>
    <line x1="640" y1="336" x2="906" y2="336" stroke-width="40"/>
    <path d="M 668 244 L 668 690" stroke-width="40"/>
    <path d="M 668 348 C 806 348 872 386 872 432 C 872 492 794 500 668 500" stroke-width="40"/>
    <line x1="668" y1="556" x2="896" y2="746" stroke-width="44"/>
  </g>`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <!-- dark slate rounded square -->
  <rect x="0" y="0" width="1024" height="1024" rx="228" fill="${SLATE}"/>
  <!-- faint horizontal chart gridlines -->
  <g stroke="${GRID}" stroke-width="8">
    <line x1="96" y1="330" x2="928" y2="330"/>
    <line x1="96" y1="530" x2="928" y2="530"/>
    <line x1="96" y1="730" x2="928" y2="730"/>
  </g>
  ${candleSvg}
  ${rupeeSvg}
</svg>`;

await mkdir(path.dirname(OUT), { recursive: true });
const info = await sharp(Buffer.from(svg), { density: 96 })
  .resize(1024, 1024, { fit: "fill" })
  .png()
  .toFile(OUT);

const size = (await stat(OUT)).size;

console.log(
  `[icon] wrote ${path.relative(ROOT, OUT)} — ${info.width}×${info.height} px, ${(size / 1024).toFixed(0)} KB`,
);
console.log(`[icon] next: bunx @tauri-apps/cli icon src-tauri/app-icon.png  (generates src-tauri/icons/)`);
