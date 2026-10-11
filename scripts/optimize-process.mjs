// Optimizes the five drawing-stage images: originals in /public-src/process (stage-1..5.png)
// -> content-hashed AVIF + WebP in /public/process, plus lib/process-stages.json (size + average colour).
// All stages are normalised to the same pixel size so they overlay exactly while morphing.
// Run:  npm run process-images
import sharp from "sharp";
import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";

const SRC = "public-src/process";
const OUT = "public/process";
const COUNT = 5;
const W = 316,
	H = 549;

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const stages = [];
for (let i = 1; i <= COUNT; i++) {
	const buf = await sharp(`${SRC}/stage-${i}.png`)
		.resize(W, H, { fit: "cover" })
		.toBuffer();
	const hash = createHash("sha1").update(buf).digest("hex").slice(0, 8);
	const { channels } = await sharp(buf).stats();
	const color =
		"#" +
		channels
			.slice(0, 3)
			.map((c) => Math.round(c.mean).toString(16).padStart(2, "0"))
			.join("");
	// fine pencil lines need a higher quality than photos
	await sharp(buf)
		.avif({ quality: 62, effort: 6 })
		.toFile(`${OUT}/stage-${i}.${hash}.avif`);
	await sharp(buf)
		.webp({ quality: 82, effort: 6 })
		.toFile(`${OUT}/stage-${i}.${hash}.webp`);
	stages.push({ hash, color });
}
await writeFile(
	"lib/process-stages.json",
	JSON.stringify({ w: W, h: H, stages }) + "\n",
);
console.log("process images ->", OUT);
