#!/usr/bin/env node
// Theme checker and fixer for src/styles/themes.css.
//
//   node scripts/themes.mjs check   every theme defines the tokens the app
//                                   reads, and text meets WCAG AA (exit 1 if not)
//   node scripts/themes.mjs fix     fill missing tokens from each theme's own
//                                   colours, nudge failing text until it passes,
//                                   and generate status colours; rewrites the file
//
// A theme only needs its core palette; everything else can be derived here.

import fs from "node:fs"

const FILE = new URL("../src/styles/themes.css", import.meta.url)
const LIST = new URL("../src/styles/themes.ts", import.meta.url)

// The hand-kept list that drives `dark:` utilities and color-scheme.
function listedDarkThemes() {
  const ts = fs.readFileSync(LIST, "utf8")
  const block = ts.match(/DARK_THEMES = new Set<string>\(\[([\s\S]*?)\]\)/)
  return new Set(block ? [...block[1].matchAll(/"([\w-]+)"/g)].map((m) => m[1]) : [])
}

// ---------- colour math (OKLCH <-> linear sRGB) ----------

const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const toGamma = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)
const clamp01 = (v) => Math.min(1, Math.max(0, v))

function oklchToLinear({ l, c, h }) {
  const hr = ((h || 0) * Math.PI) / 180
  const a = c * Math.cos(hr)
  const b = c * Math.sin(hr)
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
    -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
    -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
  ]
}

function linearToOklch([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  let H = (Math.atan2(B, A) * 180) / Math.PI
  if (H < 0) H += 360
  return { l: L, c: Math.hypot(A, B), h: H }
}

const inGamut = (col) => oklchToLinear(col).every((v) => v >= -1e-4 && v <= 1 + 1e-4)

// Lower chroma until the colour fits sRGB, keeping lightness and hue.
function fitGamut(col) {
  if (inGamut(col)) return col
  let lo = 0
  let hi = col.c
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2
    if (inGamut({ ...col, c: mid })) lo = mid
    else hi = mid
  }
  return { ...col, c: lo }
}

function parseColor(raw) {
  const v = raw.trim()
  const pct = (x, scale) => (x.endsWith("%") ? (parseFloat(x) / 100) * scale : parseFloat(x))
  let m = v.match(/^oklch\(\s*([\d.]+%?)\s+([\d.]+%?)\s+([\d.]+|none)(?:deg)?\s*(?:\/\s*([\d.]+%?))?\s*\)$/i)
  if (m) {
    return { l: pct(m[1], 1), c: pct(m[2], 0.4), h: m[3] === "none" ? 0 : parseFloat(m[3]), alpha: m[4] ? pct(m[4], 1) : 1 }
  }
  const fromRgb = (r, g, b, alpha) => ({ ...linearToOklch([r, g, b].map(toLinear)), alpha })
  m = v.match(/^#([0-9a-f]{3,8})$/i)
  if (m) {
    let hex = m[1]
    if (hex.length <= 4) hex = [...hex].map((x) => x + x).join("")
    const n = (i) => parseInt(hex.slice(i, i + 2), 16) / 255
    return fromRgb(n(0), n(2), n(4), hex.length === 8 ? n(6) : 1)
  }
  m = v.match(/^rgba?\(\s*([\d.]+%?)[\s,]+([\d.]+%?)[\s,]+([\d.]+%?)(?:[\s,/]+([\d.]+%?))?\s*\)$/i)
  if (m) {
    const ch = (x) => (x.endsWith("%") ? parseFloat(x) / 100 : parseFloat(x) / 255)
    return fromRgb(ch(m[1]), ch(m[2]), ch(m[3]), m[4] ? pct(m[4], 1) : 1)
  }
  m = v.match(/^hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%(?:[\s,/]+([\d.]+%?))?\s*\)$/i)
  if (m) {
    const [h, s, l] = [parseFloat(m[1]), parseFloat(m[2]) / 100, parseFloat(m[3]) / 100]
    const f = (n) => {
      const k = (n + h / 30) % 12
      return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))
    }
    return fromRgb(f(0), f(8), f(4), m[4] ? pct(m[4], 1) : 1)
  }
  return null
}

const fmt = ({ l, c, h }) => {
  const n = (x, d) => String(Number(x.toFixed(d)))
  return `oklch(${n(l, 3)} ${n(c, 3)} ${n(c < 0.002 ? 0 : h, 1)})`
}

// Colour as seen: a translucent colour is blended over what's under it.
function seen(col, under) {
  const rgb = oklchToLinear(col).map(clamp01)
  if (col.alpha >= 1 || !under) return rgb
  const below = seen(under)
  return rgb.map((v, i) => toLinear(toGamma(v) * col.alpha + toGamma(below[i]) * (1 - col.alpha)))
}

const luminance = (rgb) => 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]

