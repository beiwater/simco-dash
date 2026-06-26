// ==UserScript==
// @name         SimCompanies Restaurant Tool
// @namespace    https://www.simcompanies.com/
// @version      0.1.3
// @description  Preview and download current SimCompanies restaurant API data.
// @match        https://www.simcompanies.com/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(() => {
  // src/capture.js
  var captured = {
    authData: null,
    buildings: null,
    restaurantRuns: /* @__PURE__ */ new Map()
  };
  var listeners = [];
  function startCapture() {
    hookFetch();
    hookXhr();
  }
  function capturedSnapshot(buildingId) {
    return {
      authData: captured.authData,
      buildings: captured.buildings,
      restaurantRuns: buildingId ? captured.restaurantRuns.get(String(buildingId)) || null : null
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
        if (snap.authData || snap.buildings || snap.restaurantRuns) done();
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
    return (_b = (_a = pathname.match(/\/b\/(\d+)\//)) == null ? void 0 : _a[1]) != null ? _b : null;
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
  async function collectRestaurantData() {
    const errors = [];
    const skipped = [];
    const downloadedAtUtc = (/* @__PURE__ */ new Date()).toISOString();
    const buildingId = currentBuildingId(location.pathname);
    const pageSnapshot = readPageSnapshot(document);
    const before = capturedSnapshot(buildingId);
    const authData = before.authData || await getJson("/api/v3/companies/auth-data/", errors);
    const buildings = before.buildings || await getJson("/api/v2/companies/me/buildings/", errors);
    const restaurantRuns = buildingId ? before.restaurantRuns || await getJson(`/api/v2/companies/buildings/${buildingId}/restaurant-runs/`, errors) : (skipped.push({ name: "restaurantRuns", reason: "missing buildingId" }), []);
    const after = authData && buildings && (restaurantRuns || !buildingId) ? capturedSnapshot(buildingId) : await waitForCapture(buildingId);
    const finalAuthData = authData || after.authData;
    const finalBuildings = buildings || after.buildings;
    const finalRestaurantRuns = restaurantRuns || after.restaurantRuns || [];
    return {
      downloadedAtUtc,
      pageUrl: location.href,
      buildingId,
      authData: finalAuthData,
      buildings: finalBuildings,
      restaurantRuns: finalRestaurantRuns,
      pageSnapshot,
      errors: errors.filter((error) => !isRecoveredError(error, finalAuthData, finalBuildings, finalRestaurantRuns)),
      skipped
    };
  }
  function isRecoveredError(error, authData, buildings, restaurantRuns) {
    if (authData && error.url === "/api/v3/companies/auth-data/") return true;
    if (buildings && error.url === "/api/v2/companies/me/buildings/") return true;
    if (restaurantRuns.length && error.url.includes("/restaurant-runs/")) return true;
    return false;
  }

  // src/download.js
  function utcFileStamp(date) {
    return date.toISOString().replace(/[:.]/g, "-");
  }
  function downloadJson(data) {
    const stamp = utcFileStamp(/* @__PURE__ */ new Date());
    const id = data.buildingId || "no-building";
    const blob = new Blob([JSON.stringify(data)]);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `simcompanies-restaurant-${id}-${stamp}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  // src/runs.js
  var money = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
  function runProfit(run) {
    if (run.profit != null) return run.profit;
    if (run.revenue == null) return "";
    return Number(run.revenue || 0) - Number(run.cogs || 0) - Number(run.wages || 0);
  }
  function previewRuns(runs, limit = 8) {
    return (Array.isArray(runs) ? runs : []).slice(0, limit).map((run, index) => {
      var _a, _b, _c, _d;
      return {
        index,
        raw: run,
        datetime: run.datetime || "",
        rating: (_b = (_a = run.newRating) != null ? _a : run.rating) != null ? _b : "",
        occupancy: (_c = run.occupancy) != null ? _c : "",
        menuPrice: (_d = run.menuPrice) != null ? _d : "",
        cogs: run.cogs == null ? "" : `$${money.format(run.cogs)}`,
        wages: run.wages == null ? "" : `$${money.format(run.wages)}`,
        revenue: run.revenue == null ? "" : `$${money.format(run.revenue)}`,
        profit: runProfit(run) === "" ? "" : `$${money.format(runProfit(run))}`,
        review: run.review || ""
      };
    });
  }

  // src/ui.js
  var rootId = "sc-restaurant-tool";
  var inlineId = "sc-restaurant-tool-inline";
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
    let latest = null;
    let dragged = false;
    toggle.addEventListener("click", () => {
      if (dragged) {
        dragged = false;
        return;
      }
      panel.hidden = !panel.hidden;
    });
    close.addEventListener("click", () => {
      panel.hidden = true;
    });
    refresh.addEventListener("click", async () => {
      latest = await withBusy(refresh, status, "\u5237\u65B0\u4E2D...", collectRestaurantData);
      renderPreview(body, status, latest);
    });
    download.addEventListener("click", async () => {
      latest || (latest = await withBusy(download, status, "\u4E0B\u8F7D\u524D\u5237\u65B0\u4E2D...", collectRestaurantData));
      downloadJson(latest);
      status.textContent = "\u5DF2\u4E0B\u8F7D JSON";
    });
    makeDraggable(toggle, panel, () => {
      dragged = true;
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
    let latest = null;
    refresh.addEventListener("click", async () => {
      latest = await withBusy(refresh, status, "\u5237\u65B0\u4E2D...", collectRestaurantData);
      renderPreview(body, status, latest);
    });
    download.addEventListener("click", async () => {
      latest || (latest = await withBusy(download, status, "\u4E0B\u8F7D\u524D\u5237\u65B0\u4E2D...", collectRestaurantData));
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
    var _a, _b;
    const rows = previewRuns(data.restaurantRuns);
    const skipped = data.skipped.map((item) => `${item.name}: ${item.reason}`).join("; ");
    const errors = data.errors.map((item) => `${item.url} ${item.status}`).join("; ");
    status.textContent = `\u5EFA\u7B51 ${data.buildingId || "\u65E0"} \xB7 ${data.downloadedAtUtc}`;
    body.innerHTML = `
    <div class="sc-rt-meta">
      <div>Runs: ${Array.isArray(data.restaurantRuns) ? data.restaurantRuns.length : 0}</div>
      ${skipped ? `<div>\u8DF3\u8FC7: ${escapeHtml(skipped)}</div>` : ""}
      ${errors ? `<div class="sc-rt-error">\u9519\u8BEF: ${escapeHtml(errors)}</div>` : ""}
      ${((_b = (_a = data.pageSnapshot) == null ? void 0 : _a.summary) == null ? void 0 : _b.text) ? `<p>${escapeHtml(data.pageSnapshot.summary.text.slice(0, 220))}</p>` : ""}
    </div>
    <table>
      <thead><tr><th>\u65F6\u95F4</th><th>\u8BC4\u5206</th><th>\u4E0A\u5EA7</th><th>\u83DC\u5355</th><th>\u6210\u672C</th><th>\u6536\u5165</th><th>\u5229\u6DA6</th></tr></thead>
      <tbody>
        ${rows.length ? rows.map(
      (row) => `<tr class="sc-rt-run" data-run="${row.index}"><td>${escapeHtml(row.datetime)}</td><td>${escapeHtml(row.rating)}</td><td>${escapeHtml(row.occupancy)}</td><td>${escapeHtml(row.menuPrice)}</td><td>${escapeHtml(row.cogs || row.wages)}</td><td>${escapeHtml(row.revenue)}</td><td>${escapeHtml(row.profit)}</td></tr>`
    ).join("") : `<tr><td colspan="7">\u6CA1\u6709 restaurant runs \u6570\u636E</td></tr>`}
      </tbody>
    </table>
    <div class="sc-rt-detail"></div>
  `;
    body.querySelectorAll(".sc-rt-run").forEach((row) => {
      row.addEventListener("click", () => showRunDetail(body, rows[Number(row.dataset.run)]));
    });
  }
  function showRunDetail(body, row) {
    const detail = body.querySelector(".sc-rt-detail");
    const moved = scrollToHistoricalRun(row.raw);
    detail.innerHTML = `
    <div><strong>${escapeHtml(row.datetime || "\u5DF2\u9009\u62E9")}</strong>${moved ? " \xB7 \u5DF2\u5B9A\u4F4D\u5386\u53F2\u533A\u57DF" : ""}</div>
    <div>\u83DC\u5355\u4EF7: ${escapeHtml(row.menuPrice)} \xB7 \u6536\u5165: ${escapeHtml(row.revenue)} \xB7 \u5229\u6DA6: ${escapeHtml(row.profit)}</div>
    <div>COGS: ${escapeHtml(row.cogs)} \xB7 \u5DE5\u8D44: ${escapeHtml(row.wages)}</div>
    ${row.review ? `<p>${escapeHtml(row.review)}</p>` : ""}
  `;
  }
  function makeDraggable(toggle, panel, onDrag) {
    let moved = false;
    let startX = 0;
    let startY = 0;
    let originX = 0;
    let originY = 0;
    toggle.addEventListener("pointerdown", (event) => {
      moved = false;
      startX = event.clientX;
      startY = event.clientY;
      const rect = toggle.getBoundingClientRect();
      originX = rect.left;
      originY = rect.top;
      toggle.setPointerCapture(event.pointerId);
    });
    toggle.addEventListener("pointermove", (event) => {
      if (!toggle.hasPointerCapture(event.pointerId)) return;
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
      if (!moved) return;
      onDrag();
      toggle.style.left = `${originX + dx}px`;
      toggle.style.top = `${originY + dy}px`;
      toggle.style.right = "auto";
      toggle.style.bottom = "auto";
      panel.style.right = "auto";
      panel.style.left = `${originX + dx}px`;
      panel.style.bottom = `${window.innerHeight - originY + 10}px`;
    });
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
    .sc-rt-toggle{position:fixed;right:18px;bottom:76px;z-index:2147483647;width:44px;height:44px;border:0;border-radius:50%;background:#1f2937;color:#fff;font-weight:700;box-shadow:0 4px 14px rgba(0,0,0,.22);cursor:pointer;opacity:.78}
    .sc-rt-toggle:hover{opacity:1}
    .sc-rt-panel{position:fixed;right:18px;bottom:130px;z-index:2147483647;width:min(520px,calc(100vw - 36px));max-height:min(620px,calc(100vh - 154px));overflow:auto;background:#fff;color:#1f2937;border:1px solid #d1d5db;border-radius:8px;box-shadow:0 12px 32px rgba(0,0,0,.24)}
    .sc-rt-inline{margin:0 0 12px;background:#fff;color:#1f2937;border:1px solid #d1d5db;border-radius:8px;box-shadow:0 2px 10px rgba(0,0,0,.12);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:13px}
    .sc-rt-panel header,.sc-rt-inline header{display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-bottom:1px solid #e5e7eb}
    .sc-rt-close{border:0;background:transparent;font-size:16px;cursor:pointer;color:#6b7280}
    .sc-rt-actions{display:flex;gap:8px;padding:10px 12px}
    .sc-rt-actions button{padding:7px 10px;border:1px solid #cbd5e1;border-radius:6px;background:#f8fafc;cursor:pointer}
    .sc-rt-actions button:disabled{opacity:.6;cursor:default}
    .sc-rt-status,.sc-rt-meta{padding:0 12px 10px;color:#4b5563}
    .sc-rt-error{color:#b91c1c}
    .sc-rt-meta p{margin:8px 0 0;line-height:1.4}
    .sc-rt-body table{width:100%;border-collapse:collapse}
    .sc-rt-body th,.sc-rt-body td{padding:7px 8px;border-top:1px solid #e5e7eb;text-align:left;vertical-align:top}
    .sc-rt-body th{font-weight:700;background:#f9fafb}
    .sc-rt-run{cursor:pointer}
    .sc-rt-run:hover{background:#f3f4f6}
    .sc-rt-detail{padding:10px 12px;border-top:1px solid #e5e7eb;color:#374151}
    .sc-rt-detail p{margin:6px 0 0}
    .sc-rt-highlight{outline:3px solid #f59e0b;outline-offset:3px;transition:outline-color .2s}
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
