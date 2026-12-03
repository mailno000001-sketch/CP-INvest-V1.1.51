"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { fmtPct, fmtNum, fmtPrice } from "@/lib/format";
import type { ScreenerRow } from "@/lib/engine/types";
import type { View } from "./app-shell";
import { SectionCard, Badge, SkeletonRows, WhyExpander, parseNum, signalBadgeTone } from "./ui-bits";
import { ViewHeader } from "./view-header";
import { TerminalTable, useTerminalSort, type TerminalColumn } from "./terminal-table";
import { ExportButton } from "./export-buttons";
import { CointegrationPairsPanel } from "./wave-a-panels";
import { exportTableExcel } from "@/lib/export/export-utils";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Zap,
  TrendingUp,
  Layers,
  Search,
  ShieldAlert,
  Ban,
  Info,
  Activity,
  ScrollText,
  SlidersHorizontal,
  X,
  Droplets,
} from "lucide-react";

interface SwingSetupLite {
  symbol: string;
  trend: "UP" | "DOWN" | "FLAT" | "UNKNOWN";
  rsi14: number | null;
  setup: "PULLBACK_TO_SUPPORT" | "DIVERGENCE" | "NO_SETUP";
  quality: "A" | "B" | "C" | "D";
  entryLow: number | null;
  entryHigh: number | null;
  stop: number | null;
  target: number | null;
  notes: string[];

  signal?: "BUY" | "WATCH" | "NONE" | null;
  conviction?: "HIGH" | "MEDIUM" | "LOW" | null;
  riskRewardRatio?: number | null;
  stopPct?: number | null;
  targetPct?: number | null;
  atr?: number | null;
  reasons?: string[];
  volumeConfirm?: {
    upVolDownVolRatio: number | null;
    verdict: string;
    barsUsed: number;
    note: string;
  } | null;

  holdingPeriod?: {
    sessionsToStopApprox: number;
    sessionsToTargetApprox: number;
    reviewAfterSessions: number;
    note: string;
  } | null;
  positionSizing?: {
    shares: number;
    capitalRs: number;
    riskRs: number;
    pctOfCorpus: number | null;
    cappedBy: "none" | "sleeve-budget";
    note: string;
  } | null;
  earningsCollision?: {
    dateKey: string;
    daysAway: number;
    confirmed: boolean;
    note: string;
  } | null;

  weeklyConfluence?: { label: string; note: string } | null;
}

interface SectorRotationLite {
  asOfKey: string | null;
  reads: Array<{ indexKey: string; label: string; rs1m: number | null; rs3m: number | null }>;
  top3: Array<{ indexKey: string; label: string; rs1m: number | null; rs3m: number | null }>;
  bottom3: Array<{ indexKey: string; label: string; rs1m: number | null; rs3m: number | null }>;
  abstained: Array<{ indexKey: string; label: string; why: string }>;
  niftyReturn1mPct: number | null;
  niftyReturn3mPct: number | null;
  note: string;
}

interface BrainSignalsLite {
  asOfKey: string;
  swingBoard: SwingSetupLite[];
  sectorRotation?: SectorRotationLite | null;
  refused: Array<{ symbol: string; why: string }>;
  gaps: string[];
  note: string;
  swingHeat?: {
    effectiveHeatPct: number | null;
    capPct: number;
    trimmed: boolean;
    publishedCount: number;
    candidatesCount: number;
    note: string;
  } | null;
  marketGate?: {
    distTo200DmaPct: number | null;
    below200Dma: boolean | null;
    note: string;
  } | null;
}

interface SignalLedgerOutcomeLite {
  windowKey: number;
  mfePct: number | null;
  maePct: number | null;
  realizedPct: number | null;
  excessVsTriPct: number | null;
  note: string | null;
}
interface SignalLedgerRecordLite {
  id: string;
  kind: string;
  strategy: string;
  ticker: string;
  generatedAtKey: string;
  verdict: string;
  entryP: number | null;
  stopP: number | null;
  targetP: number | null;
  confidence: string | null;
  regimeLabel: string | null;
  contractResult: string | null;
  contractRMultiple: number | null;
  outcomes: SignalLedgerOutcomeLite[];
}
interface SignalLedgerContractLite {
  graded: number;
  targetRatePct: number | null;
  stopRatePct: number | null;
  timeoutRatePct: number | null;
  avgRMultiple: number | null;
  expectancyR: number | null;
  effectiveN: number;
  clusterExpectancyR: number | null;
  clusterNoiseR: number | null;
  bootstrapLowR: number | null;
  bootstrapHighR: number | null;
  note: string | null;
}
interface SignalLedgerStatsLite {
  totals: { records: number; byKind: Record<string, number>; gradedOutcomes: number; firstRecordKey: string | null; lastRecordKey: string | null };
  performance: Array<{ strategy: string; n: number; basisWindow: string; winRatePct: number | null; avgRealizedPct: number | null; avgExcessPct: number | null; avgMfePct: number | null; avgMaePct: number | null; coinNoisePct: number | null }>;
  contract: SignalLedgerContractLite;
  byRegime: Array<{ regime: string; n: number; winRatePct: number | null }>;
  confidence: Array<{ bucket: string; n: number; hitRatePct: number | null }>;
  recent: SignalLedgerRecordLite[];
}

interface ExitItemLite {
  kind: "HOLDING" | "WATCHLIST";
  ticker: string;
  name: string;
  signal: string;
  conviction: string;
  holdHorizonMonths: number | null;
  reasons: string[];
  plainEnglish: string;
  underlying: {
    predictionBasePct: number | null;
    predictionConfidence: string | null;
    thesisStatus: string | null;
    technicalTrend: string | null;
    valuation: string | null;
  };
}

interface SizingLite {
  byTicker: Map<string, { price: number | null; liquidityTier: string | null; confidence: string | null; convictionScore: number | null }>;
}

function setupTone(q: string): string {
  return q === "A"
    ? "border-teal-500/40 bg-teal-500/10 text-teal-700 dark:text-teal-300"
    : q === "B"
      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
      : q === "C"
        ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
        : "border-term-border bg-term-inset text-term-faint";
}

function valuationStageTone(v?: string | null): string {

  if (v === "CHEAP") return "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
  if (v === "REASONABLE") return "border-teal-500/30 bg-teal-500/10 text-teal-700 dark:text-teal-300";
  if (v === "FULLY VALUED") return "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300";
  if (v === "EXPENSIVE" || v === "EXTREMELY EXPENSIVE") return "border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300";
  return "border-term-border bg-term-inset text-term-faint";
}

function stageBucket(v?: string | null): string {
  if (v === "CHEAP") return "Cheap";
  if (v === "REASONABLE") return "Reasonable";
  if (v === "EXPENSIVE") return "Expensive";
  if (v === "FULLY VALUED") return "Full";
  if (v === "EXTREMELY EXPENSIVE") return "Extreme";
  return "";
}

function liquidityTone(tier: string): string {
  if (tier === "large" || tier === "mid") return "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
  if (tier === "small") return "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300";
  return "border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300";
}

function swingBucket(quality: string): string {
  return quality === "A" ? "HIGH" : quality === "B" ? "MEDIUM" : "LOW";
}

function bucketNote(ledger: SignalLedgerStatsLite | null, bucket: string | null): string | null {
  if (!ledger || !bucket) return null;
  const b = ledger.confidence.find((c) => c.bucket === bucket);
  if (!b || b.n === 0 || b.hitRatePct == null) return `${bucket}-confidence reads: no graded outcomes yet — the estimate appears as the ledger fills.`;
  const band = b.n >= 10 ? "" : " (small n — treat as a hint, not a probability)";
  return `${bucket}-confidence reads to date: ${b.hitRatePct.toFixed(0)}% reached a positive realized return at the first graded window (n=${b.n}${band ? "," : ""}${band ? " small sample" : ""}).${band}`;
}

function swingBaseRateNote(ledger: SignalLedgerStatsLite | null): string | null {
  if (!ledger) return null;
  const p = ledger.performance.find((x) => x.strategy === "swing-setup");
  if (!p || p.n === 0 || p.winRatePct == null) return "Swing strategy to date: no graded reads yet — the base rate appears as the ledger fills.";
  return `Swing strategy to date: ${p.winRatePct.toFixed(0)}% of graded reads realized positive at the first graded window (n=${p.n}${p.coinNoisePct != null ? `, coin-flip band ±${p.coinNoisePct.toFixed(0)}pp` : ""}).`;
}

