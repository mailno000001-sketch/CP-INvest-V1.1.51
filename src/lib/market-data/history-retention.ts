import { db } from "../db";
import { MARKET_FLOW_WINDOW_DAYS } from "./market-flow";
import { GSEC_WINDOW_DAYS, istDateKey } from "./market-indicators";
import { SURVEILLANCE_HISTORY_DAYS } from "./surveillance";
import { ORDER_WINDOW_DAYS } from "./order-tracker";
import { INSIDER_WINDOW_DAYS } from "./insider-tracker";
import { CA_WINDOW_DAYS } from "./corporate-actions-tracker";
import { IPO_WINDOW_DAYS } from "./ipo-tracker";
import { PRICE_BACKFILL_WINDOW_DAYS } from "./price-backfill";

export const RETENTION_SETTING_PREFIX = "retention.lastCleanup.";

function keyDaysAgo(days: number): string {
  return istDateKey(new Date(Date.now() - days * 86_400_000));
}

function dateDaysAgo(days: number): Date {
  return new Date(Date.now() - days * 86_400_000);
}

function keyOfDate(d: Date): string {
  return istDateKey(d);
}

function ipoRefDate(r: {
  announcedDateKey: string | null;
  openDateKey: string | null;
  closeDateKey: string | null;
  allotmentDateKey: string | null;
  listingDateKey: string | null;
  createdAt: Date;
}): string {
  const keys = [r.announcedDateKey, r.openDateKey, r.closeDateKey, r.allotmentDateKey, r.listingDateKey].filter(
    (k): k is string => typeof k === "string" && k.length > 0,
  );
  return keys.length ? keys.reduce((a, b) => (a > b ? a : b)) : keyOfDate(r.createdAt);
}

const IPO_SELECT = {
  id: true,
  announcedDateKey: true,
  openDateKey: true,
  closeDateKey: true,
  allotmentDateKey: true,
  listingDateKey: true,
  createdAt: true,
} as const;

interface RetentionTracker {
  id: string;
  label: string;
  windowDays: number;
  windowLabel: string;

  description: string;

  deleteNote: string;
  stats: () => Promise<{ total: number; oldRows: number; oldest: string | null }>;
  deleteOld: () => Promise<number>;
}

const FII_DII: RetentionTracker = {
  id: "fii-dii",
  label: "FII/DII daily flows",
  windowDays: MARKET_FLOW_WINDOW_DAYS,
  windowLabel: "1 year",
  description: "One row per trading day of foreign/domestic institutional net buying (Moneycontrol).",
  deleteNote: "Deletes flow days older than 1 year. New sweeps re-fetch only the most recent ~30 days the source serves — older days can NOT be re-fetched.",
  async stats() {
    const cutoff = keyDaysAgo(this.windowDays);
    const [total, oldRows, first] = await Promise.all([
      db.marketFlowDay.count(),
      db.marketFlowDay.count({ where: { dateKey: { lt: cutoff } } }),
      db.marketFlowDay.findFirst({ orderBy: { dateKey: "asc" }, select: { dateKey: true } }),
    ]);
    return { total, oldRows, oldest: first?.dateKey ?? null };
  },
  async deleteOld() {
    return (await db.marketFlowDay.deleteMany({ where: { dateKey: { lt: keyDaysAgo(this.windowDays) } } })).count;
  },
};

const GSEC: RetentionTracker = {
  id: "gsec",
  label: "10Y G-sec yield",
  windowDays: GSEC_WINDOW_DAYS,
  windowLabel: "2 years",
  description: "One point per recorded day of the 10-year government-bond yield (TradingEconomics).",
  deleteNote: "Deletes yield points older than 2 years. The source serves only the current day — deleted history can NOT be re-fetched.",
  async stats() {
    const cutoff = keyDaysAgo(this.windowDays);
    const where = { name: "GSEC_10Y" as const };
    const [total, oldRows, first] = await Promise.all([
      db.marketIndicatorPoint.count({ where }),
      db.marketIndicatorPoint.count({ where: { ...where, dateKey: { lt: cutoff } } }),
      db.marketIndicatorPoint.findFirst({ where, orderBy: { dateKey: "asc" }, select: { dateKey: true } }),
    ]);
    return { total, oldRows, oldest: first?.dateKey ?? null };
  },
  async deleteOld() {
    return (
      await db.marketIndicatorPoint.deleteMany({
        where: { name: "GSEC_10Y", dateKey: { lt: keyDaysAgo(this.windowDays) } },
      })
    ).count;
  },
};

