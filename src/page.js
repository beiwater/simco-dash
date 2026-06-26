const SELECTORS = {
  panel:
    "#page > div > div > div > div.col-md-9.col-sm-8 > div > div > div > div:nth-child(2)",
  summary:
    "#page > div > div > div > div.col-md-9.col-sm-8 > div > div > div > div:nth-child(2) > div.row > div:nth-child(1)",
  chart:
    "#page > div > div > div > div.col-md-9.col-sm-8 > div > div > div > div:nth-child(2) > div.row > div:nth-child(2) > div > div > div:nth-child(1) > canvas",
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
  return pathname.match(/\/b\/(\d+)\//)?.[1] ?? null;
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
  };
}
