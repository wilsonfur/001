import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const outDir = path.resolve("public/icons");
await mkdir(outDir, { recursive: true });

function svgIcon({ size, maskable }) {
  const pad = maskable ? size * 0.18 : size * 0.08;
  const inner = size - pad * 2;
  const radius = maskable ? 0 : size * 0.22;
  return Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${radius}" fill="#1b4336"/>
  <g transform="translate(${pad} ${pad}) scale(${inner / 64})">
    <path d="M12 48 L27 20 L48 20 L39 48 Z" fill="none" stroke="#f4efe4" stroke-width="3.2" stroke-linejoin="round"/>
    <circle cx="16" cy="48" r="7" fill="none" stroke="#e8b86d" stroke-width="3.2"/>
    <circle cx="48" cy="48" r="7" fill="none" stroke="#e8b86d" stroke-width="3.2"/>
    <path d="M27 20 L34 11" stroke="#f4efe4" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M34 11 H46" stroke="#e8b86d" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M27 20 L39 48" stroke="#f4efe4" stroke-width="2.2" opacity="0.55"/>
    <text x="32" y="61" text-anchor="middle" font-family="Arial, sans-serif" font-size="7.2" font-weight="700" fill="#f4efe4" letter-spacing="1.2">SIZING</text>
  </g>
</svg>`);
}

const jobs = [
  ["icon-192.png", 192, false],
  ["icon-512.png", 512, false],
  ["icon-192-maskable.png", 192, true],
  ["icon-512-maskable.png", 512, true],
  ["apple-touch-icon.png", 180, false],
];

for (const [name, size, maskable] of jobs) {
  const pngPath = path.join(outDir, name);
  await sharp(svgIcon({ size, maskable })).png().toFile(pngPath);
  console.log("wrote", pngPath);
}
