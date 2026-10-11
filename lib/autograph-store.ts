import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomBytes, timingSafeEqual } from "node:crypto";
import type { AutographItem } from "./autographs";

/**
 * Filesystem store for signatures. Each autograph is three files sharing an id:
 *   <id>.png   full image (sanitised + re-encoded server-side)
 *   <id>.webp  480px thumbnail for the wall
 *   <id>.json  metadata (written last, so a half-written signature never shows up in listings)
 *
 * Needs a persistent, writable disk (VPS, Docker volume, Railway/Render/Fly volume). It will NOT
 * persist on serverless hosts with a read-only or ephemeral filesystem (e.g. plain Vercel). To move to
 * S3 / Vercel Blob / a database, replace the functions in this one file; the routes only call these.
 */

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

export const storageDir = (): string =>
	process.env.AUTOGRAPH_DIR
		? path.resolve(/*turbopackIgnore: true*/ process.env.AUTOGRAPH_DIR)
		: path.join(/*turbopackIgnore: true*/ process.cwd(), ".data", "autographs");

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
		const names = await fs.readdir(/*turbopackIgnore: true*/ storageDir());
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
	return (await ids()).length;
}

export async function getMeta(id: string): Promise<StoredMeta | null> {
	if (!isValidId(id)) return null;
	try {
		return JSON.parse(
			await fs.readFile(/*turbopackIgnore: true*/ file(id, "json"), "utf8"),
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
	await fs.mkdir(/*turbopackIgnore: true*/ storageDir(), { recursive: true });
	// Write into temp names then rename, so readers never see partial files.
	const tmp = (ext: string) =>
		file(meta.id, "json").replace(/\.json$/, `.${ext}.tmp`);
	await fs.writeFile(/*turbopackIgnore: true*/ tmp("png"), png);
	await fs.writeFile(/*turbopackIgnore: true*/ tmp("webp"), thumb);
	await fs.rename(/*turbopackIgnore: true*/ tmp("png"), file(meta.id, "png"));
	await fs.rename(/*turbopackIgnore: true*/ tmp("webp"), file(meta.id, "webp"));
	await fs.writeFile(
		/*turbopackIgnore: true*/ tmp("json"),
		JSON.stringify(meta),
	);
	await fs.rename(/*turbopackIgnore: true*/ tmp("json"), file(meta.id, "json"));
}

export async function list(opts: {
	status: "approved" | "pending";
	before?: string;
	limit: number;
}): Promise<{ items: StoredMeta[]; nextCursor: string | null }> {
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
	// more candidates remain?
	const nextCursor = i < all.length && lastId ? lastId : null;
	return { items, nextCursor };
}

export async function readImage(
	id: string,
	kind: "full" | "thumb",
): Promise<Buffer | null> {
	if (!isValidId(id)) return null;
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
	const m = await getMeta(id);
	if (!m) return null;
	const next = { ...m, status };
	await fs.writeFile(
		/*turbopackIgnore: true*/ file(id, "json"),
		JSON.stringify(next),
	);
	return next;
}

export async function remove(id: string): Promise<boolean> {
	if (!isValidId(id) || !(await getMeta(id))) return false;
	await fs.unlink(/*turbopackIgnore: true*/ file(id, "json")).catch(() => {});
	await fs.unlink(/*turbopackIgnore: true*/ file(id, "png")).catch(() => {});
	await fs.unlink(/*turbopackIgnore: true*/ file(id, "webp")).catch(() => {});
	return true;
}
