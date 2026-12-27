/* Kockajelszó service worker: a főoldalt teszi elérhetővé internet nélkül.
   A játékokhoz és az edzésnaplóhoz nem nyúl (az utóbbinak saját service workere van).

   Verziószámot nem kell léptetni. A változat kulcsa maga az index.html: abban minden
   fájl integrity értéke szerepel, ezért ha bármelyik fájl (például a szószedet) változik,
   az index.html is változik, és a gyorsítótár magától megújul. Az új változat csak akkor
   veszi át a régi helyét, ha minden fájlja hibátlanul letöltődött. */
"use strict";

const PREFIX = "kockajelszo-";
const PAGE = "/index.html";
const OPTIONAL = [
  "/favicon.svg", "/favicon.ico", "/vilagos_kocka_32.png", "/vilagos_kocka_184.png",
  "/kockajelszo-ikonok/ikon-180.png", "/privacy-policy.html",
  "/keepass-szolistak/magyar_szoszedet_7776.txt",
  ...["instrument-sans-400", "instrument-sans-500", "instrument-sans-600", "instrument-sans-700",
      "bricolage-grotesque-600", "bricolage-grotesque-800", "jetbrains-mono-500"]
    .flatMap(f => [`/fonts/${f}.woff2`, `/fonts/${f}-hu.woff2`])
];
const OWN_FILE = /^\/(diceware[\w-]*\.(js|css)|kockajelszo-(arculat\.css|tema\.js|pwa\.js))$/;

async function currentCache() {
  const names = (await caches.keys()).filter(k => k.startsWith(PREFIX)).reverse();
  for (const name of names) {
    const cache = await caches.open(name);
    if (await cache.match(PAGE)) return { name, cache };
  }
  return null;
}

async function hash(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].slice(0, 8).map(b => b.toString(16).padStart(2, "0")).join("");
}

function filesOf(html) {
  return [...html.matchAll(/<(?:script|link)\b[^>]*\bintegrity="([^"]+)"[^>]*>/g)].map(([tag, integrity]) => ({
    url: new URL(tag.match(/\b(?:src|href)="([^"]+)"/)[1], self.location.origin + "/").pathname,
    integrity
  }));
}

async function fillOptional(cache) {
  await Promise.allSettled(OPTIONAL.map(async url => {
    if (await cache.match(url)) return;
    const res = await fetch(url, { cache: "no-cache" });
    if (res.ok && !res.redirected) await cache.put(url, res);
  }));
}

/* Igazat ad vissza, ha egy korábbi változatot újra cserélt. */
async function refresh() {
  const page = await fetch("/", { cache: "no-store" });
  const html = await page.clone().text();
  // Csak a saját oldalunkat tároljuk el, egy wifi-belépőoldalt például nem.
  if (!page.ok || page.redirected || !html.includes('id="passphraseOutput"')) throw new Error("Nem a Kockajelszó oldala");

  const old = await currentCache();
  const name = PREFIX + await hash(html);
  if (old && old.name === name) {
    await fillOptional(old.cache);
    return false;
  }

  await caches.delete(name);
  const cache = await caches.open(name);
  try {
    await Promise.all(filesOf(html).map(async ({ url, integrity }) => {
      const res = await fetch(url, { integrity, cache: "reload" });
      if (!res.ok) throw new Error(url);
      await cache.put(url, res);
    }));
    await fillOptional(cache);
    await cache.put(PAGE, page);
  } catch (e) {
    await caches.delete(name);
    throw e;
  }
  for (const k of await caches.keys()) {
    if (k.startsWith(PREFIX) && k !== name) await caches.delete(k);
  }
  return old !== null;
}

let running = null;
function refreshOnce() {
  running = running || refresh().finally(() => { running = null; });
  return running;
}

self.addEventListener("install", e => {
  e.waitUntil(refreshOnce().then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

self.addEventListener("message", e => {
  if (e.data !== "frissites") return;
  e.waitUntil(refreshOnce().then(
    changed => { if (changed) e.source.postMessage("uj-valtozat"); },
    () => { /* nincs hálózat vagy félkész feltöltés: marad a mostani változat */ }
  ));
});

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;

  const isPage = e.request.mode === "navigate" && (url.pathname === "/" || url.pathname === PAGE);
  if (!isPage && !OWN_FILE.test(url.pathname) && !OPTIONAL.includes(url.pathname)) return;

  e.respondWith((async () => {
    const current = await currentCache();
    const hit = current && await current.cache.match(isPage ? PAGE : url.pathname);
    return hit || fetch(e.request);
  })());
});
