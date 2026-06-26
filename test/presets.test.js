import test from "node:test";
import assert from "node:assert/strict";
import { menuHistory, saveMenuHistory } from "../src/presets.js";

test("menu history keeps one entry per menu and run", () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (key) => store.get(key) || null,
    setItem: (key, value) => store.set(key, value),
  };
  const restaurant = {
    buildingId: 2,
    size: 6,
    isLuxury: false,
    rating: 5.87,
    occupancy: 1,
    menuPrice: 65,
    menu: { drinks: [{ kind: 124, serving: "TOP", quality: 10 }] },
  };

  saveMenuHistory(restaurant, { datetime: "2026-06-26T01:42:15Z", profit: 58226 });
  saveMenuHistory(restaurant, { datetime: "2026-06-26T01:42:15Z", profit: 60000 });
  saveMenuHistory(restaurant, { datetime: "2026-06-26T13:42:15Z", resolved: false });

  const history = menuHistory(2);
  assert.equal(history.length, 2);
  assert.equal(history[0].latestRun.datetime, "2026-06-26T13:42:15Z");
  assert.equal(history[1].latestRun.profit, 60000);
});
