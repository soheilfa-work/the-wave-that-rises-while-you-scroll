import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";
import { crc32 } from "node:zlib";
import { resolve } from "node:path";

const width = 960;
const height = 840;

const themes = [
  { name: "02.png", sky: [214, 196, 176], ground: [92, 64, 48], accent: [232, 92, 48], seed: 2.2 },
  { name: "03.png", sky: [46, 18, 32], ground: [168, 92, 108], accent: [244, 214, 196], seed: 5.4 },
  { name: "04.png", sky: [28, 30, 34], ground: [70, 74, 78], accent: [212, 168, 92], seed: 8.1 },
  { name: "05.png", sky: [186, 198, 206], ground: [78, 96, 108], accent: [236, 240, 242], seed: 3.7 },
  { name: "06.png", sky: [232, 220, 204], ground: [120, 86, 62], accent: [64, 108, 132], seed: 11.2 },
  { name: "07.png", sky: [18, 20, 28], ground: [48, 16, 18], accent: [196, 28, 42], seed: 6.6 },
  { name: "08.png", sky: [168, 170, 166], ground: [72, 74, 76], accent: [28, 30, 32], seed: 9.4 },
  { name: "09.png", sky: [116, 168, 196], ground: [28, 78, 112], accent: [236, 232, 214], seed: 4.8 },
  { name: "10.png", sky: [24, 18, 16], ground: [92, 48, 32], accent: [236, 196, 140], seed: 13.5 },
  { name: "11.png", sky: [18, 36, 64], ground: [8, 12, 22], accent: [186, 214, 232], seed: 7.3 },
  { name: "12.png", sky: [214, 176, 132], ground: [112, 72, 48], accent: [64, 96, 88], seed: 15.1 },
];

function hash(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function fade(t) {
  return t * t * (3 - 2 * t);
}

function noise(x, y) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const xf = fade(x - x0);
  const yf = fade(y - y0);
  const v00 = hash(x0, y0);
  const v10 = hash(x0 + 1, y0);
  const v01 = hash(x0, y0 + 1);
  const v11 = hash(x0 + 1, y0 + 1);
  return v00 * (1 - xf) * (1 - yf) + v10 * xf * (1 - yf) + v01 * (1 - xf) * yf + v11 * xf * yf;
}

function fbm(x, y) {
  let value = 0;
  let amplitude = 0.55;
  let frequency = 1;
  for (let octave = 0; octave < 5; octave += 1) {
    value += noise(x * frequency, y * frequency) * amplitude;
    frequency *= 2.05;
    amplitude *= 0.5;
  }
  return value;
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function clamp(value) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type), data]);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(body) >>> 0, 0);
  return Buffer.concat([length, body, checksum]);
}

function encodePng(pixels) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const offset = y * (stride + 1);
    raw[offset] = 0;
    pixels.copy(raw, offset + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 6 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function paint(theme) {
  const pixels = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const u = x / width;
      const v = y / height;
      const field = fbm(u * 3.2 + theme.seed, v * 3.2 + theme.seed * 0.7);
      const ridge = fbm(u * 1.4 + 20, v * 0.55 + theme.seed);
      const horizon = 0.58 + (ridge - 0.5) * 0.18;
      const above = v < horizon;
      const blend = above
        ? Math.min(1, (horizon - v) / 0.55)
        : Math.min(1, (v - horizon) / 0.42);
      const base = above ? theme.sky : theme.ground;
      const other = above ? theme.ground : theme.sky;
      const grain = (hash(x * 0.37, y * 0.37 + theme.seed) - 0.5) * 18;
      const light = (field - 0.45) * 70;
      let r = mix(other[0], base[0], 0.35 + blend * 0.65) + light + grain;
      let g = mix(other[1], base[1], 0.35 + blend * 0.65) + light * 0.92 + grain;
      let b = mix(other[2], base[2], 0.35 + blend * 0.65) + light * 0.84 + grain;

      const shaft = Math.exp(-((u - 0.62) ** 2) / 0.02) * Math.exp(-((v - 0.34) ** 2) / 0.08);
      const block = u > 0.18 && u < 0.46 && v > 0.22 && v < 0.78 ? 1 : 0;
      const windowLit = u > 0.58 && u < 0.82 && v > 0.28 && v < 0.62 ? 1 : 0;
      r = mix(r, theme.accent[0], shaft * 0.55 + windowLit * 0.35);
      g = mix(g, theme.accent[1], shaft * 0.55 + windowLit * 0.35);
      b = mix(b, theme.accent[2], shaft * 0.55 + windowLit * 0.35);
      if (block) {
        r = mix(r, theme.accent[0] * 0.35 + 20, 0.45);
        g = mix(g, theme.accent[1] * 0.35 + 20, 0.45);
        b = mix(b, theme.accent[2] * 0.35 + 20, 0.45);
      }

      const vignette = Math.hypot(u - 0.5, (v - 0.5) * 0.9);
      const shade = 1 - Math.min(0.38, vignette * 0.45);
      const index = (y * width + x) * 4;
      pixels[index] = clamp(r * shade);
      pixels[index + 1] = clamp(g * shade);
      pixels[index + 2] = clamp(b * shade);
      pixels[index + 3] = 255;
    }
  }
  return pixels;
}

for (const theme of themes) {
  const file = resolve("public/images", theme.name);
  writeFileSync(file, encodePng(paint(theme)));
  console.log("wrote", theme.name);
}
