import { NextResponse } from "next/server";
import { readJsonBody, jsonBodyErrorResponse } from "@/lib/api-helpers";
import { deleteOldHistory, getRetentionStats } from "@/lib/market-data/history-retention";
import { adminGateOk } from "@/lib/admin-gate";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { trackers, failed } = await getRetentionStats();
    return NextResponse.json({ ok: true, manualOnly: true, trackers, failed });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message.slice(0, 200) }, { status: 500 });
  }
}

export async function POST(req: Request) {

  if (!adminGateOk(req.headers)) {
    return NextResponse.json(
      { ok: false, error: "admin token required (x-admin-token) — CP_INVEST_ADMIN_TOKEN is set" },
      { status: 403 },
    );
  }
  try {
    const parsed = await readJsonBody<{ tracker?: unknown }>(req, { fallback: {} });
    if (!parsed.ok) return jsonBodyErrorResponse(parsed);
    const body = parsed.body;
    if (typeof body.tracker !== "string" || !body.tracker.length) {
      return NextResponse.json(
        { ok: false, error: "Send {tracker: \"<id>\"} — the ids are listed by GET /api/history-retention." },
        { status: 400 },
      );
    }
    const res = await deleteOldHistory(body.tracker);
    if (!res.ok) return NextResponse.json({ ok: false, error: res.note }, { status: 400 });

    const { trackers, failed } = await getRetentionStats();
    return NextResponse.json({
      ok: true,
      deleted: res.deleted,
      note: res.note,
      lastCleanup: res.lastCleanup,
      trackers,
      failed,
    });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message.slice(0, 200) }, { status: 500 });
  }
}
