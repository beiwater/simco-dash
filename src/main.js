import { startCapture } from "./capture.js";
import { mountRestaurantTool } from "./ui.js";

let timer = 0;

function scheduleMount() {
  clearTimeout(timer);
  timer = setTimeout(mountRestaurantTool, 100);
}

function init() {
  if (document.body) {
    scheduleMount();
    watchPageChanges();
    return;
  }
  document.addEventListener("DOMContentLoaded", init, { once: true });
}

function watchPageChanges() {
  if (window.__scRestaurantToolWatching) return;
  window.__scRestaurantToolWatching = true;

  for (const name of ["pushState", "replaceState"]) {
    const original = history[name];
    history[name] = function (...args) {
      const result = original.apply(this, args);
      scheduleMount();
      return result;
    };
  }

  window.addEventListener("popstate", scheduleMount);
  new MutationObserver(scheduleMount).observe(document.body, { childList: true, subtree: true });
}

startCapture();
init();
