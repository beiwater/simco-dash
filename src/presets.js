const KEY = "scRestaurantMenuPresets";
const HISTORY_PREFIX = "scRestaurantMenuHistory:";
const HISTORY_LIMIT = 500;

export function menuPresets() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch (_) {
    return [];
  }
}

export function saveMenuPreset(name, restaurant) {
  if (!restaurant?.menu) return null;
  const preset = {
    id: String(Date.now()),
    name: name || `${restaurant.name || "餐馆"} ${new Date().toLocaleString()}`,
    savedAtUtc: new Date().toISOString(),
    sourceBuildingId: restaurant.buildingId,
    size: restaurant.size,
    isLuxury: restaurant.isLuxury,
    menuPrice: restaurant.menuPrice,
    goodService: restaurant.goodService,
    keepOpen: restaurant.keepOpen,
    menu: JSON.parse(JSON.stringify(restaurant.menu)),
  };
  const next = [preset, ...menuPresets()].slice(0, 50);
  localStorage.setItem(KEY, JSON.stringify(next));
  return preset;
}

export function deleteMenuPreset(id) {
  localStorage.setItem(KEY, JSON.stringify(menuPresets().filter((preset) => preset.id !== id)));
}

export function menuHistory(buildingId) {
  if (!buildingId) return [];
  try {
    return JSON.parse(localStorage.getItem(historyKey(buildingId)) || "[]");
  } catch (_) {
    return [];
  }
}

export function saveMenuHistory(restaurant, latestRun = null) {
  if (!restaurant?.buildingId || !restaurant?.menu) return [];
  const entry = {
    id: historyEntryId(restaurant, latestRun),
    savedAtUtc: new Date().toISOString(),
    buildingId: restaurant.buildingId,
    size: restaurant.size,
    isLuxury: restaurant.isLuxury,
    rating: restaurant.rating,
    occupancy: restaurant.occupancy,
    menuPrice: restaurant.menuPrice,
    goodService: restaurant.goodService,
    keepOpen: restaurant.keepOpen,
    menu: JSON.parse(JSON.stringify(restaurant.menu)),
    latestRun: latestRun ? JSON.parse(JSON.stringify(latestRun)) : null,
  };
  const next = [entry, ...menuHistory(restaurant.buildingId).filter((item) => item.id !== entry.id)]
    .sort((a, b) => String(b.savedAtUtc).localeCompare(String(a.savedAtUtc)))
    .slice(0, HISTORY_LIMIT);
  localStorage.setItem(historyKey(restaurant.buildingId), JSON.stringify(next));
  return next;
}

function historyKey(buildingId) {
  return `${HISTORY_PREFIX}${buildingId}`;
}

function historyEntryId(restaurant, latestRun) {
  return `${latestRun?.datetime || "no-run"}:${JSON.stringify(restaurant.menu)}:${restaurant.menuPrice}`;
}
