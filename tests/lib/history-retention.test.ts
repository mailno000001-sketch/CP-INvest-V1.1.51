import { beforeEach, describe, expect, mock, test } from "bun:test";

let flowRows: Array<{ dateKey: string; fiiNetCr: number | null }> = [];
let indicatorRows: Array<{ id: string; name: string; dateKey: string; value: number }> = [];
let historyRows: Array<{ id: string; ticker: string; framework: string; lastSeenKey: string }> = [];
let orderRows: Array<{ id: string; occurredAt: Date }> = [];
let sastRows: Array<{ id: string; occurredAt: Date }> = [];
let caRows: Array<{ id: string; occurredAt: Date }> = [];
let ipoRows: Array<{
  id: string;
  announcedDateKey: string | null;
  openDateKey: string | null;
  closeDateKey: string | null;
  allotmentDateKey: string | null;
  listingDateKey: string | null;
  createdAt: Date;
}> = [];

let pricePointRows: Array<{ ticker: string; dateKey: string; close: number }> = [];
const settings = new Map<string, string>();

function delByKey<T>(rows: T[], where: { dateKey?: { lt: string }; name?: string; lastSeenKey?: { lt: string } }): { count: number } {
  let doomed: T[] = [];
  if (where.dateKey) doomed = rows.filter((r) => (r as { dateKey: string }).dateKey < (where.dateKey as { lt: string }).lt);
  else if (where.lastSeenKey) doomed = rows.filter((r) => (r as { lastSeenKey: string }).lastSeenKey < (where.lastSeenKey as { lt: string }).lt);
  const dead = new Set(doomed);
  for (let i = rows.length - 1; i >= 0; i--) if (dead.has(rows[i])) rows.splice(i, 1);
  return { count: dead.size };
}