function contrast(fg, bg, page) {
  const b = seen(bg, page)
  const f = seen(fg, { ...linearToOklch(b), alpha: 1 })
  const [hi, lo] = [luminance(f), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

// ---------- the theme contract ----------

const CORE = [
  "background", "foreground", "card", "card-foreground", "popover", "popover-foreground",
  "primary", "primary-foreground", "secondary", "secondary-foreground", "muted", "muted-foreground",
  "accent", "accent-foreground", "destructive", "destructive-foreground", "border", "input", "ring",
  "success", "success-foreground", "warning", "warning-foreground", "info", "info-foreground",
]

// [text, surface]: both used together as readable text, so WCAG AA 4.5:1.
const TEXT_PAIRS = [
  ["foreground", "background"],
  ["card-foreground", "card"],
  ["popover-foreground", "popover"],
  ["primary-foreground", "primary"],
  ["secondary-foreground", "secondary"],
  ["accent-foreground", "accent"],
  ["muted-foreground", "background"],
  ["muted-foreground", "card"],
  ["destructive", "background"],
  ["destructive-foreground", "destructive"],
  ["success", "background"],
  ["success-foreground", "success"],
  ["warning", "background"],
  ["warning-foreground", "warning"],
  ["info", "background"],
  ["info-foreground", "info"],
]
const AA = 4.5

// Status hues are fixed so green always means done and amber always means heads-up.
const STATUS = { success: 150, warning: 75, info: 245 }

// ---------- reading and writing themes.css ----------

function readThemes(css) {
  const blocks = []
  const re = /(:root(?:,\s*\[data-theme="light"\])?|\[data-theme="([^"]+)"\])\s*\{/g
  let m
  while ((m = re.exec(css))) {
    const open = m.index + m[0].length
    const close = css.indexOf("}", open)
    const body = css.slice(open, close).replace(/\/\*[\s\S]*?\*\//g, "")
    const tokens = {}
    for (const [, k, v] of body.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) tokens[k] = v.trim()
    blocks.push({ name: m[2] ?? "light", base: !m[2], open, close, tokens })
  }
  return blocks
}

function resolve(theme, base) {
  const all = { ...base.tokens, ...theme.tokens }
  const colors = {}
  for (const [k, v] of Object.entries(all)) {
    const c = parseColor(v)
    if (c) colors[k] = c
  }
  return colors
}

const isDark = (colors) => colors.background.l < 0.6

// Moves a colour's lightness away from `against` until the pair passes.
function nudge(col, against, page, target) {
  const goLighter = luminance(seen(against, page)) < 0.18
  let next = { ...col }
  for (let i = 0; i < 100 && contrast(next, against, page) < target; i++) {
    next = fitGamut({ ...next, l: clamp01(next.l + (goLighter ? 0.01 : -0.01)) })
  }
  if (contrast(next, against, page) >= target) return next
  const extreme = fitGamut({ l: goLighter ? 0.99 : 0.12, c: Math.min(col.c, 0.02), h: col.h, alpha: 1 })
  return contrast(extreme, against, page) >= contrast(next, against, page) ? extreme : next
}

// Text colour for a filled surface: whichever of near-white / near-black reads better.
function onColor(surface, page) {
  const light = { l: 0.985, c: 0.004, h: surface.h, alpha: 1 }
  const dark = { l: 0.18, c: 0.02, h: surface.h, alpha: 1 }
  return contrast(light, surface, page) >= contrast(dark, surface, page) ? light : dark
}

function statusColor(hue, colors) {
  const bg = colors.background
  const dark = isDark(colors)
  let col = fitGamut({ l: dark ? 0.78 : 0.52, c: 0.16, h: hue, alpha: 1 })
  col = nudge(col, bg, null, AA)
  return col
}

// Fills, regenerations and contrast nudges for one theme.
function planFixes(theme, base) {
  const own = theme.tokens
  const colors = resolve(theme, base)
  const changes = {}
  const set = (k, col, why) => {
    colors[k] = col
    changes[k] = { value: fmt(col), why }
  }
  const missing = (k) => !(k in own) && !theme.base

  if (missing("card")) set("card", colors.background, "filled")
  if (missing("card-foreground")) set("card-foreground", colors.foreground, "filled")
  if (missing("popover")) set("popover", colors.card, "filled")
  if (missing("popover-foreground")) set("popover-foreground", colors["card-foreground"], "filled")
  if (missing("ring")) set("ring", colors.primary, "filled")
  if (missing("input")) set("input", colors.border, "filled")
  if (missing("destructive")) {
    set("destructive", fitGamut({ l: isDark(colors) ? 0.66 : 0.56, c: 0.2, h: 27, alpha: 1 }), "filled")
  }
  for (const [name, hue] of Object.entries(STATUS)) {
    if (!(name in own)) set(name, statusColor(hue, colors), "status")
  }

  // Foregrounds that only exist to sit on a filled colour.
  for (const k of ["destructive", "success", "warning", "info"]) {
    if (!(`${k}-foreground` in own)) set(`${k}-foreground`, onColor(colors[k], colors.background), "filled")
  }

  // Contrast: adjust the text side of each failing pair; repeat until stable.
  for (let pass = 0; pass < 4; pass++) {
    let changed = false
    for (const [fg, bg] of TEXT_PAIRS) {
      if (!colors[fg] || !colors[bg]) continue
      if (contrast(colors[fg], colors[bg], colors.background) >= AA) continue
      // Text on the wrong side of its surface (light on light) gets a crisp
      // near-black/white; text that's merely faint moves only as far as needed.
      const page = colors.background
      const needsLighter = luminance(seen(colors[bg], page)) < 0.18
      const crossing = needsLighter ? colors[fg].l < colors[bg].l : colors[fg].l > colors[bg].l
      const start = crossing && fg.endsWith("-foreground") ? onColor(colors[bg], page) : colors[fg]
      const fixed = contrast(start, colors[bg], page) >= AA ? start : nudge(start, colors[bg], page, AA)
      set(fg, fixed, changes[fg]?.why === "filled" || changes[fg]?.why === "status" ? changes[fg].why : "contrast")
      changed = true
    }
    if (!changed) break
  }

  if (missing("radius")) changes.radius = { value: base.tokens.radius ?? "0.625rem", why: "filled" }
  return { changes, colors }
}

function audit(theme, base, darkList) {
  const colors = resolve(theme, base)
  const problems = []
  if (darkList.has(theme.name) !== isDark(colors)) {
    problems.push(`listed as ${darkList.has(theme.name) ? "dark" : "light"} in themes.ts, but its background is ${isDark(colors) ? "dark" : "light"}`)
  }
  for (const k of [...CORE, "radius"]) {
    if (!theme.base && !(k in theme.tokens)) problems.push(`--${k} not defined (falls back to the light base)`)
    else if (theme.base && !(k in theme.tokens)) problems.push(`--${k} missing from the base`)
  }
  for (const [fg, bg] of TEXT_PAIRS) {
    if (!colors[fg] || !colors[bg]) continue
    const ratio = contrast(colors[fg], colors[bg], colors.background)
    if (ratio < AA) problems.push(`--${fg} on --${bg}: ${ratio.toFixed(2)}:1 (needs ${AA}:1)`)
  }
  return problems
}

function writeFixes(css, themes, plans) {
  // Edit from the end so earlier offsets stay valid.
  for (const theme of [...themes].reverse()) {
    const { changes } = plans.get(theme.name)
    if (!Object.keys(changes).length) continue
    let body = css.slice(theme.open, theme.close)
    const added = []
    for (const [k, { value }] of Object.entries(changes)) {
      const decl = new RegExp(`(--${k}\\s*:\\s*)([^;]+)(;)`)
      if (decl.test(body)) body = body.replace(decl, `$1${value}$3`)
      else added.push(`  --${k}: ${value};`)
    }
    if (added.length) {
      body = body.replace(/\s*$/, "") + `\n\n  /* derived by scripts/themes.mjs */\n${added.join("\n")}\n`
    }
    css = css.slice(0, theme.open) + body + css.slice(theme.close)
  }
  return css
}

// ---------- CLI ----------

const mode = process.argv[2] ?? "check"
const css = fs.readFileSync(FILE, "utf8")
const themes = readThemes(css)
const base = themes.find((t) => t.base)

if (mode === "fix") {
  const plans = new Map()
  // Base first: other themes inherit from it.
  const ordered = [base, ...themes.filter((t) => !t.base)]
  for (const theme of ordered) {
    plans.set(theme.name, planFixes(theme, base))
    if (theme.base) {
      for (const [k, { value }] of Object.entries(plans.get(theme.name).changes)) base.tokens[k] = value
    }
  }
  fs.writeFileSync(FILE, writeFixes(css, themes, plans))
  let total = 0
  for (const theme of ordered) {
    const changes = Object.entries(plans.get(theme.name).changes)
    if (!changes.length) continue
    total += changes.length
    const by = (why) => changes.filter(([, c]) => c.why === why).map(([k]) => k)
    const parts = [
      by("filled").length && `filled ${by("filled").join(", ")}`,
      by("status").length && `status ${by("status").length}`,
      by("contrast").length && `contrast ${by("contrast").join(", ")}`,
    ].filter(Boolean)
    console.log(`${theme.name.padEnd(18)} ${parts.join(" | ")}`)
  }
  console.log(`\n${total} token changes written to src/styles/themes.css`)
} else {
  let failing = 0
  const darkList = listedDarkThemes()
  for (const theme of themes) {
    const problems = audit(theme, base, darkList)
    if (!problems.length) continue
    failing++
    console.log(`\n${theme.name}`)
    for (const p of problems) console.log(`  - ${p}`)
  }
  console.log(`\n${themes.length - failing}/${themes.length} themes pass (${themes.length} checked, WCAG AA ${AA}:1 for text).`)
  if (failing) {
    console.log("Run `pnpm themes:fix` to fill and repair them, then review the diff.")
    process.exit(1)
  }
}
