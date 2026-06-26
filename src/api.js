import { capturedSnapshot, waitForCapture } from "./capture.js";
import { cleanRestaurantExport, restaurantBuildings } from "./clean.js";
import { currentBuildingId, readPageSnapshot } from "./page.js";
import { menuHistory, menuPresets, saveMenuHistory } from "./presets.js";

export async function getJson(path, errors) {
  let response;
  try {
    response = await fetch(path, {
      credentials: "include",
      headers: { Accept: "application/json" },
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

export async function collectRestaurantData(options = {}) {
  const errors = [];
  const skipped = [];
  const downloadedAtUtc = new Date().toISOString();
  const buildingId = currentBuildingId(location.pathname);
  const pageSnapshot = readPageSnapshot(document);
  const before = capturedSnapshot(buildingId);

  const buildings = before.buildings || await getJson("/api/v2/companies/me/buildings/", errors);
  const restaurantRuns = buildingId
    ? before.restaurantRuns || await getJson(`/api/v2/companies/buildings/${buildingId}/restaurant-runs/`, errors)
    : (skipped.push({ name: "restaurantRuns", reason: "missing buildingId" }), []);
  const after = buildings && (restaurantRuns || !buildingId)
    ? capturedSnapshot(buildingId)
    : await waitForCapture(buildingId);
  const finalBuildings = buildings || after.buildings;
  const resources = before.resources || after.resources;
  const allRestaurantRuns = buildingId || !finalBuildings
    ? {}
    : await fetchAllRestaurantRuns(finalBuildings, before.allRestaurantRuns, errors);
  const finalRestaurantRuns = restaurantRuns || after.restaurantRuns || [];

  const raw = {
    downloadedAtUtc,
    pageUrl: location.href,
    buildingId,
    buildings: finalBuildings,
    resources,
    restaurantRuns: finalRestaurantRuns,
    allRestaurantRuns,
    menuPresets: menuPresets(),
    pageSnapshot,
    errors: errors.filter((error) => !isRecoveredError(error, finalBuildings, finalRestaurantRuns)),
    skipped,
  };

  const clean = cleanRestaurantExport(raw, options.debug);
  const history = buildingId && options.saveMenuHistory
    ? saveMenuHistory(clean.targetRestaurant, clean.latestRun)
    : menuHistory(buildingId);
  return buildingId ? { ...clean, menuHistory: history } : clean;
}

async function fetchAllRestaurantRuns(buildings, capturedRuns = {}, errors) {
  const result = { ...capturedRuns };
  for (const restaurant of restaurantBuildings(buildings)) {
    const id = String(restaurant.buildingId);
    if (result[id]) continue;
    result[id] = await getJson(`/api/v2/companies/buildings/${id}/restaurant-runs/`, errors) || [];
  }
  return result;
}

function isRecoveredError(error, buildings, restaurantRuns) {
  if (buildings && error.url === "/api/v2/companies/me/buildings/") return true;
  if (restaurantRuns.length && error.url.includes("/restaurant-runs/")) return true;
  return false;
}
