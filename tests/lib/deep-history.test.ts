import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";

await import("../../src/lib/db");
await import("../../src/lib/market-data/cache");
const realUniverse = await import("../../src/lib/market-data/universe");
const realAutoFetch = await import("../../src/lib/auto-fetch-control");

interface FyRow {
  companyId: string;
  fiscalYear: string;
  year: number;
  revenue: number | null;
  pat: number | null;
  eps: number | null;
  cfo: number | null;
  capex: number | null;
  fcf: number | null;
  shares: number | null;
  sourceRef: string;
}

interface CompanyRow {
  id: string;
  ticker: string;
  dataProvenance: Record<string, unknown> | null;
  financials: Array<{ year: number; sourceRef: string }>;
}

const companies: CompanyRow[] = [];
const fyRows: FyRow[] = [];
const companyUpdates: Array<{ id: string; data: Record<string, unknown> }> = [];

let yahooJson: unknown = null;
let yahooOk = true;
let yahooStatus = 200;

const yahooSymbols: Record<string, string | null> = {};

const fakeDb = {
  company: {
    findUnique: async ({ where }: { where: { ticker: string } }) => {
      const c = companies.find((x) => x.ticker === where.ticker);
      return c ? { ...c, financials: c.financials.map((f) => ({ ...f })) } : null;
    },
    update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
      companyUpdates.push({ id: where.id, data });
      const c = companies.find((x) => x.id === where.id);
      if (c) Object.assign(c, { dataProvenance: (data as { dataProvenance?: Record<string, unknown> }).dataProvenance });
      return { ...c } as unknown as CompanyRow;
    },
  },
  financialYear: {
    createMany: async ({ data }: { data: Array<Record<string, unknown>> }) => {
      const rows = data.map((d) => d as unknown as FyRow);
      fyRows.push(...rows);
      return rows.length;
    },
    create: async ({ data }: { data: Record<string, unknown> }) => {
      const row = data as unknown as FyRow;
      fyRows.push(row);
      return row;
    },
  },
};

mock.module("@/lib/db", () => ({ db: fakeDb }));

mock.module(require.resolve("@/lib/db"), () => ({ db: fakeDb }));

mock.module("@/lib/market-data/universe", () => ({
  ...realUniverse,
  ensureUniverse: async () => {},
  resolveYahooSymbol: async (ticker: string): Promise<{ yahooSymbol: string; exchange: "NSE" | "BSE" }> => {
    const t = ticker.trim().toUpperCase().replace(/\.(NS|BO)$/i, "");
    const sym = yahooSymbols[t];
    if (sym === null || sym === undefined) throw new Error("no yahoo symbol for " + t);
    return { yahooSymbol: sym, exchange: "NSE" };
  },
}));

const realFetch = globalThis.fetch;
globalThis.fetch = (async (url: string | URL | Request, _init?: RequestInit) => {
  const u = String(url);
  if (u.startsWith("https://fc.yahoo.com") || u.startsWith("https://finance.yahoo.com")) {

    return new Response("", { status: 404, headers: { "Set-Cookie": "A1S=dh-test; Path=/; Domain=.yahoo.com" } });
  }
  if (u.includes("/v1/test/getcrumb")) {
    return new Response("testcrumb", { status: 200 });
  }
  if (u.includes("/ws/fundamentals-timeseries/")) {
    if (!yahooOk) throw new Error("network down");
    return new Response(yahooJson == null ? "null" : JSON.stringify(yahooJson), {
      status: yahooStatus,
      headers: { "content-type": "application/json" },
    });
  }
  throw new Error("[deep-history-test] unexpected fetch: " + u);
}) as typeof fetch;
afterAll(() => {
  globalThis.fetch = realFetch;
});
mock.module("@/lib/auto-fetch-control", () => ({
  ...realAutoFetch,
  autoFetchEnabled: async () => true,
}));

const DH_PATH = require.resolve("../../src/lib/market-data/deep-history");
const { extractDeepHistory, extendCompanyHistoryFromYahoo, extendBatch } = (await import(
  DH_PATH + "?iso=deep-history-test"
)) as typeof import("../../src/lib/market-data/deep-history");
type DeepHistoryYear = import("../../src/lib/market-data/deep-history").DeepHistoryYear;

const CRORE = 1e7;

