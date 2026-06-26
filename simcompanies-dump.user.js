// ==UserScript==
// @name         SimCompanies Dump
// @namespace    https://www.simcompanies.com/
// @version      0.1.0
// @description  Download raw SimCompanies account, building, warehouse, and current restaurant run API data.
// @match        https://www.simcompanies.com/*
// @grant        none
// ==/UserScript==

(function () {
  "use strict";

  const buttonId = "simcompanies-dump-button";

  function utcFileStamp(date) {
    return date.toISOString().replace(/[:.]/g, "-");
  }

  function currentBuildingId() {
    return location.pathname.match(/\/b\/(\d+)\//)?.[1] ?? null;
  }

  async function getJson(path, errors) {
    const response = await fetch(path, {
      credentials: "include",
      headers: { Accept: "application/json" },
    });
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

  function downloadJson(data) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `simcompanies-dump-${utcFileStamp(new Date())}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function downloadDump(button) {
    const oldText = button.textContent;
    button.disabled = true;
    button.textContent = "下载中...";

    const errors = [];
    const skipped = [];
    const downloadedAtUtc = new Date().toISOString();
    const buildingId = currentBuildingId();

    try {
      const authData = await getJson("/api/v3/companies/auth-data/", errors);
      const companyId = authData?.authCompany?.companyId;

      const buildings = await getJson("/api/v2/companies/me/buildings/", errors);
      const resources = companyId
        ? await getJson(`/api/v3/resources/${companyId}/`, errors)
        : (skipped.push({ name: "resources", reason: "missing companyId" }), []);
      const restaurantRuns = buildingId
        ? await getJson(`/api/v2/companies/buildings/${buildingId}/restaurant-runs/`, errors)
        : (skipped.push({ name: "restaurantRuns", reason: "not on a building page" }), []);

      downloadJson({
        downloadedAtUtc,
        pageUrl: location.href,
        authData,
        buildings,
        resources,
        restaurantRuns,
        errors,
        skipped,
      });
    } finally {
      button.disabled = false;
      button.textContent = oldText;
    }
  }

  function addButton() {
    if (document.getElementById(buttonId)) return;

    const button = document.createElement("button");
    button.id = buttonId;
    button.type = "button";
    button.textContent = "下载数据";
    button.style.cssText = [
      "position:fixed",
      "right:16px",
      "bottom:72px",
      "z-index:2147483647",
      "padding:10px 14px",
      "border:0",
      "border-radius:6px",
      "background:#1677ff",
      "color:#fff",
      "font-size:14px",
      "font-weight:700",
      "box-shadow:0 2px 10px rgba(0,0,0,.25)",
      "cursor:pointer",
    ].join(";");
    button.addEventListener("click", () => downloadDump(button));
    document.body.appendChild(button);
  }

  addButton();
})();
