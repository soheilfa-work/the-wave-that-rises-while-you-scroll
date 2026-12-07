import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const titles = [
  "Avengers: Doomsday",
  "Spider-Man: Brand New Day",
  "The Odyssey (2026 film)",
  "Dune: Part Three",
  "Supergirl (film)",
  "The Super Mario Galaxy Movie",
  "Toy Story 5",
  "Shrek 5",
  "Moana (2026 film)",
  "Minions & Monsters",
  "The Mandalorian and Grogu",
  "Project Hail Mary (film)",
  "The Devil Wears Prada 2",
  "Scream 7",
  "Mortal Kombat II (2026 film)",
  "Street Fighter (2026 film)",
  "Clayface (film)",
  "Masters of the Universe (2026 film)",
  "The Hunger Games: Sunrise on the Reaping (film)",
  "28 Years Later: The Bone Temple",
  "Wuthering Heights (2026 film)",
  "Michael (2026 film)",
  "Practical Magic 2",
  "Coyote vs. Acme",
  "Send Help (film)",
  "Disclosure Day (film)",
  "Hoppers (film)",
  "Evil Dead Burn",
  "The Bride!",
  "Greenland: Migration",
  "Crime 101 (film)",
  "Ready or Not 2: Here I Come",
  "The Sheep Detectives",
  "Lee Cronin's The Mummy",
  "Obsession (2026 film)",
  "The Drama (2026 film)",
];

const outDir = path.resolve("public/images");
const manifestPath = path.resolve("scripts/posters.json");
const headers = {
  "User-Agent": "cool-intro/1.0 (local cinema demo)",
  Accept: "application/json,image/*",
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function wiki(params, attempt = 0) {
  const url = `https://en.wikipedia.org/w/api.php?${new URLSearchParams({
    format: "json",
    ...params,
  })}`;
  const response = await fetch(url, { headers });
  if (response.status === 429 && attempt < 6) {
    await sleep(5000 * (attempt + 1));
    return wiki(params, attempt + 1);
  }
  if (!response.ok) throw new Error(`Wikipedia ${response.status}`);
  await sleep(1400);
  return response.json();
}

function tokens(value) {
  return value
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 2 && !["the", "film", "part", "movie"].includes(word));
}

function titleMatches(query, pageTitle) {
  const wanted = tokens(query);
  const found = new Set(tokens(pageTitle));
  if (!wanted.length) return false;
  const hits = wanted.filter((word) => found.has(word));
  return hits.length / wanted.length >= 0.6;
}

function posterFile(images) {
  const ranked = (images ?? [])
    .map((image) => image.title.replace(/^File:/, ""))
    .filter((name) => /\.(jpe?g|png|webp)$/i.test(name))
    .map((name) => {
      const lower = name.toLowerCase();
      let score = 0;
      if (lower.includes("poster")) score += 5;
      if (lower.includes("theatrical")) score += 3;
      if (lower.includes("logo") || lower.includes("icon")) score -= 4;
      return { name, score };
    })
    .sort((a, b) => b.score - a.score);
  return ranked.find((item) => item.score > 0)?.name;
}

async function resolveTitle(title) {
  const direct = await wiki({
    action: "query",
    titles: title,
    prop: "images",
    imlimit: "40",
  });
  const page = Object.values(direct.query.pages)[0];
  if (page && !page.missing && titleMatches(title, page.title)) {
    const file = posterFile(page.images);
    if (file) return { title: page.title, file };
  }

  const search = await wiki({
    action: "query",
    list: "search",
    srsearch: `${title} film`,
    srlimit: "5",
  });
  for (const hit of search.query.search ?? []) {
    if (!titleMatches(title, hit.title)) continue;
    const found = await wiki({
      action: "query",
      titles: hit.title,
      prop: "images",
      imlimit: "40",
    });
    const match = Object.values(found.query.pages)[0];
    const file = posterFile(match?.images);
    if (file) return { title: match.title, file };
  }
  return null;
}

async function download(file) {
  const info = await wiki({
    action: "query",
    titles: `File:${file}`,
    prop: "imageinfo",
    iiprop: "url|mime",
    iiurlwidth: "900",
  });
  const page = Object.values(info.query.pages)[0];
  const image = page?.imageinfo?.[0];
  const url = image?.thumburl || image?.url;
  if (!url) return null;
  const response = await fetch(url, { headers });
  if (!response.ok) return null;
  const bytes = Buffer.from(await response.arrayBuffer());
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
  const png = bytes[0] === 0x89 && bytes[1] === 0x50;
  const webp = bytes.slice(0, 4).toString() === "RIFF";
  if (!jpeg && !png && !webp) return null;
  return { bytes, ext: jpeg ? "jpg" : png ? "png" : "webp" };
}

await mkdir(outDir, { recursive: true });
let chosen = [];
try {
  chosen = JSON.parse(await readFile(manifestPath, "utf8"));
} catch {
  chosen = [];
}
const seen = new Set(chosen.map((item) => item.file));

for (const title of titles) {
  if (chosen.length >= 20) break;
  if (chosen.some((item) => titleMatches(title, item.title) && titleMatches(item.title, title))) {
    continue;
  }
  try {
    const match = await resolveTitle(title);
    if (!match || seen.has(match.file)) {
      console.log(`skip ${title}`);
      continue;
    }
    const image = await download(match.file);
    if (!image) {
      console.log(`no-image ${title}`);
      continue;
    }
    seen.add(match.file);
    const index = String(chosen.length + 1).padStart(2, "0");
    const filename = `${index}.${image.ext}`;
    await writeFile(path.join(outDir, filename), image.bytes);
    chosen.push({ src: `/images/${filename}`, title: match.title, file: match.file });
    await writeFile(manifestPath, JSON.stringify(chosen, null, 2));
    console.log(`saved ${filename} ${match.title}`);
  } catch (error) {
    console.log(`error ${title}: ${error.message}`);
  }
}

console.log(`count ${chosen.length}`);
