import { capturedSnapshot, waitForCapture } from "./capture.js";
import { currentBuildingId, readPageSnapshot } from "./page.js";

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

export async function collectRestaurantData() {
  const errors = [];
  const skipped = [];
  const downloadedAtUtc = new Date().toISOString();
  const buildingId = currentBuildingId(location.pathname);
  const pageSnapshot = readPageSnapshot(document);
  const before = capturedSnapshot(buildingId);

  const authData = before.authData || await getJson("/api/v3/companies/auth-data/", errors);
  const buildings = before.buildings || await getJson("/api/v2/companies/me/buildings/", errors);
  const restaurantRuns = buildingId
    ? before.restaurantRuns || await getJson(`/api/v2/companies/buildings/${buildingId}/restaurant-runs/`, errors)
    : (skipped.push({ name: "restaurantRuns", reason: "missing buildingId" }), []);
  const after = authData && buildings && (restaurantRuns || !buildingId)
    ? capturedSnapshot(buildingId)
    : await waitForCapture(buildingId);
  const finalAuthData = authData || after.authData;
  const finalBuildings = buildings || after.buildings;
  const finalRestaurantRuns = restaurantRuns || after.restaurantRuns || [];

  return {
    downloadedAtUtc,
    pageUrl: location.href,
    buildingId,
    authData: finalAuthData,
    buildings: finalBuildings,
    restaurantRuns: finalRestaurantRuns,
    pageSnapshot,
    errors: errors.filter((error) => !isRecoveredError(error, finalAuthData, finalBuildings, finalRestaurantRuns)),
    skipped,
  };
}

function isRecoveredError(error, authData, buildings, restaurantRuns) {
  if (authData && error.url === "/api/v3/companies/auth-data/") return true;
  if (buildings && error.url === "/api/v2/companies/me/buildings/") return true;
  if (restaurantRuns.length && error.url.includes("/restaurant-runs/")) return true;
  return false;
}
