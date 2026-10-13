import { NextResponse } from "next/server";
import * as store from "@/lib/autograph-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/autographs/<id>/image?size=thumb|full. Only approved signatures are public. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const size = new URL(req.url).searchParams.get("size") === "full" ? "full" : "thumb";
  const meta = await store.getMeta(id); // validates the id format too, so it can't be used for path traversal
  if (!meta || (meta.status !== "approved" && !store.isAdmin(req))) return new NextResponse(null, { status: 404 });

  // If stored in ImageKit, redirect to the CDN URL
  const cdnUrl = size === "full" ? meta.imageUrl : (meta.thumbUrl || meta.imageUrl);
  if (cdnUrl) {
    return NextResponse.redirect(cdnUrl, 307);
  }

  const buf = await store.readImage(id, size);
  if (!buf) return new NextResponse(null, { status: 404 });
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": size === "full" ? "image/png" : "image/webp",
      // ids are unique and an image never changes, so it can be cached for a year
      "Cache-Control": meta.status === "approved" ? "public, max-age=31536000, immutable" : "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