function WhyBlocks({
  supporting,
  opposing,
  risks,
  invalidation,
  fit,
}: {
  supporting: string[];
  opposing: string[];
  risks: string[];
  invalidation: string[];
  fit: string | null;
}) {
  const blocks: { label: string; items: string[]; cls: string }[] = [
    { label: "Supporting", items: supporting, cls: "text-emerald-700 dark:text-emerald-300" },
    { label: "Opposing", items: opposing, cls: "text-amber-700 dark:text-amber-300" },
    { label: "Risks", items: risks, cls: "text-rose-700 dark:text-rose-300" },
    { label: "Invalidation", items: invalidation, cls: "text-term-muted" },
  ];
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {blocks.map((b) => (
          <div key={b.label} className="rounded-md border border-term-border/60 bg-term-surface/60 p-3">
            <p className={cn("mb-1 text-11 font-semibold uppercase tracking-wide", b.cls)}>{b.label}</p>
            {b.items.length === 0 ? (
              <p className="text-12 text-term-faint">Nothing to report from the engine fields — not invented to fill this block.</p>
            ) : (
              <ul className="space-y-1 text-13 leading-relaxed text-term-muted">
                {b.items.map((it, i) => (
                  <li key={i} className="flex gap-2">
                    <span aria-hidden>·</span>
                    <span>{it}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
      {fit && (
        <p className="rounded-md border border-teal-500/30 bg-teal-500/5 px-3 py-2 text-13 leading-relaxed text-term-muted">
          <span className="font-semibold text-teal-700 dark:text-teal-300">Strategy fit — </span>
          {fit}
        </p>
      )}
    </div>
  );
}

function signalTone(signal: string | null | undefined): string {
  return signal === "BUY"
    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
    : signal === "WATCH"
      ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
      : "border-term-border bg-term-inset text-term-faint";
}

function convictionTone(c: string | null | undefined): string {
  return c === "HIGH"
    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
    : c === "MEDIUM"
      ? "border-teal-500/40 bg-teal-500/10 text-teal-700 dark:text-teal-300"
      : "border-term-border bg-term-inset text-term-faint";
}

function reasonTone(reason: string): string {
  if (/^Trend UP/i.test(reason) || /Bullish divergence/i.test(reason) || /^Volume confirms/i.test(reason)) {
    return "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
  }
  if (/^Volume does NOT/i.test(reason) || /CHOPPY/i.test(reason) || /^Stop too wide/i.test(reason)) {
    return "border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300";
  }
  return "border-term-border bg-term-inset text-term-muted";
}

function MetricCell({
  label,
  value,
  sub,
  tone,
  title,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  tone?: string;
  title?: string;
}) {
  return (
    <div className={cn("min-w-0 rounded-md border bg-term-inset/40 px-3 py-2", tone ?? "border-term-border/70")} title={title}>
      <p className="text-10 font-semibold uppercase tracking-[0.08em] text-term-faint">{label}</p>
      <p className="mt-0.5 truncate font-mono text-14 font-bold tabular-nums leading-tight text-term-fg">{value}</p>
      {sub != null ? <p className="mt-0.5 truncate text-11 leading-tight text-term-faint">{sub}</p> : null}
    </div>
  );
}

function SwingCard({
  s,
  asOfKey,
  row,
  sizing,
  ledger,
  onOpenTicker,
}: {
  s: SwingSetupLite;
  asOfKey: string | null;
  row: ScreenerRow | undefined;
  sizing: SizingLite | null;
  ledger: SignalLedgerStatsLite | null;
  onOpenTicker: (t: string) => void;
}) {
  const sz = sizing?.byTicker.get(s.symbol) ?? null;
  const entryMid = s.entryLow != null && s.entryHigh != null ? (s.entryLow + s.entryHigh) / 2 : null;
  const stopDistPct = entryMid != null && s.stop != null && entryMid > 0 ? ((entryMid - s.stop) / entryMid) * 100 : null;
  const price = row?.price ?? sz?.price ?? null;

  const computedRR =
    s.riskRewardRatio != null && Number.isFinite(s.riskRewardRatio)
      ? s.riskRewardRatio
      : entryMid != null && s.stop != null && s.target != null && entryMid - s.stop > 0
        ? (s.target - entryMid) / (entryMid - s.stop)
        : null;
  const stopPct =
    s.stopPct != null && Number.isFinite(s.stopPct) ? s.stopPct : stopDistPct != null ? Math.round(stopDistPct * 100) / 100 : null;
  const targetPct =
    s.targetPct != null && Number.isFinite(s.targetPct)
      ? s.targetPct
      : entryMid != null && s.target != null && entryMid > 0
        ? Math.round(((s.target - entryMid) / entryMid) * 10000) / 100
        : null;
  const signal = s.signal ?? (s.setup === "NO_SETUP" ? "NONE" : "WATCH");
  const conviction = s.conviction ?? null;
  const bucket = bucketNote(ledger, swingBucket(s.quality));
  const ltis = row?.longTermScore ?? null;
  const reasons = Array.isArray(s.reasons) ? s.reasons.slice(0, 6) : [];

  const supporting: string[] = [];
  if (s.setup === "PULLBACK_TO_SUPPORT" && s.trend === "UP") supporting.push("Trend UP — the pullback-to-support setup is defined inside an uptrend (20/50 SMA stack).");
  if (s.setup === "DIVERGENCE") supporting.push(`Divergence setup detected over the stored closes (RSI-14 ${s.rsi14 != null ? s.rsi14.toFixed(0) : "—"}).`);
  if (conviction === "HIGH") supporting.push(`Conviction HIGH — quality ${s.quality} plus volume/trend confirmation agree (the graded strength level).`);
  if (s.volumeConfirm?.verdict === "CONFIRMS") supporting.push(`Volume CONFIRMS — up-day volume outweighs down-day volume ${s.volumeConfirm.upVolDownVolRatio != null ? `${s.volumeConfirm.upVolDownVolRatio.toFixed(2)}× ` : ""}over the last ${s.volumeConfirm.barsUsed} bars (SW-35).`);
  if (s.quality === "A") supporting.push("Quality A — trend, RSI and divergence all agree (three confirmations).");
  else if (s.quality === "B") supporting.push("Quality B — two of the three confirmations agree.");
  if (s.rsi14 != null && s.rsi14 >= 35 && s.rsi14 <= 60 && s.setup === "PULLBACK_TO_SUPPORT") supporting.push(`RSI-14 at ${s.rsi14.toFixed(0)} — pullback zone, not an overbought chase.`);

  const opposing: string[] = [];
  if (conviction === "LOW") opposing.push(`Conviction LOW — the graded strength level is the bottom rung; treat the geometry as an observation, not a candidate.`);
  if (s.quality === "C") opposing.push("Quality C — only one of three confirmations agrees; the setup is weak by the engine's own grade.");
  if (s.quality === "D") opposing.push("Quality D — no confirmation agrees; the engine still records the geometry, but nothing supports it.");
  if (s.trend === "FLAT" || s.trend === "DOWN") opposing.push(`Trend ${s.trend.toLowerCase()} — a long setup against the trend stack.`);
  if (s.volumeConfirm?.verdict === "CHURN") opposing.push(`Volume does NOT confirm — down-day volume dominates (SW-35 failure footprint).`);
  if (s.rsi14 != null && s.rsi14 > 70) opposing.push(`RSI-14 at ${s.rsi14.toFixed(0)} — overbought territory; entries here chase strength.`);
  if (s.rsi14 != null && s.rsi14 < 30 && s.setup === "PULLBACK_TO_SUPPORT") opposing.push(`RSI-14 at ${s.rsi14.toFixed(0)} — deeply oversold; the "support" may be a falling knife.`);
  if (row?.hardGateCount != null && row.hardGateCount > 0) opposing.push(`Long-term engine: ${row.hardGateCount} hard gate(s) failed — the fundamentals leg does not support this name.`);

  const risks: string[] = [];
  if (stopPct != null) risks.push(`Stop sits ${stopPct.toFixed(1)}% below the entry-band mid — size so that distance is survivable.`);

  if (s.positionSizing != null) {
    risks.push(
      s.positionSizing.shares > 0
        ? `Position size: ${s.positionSizing.shares.toLocaleString("en-IN")} shares ≈ ₹${Math.round(s.positionSizing.capitalRs).toLocaleString("en-IN")}${s.positionSizing.pctOfCorpus != null ? ` (${s.positionSizing.pctOfCorpus.toFixed(1)}% of the corpus)` : ""} — loses ₹${Math.round(s.positionSizing.riskRs).toLocaleString("en-IN")} AT THE THEORETICAL stop (the stated 1%-per-trade risk budget).`
        : s.positionSizing.note,
    );
  } else {
    risks.push("Position size: not computed — the goal corpus is not valued yet (holdings + cash in the Sankalp view); size by your own risk budget until it is.");
  }
  if (s.holdingPeriod != null) {
    risks.push(`Holding period: ≈${s.holdingPeriod.sessionsToStopApprox} sessions to the stop / ≈${s.holdingPeriod.sessionsToTargetApprox} to the target at a 1-ATR-per-session pace — review any trade still open after ≈${s.holdingPeriod.reviewAfterSessions} sessions.`);
  }
  if (s.earningsCollision != null) {
    risks.push(
      `Results ${s.earningsCollision.daysAway <= 0 ? "TODAY" : `in ${s.earningsCollision.daysAway} day${s.earningsCollision.daysAway === 1 ? "" : "s"}`} (${s.earningsCollision.dateKey}${s.earningsCollision.confirmed ? ", confirmed" : ", estimated"}) — an earnings print can gap the price past the theoretical stop; decide BEFORE the event.`,
    );
  }
  risks.push("The stop and target are THEORETICAL levels from stored closes — an overnight gap can open beyond the stop; a fill at the stop is never guaranteed.");
  if (sz?.liquidityTier === "micro" || sz?.liquidityTier === "illiquid") risks.push(`Liquidity tier: ${sz.liquidityTier} — exits move the price; the sizing engine caps such names to 60%.`);
  else if (sz?.liquidityTier) risks.push(`Liquidity tier: ${sz.liquidityTier} (the sizing engine's own ADV-based classification).`);
  if (sz?.confidence === "LOW") risks.push("Prediction confidence LOW on this name's stored analytics.");
  const base = swingBaseRateNote(ledger);
  if (base) risks.push(base);

  const invalidation: string[] = [];
  if (s.stop != null) invalidation.push(`A daily close below ₹${s.stop.toFixed(0)} INVALIDATES the setup — the reading ends there, no averaging down.`);
  else invalidation.push("No computable ATR (or the stop sits beyond the 10% wall, SW-64) — parameters withheld (a setup without a stop is not a trade).");
  if (s.target != null && computedRR != null) invalidation.push(`Target ₹${s.target.toFixed(0)} is ${computedRR.toFixed(2)}R above entry by construction — the reward leg is mechanical, not a forecast.`);

  let fit: string;
  const gated = (row?.hardGateCount ?? 0) > 0;
  if (ltis != null && !gated && ltis >= 70) fit = `SWING ✔ — a technical setup with a computable ATR. LONG-TERM also suitable (LTIS ${ltis}, no hard gates).`;
  else if (ltis != null && gated) fit = `SWING ✔ as a technical read only — LONG-TERM NOT suitable (LTIS ${ltis} struck: ${row?.hardGateCount} hard gate(s) failed).`;
  else if (ltis != null) fit = `SWING ✔ — a technical setup with a computable ATR. LONG-TERM weak (LTIS ${ltis} < 70).`;
  else fit = "SWING ✔ — a technical setup with a computable ATR. LONG-TERM: no engine read for this name (no long-term score stored).";

  return (
    <li className="rounded-md border border-term-border bg-term-surface/40">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-term-border/70 px-3 py-2">
        <Badge className={cn("border px-2.5 py-1 font-mono text-12 font-bold", signalTone(signal))} title={`Signal type ${signal} — BUY: a graded setup with conviction; WATCH: geometry without confirmation. The board never emits SELL — exits are the exit engine's jurisdiction (Rule 9).`}>
          {signal}
        </Badge>
        <button
          type="button"
          onClick={() => onOpenTicker(s.symbol)}
          className="min-w-0 text-left focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          title="Open the live dossier"
        >
          <span className="font-mono text-15 font-semibold text-term-fg">{s.symbol}</span>
          {price != null && <span className="ml-2 font-mono text-13 tabular-nums text-term-muted">{fmtPrice(price)}</span>}
        </button>
        <span className="text-12 text-term-faint">
          {s.setup === "PULLBACK_TO_SUPPORT" ? "pullback to support" : "divergence"} · trend {s.trend.toLowerCase()}
          {s.rsi14 != null ? ` · RSI ${s.rsi14.toFixed(0)}` : ""}
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-1.5 font-mono text-11">
          <Badge className={cn("border px-2 py-1 font-semibold", setupTone(s.quality))} title={`Setup quality ${s.quality} — A: trend + RSI + divergence all agree; B: two; C: one; D: none`}>
            {s.quality}
          </Badge>
          {conviction != null && (
            <Badge className={cn("border px-2 py-1 font-semibold", convictionTone(conviction))} title={`Conviction ${conviction} — the graded strength level (quality + volume confirmation + trend alignment, regime-aware)`}>
              {conviction}
            </Badge>
          )}
          {sz?.liquidityTier && (
            <Badge className={cn("border px-2 py-1", liquidityTone(sz.liquidityTier))} title={`The sizing engine's ADV-based liquidity tier: ${sz.liquidityTier}`}>
              <Droplets className="h-3 w-3" aria-hidden /> {sz.liquidityTier}
            </Badge>
          )}
          {s.earningsCollision != null && (
            <Badge className="border border-amber-500/40 bg-amber-500/10 px-2 py-1 font-semibold text-amber-700 dark:text-amber-300" title={s.earningsCollision.note}>
              results {s.earningsCollision.daysAway <= 0 ? "today" : `in ${s.earningsCollision.daysAway}d`}
            </Badge>
          )}
          {asOfKey && <span className="text-term-faint">computed {asOfKey}</span>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-px border-b border-term-border/70 bg-term-border/40 sm:grid-cols-3 xl:grid-cols-6">
        <MetricCell
          label="Entry zone"
          value={s.entryLow != null && s.entryHigh != null ? `₹${s.entryLow.toFixed(0)}–${s.entryHigh.toFixed(0)}` : "—"}
          sub="±0.5 × ATR (a zone, not a trigger)"
          tone="border-emerald-500/30"
          title="Entry band — entry ± 0.5×ATR around the last stored close"
        />
        <MetricCell
          label="Stop-loss"
          value={s.stop != null ? `₹${s.stop.toFixed(0)}` : "—"}
          sub={stopPct != null ? `−${stopPct.toFixed(1)}% · 2×ATR` : "withheld (no ATR / beyond the 10% wall)"}
          tone="border-rose-500/30"
          title="Stop — 2×ATR below entry; a close below INVALIDATES the setup"
        />
        <MetricCell
          label="Target"
          value={s.target != null ? `₹${s.target.toFixed(0)}` : "—"}
          sub={targetPct != null ? `+${targetPct.toFixed(1)}% · 2R` : "—"}
          tone="border-emerald-500/30"
          title="Target — 2R above entry by construction"
        />
        <MetricCell
          label="Risk : reward"
          value={computedRR != null ? `${computedRR.toFixed(2)} : 1` : "—"}
          sub={computedRR != null ? "computed from the levels" : "—"}
          tone={computedRR != null && computedRR >= 2 ? "border-teal-500/40" : "border-term-border/70"}
          title="Reward-to-risk computed as (target − entry mid) ÷ (entry mid − stop) — never a hardcoded literal"
        />
        <MetricCell
          label="Linked score"
          value={ltis != null ? `LTIS ${ltis}` : "—"}
          sub={row?.compounderScore != null ? `CMPD ${row.compounderScore}` : row?.bqScore != null ? `BQ ${row.bqScore}` : "no engine read"}
          tone={ltis != null && !gated && ltis >= 70 ? "border-teal-500/40" : "border-term-border/70"}
          title="The long-term engine's own read of this name (gates outrank the score)"
        />
        <MetricCell
          label="Timeframe"
          value={s.holdingPeriod != null ? `≈${s.holdingPeriod.sessionsToTargetApprox} sessions` : "—"}
          sub={s.holdingPeriod != null ? `to target · review ≈${s.holdingPeriod.reviewAfterSessions}d` : "—"}
          tone="border-term-border/70"
          title={s.holdingPeriod?.note ?? "The geometry's own time box at a 1-ATR-per-session pace"}
        />
      </div>

      {(reasons.length > 0 || (s.positionSizing != null && s.positionSizing.shares > 0) || s.weeklyConfluence != null) && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-term-border/70 px-3 py-2">
          <span className="mr-1 text-10 font-semibold uppercase tracking-[0.08em] text-term-faint">Key triggers</span>
          {reasons.map((r, i) => (
            <span key={i} className={cn("max-w-full truncate rounded-full border px-2 py-0.5 text-11 font-medium", reasonTone(r))} title={r}>
              {r}
            </span>
          ))}
          {s.positionSizing != null && s.positionSizing.shares > 0 && (
            <span
              className="rounded-full border border-teal-500/40 bg-teal-500/10 px-2 py-0.5 font-mono text-11 tabular-nums text-teal-700 dark:text-teal-300"
              title={s.positionSizing.note}
            >
              size {s.positionSizing.shares.toLocaleString("en-IN")} sh · ₹{Math.round(s.positionSizing.capitalRs).toLocaleString("en-IN")}
              {s.positionSizing.cappedBy === "sleeve-budget" ? " (sleeve-capped)" : ""}
            </span>
          )}
          {s.weeklyConfluence != null && (
            <span
              className={
                "rounded-full border px-2 py-0.5 text-11 font-medium " +
                (s.weeklyConfluence.label.includes("BULLISH")
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : s.weeklyConfluence.label.includes("BEARISH")
                    ? "border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                    : "border-term-border bg-term-inset text-term-faint")
              }
              title={s.weeklyConfluence.note}
            >
              weekly {s.weeklyConfluence.label.toLowerCase()}
            </span>
          )}
          {row?.sector != null && (
            <span className="rounded-full border border-term-border bg-term-inset px-2 py-0.5 text-11 text-term-faint" title={row.sector}>
              {row.sector}
            </span>
          )}
          {row?.marketCapCr != null && (
            <span className="rounded-full border border-term-border bg-term-inset px-2 py-0.5 font-mono text-11 tabular-nums text-term-faint" title="Market capitalisation (₹ crore)">
              {fmtNum(row.marketCapCr, 0)} ₹cr
            </span>
          )}
        </div>
      )}

      <div className="px-3 pb-2">
        <details className="group">
          <summary className="cursor-pointer list-none rounded-sm text-12 font-medium text-teal-700 hover:text-teal-600 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 dark:text-teal-300 dark:hover:text-teal-400">
            The four blocks and the strategy fit →
          </summary>
          <div className="mt-2">
            <WhyBlocks supporting={supporting} opposing={opposing} risks={risks} invalidation={invalidation} fit={fit} />
            {bucket && <p className="mt-2 text-12 leading-relaxed text-term-faint">{bucket}</p>}
            {s.notes.length > 0 && (
              <ul className="mt-2 max-h-72 space-y-1 overflow-y-auto border-t border-term-border/50 pt-2 font-mono text-12 text-term-subtle [scrollbar-width:thin]">
                {s.notes.map((n, i) => (
                  <li key={i}>· {n}</li>
                ))}
              </ul>
            )}
          </div>
        </details>
      </div>
    </li>
  );
}

function SelectChip({
  value,
  onChange,
  options,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  options: Array<{ value: string; label: string; title?: string }>;
  label: string;
}) {
  return (
    <label className="inline-flex items-center gap-2">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className="h-8 rounded-md border border-input bg-term-surface px-2 font-mono text-12 text-term-muted transition-colors hover:border-term-border-strong focus-visible:border-ring focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} title={o.title}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function NumChip({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  label: string;
}) {
  return (
    <input
      type="number"
      inputMode="numeric"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={label}
      title={label}
      className="h-8 w-22 rounded-md border border-input bg-term-surface px-2 font-mono text-12 tabular-nums text-term-muted placeholder:text-term-faint transition-colors hover:border-term-border-strong focus-visible:border-ring focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    />
  );
}

export function SignalsView({
  rows,
  loading,
  onSelect,
  onOpenTicker,
  onGo,
}: {
  rows: ScreenerRow[];
  loading: boolean;

  onSelect: (id: string) => void;

  onOpenTicker: (ticker: string) => void;
  onGo: (v: View) => void;
}) {
  const [tab, setTab] = React.useState<"swing" | "long" | "all" | "ledger">("swing");
  const [brain, setBrain] = React.useState<BrainSignalsLite | null>(null);
  const [exits, setExits] = React.useState<ExitItemLite[] | null>(null);
  const [exitsComputedAt, setExitsComputedAt] = React.useState<string | null>(null);
  const [q, setQ] = React.useState("");

  const [sector, setSector] = React.useState("ALL");
  const [mcapMin, setMcapMin] = React.useState("");
  const [mcapMax, setMcapMax] = React.useState("");
  const [ltisMin, setLtisMin] = React.useState("");
  const [flagsMax, setFlagsMax] = React.useState("");
  const [stage, setStage] = React.useState("ALL");
  const [depth, setDepth] = React.useState("ALL");
  const [swingGrade, setSwingGrade] = React.useState("ALL");
  const [swingSignal, setSwingSignal] = React.useState("ALL");

  const [ledger, setLedger] = React.useState<SignalLedgerStatsLite | null>(null);
  const [ledgerLoading, setLedgerLoading] = React.useState(false);

  const [sizing, setSizing] = React.useState<SizingLite | null>(null);

  const rowsByTicker = React.useMemo(() => {
    const m = new Map<string, ScreenerRow>();
    for (const r of rows) if (!m.has(r.ticker)) m.set(r.ticker, r);
    return m;
  }, [rows]);

  React.useEffect(() => {
    fetch("/api/brain", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: BrainSignalsLite) => setBrain(d))
      .catch(() => setBrain(null));
    fetch("/api/exit-signals", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { items?: ExitItemLite[]; computedAt?: string }) => {
        setExits(d.items ?? []);
        setExitsComputedAt(d.computedAt ?? null);
      })
      .catch(() => setExits(null));

    setLedgerLoading(true);
    fetch("/api/signals/ledger?limit=50", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { ok?: boolean; stats?: SignalLedgerStatsLite }) => setLedger(d.stats ?? null))
      .catch(() => setLedger(null))
      .finally(() => setLedgerLoading(false));
  }, []);

  const sizingTickers = React.useMemo(() => {
    const set = new Set<string>();
    for (const s of brain?.swingBoard ?? []) if (s.setup !== "NO_SETUP") set.add(s.symbol);
    for (const e of exits ?? []) set.add(e.ticker);
    return [...set].slice(0, 25);
  }, [brain, exits]);

  React.useEffect(() => {
    if (sizingTickers.length === 0) {
      setSizing(null);
      return;
    }
    let alive = true;
    fetch(`/api/position-sizing?tickers=${sizingTickers.join(",")}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { candidates?: Array<{ ticker: string; price: number | null }>; sizingV2?: { rows?: Array<{ ticker: string; liquidityTier: string | null; confidence: string | null; convictionScore: number | null }> } }) => {
        if (!alive) return;
        const byTicker = new Map<string, { price: number | null; liquidityTier: string | null; confidence: string | null; convictionScore: number | null }>();
        for (const c of d.candidates ?? []) byTicker.set(c.ticker, { price: c.price, liquidityTier: null, confidence: null, convictionScore: null });
        for (const r of d.sizingV2?.rows ?? []) {
          const prev = byTicker.get(r.ticker) ?? { price: null, liquidityTier: null, confidence: null, convictionScore: null };
          byTicker.set(r.ticker, { ...prev, liquidityTier: r.liquidityTier, confidence: r.confidence, convictionScore: r.convictionScore });
        }
        setSizing({ byTicker });
      })
      .catch(() => {
        if (alive) setSizing(null);
      });
    return () => {
      alive = false;
    };
  }, [sizingTickers]);

  const t = q.trim().toLowerCase();
  const match = React.useCallback(
    (ticker: string, name: string) => !t || ticker.toLowerCase().includes(t) || name.toLowerCase().includes(t),
    [t],
  );

  const sectorOptions = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of rows) if (r.sector) counts.set(r.sector, (counts.get(r.sector) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14);
  }, [rows]);

  const longFiltered = React.useMemo(() => {
    const mMin = parseNum(mcapMin);
    const mMax = parseNum(mcapMax);
    const lMin = parseNum(ltisMin);
    const fMax = parseNum(flagsMax);
    return rows.filter((r) => {
      if (!match(r.ticker, r.name)) return false;
      if (sector !== "ALL" && r.sector !== sector) return false;
      if (mMin != null && (r.marketCapCr == null || r.marketCapCr < mMin)) return false;
      if (mMax != null && (r.marketCapCr == null || r.marketCapCr > mMax)) return false;
      if (lMin != null && (r.longTermScore == null || r.longTermScore < lMin)) return false;
      if (fMax != null && r.redFlagHigh > fMax) return false;
      if (stage !== "ALL" && stageBucket(r.valuationStage) !== stage) return false;
      if (depth !== "ALL" && r.depth !== depth) return false;
      return true;
    });
  }, [rows, match, sector, mcapMin, mcapMax, ltisMin, flagsMax, stage, depth]);

  const ltColumns = React.useMemo<TerminalColumn<ScreenerRow>[]>(() => [
    {
      key: "company",
      label: "Company",
      sortable: true,
      sortType: "text",
      sortValue: (r) => r.ticker,
      render: (r) => (
        <button
          type="button"
          onClick={() => onSelect(r.id)}
          className="max-w-60 text-left focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          title="Open the full engine dossier"
        >
          <span className="block truncate font-mono text-13 font-semibold text-term-fg">{r.ticker}</span>
          <span className="block truncate text-12 text-term-faint">{r.name}</span>
        </button>
      ),
    },
    {
      key: "depth",
      label: "Tier",
      sortable: true,
      sortType: "text",
      sortValue: (r) => r.depth ?? "deep",
      render: (r) => (
        <Badge
          className={
            r.depth === "snapshot"
              ? "border-term-border bg-term-inset px-2 py-1 font-mono text-11 text-term-faint"
              : "border-teal-500/40 bg-teal-500/10 px-2 py-1 font-mono text-11 text-teal-700 dark:text-teal-300"
          }
          title={r.depth === "snapshot" ? "Snapshot tier — daily-research live metrics only; statement-derived fields are honestly null" : "Deep tier — imported statements, full engine output"}
        >
          {r.depth === "snapshot" ? "SNAP" : "DEEP"}
        </Badge>
      ),
    },
    { key: "sector", label: "Sector", sortable: true, sortType: "text", sortValue: (r) => r.sector, render: (r) => <span className="max-w-37.5 truncate text-12" title={r.sector}>{r.sector}</span> },
    {
      key: "mcap",
      label: "Mcap ₹cr",
      align: "right",
      sortable: true,
      sortValue: (r) => r.marketCapCr ?? null,
      render: (r) => <span className="font-mono text-12">{r.marketCapCr != null ? fmtNum(r.marketCapCr, 0) : "—"}</span>,
    },
    {
      key: "price",
      label: "CMP ₹",
      align: "right",
      sortable: true,
      headerTitle: "Last STORED price (profile for deep rows, research base for snapshots) — not a live quote",
      sortValue: (r) => r.price ?? null,
      render: (r) => <span className="font-mono text-12">{r.price != null ? fmtPrice(r.price) : "—"}</span>,
    },
    { key: "ii", label: "II", align: "right", sortable: true, headerTitle: "Defensive Strength fundamentals score", sortValue: (r) => r.iiScore, render: (r) => <span className="font-mono text-12">{r.iiScore ?? "—"}</span> },
    { key: "bq", label: "BQ", align: "right", sortable: true, headerTitle: "Business Quality score", sortValue: (r) => r.bqScore, render: (r) => <span className="font-mono text-12">{r.bqScore ?? "—"}</span> },
    { key: "cmpd", label: "CMPD", align: "right", sortable: true, headerTitle: "Compounder score", sortValue: (r) => r.compounderScore ?? null, render: (r) => <span className="font-mono text-12">{r.compounderScore ?? "—"}</span> },
    {
      key: "stage",
      label: "Stage",
      sortable: true,
      sortType: "text",
      headerTitle: "Valuation stage — where the price sits vs intrinsic value",
      sortValue: (r) => r.valuationStage ?? null,
      render: (r) =>
        r.valuationStage != null ? (
          <Badge className={cn("border px-2 py-1 font-mono text-11 font-semibold", valuationStageTone(r.valuationStage))}>{r.valuationStage.toUpperCase()}</Badge>
        ) : (
          <span className="text-term-faint">—</span>
        ),
    },
    {
      key: "mos",
      label: "MoS",
      align: "right",
      sortable: true,
      headerTitle: "Margin of safety vs the base DCF intrinsic value",
      sortValue: (r) => r.marginOfSafetyPct ?? null,
      render: (r) => {
        const mos = r.marginOfSafetyPct ?? null;
        return mos != null ? (
          <span className={cn("font-mono text-12 font-semibold", mos > 0 ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300")}>{fmtPct(mos, 0, true)}</span>
        ) : (
          <span className="text-term-faint">—</span>
        );
      },
    },
    {
      key: "flags",
      label: "⚑",
      align: "right",
      sortable: true,
      headerTitle: "High-severity red flags",
      sortValue: (r) => r.redFlagHigh,
      render: (r) => (r.redFlagHigh > 0 ? <span className="font-mono text-12 font-semibold text-rose-700 dark:text-rose-300" title={`${r.redFlagHigh} high-severity of ${r.redFlagTotal} checks`}>{r.redFlagHigh}</span> : <span className="font-mono text-12 text-term-faint">0</span>),
    },
    {
      key: "ltis",
      label: "LTIS",
      align: "right",
      sortable: true,
      headerTitle: "Long-Term Investment Score — the weighted-pillar ranking (0–100). Gated names sort below their score.",

      sortValue: (r) => ((r.hardGateCount ?? 0) > 0 ? -1000 - (r.longTermScore ?? 0) : r.longTermScore ?? null),
      render: (r) => {
        const gated = (r.hardGateCount ?? 0) > 0;
        const ltis = r.longTermScore ?? null;
        return (
          <span
            className={cn(
              "rounded-md border px-2 py-1 font-mono text-13 font-bold",
              ltis == null ? "border-term-border bg-term-inset text-term-faint" : gated ? "border-amber-500/40 bg-amber-500/10 text-amber-700 line-through dark:text-amber-300" : ltis >= 70 ? "border-teal-500/40 bg-teal-500/15 text-teal-700 dark:text-teal-300" : "border-term-border bg-term-inset text-term-muted",
            )}
            title={gated ? `Long-term score ${ltis} — STRUCK: ${r.hardGateCount} hard gate(s) failed (gates outrank the score)` : "Long-Term Investment Score — the weighted-pillar ranking (0–100)"}
          >
            {ltis ?? "—"}
          </span>
        );
      },
    },
  ], [onSelect]);

  const ltSort = useTerminalSort(ltColumns, (r: ScreenerRow) => r.ticker, "ltis", "desc");
  const longSorted = ltSort.sorted(longFiltered);

  const ltWhy = React.useCallback(
    (r: ScreenerRow) => {
      const gated = (r.hardGateCount ?? 0) > 0;
      const ltis = r.longTermScore ?? null;
      const mos = r.marginOfSafetyPct ?? null;
      const supporting: string[] = [];
      const opposing: string[] = [];
      const risks: string[] = [];
      const invalidation: string[] = [];
      if (r.iiScore != null) supporting.push(`Fundamentals (II score): ${r.iiScore}/100 — the Defensive Strength framework over growth, returns, cash conversion, balance sheet, shareholding.`);
      if (r.bqScore != null) supporting.push(`Business Quality: ${r.bqScore}/100.`);
      if (r.valuationStage === "CHEAP" || r.valuationStage === "REASONABLE") supporting.push(`Valuation stage ${r.valuationStage}${mos != null ? ` · margin of safety ${fmtPct(mos, 1, true)}` : ""}.`);
      if (r.coffeeCan && r.coffeeCan !== "INSUFFICIENT DATA") supporting.push(`Coffee Can: ${r.coffeeCan}${r.coffeeCanYearsPassed != null ? ` (${r.coffeeCanYearsPassed}/${r.coffeeCanYearsTested} years)` : ""}.`);
      if (gated) opposing.push(`HARD GATES: ${r.hardGateCount} failed — the gates outrank the score; the LTIS ${ltis} is struck through and the name does not qualify as a long-term candidate.`);
      if ((r.valuationStage === "FULLY VALUED" || r.valuationStage === "EXPENSIVE" || r.valuationStage === "EXTREMELY EXPENSIVE") && !gated) opposing.push(`Valuation stage ${r.valuationStage} — the price already sits at/above the engine's intrinsic band${mos != null ? ` (MoS ${fmtPct(mos, 1, true)})` : ""}.`);
      if (mos != null && mos < 0) opposing.push(`Margin of safety negative (${fmtPct(mos, 1, true)}) — price above the base DCF intrinsic value.`);
      if (r.redFlagHigh > 0) risks.push(`Red flags: ${r.redFlagHigh} high-severity of ${r.redFlagTotal} checks — investigate before acting.`);
      if (r.depth === "snapshot") risks.push("Snapshot tier — statement-derived fields are honestly null; run the deep research import for the full engine read.");
      if (r.price == null) risks.push("No stored price for this name — CMP and valuation legs abstain.");
      if (ltis == null) risks.push("No long-term score — the full engine study needs imported statements.");
      invalidation.push(gated ? "The long-term read stays invalid while any hard gate fails — gates outrank every score." : "A recorded thesis-broken review or a fundamentals failure in the annual thesis review invalidates the long-term read (the exit engine decides).");
      const fit =
        ltis != null && !gated && ltis >= 70
          ? `LONG-TERM ✔ (LTIS ${ltis}, no hard gates). SWING: only when the Brain's board lists a technical setup for this name.`
          : gated
            ? `LONG-TERM ✖ (LTIS ${ltis} struck — ${r.hardGateCount} hard gate(s)).`
            : ltis != null
              ? `LONG-TERM weak (LTIS ${ltis} < 70).`
              : "LONG-TERM: no engine read (snapshot tier).";
      return (
        <div>
          <p className="mb-2 text-13 leading-relaxed text-term-muted">
            The engine's long-term read of {r.name}: score {ltis ?? "—"}{gated ? " (struck — hard gates failed)" : ""}.
          </p>
          <WhyBlocks supporting={supporting} opposing={opposing} risks={risks} invalidation={invalidation} fit={fit} />
          <button
            type="button"
            onClick={() => onSelect(r.id)}
            className="mt-2 text-12 font-medium text-teal-700 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 dark:text-teal-300"
          >
            Open the full dossier (35 panels of evidence) →
          </button>
        </div>
      );
    },
    [onSelect]
  );

  const swing = (brain?.swingBoard ?? []).filter((s) => {
    if (s.setup === "NO_SETUP") return false;
    if (!match(s.symbol, s.symbol)) return false;
    if (swingGrade !== "ALL" && s.quality !== swingGrade) return false;
    if (swingSignal !== "ALL" && (s.signal ?? "WATCH") !== swingSignal) return false;
    if (sector !== "ALL" || mcapMin !== "" || mcapMax !== "") {
      const r = rowsByTicker.get(s.symbol) ?? null;

      if (r == null) return false;
      if (sector !== "ALL" && r.sector !== sector) return false;
      const mMin = parseNum(mcapMin);
      const mMax = parseNum(mcapMax);
      if (mMin != null && (r.marketCapCr == null || r.marketCapCr < mMin)) return false;
      if (mMax != null && (r.marketCapCr == null || r.marketCapCr > mMax)) return false;
    }
    return true;
  });

  const exitRows = (exits ?? []).filter((e) => match(e.ticker, e.name));
  const exitHoldings = exitRows.filter((e) => e.kind === "HOLDING");
  const exitWatch = exitRows.filter((e) => e.kind === "WATCHLIST");

  const filtersActive = sector !== "ALL" || mcapMin !== "" || mcapMax !== "" || ltisMin !== "" || flagsMax !== "" || stage !== "ALL" || depth !== "ALL" || swingGrade !== "ALL" || swingSignal !== "ALL";
  const clearFilters = () => {
    setSector("ALL");
    setMcapMin("");
    setMcapMax("");
    setLtisMin("");
    setFlagsMax("");
    setStage("ALL");
    setDepth("ALL");
    setSwingGrade("ALL");
    setSwingSignal("ALL");
  };

  return (
    <div className="space-y-4">
      <ViewHeader
        icon={<Zap className="h-5 w-5 text-teal-600 dark:text-teal-400" />}
        title="Signals"
        plain="Every strategy's current reads in one place — swing levels, long-term scores with their why, and what the engine wants you to review. Readings with evidence, never orders."
        help="Four tabs: SWING shows the Brain's swing board — every setup as one scannable card: a BUY/WATCH signal badge with a graded conviction level, six aligned metric cells (entry zone · stop-loss with its % distance · target · computed risk:reward · linked long-term score · timeframe), and the key trigger reasons as chips (trend, RSI, volume confirmation — SW-35/SW-64 discipline). Filter by grade, signal type, sector and market-cap; every card expands to the four-block evidence panel. LONG-TERM is a sortable dense table over the same universe the Screener shows. ALL STRATEGIES is the attention view: exit-signal verdicts for holdings and watchlist. LEDGER is the permanent graded record. The board never emits SELL — exits are the exit engine's jurisdiction. Prices shown are the LAST STORED prices (not live quotes); the terminal never emits buy/sell orders (Rule 9): every line names its inputs, and a signal without sufficient evidence is refused, not softened."
        onMethodology={() => onGo("screener")}
        actions={
          <label className="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-term-faint" aria-hidden />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Filter by ticker or name…"
              aria-label="Filter signals by ticker or name"
              className="h-9 w-full rounded-md border border-input bg-term-surface pl-8 pr-3 text-13 text-term-fg placeholder:text-term-faint transition-colors focus-visible:border-ring focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </label>
        }
      />

      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 border-term-border bg-term-inset/60 p-1 sm:w-auto">
          <TabsTrigger value="swing" className="gap-2 px-3 py-2 text-13 data-[state=active]:border data-[state=active]:border-teal-500/40 data-[state=active]:bg-term-surface">
            <Activity className="h-4 w-4" aria-hidden /> Swing <span className="text-term-faint">({swing.length})</span>
          </TabsTrigger>
          <TabsTrigger value="long" className="gap-2 px-3 py-2 text-13 data-[state=active]:border data-[state=active]:border-teal-500/40 data-[state=active]:bg-term-surface">
            <TrendingUp className="h-4 w-4" aria-hidden /> Long-term <span className="text-term-faint">({longFiltered.length})</span>
          </TabsTrigger>
          <TabsTrigger value="all" className="gap-2 px-3 py-2 text-13 data-[state=active]:border data-[state=active]:border-teal-500/40 data-[state=active]:bg-term-surface">
            <Layers className="h-4 w-4" aria-hidden /> All strategies <span className="text-term-faint">({exitRows.length})</span>
          </TabsTrigger>
          <TabsTrigger value="ledger" className="gap-2 px-3 py-2 text-13 data-[state=active]:border data-[state=active]:border-teal-500/40 data-[state=active]:bg-term-surface">
            <ScrollText className="h-4 w-4" aria-hidden /> Ledger
          </TabsTrigger>
        </TabsList>

        <TabsContent value="swing" className="mt-4 focus-visible:outline-none">
          {(brain?.marketGate?.below200Dma === true || brain?.swingHeat?.trimmed) && (
            <div className="mb-3 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-12 leading-relaxed text-amber-800 dark:text-amber-300">
              <p className="font-semibold">Market regime check</p>
              {brain?.marketGate?.below200Dma === true && (
                <p>
                  NIFTY 50 sits below its 200-DMA ({brain.marketGate.distTo200DmaPct != null ? `${brain.marketGate.distTo200DmaPct.toFixed(1)}% away` : "distance unmeasured"}) — new swing setups are WITHHELD by the hard gate; the board below lists reads only, never entries against the tape.
                </p>
              )}
              {brain?.swingHeat?.trimmed && (
                <p>
                  Portfolio heat cap: the board's concurrent-risk estimate ({brain.swingHeat.effectiveHeatPct != null ? `${brain.swingHeat.effectiveHeatPct.toFixed(1)}%` : "—"} effective) exceeds the {brain.swingHeat.capPct}% cap — only {brain.swingHeat.publishedCount} of {brain.swingHeat.candidatesCount} ranked setups publish; the rest wait in line, never all at once.
                </p>
              )}
            </div>
          )}
          <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-term-border bg-term-inset/30 px-3 py-2">
            <span className="inline-flex items-center gap-2 text-12 font-medium text-term-faint">
              <SlidersHorizontal className="h-4 w-4" aria-hidden /> Filters
            </span>
            <SelectChip
              label="Filter swing setups by quality grade"
              value={swingGrade}
              onChange={setSwingGrade}
              options={[
                { value: "ALL", label: "All grades" },
                { value: "A", label: "Grade A" },
                { value: "B", label: "Grade B" },
                { value: "C", label: "Grade C" },
                { value: "D", label: "Grade D" },
              ]}
            />
            <SelectChip
              label="Filter swing setups by signal type"
              value={swingSignal}
              onChange={setSwingSignal}
              options={[
                { value: "ALL", label: "All signals" },
                { value: "BUY", label: "BUY" },
                { value: "WATCH", label: "WATCH" },
              ]}
            />
            <SelectChip
              label="Filter by sector"
              value={sector}
              onChange={setSector}
              options={[{ value: "ALL", label: "All sectors" }, ...sectorOptions.map(([s, n]) => ({ value: s, label: `${s} (${n})` }))]}
            />
            <NumChip value={mcapMin} onChange={setMcapMin} placeholder="mcap ≥ ₹cr" label="Minimum market cap in ₹ crore" />
            <NumChip value={mcapMax} onChange={setMcapMax} placeholder="mcap ≤ ₹cr" label="Maximum market cap in ₹ crore" />
            {filtersActive && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 rounded-md border border-term-border px-2 py-1 text-12 text-term-faint transition-colors hover:bg-term-inset/60 hover:text-term-fg focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <X className="h-3 w-3" aria-hidden /> Clear
              </button>
            )}
            <span className="ml-auto text-12 text-term-faint">
              {sizing == null ? "liquidity tiers not computed this visit" : "liquidity tiers from the sizing engine (this visit)"}
            </span>
          </div>

          {brain?.sectorRotation != null && (
            <div className="mb-4 rounded-md border border-term-border bg-term-inset/30 px-3 py-2">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <span className="text-13 font-semibold text-term-fg">Sector rotation vs the NIFTY 50</span>
                <span className="text-11 text-term-faint">
                  1m/3m relative strength (growth ratios){brain.sectorRotation.reads.length > 0 ? ` · ${brain.sectorRotation.reads.length} sector(s) ranked` : ""}
                  {brain.sectorRotation.abstained.length > 0 ? ` · ${brain.sectorRotation.abstained.length} abstained (named)` : ""}
                </span>
              </div>
              {brain.sectorRotation.reads.length === 0 ? (
                <p className="mt-1 text-12 leading-relaxed text-term-faint">
                  No stored sector rows on this build — the strip stays empty rather than guess a ratio. The data arrives via the desktop FETCH leg.
                </p>
              ) : (
                <div className="mt-1 grid gap-x-4 gap-y-1 sm:grid-cols-2">
                  <p className="text-12 leading-relaxed text-term-muted">
                    <span className="font-medium text-emerald-700 dark:text-emerald-300">Strongest:</span>{" "}
                    {brain.sectorRotation.top3.map((x) => `${x.label} ${x.rs3m != null ? `${x.rs3m.toFixed(2)}×` : "—"}`).join(" · ")}
                  </p>
                  <p className="text-12 leading-relaxed text-term-muted">
                    <span className="font-medium text-rose-700 dark:text-rose-300">Weakest:</span>{" "}
                    {brain.sectorRotation.bottom3.map((x) => `${x.label} ${x.rs3m != null ? `${x.rs3m.toFixed(2)}×` : "—"}`).join(" · ")}
                  </p>
                </div>
              )}
              <p className="mt-1 text-11 leading-snug text-term-faint">{brain.sectorRotation.note}</p>
            </div>
          )}

          <SectionCard title="The swing board — this month's technical reads" subtitle={brain?.asOfKey ? `the Brain's constitution-approved candidates · as of ${brain.asOfKey} · one card = one decision: signal · levels · R:R · score · timeframe · why` : "the Brain's constitution-approved candidates · one card = one decision: signal · levels · R:R · score · timeframe · why"}>
            {brain == null ? (
              <SkeletonRows rows={3} />
            ) : brain.gaps.length > 0 && swing.length === 0 ? (
              <div className="space-y-2">
                {brain.gaps.map((g, i) => (
                  <p key={i} className="text-13 leading-relaxed text-term-faint">{g}</p>
                ))}
              </div>
            ) : swing.length === 0 ? (
              <p className="text-13 leading-relaxed text-term-faint">
                No swing setups right now — the engine refuses to invent one. A setup needs ≥60 stored bars, a trend, and a
                computable ATR (a setup without a stop is not a trade). Check back after the next daily pass.
              </p>
            ) : (
              <ul className="space-y-2">
                {swing.map((s) => (
                  <SwingCard
                    key={s.symbol}
                    s={s}
                    asOfKey={brain.asOfKey ?? null}
                    row={rowsByTicker.get(s.symbol)}
                    sizing={sizing}
                    ledger={ledger}
                    onOpenTicker={onOpenTicker}
                  />
                ))}
              </ul>
            )}
            <p className="mt-3 flex items-start gap-2 text-12 leading-snug text-term-faint">
              <Info className="mt-1 h-3 w-3 shrink-0" aria-hidden />
              Levels to monitor, not orders to place (Rule 9). A close below the stop invalidates the setup — the reading ends
              there; both legs delivery-based, no derivatives. R:R is computed from the levels shown, never a hardcoded
              literal; stops beyond the 10% wall (SW-64) withhold the parameters entirely. Card prices are the last STORED
              prices, not live quotes.
            </p>
          </SectionCard>

          <CointegrationPairsPanel className="mt-4" />
        </TabsContent>

        <TabsContent value="long" className="mt-4 focus-visible:outline-none">
          <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-term-border bg-term-inset/30 px-3 py-2">
            <span className="inline-flex items-center gap-2 text-12 font-medium text-term-faint">
              <SlidersHorizontal className="h-4 w-4" aria-hidden /> Filters
            </span>
            <SelectChip
              label="Filter by sector"
              value={sector}
              onChange={setSector}
              options={[{ value: "ALL", label: "All sectors" }, ...sectorOptions.map(([s, n]) => ({ value: s, label: `${s} (${n})` }))]}
            />
            <SelectChip
              label="Filter by valuation stage"
              value={stage}
              onChange={setStage}
              options={[
                { value: "ALL", label: "Any stage" },
                { value: "Cheap", label: "Cheap" },
                { value: "Reasonable", label: "Reasonable" },
                { value: "Full", label: "Full" },
                { value: "Expensive", label: "Expensive" },
                { value: "Extreme", label: "Extreme" },
              ]}
            />
            <SelectChip
              label="Filter by evidence tier"
              value={depth}
              onChange={setDepth}
              options={[
                { value: "ALL", label: "Both tiers" },
                { value: "deep", label: "Deep only" },
                { value: "snapshot", label: "Snapshot only" },
              ]}
            />
            <NumChip value={mcapMin} onChange={setMcapMin} placeholder="mcap ≥ ₹cr" label="Minimum market cap in ₹ crore" />
            <NumChip value={mcapMax} onChange={setMcapMax} placeholder="mcap ≤ ₹cr" label="Maximum market cap in ₹ crore" />
            <NumChip value={ltisMin} onChange={setLtisMin} placeholder="LTIS ≥" label="Minimum Long-Term Investment Score" />
            <NumChip value={flagsMax} onChange={setFlagsMax} placeholder="⚑ ≤" label="Maximum high-severity red flags" />
            {filtersActive && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 rounded-md border border-term-border px-2 py-1 text-12 text-term-faint transition-colors hover:bg-term-inset/60 hover:text-term-fg focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <X className="h-3 w-3" aria-hidden /> Clear
              </button>
            )}
          </div>

          <SectionCard
            title="Long-term reads — the sortable board"
            subtitle={`${longFiltered.filter((r) => r.longTermScore != null).length} scored of ${longFiltered.length} matching companies (of ${rows.length} total) · click a column to sort · expand a row for the four-block evidence`}
          >
            <TerminalTable
              columns={ltColumns}
              rows={longSorted}
              getRowKey={(r) => r.id}
              sortKey={ltSort.sortKey}
              sortDir={ltSort.sortDir}
              onSort={ltSort.onSort}
              loading={loading}
              emptyState="No companies match these filters — clear a filter or the search box. Every filter is honest: a name without the field never passes it."
              expandableRow={ltWhy}
              minWidth="min-w-270"
              ariaLabel="Long-term signal reads, sortable"
            />
          </SectionCard>
        </TabsContent>

        <TabsContent value="all" className="mt-4 space-y-4 focus-visible:outline-none">
          <SectionCard
            title="Holdings — the engine's verdict on what you own"
            subtitle={exitsComputedAt ? `engine #55: prediction + thesis + technicals + valuation + alerts · computed ${new Date(exitsComputedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })} IST` : "Every holding, most urgent first (engine #55: prediction + thesis + technicals + valuation + alerts)"}
          >
            {exits == null ? (
              <SkeletonRows rows={3} />
            ) : exitHoldings.length === 0 ? (
              <p className="text-13 leading-relaxed text-term-faint">No holdings yet — add holdings with a written thesis and each gets a live verdict here.</p>
            ) : (
              <ul className="space-y-2">
                {exitHoldings
                  .slice()
                  .sort((a, b) => {
                    const rank = (s: string) => (s === "EXIT REVIEW" ? 0 : s === "REVIEW SOON" ? 1 : 2);
                    return rank(a.signal) - rank(b.signal);
                  })
                  .map((e) => {
                    const row = rowsByTicker.get(e.ticker);
                    const sz = sizing?.byTicker.get(e.ticker) ?? null;
                    const price = row?.price ?? sz?.price ?? null;
                    const bucket = bucketNote(ledger, e.conviction);
                    return (
                      <li key={`h-${e.ticker}`} className="rounded-md border border-term-border">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2">
                          <button
                            type="button"
                            onClick={() => onOpenTicker(e.ticker)}
                            className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                            title="Open the dossier"
                          >
                            <span className="block truncate text-14 font-medium text-term-fg">
                              <span className="font-mono font-semibold">{e.ticker}</span> · {e.name}
                              {price != null && <span className="ml-2 font-mono text-13 text-term-muted">{fmtPrice(price)}</span>}
                            </span>
                            <span className="block truncate text-12 text-term-faint">{e.plainEnglish}</span>
                          </button>
                          <div className="flex shrink-0 flex-wrap items-center gap-2">
                            {e.underlying.predictionBasePct != null && (
                              <Badge className="border border-term-border bg-term-inset px-2 py-1 font-mono text-12 text-term-muted" title={`12-month base prediction ${fmtPct(e.underlying.predictionBasePct, 1, true)} (${e.underlying.predictionConfidence ?? "?"} confidence)`}>
                                12m {fmtPct(e.underlying.predictionBasePct, 0, true)}
                              </Badge>
                            )}
                            {sz?.liquidityTier && (
                              <Badge className={cn("border px-2 py-1 font-mono text-11", liquidityTone(sz.liquidityTier))} title={`The sizing engine's ADV-based liquidity tier: ${sz.liquidityTier}`}>
                                <Droplets className="h-3 w-3" aria-hidden /> {sz.liquidityTier}
                              </Badge>
                            )}
                            <span className={cn("rounded-md border px-2 py-1 font-mono text-12 font-semibold", signalBadgeTone(e.signal))} title={`${e.conviction} conviction${e.holdHorizonMonths != null ? ` · hold horizon ~${e.holdHorizonMonths} month(s)` : ""}`}>
                              {e.signal}
                              {e.conviction === "low" ? " ·" : ""}
                            </span>
                          </div>
                        </div>
                        <WhyExpander
                          label="The evidence, the graded odds, and what would change the read"
                          why={`${e.name}: ${e.plainEnglish}`}
                          evidence={e.reasons}
                          missing={e.conviction === "low" ? ["Low conviction — treat as a prompt to review, not a conclusion."] : []}
                        />
                        {bucket && <p className="px-3 pb-2 text-12 leading-relaxed text-term-faint">{bucket}</p>}
                      </li>
                    );
                  })}
              </ul>
            )}
          </SectionCard>

          <SectionCard title="Watchlist — same engine, names you star" subtitle="Your starred companies read with the same five inputs">
            {exits == null ? (
              <SkeletonRows rows={2} />
            ) : exitWatch.length === 0 ? (
              <p className="text-13 leading-relaxed text-term-faint">No starred stocks yet — ★ a company anywhere in the terminal and it lands here.</p>
            ) : (
              <ul className="space-y-2">
                {exitWatch.slice(0, 12).map((e) => {
                  const row = rowsByTicker.get(e.ticker);
                  const price = row?.price ?? null;
                  return (
                    <li key={`w-${e.ticker}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-term-border/60 px-3 py-2">
                      <button
                        type="button"
                        onClick={() => onOpenTicker(e.ticker)}
                        className="min-w-0 flex-1 truncate text-left text-13 text-term-fg focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        <span className="font-mono font-semibold">{e.ticker}</span> · {e.name}
                        {price != null && <span className="ml-2 font-mono text-12 text-term-faint">{fmtPrice(price)}</span>}
                      </button>
                      <span className={cn("shrink-0 rounded-md border px-2 py-1 font-mono text-12 font-semibold", signalBadgeTone(e.signal))}>{e.signal}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </SectionCard>

          <SectionCard title="Refused this month — no evidence, no signal" subtitle="Candidates the Brain declined to prescribe, and exactly why (shown, never hidden)">
            {brain == null ? (
              <SkeletonRows rows={2} />
            ) : (brain.refused ?? []).length === 0 ? (
              <p className="text-13 leading-relaxed text-term-faint">
                Nothing refused this month {brain.gaps.length > 0 ? "— but the Brain reports gaps: see below." : "— every prescribed line cleared the constitution's evidence bar."}
              </p>
            ) : (
              <ul className="space-y-2">
                {brain.refused.map((r) => (
                  <li key={r.symbol} className="flex items-start gap-2 rounded-md border border-term-border/60 px-3 py-2">
                    <Ban className="mt-1 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="font-mono text-13 font-semibold text-term-fg">{r.symbol}</span>
                      <span className="text-13 text-term-faint"> — {r.why}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {brain != null && brain.gaps.length > 0 && (
              <div className="mt-2 space-y-1">
                {brain.gaps.map((g, i) => (
                  <p key={i} className="flex items-start gap-2 text-12 leading-snug text-term-faint">
                    <ShieldAlert className="mt-1 h-3 w-3 shrink-0" aria-hidden /> {g}
                  </p>
                ))}
              </div>
            )}
          </SectionCard>
        </TabsContent>

        <TabsContent value="ledger" className="mt-4 space-y-4 focus-visible:outline-none">
          <SectionCard
            title="The permanent signal ledger — every read, graded against reality"
            subtitle="Append-only: exit reads, swing setups and pairs reads are recorded the day they are computed, then graded at 3/6/12 months (MFE · MAE · realized · excess vs the NIFTY 50 TRI proxy). History is never overwritten."

          >
            {ledgerLoading && ledger == null ? (
              <SkeletonRows rows={3} />
            ) : ledger == null ? (
              <p className="text-13 leading-relaxed text-term-faint">
                The ledger could not be read — nothing is fabricated. Try reopening the tab.
              </p>
            ) : ledger.totals.records === 0 ? (
              <p className="text-13 leading-relaxed text-term-faint">
                No signals recorded yet. The ledger fills as the engines run — exit reads land with the 21:00 IST daily pass,
                swing setups when the Brain card computes, pairs reads when the pairs board is served. From this wave on,
                nothing the engines say is ever discarded.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-md border border-term-border/60 bg-term-inset/30 px-3 py-2">
                    <p className="text-11 uppercase tracking-wide text-term-faint">Records</p>
                    <p className="font-mono text-15 font-semibold text-term-fg">{fmtNum(ledger.totals.records)}</p>
                  </div>
                  <div className="rounded-md border border-term-border/60 bg-term-inset/30 px-3 py-2">
                    <p className="text-11 uppercase tracking-wide text-term-faint">Graded windows</p>
                    <p className="font-mono text-15 font-semibold text-term-fg">{fmtNum(ledger.totals.gradedOutcomes)}</p>
                  </div>
                  <div className="rounded-md border border-term-border/60 bg-term-inset/30 px-3 py-2">
                    <p className="text-11 uppercase tracking-wide text-term-faint">By kind</p>
                    <p className="font-mono text-13 font-semibold text-term-fg">
                      {Object.entries(ledger.totals.byKind).map(([k, v]) => `${k} ${v}`).join(" · ") || "—"}
                    </p>
                  </div>
                  <div className="rounded-md border border-term-border/60 bg-term-inset/30 px-3 py-2">
                    <p className="text-11 uppercase tracking-wide text-term-faint">Span</p>
                    <p className="font-mono text-13 font-semibold text-term-fg">
                      {ledger.totals.firstRecordKey ?? "—"} → {ledger.totals.lastRecordKey ?? "—"}
                    </p>
                  </div>
                </div>

                <div className="rounded-md border border-term-border/60 bg-term-inset/30 px-3 py-3">
                  <p className="mb-2 text-12 font-semibold uppercase tracking-wide text-term-subtle">
                    Trade contract — the published geometry, graded (cluster-corrected)
                  </p>
                  {ledger.contract.graded === 0 ? (
                    <p className="text-13 leading-relaxed text-term-faint">
                      No resolved contracts yet — signals that carry entry/stop/target levels grade here as their 8-session
                      review line passes (close-through basis). Nothing is fabricated while the tape fills.
                    </p>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div>
                          <p className="text-11 uppercase tracking-wide text-term-faint">Target / Stop / Timeout</p>
                          <p className="font-mono text-14 font-semibold text-term-fg">
                            {ledger.contract.targetRatePct?.toFixed(0) ?? "—"}% / {ledger.contract.stopRatePct?.toFixed(0) ?? "—"}% / {ledger.contract.timeoutRatePct?.toFixed(0) ?? "—"}%
                          </p>
                        </div>
                        <div>
                          <p className="text-11 uppercase tracking-wide text-term-faint">Expectancy (all rows)</p>
                          <p className={cn("font-mono text-14 font-semibold", (ledger.contract.expectancyR ?? 0) > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400")}>
                            {ledger.contract.expectancyR == null ? "—" : `${ledger.contract.expectancyR > 0 ? "+" : ""}${ledger.contract.expectancyR.toFixed(2)}R`}
                          </p>
                        </div>
                        <div>
                          <p className="text-11 uppercase tracking-wide text-term-faint">Episodes (effective n)</p>
                          <p className="font-mono text-14 font-semibold text-term-fg">
                            {ledger.contract.effectiveN} <span className="text-term-faint">/ {ledger.contract.graded} rows</span>
                          </p>
                        </div>
                        <div>
                          <p className="text-11 uppercase tracking-wide text-term-faint">Episode expectancy</p>
                          <p className={cn("font-mono text-14 font-semibold", (ledger.contract.clusterExpectancyR ?? 0) > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400")}>
                            {ledger.contract.clusterExpectancyR == null ? "—" : `${ledger.contract.clusterExpectancyR > 0 ? "+" : ""}${ledger.contract.clusterExpectancyR.toFixed(2)}R`}
                            {ledger.contract.clusterNoiseR != null && <span className="text-term-faint"> ±{ledger.contract.clusterNoiseR.toFixed(2)}</span>}
                          </p>
                        </div>
                      </div>
                      <p className="mt-2 text-12 leading-relaxed text-term-muted">
                        {ledger.contract.bootstrapLowR != null && ledger.contract.bootstrapHighR != null
                          ? `Seeded block-bootstrap 90% interval on the episode expectancy: ${ledger.contract.bootstrapLowR.toFixed(2)}R … ${ledger.contract.bootstrapHighR.toFixed(2)}R. `
                          : ""}
                        {ledger.contract.note ??
                          "Every graded signal counts once per row; overlapping same-ticker entries (within 10 days) are one episode — the honest statistics sit at the effective n."}
                      </p>
                    </>
                  )}
                </div>

                <div>
                  <p className="mb-2 text-12 font-semibold uppercase tracking-wide text-term-subtle">
                    Win-rate by strategy (with the coin-flip noise band)
                  </p>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-160 border-collapse text-13">
                      <thead>
                        <tr className="border-b border-term-border text-left text-11 uppercase tracking-wide text-term-faint">
                          <th className="py-3 pr-3">Strategy</th>
                          <th className="py-3 pr-3 text-right">n</th>
                          <th className="py-3 pr-3">Basis</th>
                          <th className="py-3 pr-3 text-right">Win-rate</th>
                          <th className="py-3 pr-3 text-right">± coin noise</th>
                          <th className="py-3 pr-3 text-right">Avg realized</th>
                          <th className="py-3 pr-3 text-right">Avg excess</th>
                          <th className="py-3 pr-3 text-right">Avg MFE / MAE</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ledger.performance.map((p) => (
                          <tr key={p.strategy} className="border-b border-term-border/40">
                            <td className="py-3 pr-3 font-mono text-12 text-term-fg">{p.strategy}</td>
                            <td className="py-3 pr-3 text-right font-mono">{p.n}</td>
                            <td className="py-3 pr-3 text-term-faint">{p.basisWindow}</td>
                            <td className="py-3 pr-3 text-right font-mono font-semibold">
                              {p.winRatePct == null ? "—" : `${p.winRatePct.toFixed(1)}%`}
                            </td>
                            <td className="py-3 pr-3 text-right font-mono text-term-faint">
                              {p.coinNoisePct == null ? "—" : `±${p.coinNoisePct.toFixed(1)}pp`}
                            </td>
                            <td className={cn("py-3 pr-3 text-right font-mono", (p.avgRealizedPct ?? 0) > 0 ? "text-emerald-600 dark:text-emerald-400" : (p.avgRealizedPct ?? 0) < 0 ? "text-rose-600 dark:text-rose-400" : "text-term-faint")}>
                              {p.avgRealizedPct == null ? "—" : `${p.avgRealizedPct > 0 ? "+" : ""}${p.avgRealizedPct.toFixed(1)}%`}
                            </td>
                            <td className={cn("py-3 pr-3 text-right font-mono", (p.avgExcessPct ?? 0) > 0 ? "text-emerald-600 dark:text-emerald-400" : (p.avgExcessPct ?? 0) < 0 ? "text-rose-600 dark:text-rose-400" : "text-term-faint")}>
                              {p.avgExcessPct == null ? "—" : `${p.avgExcessPct > 0 ? "+" : ""}${p.avgExcessPct.toFixed(1)}%`}
                            </td>
                            <td className="py-3 pr-3 text-right font-mono text-term-faint">
                              {p.avgMfePct == null ? "—" : `+${p.avgMfePct.toFixed(1)}`} / {p.avgMaePct == null ? "—" : p.avgMaePct.toFixed(1)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-2 text-12 leading-snug text-term-faint">
                    A win-rate inside its ± coin band is statistically indistinguishable from a coin flip — the band is the
                    honesty line the prediction scoreboard uses, applied to signals here for the first time.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="mb-2 text-12 font-semibold uppercase tracking-wide text-term-subtle">By market regime at generation</p>
                    {ledger.byRegime.length === 0 ? (
                      <p className="text-12 text-term-faint">No regime-labelled records yet.</p>
                    ) : (
                      <ul className="space-y-1">
                        {ledger.byRegime.map((r) => (
                          <li key={r.regime} className="flex items-center justify-between rounded-md border border-term-border/50 px-3 py-1">
                            <span className="font-mono text-12 text-term-fg">{r.regime}</span>
                            <span className="text-12 text-term-faint">
                              n {r.n} · <span className="font-mono font-semibold text-term-fg">{r.winRatePct == null ? "—" : `${r.winRatePct.toFixed(0)}%`}</span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div>
                    <p className="mb-2 text-12 font-semibold uppercase tracking-wide text-term-subtle">Confidence calibration (does HIGH mean better?)</p>
                    {ledger.confidence.length === 0 ? (
                      <p className="text-12 text-term-faint">No confidence-labelled records yet.</p>
                    ) : (
                      <ul className="space-y-1">
                        {ledger.confidence.map((c) => (
                          <li key={c.bucket} className="flex items-center justify-between rounded-md border border-term-border/50 px-3 py-1">
                            <span className="font-mono text-12 text-term-fg">{c.bucket}</span>
                            <span className="text-12 text-term-faint">
                              n {c.n} · <span className="font-mono font-semibold text-term-fg">{c.hitRatePct == null ? "—" : `${c.hitRatePct.toFixed(0)}%`}</span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-12 font-semibold uppercase tracking-wide text-term-subtle">Recent records (newest first)</p>
                    <ExportButton
                      kind="excel"
                      label="EXCEL"
                      title="Export the recent ledger records to Excel"
                      run={async () =>
                        exportTableExcel({
                          filename: "sankalp-signal-ledger",
                          sheetName: "Signal Ledger",
                          headers: ["Date", "Kind", "Strategy", "Ticker", "Read", "Entry", "Stop", "Target", "Confidence", "Contract", "Contract R", "Graded windows"],
                          rows: ledger.recent.map((r) => [
                            r.generatedAtKey,
                            r.kind,
                            r.strategy,
                            r.ticker,
                            r.verdict,
                            r.entryP ?? null,
                            r.stopP ?? null,
                            r.targetP ?? null,
                            r.confidence ?? "",
                            r.contractResult ?? "",
                            r.contractRMultiple ?? null,
                            r.outcomes.length === 0
                              ? "pending"
                              : r.outcomes
                                  .map((o) => `${o.windowKey}m ${o.realizedPct == null ? "?" : o.realizedPct.toFixed(1)}%${o.excessVsTriPct != null ? ` (ex ${o.excessVsTriPct.toFixed(1)}%)` : ""}`)
                                  .join(" · "),
                          ]),
                        })
                      }
                      message={(r) => `Excel exported — ${r.rows ?? ledger.recent.length} ledger records`}
                    />
                  </div>
                  <div className="max-h-96 overflow-auto rounded-md border border-term-border/60 scrollbar">
                    <table className="w-full min-w-180 border-collapse text-13">
                      <thead className="sticky top-0 bg-term-surface">
                        <tr className="border-b border-term-border text-left text-11 uppercase tracking-wide text-term-faint">
                          <th className="py-3 pl-3 pr-3">Date</th>
                          <th className="py-3 pr-3">Kind</th>
                          <th className="py-3 pr-3">Ticker</th>
                          <th className="py-3 pr-3">Read</th>
                          <th className="py-3 pr-3 text-right">Levels (E/S/T)</th>
                          <th className="py-3 pr-3">Contract</th>
                          <th className="py-3 pr-3">Graded</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ledger.recent.map((r) => (
                          <tr key={r.id} className="border-b border-term-border/40 align-top">
                            <td className="py-3 pl-3 pr-3 font-mono text-12 text-term-faint">{r.generatedAtKey}</td>
                            <td className="py-3 pr-3">
                              <Badge className={r.kind === "SWING" ? "border-teal-500/40 bg-teal-500/10 text-teal-700 dark:text-teal-300" : r.kind === "PAIR" ? "border-violet-500/40 bg-violet-500/10 text-violet-700 dark:text-violet-300" : undefined}>{r.kind}</Badge>
                            </td>
                            <td className="py-3 pr-3">
                              <button
                                type="button"
                                onClick={() => onOpenTicker(r.ticker)}
                                className="font-mono font-semibold text-term-fg underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                              >
                                {r.ticker}
                              </button>
                            </td>
                            <td className="max-w-55 py-3 pr-3 text-term-fg">{r.verdict}</td>
                            <td className="py-3 pr-3 text-right font-mono text-12 text-term-faint">
                              {r.entryP == null && r.stopP == null && r.targetP == null ? "—" : `${r.entryP?.toFixed(1) ?? "—"}/${r.stopP?.toFixed(1) ?? "—"}/${r.targetP?.toFixed(1) ?? "—"}`}
                            </td>
                            <td className="py-3 pr-3 font-mono text-12">
                              {r.contractResult == null ? (
                                <span className="text-term-faint">{r.entryP == null ? "no levels" : "open"}</span>
                              ) : (
                                <span
                                  className={cn(
                                    "font-semibold",
                                    r.contractResult === "TARGET"
                                      ? "text-emerald-600 dark:text-emerald-400"
                                      : r.contractResult === "STOP"
                                        ? "text-rose-600 dark:text-rose-400"
                                        : "text-amber-600 dark:text-amber-400",
                                  )}
                                  title="The published geometry graded on a close-through basis (target +2R before stop −1R within 8 sessions)"
                                >
                                  {r.contractResult}
                                  {r.contractRMultiple != null && <span className="text-term-faint"> {r.contractRMultiple > 0 ? "+" : ""}{r.contractRMultiple.toFixed(2)}R</span>}
                                </span>
                              )}
                            </td>
                            <td className="py-3 pr-3 font-mono text-12">
                              {r.outcomes.length === 0 ? (
                                <span className="text-term-faint">pending</span>
                              ) : (
                                r.outcomes.map((o) => (
                                  <span key={o.windowKey} className={cn("mr-2", (o.realizedPct ?? 0) > 0 ? "text-emerald-600 dark:text-emerald-400" : (o.realizedPct ?? 0) < 0 ? "text-rose-600 dark:text-rose-400" : "text-term-faint")}>
                                    {o.windowKey}m {o.realizedPct == null ? "?" : `${o.realizedPct > 0 ? "+" : ""}${o.realizedPct.toFixed(1)}%`}
                                    {o.excessVsTriPct != null ? <span className="text-term-faint"> ex {o.excessVsTriPct > 0 ? "+" : ""}{o.excessVsTriPct.toFixed(1)}</span> : null}
                                  </span>
                                ))
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </SectionCard>
        </TabsContent>
      </Tabs>
    </div>
  );
}
