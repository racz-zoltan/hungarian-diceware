/* Offline működés, frissítés és telepítés. */
(function () {
  "use strict";

  const $ = id => document.getElementById(id);

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", e => {
      if (e.data === "uj-valtozat") $("updateToast").hidden = false;
    });
    window.addEventListener("load", async () => {
      try {
        await navigator.serviceWorker.register("/kockajelszo-sw.js", { scope: "/", updateViaCache: "none" });
        const reg = await navigator.serviceWorker.ready;
        reg.active.postMessage("frissites");
      } catch (_) { /* az oldal service worker nélkül is működik */ }
    });
  }
  $("updateBtn").addEventListener("click", () => location.reload());

  const box = $("installBox");
  const btn = $("installBtn");
  let promptEvent = null;

  window.addEventListener("beforeinstallprompt", e => {
    e.preventDefault();
    promptEvent = e;
    btn.hidden = false;
    box.hidden = false;
  });
  btn.addEventListener("click", async () => {
    if (!promptEvent) return;
    promptEvent.prompt();
    await promptEvent.userChoice;
    promptEvent = null;
    box.hidden = true;
  });
  window.addEventListener("appinstalled", () => { box.hidden = true; });

  // iPhone/iPad: nincs telepítési ablak, csak a Megosztás menü.
  if (navigator.standalone === false && navigator.maxTouchPoints > 0) {
    $("installHint").textContent = "Koppints a Megosztás gombra, majd a „Főképernyőhöz adás” pontra.";
    btn.hidden = true;
    box.hidden = false;
  }
})();
