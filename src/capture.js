const captured = {
  buildings: null,
  restaurantRuns: new Map(),
  authData: null,
};

const listeners = [];

export function startCapture() {
  hookFetch();
  hookXhr();
}
export function capturedSnapshot(buildingId) {
  return {
    buildings: captured.buildings,
    restaurantRuns: buildingId ? captured.restaurantRuns.get(String(buildingId)) || null : null,
    allRestaurantRuns: Object.fromEntries(captured.restaurantRuns),
    authData: captured.authData,
  };
}

export function waitForCapture(buildingId, timeout = 1500) {
  return new Promise((resolve) => {
    const done = () => {
      cleanup();
      resolve(capturedSnapshot(buildingId));
    };
    const timer = setTimeout(done, timeout);
    const listener = () => {
      const snap = capturedSnapshot(buildingId);
      if (snap.buildings || snap.restaurantRuns) done();
    };
    const cleanup = () => {
      clearTimeout(timer);
      const index = listeners.indexOf(listener);
      if (index >= 0) listeners.splice(index, 1);
    };
    listeners.push(listener);
  });
}

export function waitForAuthData(timeout = 1500) {
  if (captured.authData) return Promise.resolve(captured.authData);
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(captured.authData), timeout);
    const listener = () => {
      if (!captured.authData) return;
      clearTimeout(timer);
      const index = listeners.indexOf(listener);
      if (index >= 0) listeners.splice(index, 1);
      resolve(captured.authData);
    };
    listeners.push(listener);
  });
}
function remember(url, data) {
  const path = String(url);
  if (path.includes("/api/v2/companies/me/buildings/")) captured.buildings = data;
  if (path.includes("/api/v3/companies/auth-data/")) captured.authData = data;

  const match = path.match(/\/api\/v2\/companies\/buildings\/(\d+)\/restaurant-runs\//);
  if (match) captured.restaurantRuns.set(match[1], data);
  listeners.slice().forEach((listener) => listener());
}

async function rememberResponse(url, response) {
  if (!response?.ok) return;
  const type = response.headers?.get("content-type") || "";
  if (!type.includes("json")) return;
  try {
    remember(url, await response.clone().json());
  } catch (_) {}
}

function hookFetch() {
  const original = window.fetch;
  if (original.__scRestaurantCapture) return;

  window.fetch = async function (input, init) {
    const url = typeof input === "string" ? input : input?.url || "";
    const response = await original.call(this, input, init);
    rememberResponse(url, response);
    return response;
  };
  window.fetch.__scRestaurantCapture = true;
}

function hookXhr() {
  const Original = window.XMLHttpRequest;
  if (Original.__scRestaurantCapture) return;

  function CapturedXhr() {
    const xhr = new Original();
    let url = "";
    const open = xhr.open;
    xhr.open = function (_method, requestUrl, ...args) {
      url = String(requestUrl || "");
      return open.call(xhr, _method, requestUrl, ...args);
    };
    xhr.addEventListener("load", () => {
      const type = xhr.getResponseHeader("content-type") || "";
      if (xhr.status !== 200 || !type.includes("json")) return;
      try {
        remember(url, JSON.parse(xhr.responseText));
      } catch (_) {}
    });
    return xhr;
  }

  CapturedXhr.prototype = Original.prototype;
  CapturedXhr.__scRestaurantCapture = true;
  window.XMLHttpRequest = CapturedXhr;
}