const SURVEILLANCE_ARCHIVE: RetentionTracker = {
  id: "surveillance",
  label: "ASM/GSM flag archive",
  windowDays: SURVEILLANCE_HISTORY_DAYS,
  windowLabel: "6 months",
  description: "Every NSE surveillance flag the sweeps observed — first/last seen and times seen per stock+stage.",
  deleteNote: "Deletes archive rows not seen for over 6 months. The live current-flag list is NEVER touched. A deleted archive row rebuilds only if the flag reappears on the exchange list.",
  async stats() {
    const cutoff = keyDaysAgo(this.windowDays);
    const [total, oldRows, first] = await Promise.all([
      db.surveillanceFlagHistory.count(),
      db.surveillanceFlagHistory.count({ where: { lastSeenKey: { lt: cutoff } } }),
      db.surveillanceFlagHistory.findFirst({ orderBy: { lastSeenKey: "asc" }, select: { lastSeenKey: true } }),
    ]);
    return { total, oldRows, oldest: first?.lastSeenKey ?? null };
  },
  async deleteOld() {
    return (
      await db.surveillanceFlagHistory.deleteMany({
        where: { lastSeenKey: { lt: keyDaysAgo(this.windowDays) } },
      })
    ).count;
  },
};

const ORDERS: RetentionTracker = {
  id: "orders",
  label: "Order wins",
  windowDays: ORDER_WINDOW_DAYS,
  windowLabel: "3 years",
  description: "Company order/contract wins captured from news and disclosures (order tracker).",
  deleteNote: "Deletes order wins older than 3 years by their event date. Search engines rarely index order news older than a quarter — deleted old wins may not be re-discoverable.",
  async stats() {
    const cutoff = dateDaysAgo(this.windowDays);
    const [total, oldRows, first] = await Promise.all([
      db.orderWin.count(),
      db.orderWin.count({ where: { occurredAt: { lt: cutoff } } }),
      db.orderWin.findFirst({ orderBy: { occurredAt: "asc" }, select: { occurredAt: true } }),
    ]);
    return { total, oldRows, oldest: first ? keyOfDate(first.occurredAt) : null };
  },
  async deleteOld() {
    return (await db.orderWin.deleteMany({ where: { occurredAt: { lt: dateDaysAgo(this.windowDays) } } })).count;
  },
};

const INSIDER: RetentionTracker = {
  id: "insider",
  label: "Insider trades",
  windowDays: INSIDER_WINDOW_DAYS,

  windowLabel: "3 years",
  description: "Promoter/director/officer buy-sell dealings captured from exchange disclosures (SAST/PIT).",
  deleteNote: "Deletes insider trades older than 3 years by their dealing date. Older disclosures may still exist on the exchanges but are rarely re-surfaced by search.",
  async stats() {
    const cutoff = dateDaysAgo(this.windowDays);
    const [total, oldRows, first] = await Promise.all([
      db.sastTrade.count(),
      db.sastTrade.count({ where: { occurredAt: { lt: cutoff } } }),
      db.sastTrade.findFirst({ orderBy: { occurredAt: "asc" }, select: { occurredAt: true } }),
    ]);
    return { total, oldRows, oldest: first ? keyOfDate(first.occurredAt) : null };
  },
  async deleteOld() {
    return (await db.sastTrade.deleteMany({ where: { occurredAt: { lt: dateDaysAgo(this.windowDays) } } })).count;
  },
};

const CORPORATE_ACTIONS: RetentionTracker = {
  id: "corporate-actions",
  label: "Corporate actions",
  windowDays: CA_WINDOW_DAYS,

  windowLabel: "3 years",
  description: "Buybacks, bonuses, splits, dividends and rights issues captured from announcements.",
  deleteNote: "Deletes corporate actions older than 3 years by their announcement date. Older actions may not be re-discoverable through search.",
  async stats() {
    const cutoff = dateDaysAgo(this.windowDays);
    const [total, oldRows, first] = await Promise.all([
      db.corporateActionRow.count(),
      db.corporateActionRow.count({ where: { occurredAt: { lt: cutoff } } }),
      db.corporateActionRow.findFirst({ orderBy: { occurredAt: "asc" }, select: { occurredAt: true } }),
    ]);
    return { total, oldRows, oldest: first ? keyOfDate(first.occurredAt) : null };
  },
  async deleteOld() {
    return (
      await db.corporateActionRow.deleteMany({ where: { occurredAt: { lt: dateDaysAgo(this.windowDays) } } })
    ).count;
  },
};

const IPO: RetentionTracker = {
  id: "ipo",
  label: "IPO events",
  windowDays: IPO_WINDOW_DAYS,
  windowLabel: "1 month",
  description: "IPO lifecycles the tracker follows — announced, open, closed, listed or withdrawn.",
  deleteNote: "Deletes IPO events whose latest known date (announced/open/close/allotment/listing, else first capture) is older than 1 month. Stale events of already-listed IPOs go first; nothing recent is touched.",
  async stats() {
    const cutoff = keyDaysAgo(this.windowDays);
    const rows = await db.ipoEvent.findMany({ select: IPO_SELECT });
    const refs = rows.map((r) => ipoRefDate(r)).sort();
    return {
      total: rows.length,
      oldRows: rows.filter((r) => ipoRefDate(r) < cutoff).length,
      oldest: refs.length ? refs[0] : null,
    };
  },
  async deleteOld() {
    const cutoff = keyDaysAgo(this.windowDays);
    const rows = await db.ipoEvent.findMany({ select: IPO_SELECT });
    const ids = rows.filter((r) => ipoRefDate(r) < cutoff).map((r) => r.id);
    let deleted = 0;

    for (let i = 0; i < ids.length; i += 500) {
      const chunk = ids.slice(i, i + 500);
      deleted += (await db.ipoEvent.deleteMany({ where: { id: { in: chunk } } })).count;
    }
    return deleted;
  },
};

