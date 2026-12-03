"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { fmtINR, fmtNum, fmtPct, fmtPrice } from "@/lib/format";
import { Coins, Loader2, RefreshCw, ArrowUpRight, ArrowDownRight, RotateCcw, Landmark } from "lucide-react";
import { ViewHeader } from "./view-header";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface PaperReadAccount {
  startingCashInr: number;
  cashInr: number;
  resetAt: string | null;
  createdAt: string | null;
}

export interface PaperReadPosition {
  ticker: string;
  qty: number;
  avgCostInr: number;
  investedInr: number;
  firstBuyDateKey: string | null;
  lastPriceInr: number | null;
  currentInr: number | null;
  unrealizedPnlInr: number | null;
  unrealizedPct: number | null;
}

export interface PaperReadClosedSale {
  orderId: string;
  ticker: string;
  soldQty: number;
  entryAvgInr: number;
  exitPriceInr: number;
  proceedsInr: number;
  costInr: number;
  feesInr: number;
  realizedPnlInr: number;
  returnPct: number | null;
  dateKey: string;
}

export interface PaperRead {
  ok: boolean;
  account: PaperReadAccount;
  replay: {
    startingCashInr: number;
    cashInr: number;
    investedCostInr: number;
    realizedPnlInr: number;
    realizedWins: number;
    realizedLosses: number;
    positions: Array<{ ticker: string; qty: number; avgCostInr: number; investedInr: number; firstBuyDateKey: string | null }>;
    closedSales: PaperReadClosedSale[];
    orderCount: number;
  };
  equity: {
    positionValueInr: number;
    equityInr: number;
    unrealizedPnlInr: number;
    totalPnlInr: number;
    totalReturnPct: number | null;
    pricedPositions: PaperReadPosition[];
    unpricedTickers: string[];
  };
  tickers: Array<{ ticker: string; name: string; lastPriceInr: number | null }>;
  recentOrders: Array<{
    id: string;
    ticker: string;
    side: string;
    qty: number;
    priceInr: number;
    feeInr: number;
    dateKey: string;
    note: string | null;
    createdAt: string;
  }>;
  note: string;
}

const pnlTone = (v: number | null): string =>
  v === null ? "text-term-subtle" : v > 0 ? "text-emerald-700 dark:text-emerald-300" : v < 0 ? "text-rose-700 dark:text-rose-300" : "text-term-fg";

function SummaryCard({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: string;
}) {
  return (
    <div className="rounded-lg border border-term-border bg-term-card px-4 py-3">
      <p className="text-12 font-medium uppercase tracking-wider text-term-subtle">{label}</p>
      <p className={cn("mt-1 font-mono text-18 font-semibold tabular-nums", tone ?? "text-term-fg")}>{value}</p>
      {sub ? <p className="mt-0.5 text-12 text-term-faint">{sub}</p> : null}
    </div>
  );
}

