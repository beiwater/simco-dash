import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { currentBuildingId } from "../src/page.js";
import { previewRuns, runProfit } from "../src/runs.js";

test("reads building id from SimCompanies building paths", () => {
  assert.equal(currentBuildingId("/zh-cn/b/46274159/"), "46274159");
  assert.equal(currentBuildingId("/zh-cn/headquarters/"), null);
});

test("previews restaurant runs with computed profit", () => {
  assert.equal(runProfit({ revenue: 390000, cogs: 300000, wages: 31774 }), 58226);
  assert.deepEqual(previewRuns([{ datetime: "now", newRating: 5.87, occupancy: 100, revenue: 390000, cogs: 300000, wages: 31774 }], 1), [
    {
      index: 0,
      raw: { datetime: "now", newRating: 5.87, occupancy: 100, revenue: 390000, cogs: 300000, wages: 31774 },
      datetime: "now",
      rating: 5.87,
      occupancy: 100,
      menuPrice: "",
      cogs: "$300,000",
      wages: "$31,774",
      revenue: "$390,000",
      profit: "$58,226",
      review: "",
    },
  ]);
});

test("built userscript avoids parser-fragile modern operators", () => {
  const code = readFileSync(new URL("../dist/simcompanies-restaurant-tool.user.js", import.meta.url), "utf8");
  assert.equal(/\?\.|\?\?|\|\|=/.test(code), false);
});
