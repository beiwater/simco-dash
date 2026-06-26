import { runProfit } from "./runs.js";

export function cleanRestaurantExport(raw, debug = false) {
  const resourceQualities = raw.resourceQualities || {};
  const restaurants = restaurantBuildings(raw.buildings, raw.allRestaurantRuns);
  const target = raw.buildingId
    ? restaurants.find((restaurant) => String(restaurant.buildingId) === String(raw.buildingId))
    : null;

  // Attach numeric quality to the target restaurant's menu items
  if (target?.menu && Object.keys(resourceQualities).length) {
    for (const cat of ["saladBar", "mains", "drinks"]) {
      if (!Array.isArray(target.menu[cat])) continue;
      target.menu[cat].forEach((item) => {
        const key = `${item.kind}-${item.serving}`;
        const q = resourceQualities[key];
        if (q != null) item.quality = q;
      });
    }
  }

  const previousRuns = cleanRuns(raw.restaurantRuns);
  const latestRun = previousRuns[0] || null;
  const base = {
    meta: {
      generatedAtUtc: raw.downloadedAtUtc,
      source: "simcompanies",
      pageUrl: raw.pageUrl,
      buildingId: raw.buildingId || null,
      mode: raw.buildingId ? "building" : "all-restaurants",
    },
    summary: summaryFor(raw.buildingId ? target : null, previousRuns, restaurants),
    menuPresets: raw.menuPresets || [],
    errors: raw.errors,
    skipped: raw.skipped,
  };

  const clean = raw.buildingId
    ? { ...base, targetRestaurant: target, latestRun, previousRuns }
    : { ...base, restaurants };

  if (debug) {
    clean.debugRaw = {
      buildings: raw.buildings,
      restaurantRuns: raw.restaurantRuns,
      allRestaurantRuns: raw.allRestaurantRuns,
      menuPresets: raw.menuPresets,
      pageSnapshot: raw.pageSnapshot,
    };
  }

  return clean;
}

export function restaurantBuildings(buildings, allRestaurantRuns = {}) {
  return cleanRestaurantBuildings(buildings, allRestaurantRuns);
}

function cleanRestaurantBuildings(buildings, allRestaurantRuns = {}) {
  return (Array.isArray(buildings) ? buildings : [])
    .filter((building) => building?.restaurantProperties || building?.kind === "r")
    .map((building) => cleanRestaurant(building, allRestaurantRuns[String(building.id)]))
    .filter(Boolean);
}

function cleanRestaurant(building, runs = []) {
  const props = building.restaurantProperties || {};
  const menuPrice = props.menuPrice ?? building.menuPrice ?? null;
  const previousRuns = cleanRuns(runs);
  return {
    buildingId: building.id ?? null,
    name: building.name || building.kind || "餐馆",
    size: building.size ?? null,
    isLuxury: props.isLuxury ?? null,
    rating: props.rating ?? null,
    occupancy: props.occupancy ?? null,
    menuPrice,
    goodService: props.goodService ?? null,
    keepOpen: props.keepOpen ?? null,
    openState: cleanBusy(building.busy),
    menu: cleanMenu(props),
    latestRun: previousRuns[0] || null,
    previousRuns,
  };
}

function cleanBusy(busy) {
  if (!busy) return null;
  const started = busy.started || null;
  const duration = busy.duration ?? null;
  const endsAtUtc = started && duration != null
    ? new Date(new Date(started).getTime() + duration * 1000).toISOString()
    : null;
  return {
    id: busy.id ?? null,
    started,
    duration,
    endsAtUtc,
    restaurantOpen: busy.restaurant_open ?? null,
    category: busy.category ?? null,
    accelerationFactor: busy.accelerationFactor ?? null,
    manualResolve: busy.manualResolve ?? null,
  };
}

function cleanMenu(props) {
  const menu = {};
  for (const key of ["saladBar", "mains", "drinks"]) {
    if (Array.isArray(props[key])) menu[key] = props[key].map(cleanMenuItem);
  }
  return Object.keys(menu).length ? menu : null;
}
function cleanMenuItem(item) {
  if (item && typeof item === "object") {
    const rawServing = item.serving ?? null;
    return {
      kind: item.kind ?? item.resource ?? item.id ?? null,
      serving: rawServing,
      quality: null, // set later by cleanRestaurantExport from warehouse data
    };
  }
  return { kind: item, serving: null, quality: null };
}

function cleanRuns(runs) {
  return (Array.isArray(runs) ? runs : []).map((run) => ({
    datetime: run.datetime || null,
    rating: run.rating ?? null,
    cogs: run.cogs ?? null,
    wages: run.wages ?? null,
    resolved: run.resolved ?? null,
    menuPrice: run.menuPrice ?? null,
    buildingSize: run.buildingSize ?? null,
    buildingIsLuxury: run.buildingIsLuxury ?? null,
    occupancy: run.occupancy ?? null,
    revenue: run.revenue ?? null,
    profit: run.profit ?? runProfit(run),
    totalCost: totalCost(run),
    profitMargin: profitMargin(run),
    newRating: run.newRating ?? null,
    review: run.review || null,
  }));
}

function totalCost(run) {
  if (run.cogs == null && run.wages == null) return null;
  return Number(run.cogs || 0) + Number(run.wages || 0);
}

function profitMargin(run) {
  const profit = run.profit ?? runProfit(run);
  if (profit === "" || !run.revenue) return null;
  return profit / run.revenue;
}

function summaryFor(targetRestaurant, runs, restaurants) {
  const latest = runs[0] || {};
  return targetRestaurant
    ? {
        restaurantType: targetRestaurant.isLuxury ? "luxury" : "economy",
        size: targetRestaurant.size,
        menuPrice: targetRestaurant.menuPrice,
        currentRating: targetRestaurant.rating ?? latest.newRating ?? latest.rating ?? null,
        lastOccupancy: latest.occupancy ?? targetRestaurant.occupancy ?? null,
        lastRevenue: latest.revenue ?? null,
        lastProfit: latest.profit ?? null,
        currentCycleCogs: latest.cogs ?? null,
        currentCycleWages: latest.wages ?? null,
      }
    : {
        restaurantCount: restaurants.length,
        luxuryCount: restaurants.filter((restaurant) => restaurant.isLuxury).length,
      };
}
