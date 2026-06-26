// ==UserScript==
// @name         SimCompanies Restaurant Tool
// @namespace    https://www.simcompanies.com/
// @version      2.0.0-alpha
// @description  Preview and download current SimCompanies restaurant API data.
// @match        https://www.simcompanies.com/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(() => {
  var __defProp = Object.defineProperty;
  var __defProps = Object.defineProperties;
  var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
  var __getOwnPropSymbols = Object.getOwnPropertySymbols;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __propIsEnum = Object.prototype.propertyIsEnumerable;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __spreadValues = (a, b) => {
    for (var prop in b || (b = {}))
      if (__hasOwnProp.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    if (__getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(b)) {
        if (__propIsEnum.call(b, prop))
          __defNormalProp(a, prop, b[prop]);
      }
    return a;
  };
  var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));

  // src/capture.js
  var captured = {
    buildings: null,
    restaurantRuns: /* @__PURE__ */ new Map(),
    authData: null,
    resources: null
  };
  var listeners = [];
  function startCapture() {
    hookFetch();
    hookXhr();
  }
  function capturedSnapshot(buildingId) {
    return {
      buildings: captured.buildings,
      restaurantRuns: buildingId ? captured.restaurantRuns.get(String(buildingId)) || null : null,
      allRestaurantRuns: Object.fromEntries(captured.restaurantRuns),
      authData: captured.authData,
      resources: captured.resources
    };
  }
  function waitForCapture(buildingId, timeout = 1500) {
    return new Promise((resolve) => {
      const done = () => {
        cleanup();
        resolve(capturedSnapshot(buildingId));
      };
      const timer2 = setTimeout(done, timeout);
      const listener = () => {
        const snap = capturedSnapshot(buildingId);
        if (snap.buildings || snap.restaurantRuns) done();
      };
      const cleanup = () => {
        clearTimeout(timer2);
        const index = listeners.indexOf(listener);
        if (index >= 0) listeners.splice(index, 1);
      };
      listeners.push(listener);
    });
  }
  function remember(url, data) {
    const path = String(url);
    if (path.includes("/api/v3/companies/auth-data/")) captured.authData = data;
    if (path.match(/\/api\/v3\/resources\/\d+\//)) captured.resources = data;
    if (path.includes("/api/v2/companies/me/buildings/")) captured.buildings = data;
    const match = path.match(/\/api\/v2\/companies\/buildings\/(\d+)\/restaurant-runs\//);
    if (match) captured.restaurantRuns.set(match[1], data);
    listeners.slice().forEach((listener) => listener());
  }
  async function rememberResponse(url, response) {
    var _a;
    if (!(response == null ? void 0 : response.ok)) return;
    const type = ((_a = response.headers) == null ? void 0 : _a.get("content-type")) || "";
    if (!type.includes("json")) return;
    try {
      remember(url, await response.clone().json());
    } catch (_) {
    }
  }
  function hookFetch() {
    const original = window.fetch;
    if (original.__scRestaurantCapture) return;
    window.fetch = async function(input, init2) {
      const url = typeof input === "string" ? input : (input == null ? void 0 : input.url) || "";
      const response = await original.call(this, input, init2);
      rememberResponse(url, response);
      return response;
    };
    window.fetch.__scRestaurantCapture = true;
  }
  function hookXhr() {
    const Original = window.XMLHttpRequest;
    if (Original.__scRestaurantCapture) return;
    function CapturedXhr() {
      const xhr = new Original();
      let url = "";
      const open = xhr.open;
      xhr.open = function(_method, requestUrl, ...args) {
        url = String(requestUrl || "");
        return open.call(xhr, _method, requestUrl, ...args);
      };
      xhr.addEventListener("load", () => {
        const type = xhr.getResponseHeader("content-type") || "";
        if (xhr.status !== 200 || !type.includes("json")) return;
        try {
          remember(url, JSON.parse(xhr.responseText));
        } catch (_) {
        }
      });
      return xhr;
    }
    CapturedXhr.prototype = Original.prototype;
    CapturedXhr.__scRestaurantCapture = true;
    window.XMLHttpRequest = CapturedXhr;
  }

  // src/runs.js
  var money = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
  function runProfit(run) {
    if (run.profit != null) return run.profit;
    if (run.revenue == null) return "";
    return Number(run.revenue || 0) - Number(run.cogs || 0) - Number(run.wages || 0);
  }
  function previewRuns(runs, limit = 8) {
    return (Array.isArray(runs) ? runs : []).slice(0, limit).map(formatRun);
  }
  function runTotalCost(run) {
    if (run.totalCost != null) return run.totalCost;
    if (run.cogs == null && run.wages == null) return "";
    return Number(run.cogs || 0) + Number(run.wages || 0);
  }
  function runProfitMargin(run) {
    var _a;
    if (run.profitMargin != null) return run.profitMargin;
    const profit = (_a = run.profit) != null ? _a : runProfit(run);
    if (profit === "" || !run.revenue) return "";
    return profit / run.revenue;
  }
  function runStatus(run) {
    var _a;
    if (run.resolved === false) return "\u672A\u7ED3\u7B97";
    const profit = (_a = run.profit) != null ? _a : runProfit(run);
    if (profit === "") return "\u672A\u7ED3\u7B97";
    if (profit < 0) return "\u4E8F\u635F";
    return "\u76C8\u5229";
  }
  function runSummary(runs) {
    var _a;
    const rows = (Array.isArray(runs) ? runs : []).filter((run) => run.resolved !== false);
    const occupancies = rows.map((run) => run.occupancy).filter((value) => typeof value === "number");
    const profits = rows.map((run) => {
      var _a2;
      return (_a2 = run.profit) != null ? _a2 : runProfit(run);
    }).filter((value) => typeof value === "number");
    return {
      count: Array.isArray(runs) ? runs.length : 0,
      averageOccupancy: average(occupancies),
      averageProfit: average(profits),
      bestProfit: profits.length ? Math.max(...profits) : null,
      worstProfit: profits.length ? Math.min(...profits) : null,
      currentStatus: ((_a = runs == null ? void 0 : runs[0]) == null ? void 0 : _a.resolved) === false ? "\u8425\u4E1A\u4E2D / \u672A\u7ED3\u7B97" : "\u5DF2\u7ED3\u7B97"
    };
  }
  function formatRun(run, index) {
    var _a;
    const profit = (_a = run.profit) != null ? _a : runProfit(run);
    const margin = runProfitMargin(run);
    return {
      index,
      raw: run,
      datetime: formatDate(run.datetime),
      fullDatetime: run.datetime || "",
      status: runStatus(run),
      rating: ratingChange(run),
      occupancy: formatPercent(run.occupancy),
      menuPrice: run.menuPrice == null ? "" : `$${money.format(run.menuPrice)}`,
      cogs: run.cogs == null ? "" : `$${money.format(run.cogs)}`,
      wages: run.wages == null ? "" : `$${money.format(run.wages)}`,
      totalCost: runTotalCost(run) === "" ? "" : `$${money.format(runTotalCost(run))}`,
      revenue: run.revenue == null ? "" : `$${money.format(run.revenue)}`,
      profit: profit === "" ? "" : `$${money.format(profit)}`,
      profitMargin: margin === "" ? "" : formatPercent(margin),
      review: run.review || ""
    };
  }
  function formatMoney(value) {
    return value == null ? "--" : `$${money.format(value)}`;
  }
  function formatPercent(value) {
    if (value == null || value === "") return "--";
    return `${(Number(value) * 100).toFixed(1).replace(/\.0$/, "")}%`;
  }
  function formatDate(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const hour = String(date.getHours()).padStart(2, "0");
    const minute = String(date.getMinutes()).padStart(2, "0");
    return `${month}-${day} ${hour}:${minute}`;
  }
  function ratingChange(run) {
    var _a;
    if (run.rating != null && run.newRating != null && run.rating !== run.newRating) {
      return `${Number(run.rating).toFixed(2)} -> ${Number(run.newRating).toFixed(2)}`;
    }
    const rating = (_a = run.newRating) != null ? _a : run.rating;
    return rating == null ? "" : Number(rating).toFixed(2);
  }
  function average(values) {
    if (!values.length) return null;
    return values.reduce((sum, value) => sum + value, 0) / values.length;
  }

  // src/clean.js
  function cleanRestaurantExport(raw, debug = false) {
    const restaurants = restaurantBuildings(raw.buildings, raw.allRestaurantRuns, raw.resources);
    const target = raw.buildingId ? restaurants.find((restaurant) => String(restaurant.buildingId) === String(raw.buildingId)) : null;
    const previousRuns = cleanRuns(raw.restaurantRuns);
    const latestRun = previousRuns[0] || null;
    const base = {
      meta: {
        generatedAtUtc: raw.downloadedAtUtc,
        source: "simcompanies",
        pageUrl: raw.pageUrl,
        buildingId: raw.buildingId || null,
        mode: raw.buildingId ? "building" : "all-restaurants"
      },
      summary: summaryFor(raw.buildingId ? target : null, previousRuns, restaurants),
      menuPresets: raw.menuPresets || [],
      errors: raw.errors,
      skipped: raw.skipped
    };
    const clean = raw.buildingId ? __spreadProps(__spreadValues({}, base), { targetRestaurant: target, latestRun, previousRuns }) : __spreadProps(__spreadValues({}, base), { restaurants });
    if (debug) {
      clean.debugRaw = {
        buildings: raw.buildings,
        resources: raw.resources,
        restaurantRuns: raw.restaurantRuns,
        allRestaurantRuns: raw.allRestaurantRuns,
        menuPresets: raw.menuPresets,
        pageSnapshot: raw.pageSnapshot
      };
    }
    return clean;
  }
  function restaurantBuildings(buildings, allRestaurantRuns = {}, resources = null) {
    return cleanRestaurantBuildings(buildings, allRestaurantRuns, resources);
  }
  function cleanRestaurantBuildings(buildings, allRestaurantRuns = {}, resources = null) {
    const qualities = resourceQualities(resources);
    return (Array.isArray(buildings) ? buildings : []).filter((building) => (building == null ? void 0 : building.restaurantProperties) || (building == null ? void 0 : building.kind) === "r").map((building) => cleanRestaurant(building, allRestaurantRuns[String(building.id)], qualities)).filter(Boolean);
  }
  function cleanRestaurant(building, runs = [], qualities = /* @__PURE__ */ new Map()) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _i;
    const props = building.restaurantProperties || {};
    const menuPrice = (_b = (_a = props.menuPrice) != null ? _a : building.menuPrice) != null ? _b : null;
    const previousRuns = cleanRuns(runs);
    return {
      buildingId: (_c = building.id) != null ? _c : null,
      name: building.name || building.kind || "\u9910\u9986",
      size: (_d = building.size) != null ? _d : null,
      isLuxury: (_e = props.isLuxury) != null ? _e : null,
      rating: (_f = props.rating) != null ? _f : null,
      occupancy: (_g = props.occupancy) != null ? _g : null,
      menuPrice,
      goodService: (_h = props.goodService) != null ? _h : null,
      keepOpen: (_i = props.keepOpen) != null ? _i : null,
      openState: cleanBusy(building.busy),
      menu: cleanMenu(props, qualities),
      latestRun: previousRuns[0] || null,
      previousRuns
    };
  }
  function cleanBusy(busy) {
    var _a, _b, _c, _d, _e, _f;
    if (!busy) return null;
    const started = busy.started || null;
    const duration = (_a = busy.duration) != null ? _a : null;
    const endsAtUtc = started && duration != null ? new Date(new Date(started).getTime() + duration * 1e3).toISOString() : null;
    return {
      id: (_b = busy.id) != null ? _b : null,
      started,
      duration,
      endsAtUtc,
      restaurantOpen: (_c = busy.restaurant_open) != null ? _c : null,
      category: (_d = busy.category) != null ? _d : null,
      accelerationFactor: (_e = busy.accelerationFactor) != null ? _e : null,
      manualResolve: (_f = busy.manualResolve) != null ? _f : null
    };
  }
  function cleanMenu(props, qualities) {
    const menu = {};
    for (const key of ["saladBar", "mains", "drinks"]) {
      if (Array.isArray(props[key])) menu[key] = props[key].map((item) => cleanMenuItem(item, qualities));
    }
    return Object.keys(menu).length ? menu : null;
  }
  function cleanMenuItem(item, qualities) {
    var _a, _b, _c, _d, _e, _f;
    if (item && typeof item === "object") {
      const rawServing = (_a = item.serving) != null ? _a : null;
      const kind = (_d = (_c = (_b = item.kind) != null ? _b : item.resource) != null ? _c : item.id) != null ? _d : null;
      const warehouseQuality = chooseQuality(qualities.get(String(kind)), rawServing);
      return {
        kind,
        serving: rawServing,
        quality: (_f = (_e = warehouseQuality != null ? warehouseQuality : item.quality) != null ? _e : item.rating) != null ? _f : rawServing
      };
    }
    return { kind: item, serving: null, quality: null };
  }
  function resourceQualities(resources) {
    const result = /* @__PURE__ */ new Map();
    for (const resource of resourceList(resources)) {
      const kind = resourceKind(resource);
      const quality = resourceQuality(resource);
      if (kind == null || quality == null) continue;
      const key = String(kind);
      result.set(key, [...result.get(key) || [], quality]);
    }
    return result;
  }
  function resourceList(resources) {
    if (Array.isArray(resources)) return resources;
    if (!resources || typeof resources !== "object") return [];
    if (Array.isArray(resources.resources)) return resources.resources;
    if (Array.isArray(resources.items)) return resources.items;
    return Object.values(resources).flatMap((value) => Array.isArray(value) ? value : []);
  }
  function resourceKind(resource) {
    var _a, _b, _c, _d, _e;
    const nested = resource.resource && typeof resource.resource === "object" ? resource.resource.kind : null;
    return (_e = (_d = (_c = (_b = (_a = resource.kind) != null ? _a : nested) != null ? _b : resource.resource) != null ? _c : resource.resourceId) != null ? _d : resource.id) != null ? _e : null;
  }
  function resourceQuality(resource) {
    var _a, _b, _c;
    return (_c = (_b = (_a = resource.quality) != null ? _a : resource.rating) != null ? _b : resource.q) != null ? _c : null;
  }
  function chooseQuality(qualities, serving) {
    if (!(qualities == null ? void 0 : qualities.length)) return null;
    if (serving === "TOP") return Math.max(...qualities);
    if (serving === "BOTTOM") return Math.min(...qualities);
    return qualities[0];
  }
  function cleanRuns(runs) {
    return (Array.isArray(runs) ? runs : []).map((run) => {
      var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k;
      return {
        datetime: run.datetime || null,
        rating: (_a = run.rating) != null ? _a : null,
        cogs: (_b = run.cogs) != null ? _b : null,
        wages: (_c = run.wages) != null ? _c : null,
        resolved: (_d = run.resolved) != null ? _d : null,
        menuPrice: (_e = run.menuPrice) != null ? _e : null,
        buildingSize: (_f = run.buildingSize) != null ? _f : null,
        buildingIsLuxury: (_g = run.buildingIsLuxury) != null ? _g : null,
        occupancy: (_h = run.occupancy) != null ? _h : null,
        revenue: (_i = run.revenue) != null ? _i : null,
        profit: (_j = run.profit) != null ? _j : runProfit(run),
        totalCost: totalCost(run),
        profitMargin: profitMargin(run),
        newRating: (_k = run.newRating) != null ? _k : null,
        review: run.review || null
      };
    });
  }
  function totalCost(run) {
    if (run.cogs == null && run.wages == null) return null;
    return Number(run.cogs || 0) + Number(run.wages || 0);
  }
  function profitMargin(run) {
    var _a;
    const profit = (_a = run.profit) != null ? _a : runProfit(run);
    if (profit === "" || !run.revenue) return null;
    return profit / run.revenue;
  }
  function summaryFor(targetRestaurant, runs, restaurants) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _i;
    const latest = runs[0] || {};
    return targetRestaurant ? {
      restaurantType: targetRestaurant.isLuxury ? "luxury" : "economy",
      size: targetRestaurant.size,
      menuPrice: targetRestaurant.menuPrice,
      currentRating: (_c = (_b = (_a = targetRestaurant.rating) != null ? _a : latest.newRating) != null ? _b : latest.rating) != null ? _c : null,
      lastOccupancy: (_e = (_d = latest.occupancy) != null ? _d : targetRestaurant.occupancy) != null ? _e : null,
      lastRevenue: (_f = latest.revenue) != null ? _f : null,
      lastProfit: (_g = latest.profit) != null ? _g : null,
      currentCycleCogs: (_h = latest.cogs) != null ? _h : null,
      currentCycleWages: (_i = latest.wages) != null ? _i : null
    } : {
      restaurantCount: restaurants.length,
      luxuryCount: restaurants.filter((restaurant) => restaurant.isLuxury).length
    };
  }

  // src/page.js
  var SELECTORS = {
    panel: "#page > div > div > div > div.col-md-9.col-sm-8 > div > div > div > div:nth-child(2)",
    summary: "#page > div > div > div > div.col-md-9.col-sm-8 > div > div > div > div:nth-child(2) > div.row > div:nth-child(1)",
    chart: "#page > div > div > div > div.col-md-9.col-sm-8 > div > div > div > div:nth-child(2) > div.row > div:nth-child(2) > div > div > div:nth-child(1) > canvas",
    historyA: "#page > div > div > div > div.col-md-9.col-sm-8 > div > div > div > div:nth-child(4)",
    historyB: "#page > div > div > div > div.col-md-9.col-sm-8 > div > div > div > div:nth-child(5)"
  };
  function findInlineMount(doc) {
    const restaurantPanel = doc.querySelector(SELECTORS.panel);
    if (restaurantPanel == null ? void 0 : restaurantPanel.parentElement) {
      return { target: restaurantPanel, method: "before" };
    }
    const mainColumn = doc.querySelector("#page .col-md-9.col-sm-8") || doc.querySelector("#page");
    if (mainColumn) {
      return { target: mainColumn, method: "prepend" };
    }
    return { target: doc.body, method: "prepend" };
  }
  function currentBuildingId(pathname) {
    var _a, _b;
    return (_b = (_a = pathname.match(/\/b\/(\d+)(?:\/|$)/)) == null ? void 0 : _a[1]) != null ? _b : null;
  }
  function scrollToHistoricalRun(run, doc = document) {
    const sections = [SELECTORS.historyA, SELECTORS.historyB].map((selector) => doc.querySelector(selector)).filter(Boolean);
    const terms = [run.review, run.menuPrice, run.revenue, run.newRating, run.rating].filter((value) => value !== null && value !== void 0 && value !== "").map(String);
    const target = sections.find((section) => terms.some((term) => section.textContent.includes(term))) || sections[0];
    if (!target) return false;
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    target.classList.add("sc-rt-highlight");
    setTimeout(() => target.classList.remove("sc-rt-highlight"), 1800);
    return true;
  }
  function readPageSnapshot(doc) {
    const read = (selector) => {
      const el = doc.querySelector(selector);
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      return {
        text: (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim(),
        width: Math.round(rect.width),
        height: Math.round(rect.height)
      };
    };
    return {
      panel: read(SELECTORS.panel),
      summary: read(SELECTORS.summary),
      chart: read(SELECTORS.chart),
      historyA: read(SELECTORS.historyA),
      historyB: read(SELECTORS.historyB)
    };
  }

  // src/presets.js
  var KEY = "scRestaurantMenuPresets";
  var HISTORY_PREFIX = "scRestaurantMenuHistory:";
  var HISTORY_LIMIT = 500;
  function menuPresets() {
    try {
      return JSON.parse(localStorage.getItem(KEY) || "[]");
    } catch (_) {
      return [];
    }
  }
  function saveMenuPreset(name, restaurant) {
    if (!(restaurant == null ? void 0 : restaurant.menu)) return null;
    const preset = {
      id: String(Date.now()),
      name: name || `${restaurant.name || "\u9910\u9986"} ${(/* @__PURE__ */ new Date()).toLocaleString()}`,
      savedAtUtc: (/* @__PURE__ */ new Date()).toISOString(),
      sourceBuildingId: restaurant.buildingId,
      size: restaurant.size,
      isLuxury: restaurant.isLuxury,
      menuPrice: restaurant.menuPrice,
      goodService: restaurant.goodService,
      keepOpen: restaurant.keepOpen,
      menu: JSON.parse(JSON.stringify(restaurant.menu))
    };
    const next = [preset, ...menuPresets()].slice(0, 50);
    localStorage.setItem(KEY, JSON.stringify(next));
    return preset;
  }
  function deleteMenuPreset(id) {
    localStorage.setItem(KEY, JSON.stringify(menuPresets().filter((preset) => preset.id !== id)));
  }
  function menuHistory(buildingId) {
    if (!buildingId) return [];
    try {
      return JSON.parse(localStorage.getItem(historyKey(buildingId)) || "[]");
    } catch (_) {
      return [];
    }
  }
  function saveMenuHistory(restaurant, latestRun = null) {
    if (!(restaurant == null ? void 0 : restaurant.buildingId) || !(restaurant == null ? void 0 : restaurant.menu)) return [];
    const entry = {
      id: historyEntryId(restaurant, latestRun),
      savedAtUtc: (/* @__PURE__ */ new Date()).toISOString(),
      buildingId: restaurant.buildingId,
      size: restaurant.size,
      isLuxury: restaurant.isLuxury,
      rating: restaurant.rating,
      occupancy: restaurant.occupancy,
      menuPrice: restaurant.menuPrice,
      goodService: restaurant.goodService,
      keepOpen: restaurant.keepOpen,
      menu: JSON.parse(JSON.stringify(restaurant.menu)),
      latestRun: latestRun ? JSON.parse(JSON.stringify(latestRun)) : null
    };
    const next = [entry, ...menuHistory(restaurant.buildingId).filter((item) => item.id !== entry.id)].sort((a, b) => String(b.savedAtUtc).localeCompare(String(a.savedAtUtc))).slice(0, HISTORY_LIMIT);
    localStorage.setItem(historyKey(restaurant.buildingId), JSON.stringify(next));
    return next;
  }
  function historyKey(buildingId) {
    return `${HISTORY_PREFIX}${buildingId}`;
  }
  function historyEntryId(restaurant, latestRun) {
    return `${(latestRun == null ? void 0 : latestRun.datetime) || "no-run"}:${JSON.stringify(restaurant.menu)}:${restaurant.menuPrice}`;
  }

  // src/api.js
  async function getJson(path, errors) {
    let response;
    try {
      response = await fetch(path, {
        credentials: "include",
        headers: { Accept: "application/json" }
      });
    } catch (error) {
      errors.push({ url: path, error: String(error) });
      return null;
    }
    const text = await response.text();
    if (!response.ok) {
      errors.push({ url: path, status: response.status, response: text });
      return null;
    }
    try {
      return JSON.parse(text);
    } catch (error) {
      errors.push({ url: path, status: response.status, response: text, error: String(error) });
      return null;
    }
  }
  async function collectRestaurantData(options = {}) {
    const errors = [];
    const skipped = [];
    const downloadedAtUtc = (/* @__PURE__ */ new Date()).toISOString();
    const buildingId = currentBuildingId(location.pathname);
    const pageSnapshot = readPageSnapshot(document);
    const before = capturedSnapshot(buildingId);
    const buildings = before.buildings || await getJson("/api/v2/companies/me/buildings/", errors);
    const restaurantRuns = buildingId ? before.restaurantRuns || await getJson(`/api/v2/companies/buildings/${buildingId}/restaurant-runs/`, errors) : (skipped.push({ name: "restaurantRuns", reason: "missing buildingId" }), []);
    const after = buildings && (restaurantRuns || !buildingId) ? capturedSnapshot(buildingId) : await waitForCapture(buildingId);
    const finalBuildings = buildings || after.buildings;
    const resources = before.resources || after.resources;
    const allRestaurantRuns = buildingId || !finalBuildings ? {} : await fetchAllRestaurantRuns(finalBuildings, before.allRestaurantRuns, errors);
    const finalRestaurantRuns = restaurantRuns || after.restaurantRuns || [];
    const raw = {
      downloadedAtUtc,
      pageUrl: location.href,
      buildingId,
      buildings: finalBuildings,
      resources,
      restaurantRuns: finalRestaurantRuns,
      allRestaurantRuns,
      menuPresets: menuPresets(),
      pageSnapshot,
      errors: errors.filter((error) => !isRecoveredError(error, finalBuildings, finalRestaurantRuns)),
      skipped
    };
    const clean = cleanRestaurantExport(raw, options.debug);
    const history2 = buildingId && options.saveMenuHistory ? saveMenuHistory(clean.targetRestaurant, clean.latestRun) : menuHistory(buildingId);
    return buildingId ? __spreadProps(__spreadValues({}, clean), { menuHistory: history2 }) : clean;
  }
  async function fetchAllRestaurantRuns(buildings, capturedRuns = {}, errors) {
    const result = __spreadValues({}, capturedRuns);
    for (const restaurant of restaurantBuildings(buildings)) {
      const id = String(restaurant.buildingId);
      if (result[id]) continue;
      result[id] = await getJson(`/api/v2/companies/buildings/${id}/restaurant-runs/`, errors) || [];
    }
    return result;
  }
  function isRecoveredError(error, buildings, restaurantRuns) {
    if (buildings && error.url === "/api/v2/companies/me/buildings/") return true;
    if (restaurantRuns.length && error.url.includes("/restaurant-runs/")) return true;
    return false;
  }

  // src/download.js
  function utcFileStamp(date) {
    return date.toISOString().replace(/[:.]/g, "-");
  }
  function downloadJson(data) {
    var _a, _b;
    const stamp = utcFileStamp(/* @__PURE__ */ new Date());
    const id = ((_a = data.meta) == null ? void 0 : _a.buildingId) || ((_b = data.meta) == null ? void 0 : _b.mode) || "restaurants";
    const blob = new Blob([JSON.stringify(data)]);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `simcompanies-restaurant-${id}-${stamp}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  // src/food.js
  var foodBase = {
    117: { name: "\u725B\u5976", type: 2 },
    119: { name: "\u5496\u5561", type: 2 },
    121: { name: "\u9762\u5305", type: 2 },
    134: { name: "\u9EC4\u6CB9", type: 2 },
    122: { name: "\u829D\u58EB", type: 2 },
    123: { name: "\u82F9\u679C\u6D3E", type: 2 },
    129: { name: "\u6C49\u5821\u5305", type: 3 },
    130: { name: "\u5343\u5C42\u9762", type: 3 },
    131: { name: "\u8089\u4E38", type: 3 },
    142: { name: "\u6C99\u62C9", type: 3 },
    143: { name: "\u5496\u55B1\u89D2", type: 3 },
    149: { name: "\u5357\u74DC\u6C64", type: 3 },
    132: { name: "\u9E21\u5C3E\u9152", type: 4 },
    124: { name: "\u6A59\u6C41", type: 4 },
    125: { name: "\u82F9\u679C\u6C41", type: 4 },
    126: { name: "\u59DC\u6C41\u5564\u9152", type: 4 }
  };
  function foodName(kind) {
    var _a, _b;
    return (_b = (_a = foodBase[kind]) == null ? void 0 : _a.name) != null ? _b : null;
  }

  // src/ui.js
  var rootId = "sc-restaurant-tool";
  var inlineId = "sc-restaurant-tool-inline";
  var floatingPositionKey = "scRestaurantToolFloatingPosition";
  var autoHistoryKey = "scRestaurantAutoMenuHistory";
  var floatingMargin = 8;
  var panelGap = 10;
  function mountRestaurantTool() {
    addStyles();
    if (document.getElementById(rootId)) {
      mountInlinePanel();
      return;
    }
    const root = document.createElement("div");
    root.id = rootId;
    root.innerHTML = `
    <button class="sc-rt-toggle" type="button" title="\u9910\u9986\u6570\u636E">SC</button>
    <section class="sc-rt-panel" hidden>
      <header>
        <strong>\u9910\u9986\u6570\u636E</strong>
        <button class="sc-rt-close" type="button" aria-label="Close">x</button>
      </header>
      <div class="sc-rt-actions">
        <button class="sc-rt-refresh" type="button">\u5237\u65B0\u9884\u89C8</button>
        <button class="sc-rt-download" type="button">\u4E0B\u8F7D JSON</button>
        <button class="sc-rt-auto-history" type="button" aria-pressed="false"></button>
        <label class="sc-rt-debug"><input class="sc-rt-debug-input" type="checkbox"> debug</label>
      </div>
      <div class="sc-rt-status">\u5C1A\u672A\u5237\u65B0</div>
      <div class="sc-rt-body"></div>
    </section>
  `;
    document.body.appendChild(root);
    mountInlinePanel();
    const toggle = root.querySelector(".sc-rt-toggle");
    const panel = root.querySelector(".sc-rt-panel");
    const close = root.querySelector(".sc-rt-close");
    const refresh = root.querySelector(".sc-rt-refresh");
    const download = root.querySelector(".sc-rt-download");
    const status = root.querySelector(".sc-rt-status");
    const body = root.querySelector(".sc-rt-body");
    const debug = root.querySelector(".sc-rt-debug-input");
    const autoHistory = root.querySelector(".sc-rt-auto-history");
    let latest = null;
    bindAutoHistory(autoHistory);
    restoreFloatingPosition(toggle);
    positionPanelNearToggle(toggle, panel);
    close.addEventListener("click", () => {
      panel.hidden = true;
    });
    refresh.addEventListener("click", async () => {
      latest = await withBusy(refresh, status, "\u5237\u65B0\u4E2D...", () => collectRestaurantData({ debug: debug.checked, saveMenuHistory: isAutoHistoryOn() }));
      renderPreview(body, status, latest);
    });
    download.addEventListener("click", async () => {
      latest || (latest = await withBusy(download, status, "\u4E0B\u8F7D\u524D\u5237\u65B0\u4E2D...", () => collectRestaurantData({ debug: debug.checked, saveMenuHistory: isAutoHistoryOn() })));
      downloadJson(latest);
      status.textContent = "\u5DF2\u4E0B\u8F7D JSON";
    });
    makeDraggable(toggle, panel, () => togglePanel(toggle, panel));
    toggle.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      togglePanel(toggle, panel);
    });
    window.addEventListener("resize", () => {
      clampTogglePosition(toggle);
      positionPanelNearToggle(toggle, panel);
      saveFloatingPosition(toggle);
    });
  }
  function mountInlinePanel() {
    const existing = document.getElementById(inlineId);
    if (!currentBuildingId(location.pathname)) {
      existing == null ? void 0 : existing.remove();
      return;
    }
    if ((existing == null ? void 0 : existing.dataset.path) === location.pathname && existing.isConnected) return;
    existing == null ? void 0 : existing.remove();
    const card = document.createElement("section");
    card.id = inlineId;
    card.className = "sc-rt-inline";
    card.dataset.path = location.pathname;
    card.innerHTML = `
    <header><strong>\u9910\u9986\u6570\u636E</strong></header>
    <div class="sc-rt-actions">
      <button class="sc-rt-refresh" type="button">\u5237\u65B0\u9884\u89C8</button>
      <button class="sc-rt-download" type="button">\u4E0B\u8F7D JSON</button>
      <button class="sc-rt-auto-history" type="button" aria-pressed="false"></button>
      <label class="sc-rt-debug"><input class="sc-rt-debug-input" type="checkbox"> debug</label>
    </div>
    <div class="sc-rt-status">\u5EFA\u7B51 ${currentBuildingId(location.pathname)} \xB7 \u7B49\u5F85\u5237\u65B0</div>
    <div class="sc-rt-body"></div>
  `;
    const mount = findInlineMount(document);
    if (mount.method === "before") mount.target.before(card);
    else mount.target.prepend(card);
    bindTool(card);
  }
  function bindTool(root) {
    const refresh = root.querySelector(".sc-rt-refresh");
    const download = root.querySelector(".sc-rt-download");
    const status = root.querySelector(".sc-rt-status");
    const body = root.querySelector(".sc-rt-body");
    const debug = root.querySelector(".sc-rt-debug-input");
    const autoHistory = root.querySelector(".sc-rt-auto-history");
    let latest = null;
    bindAutoHistory(autoHistory);
    refresh.addEventListener("click", async () => {
      latest = await withBusy(refresh, status, "\u5237\u65B0\u4E2D...", () => collectRestaurantData({ debug: debug.checked, saveMenuHistory: isAutoHistoryOn() }));
      renderPreview(body, status, latest);
    });
    download.addEventListener("click", async () => {
      latest || (latest = await withBusy(download, status, "\u4E0B\u8F7D\u524D\u5237\u65B0\u4E2D...", () => collectRestaurantData({ debug: debug.checked, saveMenuHistory: isAutoHistoryOn() })));
      downloadJson(latest);
      status.textContent = "\u5DF2\u4E0B\u8F7D JSON";
    });
  }
  async function withBusy(button, status, text, fn) {
    const oldText = button.textContent;
    button.disabled = true;
    button.textContent = text;
    status.textContent = text;
    try {
      return await fn();
    } finally {
      button.disabled = false;
      button.textContent = oldText;
    }
  }
  function renderPreview(body, status, data) {
    const runs = data.previousRuns || [];
    const rows = previewRuns(runs);
    const skipped = data.skipped.map((item) => `${item.name}: ${item.reason}`).join("; ");
    const errors = data.errors.map((item) => `${item.url} ${item.status}`).join("; ");
    status.textContent = `${data.meta.mode === "building" ? `\u5EFA\u7B51 ${data.meta.buildingId}` : "\u5168\u90E8\u9910\u5385"} \xB7 ${data.meta.generatedAtUtc}`;
    if (data.meta.mode === "all-restaurants") {
      body.innerHTML = renderRestaurantList(data, skipped, errors);
      return;
    }
    body.innerHTML = `
    <div class="sc-rt-meta">
      ${renderRunSummary(runs)}
      ${skipped ? `<div>\u8DF3\u8FC7: ${escapeHtml(skipped)}</div>` : ""}
      ${errors ? `<div class="sc-rt-error">\u9519\u8BEF: ${escapeHtml(errors)}</div>` : ""}
      ${data.targetRestaurant ? `<p>${escapeHtml(data.targetRestaurant.name)} \xB7 size ${escapeHtml(data.targetRestaurant.size)} \xB7 menu ${escapeHtml(data.targetRestaurant.menuPrice)}</p>` : ""}
    </div>
    ${renderCurrentMenu(data.targetRestaurant)}
    ${renderPresetPanel(data)}
    <div class="sc-rt-table-wrap"><table>
      <thead><tr><th>\u65F6\u95F4</th><th>\u72B6\u6001</th><th>\u8BC4\u5206</th><th>\u4E0A\u5EA7</th><th>\u83DC\u5355</th><th>COGS</th><th>\u5DE5\u8D44</th><th>\u603B\u6210\u672C</th><th>\u6536\u5165</th><th>\u5229\u6DA6</th><th>\u5229\u6DA6\u7387</th></tr></thead>
      <tbody>
        ${rows.length ? rows.map(
      (row) => `<tr class="sc-rt-run" data-run="${row.index}"><td title="${escapeHtml(row.fullDatetime)}">${escapeHtml(row.datetime)}</td><td><span class="sc-rt-badge ${badgeClass(row.status)}">${escapeHtml(row.status)}</span></td><td>${escapeHtml(row.rating)}</td><td>${escapeHtml(row.occupancy)}</td><td>${escapeHtml(row.menuPrice)}</td><td>${escapeHtml(row.cogs)}</td><td>${escapeHtml(row.wages)}</td><td>${escapeHtml(row.totalCost)}</td><td>${escapeHtml(row.revenue)}</td><td>${escapeHtml(row.profit)}</td><td>${escapeHtml(row.profitMargin)}</td></tr>`
    ).join("") : `<tr><td colspan="11">\u6CA1\u6709 restaurant runs \u6570\u636E</td></tr>`}
      </tbody>
    </table></div>
    <div class="sc-rt-detail"></div>
  `;
    body.querySelectorAll(".sc-rt-run").forEach((row) => {
      row.addEventListener("click", () => showRunDetail(body, rows[Number(row.dataset.run)]));
    });
    bindPresetPanel(body, data);
  }
  function renderRestaurantList(data, skipped, errors) {
    return `
    <div class="sc-rt-meta">
      <div>\u9910\u5385: ${data.restaurants.length}</div>
      ${skipped ? `<div>\u8DF3\u8FC7: ${escapeHtml(skipped)}</div>` : ""}
      ${errors ? `<div class="sc-rt-error">\u9519\u8BEF: ${escapeHtml(errors)}</div>` : ""}
    </div>
    <div class="sc-rt-table-wrap"><table>
      <thead><tr><th>ID</th><th>\u540D\u79F0</th><th>\u89C4\u6A21</th><th>\u7C7B\u578B</th><th>\u8BC4\u5206</th><th>\u83DC\u5355</th><th>\u4E0A\u5EA7</th><th>\u5F00\u95E8</th><th>\u4E0A\u4E00\u8F6E\u5229\u6DA6</th></tr></thead>
      <tbody>
        ${data.restaurants.length ? data.restaurants.map((restaurant) => {
      var _a, _b;
      return `<tr><td>${escapeHtml(restaurant.buildingId)}</td><td>${escapeHtml(restaurant.name)}</td><td>${escapeHtml(restaurant.size)}</td><td>${restaurant.isLuxury ? "\u8C6A\u534E" : "\u7ECF\u6D4E"}</td><td>${escapeHtml(restaurant.rating)}</td><td>${escapeHtml(restaurant.menuPrice)}</td><td>${escapeHtml(formatPercent(restaurant.occupancy))}</td><td>${((_a = restaurant.openState) == null ? void 0 : _a.restaurantOpen) ? "\u8425\u4E1A\u4E2D" : "--"}</td><td>${escapeHtml(formatMoney((_b = restaurant.latestRun) == null ? void 0 : _b.profit))}</td></tr>`;
    }).join("") : `<tr><td colspan="9">\u6CA1\u6709\u9910\u5385\u6570\u636E</td></tr>`}
      </tbody>
    </table></div>
  `;
  }
  function renderPresetPanel(data) {
    if (!data.targetRestaurant) return "";
    const options = menuPresets().map((preset) => `<option value="${escapeHtml(preset.id)}">${escapeHtml(preset.name)}</option>`).join("");
    return `
    <div class="sc-rt-presets">
      <input class="sc-rt-preset-name" placeholder="\u9884\u8BBE\u540D">
      <button class="sc-rt-save-preset" type="button">\u624B\u52A8\u4FDD\u5B58\u9884\u8BBE</button>
      <select class="sc-rt-preset-select"><option value="">\u9009\u62E9\u9884\u8BBE</option>${options}</select>
      <button class="sc-rt-delete-preset" type="button">\u5220\u9664</button>
      <div class="sc-rt-preset-detail"></div>
    </div>
  `;
  }
  function bindAutoHistory(button) {
    if (!button) return;
    const render = () => {
      const on = isAutoHistoryOn();
      button.textContent = on ? "\u81EA\u52A8\u8BB0\u5F55: \u5F00" : "\u81EA\u52A8\u8BB0\u5F55: \u5173";
      button.setAttribute("aria-pressed", String(on));
    };
    button.addEventListener("click", () => {
      localStorage.setItem(autoHistoryKey, isAutoHistoryOn() ? "0" : "1");
      document.querySelectorAll(".sc-rt-auto-history").forEach((item) => {
        item.textContent = localStorage.getItem(autoHistoryKey) === "1" ? "\u81EA\u52A8\u8BB0\u5F55: \u5F00" : "\u81EA\u52A8\u8BB0\u5F55: \u5173";
        item.setAttribute("aria-pressed", String(localStorage.getItem(autoHistoryKey) === "1"));
      });
    });
    render();
  }
  function isAutoHistoryOn() {
    return localStorage.getItem(autoHistoryKey) === "1";
  }
  function bindPresetPanel(body, data) {
    const save = body.querySelector(".sc-rt-save-preset");
    if (!save) return;
    const name = body.querySelector(".sc-rt-preset-name");
    const select = body.querySelector(".sc-rt-preset-select");
    const detail = body.querySelector(".sc-rt-preset-detail");
    save.addEventListener("click", () => {
      const preset = saveMenuPreset(name.value.trim(), data.targetRestaurant);
      if (!preset) return;
      detail.textContent = `\u5DF2\u4FDD\u5B58: ${preset.name}`;
      renderPreview(body, body.closest("section").querySelector(".sc-rt-status"), __spreadProps(__spreadValues({}, data), { menuPresets: menuPresets() }));
    });
    select.addEventListener("change", () => showPresetDetail(detail, select.value));
    body.querySelector(".sc-rt-delete-preset").addEventListener("click", () => {
      if (!select.value) return;
      deleteMenuPreset(select.value);
      renderPreview(body, body.closest("section").querySelector(".sc-rt-status"), __spreadProps(__spreadValues({}, data), { menuPresets: menuPresets() }));
    });
  }
  function showPresetDetail(detail, id) {
    const preset = menuPresets().find((item) => item.id === id);
    detail.innerHTML = preset ? `
        <div>\u83DC\u5355\u4EF7 ${escapeHtml(preset.menuPrice)} \xB7 ${escapeHtml(preset.isLuxury ? "\u8C6A\u534E" : "\u7ECF\u6D4E")} \xB7 \u4FDD\u5B58\u81EA ${escapeHtml(preset.sourceBuildingId)}</div>
        ${renderMenu(preset.menu)}
      ` : "";
  }
  function renderCurrentMenu(restaurant) {
    if (!restaurant) return "";
    return `
    <section class="sc-rt-menu">
      <div class="sc-rt-menu-head">
        <strong>\u5F53\u524D\u83DC\u5355</strong>
        <span>\u83DC\u5355\u4EF7 ${escapeHtml(restaurant.menuPrice)} \xB7 ${escapeHtml(restaurant.isLuxury ? "\u8C6A\u534E" : "\u7ECF\u6D4E")}</span>
      </div>
      ${renderMenu(restaurant.menu)}
    </section>
  `;
  }
  function renderMenu(menu) {
    if (!menu) return `<div class="sc-rt-empty">\u6CA1\u6709\u83DC\u5355\u6570\u636E</div>`;
    return `
    <div class="sc-rt-menu-grid">
      ${renderMenuGroup("\u6C99\u62C9\u5427", menu.saladBar)}
      ${renderMenuGroup("\u4E3B\u83DC", menu.mains)}
      ${renderMenuGroup("\u996E\u6599", menu.drinks)}
    </div>
  `;
  }
  function renderMenuGroup(label, items) {
    return `
    <div class="sc-rt-menu-group">
      <strong>${label}</strong>
      ${Array.isArray(items) && items.length ? items.map(renderMenuItem).join("") : `<div><span>--</span><span>--</span><span>--</span><span>--</span></div>`}
    </div>
  `;
  }
  function renderMenuItem(item) {
    var _a;
    const kind = (_a = item.kind) != null ? _a : "--";
    const name = foodName(kind) || "\u672A\u77E5";
    const code = `#${kind}`;
    const tier = item.serving || "--";
    const quality = item.quality;
    const qLabel = quality == null ? "--" : typeof quality === "number" ? `Q${quality}` : String(quality);
    return `
    <div>
      <span class="sc-rt-name">${escapeHtml(name)}</span>
      <span class="sc-rt-code">${escapeHtml(code)}</span>
      <span class="sc-rt-tier">${escapeHtml(tier)}</span>
      <span class="sc-rt-q">${escapeHtml(qLabel)}</span>
    </div>
  `;
  }
  function renderRunSummary(runs) {
    const summary = runSummary(runs);
    return `
    <div class="sc-rt-summary">
      <span>\u6700\u8FD1 ${summary.count} \u6B21</span>
      <span>\u5E73\u5747\u4E0A\u5EA7 ${formatPercent(summary.averageOccupancy)}</span>
      <span>\u5E73\u5747\u5229\u6DA6 ${formatMoney(summary.averageProfit)}</span>
      <span>\u6700\u597D ${formatMoney(summary.bestProfit)}</span>
      <span>\u6700\u5DEE ${formatMoney(summary.worstProfit)}</span>
      <span>${summary.currentStatus}</span>
    </div>
  `;
  }
  function showRunDetail(body, row) {
    const detail = body.querySelector(".sc-rt-detail");
    const moved = scrollToHistoricalRun(row.raw);
    detail.innerHTML = `
    <div><strong>${escapeHtml(row.datetime || "\u5DF2\u9009\u62E9")}</strong>${moved ? " \xB7 \u5DF2\u5B9A\u4F4D\u5386\u53F2\u533A\u57DF" : ""}</div>
    <div>\u72B6\u6001: ${escapeHtml(row.status)} \xB7 \u8BC4\u5206: ${escapeHtml(row.rating)} \xB7 \u4E0A\u5EA7\u7387: ${escapeHtml(row.occupancy)}</div>
    <div>\u83DC\u5355\u4EF7: ${escapeHtml(row.menuPrice)} \xB7 \u6536\u5165: ${escapeHtml(row.revenue)} \xB7 \u5229\u6DA6: ${escapeHtml(row.profit)} \xB7 \u5229\u6DA6\u7387: ${escapeHtml(row.profitMargin)}</div>
    <div>\u83DC\u54C1\u6210\u672C: ${escapeHtml(row.cogs)} \xB7 \u5DE5\u8D44: ${escapeHtml(row.wages)} \xB7 \u603B\u6210\u672C: ${escapeHtml(row.totalCost)}</div>
    ${row.review ? `<p>${escapeHtml(row.review)}</p>` : ""}
  `;
  }
  function badgeClass(status) {
    if (status === "\u672A\u7ED3\u7B97") return "sc-rt-pending";
    if (status === "\u4E8F\u635F") return "sc-rt-loss";
    return "sc-rt-profit";
  }
  function makeDraggable(toggle, panel, onClick) {
    let active = false;
    let moved = false;
    let startX = 0;
    let startY = 0;
    let originX = 0;
    let originY = 0;
    toggle.addEventListener("pointerdown", (event) => {
      active = true;
      moved = false;
      startX = event.clientX;
      startY = event.clientY;
      const rect = toggle.getBoundingClientRect();
      originX = rect.left;
      originY = rect.top;
      toggle.setPointerCapture(event.pointerId);
    });
    toggle.addEventListener("pointermove", (event) => {
      if (!active || !toggle.hasPointerCapture(event.pointerId)) return;
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
      if (!moved) return;
      setTogglePosition(toggle, originX + dx, originY + dy);
      positionPanelNearToggle(toggle, panel);
    });
    const finish = (event, cancelled = false) => {
      if (!active) return;
      active = false;
      if (toggle.hasPointerCapture(event.pointerId)) toggle.releasePointerCapture(event.pointerId);
      if (moved) saveFloatingPosition(toggle);
      else if (!cancelled) onClick();
    };
    toggle.addEventListener("pointerup", finish);
    toggle.addEventListener("pointercancel", (event) => finish(event, true));
    toggle.addEventListener("lostpointercapture", () => {
      active = false;
    });
  }
  function togglePanel(toggle, panel) {
    panel.hidden = !panel.hidden;
    if (!panel.hidden) positionPanelNearToggle(toggle, panel);
  }
  function restoreFloatingPosition(toggle) {
    try {
      const position = JSON.parse(localStorage.getItem(floatingPositionKey) || "null");
      if (position && Number.isFinite(position.x) && Number.isFinite(position.y)) {
        setTogglePosition(toggle, position.x, position.y);
      }
    } catch (_) {
    }
  }
  function saveFloatingPosition(toggle) {
    const rect = toggle.getBoundingClientRect();
    try {
      localStorage.setItem(floatingPositionKey, JSON.stringify({ x: Math.round(rect.left), y: Math.round(rect.top) }));
    } catch (_) {
    }
  }
  function clampTogglePosition(toggle) {
    const rect = toggle.getBoundingClientRect();
    setTogglePosition(toggle, rect.left, rect.top);
  }
  function setTogglePosition(toggle, x, y) {
    const maxX = window.innerWidth - toggle.offsetWidth - floatingMargin;
    const maxY = window.innerHeight - toggle.offsetHeight - floatingMargin;
    toggle.style.left = `${clamp(x, floatingMargin, maxX)}px`;
    toggle.style.top = `${clamp(y, floatingMargin, maxY)}px`;
    toggle.style.right = "auto";
    toggle.style.bottom = "auto";
  }
  function positionPanelNearToggle(toggle, panel) {
    const toggleRect = toggle.getBoundingClientRect();
    const panelWidth = panel.offsetWidth || Math.min(520, window.innerWidth - 36);
    const panelHeight = panel.offsetHeight || Math.min(620, window.innerHeight - 154);
    const opensLeft = toggleRect.left > window.innerWidth / 2;
    const opensUp = toggleRect.top > window.innerHeight / 2;
    const left = opensLeft ? toggleRect.left - panelWidth - panelGap : toggleRect.right + panelGap;
    const top = opensUp ? toggleRect.top - panelHeight - panelGap : toggleRect.bottom + panelGap;
    panel.style.left = `${clamp(left, floatingMargin, window.innerWidth - panelWidth - floatingMargin)}px`;
    panel.style.top = `${clamp(top, floatingMargin, window.innerHeight - panelHeight - floatingMargin)}px`;
    panel.style.right = "auto";
    panel.style.bottom = "auto";
  }
  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), Math.max(min, max));
  }
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  }
  function addStyles() {
    if (document.getElementById("sc-rt-style")) return;
    const style = document.createElement("style");
    style.id = "sc-rt-style";
    style.textContent = `
    #sc-restaurant-tool{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:13px}
    .sc-rt-toggle{position:fixed;right:18px;bottom:76px;z-index:2147483647;width:46px;height:46px;border:1px solid rgba(255,255,255,.45);border-radius:50%;background:linear-gradient(145deg,#1f2937,#0f766e);color:#fff;font-weight:800;box-shadow:0 8px 22px rgba(15,23,42,.26);cursor:pointer;opacity:.86;touch-action:none}
    .sc-rt-toggle:hover{opacity:1}
    .sc-rt-panel{position:fixed;right:18px;bottom:130px;z-index:2147483647;width:min(540px,calc(100vw - 36px));max-height:min(640px,calc(100vh - 36px));overflow:auto;background:#fff;color:#1f2937;border:1px solid #cbd5e1;border-radius:8px;box-shadow:0 18px 44px rgba(15,23,42,.24)}
    .sc-rt-inline{margin:0 0 12px;background:#fff;color:#1f2937;border:1px solid #d1d5db;border-radius:8px;box-shadow:0 2px 10px rgba(0,0,0,.12);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:13px}
    .sc-rt-panel header,.sc-rt-inline header{display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-bottom:1px solid #e5e7eb;background:#f8fafc}
    .sc-rt-close{border:0;background:transparent;font-size:16px;cursor:pointer;color:#6b7280}
    .sc-rt-actions{display:flex;flex-wrap:wrap;gap:8px;padding:10px 12px}
    .sc-rt-debug{display:flex;align-items:center;gap:4px;color:#6b7280;font-size:12px}
    .sc-rt-actions button{padding:7px 10px;border:1px solid #cbd5e1;border-radius:6px;background:#f8fafc;cursor:pointer}
    .sc-rt-actions button[aria-pressed="true"]{background:#dcfce7;border-color:#86efac;color:#166534}
    .sc-rt-actions button:disabled{opacity:.6;cursor:default}
    .sc-rt-status,.sc-rt-meta{padding:0 12px 10px;color:#4b5563}
    .sc-rt-error{color:#b91c1c}
    .sc-rt-meta p{margin:8px 0 0;line-height:1.4}
    .sc-rt-presets{display:flex;flex-wrap:wrap;gap:8px;padding:0 12px 10px;align-items:center}
    .sc-rt-presets input,.sc-rt-presets select{padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px}
    .sc-rt-preset-detail{flex-basis:100%;color:#4b5563;font-size:12px}
    .sc-rt-menu{margin:0 12px 10px;padding:10px;border:1px solid #e5e7eb;border-radius:6px;background:#fbfdff}
    .sc-rt-menu-head{display:flex;justify-content:space-between;gap:10px;margin-bottom:8px;color:#374151}
    .sc-rt-menu-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
    .sc-rt-menu-group{border:1px solid #e5e7eb;border-radius:6px;background:#fff;overflow:hidden}
    .sc-rt-menu-group strong{display:block;padding:6px 8px;background:#f9fafb}
    .sc-rt-menu-group div{display:flex;justify-content:space-between;gap:8px;padding:6px 8px;border-top:1px solid #f3f4f6}
    .sc-rt-q{color:#6366f1;font-weight:600}
    .sc-rt-menu-group b{display:block;font-weight:650}
    .sc-rt-empty{color:#6b7280}
    .sc-rt-summary{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}
    .sc-rt-summary span{padding:3px 7px;background:#f3f4f6;border-radius:999px}
    .sc-rt-table-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch}
    .sc-rt-body table{width:100%;border-collapse:collapse}
    .sc-rt-body th,.sc-rt-body td{padding:7px 8px;border-top:1px solid #e5e7eb;text-align:left;vertical-align:top}
    .sc-rt-body th{font-weight:700;background:#f9fafb}
    .sc-rt-run{cursor:pointer}
    .sc-rt-run:hover{background:#f3f4f6}
    .sc-rt-badge{display:inline-block;padding:2px 6px;border-radius:999px;font-size:12px}
    .sc-rt-profit{background:#dcfce7;color:#166534}
    .sc-rt-loss{background:#fee2e2;color:#991b1b}
    .sc-rt-pending{background:#fef3c7;color:#92400e}
    .sc-rt-detail{padding:10px 12px;border-top:1px solid #e5e7eb;color:#374151}
    .sc-rt-detail p{margin:6px 0 0}
    .sc-rt-highlight{outline:3px solid #f59e0b;outline-offset:3px;transition:outline-color .2s}
    @media (max-width:640px){
      .sc-rt-panel{left:8px!important;right:8px!important;top:auto!important;bottom:8px!important;width:auto;max-height:calc(100vh - 84px)}
      .sc-rt-inline{font-size:12px}
      .sc-rt-actions button,.sc-rt-debug{flex:1 1 calc(50% - 8px);justify-content:center}
      .sc-rt-presets input,.sc-rt-presets select,.sc-rt-presets button{flex:1 1 100%;min-width:0}
      .sc-rt-menu{margin:0 8px 10px;padding:8px}
      .sc-rt-menu-grid{grid-template-columns:1fr}
      .sc-rt-menu-head{display:block}
      .sc-rt-body table{min-width:760px}
      .sc-rt-body th,.sc-rt-body td{padding:6px}
    }
  `;
    document.head.appendChild(style);
  }

  // src/main.js
  var timer = 0;
  function scheduleMount() {
    clearTimeout(timer);
    timer = setTimeout(mountRestaurantTool, 100);
  }
  function init() {
    if (document.body) {
      scheduleMount();
      watchPageChanges();
      return;
    }
    document.addEventListener("DOMContentLoaded", init, { once: true });
  }
  function watchPageChanges() {
    if (window.__scRestaurantToolWatching) return;
    window.__scRestaurantToolWatching = true;
    for (const name of ["pushState", "replaceState"]) {
      const original = history[name];
      history[name] = function(...args) {
        const result = original.apply(this, args);
        scheduleMount();
        return result;
      };
    }
    window.addEventListener("popstate", scheduleMount);
    new MutationObserver(scheduleMount).observe(document.body, { childList: true, subtree: true });
  }
  startCapture();
  init();
})();
