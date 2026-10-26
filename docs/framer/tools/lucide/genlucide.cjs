const { icons } = require("lucide"); const fs = require("fs")
const lic = fs.readFileSync(require.resolve("lucide/package.json").replace("package.json", "LICENSE"), "utf8").trim()
const tags = ["path", "circle", "rect", "line", "polyline", "polygon", "ellipse"]
const count = Object.keys(icons).length
const data = {}
for (const [name, node] of Object.entries(icons)) data[name] = node[2].map(([t, a]) => { if (!tags.includes(t)) throw new Error("tag " + t); return [tags.indexOf(t), ...Object.entries(a).flat().map(String)] })
const body = Object.entries(data).map(([k, v]) => `    ${k}: ${JSON.stringify(v)},`).join("\n")
const tpl = fs.readFileSync("LucideIcon.template.tsx", "utf8")
const out = tpl.replace("__COUNT__", count).replace("__COUNT__", count).replace("__LICENSE__", lic.split("\n").map((l) => (" * " + l).replace(/ +$/, "")).join("\n")).replace("__TAGS__", JSON.stringify(tags)).replace("__ICONS__", body)
fs.writeFileSync("LucideIcon.tsx", out); console.log("bytes", out.length, "icons", count)
