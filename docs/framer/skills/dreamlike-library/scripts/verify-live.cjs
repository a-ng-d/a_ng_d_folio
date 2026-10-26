// Load a published Framer page headless and report: JS errors, requests to third-party code hosts,
// sensor listeners, canvases, and a screenshot (desktop + optional phone width).
// usage: node verify-live.cjs <url> [outPrefix=verify] [--phone] [--scroll-to-canvas]
// Needs the cached Playwright + Chromium (see framer-gotchas.md); SwiftShader gives WebGL headless.
const fs = require("fs"), path = require("path"), os = require("os")
const PW = path.join(os.homedir(), ".npm/_npx/7d835fc058142333/node_modules/playwright")
const CHROME = path.join(os.homedir(), "Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing")
const { chromium } = require(PW)
const [url, prefix = "verify"] = process.argv.slice(2).filter((a) => !a.startsWith("--"))
const phone = process.argv.includes("--phone"), toCanvas = process.argv.includes("--scroll-to-canvas")
if (!url) { console.log("usage: node verify-live.cjs <url> [outPrefix] [--phone] [--scroll-to-canvas]"); process.exit(1) }
;(async () => {
  const b = await chromium.launch({ executablePath: CHROME, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] })
  for (const [label, viewport] of [["desktop", { width: 1440, height: 900 }], ...(phone ? [["phone", { width: 390, height: 844 }]] : [])]) {
    const ctx = await b.newContext({ viewport })
    await ctx.addInitScript(() => { window.__sensors = 0; const add = window.addEventListener; window.addEventListener = function (n, ...a) { if (/^device(orientation|motion)/.test(n)) window.__sensors++; return add.call(this, n, ...a) } })
    await ctx.route("**/*", (r) => r.continue({ headers: { ...r.request().headers(), "cache-control": "no-cache" } }))
    const p = await ctx.newPage(), errors = [], remote = new Set()
    p.on("pageerror", (e) => errors.push(String(e).slice(0, 200)))
    p.on("request", (r) => { const h = new URL(r.url()).host; if (/esm\.sh|unpkg|jsdelivr|cdnjs|skypack/.test(h)) remote.add(r.url().slice(0, 120)) })
    await p.goto(url + (url.includes("?") ? "&" : "?") + "r=" + Math.random(), { waitUntil: "domcontentloaded" })
    await p.waitForTimeout(5000)
    if (toCanvas) await p.evaluate(() => { const c = [...document.querySelectorAll("canvas")].sort((a, b) => b.width * b.height - a.width * a.height)[0]; c?.scrollIntoView({ block: "center" }) })
    await p.waitForTimeout(5000)
    const info = await p.evaluate(() => ({ canvases: document.querySelectorAll("canvas").length, sensors: window.__sensors, title: document.title }))
    const cdp = await ctx.newCDPSession(p), shot = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 65 })
    const file = `${prefix}-${label}.jpg`; fs.writeFileSync(file, Buffer.from(shot.data, "base64"))
    // React hydration warnings (#418/#422/#425) are reported separately: often pre-existing, not fatal
    const hydration = errors.filter((e) => /#4(18|22|25)/.test(e)).length
    console.log(JSON.stringify({ viewport: label, ...info, remoteCode: [...remote], jsErrors: errors.filter((e) => !/#4(18|22|25)/.test(e)), hydrationWarnings: hydration, screenshot: path.resolve(file) }, null, 1))
    await ctx.close()
  }
  await b.close()
})()
