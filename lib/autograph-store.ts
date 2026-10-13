import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { connectMongoose, AutographModel, type IAutograph } from "./mongoose";
import type { AutographItem } from "./autographs";
import {
	isImageKitConfigured,
	uploadAutographToImageKit,
	deleteFromImageKit,
} from "./imagekit";

export interface StoredMeta extends AutographItem {
	status: "approved" | "pending";
	imageKitFileId?: string;
	imageKitThumbFileId?: string;
}

const ID_RE = /^[0-9a-z]{9}-[0-9a-f]{12}$/;
export const isValidId = (s: string): boolean => ID_RE.test(s);

/** Sortable (time-ordered) unguessable id. */
export function newId(): string {
	return (
		Date.now().toString(36).padStart(9, "0") +
		"-" +
		randomBytes(6).toString("hex")
	);
}

let seededMongoose = false;

async function getAutographModel() {
	await connectMongoose();
	if (!seededMongoose) {
		seededMongoose = true;
		try {
			const count = await AutographModel.countDocuments();
			if (count === 0) {
				await seedMongooseFromFiles();
			}
		} catch {
			// Seed error ignored
		}
	}
	return AutographModel;
}

async function seedMongooseFromFiles(): Promise<void> {
	try {
		const seedSource = path.join(process.cwd(), ".data", "autographs");
		const names = await fs.readdir(seedSource).catch(() => []);
		const jsonFiles = names.filter((n) => n.endsWith(".json"));
		for (const jsonFile of jsonFiles) {
			const id = jsonFile.slice(0, -5);
			if (!isValidId(id)) continue;
			try {
				const metaRaw = await fs.readFile(
					path.join(seedSource, jsonFile),
					"utf8",
				);
				const meta = JSON.parse(metaRaw) as StoredMeta;
				const png = await fs.readFile(path.join(seedSource, `${id}.png`));
				const thumb = await fs.readFile(path.join(seedSource, `${id}.webp`));
				await AutographModel.updateOne(
					{ id },
					{
						$setOnInsert: {
							id,
							name: meta.name,
							createdAt: meta.createdAt,
							w: meta.w,
							h: meta.h,
							status: meta.status,
							png,
							thumb,
						},
					},
					{ upsert: true },
				);
			} catch {}
		}
	} catch {}
}

let resolvedStorageDir: string | null = null;
let seeded = false;

export const storageDir = (): string => {
	if (resolvedStorageDir) return resolvedStorageDir;
	const isServerless = Boolean(
		process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME,
	);
	if (isServerless) {
		if (process.env.AUTOGRAPH_DIR?.startsWith("/tmp")) {
			resolvedStorageDir = path.resolve(process.env.AUTOGRAPH_DIR);
		} else {
			resolvedStorageDir = path.join("/tmp", "autographs");
		}
		return resolvedStorageDir;
	}
	if (process.env.AUTOGRAPH_DIR) {
		resolvedStorageDir = path.resolve(process.env.AUTOGRAPH_DIR);
		return resolvedStorageDir;
	}
	resolvedStorageDir = path.join(process.cwd(), ".data", "autographs");
	return resolvedStorageDir;
};

async function ensureSeedData(targetDir: string): Promise<void> {
	if (seeded || !targetDir.startsWith("/tmp")) return;
	seeded = true;
	try {
		const seedSource = path.join(process.cwd(), ".data", "autographs");
		const sourceNames = await fs.readdir(seedSource).catch(() => []);
		for (const name of sourceNames) {
			const src = path.join(seedSource, name);
			const dst = path.join(targetDir, name);
			await fs.copyFile(src, dst).catch(() => {});
		}
	} catch {}
}

export const maxItems = (): number => {
	const n = Number(process.env.AUTOGRAPH_MAX_ITEMS);
	return Number.isFinite(n) && n > 0 ? Math.floor(n) : 2000;
};

export const moderationOn = (): boolean =>
	(process.env.AUTOGRAPH_MODERATION ?? "").toLowerCase() === "on";

const file = (id: string, ext: "png" | "webp" | "json"): string =>
	path.join(/*turbopackIgnore: true*/ storageDir(), `${id}.${ext}`);

/** Constant-time check of `Authorization: Bearer <AUTOGRAPH_ADMIN_TOKEN>`. Disabled when no token is set. */
export function isAdmin(req: Request): boolean {
	const token = process.env.AUTOGRAPH_ADMIN_TOKEN;
	if (!token || token.length < 12) return false;
	const given = req.headers.get("authorization") ?? "";
	const want = Buffer.from(`Bearer ${token}`);
	const have = Buffer.from(given);
	return want.length === have.length && timingSafeEqual(want, have);
}

