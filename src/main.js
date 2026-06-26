import { mountRestaurantTool } from "./ui.js";

function init() {
  if (document.body) {
    mountRestaurantTool();
    return;
  }
  document.addEventListener("DOMContentLoaded", mountRestaurantTool, { once: true });
}

init();
