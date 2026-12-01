// PWA registration + update prompt (Task 10).
//
// The service worker itself lives in static/sw.js. This module is the
// testable browser side: it registers the worker and, when a new worker
// takes control (`controllerchange`, i.e. CACHE_VERSION was bumped), it
// reveals the update banner in index.html with the exact prompt string.

export const UPDATE_MESSAGE = "Versi baru tersedia — muat ulang";
export const OFFLINE_FIRST_VISIT_MESSAGE =
  "Butuh internet saat pertama membuka aplikasi";

export function showUpdatePrompt(banner, messageElement) {
  messageElement.textContent = UPDATE_MESSAGE;
  banner.hidden = false;
}

export async function registerServiceWorker({
  navigator: nav,
  window: win,
  document: doc,
} = {}) {
  const navigatorObj = nav ?? globalThis.navigator;
  const windowObj = win ?? globalThis.window;
  const documentObj = doc ?? globalThis.document;
  if (!navigatorObj || !("serviceWorker" in navigatorObj)) {
    return "unsupported";
  }
  const registration = await navigatorObj.serviceWorker.register("/sw.js");
  windowObj.addEventListener("controllerchange", () => {
    const banner = documentObj.getElementById("update-prompt");
    const message = documentObj.getElementById("update-message");
    if (banner && message) showUpdatePrompt(banner, message);
  });
  return registration;
}
