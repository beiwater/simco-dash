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

  const authData = await getJson("/api/v3/companies/auth-data/", errors);
  const companyId = authData?.authCompany?.companyId;
  const buildings = await getJson("/api/v2/companies/me/buildings/", errors);
  const resources = companyId
    ? await getJson(`/api/v3/resources/${companyId}/`, errors)
    : (skipped.push({ name: "resources", reason: "missing companyId" }), []);
  const restaurantRuns = buildingId
    ? await getJson(`/api/v2/companies/buildings/${buildingId}/restaurant-runs/`, errors)
    : (skipped.push({ name: "restaurantRuns", reason: "missing buildingId" }), []);

  return {
    downloadedAtUtc,
    pageUrl: location.href,
    buildingId,
    authData,
    buildings,
    resources,
    restaurantRuns,
    pageSnapshot,
    errors,
    skipped,
  };
}
