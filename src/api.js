import { capturedSnapshot, waitForCapture } from "./capture.js";
import { cleanRestaurantExport, restaurantBuildings } from "./clean.js";
import { currentBuildingId, readPageSnapshot } from "./page.js";
import { menuPresets } from "./presets.js";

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
  const allRestaurantRuns = buildingId || !finalBuildings
    ? {}
    : await fetchAllRestaurantRuns(finalBuildings, before.allRestaurantRuns, errors);
  const finalRestaurantRuns = restaurantRuns || after.restaurantRuns || [];

  let resourceQualities = {};
  if (buildingId && Array.isArray(finalBuildings)) {
    const myBuilding = finalBuildings.find((b) => String(b.id) === String(buildingId));
    const rp = myBuilding?.restaurantProperties;
    if (rp) {
      const kinds = new Set();
      for (const cat of ["saladBar", "mains", "drinks"]) {
        if (Array.isArray(rp[cat])) rp[cat].forEach((item) => { if (item.kind != null) kinds.add(item.kind); });
      }
      if (kinds.size) {
        const rawBatches = await fetchWarehouseQualities([...kinds], errors);
        for (const cat of ["saladBar", "mains", "drinks"]) {
          if (Array.isArray(rp[cat])) rp[cat].forEach((item) => {
            if (item.kind == null) return;
            const key = `${item.kind}-${item.serving}`;
            resourceQualities[key] = computeEffectiveQuality(rawBatches[item.kind], item.serving);
          });
        }
        saveQualitySnapshot(buildingId, resourceQualities);
      }
    }
  }

  const raw = {
    downloadedAtUtc,
    pageUrl: location.href,
    buildingId,
    buildings: finalBuildings,
    restaurantRuns: finalRestaurantRuns,
    allRestaurantRuns,
    menuPresets: menuPresets(),
    pageSnapshot,
    errors: errors.filter((error) => !isRecoveredError(error, finalBuildings, finalRestaurantRuns)),
    skipped,
    resourceQualities,
  };

  return cleanRestaurantExport(raw, options.debug);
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

const QUALITY_SNAPSHOT_KEY = "scRestaurantQualitySnapshots";

export async function fetchWarehouseQualities(kinds, errors) {
  const result = {};
  const companies = await getJson("/api/v2/players/me/companies/", errors);
  if (!Array.isArray(companies) || !companies.length) return result;
  const companyId = companies[0].id;

  const warehouse = await getJson(`/api/v3/companies/auth-data/${companyId}/`, errors);
  if (!Array.isArray(warehouse)) return result;

  const kindSet = new Set(kinds.filter((k) => k != null));
  for (const item of warehouse) {
    if (!kindSet.has(item.kind)) continue;
    if (!result[item.kind]) result[item.kind] = [];
    result[item.kind].push({
      quality: item.quality ?? 0,
      blocked: item.blocked ?? false,
    });
  }
  return result;
}

export function computeEffectiveQuality(batches, serving) {
  if (!batches?.length) return null;
  const unblocked = batches.filter((b) => !b.blocked);
  if (!unblocked.length) return null;
  const qs = unblocked.map((b) => b.quality);
  if (serving === "TOP") return Math.max(...qs);
  if (serving === "BOTTOM") return Math.min(...qs);
  qs.sort((a, b) => a - b);
  return qs[Math.floor(qs.length / 2)];
}

export function saveQualitySnapshot(buildingId, menuItemQualities) {
  const list = loadQualitySnapshots();
  list.unshift({
    buildingId: String(buildingId),
    capturedAtUtc: new Date().toISOString(),
    qualities: menuItemQualities,
  });
  if (list.length > 100) list.length = 100;
  try { localStorage.setItem(QUALITY_SNAPSHOT_KEY, JSON.stringify(list)); } catch (_) {}
}

export function loadQualitySnapshots() {
  try { return JSON.parse(localStorage.getItem(QUALITY_SNAPSHOT_KEY) || "[]"); } catch (_) { return []; }
}

export function findClosestQualitySnapshot(buildingId, targetDatetime) {
  const list = loadQualitySnapshots().filter((s) => s.buildingId === String(buildingId));
  if (!list.length) return null;
  const SIX_HOURS = 6 * 60 * 60 * 1000;
  let closest = null;
  let minDiff = Infinity;
  for (const snap of list) {
    const diff = Math.abs(new Date(snap.capturedAtUtc) - new Date(targetDatetime));
    if (diff < minDiff) { minDiff = diff; closest = snap; }
  }
  return minDiff <= SIX_HOURS ? closest : null;
}