const fakeDb = {
  marketFlowDay: {
    count: async (args?: { where?: { dateKey?: { lt: string } } }) =>
      args?.where?.dateKey ? flowRows.filter((r) => r.dateKey < args.where!.dateKey!.lt).length : flowRows.length,
    findFirst: async () => (flowRows.length ? [...flowRows].sort((a, b) => (a.dateKey < b.dateKey ? -1 : 1))[0] : null),
    deleteMany: async ({ where }: { where: { dateKey: { lt: string } } }) => delByKey(flowRows, where),
  },
  marketIndicatorPoint: {
    count: async (args?: { where?: { name?: string; dateKey?: { lt: string } } }) => {
      let rows = args?.where?.name ? indicatorRows.filter((r) => r.name === args.where!.name) : indicatorRows;
      if (args?.where?.dateKey) rows = rows.filter((r) => r.dateKey < args.where!.dateKey!.lt);
      return rows.length;
    },
    findFirst: async (_args?: unknown) =>
      indicatorRows.length ? [...indicatorRows].sort((a, b) => (a.dateKey < b.dateKey ? -1 : 1))[0] : null,
    deleteMany: async ({ where }: { where: { name: string; dateKey: { lt: string } } }) => {
      const doomed = indicatorRows.filter((r) => r.name === where.name && r.dateKey < where.dateKey.lt);
      const dead = new Set(doomed);
      indicatorRows = indicatorRows.filter((r) => !dead.has(r));
      return { count: dead.size };
    },
  },
  surveillanceFlagHistory: {
    count: async (args?: { where?: { lastSeenKey?: { lt: string } } }) =>
      args?.where?.lastSeenKey
        ? historyRows.filter((r) => r.lastSeenKey < args.where!.lastSeenKey!.lt).length
        : historyRows.length,
    findFirst: async () =>
      historyRows.length ? [...historyRows].sort((a, b) => (a.lastSeenKey < b.lastSeenKey ? -1 : 1))[0] : null,
    deleteMany: async ({ where }: { where: { lastSeenKey: { lt: string } } }) => delByKey(historyRows, where),
  },
  orderWin: {
    count: async (args?: { where?: { occurredAt?: { lt: Date } } }) =>
      args?.where?.occurredAt ? orderRows.filter((r) => r.occurredAt < args.where!.occurredAt!.lt).length : orderRows.length,
    findFirst: async () => (orderRows.length ? [...orderRows].sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime())[0] : null),
    deleteMany: async ({ where }: { where: { occurredAt: { lt: Date } } }) => {
      const doomed = new Set(orderRows.filter((r) => r.occurredAt < where.occurredAt.lt));
      orderRows = orderRows.filter((r) => !doomed.has(r));
      return { count: doomed.size };
    },
  },
  sastTrade: {
    count: async (args?: { where?: { occurredAt?: { lt: Date } } }) =>
      args?.where?.occurredAt ? sastRows.filter((r) => r.occurredAt < args.where!.occurredAt!.lt).length : sastRows.length,
    findFirst: async () => (sastRows.length ? [...sastRows].sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime())[0] : null),
    deleteMany: async ({ where }: { where: { occurredAt: { lt: Date } } }) => {
      const doomed = new Set(sastRows.filter((r) => r.occurredAt < where.occurredAt.lt));
      sastRows = sastRows.filter((r) => !doomed.has(r));
      return { count: doomed.size };
    },
  },
  corporateActionRow: {
    count: async (args?: { where?: { occurredAt?: { lt: Date } } }) =>
      args?.where?.occurredAt ? caRows.filter((r) => r.occurredAt < args.where!.occurredAt!.lt).length : caRows.length,
    findFirst: async () => (caRows.length ? [...caRows].sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime())[0] : null),
    deleteMany: async ({ where }: { where: { occurredAt: { lt: Date } } }) => {
      const doomed = new Set(caRows.filter((r) => r.occurredAt < where.occurredAt.lt));
      caRows = caRows.filter((r) => !doomed.has(r));
      return { count: doomed.size };
    },
  },
  ipoEvent: {
    findMany: async () => ipoRows.map((r) => ({ ...r })),
    deleteMany: async ({ where }: { where: { id: { in: string[] } } }) => {
      const doomed = new Set(where.id.in);
      const before = ipoRows.length;
      ipoRows = ipoRows.filter((r) => !doomed.has(r.id));
      return { count: before - ipoRows.length };
    },
  },
  stockPricePoint: {
    count: async (args?: { where?: { dateKey?: { lt: string } } }) =>
      args?.where?.dateKey
        ? pricePointRows.filter((r) => r.dateKey < args.where!.dateKey!.lt).length
        : pricePointRows.length,
    findFirst: async () =>
      pricePointRows.length ? [...pricePointRows].sort((a, b) => (a.dateKey < b.dateKey ? -1 : 1))[0] : null,
    deleteMany: async ({ where }: { where: { dateKey: { lt: string } } }) => delByKey(pricePointRows, where),
  },
  appSetting: {
    findUnique: async ({ where }: { where: { key: string } }) =>
      settings.has(where.key) ? { key: where.key, value: settings.get(where.key) } : null,
    upsert: async ({ where, create }: { where: { key: string }; create: { key: string; value: string } }) => {
      settings.set(where.key, create.value);
      return { key: where.key, value: create.value };
    },
  },
};

mock.module("z-ai-web-dev-sdk", () => ({
  default: { create: async () => { throw new Error("SDK not used in this suite"); } },
}));
mock.module("@/lib/db", () => ({ db: fakeDb }));
mock.module(require.resolve("@/lib/db"), () => ({ db: fakeDb }));

const HR_PATH = require.resolve("../../src/lib/market-data/history-retention");
const HR_FRESH = HR_PATH + "?iso=history-retention-test";
if (require.cache[HR_PATH]) delete require.cache[HR_PATH];
const {
  RETENTION_TRACKERS,
  RETENTION_SETTING_PREFIX,
  getRetentionStats,
  deleteOldHistory,
} = (await import(HR_FRESH)) as typeof import("../../src/lib/market-data/history-retention");

const MI_PATH = require.resolve("../../src/lib/market-data/market-indicators");
const MI_FRESH = MI_PATH + "?iso=history-retention-test";
if (require.cache[MI_PATH]) delete require.cache[MI_PATH];
const { istDateKey: istKey } = (await import(MI_FRESH)) as typeof import("../../src/lib/market-data/market-indicators");

const daysAgoDate = (n: number) => new Date(Date.now() - n * 86_400_000);
const daysAgoKey = (n: number) => istKey(daysAgoDate(n));