function deepJson(years: Array<Partial<DeepHistoryYear>>): unknown {
  const mk = (type: string, field: keyof DeepHistoryYear, perShare = false) => ({
    symbol: "TEST.NS",
    type,
    data: years
      .filter((y) => y[field] != null)
      .map((y) => ({
        asOfDate: `${y.year}-03-31`,
        periodType: "12M",
        currencyCode: "INR",
        reportedValue: { raw: perShare ? (y[field] as number) : (y[field] as number) * CRORE },
      })),
  });
  return {
    timeseries: {
      result: {
        financialFundamentals: [
          mk("annualTotalRevenue", "revenue"),
          mk("annualNetIncome", "pat"),
          mk("annualDilutedEPS", "eps", true),
          mk("annualOperatingCashFlow", "cfo"),
          mk("annualCapitalExpenditure", "capex"),
          mk("annualFreeCashFlow", "fcf"),
          mk("annualTotalAssets", "totalAssets"),
          mk("annualTotalStockholdersEquity", "equity"),
        ],
      },
    },
  };
}

beforeEach(() => {

  companies.length = 0;
  fyRows.length = 0;
  companyUpdates.length = 0;
  (globalThis as unknown as { __yahooCrumbSession?: unknown }).__yahooCrumbSession = undefined;
  yahooJson = null;
  yahooOk = true;
  yahooStatus = 200;
  for (const k of Object.keys(yahooSymbols)) delete yahooSymbols[k];
  const G = globalThis as typeof globalThis & { __ccDeepHistory?: { inFlight: unknown; attempted: Set<string> } };
  if (G.__ccDeepHistory) {
    G.__ccDeepHistory.inFlight = null;
    G.__ccDeepHistory.attempted = new Set();
  }
});

describe("extractDeepHistory — Yahoo fundamentals-timeseries parsing (pure)", () => {
  test("live shape (financialFundamentals[]): INR → ₹ crore, EPS stays ₹, capex absolute, years ascending", () => {
    const out = extractDeepHistory(
      deepJson([
        { year: 2015, revenue: 1200, pat: 90, eps: 12.5, cfo: 200, capex: -80, fcf: 120 },
        { year: 2010, revenue: 800, pat: 60, eps: 9 },
      ]),
    );
    expect(out.length).toBe(2);
    expect(out[0].year).toBe(2010);
    expect(out[0].revenue).toBeCloseTo(800, 6);
    expect(out[0].pat).toBeCloseTo(60, 6);
    expect(out[0].eps).toBeCloseTo(9, 6);
    expect(out[1].year).toBe(2015);
    expect(out[1].cfo).toBeCloseTo(200, 6);
    expect(out[1].capex).toBeCloseTo(80, 6);
    expect(out[1].fcf).toBeCloseTo(120, 6);
  });

  test("array-result shape ({type, data[]}) parses identically", () => {
    const out = extractDeepHistory({
      timeseries: {
        result: [
          {
            type: "annualTotalRevenue",
            annualTotalRevenue: [{ asOfDate: "2009-03-31", periodType: "12M", currencyCode: "INR", reportedValue: { raw: 500 * CRORE } }],
          },
        ],
      },
    });
    expect(out.length).toBe(1);
    expect(out[0].year).toBe(2009);
    expect(out[0].revenue).toBeCloseTo(500, 6);
  });

  test("raw INR values are converted to ₹ crore exactly", () => {
    const out = extractDeepHistory({
      timeseries: {
        result: {
          financialFundamentals: [
            {
              type: "annualTotalRevenue",
              data: [{ asOfDate: "2012-03-31", periodType: "12M", currencyCode: "INR", reportedValue: { raw: 123_456_000_000 } }],
            },
          ],
        },
      },
    });
    expect(out[0].revenue).toBeCloseTo(12345.6, 6);
  });

  test("quarterly points (periodType 3M / 6M) are skipped — annual series only", () => {
    const out = extractDeepHistory({
      timeseries: {
        result: {
          financialFundamentals: [
            {
              type: "annualTotalRevenue",
              data: [
                { asOfDate: "2011-06-30", periodType: "3M", currencyCode: "INR", reportedValue: { raw: 1 } },
                { asOfDate: "2011-03-31", periodType: "12M", currencyCode: "INR", reportedValue: { raw: 2 } },
              ],
            },
          ],
        },
      },
    });
    expect(out.length).toBe(1);
    expect(out[0].revenue).toBeCloseTo(2 / CRORE, 9);
  });

  test("non-INR points are skipped — never converted, never mixed", () => {
    const out = extractDeepHistory({
      timeseries: {
        result: {
          financialFundamentals: [
            {
              type: "annualTotalRevenue",
              data: [
                { asOfDate: "2011-03-31", periodType: "12M", currencyCode: "USD", reportedValue: { raw: 99 } },
                { asOfDate: "2011-03-31", periodType: "12M", currencyCode: "INR", reportedValue: { raw: 98 } },
              ],
            },
          ],
        },
      },
    });
    expect(out.length).toBe(1);
    expect(out[0].revenue).toBeCloseTo(98 / CRORE, 9);
  });

  test("junk years (< 1995, e.g. Yahoo's 1900/1969 rows) are dropped", () => {
    const out = extractDeepHistory({
      timeseries: {
        result: {
          financialFundamentals: [
            {
              type: "annualTotalRevenue",
              data: [
                { asOfDate: "1900-12-31", periodType: "12M", currencyCode: "INR", reportedValue: { raw: 1 } },
                { asOfDate: "1969-12-31", periodType: "12M", currencyCode: "INR", reportedValue: { raw: 1 } },
                { asOfDate: "2001-03-31", periodType: "12M", currencyCode: "INR", reportedValue: { raw: 1 } },
              ],
            },
          ],
        },
      },
    });
    expect(out.length).toBe(1);
    expect(out[0].year).toBe(2001);
  });

  test("a year carrying ONLY an EPS point is dropped — not a usable FY row", () => {
    const out = extractDeepHistory({
      timeseries: {
        result: {
          financialFundamentals: [
            { type: "annualTotalRevenue", data: [{ asOfDate: "2010-03-31", periodType: "12M", currencyCode: "INR", reportedValue: { raw: 1 } }] },
            { type: "annualDilutedEPS", data: [{ asOfDate: "2005-03-31", periodType: "12M", currencyCode: "INR", reportedValue: { raw: 3.2 } }] },
          ],
        },
      },
    });
    expect(out.length).toBe(1);
    expect(out[0].year).toBe(2010);
    expect(out[0].eps).toBeNull();
  });

  test("garbage inputs → [] (never throws)", () => {
    expect(extractDeepHistory(null)).toEqual([]);
    expect(extractDeepHistory(42)).toEqual([]);
    expect(extractDeepHistory({})).toEqual([]);
    expect(extractDeepHistory({ timeseries: { result: null } }).length).toBe(0);
    expect(extractDeepHistory({ timeseries: { result: { financialFundamentals: null } } }).length).toBe(0);
  });
});

