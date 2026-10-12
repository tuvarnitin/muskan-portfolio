import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { put, list as blobList, del as blobDel } from "@vercel/blob";
import type { AutographItem } from "./autographs";

export interface StoredMeta extends AutographItem {
	status: "approved" | "pending";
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

/** Check if Vercel Blob storage is enabled via BLOB_READ_WRITE_TOKEN. */
export const isBlobEnabled = (): boolean =>
	Boolean(process.env.BLOB_READ_WRITE_TOKEN);

const blobMetaCache = new Map<string, StoredMeta>();
const blobUrlCache = new Map<string, string>();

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
	} catch {
		// Ignore if seed folder cannot be read
	}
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

async function ids(): Promise<string[]> {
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
			.reverse(); // newest first
	} catch (e) {
		if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
		throw e;
	}
}

export async function count(): Promise<number> {
	if (isBlobEnabled()) {
		try {
			const { blobs } = await blobList({ prefix: "autographs/" });
			return blobs.filter((b) => b.pathname.endsWith(".json")).length;
		} catch {
			// fallback to filesystem
		}
	}
	return (await ids()).length;
}

export async function getMeta(id: string): Promise<StoredMeta | null> {
	if (!isValidId(id)) return null;
	if (isBlobEnabled()) {
		if (blobMetaCache.has(id)) return blobMetaCache.get(id)!;
		const pathname = `autographs/${id}.json`;
		let url = blobUrlCache.get(pathname);
		if (!url) {
			try {
				const { blobs } = await blobList({ prefix: pathname });
				const found = blobs.find((b) => b.pathname === pathname);
				if (found) {
					url = found.url;
					blobUrlCache.set(pathname, url);
				}
			} catch {}
		}
		if (url) {
			try {
				const res = await fetch(url);
				if (res.ok) {
					const m = (await res.json()) as StoredMeta;
					blobMetaCache.set(id, m);
					return m;
				}
			} catch {}
		}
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
	if (isBlobEnabled()) {
		await Promise.all([
			put(`autographs/${meta.id}.json`, JSON.stringify(meta), {
				access: "public",
				addRandomSuffix: false,
				contentType: "application/json",
			}),
			put(`autographs/${meta.id}.png`, png, {
				access: "public",
				addRandomSuffix: false,
				contentType: "image/png",
			}),
			put(`autographs/${meta.id}.webp`, thumb, {
				access: "public",
				addRandomSuffix: false,
				contentType: "image/webp",
			}),
		]);
		blobMetaCache.set(meta.id, meta);
		return;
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
	// Write into temp names then rename, so readers never see partial files.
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
	if (isBlobEnabled()) {
		try {
			const { blobs } = await blobList({ prefix: "autographs/" });
			const jsonBlobs = blobs
				.filter((b) => b.pathname.endsWith(".json"))
				.sort((a, b) => b.pathname.localeCompare(a.pathname)); // id sort: newest first

			const idList = jsonBlobs
				.map((b) => {
					const id = b.pathname.replace(/^autographs\//, "").replace(/\.json$/, "");
					blobUrlCache.set(b.pathname, b.url);
					return { id, url: b.url };
				})
				.filter((item) => isValidId(item.id));

			const start = opts.before
				? idList.findIndex((item) => item.id < opts.before!)
				: 0;
			if (start < 0) return { items: [], nextCursor: null };

			const items: StoredMeta[] = [];
			let lastId: string | null = null;
			let i = start;
			for (; i < idList.length && items.length < opts.limit; i++) {
				const { id, url } = idList[i]!;
				lastId = id;
				let m = blobMetaCache.get(id);
				if (!m) {
					try {
						const res = await fetch(url);
						if (res.ok) {
							m = (await res.json()) as StoredMeta;
							blobMetaCache.set(id, m);
						}
					} catch {}
				}
				if (m && m.status === opts.status) items.push(m);
			}
			const nextCursor = i < idList.length && lastId ? lastId : null;
			return { items, nextCursor };
		} catch {
			// Fallback to filesystem
		}
	}

	const all = await ids();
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

	if (isBlobEnabled()) {
		const ext = kind === "full" ? "png" : "webp";
		const pathname = `autographs/${id}.${ext}`;
		let url = blobUrlCache.get(pathname);
		if (!url) {
			try {
				const { blobs } = await blobList({ prefix: pathname });
				const found = blobs.find((b) => b.pathname === pathname);
				if (found) {
					url = found.url;
					blobUrlCache.set(pathname, url);
				}
			} catch {}
		}
		if (url) {
			try {
				const res = await fetch(url);
				if (res.ok) return Buffer.from(await res.arrayBuffer());
			} catch {}
		}
	}

	try {
		return await fs.readFile(/*turbopackIgnore: true*/ file(id, kind === "full" ? "png" : "webp"));
	} catch {
		return null;
	}
}

export async function setStatus(
	id: string,
	status: "approved" | "pending",
): Promise<StoredMeta | null> {
	if (isBlobEnabled()) {
		const m = await getMeta(id);
		if (!m) return null;
		const next = { ...m, status };
		try {
			await put(`autographs/${id}.json`, JSON.stringify(next), {
				access: "public",
				addRandomSuffix: false,
				contentType: "application/json",
			});
			blobMetaCache.set(id, next);
			return next;
		} catch {
			return null;
		}
	}

	const m = await getMeta(id);
	if (!m) return null;
	const next = { ...m, status };
	await fs.writeFile(file(id, "json"), JSON.stringify(next));
	return next;
}

export async function remove(id: string): Promise<boolean> {
	if (!isValidId(id)) return false;

	if (isBlobEnabled()) {
		try {
			const { blobs } = await blobList({ prefix: `autographs/${id}` });
			const urls = blobs.map((b) => b.url);
			if (urls.length > 0) {
				await blobDel(urls);
				blobMetaCache.delete(id);
				return true;
			}
			return false;
		} catch {
			return false;
		}
	}

	if (!(await getMeta(id))) return false;
	await fs.unlink(file(id, "json")).catch(() => {});
	await fs.unlink(file(id, "png")).catch(() => {});
	await fs.unlink(file(id, "webp")).catch(() => {});
	return true;
}
