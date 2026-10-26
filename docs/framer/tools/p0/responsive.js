const PAGES = { pf6pUlexN: "MuQAkkNHC", v7aKVCeMc: "wJK4nPEDX", JohUctjXS: "qHWVSlcWZ", JQAxRSm_W: "En3bZ9TR8", AKkbAGCim: "rjA_B0Wfn" }
const out = {}
for (const [page, primary] of Object.entries(PAGES)) {
  const p = await framer.agent.serialize({ id: page, depth: 0 }, {})
  if ((p.$breakpoints || []).length > 1) { console.log(page, "already has breakpoints"); continue }
  const T = "r" + Date.now().toString(36) + page.slice(0, 3)
  let r = await framer.agent.applyChanges(`CREATE_VARIANT ${T}t from="${primary}";\nCREATE_VARIANT ${T}p from="${primary}";`, {})
  const tab = r.renamedIds[T + "t"], ph = r.renamedIds[T + "p"]
  const cmds = [`SET ${tab} name="Tablet" width="810px" left="1300px" top="0px";`, `SET ${ph} name="Phone" width="390px" left="2210px" top="0px";`]
  const tree = await framer.agent.serialize({ id: primary, depth: 12 }, {})
  const pad = (v, h) => v.split(" ").map((x, i) => (i % 2 === 1 && x === "48px") || (i % 2 === 1 && x === "40px") ? h : x).join(" ")
  const walk = (n) => {
    const a = n.attributes || {}
    if (n.type === "FrameNode") {
      if (a.padding && /48px|40px/.test(a.padding)) { cmds.push(`SET ${tab}${n.id} padding="${pad(a.padding, "32px")}";`); cmds.push(`SET ${ph}${n.id} padding="${pad(a.padding, "24px").replace(/^(48px|40px)/, "32px")}";`) }
      if (a.layout === "grid") { const c = Number(a.gridColumnCount) || 1; cmds.push(`SET ${tab}${n.id} gridColumnCount="${Math.min(c, 2)}";`); cmds.push(`SET ${ph}${n.id} gridColumnCount="${n.name === "Components list" || c === 2 ? 1 : Math.min(c, 2)}";`) }
      if (a.width === "96px" && n.name === "Number") cmds.push(`SET ${ph}${n.id} width="1fr";`)
    }
    for (const c of n.children || []) walk(c)
  }
  walk(tree)
  r = await framer.agent.applyChanges(cmds.join("\n"), {}); out[page] = [tab, ph, cmds.length, r.message, JSON.stringify(r.errors || {}).slice(0, 200)]
}
console.log(JSON.stringify(out, null, 1))
