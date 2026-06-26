const money = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export function runProfit(run) {
  if (run.profit != null) return run.profit;
  if (run.revenue == null) return "";
  return Number(run.revenue || 0) - Number(run.cogs || 0) - Number(run.wages || 0);
}

export function previewRuns(runs, limit = 8) {
  return (Array.isArray(runs) ? runs : []).slice(0, limit).map(formatRun);
}

export function runTotalCost(run) {
  if (run.totalCost != null) return run.totalCost;
  if (run.cogs == null && run.wages == null) return "";
  return Number(run.cogs || 0) + Number(run.wages || 0);
}

export function runProfitMargin(run) {
  if (run.profitMargin != null) return run.profitMargin;
  const profit = run.profit ?? runProfit(run);
  if (profit === "" || !run.revenue) return "";
  return profit / run.revenue;
}

export function runStatus(run) {
  if (run.resolved === false) return "未结算";
  const profit = run.profit ?? runProfit(run);
  if (profit === "") return "未结算";
  if (profit < 0) return "亏损";
  return "盈利";
}

export function runSummary(runs) {
  const rows = (Array.isArray(runs) ? runs : []).filter((run) => run.resolved !== false);
  const occupancies = rows.map((run) => run.occupancy).filter((value) => typeof value === "number");
  const profits = rows.map((run) => run.profit ?? runProfit(run)).filter((value) => typeof value === "number");
  return {
    count: Array.isArray(runs) ? runs.length : 0,
    averageOccupancy: average(occupancies),
    averageProfit: average(profits),
    bestProfit: profits.length ? Math.max(...profits) : null,
    worstProfit: profits.length ? Math.min(...profits) : null,
    currentStatus: runs?.[0]?.resolved === false ? "营业中 / 未结算" : "已结算",
  };
}

function formatRun(run, index) {
  const profit = run.profit ?? runProfit(run);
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
    review: run.review || "",
  };
}

export function formatMoney(value) {
  return value == null ? "--" : `$${money.format(value)}`;
}

export function formatPercent(value) {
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
  if (run.rating != null && run.newRating != null && run.rating !== run.newRating) {
    return `${Number(run.rating).toFixed(2)} -> ${Number(run.newRating).toFixed(2)}`;
  }
  const rating = run.newRating ?? run.rating;
  return rating == null ? "" : Number(rating).toFixed(2);
}

function average(values) {
  if (!values.length) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}