export function PaperTradingView({
  onOpenTicker,
  onMethodology,
  companies,
}: {
  onOpenTicker: (ticker: string) => void;
  onMethodology?: () => void;
  companies: Array<{ ticker: string; name: string; price: number | null }>;
}) {
  const [read, setRead] = React.useState<PaperRead | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [placing, setPlacing] = React.useState(false);
  const [orderError, setOrderError] = React.useState<string | null>(null);
  const [orderOk, setOrderOk] = React.useState<string | null>(null);
  const [ticker, setTicker] = React.useState("");
  const [side, setSide] = React.useState<"BUY" | "SELL">("BUY");
  const [qty, setQty] = React.useState("");
  const [price, setPrice] = React.useState("");
  const [fee, setFee] = React.useState("");
  const [note, setNote] = React.useState("");
  const [resetOpen, setResetOpen] = React.useState(false);
  const [resetCash, setResetCash] = React.useState("1000000");

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/paper-trading", { cache: "no-store" });
      const body = await res.json();
      if (!res.ok || body.ok !== true) throw new Error(body.error ?? "read failed");
      setRead(body as PaperRead);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load the paper account");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const companiesByTicker = React.useMemo(() => {
    const m = new Map<string, { ticker: string; name: string; price: number | null }>();
    for (const c of companies) m.set(c.ticker.toUpperCase(), c);
    for (const t of read?.tickers ?? []) {
      if (!m.has(t.ticker)) m.set(t.ticker, { ticker: t.ticker, name: t.name, price: t.lastPriceInr });
    }
    return m;
  }, [companies, read]);

  const pickTicker = (raw: string) => {
    const t = raw.trim().toUpperCase();
    setTicker(t);
    setOrderError(null);
    const meta = companiesByTicker.get(t);
    if (meta?.price != null && meta.price > 0) setPrice(String(Math.round(meta.price * 100) / 100));
    else if (meta == null && read) {
      const fromOrders = read.tickers.find((x) => x.ticker === t);
      if (fromOrders?.lastPriceInr != null) setPrice(String(fromOrders.lastPriceInr));
    }
  };

  const submitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setOrderError(null);
    setOrderOk(null);
    const q = Number.parseFloat(qty);
    const p = Number.parseFloat(price);
    const f = fee.trim() === "" ? 0 : Number.parseFloat(fee);
    if (!ticker.trim()) return setOrderError("Pick a ticker first");
    if (!Number.isFinite(q) || q <= 0) return setOrderError("Quantity must be a positive number");
    if (!Number.isFinite(p) || p <= 0) return setOrderError("Price must be a positive number");
    if (!Number.isFinite(f) || f < 0) return setOrderError("Fees must be zero or a positive number");
    setPlacing(true);
    try {
      const res = await fetch("/api/paper-trading", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "order",
          ticker: ticker.trim().toUpperCase(),
          side,
          qty: q,
          priceInr: p,
          feeInr: f,
          note: note.trim() === "" ? null : note.trim(),
        }),
      });
      const body = await res.json();
      if (!res.ok || body.ok !== true) throw new Error(body.error ?? "order rejected");
      setRead(body as PaperRead);
      setOrderOk(
        `${side === "BUY" ? "Bought" : "Sold"} ${q} ${ticker.trim().toUpperCase()} at ₹${fmtNum(p, 2)} — the virtual ledger is updated`,
      );
      setQty("");
      setNote("");
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : "Order failed");
    } finally {
      setPlacing(false);
    }
  };

  const doReset = async () => {
    const cash = Number.parseFloat(resetCash);
    setPlacing(true);
    try {
      const res = await fetch("/api/paper-trading", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset", startingCashInr: Number.isFinite(cash) ? cash : null }),
      });
      const body = await res.json();
      if (!res.ok || body.ok !== true) throw new Error(body.error ?? "reset rejected");
      setRead(body as PaperRead);
      setResetOpen(false);
      setOrderOk("The paper account was reset — a clean slate with fresh virtual cash");
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : "Reset failed");
    } finally {
      setPlacing(false);
    }
  };

  const eq = read?.equity;
  const positions = eq?.pricedPositions ?? [];
  const closed = read?.replay.closedSales ?? [];
  const recent = read?.recentOrders ?? [];
  const winRate =
    closed.length > 0 ? (closed.filter((c) => c.realizedPnlInr > 0).length / closed.length) * 100 : null;

  return (
    <div className="space-y-4">
      <ViewHeader
        icon={<Coins className="h-5 w-5 text-teal-600 dark:text-teal-400" />}
        title="Paper Trading"
        plain="Practice with virtual money before risking real — buy and sell at the terminal's prices, watch the FIFO ledger, learn the discipline."
        subtitle="A virtual-money order book for testing every strategy in this app before real money. Starts at ₹10,00,000 virtual cash; buys and sells fill instantly at the stated price; realized P&L is FIFO like the real ledger; open positions are marked at the last stored price."
        help="Every strategy this terminal offers — the masters' checklists, the swing board, the screener — can be rehearsed here first: place a BUY when you would act, note which signal drove it, and let the ledger keep you honest. No slippage or partial fills are simulated; the point is discipline and measurement, not market-making."
        onMethodology={onMethodology}
        actions={
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 rounded-md border border-term-border px-2.5 py-1.5 text-13 text-term-subtle hover:bg-term-inset hover:text-term-fg"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} /> Refresh
          </button>
        }
      />

      {error ? (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-13 text-rose-700 dark:text-rose-300">{error}</div>
      ) : null}

      {loading && !read ? (
        <div className="flex items-center gap-2 px-2 py-10 text-13 text-term-subtle">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading the paper account…
        </div>
      ) : read && eq ? (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <SummaryCard label="Virtual cash" value={fmtINR(read.account.cashInr)} sub={`started ${fmtINR(read.account.startingCashInr)}`} />
            <SummaryCard label="Open positions" value={fmtINR(eq.positionValueInr)} sub={`${positions.length} name${positions.length === 1 ? "" : "s"} at last price`} />
            <SummaryCard label="Equity" value={fmtINR(eq.equityInr)} sub="cash + positions" />
            <SummaryCard
              label="Total P&L"
              value={fmtINR(eq.totalPnlInr)}
              sub={eq.totalReturnPct != null ? `${fmtPct(eq.totalReturnPct, 2, true)} on starting cash` : undefined}
              tone={pnlTone(eq.totalPnlInr)}
            />
            <SummaryCard
              label="Realized"
              value={fmtINR(read.replay.realizedPnlInr)}
              sub={`${read.replay.realizedWins}W / ${read.replay.realizedLosses}L${winRate != null ? ` · ${fmtPct(winRate, 0)} win rate` : ""}`}
              tone={pnlTone(read.replay.realizedPnlInr)}
            />
            <SummaryCard label="Unrealized" value={fmtINR(eq.unrealizedPnlInr)} sub="marked at last price" tone={pnlTone(eq.unrealizedPnlInr)} />
          </div>

          <section className="rounded-lg border border-term-border bg-term-card p-4">
            <div className="flex items-center gap-2">
              <Landmark className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <h2 className="text-sm font-semibold text-term-fg">Place a virtual order</h2>
              <span className="text-12 text-term-faint">
                fills instantly at the stated price — test the signal, then decide on real money
              </span>
            </div>
            <form onSubmit={submitOrder} className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
              <label className="space-y-1">
                <span className="text-12 font-medium text-term-subtle">Ticker</span>
                <input
                  list="paper-tickers"
                  value={ticker}
                  onChange={(e) => pickTicker(e.target.value)}
                  placeholder="RELIANCE"
                  className="w-full rounded-md border border-term-border bg-term-bg px-2.5 py-1.5 font-mono text-13 uppercase text-term-fg placeholder:text-term-faint focus:border-teal-500/60 focus:outline-none"
                />
                <datalist id="paper-tickers">
                  {[...companiesByTicker.values()].slice(0, 4000).map((c) => (
                    <option key={c.ticker} value={c.ticker}>
                      {c.name}
                    </option>
                  ))}
                </datalist>
              </label>
              <label className="space-y-1">
                <span className="text-12 font-medium text-term-subtle">Side</span>
                <div className="grid grid-cols-2 overflow-hidden rounded-md border border-term-border">
                  <button
                    type="button"
                    onClick={() => setSide("BUY")}
                    className={cn(
                      "py-1.5 text-13 font-semibold",
                      side === "BUY" ? "bg-teal-600 text-white" : "bg-term-bg text-term-subtle hover:bg-term-inset",
                    )}
                  >
                    BUY
                  </button>
                  <button
                    type="button"
                    onClick={() => setSide("SELL")}
                    className={cn(
                      "py-1.5 text-13 font-semibold",
                      side === "SELL" ? "bg-rose-600 text-white" : "bg-term-bg text-term-subtle hover:bg-term-inset",
                    )}
                  >
                    SELL
                  </button>
                </div>
              </label>
              <label className="space-y-1">
                <span className="text-12 font-medium text-term-subtle">Quantity</span>
                <input
                  inputMode="decimal"
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  placeholder="10"
                  className="w-full rounded-md border border-term-border bg-term-bg px-2.5 py-1.5 font-mono text-13 text-term-fg placeholder:text-term-faint focus:border-teal-500/60 focus:outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-12 font-medium text-term-subtle">Price ₹</span>
                <input
                  inputMode="decimal"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="last stored price"
                  className="w-full rounded-md border border-term-border bg-term-bg px-2.5 py-1.5 font-mono text-13 text-term-fg placeholder:text-term-faint focus:border-teal-500/60 focus:outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-12 font-medium text-term-subtle">Fees ₹ (optional)</span>
                <input
                  inputMode="decimal"
                  value={fee}
                  onChange={(e) => setFee(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-md border border-term-border bg-term-bg px-2.5 py-1.5 font-mono text-13 text-term-fg placeholder:text-term-faint focus:border-teal-500/60 focus:outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-12 font-medium text-term-subtle">Note (the why)</span>
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. swing setup A — swing-board signal"
                  className="w-full rounded-md border border-term-border bg-term-bg px-2.5 py-1.5 text-13 text-term-fg placeholder:text-term-faint focus:border-teal-500/60 focus:outline-none"
                />
              </label>
              <div className="col-span-2 flex items-end gap-2 md:col-span-3 xl:col-span-6">
                <button
                  type="submit"
                  disabled={placing}
                  className="inline-flex items-center gap-1.5 rounded-md bg-teal-600 px-4 py-1.5 text-13 font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                >
                  {placing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Place {side}
                </button>
                <button
                  type="button"
                  onClick={() => setResetOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-term-border px-3 py-1.5 text-13 text-term-subtle hover:bg-term-inset hover:text-term-fg"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset account
                </button>
                {orderOk ? <span className="text-13 text-emerald-700 dark:text-emerald-300">{orderOk}</span> : null}
                {orderError ? <span className="text-13 text-rose-700 dark:text-rose-300">{orderError}</span> : null}
              </div>
            </form>
            <p className="mt-3 text-12 leading-relaxed text-term-faint">{read.note}</p>
          </section>

          <section className="rounded-lg border border-term-border bg-term-card">
            <div className="flex items-center justify-between border-b border-term-border px-4 py-2.5">
              <h2 className="text-sm font-semibold text-term-fg">Open positions ({positions.length})</h2>
              <span className="text-12 text-term-faint">cost basis ₹{fmtNum(read.replay.investedCostInr, 0)}</span>
            </div>
            {positions.length === 0 ? (
              <p className="px-4 py-6 text-13 text-term-subtle">
                No open positions — the first BUY opens the book. Cash sits idle until then.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-13">
                  <thead>
                    <tr className="border-b border-term-border text-left text-11 uppercase tracking-wider text-term-subtle">
                      <th className="px-4 py-2 font-medium">Ticker</th>
                      <th className="px-3 py-2 text-right font-medium">Qty</th>
                      <th className="px-3 py-2 text-right font-medium">Avg cost</th>
                      <th className="px-3 py-2 text-right font-medium">Last price</th>
                      <th className="px-3 py-2 text-right font-medium">Invested</th>
                      <th className="px-3 py-2 text-right font-medium">Now worth</th>
                      <th className="px-3 py-2 text-right font-medium">Unrealized</th>
                      <th className="px-4 py-2 text-right font-medium">%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {positions.map((p) => (
                      <tr
                        key={p.ticker}
                        className="cursor-pointer border-b border-term-border/60 hover:bg-term-inset"
                        onClick={() => onOpenTicker(p.ticker)}
                        title={`Open ${p.ticker}'s dossier`}
                      >
                        <td className="px-4 py-2 font-mono font-semibold text-term-fg">{p.ticker}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{fmtNum(p.qty, p.qty % 1 === 0 ? 0 : 2)}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{fmtPrice(p.avgCostInr)}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">
                          {p.lastPriceInr != null ? fmtPrice(p.lastPriceInr) : "—"}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">{fmtINR(p.investedInr)}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">
                          {p.currentInr != null ? fmtINR(p.currentInr) : "—"}
                        </td>
                        <td className={cn("px-3 py-2 text-right font-mono tabular-nums", pnlTone(p.unrealizedPnlInr))}>
                          {p.unrealizedPnlInr != null ? fmtINR(p.unrealizedPnlInr) : "—"}
                        </td>
                        <td className={cn("px-4 py-2 text-right font-mono tabular-nums", pnlTone(p.unrealizedPnlInr))}>
                          {p.unrealizedPct != null ? fmtPct(p.unrealizedPct, 1, true) : "no price stored"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {eq.unpricedTickers.length > 0 ? (
              <p className="border-t border-term-border px-4 py-2 text-12 text-term-faint">
                No stored price for {eq.unpricedTickers.join(", ")} — those positions show cost only, never a guessed mark.
              </p>
            ) : null}
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-lg border border-term-border bg-term-card">
              <div className="border-b border-term-border px-4 py-2.5">
                <h2 className="text-sm font-semibold text-term-fg">Closed trades ({closed.length})</h2>
                <p className="text-12 text-term-faint">FIFO realized P&L, net of fees</p>
              </div>
              <div className="max-h-96 overflow-y-auto">
                {closed.length === 0 ? (
                  <p className="px-4 py-6 text-13 text-term-subtle">No closed trades yet — a SELL against an open position closes it FIFO.</p>
                ) : (
                  <table className="w-full text-13">
                    <thead className="sticky top-0 bg-term-card">
                      <tr className="border-b border-term-border text-left text-11 uppercase tracking-wider text-term-subtle">
                        <th className="px-4 py-2 font-medium">Ticker</th>
                        <th className="px-2 py-2 text-right font-medium">Qty</th>
                        <th className="px-2 py-2 text-right font-medium">Entry → Exit</th>
                        <th className="px-2 py-2 text-right font-medium">Realized</th>
                        <th className="px-4 py-2 text-right font-medium">Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...closed].reverse().map((c) => (
                        <tr key={c.orderId} className="border-b border-term-border/60">
                          <td className="px-4 py-2 font-mono font-semibold text-term-fg">{c.ticker}</td>
                          <td className="px-2 py-2 text-right font-mono tabular-nums">{fmtNum(c.soldQty, c.soldQty % 1 === 0 ? 0 : 2)}</td>
                          <td className="px-2 py-2 text-right font-mono tabular-nums text-term-subtle">
                            {fmtPrice(c.entryAvgInr)} → {fmtPrice(c.exitPriceInr)}
                          </td>
                          <td className={cn("px-2 py-2 text-right font-mono tabular-nums", pnlTone(c.realizedPnlInr))}>
                            <span className="inline-flex items-center gap-1">
                              {c.realizedPnlInr > 0 ? <ArrowUpRight className="h-3 w-3" /> : c.realizedPnlInr < 0 ? <ArrowDownRight className="h-3 w-3" /> : null}
                              {fmtINR(c.realizedPnlInr)}
                            </span>
                            {c.returnPct != null ? (
                              <span className="ml-1 text-11 text-term-faint">({fmtPct(c.returnPct, 1, true)})</span>
                            ) : null}
                          </td>
                          <td className="px-4 py-2 text-right font-mono text-12 text-term-faint">{c.dateKey}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            <div className="rounded-lg border border-term-border bg-term-card">
              <div className="border-b border-term-border px-4 py-2.5">
                <h2 className="text-sm font-semibold text-term-fg">Order log ({read.replay.orderCount})</h2>
                <p className="text-12 text-term-faint">the last 40 virtual orders, newest first</p>
              </div>
              <div className="max-h-96 overflow-y-auto">
                {recent.length === 0 ? (
                  <p className="px-4 py-6 text-13 text-term-subtle">The log is empty — the first order starts it.</p>
                ) : (
                  <ul className="divide-y divide-term-border/60">
                    {recent.map((o) => (
                      <li key={o.id} className="flex items-center gap-3 px-4 py-2 text-13">
                        <span
                          className={cn(
                            "rounded border px-1.5 py-0.5 font-mono text-11 font-semibold",
                            o.side === "BUY"
                              ? "border-teal-500/40 bg-teal-500/15 text-teal-700 dark:text-teal-300"
                              : "border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300",
                          )}
                        >
                          {o.side}
                        </span>
                        <span className="font-mono font-semibold text-term-fg">{o.ticker}</span>
                        <span className="font-mono tabular-nums text-term-subtle">
                          ×{fmtNum(o.qty, o.qty % 1 === 0 ? 0 : 2)} @ {fmtPrice(o.priceInr)}
                        </span>
                        <span className="ml-auto font-mono text-12 text-term-faint">{o.dateKey}</span>
                        {o.note ? <span className="basis-full truncate text-12 text-term-faint" title={o.note}>— {o.note}</span> : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>
        </>
      ) : null}

      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-sm font-semibold">
              <RotateCcw className="h-4 w-4 text-rose-600 dark:text-rose-400" /> Reset the paper account?
            </DialogTitle>
            <DialogDescription className="text-13 text-term-subtle">
              Every virtual order and closed trade is deleted permanently, and the account restarts with fresh virtual cash. The
              real portfolio and the real ledger are never touched.
            </DialogDescription>
          </DialogHeader>
          <label className="space-y-1">
            <span className="text-12 font-medium text-term-subtle">Starting cash ₹</span>
            <input
              inputMode="decimal"
              value={resetCash}
              onChange={(e) => setResetCash(e.target.value)}
              className="w-full rounded-md border border-term-border bg-term-bg px-2.5 py-1.5 font-mono text-13 text-term-fg focus:border-teal-500/60 focus:outline-none"
            />
          </label>
          <DialogFooter>
            <button
              type="button"
              onClick={() => setResetOpen(false)}
              className="rounded-md border border-term-border px-3 py-1.5 text-13 text-term-subtle hover:bg-term-inset hover:text-term-fg"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void doReset()}
              disabled={placing}
              className="inline-flex items-center gap-1.5 rounded-md bg-rose-600 px-3 py-1.5 text-13 font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              {placing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Reset
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
