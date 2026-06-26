const KEY = "scRestaurantMenuPresets";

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
    menu: restaurant.menu,
  };
  const next = [preset, ...menuPresets().filter((item) => item.name !== preset.name)].slice(0, 50);
  localStorage.setItem(KEY, JSON.stringify(next));
  return preset;
}

export function deleteMenuPreset(id) {
  localStorage.setItem(KEY, JSON.stringify(menuPresets().filter((preset) => preset.id !== id)));
}
