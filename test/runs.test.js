import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cleanRestaurantExport } from "../src/clean.js";
import { foodLabel } from "../src/food.js";
import { currentBuildingId, findInlineMount } from "../src/page.js";
import { previewRuns, runProfit } from "../src/runs.js";

test("reads building id from SimCompanies building paths", () => {
  assert.equal(currentBuildingId("/zh-cn/b/46274159/"), "46274159");
  assert.equal(currentBuildingId("/zh-cn/b/46274159"), "46274159");
  assert.equal(currentBuildingId("/zh-cn/headquarters/"), null);
});

test("waits for restaurant panel before inline mount", () => {
  assert.equal(findInlineMount({ querySelector: () => null }), null);
  const parentElement = {};
  const panel = { parentElement };
  assert.deepEqual(findInlineMount({ querySelector: () => panel }), { target: panel, method: "before" });
});

test("labels restaurant menu resources", () => {
  assert.equal(foodLabel(117), "牛奶 #117");
});

test("previews restaurant runs with computed profit", () => {
  assert.equal(runProfit({ revenue: 390000, cogs: 300000, wages: 31774 }), 58226);
  assert.deepEqual(previewRuns([{ datetime: "now", newRating: 5.87, occupancy: 1, revenue: 390000, cogs: 300000, wages: 31774 }], 1), [
    {
      index: 0,
      raw: { datetime: "now", newRating: 5.87, occupancy: 1, revenue: 390000, cogs: 300000, wages: 31774 },
      datetime: "now",
      fullDatetime: "now",
      status: "盈利",
      rating: "5.87",
      occupancy: "100%",
      menuPrice: "",
      cogs: "$300,000",
      wages: "$31,774",
      totalCost: "$331,774",
      revenue: "$390,000",
      profit: "$58,226",
      profitMargin: "14.9%",
      review: "",
    },
  ]);
});

test("built userscript avoids parser-fragile modern operators", () => {
  const code = readFileSync(new URL("../dist/simcompanies-restaurant-tool.user.js", import.meta.url), "utf8");
  assert.equal(/\?\.|\?\?|\|\|=/.test(code), false);
});

test("clean export omits auth data and keeps only restaurants on home pages", () => {
  const clean = cleanRestaurantExport({
    downloadedAtUtc: "now",
    pageUrl: "https://www.simcompanies.com/",
    buildingId: null,
    buildings: [
      { id: 1, kind: "p", name: "Park", size: 1 },
      {
        id: 2,
        kind: "r",
        name: "Restaurant",
        size: 6,
        busy: { started: "2026-06-26T17:00:05.000000+00:00", duration: 43200, restaurant_open: true },
        restaurantProperties: { menuPrice: 65, rating: 5 },
      },
    ],
    allRestaurantRuns: {
      2: [{ revenue: 390000, cogs: 300000, wages: 31774, profit: 58226, resolved: true }],
    },
    menuPresets: [{ id: "preset-1", name: "Test Menu", menuPrice: 65 }],
    restaurantRuns: [],
    pageSnapshot: {},
    errors: [],
    skipped: [],
  });
  assert.equal(clean.meta.mode, "all-restaurants");
  assert.equal(clean.restaurants.length, 1);
  assert.equal(clean.restaurants[0].openState.endsAtUtc, "2026-06-27T05:00:05.000Z");
  assert.equal(clean.restaurants[0].latestRun.profit, 58226);
  assert.equal(clean.menuPresets.length, 1);
  assert.equal("authData" in clean, false);
  assert.equal("debugRaw" in clean, false);
});

test("clean export fills menu Q from captured warehouse resources", () => {
  const clean = cleanRestaurantExport({
    downloadedAtUtc: "now",
    pageUrl: "https://www.simcompanies.com/zh-cn/b/2/",
    buildingId: "2",
    buildings: [{
      id: 2,
      kind: "r",
      restaurantProperties: {
        menuPrice: 65,
        drinks: [
          { kind: 117, serving: "TOP" },
          { kind: 119, serving: "BOTTOM" },
        ],
      },
    }],
    resources: [
      { kind: 117, quality: 3 },
      { kind: 117, quality: 7 },
      { resource: { kind: 119 }, quality: 2 },
      { resource: { kind: 119 }, quality: 5 },
    ],
    allRestaurantRuns: {},
    menuPresets: [],
    restaurantRuns: [],
    pageSnapshot: {},
    errors: [],
    skipped: [],
  });

  assert.equal(clean.targetRestaurant.menu.drinks[0].quality, 7);
  assert.equal(clean.targetRestaurant.menu.drinks[1].quality, 2);
});
