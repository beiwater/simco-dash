import { collectRestaurantData } from "./api.js";
import { downloadJson } from "./download.js";
import { foodLabel, foodName } from "./food.js";
import { currentBuildingId, findInlineMount, scrollToHistoricalRun } from "./page.js";
import { deleteMenuPreset, menuPresets, saveMenuPreset } from "./presets.js";
import { formatMoney, formatPercent, previewRuns, runSummary } from "./runs.js";

const rootId = "sc-restaurant-tool";
const inlineId = "sc-restaurant-tool-inline";
const floatingPositionKey = "scRestaurantToolFloatingPosition";
const autoHistoryKey = "scRestaurantAutoMenuHistory";
const floatingMargin = 8;
const panelGap = 10;

export function mountRestaurantTool() {
  addStyles();

  if (document.getElementById(rootId)) {
    mountInlinePanel();
    return;
  }

  const root = document.createElement("div");
  root.id = rootId;
  root.innerHTML = `
    <button class="sc-rt-toggle" type="button" title="餐馆数据">SC</button>
    <section class="sc-rt-panel" hidden>
      <header>
        <strong>餐馆数据</strong>
        <button class="sc-rt-close" type="button" aria-label="Close">x</button>
      </header>
      <div class="sc-rt-actions">
        <button class="sc-rt-refresh" type="button">刷新预览</button>
        <button class="sc-rt-download" type="button">下载 JSON</button>
        <button class="sc-rt-auto-history" type="button" aria-pressed="false"></button>
        <label class="sc-rt-debug"><input class="sc-rt-debug-input" type="checkbox"> debug</label>
      </div>
      <div class="sc-rt-status">尚未刷新</div>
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
    latest = await withBusy(refresh, status, "刷新中...", () => collectRestaurantData({ debug: debug.checked, saveMenuHistory: isAutoHistoryOn() }));
    renderPreview(body, status, latest);
  });
  download.addEventListener("click", async () => {
    latest ||= await withBusy(download, status, "下载前刷新中...", () => collectRestaurantData({ debug: debug.checked, saveMenuHistory: isAutoHistoryOn() }));
    downloadJson(latest);
    status.textContent = "已下载 JSON";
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
    existing?.remove();
    return;
  }
  if (existing?.dataset.path === location.pathname && existing.isConnected) return;
  existing?.remove();

  const mount = findInlineMount(document);
  if (!mount) return;

  const card = document.createElement("section");
  card.id = inlineId;
  card.className = "sc-rt-inline";
  card.dataset.path = location.pathname;
  card.innerHTML = `
    <header><strong>餐馆数据</strong></header>
    <div class="sc-rt-actions">
      <button class="sc-rt-refresh" type="button">刷新预览</button>
      <button class="sc-rt-download" type="button">下载 JSON</button>
      <button class="sc-rt-auto-history" type="button" aria-pressed="false"></button>
      <label class="sc-rt-debug"><input class="sc-rt-debug-input" type="checkbox"> debug</label>
    </div>
    <div class="sc-rt-status">建筑 ${currentBuildingId(location.pathname)} · 等待刷新</div>
    <div class="sc-rt-body"></div>
  `;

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
    latest = await withBusy(refresh, status, "刷新中...", () => collectRestaurantData({ debug: debug.checked, saveMenuHistory: isAutoHistoryOn() }));
    renderPreview(body, status, latest);
  });
  download.addEventListener("click", async () => {
    latest ||= await withBusy(download, status, "下载前刷新中...", () => collectRestaurantData({ debug: debug.checked, saveMenuHistory: isAutoHistoryOn() }));
    downloadJson(latest);
    status.textContent = "已下载 JSON";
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
  status.textContent = `${data.meta.mode === "building" ? `建筑 ${data.meta.buildingId}` : "全部餐厅"} · ${data.meta.generatedAtUtc}`;
  if (data.meta.mode === "all-restaurants") {
    body.innerHTML = renderRestaurantList(data, skipped, errors);
    return;
  }
  body.innerHTML = `
    <div class="sc-rt-meta">
      ${renderRunSummary(runs)}
      ${skipped ? `<div>跳过: ${escapeHtml(skipped)}</div>` : ""}
      ${errors ? `<div class="sc-rt-error">错误: ${escapeHtml(errors)}</div>` : ""}
      ${data.targetRestaurant ? `<p>${escapeHtml(data.targetRestaurant.name)} · size ${escapeHtml(data.targetRestaurant.size)} · menu ${escapeHtml(data.targetRestaurant.menuPrice)}</p>` : ""}
    </div>
    ${renderCurrentMenu(data.targetRestaurant)}
    ${renderPresetPanel(data)}
    <div class="sc-rt-table-wrap"><table>
      <thead><tr><th>时间</th><th>状态</th><th>评分</th><th>上座</th><th>菜单</th><th>COGS</th><th>工资</th><th>总成本</th><th>收入</th><th>利润</th><th>利润率</th></tr></thead>
      <tbody>
        ${
          rows.length
            ? rows
                .map(
                  (row) =>
                    `<tr class="sc-rt-run" data-run="${row.index}"><td title="${escapeHtml(row.fullDatetime)}">${escapeHtml(row.datetime)}</td><td><span class="sc-rt-badge ${badgeClass(row.status)}">${escapeHtml(row.status)}</span></td><td>${escapeHtml(row.rating)}</td><td>${escapeHtml(row.occupancy)}</td><td>${escapeHtml(row.menuPrice)}</td><td>${escapeHtml(row.cogs)}</td><td>${escapeHtml(row.wages)}</td><td>${escapeHtml(row.totalCost)}</td><td>${escapeHtml(row.revenue)}</td><td>${escapeHtml(row.profit)}</td><td>${escapeHtml(row.profitMargin)}</td></tr>`,
                )
                .join("")
            : `<tr><td colspan="11">没有 restaurant runs 数据</td></tr>`
        }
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
      <div>餐厅: ${data.restaurants.length}</div>
      ${skipped ? `<div>跳过: ${escapeHtml(skipped)}</div>` : ""}
      ${errors ? `<div class="sc-rt-error">错误: ${escapeHtml(errors)}</div>` : ""}
    </div>
    <div class="sc-rt-table-wrap"><table>
      <thead><tr><th>ID</th><th>名称</th><th>规模</th><th>类型</th><th>评分</th><th>菜单</th><th>上座</th><th>开门</th><th>上一轮利润</th></tr></thead>
      <tbody>
        ${
          data.restaurants.length
            ? data.restaurants.map((restaurant) => `<tr><td>${escapeHtml(restaurant.buildingId)}</td><td>${escapeHtml(restaurant.name)}</td><td>${escapeHtml(restaurant.size)}</td><td>${restaurant.isLuxury ? "豪华" : "经济"}</td><td>${escapeHtml(restaurant.rating)}</td><td>${escapeHtml(restaurant.menuPrice)}</td><td>${escapeHtml(formatPercent(restaurant.occupancy))}</td><td>${restaurant.openState?.restaurantOpen ? "营业中" : "--"}</td><td>${escapeHtml(formatMoney(restaurant.latestRun?.profit))}</td></tr>`).join("")
            : `<tr><td colspan="9">没有餐厅数据</td></tr>`
        }
      </tbody>
    </table></div>
  `;
}

function renderPresetPanel(data) {
  if (!data.targetRestaurant) return "";
  const options = menuPresets()
    .map((preset) => `<option value="${escapeHtml(preset.id)}">${escapeHtml(preset.name)}</option>`)
    .join("");
  return `
    <div class="sc-rt-presets">
      <input class="sc-rt-preset-name" placeholder="预设名">
      <button class="sc-rt-save-preset" type="button">手动保存预设</button>
      <select class="sc-rt-preset-select"><option value="">选择预设</option>${options}</select>
      <button class="sc-rt-delete-preset" type="button">删除</button>
      <div class="sc-rt-preset-detail"></div>
    </div>
  `;
}

function bindAutoHistory(button) {
  if (!button) return;
  const render = () => {
    const on = isAutoHistoryOn();
    button.textContent = on ? "自动记录: 开" : "自动记录: 关";
    button.setAttribute("aria-pressed", String(on));
  };
  button.addEventListener("click", () => {
    localStorage.setItem(autoHistoryKey, isAutoHistoryOn() ? "0" : "1");
    document.querySelectorAll(".sc-rt-auto-history").forEach((item) => {
      item.textContent = localStorage.getItem(autoHistoryKey) === "1" ? "自动记录: 开" : "自动记录: 关";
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
    detail.textContent = `已保存: ${preset.name}`;
    renderPreview(body, body.closest("section").querySelector(".sc-rt-status"), { ...data, menuPresets: menuPresets() });
  });
  select.addEventListener("change", () => showPresetDetail(detail, select.value));
  body.querySelector(".sc-rt-delete-preset").addEventListener("click", () => {
    if (!select.value) return;
    deleteMenuPreset(select.value);
    renderPreview(body, body.closest("section").querySelector(".sc-rt-status"), { ...data, menuPresets: menuPresets() });
  });
}

function showPresetDetail(detail, id) {
  const preset = menuPresets().find((item) => item.id === id);
  detail.innerHTML = preset
    ? `
        <div>菜单价 ${escapeHtml(preset.menuPrice)} · ${escapeHtml(preset.isLuxury ? "豪华" : "经济")} · 保存自 ${escapeHtml(preset.sourceBuildingId)}</div>
        ${renderMenu(preset.menu)}
      `
    : "";
}

function renderCurrentMenu(restaurant) {
  if (!restaurant) return "";
  return `
    <section class="sc-rt-menu">
      <div class="sc-rt-menu-head">
        <strong>当前菜单</strong>
        <span>菜单价 ${escapeHtml(restaurant.menuPrice)} · ${escapeHtml(restaurant.isLuxury ? "豪华" : "经济")}</span>
      </div>
      ${renderMenu(restaurant.menu)}
    </section>
  `;
}

function renderMenu(menu) {
  if (!menu) return `<div class="sc-rt-empty">没有菜单数据</div>`;
  return `
    <div class="sc-rt-menu-grid">
      ${renderMenuGroup("沙拉吧", menu.saladBar)}
      ${renderMenuGroup("主菜", menu.mains)}
      ${renderMenuGroup("饮料", menu.drinks)}
    </div>
  `;
}

function renderMenuGroup(label, items) {
  return `
    <div class="sc-rt-menu-group">
      <strong>${label}</strong>
      ${
        Array.isArray(items) && items.length
          ? items.map(renderMenuItem).join("")
          : `<div><span>--</span><span>--</span><span>--</span><span>--</span></div>`
      }
    </div>
  `;
}

function renderMenuItem(item) {
  const kind = item.kind ?? "--";
  const name = foodName(kind) || "未知";
  const code = `#${kind}`;
  const tier = item.serving || "--";
  const quality = item.quality;
  const qLabel = quality == null ? "--"
    : typeof quality === "number" ? `Q${quality}`
    : String(quality);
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
      <span>最近 ${summary.count} 次</span>
      <span>平均上座 ${formatPercent(summary.averageOccupancy)}</span>
      <span>平均利润 ${formatMoney(summary.averageProfit)}</span>
      <span>最好 ${formatMoney(summary.bestProfit)}</span>
      <span>最差 ${formatMoney(summary.worstProfit)}</span>
      <span>${summary.currentStatus}</span>
    </div>
  `;
}

function showRunDetail(body, row) {
  const detail = body.querySelector(".sc-rt-detail");
  const moved = scrollToHistoricalRun(row.raw);
  detail.innerHTML = `
    <div><strong>${escapeHtml(row.datetime || "已选择")}</strong>${moved ? " · 已定位历史区域" : ""}</div>
    <div>状态: ${escapeHtml(row.status)} · 评分: ${escapeHtml(row.rating)} · 上座率: ${escapeHtml(row.occupancy)}</div>
    <div>菜单价: ${escapeHtml(row.menuPrice)} · 收入: ${escapeHtml(row.revenue)} · 利润: ${escapeHtml(row.profit)} · 利润率: ${escapeHtml(row.profitMargin)}</div>
    <div>菜品成本: ${escapeHtml(row.cogs)} · 工资: ${escapeHtml(row.wages)} · 总成本: ${escapeHtml(row.totalCost)}</div>
    ${row.review ? `<p>${escapeHtml(row.review)}</p>` : ""}
  `;
}

function badgeClass(status) {
  if (status === "未结算") return "sc-rt-pending";
  if (status === "亏损") return "sc-rt-loss";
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
    // Ignore broken saved positions.
  }
}

function saveFloatingPosition(toggle) {
  const rect = toggle.getBoundingClientRect();
  try {
    localStorage.setItem(floatingPositionKey, JSON.stringify({ x: Math.round(rect.left), y: Math.round(rect.top) }));
  } catch (_) {
    // Ignore storage failures; dragging should still work for this page.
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
  return String(value).replace(/[&<>"']/g, (char) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]
  ));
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
