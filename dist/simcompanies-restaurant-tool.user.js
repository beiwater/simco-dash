// ==UserScript==
// @name         SimCompanies Restaurant Tool
// @namespace    https://www.simcompanies.com/
// @version      0.1.1
// @description  Preview and download current SimCompanies restaurant API data.
// @match        https://www.simcompanies.com/*
// @grant        none
// ==/UserScript==

(() => {
  // src/page.js
  var SELECTORS = {
    panel: "#page > div > div > div > div.col-md-9.col-sm-8 > div > div > div > div:nth-child(2)",
    summary: "#page > div > div > div > div.col-md-9.col-sm-8 > div > div > div > div:nth-child(2) > div.row > div:nth-child(1)",
    chart: "#page > div > div > div > div.col-md-9.col-sm-8 > div > div > div > div:nth-child(2) > div.row > div:nth-child(2) > div > div > div:nth-child(1) > canvas"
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
      chart: read(SELECTORS.chart)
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
    const authData = await getJson("/api/v3/companies/auth-data/", errors);
    const buildings = await getJson("/api/v2/companies/me/buildings/", errors);
    const restaurantRuns = buildingId ? await getJson(`/api/v2/companies/buildings/${buildingId}/restaurant-runs/`, errors) : (skipped.push({ name: "restaurantRuns", reason: "missing buildingId" }), []);
    return {
      downloadedAtUtc,
      pageUrl: location.href,
      buildingId,
      authData,
      buildings,
      restaurantRuns,
      pageSnapshot,
      errors,
      skipped
    };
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
    return (Array.isArray(runs) ? runs : []).slice(0, limit).map((run) => {
      var _a, _b, _c;
      return {
        datetime: run.datetime || "",
        rating: (_b = (_a = run.newRating) != null ? _a : run.rating) != null ? _b : "",
        occupancy: (_c = run.occupancy) != null ? _c : "",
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
      mountInlineCard();
      return;
    }
    const root = document.createElement("div");
    root.id = rootId;
    root.innerHTML = `
    <button class="sc-rt-toggle" type="button">\u9910\u9986\u6570\u636E</button>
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
    mountInlineCard();
    const toggle = root.querySelector(".sc-rt-toggle");
    const panel = root.querySelector(".sc-rt-panel");
    const close = root.querySelector(".sc-rt-close");
    const refresh = root.querySelector(".sc-rt-refresh");
    const download = root.querySelector(".sc-rt-download");
    const status = root.querySelector(".sc-rt-status");
    const body = root.querySelector(".sc-rt-body");
    let latest = null;
    toggle.addEventListener("click", () => {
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
  }
  function mountInlineCard() {
    const existing = document.getElementById(inlineId);
    if ((existing == null ? void 0 : existing.dataset.path) === location.pathname && existing.isConnected) return;
    existing == null ? void 0 : existing.remove();
    const card = document.createElement("section");
    card.id = inlineId;
    card.className = "sc-rt-inline";
    card.dataset.path = location.pathname;
    card.innerHTML = cardHtml("\u9875\u9762\u5DE5\u5177");
    const mount = findInlineMount(document);
    if (mount.method === "before") mount.target.before(card);
    else mount.target.prepend(card);
    bindCard(card);
  }
  function bindCard(card) {
    const refresh = card.querySelector(".sc-rt-refresh");
    const download = card.querySelector(".sc-rt-download");
    const status = card.querySelector(".sc-rt-status");
    const body = card.querySelector(".sc-rt-body");
    let latest = null;
    status.textContent = `\u5EFA\u7B51 ${currentBuildingId(location.pathname) || "\u65E0"} \xB7 \u7B49\u5F85\u5237\u65B0`;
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
  function cardHtml(title) {
    return `
    <header><strong>SimCompanies ${title}</strong></header>
    <div class="sc-rt-actions">
      <button class="sc-rt-refresh" type="button">\u5237\u65B0\u9884\u89C8</button>
      <button class="sc-rt-download" type="button">\u4E0B\u8F7D JSON</button>
    </div>
    <div class="sc-rt-status">\u7B49\u5F85\u5237\u65B0</div>
    <div class="sc-rt-body"></div>
  `;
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
      <thead><tr><th>\u65F6\u95F4</th><th>\u8BC4\u5206</th><th>\u4E0A\u5EA7</th><th>\u6536\u5165</th><th>\u5229\u6DA6</th></tr></thead>
      <tbody>
        ${rows.length ? rows.map(
      (row) => `<tr><td>${escapeHtml(row.datetime)}</td><td>${escapeHtml(row.rating)}</td><td>${escapeHtml(row.occupancy)}</td><td>${escapeHtml(row.revenue)}</td><td>${escapeHtml(row.profit)}</td></tr>`
    ).join("") : `<tr><td colspan="5">\u6CA1\u6709 restaurant runs \u6570\u636E</td></tr>`}
      </tbody>
    </table>
  `;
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
    .sc-rt-toggle{position:fixed;right:16px;bottom:72px;z-index:2147483647;padding:10px 14px;border:0;border-radius:6px;background:#1677ff;color:#fff;font-weight:700;box-shadow:0 2px 10px rgba(0,0,0,.25);cursor:pointer}
    .sc-rt-panel{position:fixed;right:16px;bottom:120px;z-index:2147483647;width:min(560px,calc(100vw - 32px));max-height:min(680px,calc(100vh - 144px));overflow:auto;background:#fff;color:#1f2937;border:1px solid #d1d5db;border-radius:8px;box-shadow:0 12px 32px rgba(0,0,0,.28)}
    .sc-rt-inline{margin:0 0 12px;padding:0;background:#fff;color:#1f2937;border:1px solid #d1d5db;border-radius:8px;box-shadow:0 2px 10px rgba(0,0,0,.12);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:13px}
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
  init();
})();
