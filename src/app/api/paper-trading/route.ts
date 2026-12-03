import { NextResponse } from "next/server";
import { readPaperTrading, placePaperOrder, resetPaperAccount } from "@/lib/paper-trading-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const read = await readPaperTrading();
    return NextResponse.json({ ok: true, ...read });
  } catch (error) {
    console.error("paper-trading GET error", error);
    return NextResponse.json({ ok: false, error: "Paper trading read failed" }, { status: 500 });
  }
}

// Validation rejections inside the order transaction surface as this error —
// keep the exact 400 body the route always returned for them.
const isOrderRejection = (e: unknown): e is Error =>
  e instanceof Error && e.name === "OrderRejectedError";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as
      | { action?: string; ticker?: string; side?: string; qty?: number; priceInr?: number; feeInr?: number; note?: string; dateKey?: string; startingCashInr?: number }
      | null;
    if (body == null || typeof body !== "object") {
      return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
    }
    const action = body.action ?? "order";
    if (action === "reset") {
      const res = await resetPaperAccount(body.startingCashInr ?? null);
      if (!res.ok) return NextResponse.json({ ok: false, error: res.error }, { status: 400 });
      return NextResponse.json({ ok: true, ...res.read });
    }
    if (action !== "order") {
      return NextResponse.json({ ok: false, error: `Unknown action "${action}" — use "order" or "reset"` }, { status: 400 });
    }
    const ticker = typeof body.ticker === "string" ? body.ticker : "";
    const side = body.side === "BUY" || body.side === "SELL" ? body.side : null;
    const qty = typeof body.qty === "number" ? body.qty : NaN;
    const priceInr = typeof body.priceInr === "number" ? body.priceInr : NaN;
    if (!ticker || side === null || !Number.isFinite(qty) || !Number.isFinite(priceInr)) {
      return NextResponse.json(
        { ok: false, error: "An order needs ticker, side (BUY/SELL), qty and priceInr — all present, never guessed" },
        { status: 400 },
      );
    }
    const res = await placePaperOrder({
      ticker,
      side,
      qty,
      priceInr,
      feeInr: typeof body.feeInr === "number" ? body.feeInr : 0,
      note: typeof body.note === "string" ? body.note : null,
      dateKey: typeof body.dateKey === "string" ? body.dateKey : null,
    });
    if (!res.ok) return NextResponse.json({ ok: false, error: res.error }, { status: 400 });
    return NextResponse.json({ ok: true, placed: res.placed, ...res.read });
  } catch (error) {
    if (isOrderRejection(error)) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
    }
    console.error("paper-trading POST error", error);
    return NextResponse.json({ ok: false, error: "Paper trading order failed" }, { status: 500 });
  }
}
