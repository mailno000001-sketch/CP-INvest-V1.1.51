import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { recommendBestFunds, type FundRecommendCandidate } from "@/lib/engine/fund-recommend";
import type { MfInvestorRiskMetrics } from "@/lib/engine/mf-investor-scores";

export const dynamic = "force-dynamic";

interface StoredAnalysis {
  investorScores?: { combinedScore?: number | null; rows?: Array<{ id: string; score: number | null }> } | null;
  riskMetrics?: (MfInvestorRiskMetrics & { maxDrawdownPct?: number | null; monthsUnderwater?: number | null }) | null;
  holdingsQuality?: { analysedCount?: number | null; weightedIi?: number | null; weightedCompounder?: number | null; weightedGrowth?: number | null } | null;
  pillars?: Array<{ label: string; score: number | null; max: number }> | null;
  prediction?: { label?: string | null } | null;
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const perCategory = Math.min(5, Math.max(1, Number(url.searchParams.get("perCategory") ?? 3) || 3));
    const overallCount = Math.min(10, Math.max(3, Number(url.searchParams.get("overall") ?? 6) || 6));

    const funds = await db.mutualFund.findMany({
      where: { tier: "deep" },
      select: {
        id: true,
        schemeName: true,
        fundHouse: true,
        category: true,
        aumCr: true,
        expenseRatioPct: true,
        return1yPct: true,
        return3yCagrPct: true,
        return5yCagrPct: true,
        returnSiP5yXirrPct: true,
        riskLevel: true,
        inceptionDateKey: true,
        fundScore: true,
        analysisJson: true,
        holdings: { select: { weightPct: true } },
      },
      orderBy: { fundScore: "desc" },
      take: 400,
    });

    const candidates: FundRecommendCandidate[] = funds.map((f) => {
      let analysis: StoredAnalysis | null = null;
      try {
        analysis = f.analysisJson ? (JSON.parse(f.analysisJson) as StoredAnalysis) : null;
      } catch {
        analysis = null;
      }
      const rows = analysis?.investorScores?.rows ?? [];
      return {
        id: f.id,
        schemeName: f.schemeName,
        fundHouse: f.fundHouse,
        category: f.category,
        aumCr: f.aumCr,
        expenseRatioPct: f.expenseRatioPct,
        return1yPct: f.return1yPct,
        return3yCagrPct: f.return3yCagrPct,
        return5yCagrPct: f.return5yCagrPct,
        riskLevel: f.riskLevel,
        inceptionDateKey: f.inceptionDateKey,
        fundScore: f.fundScore,
        masterConsensus: analysis?.investorScores?.combinedScore ?? null,
        halanScore: rows.find((r) => r.id === "monika-halan")?.score ?? null,
        riskMetrics: analysis?.riskMetrics
          ? {
              volPct: analysis.riskMetrics.volPct ?? null,
              sharpe: analysis.riskMetrics.sharpe ?? null,
              sortino: analysis.riskMetrics.sortino ?? null,
              betaPct: analysis.riskMetrics.betaPct ?? null,
              alphaPct: analysis.riskMetrics.alphaPct ?? null,
              maxDrawdownPct: analysis.riskMetrics.maxDrawdownPct ?? null,
              monthsUnderwater: analysis.riskMetrics.monthsUnderwater ?? null,
            }
          : null,
        holdingsCount: f.holdings?.length ?? null,
        pillars: Array.isArray(analysis?.pillars)
          ? analysis.pillars
              .filter((p) => p && typeof p.label === "string")
              .map((p) => ({ label: p.label, score: typeof p.score === "number" ? p.score : null, max: typeof p.max === "number" ? p.max : 25 }))
          : null,
        holdingsQuality: analysis?.holdingsQuality ?? null,
        outlookLabel: analysis?.prediction?.label ?? null,
        sipXirr5yPct: f.returnSiP5yXirrPct ?? null,
      };
    });

    const result = recommendBestFunds(candidates, { perCategory, overallCount });

    return NextResponse.json({
      ok: true,
      fundsEvaluated: candidates.length,
      ...result,
    });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message?.slice(0, 200) ?? "best-funds failed" }, { status: 500 });
  }
}