async function fsIds(): Promise<string[]> {
	try {
		const dir = storageDir();
		if (dir.startsWith("/tmp")) {
			await fs.mkdir(/*turbopackIgnore: true*/ dir, { recursive: true }).catch(() => {});
			await ensureSeedData(dir);
		}
		const names = await fs.readdir(/*turbopackIgnore: true*/ dir);
		return names
			.filter((n) => n.endsWith(".json"))
			.map((n) => n.slice(0, -5))
			.filter(isValidId)
			.sort()
			.reverse();
	} catch (e) {
		if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
		throw e;
	}
}

export async function count(): Promise<number> {
	try {
		const Model = await getAutographModel();
		return await Model.countDocuments();
	} catch {
		return (await fsIds()).length;
	}
}

export async function getMeta(id: string): Promise<StoredMeta | null> {
	if (!isValidId(id)) return null;

	try {
		const Model = await getAutographModel();
		const doc = await Model.findOne(
			{ id },
			{ png: 0, thumb: 0, _id: 0 },
		).lean();
		if (doc) {
			return {
				id: doc.id,
				name: doc.name,
				createdAt: doc.createdAt,
				w: doc.w,
				h: doc.h,
				status: doc.status as "approved" | "pending",
				imageUrl: doc.imageUrl,
				thumbUrl: doc.thumbUrl,
				imageKitFileId: doc.imageKitFileId,
				imageKitThumbFileId: doc.imageKitThumbFileId,
			};
		}
	} catch {
		// Fallback to filesystem
	}

	try {
		return JSON.parse(
			await fs.readFile(file(id, "json"), "utf8"),
		) as StoredMeta;
	} catch {
		return null;
	}
}

export async function create(
	meta: StoredMeta,
	png: Buffer,
	thumb: Buffer,
): Promise<void> {
	// If ImageKit is configured, upload images directly to ImageKit CDN
	if (isImageKitConfigured()) {
		try {
			const [fullUpload, thumbUpload] = await Promise.all([
				uploadAutographToImageKit({
					file: png,
					fileName: `${meta.id}.png`,
					folder: "/autographs",
					tags: ["autograph", "full"],
				}),
				uploadAutographToImageKit({
					file: thumb,
					fileName: `${meta.id}-thumb.webp`,
					folder: "/autographs",
					tags: ["autograph", "thumb"],
				}),
			]);

			if (fullUpload) {
				meta.imageUrl = fullUpload.url;
				meta.imageKitFileId = fullUpload.fileId;
			}
			if (thumbUpload) {
				meta.thumbUrl = thumbUpload.url;
				meta.imageKitThumbFileId = thumbUpload.fileId;
			}
		} catch (err) {
			console.warn("ImageKit upload error, falling back to local/db storage:", err);
		}
	}

	try {
		const Model = await getAutographModel();
		await Model.create({
			id: meta.id,
			name: meta.name,
			createdAt: meta.createdAt,
			w: meta.w,
			h: meta.h,
			status: meta.status,
			imageUrl: meta.imageUrl,
			thumbUrl: meta.thumbUrl,
			imageKitFileId: meta.imageKitFileId,
			imageKitThumbFileId: meta.imageKitThumbFileId,
			png,
			thumb,
		});
		return;
	} catch (err) {
		console.warn("Mongoose create failed, falling back to filesystem:", err);
	}

	let dir = storageDir();
	try {
		await fs.mkdir(dir, { recursive: true });
	} catch (e) {
		if ((e as NodeJS.ErrnoException).code === "EROFS") {
			resolvedStorageDir = path.join("/tmp", "autographs");
			dir = resolvedStorageDir;
			await fs.mkdir(dir, { recursive: true });
		} else {
			throw e;
		}
	}
	const tmp = (ext: string) =>
		file(meta.id, "json").replace(/\.json$/, `.${ext}.tmp`);
	await fs.writeFile(tmp("png"), png);
	await fs.writeFile(tmp("webp"), thumb);
	await fs.rename(tmp("png"), file(meta.id, "png"));
	await fs.rename(tmp("webp"), file(meta.id, "webp"));
	await fs.writeFile(tmp("json"), JSON.stringify(meta));
	await fs.rename(tmp("json"), file(meta.id, "json"));
}

