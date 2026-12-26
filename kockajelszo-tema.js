/* Világos-sötét mód. A <head>-ben, a tartalom előtt fut, így sötét módban sem villan fel világos oldal.
   Amíg a felhasználó nem választ, a készülék beállítását követi; utána a választása marad érvényben. */
(function () {
  "use strict";

  const KEY = "dw-theme";
  const NAV_COLOR = { light: "#eef2f8", dark: "#0a1020" };
  const root = document.documentElement;
  const system = window.matchMedia("(prefers-color-scheme: dark)");

  function stored() {
    try {
      const v = localStorage.getItem(KEY);
      return v === "dark" || v === "light" ? v : null;
    } catch (_) { return null; }
  }

  function apply(theme) {
    root.classList.add("kj-tema-valt");
    root.setAttribute("data-theme", theme);
    document.querySelectorAll('meta[name="theme-color"]').forEach(m => { m.content = NAV_COLOR[theme]; });
    const btn = document.getElementById("themeToggle");
    if (btn) btn.setAttribute("aria-checked", String(theme === "dark"));
    void root.offsetWidth;
    root.classList.remove("kj-tema-valt");
  }

  const current = () => stored() || (system.matches ? "dark" : "light");

  apply(current());
  system.addEventListener("change", () => apply(current()));
  window.addEventListener("storage", e => { if (e.key === KEY) apply(current()); });

  document.addEventListener("DOMContentLoaded", () => {
    apply(current());
    document.getElementById("themeToggle").addEventListener("click", () => {
      const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      try { localStorage.setItem(KEY, next); } catch (_) {}
      apply(next);
    });
  });
})();
