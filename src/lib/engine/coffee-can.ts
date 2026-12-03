import type {
  YearlyFinancials,
  CompanyProfile,
  CoffeeCanResult,
  CoffeeCanYearResult,
  CoffeeCanStatus,
} from "./types";
import { capitalEmployed, roce, roe } from "./metrics";
import { avg2, cagr, mean, median, prevAdjacent, yoyGrowth } from "./math";

export const COFFEE_CAN_GROWTH_THRESHOLD = 10;
export const COFFEE_CAN_RETURN_THRESHOLD = 15;

export const COFFEE_CAN_LOAN_GROWTH_THRESHOLD = 15;

export function coffeeCanTest(
  profile: CompanyProfile,
  financials: YearlyFinancials[]
): CoffeeCanResult {
  const financial = profile.companyType === "financial";
  const years: CoffeeCanYearResult[] = [];
  let tested = 0;
  let passed = 0;
  let failed = 0;
  let missing = 0;

  const window = financials.slice(-11);

  for (let i = 0; i < window.length; i++) {
    const fy = window[i];

    const globalIdx = financials.length - window.length + i;
    const prev = prevAdjacent(financials, globalIdx);
    const isGapYear = prev === undefined && i > 0;
    const isResult: CoffeeCanYearResult = {
      fiscalYear: fy.fiscalYear,
      year: fy.year,
      revenue: fy.revenue ?? null,
      revenueGrowthPct: null,
      rocePct: null,
      capitalEmployed: null,
      growthPass: null,
      rocePass: null,
      overallPass: null,
      note: undefined,
    };

    const growth = prev
      ? financial
        ? yoyGrowth(prev.loanBook ?? null, fy.loanBook ?? null)
        : yoyGrowth(prev.revenue ?? null, fy.revenue ?? null)
      : null;
    if (growth !== null) {

      isResult.revenueGrowthPct = growth;
      isResult.growthPass = financial
        ? growth >= COFFEE_CAN_LOAN_GROWTH_THRESHOLD
        : growth >= COFFEE_CAN_GROWTH_THRESHOLD;
    } else if (isGapYear) {
      isResult.note = "Prior fiscal year missing (record gap) — YoY growth not assessable";
    } else if (!prev) {
      isResult.note = "First year of data — no prior-year base";
    } else if (financial) {
      isResult.note = "Loan book not available (this year or prior year) — the lender growth leg abstains, never a revenue fallback";
    } else {
      isResult.note = "Revenue not available (this year or prior year)";
    }

    let returnMetric: number | null;
    if (financial) {
      returnMetric = roe(fy, prev);
      isResult.capitalEmployed = fy.equity ?? null;
    } else {
      returnMetric = roce(fy, prev);
      isResult.capitalEmployed = avg2(prev ? capitalEmployed(prev) : null, capitalEmployed(fy));
    }
    if (returnMetric !== null) {
      isResult.rocePct = returnMetric;
      isResult.rocePass = returnMetric >= COFFEE_CAN_RETURN_THRESHOLD;
    }

    if (isResult.growthPass !== null && isResult.rocePass !== null) {
      tested++;
      isResult.overallPass = isResult.growthPass && isResult.rocePass;
      if (isResult.overallPass) passed++;
      else failed++;
    } else {
      missing++;
    }

    years.push(isResult);
  }

  const status: CoffeeCanStatus =
    tested < 5
      ? "INSUFFICIENT DATA"
      : passed === tested && tested >= 10
        ? "COFFEE CAN PASS"
        : passed >= 7
          ? "NEAR PASS"
          : "FAIL";

  const loanBookNeverReported = financial && !financials.some((f) => (f.loanBook ?? null) !== null);

  const returnMetricName: "ROCE" | "ROE" = financial ? "ROE" : "ROCE";
  const roceValues = years.map((y) => y.rocePct ?? null).filter((v): v is number => v !== null);
  const growthValues = years.map((y) => y.revenueGrowthPct ?? null).filter((v): v is number => v !== null);
  const revs = financials.map((f) => f.revenue ?? null);
  const firstRev = revs.find((v) => v !== null) ?? null;
  const lastRev = [...revs].reverse().find((v) => v !== null) ?? null;
  const firstRevYear = financials.find((f) => (f.revenue ?? null) !== null)?.year;
  const lastRevYear = [...financials].reverse().find((f) => (f.revenue ?? null) !== null)?.year;
  const revenueCagr10y =
    firstRev !== null && lastRev !== null && firstRevYear !== undefined && lastRevYear !== undefined && lastRevYear > firstRevYear
      ? cagr(firstRev, lastRev, lastRevYear - firstRevYear)
      : null;
  const medianOf = (arr: number[]): number | null => median(arr);
  const stats: CoffeeCanResult["stats"] = {
    revenueCagr10y,
    averageRoce: mean(roceValues),
    medianRoce: medianOf(roceValues),
    minimumRoce: roceValues.length ? Math.min(...roceValues) : null,
    maximumRoce: roceValues.length ? Math.max(...roceValues) : null,
    minimumRevenueGrowthPct: growthValues.length ? Math.min(...growthValues) : null,
    returnMetricName,
  };

  const summary = (() => {
    switch (status) {
      case "COFFEE CAN PASS":
        return financial
          ? `Passed all ${tested} testable years — loan-book growth ≥ 15% AND ROE ≥ 15% in every single year (the book's lender variant). This is the classic Coffee Can profile.`
          : `Passed all ${tested} testable years — revenue growth ≥ 10% AND ROCE ≥ 15% in every single year. This is the classic Coffee Can profile.`;
      case "NEAR PASS":
        return `Passed ${passed} of ${tested} testable years (${failed} failed${missing ? `, ${missing} not testable` : ""}). Strong long-term record that narrowly misses the strict 10-of-10 bar — check WHICH years failed and why.`;
      case "FAIL":
        return financial
          ? `Passed only ${passed} of ${tested} testable years. The year-by-year record does not meet the lender Coffee Can discipline of consistent 15%+ loan-book growth with 15%+ ROE.`
          : `Passed only ${passed} of ${tested} testable years. The year-by-year record does not meet the Coffee Can discipline of consistent double-digit growth with 15%+ returns on capital.`;
      case "INSUFFICIENT DATA":
        if (loanBookNeverReported)
          return `Loan book not reported in the stored financials — the lender twin filter's growth leg (loan-book growth ≥ 15% per year) is a data gap, so no verdict is issued. The engine never falls back to revenue growth for a lender.`;
        return `Only ${tested} year(s) testable from available data — a 10-year record is required for the Coffee Can test. Short-history or data-gap case: treat any conclusion as provisional.`;
    }
  })();

  return {
    status,
    yearsTested: tested,
    yearsPassed: passed,
    yearsFailed: failed,
    yearsMissing: missing,
    strictYearByYear: true,
    revenueGrowthThresholdPct: COFFEE_CAN_GROWTH_THRESHOLD,
    roceThresholdPct: COFFEE_CAN_RETURN_THRESHOLD,
    years,
    summary,
    stats,
    methodology: `Each of the last 10 fiscal years is tested independently. Industrial companies: YoY revenue growth ≥ ${COFFEE_CAN_GROWTH_THRESHOLD}% AND ROCE ≥ ${COFFEE_CAN_RETURN_THRESHOLD}% (average of opening and closing capital). Banks/NBFCs — the book's financial variant: YoY LOAN-BOOK growth ≥ ${COFFEE_CAN_LOAN_GROWTH_THRESHOLD}% AND ROE ≥ ${COFFEE_CAN_RETURN_THRESHOLD}% every year ('ROE of 15 per cent and loan book growth of 15 per cent every year', Coffee Can Investing pp. 49, 221); the loan-growth leg REPLACES the revenue leg, and a lender that does not report its loan book abstains (INSUFFICIENT DATA) — never a revenue fallback. 10-year averages are deliberately NOT used. A year is only testable when both inputs are available.`,
  };
}
