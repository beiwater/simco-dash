export function utcFileStamp(date) {
  return date.toISOString().replace(/[:.]/g, "-");
}

export function downloadJson(data) {
  const stamp = utcFileStamp(new Date());
  const id = data.buildingId || "no-building";
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `simcompanies-restaurant-${id}-${stamp}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
