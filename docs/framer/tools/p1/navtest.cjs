const path = require("path"), os = require("os"), fs = require("fs")
const { chromium } = require(path.join(os.homedir(), ".npm/_npx/7d835fc058142333/node_modules/playwright"))
const CHROME = path.join(os.homedir(), "Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing")
;(async () => {
  const b = await chromium.launch({ executablePath: CHROME, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] })
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(String(e).slice(0, 150)))
  await p.goto("https://dreamlike-components.framer.website/?r=" + Math.random()); await p.waitForTimeout(5000)
  const shot = async (f) => { const cdp = await ctx.newCDPSession(p); const s = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 60 }); fs.writeFileSync(f, Buffer.from(s.data, "base64")) }
  await p.evaluate(() => document.getElementById("navigation")?.scrollIntoView({ block: "start" })); await p.waitForTimeout(2500); await shot("p1/nav-1.jpg")
  // back to top visible?
  const btt = await p.evaluate(() => { const el = [...document.querySelectorAll('[role="button"]')].find(e => /Back to top/.test(e.textContent)); if (!el) return null; const r = el.getBoundingClientRect(); return { op: getComputedStyle(el).opacity, x: r.x + r.width / 2, y: r.y + r.height / 2, scrollY: scrollY } })
  console.log("back to top", JSON.stringify(btt))
  // open phone menu
  await p.evaluate(() => document.querySelector('[data-framer-name="Phone frame"]')?.scrollIntoView({ block: "center" })); await p.waitForTimeout(800)
  const tog = await p.evaluate(() => { const f = document.querySelector('[data-framer-name="Phone frame"] [data-framer-name="Toggle"]'); if (!f) return null; const r = f.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })
  console.log("toggle", JSON.stringify(tog))
  if (tog) { await p.mouse.click(tog[0], tog[1]); await p.waitForTimeout(1200); await shot("p1/nav-2-open.jpg"); const h = await p.evaluate(() => document.querySelector('[data-framer-name="Phone frame"]').getBoundingClientRect().height); console.log("phone frame height after open", h) }
  // announcement dismiss
  await p.evaluate(() => document.getElementById("navigation")?.scrollIntoView({ block: "start" })); await p.waitForTimeout(800)
  const close = await p.evaluate(() => { const f = document.querySelector('[data-framer-name="Close"]'); if (!f) return null; const r = f.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })
  if (close) { await p.mouse.click(close[0], close[1]); await p.waitForTimeout(1000); await shot("p1/nav-3-dismissed.jpg") }
  if (btt) { await p.evaluate(() => { const el = [...document.querySelectorAll('[role="button"]')].find(e => /Back to top/.test(e.textContent)); el.scrollIntoView({ block: "center" }) }); await p.waitForTimeout(500); const pos = await p.evaluate(() => { const el = [...document.querySelectorAll('[role="button"]')].find(e => /Back to top/.test(e.textContent)); const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }); await p.mouse.click(pos[0], pos[1]); await p.waitForTimeout(2500); console.log("scrollY after back to top", await p.evaluate(() => scrollY)) }
  console.log("errors", errs.join(" | ") || "none"); await b.close()
})()
