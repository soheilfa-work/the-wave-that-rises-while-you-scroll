import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const headers = { "User-Agent": "Mozilla/5.0" };
const films = [
  "Avengers: Doomsday",
  "Spider-Man: Brand New Day",
  "The Debut",
  "Dune: Part Three",
  "Supergirl",
  "The Super Mario Galaxy Movie",
  "Toy Story 5",
  "Shrek 5",
  "Moana",
  "Minions & Monsters",
  "The Mandalorian and Grogu",
  "Project Hail Mary",
  "The Devil Wears Prada 2",
  "Scream 7",
  "Mortal Kombat II",
  "Street Fighter",
  "Clayface",
  "Masters of the Universe",
  "The Hunger Games: Sunrise on the Reaping",
  "28 Years Later: The Bone Temple",
];

function slug(title) {
  return title
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

async function page(url, attempt = 0) {
  try {
    const response = await fetch(url, { headers });
    if (!response.ok) return null;
    const html = await response.text();
    return html.includes("poster-viewer-data") ? html : null;
  } catch (error) {
    if (attempt < 2) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      return page(url, attempt + 1);
    }
    throw error;
  }
}

function alternateArt(html) {
  const match = html.match(/<script id="poster-viewer-data" type="application\/json">(.*?)<\/script>/);
  const items = JSON.parse(match[1]);
  const ranked = items
    .map((item) => {
      const url = String(item.url ?? "");
      const lower = url.toLowerCase();
      let score = 0;
      if (lower.includes("character")) score += 5;
      if (lower.includes("imax")) score += 4;
      if (lower.includes("international")) score += 3;
      if (lower.includes("teaser")) score += 2;
      if (lower.includes("theatrical")) score -= 3;
      return { url, score };
    })
    .filter((item) => item.url);
  ranked.sort((a, b) => b.score - a.score);
  return ranked.find((item) => item.score > 0)?.url ?? ranked[0]?.url;
}

async function wallpaper(bytes, destination) {
  const background = await sharp(bytes)
    .resize(3840, 2160, { fit: "cover", position: "centre" })
    .blur(32)
    .modulate({ brightness: 0.62 })
    .toBuffer();
  const art = await sharp(bytes).resize({ height: 1980, withoutEnlargement: false }).toBuffer();
  await sharp(background)
    .composite([{ input: art, gravity: "centre" }])
    .jpeg({ quality: 90, mozjpeg: true })
    .toFile(destination);
}

await mkdir(path.resolve("public/wallpapers"), { recursive: true });

for (let index = 0; index < films.length; index += 1) {
  const title = films[index];
  const filename = `${String(index + 1).padStart(2, "0")}.jpg`;
  const destination = path.resolve("public/wallpapers", filename);
  try {
    const existing = await sharp(destination).metadata();
    if (existing.width === 3840 && existing.height === 2160) {
      console.log(`skip ${filename}`);
      continue;
    }
  } catch {
    // This wallpaper still needs to be built.
  }
  const local = path.resolve("public/images", filename);
  try {
    let html = await page(`https://onesheet.org/movie/${slug(title)}-2026/`);
    html ??= await page(`https://onesheet.org/movie/${slug(title)}/`);
    let bytes;
    let source = "poster";
    if (html) {
      const url = alternateArt(html);
      if (url) {
        for (let attempt = 0; attempt < 3 && !bytes; attempt += 1) {
          try {
            const response = await fetch(url, { headers });
            if (!response.ok) throw new Error(String(response.status));
            bytes = Buffer.from(await response.arrayBuffer());
            source = url.split("/").pop();
          } catch (error) {
            if (attempt === 2) console.log(`image ${filename}: ${error.message}`);
            else await new Promise((resolve) => setTimeout(resolve, 1000));
          }
        }
      }
    }
    bytes ??= await readFile(local);
    await wallpaper(bytes, destination);
    const saved = await sharp(destination).metadata();
    console.log(`${filename} ${saved.width}x${saved.height} ${source}`);
  } catch (error) {
    console.log(`error ${filename}: ${error.message}`);
  }
}