describe("extendCompanyHistoryFromYahoo — create-only extension", () => {
  test("missing years are inserted; existing years are NEVER touched (screener stays primary)", async () => {
    companies.push({
      id: "c1",
      ticker: "TESTCO",
      dataProvenance: { source: "screener.in", methodology: "Imported FY2015–FY2026 via screener." },
      financials: [
        { year: 2015, sourceRef: "screener" },
        { year: 2016, sourceRef: "screener" },
      ],
    });
    yahooSymbols.TESTCO = "TESTCO.NS";
    yahooJson = deepJson([
      { year: 2015, revenue: 100 },
      { year: 2012, revenue: 40, pat: 5 },
      { year: 2013, revenue: 50, pat: 6 },
    ]);

    const r = await extendCompanyHistoryFromYahoo("TESTCO");
    expect(r.ok).toBe(true);
    expect(r.addedYears).toEqual([2012, 2013]);
    expect(r.yahooYears).toBe(3);
    expect(r.firstYear).toBe(2012);
    expect(r.lastYear).toBe(2015);

    expect(fyRows.length).toBe(2);
    expect(fyRows.map((f) => f.year)).toEqual([2012, 2013]);

    expect(fyRows.some((f) => f.year === 2015)).toBe(false);

    expect(fyRows.every((f) => f.sourceRef.startsWith("Yahoo Finance fundamentals-timeseries"))).toBe(true);

    expect(companyUpdates.length).toBe(1);
    const prov = (companyUpdates[0].data.dataProvenance ?? {}) as Record<string, unknown>;
    const methodology = String(prov.methodology ?? "");
    expect(methodology).toContain("screener");
    expect(methodology).toContain("Deep financial history extended");
    expect((prov.deepHistory as { addedYears: number[] }).addedYears).toEqual([2012, 2013]);
  });

  test("shares derived pat/eps and fcf derived cfo−capex when Yahoo serves no shares/fcf", async () => {
    companies.push({ id: "c2", ticker: "DERIVE", dataProvenance: null, financials: [] });
    yahooSymbols.DERIVE = "DERIVE.NS";
    yahooJson = deepJson([{ year: 2010, revenue: 100, pat: 10, eps: 2, cfo: 30, capex: 10 }]);

    const r = await extendCompanyHistoryFromYahoo("DERIVE");
    expect(r.ok).toBe(true);
    expect(r.addedYears).toEqual([2010]);
    expect(fyRows[0].shares).toBeCloseTo(5, 6);
    expect(fyRows[0].fcf).toBeCloseTo(20, 6);
  });

  test("all served years already stored → zero inserts, honest fast-path note", async () => {
    companies.push({ id: "c3", ticker: "FRESH", dataProvenance: null, financials: [{ year: 2016, sourceRef: "screener" }] });
    yahooSymbols.FRESH = "FRESH.NS";
    yahooJson = deepJson([{ year: 2016, revenue: 100 }]);

    const r = await extendCompanyHistoryFromYahoo("FRESH");
    expect(r.ok).toBe(true);
    expect(r.addedYears).toEqual([]);
    expect(fyRows.length).toBe(0);
    expect(r.note).toContain("already stored");
  });

  test("no Company row → honest ok:false, nothing written", async () => {
    yahooSymbols.UNKNOWNCO = "UNKNOWNCO.NS";
    const r = await extendCompanyHistoryFromYahoo("UNKNOWNCO");
    expect(r.ok).toBe(false);
    expect(r.note).toContain("no Company row");
    expect(fyRows.length).toBe(0);
  });

  test("no Yahoo symbol → honest ok:false, nothing written", async () => {
    companies.push({ id: "c4", ticker: "NOSYM", dataProvenance: null, financials: [] });
    yahooSymbols.NOSYM = null;
    const r = await extendCompanyHistoryFromYahoo("NOSYM");
    expect(r.ok).toBe(false);
    expect(r.note).toContain("no Yahoo symbol");
    expect(fyRows.length).toBe(0);
  });

  test("Yahoo serves no annual statements → honest ok:false", async () => {
    companies.push({ id: "c5", ticker: "NODATA", dataProvenance: null, financials: [] });
    yahooSymbols.NODATA = "NODATA.NS";
    yahooJson = { timeseries: { result: { financialFundamentals: [] } } };
    const r = await extendCompanyHistoryFromYahoo("NODATA");
    expect(r.ok).toBe(false);
    expect(r.note).toContain("no annual statements");
  });

  test("createMany failure falls back to per-row creates (duplicates silently skipped)", async () => {
    companies.push({ id: "c6", ticker: "FALLBK", dataProvenance: null, financials: [] });
    yahooSymbols.FALLBK = "FALLBK.NS";
    yahooJson = deepJson([
      { year: 2009, revenue: 10 },
      { year: 2010, revenue: 20 },
    ]);

    const origCreateMany = fakeDb.financialYear.createMany;
    (fakeDb.financialYear as { createMany: unknown }).createMany = async () => {
      throw new Error("bulk insert failed");
    };
    try {
      const r = await extendCompanyHistoryFromYahoo("FALLBK");
      expect(r.ok).toBe(true);
      expect(r.addedYears).toEqual([2009, 2010]);

      expect(fyRows.map((f) => f.year).sort()).toEqual([2009, 2010]);
    } finally {
      (fakeDb.financialYear as { createMany: unknown }).createMany = origCreateMany;
    }
  });
});

