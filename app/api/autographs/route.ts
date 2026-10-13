import sharp from "sharp";
import { NextResponse } from "next/server";
import * as store from "@/lib/autograph-store";
import { FALLBACK_NAME, NAME_MAX, type AutographCreateResponse, type AutographItem, type AutographListResponse } from "@/lib/autographs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 2_500_000; // upload cap
const FULL_WIDTH = 1200; // stored full image width
const THUMB_WIDTH = 480;
const PAPER = "#FAF7F0";

/* ---- tiny in-memory rate limit (per server instance; resets on restart) ---- */
const WINDOW_MS = 10 * 60_000;
const MAX_PER_WINDOW = 6;
const hits = new Map<string, number[]>();

function limited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (v.every((t) => now - t >= WINDOW_MS)) hits.delete(k);
  return false;
}

const clientIp = (req: Request): string => req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";

/** Display name: trimmed, whitespace collapsed, control / bidi-override characters removed, length capped. */
function cleanName(raw: unknown): string {
  if (typeof raw !== "string") return FALLBACK_NAME;
  const s = raw
    .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, "") // control, invisible/bidi format, line & paragraph separators
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, NAME_MAX)
    .trim();
  return s || FALLBACK_NAME;
}

const err = (status: number, error: string, message: string) => NextResponse.json({ error, message }, { status });

const toItem = (m: store.StoredMeta, withStatus = false): AutographItem => ({
  id: m.id,
  name: m.name,
  createdAt: m.createdAt,
  w: m.w,
  h: m.h,
  ...(m.imageUrl ? { imageUrl: m.imageUrl } : {}),
  ...(m.thumbUrl ? { thumbUrl: m.thumbUrl } : {}),
  ...(withStatus ? { status: m.status } : {}),
});

export async function POST(req: Request) {
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_BYTES + 100_000) return err(413, "too_large", "That image is too large.");
  if (limited(clientIp(req))) return err(429, "rate_limited", "You've signed a few times already. Please try again a little later.");

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return err(400, "bad_request", "The request could not be read.");
  }

  // Honeypot: real people never see or fill this field. Pretend success to bots without saving anything.
  if (typeof form.get("website") === "string" && String(form.get("website")).length > 0) {
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  const file = form.get("image");
  if (!(file instanceof File)) return err(400, "no_image", "Please add your autograph first.");
  if (file.size === 0 || file.size > MAX_BYTES) return err(413, "too_large", "That image is too large.");
  const input = Buffer.from(await file.arrayBuffer());

  // Never trust the declared type: decode it and re-encode, which also strips metadata and any odd payload.
  let full: Buffer;
  let thumb: Buffer;
  let w: number;
  let h: number;
  try {
    const probe = await sharp(input, { limitInputPixels: 6_000_000 }).metadata();
    if (probe.format !== "png" || !probe.width || !probe.height) return err(400, "bad_image", "Autographs must be PNG images.");
    const ratio = probe.width / probe.height;
    if (probe.width < 300 || probe.width > 3000 || ratio < 1.4 || ratio > 1.8) return err(400, "bad_image", "That image has an unexpected size.");

    const base = sharp(input, { limitInputPixels: 6_000_000 })
      .resize({ width: FULL_WIDTH, withoutEnlargement: true })
      .flatten({ background: PAPER });
    full = await base.clone().png({ palette: true, quality: 85, effort: 7 }).toBuffer();
    const info = await sharp(full).metadata();
    w = info.width ?? FULL_WIDTH;
    h = info.height ?? Math.round(FULL_WIDTH / 1.6);

    // Reject a completely blank sheet (truly blank has 0 variation; fine pencil strokes have small stdev ~0.4-5.0).
    const { channels } = await sharp(full).stats();
    if (channels.slice(0, 3).every((c) => c.min === c.max || c.stdev < 0.25)) return err(422, "blank", "That sheet looks blank. Please sign it first.");

    thumb = await sharp(full).resize({ width: THUMB_WIDTH }).webp({ quality: 78, effort: 5 }).toBuffer();
  } catch {
    return err(400, "bad_image", "That image could not be read.");
  }

  const meta: store.StoredMeta = {
    id: store.newId(),
    name: cleanName(form.get("name")),
    createdAt: new Date().toISOString(),
    w,
    h,
    status: "approved",
  };

  try {
    if ((await store.count()) >= store.maxItems()) return err(503, "full", "The autograph wall is full right now.");
    await store.create(meta, full, thumb);
  } catch {
    return err(503, "storage_unavailable", "Your autograph couldn't be saved on the server right now.");
  }

  const body: AutographCreateResponse = { item: toItem(meta), status: meta.status };
  return NextResponse.json(body, { status: 201 });
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const limit = Math.min(48, Math.max(1, Number(url.searchParams.get("limit")) || 24));
  const before = url.searchParams.get("before") ?? undefined;
  if (before && !store.isValidId(before)) return err(400, "bad_cursor", "Invalid cursor.");

  const wantPending = url.searchParams.get("status") === "pending";
  if (wantPending && !store.isAdmin(req)) return err(401, "unauthorized", "Admin token required.");

  try {
    const { items, nextCursor } = await store.list({ status: wantPending ? "pending" : "approved", before, limit });
    const body: AutographListResponse = { items: items.map((m) => toItem(m, wantPending)), nextCursor };
    return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return err(503, "storage_unavailable", "The autograph wall couldn't be loaded right now.");
  }
}
