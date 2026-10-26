// Put screenshots side by side (2 columns, filename under each) to compare versions visually.
// usage: node contact-sheet.cjs <out.jpg> <img1> <img2> [...]
const fs = require("fs"), path = require("path"), os = require("os")
const { chromium } = require(path.join(os.homedir(), ".npm/_npx/7d835fc058142333/node_modules/playwright"))
const CHROME = path.join(os.homedir(), "Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing")
;(async () => {
  const [out, ...files] = process.argv.slice(2); if (!files.length) { console.log("usage: node contact-sheet.cjs <out.jpg> <img>..."); process.exit(1) }
  const b = await chromium.launch({ executablePath: CHROME }), p = await b.newPage({ viewport: { width: 1400, height: 400 } })
  const mime = (f) => (f.endsWith(".png") ? "image/png" : "image/jpeg")
  await p.setContent(`<body style="margin:0;display:grid;grid-template-columns:1fr 1fr;gap:6px;font:12px sans-serif">${files.map((f) => `<div><img style="width:100%" src="data:${mime(f)};base64,${fs.readFileSync(f).toString("base64")}"><br>${path.basename(f)}</div>`).join("")}</body>`)
  await p.screenshot({ path: out, fullPage: true, type: "jpeg", quality: 60 }); await b.close(); console.log(path.resolve(out))
})()