describe("v4.16.1 outage semantics — a transient failure never parks a ticker", () => {
  const attemptedSet = (): Set<string> => {

    const G = globalThis as typeof globalThis & {
      __ccDeepHistory?: {
        inFlight: Promise<unknown> | null;
        schedulerArmed: boolean;
        attempted: Set<string>;
        queue: unknown[];
        waiters: Array<(v: unknown) => void>;
      };
    };
    return (G.__ccDeepHistory ??= { inFlight: null, schedulerArmed: false, attempted: new Set(), queue: [], waiters: [] }).attempted;
  };

  test("HTTP 429 outage → ok:false + transient:true, and extendBatch does NOT mark attempted (retries later)", async () => {
    companies.push({ id: "c-out", ticker: "OUTAGE", dataProvenance: null, financials: [] });
    yahooSymbols.OUTAGE = "OUTAGE.NS";
    yahooStatus = 429;
    const r = await extendCompanyHistoryFromYahoo("OUTAGE");
    expect(r.ok).toBe(false);
    expect(r.transient).toBe(true);
    expect(r.note ?? "").toMatch(/HTTP 429/);

    const res = await extendBatch(["OUTAGE"]);
    expect(res.results[0]?.transient).toBe(true);
    expect(attemptedSet().has("OUTAGE")).toBe(false);
  });

  test("genuine empty answer (HTTP 200, nothing served) → ok:false, NOT transient, extendBatch parks it", async () => {
    companies.push({ id: "c-empty", ticker: "EMPTYANS", dataProvenance: null, financials: [] });
    yahooSymbols.EMPTYANS = "EMPTYANS.NS";
    yahooJson = { timeseries: { result: [] } };
    yahooStatus = 200;
    const r = await extendCompanyHistoryFromYahoo("EMPTYANS");
    expect(r.ok).toBe(false);
    expect(r.transient).toBeUndefined();
    await extendBatch(["EMPTYANS"]);
    expect(attemptedSet().has("EMPTYANS")).toBe(true);
  });
});