const PRICE_HISTORY: RetentionTracker = {
  id: "price-history",
  label: "Price history (daily closes + volume)",
  windowDays: PRICE_BACKFILL_WINDOW_DAYS,
  windowLabel: "5 years",
  description:
    "Every stored daily close + traded volume per ticker — the terminal's own tracked observations plus Yahoo-backfilled bars (feeds volatility, beta, drawdown, RSI, SMA/EMA and the 5-year backfill).",
  deleteNote:
    "Deletes stored daily closes + volume older than 5 years. Deleted days CAN be re-fetched from Yahoo for roughly the last 5 years — but anything older than Yahoo's reach is gone for good, and the terminal's own tracked observations of those days are gone forever.",
  async stats() {
    const cutoff = keyDaysAgo(this.windowDays);
    const [total, oldRows, first] = await Promise.all([
      db.stockPricePoint.count(),
      db.stockPricePoint.count({ where: { dateKey: { lt: cutoff } } }),
      db.stockPricePoint.findFirst({ orderBy: { dateKey: "asc" }, select: { dateKey: true } }),
    ]);
    return { total, oldRows, oldest: first?.dateKey ?? null };
  },
  async deleteOld() {
    return (await db.stockPricePoint.deleteMany({ where: { dateKey: { lt: keyDaysAgo(this.windowDays) } } })).count;
  },
};

export const RETENTION_TRACKERS: RetentionTracker[] = [
  FII_DII,
  GSEC,
  SURVEILLANCE_ARCHIVE,
  ORDERS,
  INSIDER,
  CORPORATE_ACTIONS,
  IPO,
  PRICE_HISTORY,
];

export interface RetentionStatRow {
  id: string;
  label: string;
  windowDays: number;
  windowLabel: string;
  description: string;
  deleteNote: string;
  totalRows: number;

  oldRows: number;

  oldest: string | null;

  lastCleanup: { at: string; deleted: number } | null;
}

async function lastCleanupOf(id: string): Promise<{ at: string; deleted: number } | null> {
  try {
    const row = await db.appSetting.findUnique({ where: { key: RETENTION_SETTING_PREFIX + id } });
    if (!row) return null;
    const parsed = JSON.parse(row.value) as { at?: string; deleted?: number };
    if (typeof parsed.at !== "string" || typeof parsed.deleted !== "number") return null;
    return { at: parsed.at, deleted: parsed.deleted };
  } catch {
    return null;
  }
}

export async function getRetentionStats(): Promise<{ trackers: RetentionStatRow[]; failed: string[] }> {
  const failed: string[] = [];
  const trackers: RetentionStatRow[] = [];
  for (const t of RETENTION_TRACKERS) {
    try {
      const s = await t.stats();
      trackers.push({
        id: t.id,
        label: t.label,
        windowDays: t.windowDays,
        windowLabel: t.windowLabel,
        description: t.description,
        deleteNote: t.deleteNote,
        totalRows: s.total,
        oldRows: s.oldRows,
        oldest: s.oldest,
        lastCleanup: await lastCleanupOf(t.id),
      });
    } catch {
      failed.push(t.id);
      trackers.push({
        id: t.id,
        label: t.label,
        windowDays: t.windowDays,
        windowLabel: t.windowLabel,
        description: t.description,
        deleteNote: t.deleteNote,
        totalRows: 0,
        oldRows: 0,
        oldest: null,
        lastCleanup: null,
      });
    }
  }
  return { trackers, failed };
}

export async function deleteOldHistory(
  id: string,
): Promise<{ ok: boolean; id: string; deleted: number; note: string; lastCleanup?: { at: string; deleted: number } }> {
  const t = RETENTION_TRACKERS.find((x) => x.id === id);
  if (!t) {
    const known = RETENTION_TRACKERS.map((x) => x.id).join(", ");
    return { ok: false, id, deleted: 0, note: `unknown tracker "${id}" — known: ${known}` };
  }
  try {
    const deleted = await t.deleteOld();
    const lastCleanup = { at: new Date().toISOString(), deleted };
    await db.appSetting.upsert({
      where: { key: RETENTION_SETTING_PREFIX + id },
      update: { value: JSON.stringify(lastCleanup) },
      create: { key: RETENTION_SETTING_PREFIX + id, value: JSON.stringify(lastCleanup) },
    });
    return {
      ok: true,
      id,
      deleted,
      note:
        deleted > 0
          ? `Deleted ${deleted} ${t.label.toLowerCase()} row(s) older than ${t.windowLabel}. Everything newer was kept.`
          : `Nothing to delete — no ${t.label.toLowerCase()} rows older than ${t.windowLabel} are stored.`,
      lastCleanup,
    };
  } catch (err) {
    return { ok: false, id, deleted: 0, note: `delete failed: ${(err as Error).message?.slice(0, 160) ?? "unknown error"}` };
  }
}
