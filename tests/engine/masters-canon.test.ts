import { describe, expect, test } from "bun:test";
import {
  MASTERS_CANON_COUNTS,
  MASTER_WHITELIST,
  MUKHERJEA_CANON,
  LYNCH_CANON,
  GREENBLATT_CANON,
  MINERVINI_CANON,
  HALAN_CANON,
  type MasterCanonItem,
} from "@/lib/engine/masters-canon";

const CANONS: Record<string, MasterCanonItem[]> = {
  "saurabh-mukherjea": MUKHERJEA_CANON,
  "peter-lynch": LYNCH_CANON,
  "joel-greenblatt": GREENBLATT_CANON,
  "mark-minervini": MINERVINI_CANON,
  "monika-halan": HALAN_CANON,
};

describe("masters-canon — the single source of truth for the five whitelisted investors", () => {
  test("the whitelist is exactly the owner's five investors mapped to their designated categories", () => {
    expect(Object.keys(MASTER_WHITELIST).sort()).toEqual(
      ["joel-greenblatt", "mark-minervini", "monika-halan", "peter-lynch", "saurabh-mukherjea"].sort(),
    );
    expect(MASTER_WHITELIST["saurabh-mukherjea"].categories).toEqual(["LT"]);
    expect(MASTER_WHITELIST["peter-lynch"].categories).toEqual(["LT"]);
    expect(MASTER_WHITELIST["joel-greenblatt"].categories).toEqual(["ST", "LT"]);
    expect(MASTER_WHITELIST["mark-minervini"].categories).toEqual(["SW"]);
    expect(MASTER_WHITELIST["monika-halan"].categories).toEqual(["MF"]);
  });

  test("every canon slice holds ONLY its investor's whitelisted categories (no leakage)", () => {
    for (const [id, canon] of Object.entries(CANONS)) {
      const allowed = new Set(MASTER_WHITELIST[id].categories);
      for (const item of canon) expect(allowed.has(item.category)).toBe(true);
    }
  });

  test("the canon counts are internally consistent — every slice equals its MASTERS_CANON_COUNTS pin, ids unique (drift gate)", () => {
    // The masters-data JSON extraction folder was REMOVED by the owner's 2026-12-02 cleanup order
    // (runtime reads the compiled canon only; the JSONs were a regeneration input, never an app input).
    // The drift gate now pins the canon against its own MASTERS_CANON_COUNTS manifest — the count
    // table and the arrays must agree, ids must be unique within their category, and every slice's
    // per-category split must match the manifest's ST/LT/MF/SW table exactly.
    for (const [id, canon] of Object.entries(CANONS)) {
      const counts = MASTERS_CANON_COUNTS[id];
      expect(canon.length).toBe(counts.total);
      const byCat: Record<string, number> = { ST: 0, LT: 0, MF: 0, SW: 0 };
      const seen = new Set<string>();
      for (const item of canon) {
        const key = `${item.category}:${item.id}`;
        expect(seen.has(key)).toBe(false);
        seen.add(key);
        byCat[item.category] = (byCat[item.category] ?? 0) + 1;
      }
      for (const cat of ["ST", "LT", "MF", "SW"] as const) {
        expect(byCat[cat]).toBe(counts[cat]);
      }
    }
  });

  test("the totals pin: 489 whitelisted items across the five investors", () => {
    const total = Object.values(MASTERS_CANON_COUNTS).reduce((s, c) => s + c.total, 0);
    expect(total).toBe(489);
    expect(MUKHERJEA_CANON.length).toBe(60);
    expect(LYNCH_CANON.length).toBe(193);
    expect(GREENBLATT_CANON.length).toBe(45);
    expect(MINERVINI_CANON.length).toBe(95);
    expect(HALAN_CANON.length).toBe(96);
  });

  test("every item cites its extraction file, category and id in the source string (provenance preserved)", () => {
    for (const [id, canon] of Object.entries(CANONS)) {
      const file = MASTERS_CANON_COUNTS[id].file;
      for (const item of canon) {
        expect(item.source.includes(file)).toBe(true);
        expect(item.source.includes(item.id)).toBe(true);
        expect(item.text.length).toBeGreaterThan(0);
      }
    }
  });
});
