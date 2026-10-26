// Framer CLI exec script: replace one component instance — and its breakpoint/variant replicas —
// by another component, keeping its attributes; object controls (arrays, fonts, files…) are copied
// with the plugin API because the DSL can't set them.
// Prepend before running:  const OLD = "<instance id>", COMP = "<component identifier>"
//   COMP examples: "local-module:canvasComponent/<componentId>:default",
//                  "local-module:codeFile/<codeFileId>:default",
//                  or the componentIdentifier of an instance added with addComponentInstance(url).
// Variant ids of native components differ between copies: map $control__variant yourself if needed.
await framer.agent.getNodesOfTypes({ types: ["ComponentInstanceNode"] }).catch(() => 0)
const q = (v) => String(v).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n")
const flat = (a) => { const o = {}; for (const [k, v] of Object.entries(a)) { if (v == null || k === "component") continue; if (typeof v === "object") { for (const [kk, vv] of Object.entries(v)) o[k + "." + kk] = vv } else o[k] = v } return o }
const all = await framer.getNodesWithType("ComponentInstanceNode")
const old = all.find((n) => n.id === OLD); if (!old) throw new Error("instance not found: " + OLD)
const reps = all.filter((n) => n.id !== OLD && n.id.endsWith(OLD))
const s = await framer.agent.serialize({ id: OLD, depth: 0 }, {})
const par = await framer.agent.serialize({ id: s.$parentId, depth: 1 }, {})
const index = par.children.findIndex((c) => c.id === OLD)
const base = flat(s.attributes), TAG = "sw" + Date.now().toString(36)
let r = await framer.agent.applyChanges(`+ComponentInstanceNode ${TAG} parent="${s.$parentId}" index="${index}" component="${COMP}" name="${q(old.name || "")}" ${Object.entries(base).map(([k, v]) => `${k}="${q(v)}"`).join(" ")};`, {})
const nid = r.renamedIds?.[TAG]; console.log("created", nid, r.message, JSON.stringify(r.errors || {}).slice(0, 300))
if (!nid) throw new Error("creation failed — old instance kept")
const objects = Object.fromEntries(Object.entries(old.controls || {}).filter(([, v]) => v && typeof v === "object"))
if (Object.keys(objects).length) { await (await framer.getNode(nid)).setAttributes({ controls: objects }); console.log("object controls copied:", Object.keys(objects).join(",")) }
const C = []
for (const rp of reps) { const a = flat((await framer.agent.serialize({ id: rp.id, depth: 0 }, {})).attributes); const d = Object.entries(a).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(base[k])); if (d.length) C.push(`SET ${rp.id.slice(0, rp.id.length - OLD.length)}${nid} ${d.map(([k, v]) => `${k}="${q(v)}"`).join(" ")};`) }
if (C.length) { r = await framer.agent.applyChanges(C.join("\n"), {}); console.log("replicas", C.length, r.message) }
r = await framer.agent.applyChanges(`DEL ${OLD};`, {}); console.log("old deleted", r.message, "replicas:", reps.length)