beforeEach(() => {
  flowRows = [];
  indicatorRows = [];
  historyRows = [];
  orderRows = [];
  sastRows = [];
  caRows = [];
  ipoRows = [];
  pricePointRows = [];
  settings.clear();
});

describe("RETENTION_TRACKERS — the owner's eight, windows locked to the fetchers", () => {
  test("eight trackers in the owner's Part-1 order 16–22 (+ Task 19 price-history) with the ordered windows", () => {
    expect(RETENTION_TRACKERS.map((t) => t.id)).toEqual([
      "fii-dii",
      "gsec",
      "surveillance",
      "orders",
      "insider",
      "corporate-actions",
      "ipo",
      "price-history",
    ]);
    const byId = new Map(RETENTION_TRACKERS.map((t) => [t.id, t]));
    expect(byId.get("fii-dii")!.windowDays).toBe(365);
    expect(byId.get("gsec")!.windowDays).toBe(730);
    expect(byId.get("surveillance")!.windowDays).toBe(180);
    expect(byId.get("orders")!.windowDays).toBe(1095);

    expect(byId.get("insider")!.windowDays).toBe(1095);
    expect(byId.get("corporate-actions")!.windowDays).toBe(1095);
    expect(byId.get("ipo")!.windowDays).toBe(31);
    expect(byId.get("price-history")!.windowDays).toBe(1825);

    expect(byId.get("fii-dii")!.windowLabel).toBe("1 year");
    expect(byId.get("gsec")!.windowLabel).toBe("2 years");
    expect(byId.get("surveillance")!.windowLabel).toBe("6 months");
    expect(byId.get("orders")!.windowLabel).toBe("3 years");
    expect(byId.get("insider")!.windowLabel).toBe("3 years");
    expect(byId.get("corporate-actions")!.windowLabel).toBe("3 years");
    expect(byId.get("ipo")!.windowLabel).toBe("1 month");
    expect(byId.get("price-history")!.windowLabel).toBe("5 years");

    for (const t of RETENTION_TRACKERS) {
      expect(t.description.length).toBeGreaterThan(10);
      expect(t.deleteNote.length).toBeGreaterThan(10);
    }

    const phDelete = byId.get("price-history")!.deleteNote.toLowerCase();
    expect(phDelete).toContain("re-fetch");
    expect(phDelete).toContain("tracked observations");
    expect(phDelete).toContain("gone forever");

    expect(byId.get("price-history")!.label).toBe("Price history (daily closes + volume)");
  });

  test("each window EQUALS the fetcher module's exported constant (fetch depth = delete cutoff)", async () => {
    const { MARKET_FLOW_WINDOW_DAYS } = await import("../../src/lib/market-data/market-flow");
    const { GSEC_WINDOW_DAYS } = await import("../../src/lib/market-data/market-indicators");
    const { SURVEILLANCE_HISTORY_DAYS } = await import("../../src/lib/market-data/surveillance");
    const { ORDER_WINDOW_DAYS } = await import("../../src/lib/market-data/order-tracker");
    const { INSIDER_WINDOW_DAYS } = await import("../../src/lib/market-data/insider-tracker");
    const { CA_WINDOW_DAYS } = await import("../../src/lib/market-data/corporate-actions-tracker");
    const { IPO_WINDOW_DAYS } = await import("../../src/lib/market-data/ipo-tracker");
    const { PRICE_BACKFILL_WINDOW_DAYS } = await import("../../src/lib/market-data/price-backfill");
    const byId = new Map(RETENTION_TRACKERS.map((t) => [t.id, t.windowDays]));
    expect(byId.get("fii-dii")).toBe(MARKET_FLOW_WINDOW_DAYS);
    expect(byId.get("gsec")).toBe(GSEC_WINDOW_DAYS);
    expect(byId.get("surveillance")).toBe(SURVEILLANCE_HISTORY_DAYS);
    expect(byId.get("orders")).toBe(ORDER_WINDOW_DAYS);
    expect(byId.get("insider")).toBe(INSIDER_WINDOW_DAYS);
    expect(byId.get("corporate-actions")).toBe(CA_WINDOW_DAYS);
    expect(byId.get("ipo")).toBe(IPO_WINDOW_DAYS);
    expect(byId.get("price-history")).toBe(PRICE_BACKFILL_WINDOW_DAYS);
  });
});

