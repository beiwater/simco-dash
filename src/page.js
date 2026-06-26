const SELECTORS = {
  panel:
    "#page > div > div > div > div.col-md-9.col-sm-8 > div > div > div > div:nth-child(2)",
  summary:
    "#page > div > div > div > div.col-md-9.col-sm-8 > div > div > div > div:nth-child(2) > div.row > div:nth-child(1)",
  chart:
    "#page > div > div > div > div.col-md-9.col-sm-8 > div > div > div > div:nth-child(2) > div.row > div:nth-child(2) > div > div > div:nth-child(1) > canvas",
  historyA:
    "#page > div > div > div > div.col-md-9.col-sm-8 > div > div > div > div:nth-child(4)",
  historyB:
    "#page > div > div > div > div.col-md-9.col-sm-8 > div > div > div > div:nth-child(5)",
};

export function findInlineMount(doc) {
  const restaurantPanel = doc.querySelector(SELECTORS.panel);
  if (restaurantPanel?.parentElement) {
    return { target: restaurantPanel, method: "before" };
  }

  const mainColumn = doc.querySelector("#page .col-md-9.col-sm-8") || doc.querySelector("#page");
  if (mainColumn) {
    return { target: mainColumn, method: "prepend" };
  }

  return { target: doc.body, method: "prepend" };
}

export function currentBuildingId(pathname) {
  return pathname.match(/\/b\/(\d+)(?:\/|$)/)?.[1] ?? null;
}

export function scrollToHistoricalRun(run, doc = document) {
  const sections = [SELECTORS.historyA, SELECTORS.historyB]
    .map((selector) => doc.querySelector(selector))
    .filter(Boolean);
  const terms = [run.review, run.menuPrice, run.revenue, run.newRating, run.rating]
    .filter((value) => value !== null && value !== undefined && value !== "")
    .map(String);
  const target = sections.find((section) => terms.some((term) => section.textContent.includes(term))) || sections[0];
  if (!target) return false;
  target.scrollIntoView({ behavior: "smooth", block: "center" });
  target.classList.add("sc-rt-highlight");
  setTimeout(() => target.classList.remove("sc-rt-highlight"), 1800);
  return true;
}

export function readPageSnapshot(doc) {
  const read = (selector) => {
    const el = doc.querySelector(selector);
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return {
      text: (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim(),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
    };
  };

  return {
    panel: read(SELECTORS.panel),
    summary: read(SELECTORS.summary),
    chart: read(SELECTORS.chart),
    historyA: read(SELECTORS.historyA),
    historyB: read(SELECTORS.historyB),
  };
}
