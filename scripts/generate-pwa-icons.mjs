// Generates the PWA icon set without external image dependencies.
// Run with: node scripts/generate-pwa-icons.mjs
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "public", "icons");
mkdirSync(outDir, { recursive: true });

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([length, body, crc]);
}

function encodePng(size, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y += 1) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const lerp = (a, b, t) => Math.round(a + (b - a) * t);
const clamp01 = (value) => Math.max(0, Math.min(1, value));

function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq === 0 ? 0 : clamp01(((px - ax) * dx + (py - ay) * dy) / lengthSq);
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function render(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const center = size / 2;
  const scale = size / 512;

  const ringRadius = 158 * scale;
  const ringThickness = 15 * scale;
  const chevronThickness = 19 * scale;
  const chevronLeft = [center - 78 * scale, center + 34 * scale];
  const chevronTop = [center, center - 74 * scale];
  const chevronRight = [center + 78 * scale, center + 34 * scale];

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const offset = (y * size + x) * 4;
      const dx = x + 0.5 - center;
      const dy = y + 0.5 - center;
      const distance = Math.hypot(dx, dy);

      // Deep vertical gradient background.
      const gradient = clamp01(y / size);
      let r = lerp(8, 12, gradient);
      let g = lerp(11, 22, gradient);
      let b = lerp(18, 38, gradient);

      // Subtle inner glow behind the mark.
      const glow = clamp01(1 - distance / (size * 0.58));
      r = lerp(r, 18, glow * 0.55);
      g = lerp(g, 44, glow * 0.55);
      b = lerp(b, 72, glow * 0.55);

      // Gradient ring: cyan to violet around the circumference.
      if (Math.abs(distance - ringRadius) <= ringThickness / 2) {
        const angle = (Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2);
        const rr = lerp(56, 124, angle);
        const gg = lerp(189, 58, angle);
        const bb = lerp(248, 237, angle);
        const edge = 1 - Math.abs(distance - ringRadius) / (ringThickness / 2);
        const alpha = clamp01(edge * 1.8);
        r = lerp(r, rr, alpha);
        g = lerp(g, gg, alpha);
        b = lerp(b, bb, alpha);
      }

      // Upward chevron.
      const chevronDistance = Math.min(
        distanceToSegment(
          x + 0.5,
          y + 0.5,
          chevronLeft[0],
          chevronLeft[1],
          chevronTop[0],
          chevronTop[1],
        ),
        distanceToSegment(
          x + 0.5,
          y + 0.5,
          chevronTop[0],
          chevronTop[1],
          chevronRight[0],
          chevronRight[1],
        ),
      );
      if (chevronDistance <= chevronThickness / 2) {
        const alpha = clamp01((chevronThickness / 2 - chevronDistance) / 1.5);
        r = lerp(r, 229, alpha);
        g = lerp(g, 231, alpha);
        b = lerp(b, 235, alpha);
      }

      rgba[offset] = r;
      rgba[offset + 1] = g;
      rgba[offset + 2] = b;
      rgba[offset + 3] = 255;
    }
  }
  return rgba;
}

function writeIcon(name, size) {
  const buffer = encodePng(size, render(size));
  writeFileSync(join(outDir, name), buffer);
  console.log(`wrote public/icons/${name} (${size}x${size})`);
}

writeIcon("icon-192.png", 192);
writeIcon("icon-512.png", 512);
writeIcon("icon-maskable-512.png", 512);
writeIcon("apple-touch-icon.png", 180);