describe("getRetentionStats", () => {
  test("per-tracker totals, older-than-window counts and oldest date", async () => {
    flowRows = [
      { dateKey: daysAgoKey(500), fiiNetCr: -100 },
      { dateKey: daysAgoKey(400), fiiNetCr: 200 },
      { dateKey: daysAgoKey(10), fiiNetCr: 300 },
      { dateKey: daysAgoKey(1), fiiNetCr: -50 },
    ];
    indicatorRows = [
      { id: "i1", name: "GSEC_10Y", dateKey: daysAgoKey(900), value: 7.5 },
      { id: "i2", name: "GSEC_10Y", dateKey: daysAgoKey(5), value: 7.2 },
      { id: "i3", name: "SOME_OTHER", dateKey: daysAgoKey(900), value: 1 },
    ];
    historyRows = [
      { id: "h1", ticker: "OLD", framework: "ASM", lastSeenKey: daysAgoKey(200) },
      { id: "h2", ticker: "NEW", framework: "GSM", lastSeenKey: daysAgoKey(3) },
    ];
    orderRows = [
      { id: "o1", occurredAt: daysAgoDate(1200) },
      { id: "o2", occurredAt: daysAgoDate(30) },
    ];
    sastRows = [
      { id: "s1", occurredAt: daysAgoDate(1200) },
      { id: "s2", occurredAt: daysAgoDate(100) },
    ];
    caRows = [
      { id: "c1", occurredAt: daysAgoDate(1200) },
      { id: "c2", occurredAt: daysAgoDate(60) },
    ];
    ipoRows = [

      { id: "p1", announcedDateKey: daysAgoKey(60), openDateKey: daysAgoKey(45), closeDateKey: daysAgoKey(40), allotmentDateKey: null, listingDateKey: null, createdAt: daysAgoDate(60) },

      { id: "p2", announcedDateKey: daysAgoKey(50), openDateKey: null, closeDateKey: null, allotmentDateKey: null, listingDateKey: daysAgoKey(5), createdAt: daysAgoDate(50) },

      { id: "p3", announcedDateKey: null, openDateKey: null, closeDateKey: null, allotmentDateKey: null, listingDateKey: null, createdAt: daysAgoDate(60) },
    ];
    pricePointRows = [
      { ticker: "OLD5Y", dateKey: daysAgoKey(2000), close: 100 },
      { ticker: "EDGE", dateKey: daysAgoKey(1900), close: 100 },
      { ticker: "KEEP1", dateKey: daysAgoKey(1700), close: 100 },
      { ticker: "KEEP2", dateKey: daysAgoKey(10), close: 100 },
    ];

    const { trackers, failed } = await getRetentionStats();
    expect(failed).toEqual([]);
    const byId = new Map(trackers.map((t) => [t.id, t]));
    expect(byId.get("fii-dii")).toMatchObject({ totalRows: 4, oldRows: 2, oldest: daysAgoKey(500) });
    expect(byId.get("gsec")).toMatchObject({ totalRows: 2, oldRows: 1, oldest: daysAgoKey(900) });
    expect(byId.get("surveillance")).toMatchObject({ totalRows: 2, oldRows: 1, oldest: daysAgoKey(200) });
    expect(byId.get("orders")).toMatchObject({ totalRows: 2, oldRows: 1, oldest: istKey(daysAgoDate(1200)) });
    expect(byId.get("insider")).toMatchObject({ totalRows: 2, oldRows: 1, oldest: istKey(daysAgoDate(1200)) });
    expect(byId.get("corporate-actions")).toMatchObject({ totalRows: 2, oldRows: 1, oldest: istKey(daysAgoDate(1200)) });
    expect(byId.get("ipo")).toMatchObject({ totalRows: 3, oldRows: 2, oldest: daysAgoKey(60) });
    expect(byId.get("price-history")).toMatchObject({ totalRows: 4, oldRows: 2, oldest: daysAgoKey(2000) });

    for (const t of trackers) {
      expect(t.lastCleanup).toBeNull();
      expect(typeof t.label).toBe("string");
      expect(typeof t.deleteNote).toBe("string");
    }
  });

  test("lastCleanup: a valid AppSetting record shows; a corrupt one degrades to null", async () => {
    settings.set(
      RETENTION_SETTING_PREFIX + "fii-dii",
      JSON.stringify({ at: "2026-10-03T06:00:00.000Z", deleted: 12 }),
    );
    settings.set(RETENTION_SETTING_PREFIX + "gsec", "{not json");
    const { trackers } = await getRetentionStats();
    const byId = new Map(trackers.map((t) => [t.id, t]));
    expect(byId.get("fii-dii")!.lastCleanup).toEqual({ at: "2026-10-03T06:00:00.000Z", deleted: 12 });
    expect(byId.get("gsec")!.lastCleanup).toBeNull();
  });

  test("a failing table degrades to honest zeros and lands in `failed` (never throws)", async () => {

    const original = fakeDb.marketFlowDay.count;
    (fakeDb.marketFlowDay as { count: unknown }).count = async () => {
      throw new Error("table locked");
    };
    try {
      const { trackers, failed } = await getRetentionStats();
      expect(failed).toEqual(["fii-dii"]);
      const byId = new Map(trackers.map((t) => [t.id, t]));
      expect(byId.get("fii-dii")).toMatchObject({ totalRows: 0, oldRows: 0, oldest: null });
      expect(byId.get("gsec")).toMatchObject({ totalRows: 0, oldRows: 0, oldest: null });
    } finally {
      (fakeDb.marketFlowDay as { count: unknown }).count = original;
    }
  });
});