export async function list(opts: {
	status: "approved" | "pending";
	before?: string;
	limit: number;
}): Promise<{ items: StoredMeta[]; nextCursor: string | null }> {
	try {
		const Model = await getAutographModel();
		const filter: Record<string, unknown> = { status: opts.status };
		if (opts.before) {
			filter.id = { $lt: opts.before };
		}
		const docs = await Model.find(filter, { png: 0, thumb: 0, _id: 0 })
			.sort({ id: -1 })
			.limit(opts.limit + 1)
			.lean();

		const hasMore = docs.length > opts.limit;
		const items: StoredMeta[] = docs.slice(0, opts.limit).map((d) => ({
			id: d.id,
			name: d.name,
			createdAt: d.createdAt,
			w: d.w,
			h: d.h,
			status: d.status as "approved" | "pending",
			imageUrl: d.imageUrl,
			thumbUrl: d.thumbUrl,
			imageKitFileId: d.imageKitFileId,
			imageKitThumbFileId: d.imageKitThumbFileId,
		}));
		const nextCursor =
			hasMore && items.length > 0 ? items[items.length - 1]!.id : null;
		return { items, nextCursor };
	} catch (err) {
		console.warn("Mongoose list failed, falling back to filesystem:", err);
	}

	const all = await fsIds();
	const start = opts.before ? all.findIndex((i) => i < opts.before!) : 0;
	if (start < 0) return { items: [], nextCursor: null };
	const items: StoredMeta[] = [];
	let lastId: string | null = null;
	let i = start;
	for (; i < all.length && items.length < opts.limit; i++) {
		const id = all[i]!;
		lastId = id;
		const m = await getMeta(id);
		if (m && m.status === opts.status) items.push(m);
	}
	const nextCursor = i < all.length && lastId ? lastId : null;
	return { items, nextCursor };
}

export async function readImage(
	id: string,
	kind: "full" | "thumb",
): Promise<Buffer | null> {
	if (!isValidId(id)) return null;

	try {
		const Model = await getAutographModel();
		const doc = (await Model.findOne({ id })
			.select(kind === "full" ? "png" : "thumb")
			.lean()) as IAutograph | null;
		if (doc) {
			const raw = kind === "full" ? doc.png : doc.thumb;
			if (raw) {
				if (Buffer.isBuffer(raw)) return raw;
				if (
					typeof raw === "object" &&
					"buffer" in (raw as unknown as { buffer: ArrayBuffer })
				) {
					return Buffer.from(
						(raw as unknown as { buffer: ArrayBuffer }).buffer,
					);
				}
				return Buffer.from(raw as unknown as Uint8Array);
			}
		}
	} catch {
		// Fallback to filesystem
	}

	try {
		return await fs.readFile(
			/*turbopackIgnore: true*/ file(id, kind === "full" ? "png" : "webp"),
		);
	} catch {
		return null;
	}
}

export async function setStatus(
	id: string,
	status: "approved" | "pending",
): Promise<StoredMeta | null> {
	if (!isValidId(id)) return null;

	try {
		const Model = await getAutographModel();
		const doc = await Model.findOneAndUpdate(
			{ id },
			{ $set: { status } },
			{ new: true, projection: { png: 0, thumb: 0, _id: 0 } },
		).lean();
		if (doc) {
			return {
				id: doc.id,
				name: doc.name,
				createdAt: doc.createdAt,
				w: doc.w,
				h: doc.h,
				status: doc.status as "approved" | "pending",
				imageUrl: doc.imageUrl,
				thumbUrl: doc.thumbUrl,
				imageKitFileId: doc.imageKitFileId,
				imageKitThumbFileId: doc.imageKitThumbFileId,
			};
		}
	} catch {
		// Fallback to filesystem
	}

	const m = await getMeta(id);
	if (!m) return null;
	const next = { ...m, status };
	await fs.writeFile(file(id, "json"), JSON.stringify(next));
	return next;
}

export async function remove(id: string): Promise<boolean> {
	if (!isValidId(id)) return false;

	const meta = await getMeta(id);

	// If stored on ImageKit, delete files from ImageKit
	if (meta?.imageKitFileId) {
		await deleteFromImageKit(meta.imageKitFileId).catch(() => {});
	}
	if (meta?.imageKitThumbFileId) {
		await deleteFromImageKit(meta.imageKitThumbFileId).catch(() => {});
	}

	try {
		const Model = await getAutographModel();
		const res = await Model.deleteOne({ id });
		if (res.deletedCount && res.deletedCount > 0) return true;
	} catch {
		// Fallback to filesystem
	}

	if (!meta) return false;
	await fs.unlink(file(id, "json")).catch(() => {});
	await fs.unlink(file(id, "png")).catch(() => {});
	await fs.unlink(file(id, "webp")).catch(() => {});
	return true;
}
