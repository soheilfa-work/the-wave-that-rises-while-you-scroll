import { readFile, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const headers = { "User-Agent": "Mozilla/5.0" };
const posters = JSON.parse(await readFile(path.resolve("scripts/posters.json"), "utf8"));

function slug(title) {
  return title
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/\(.*?\)/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

async function text(url) {
  const response = await fetch(url, { headers });
  if (!response.ok) return null;
  return response.text();
}

function largestPoster(html) {
  const match = html.match(/<script id="poster-viewer-data" type="application\/json">(.*?)<\/script>/);
  if (!match) return null;
  const items = JSON.parse(match[1]);
  return items
    .map((item) => {
      const dims = String(item.sourceDimensions ?? "").match(/(\d+)\s*×\s*(\d+)/);
      const width = dims ? Number(dims[1]) : 0;
      const height = dims ? Number(dims[2]) : 0;
      return { url: item.url, width, height, pixels: width * height };
    })
    .filter((item) => item.url)
    .sort((a, b) => b.pixels - a.pixels)[0];
}

async function findPage(title) {
  for (const url of [
    `https://onesheet.org/movie/${slug(title)}-2026/`,
    `https://onesheet.org/movie/${slug(title)}/`,
  ]) {
    const html = await text(url);
    if (html?.includes("poster-viewer-data")) return html;
  }
  const search = await text(`https://onesheet.org/search?q=${encodeURIComponent(title)}`);
  const link = search?.match(/href="(\/movie\/[^"]+)"/);
  if (!link) return null;
  const html = await text(`https://onesheet.org${link[1]}`);
  return html?.includes("poster-viewer-data") ? html : null;
}

async function to4k(bytes, destination) {
  const image = sharp(bytes, { failOn: "none" });
  const meta = await image.metadata();
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;
  const longEdge = Math.max(width, height);
  const target = 3840;
  const scale = longEdge > 0 ? target / longEdge : 1;
  const resized = image.resize({
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    fit: "fill",
    kernel: "lanczos3",
    withoutEnlargement: false,
  });
  const output = destination.endsWith(".png") ? destination.replace(/\.png$/, ".jpg") : destination;
  await resized.jpeg({ quality: 92, mozjpeg: true }).toFile(output);
  const saved = await sharp(output).metadata();
  return { output, width: saved.width, height: saved.height, source: `${width}x${height}` };
}

for (const poster of posters) {
  const destination = path.resolve("public", poster.src.slice(1));
  try {
    const html = await findPage(poster.title);
    const best = html ? largestPoster(html) : null;
    let bytes;
    let label = "local";
    if (best?.url) {
      const response = await fetch(best.url, { headers });
      if (!response.ok) throw new Error(`poster ${response.status}`);
      bytes = Buffer.from(await response.arrayBuffer());
      label = `${best.width}x${best.height}`;
    } else {
      bytes = await readFile(destination);
    }
    const saved = await to4k(bytes, destination);
    poster.src = poster.src.replace(/\.png$/, ".jpg");
    if (saved.output.endsWith(".jpg") && destination.endsWith(".png")) {
      await unlink(destination).catch(() => {});
    }
    console.log(`${path.basename(saved.output)} ${saved.width}x${saved.height} from ${saved.source} via ${label}`);
  } catch (error) {
    console.log(`error ${poster.src}: ${error.message}`);
  }
}

await writeFile(path.resolve("scripts/posters.json"), JSON.stringify(posters, null, 2));
await unlink(path.resolve("public/images/imax-test.jpg")).catch(() => {});
