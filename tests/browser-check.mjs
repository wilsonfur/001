import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const base = "http://127.0.0.1:4173";
const outDir = "/tmp/sizing-screens";
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ headless: true });
const errors = [];

function attach(page, label) {
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`${label} console: ${msg.text()}`);
  });
  page.on("pageerror", (err) => errors.push(`${label} pageerror: ${err.message}`));
}

async function assert(cond, message) {
  if (!cond) throw new Error(message);
}

const desktop = await browser.newPage({ viewport: { width: 1280, height: 900 } });
attach(desktop, "desktop");
await desktop.goto(base, { waitUntil: "networkidle" });
await desktop.waitForSelector("[data-best-size]");

const lang = await desktop.getAttribute("html", "lang");
await assert(lang === "zh-Hant", `lang is ${lang}`);

const manifest = await desktop.evaluate(async () => {
  const res = await fetch("/manifest.webmanifest");
  return res.json();
});
await assert(manifest.name === "SIZING 車架尺寸與騎姿配對計算器", "manifest name");
await assert(manifest.short_name === "SIZING", "short_name");
await assert(manifest.display === "standalone", "display");
await assert(manifest.icons.some((i) => i.sizes === "192x192"), "192 icon");
await assert(manifest.icons.some((i) => i.sizes === "512x512"), "512 icon");

const apple = await desktop.evaluate(() => ({
  capable: document.querySelector('meta[name="apple-mobile-web-app-capable"]')?.getAttribute("content"),
  status: document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')?.getAttribute("content"),
  icon: document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute("href"),
}));
await assert(apple.capable === "yes", "apple capable");
await assert(Boolean(apple.status), "apple status bar");
await assert(apple.icon === "/icons/apple-touch-icon.png", "apple icon");

const swReady = await desktop.evaluate(async () => {
  if (!("serviceWorker" in navigator)) return false;
  const reg = await navigator.serviceWorker.ready;
  return Boolean(reg.active);
});
await assert(swReady, "service worker not ready");

let best = await desktop.textContent("[data-best-size]");
await assert(best?.trim() === "49", `default Elara best size ${best}`);
let hxhy = await desktop.textContent("[data-actual-hxhy]");
await assert(hxhy?.includes("443") && hxhy?.includes("584"), `default HX/HY ${hxhy}`);

await desktop.selectOption("#modelId", "sl8");
await desktop.waitForSelector("[data-best-size]");
best = await desktop.textContent("[data-best-size]");
hxhy = await desktop.textContent("[data-actual-hxhy]");
await assert(best?.trim() === "49", `SL8 best ${best}`);
await assert(hxhy?.includes("435") && hxhy?.includes("582"), `SL8 HX/HY ${hxhy}`);

await desktop.click('[data-preset="tall_rider"]');
await desktop.waitForSelector("[data-best-size]");
best = await desktop.textContent("[data-best-size]");
await assert(best?.trim() === "54", `177cm SL8 best ${best}`);

const share = await desktop.getAttribute("[data-line-share]", "href");
await assert(share?.startsWith("https://line.me/R/share?text="), `LINE href ${share}`);
await assert(decodeURIComponent(share).includes("SIZING 車架配對結果"), "LINE summary text");

await desktop.fill("#clientName", "測試騎士");
await desktop.click('[data-action="save-record"]');
await desktop.click('[data-view="records"]');
await desktop.waitForSelector(".record-item");
const recordText = await desktop.textContent(".record-item");
await assert(recordText?.includes("測試騎士"), "saved record missing");

await desktop.click('[data-view="frames"]');
await desktop.fill("#draft-name", "測試車架");
await desktop.click('[data-action="save-frame"]');
await desktop.waitForSelector("text=測試車架");

await desktop.click('[data-view="fit"]');
await desktop.click('[data-preset="sl8_ref"]');
await desktop.selectOption("#modelId", "sl8");
await desktop.click('[data-action="pin-best"]');
await desktop.selectOption("#modelId", "elara");
await desktop.click('[data-action="pin-best"]');
await desktop.selectOption("#modelId", "ostro3");
await desktop.click('[data-action="pin-best"]');
await desktop.click('[data-view="compare"]');
const pinCount = await desktop.locator(".pin-card").count();
await assert(pinCount === 3, `pin count ${pinCount}`);

await desktop.screenshot({ path: `${outDir}/desktop-compare.png`, fullPage: true });
await desktop.click('[data-view="fit"]');
await desktop.screenshot({ path: `${outDir}/desktop-fit.png`, fullPage: true });

await desktop.click('[data-action="cycle-theme"]');
await desktop.click('[data-action="cycle-theme"]');
await desktop.screenshot({ path: `${outDir}/desktop-dark.png`, fullPage: true });

const mobile = await browser.newPage({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  userAgent:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
});
attach(mobile, "mobile");
await mobile.goto(base, { waitUntil: "networkidle" });
await mobile.waitForSelector("[data-best-size]");
const navVisible = await mobile.locator(".bottom-nav").isVisible();
await assert(navVisible, "mobile nav hidden");
const tableHidden = await mobile.locator(".desktop-only").evaluate((el) => getComputedStyle(el).display === "none");
await assert(tableHidden, "desktop table should hide on mobile");
const cards = await mobile.locator(".size-card").count();
await assert(cards >= 6, `mobile size cards ${cards}`);
await mobile.screenshot({ path: `${outDir}/mobile-fit.png`, fullPage: true });
await mobile.click('[data-view="compare"]');
await mobile.screenshot({ path: `${outDir}/mobile-compare.png`, fullPage: true });

const ipad = await browser.newPage({ viewport: { width: 820, height: 1180 } });
attach(ipad, "ipad");
await ipad.goto(base, { waitUntil: "networkidle" });
await ipad.waitForSelector("[data-best-size]");
await ipad.screenshot({ path: `${outDir}/ipad-fit.png`, fullPage: true });

const offline = await browser.newPage({ viewport: { width: 390, height: 844 } });
attach(offline, "offline");
await offline.goto(base, { waitUntil: "networkidle" });
await offline.evaluate(async () => navigator.serviceWorker.ready);
await offline.context().setOffline(true);
await offline.reload({ waitUntil: "domcontentloaded" });
await offline.waitForSelector("[data-best-size]", { timeout: 10000 });
const offlineTitle = await offline.textContent("h1");
await assert(offlineTitle?.includes("SIZING"), "offline reload failed");

await browser.close();

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log("browser checks passed");
console.log(`screenshots in ${outDir}`);
