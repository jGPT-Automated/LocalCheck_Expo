// Walks onboarding to step 3 (auto check-in) on a web export at three sizes
// and saves a screenshot + DOM measurements of the circle card. Reuses the
// visual-QA Supabase stand-in; updates (PATCH) are answered with the matched
// rows here so step 1 can save. Usage: node journey.mjs <export dir> <out dir>
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync, mkdirSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
const repo = new URL("../../../../scripts/visual-qa/", import.meta.url).href;
const { chromium } = await import("playwright");
const { handleAuth, handleRest, SESSION } = await import(repo + "mock.mjs");
const { setOnboarding } = await import(repo + "fixtures.mjs");
const [dist, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const T = { ".html": "text/html", ".js": "application/javascript", ".ttf": "font/ttf", ".png": "image/png", ".svg": "image/svg+xml" };
const server = createServer((req, res) => { let f = join(dist, decodeURIComponent(new URL(req.url, "http://x").pathname)); if (!existsSync(f) || statSync(f).isDirectory()) f = join(dist, "index.html"); res.writeHead(200, { "content-type": T[extname(f)] ?? "application/octet-stream" }); res.end(readFileSync(f)); });
await new Promise((r) => server.listen(0, r));
const base = `http://localhost:${server.address().port}`;
setOnboarding(true);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ["--no-sandbox"] });
for (const vp of [{ w: 375, h: 667 }, { w: 393, h: 852 }, { w: 430, h: 932 }]) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, geolocation: { latitude: 30.311, longitude: -95.451 }, permissions: ["geolocation"] });
  await ctx.addInitScript(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), ["sb-ci-placeholder-auth-token", SESSION]);
  await ctx.routeWebSocket(/.*/, (s) => s.close());
  await ctx.route("**/*", async (route) => { const q = route.request(); const u = q.url(); if (u.startsWith(base)) return route.continue(); let r; if (u.includes("/rest/v1/")) r = handleRest(q.method() === "PATCH" ? "GET" : q.method(), u, q.headers()); /* answer updates with the matched rows */ else if (u.includes("/auth/v1/")) r = handleAuth(u); else if (u.includes("/functions/v1/")) r = { status: 200, body: "{}" }; else return route.abort(); await route.fulfill({ status: r.status, body: r.body, headers: { "content-type": "application/json", "access-control-allow-origin": "*", "access-control-expose-headers": "content-range", ...(r.headers ?? {}) } }); });
  const p = await ctx.newPage(); p.on("pageerror", e=>console.log("ERR",String(e).slice(0,200)));
  await p.goto(`${base}/onboarding`, { waitUntil: "networkidle" }).catch(() => {});
  await p.waitForTimeout(4000);
  const click = async (t, wait = 1500) => { await p.getByText(t, { exact: true }).first().click({ timeout: 6000 }); await p.waitForTimeout(wait); };
  await click("Get started"); await click("Basketball"); await click("Continue", 2500);
  await p.getByText(/^use my location$/i).last().click({ timeout: 6000 }); await p.waitForTimeout(3000);
  
  await p.getByText("Kasmiersky Park", { exact: true }).first().click({ timeout: 6000 }); await p.waitForTimeout(1200); const btn = p.getByText(/my court$/i).last(); await btn.click({ timeout: 6000 });
  await p.waitForTimeout(2500); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: `${out}/${vp.w}x${vp.h}.png` });
  const m = await p.evaluate(() => { const el = document.querySelector('[aria-label^="A 150 metre circle"]'); const r = el.getBoundingClientRect(); const cap = [...el.querySelectorAll('div')].find((d) => /^150 m around/.test(d.textContent) && d.children.length === 0); const c = cap.getBoundingClientRect(); const svg = el.querySelector('svg')?.getBoundingClientRect(); const doc = document.scrollingElement; return { card: { x: r.x, y: r.y, w: r.width, h: r.height }, leftGutter: r.x, rightGutter: innerWidth - r.right, caption: { centreOffset: (c.x + c.width / 2) - (r.x + r.width / 2), fontSize: getComputedStyle(cap).fontSize }, art: svg ? { w: svg.width, h: svg.height } : null, sideScroll: doc.scrollWidth > innerWidth }; });
  writeFileSync(`${out}/${vp.w}x${vp.h}.json`, JSON.stringify(m));
  await ctx.close();
}
await browser.close(); server.close();
