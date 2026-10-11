import { NextResponse } from "next/server";
import * as store from "@/lib/autograph-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

const err = (status: number, error: string, message: string) => NextResponse.json({ error, message }, { status });

/** Admin only: remove a signature. Set AUTOGRAPH_ADMIN_TOKEN (12+ chars) to enable. */
export async function DELETE(req: Request, { params }: Ctx) {
  if (!store.isAdmin(req)) return err(401, "unauthorized", "Admin token required.");
  const { id } = await params;
  if (!store.isValidId(id)) return err(404, "not_found", "Not found.");
  return (await store.remove(id)) ? new NextResponse(null, { status: 204 }) : err(404, "not_found", "Not found.");
}

/** Admin only: approve (or hide) a signature. Body: { "status": "approved" | "pending" }. */
export async function PATCH(req: Request, { params }: Ctx) {
  if (!store.isAdmin(req)) return err(401, "unauthorized", "Admin token required.");
  const { id } = await params;
  const body = (await req.json().catch(() => null)) as { status?: unknown } | null;
  if (!body || (body.status !== "approved" && body.status !== "pending")) return err(400, "bad_request", 'Body must be {"status":"approved"|"pending"}.');
  const updated = store.isValidId(id) ? await store.setStatus(id, body.status) : null;
  return updated ? NextResponse.json({ id: updated.id, status: updated.status }) : err(404, "not_found", "Not found.");
}
