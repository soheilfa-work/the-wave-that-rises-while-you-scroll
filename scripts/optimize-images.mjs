import { readdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const jobs = [
  { dir: "public/images", width: 960 },
  { dir: "public/modal", width: 1920 },
];

for (const job of jobs) {
  const files = (await readdir(job.dir)).filter((file) => file.endsWith(".jpg")).sort();
  for (const file of files) {
    const source = path.join(job.dir, file);
    const target = source.replace(/\.jpg$/, ".webp");
    const info = await sharp(source)
      .resize({ width: job.width, withoutEnlargement: true })
      .webp({ quality: 76, effort: 4 })
      .toFile(target);
    console.log(`${target} ${info.width}x${info.height} ${(info.size / 1024).toFixed(0)} KB`);
  }
}
