const money = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export function runProfit(run) {
  if (run.profit != null) return run.profit;
  if (run.revenue == null) return "";
  return Number(run.revenue || 0) - Number(run.cogs || 0) - Number(run.wages || 0);
}

export function previewRuns(runs, limit = 8) {
  return (Array.isArray(runs) ? runs : []).slice(0, limit).map((run) => ({
    datetime: run.datetime || "",
    rating: run.newRating ?? run.rating ?? "",
    occupancy: run.occupancy ?? "",
    revenue: run.revenue == null ? "" : `$${money.format(run.revenue)}`,
    profit: runProfit(run) === "" ? "" : `$${money.format(runProfit(run))}`,
    review: run.review || "",
  }));
}