describe("deleteOldHistory — the owner's manual button", () => {
  test("deletes ONLY older-than-window rows and records the cleanup (dateKey table)", async () => {
    flowRows = [
      { dateKey: daysAgoKey(500), fiiNetCr: -100 },
      { dateKey: daysAgoKey(400), fiiNetCr: 200 },
      { dateKey: daysAgoKey(10), fiiNetCr: 300 },
    ];
    const res = await deleteOldHistory("fii-dii");
    expect(res.ok).toBe(true);
    expect(res.deleted).toBe(2);
    expect(flowRows.map((r) => r.dateKey)).toEqual([daysAgoKey(10)]);

    const raw = settings.get(RETENTION_SETTING_PREFIX + "fii-dii");
    expect(raw).toBeDefined();
    const rec = JSON.parse(raw!) as { at: string; deleted: number };
    expect(rec.deleted).toBe(2);
    expect(typeof rec.at).toBe("string");
    expect(res.note).toContain("Deleted 2");

    const { trackers } = await getRetentionStats();
    expect(trackers.find((t) => t.id === "fii-dii")).toMatchObject({ totalRows: 1, oldRows: 0 });
  });

  test("occurredAt tables: orders 3-year, insider 3-year (2026-10-12), corporate actions 3-year (2026-10-12)", async () => {
    orderRows = [
      { id: "o1", occurredAt: daysAgoDate(1200) },
      { id: "o2", occurredAt: daysAgoDate(1000) },
    ];
    sastRows = [
      { id: "s1", occurredAt: daysAgoDate(1200) },
      { id: "s2", occurredAt: daysAgoDate(1000) },
    ];
    caRows = [
      { id: "c1", occurredAt: daysAgoDate(1200) },
      { id: "c2", occurredAt: daysAgoDate(1000) },
    ];
    expect((await deleteOldHistory("orders")).deleted).toBe(1);
    expect((await deleteOldHistory("insider")).deleted).toBe(1);
    expect((await deleteOldHistory("corporate-actions")).deleted).toBe(1);
    expect(orderRows.map((r) => r.id)).toEqual(["o2"]);
    expect(sastRows.map((r) => r.id)).toEqual(["s2"]);
    expect(caRows.map((r) => r.id)).toEqual(["c2"]);
  });

  test("surveillance archive: only rows unseen > 6 months go; the CURRENT flag table is never touched here", async () => {
    historyRows = [
      { id: "h1", ticker: "OLD", framework: "ASM", lastSeenKey: daysAgoKey(181) },
      { id: "h2", ticker: "FRESH", framework: "ASM", lastSeenKey: daysAgoKey(179) },
    ];
    const res = await deleteOldHistory("surveillance");
    expect(res.ok).toBe(true);
    expect(res.deleted).toBe(1);
    expect(historyRows.map((r) => r.ticker)).toEqual(["FRESH"]);
  });

  test("IPO: reference date = newest known date; recent listing survives, undated old capture dies", async () => {
    ipoRows = [
      { id: "p-old", announcedDateKey: daysAgoKey(60), openDateKey: daysAgoKey(40), closeDateKey: null, allotmentDateKey: null, listingDateKey: null, createdAt: daysAgoDate(60) },
      { id: "p-live", announcedDateKey: daysAgoKey(50), openDateKey: null, closeDateKey: null, allotmentDateKey: null, listingDateKey: daysAgoKey(3), createdAt: daysAgoDate(50) },
      { id: "p-undated", announcedDateKey: null, openDateKey: null, closeDateKey: null, allotmentDateKey: null, listingDateKey: null, createdAt: daysAgoDate(90) },
    ];
    const res = await deleteOldHistory("ipo");
    expect(res.ok).toBe(true);
    expect(res.deleted).toBe(2);
    expect(ipoRows.map((r) => r.id)).toEqual(["p-live"]);
  });

  test("IPO chunking: 700 old rows ALL die in one button press (Rule 15 — batching is never a drop)", async () => {
    for (let i = 0; i < 700; i++) {
      ipoRows.push({
        id: `bulk-${i}`,
        announcedDateKey: daysAgoKey(60),
        openDateKey: null,
        closeDateKey: null,
        allotmentDateKey: null,
        listingDateKey: null,
        createdAt: daysAgoDate(60),
      });
    }
    const res = await deleteOldHistory("ipo");
    expect(res.deleted).toBe(700);
    expect(ipoRows.length).toBe(0);
  });

  test("price-history card: deletes ONLY rows older than 1,825 days (Task 19 B3-a)", async () => {
    pricePointRows = [
      { ticker: "OLD5Y", dateKey: daysAgoKey(2000), close: 100 },
      { ticker: "OLD5YB", dateKey: daysAgoKey(1826), close: 200 },
      { ticker: "KEEP1", dateKey: daysAgoKey(1824), close: 300 },
      { ticker: "KEEP2", dateKey: daysAgoKey(5), close: 400 },
    ];
    const res = await deleteOldHistory("price-history");
    expect(res.ok).toBe(true);
    expect(res.deleted).toBe(2);
    expect(res.note).toContain("older than 5 years");
    expect(pricePointRows.map((r) => r.ticker).sort()).toEqual(["KEEP1", "KEEP2"]);

    const rec = JSON.parse(settings.get(RETENTION_SETTING_PREFIX + "price-history")!) as { at: string; deleted: number };
    expect(rec.deleted).toBe(2);
    const { trackers } = await getRetentionStats();
    expect(trackers.find((t) => t.id === "price-history")).toMatchObject({ totalRows: 2, oldRows: 0 });
  });

  test("nothing older than the window → deleted 0 with an honest nothing-to-delete note (record still written)", async () => {
    flowRows = [{ dateKey: daysAgoKey(5), fiiNetCr: 1 }];
    const res = await deleteOldHistory("fii-dii");
    expect(res.ok).toBe(true);
    expect(res.deleted).toBe(0);
    expect(res.note).toContain("Nothing to delete");
    expect(flowRows.length).toBe(1);
    expect(settings.has(RETENTION_SETTING_PREFIX + "fii-dii")).toBe(true);
  });

  test("unknown tracker id → ok:false listing the known ids (never throws)", async () => {
    const res = await deleteOldHistory("nope");
    expect(res.ok).toBe(false);
    expect(res.deleted).toBe(0);
    expect(res.note).toContain("unknown tracker");
    expect(res.note).toContain("fii-dii");
  });

  test("a DB failure mid-delete → ok:false with the reason (never throws, nothing recorded)", async () => {
    const original = fakeDb.marketFlowDay.deleteMany;
    (fakeDb.marketFlowDay as { deleteMany: unknown }).deleteMany = async () => {
      throw new Error("sqlite locked");
    };
    try {
      const res = await deleteOldHistory("fii-dii");
      expect(res.ok).toBe(false);
      expect(res.note).toContain("delete failed");
      expect(res.note).toContain("sqlite locked");
      expect(settings.has(RETENTION_SETTING_PREFIX + "fii-dii")).toBe(false);
    } finally {
      (fakeDb.marketFlowDay as { deleteMany: unknown }).deleteMany = original;
    }
  });
});
