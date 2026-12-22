import { mulberry, lerp, clamp } from './random.js'
import { bladePoint, halfWidth } from './rose.js'

// ─────────────────────────────────────────────────────────────
//  MENSAGENS ESPECIAIS E ENQUADRAMENTO DAS PÉTALAS
//  Cada mensagem ocupa uma pétala só dela. O texto é assentado nas mesmas
//  coordenadas (x, s) das outras frases, então curva junto com a pétala.
// ─────────────────────────────────────────────────────────────
const RAD = Math.PI / 180
const CENTER = 0.66 // altura da mensagem na pétala (0 = base, 1 = ponta)

// Quebra mensagens longas em até 3 linhas parecidas, de preferência após vírgula.
export function splitLines(text, max = 27) {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean)
  const total = words.join(' ').length
  if (!total) return []
  const n = Math.min(3, words.length, Math.ceil(total / max))
  if (n === 1) return [words.join(' ')]
  let best = null
  const walk = (from, left, acc) => {
    if (left === 1) {
      const lines = [...acc, words.slice(from).join(' ')]
      const cost = Math.max(...lines.map((l) => l.length)) - lines.slice(0, -1).filter((l) => /[,;.!?]$/.test(l)).length * 5
      if (!best || cost < best.cost) best = { cost, lines }
      return
    }
    for (let i = from + 1; i <= words.length - left + 1; i++) walk(i, left - 1, [...acc, words.slice(from, i).join(' ')])
  }
  walk(0, n, [])
  return best.lines
}

// Ordem fixa: cada mensagem tem sua camada, das internas às externas.
const SLOTS = {
  balanced: [16, 26, 5, 24, 18, 29, 8, 10, 13, 21],
  outer: [18, 28, 20, 26, 22, 29, 23, 24, 21, 27],
}
export function assignPetals(count, layout, seed) {
  let slots = [...(SLOTS[layout] ?? SLOTS.balanced)]
  if (seed) { // "Redistribuir": sorteia outras pétalas, mantendo as camadas espalhadas
    const r = mulberry(seed * 7919)
    const lo = layout === 'outer' ? 17 : 4, span = (30 - lo) / 10
    slots = slots.map((_, k) => Math.floor(lo + (k + r() * 0.98) * span))
    for (let i = slots.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [slots[i], slots[j]] = [slots[j], slots[i]] }
  }
  return slots.slice(0, count)
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l) }
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

// De onde olhar a pétala: quase de frente para a superfície, pelo lado mais exposto.
function petalView(p, part, center = CENTER) {
  const s = center * p.L, e = 0.02
  const at = bladePoint(p, 0, s, 1)
  const tx = unit(sub(bladePoint(p, e, s, 1), bladePoint(p, -e, s, 1)))
  const ts = unit(sub(bladePoint(p, 0, s + e, 1), bladePoint(p, 0, s - e, 1)))
  let n = unit(cross(tx, ts))
  const out = [Math.cos(p.theta) * 0.5, 0.85, Math.sin(p.theta) * 0.5]
  if (dot(n, out) < 0) n = n.map((x) => -x)
  const side = part % 2 ? 0.2 : -0.2 // leve viés lateral, para a pétala não parecer plana
  const d = unit(n.map((x, i) => x + tx[i] * side))
  const el = clamp(Math.asin(d[1]) / RAD, 6, 66)
  let az = Math.atan2(d[0], d[2]) / RAD
  if (n[1] > 0.6) { // pétala deitada: alinha a câmera ao eixo base-ponta, senão o texto fica torto
    const o = ts[0] * n[0] + ts[2] * n[2] < 0 ? -1 : 1
    az = Math.atan2(ts[0] * o, ts[2] * o) / RAD + side * 35
  }
  const dir = [Math.sin(az * RAD) * Math.cos(el * RAD), Math.sin(el * RAD), Math.cos(az * RAD) * Math.cos(el * RAD)]
  const flip = dot(ts, [0, 1, 0].map((x, i) => x - dir[i] * dir[1])) < 0 // texto sempre em pé para quem olha
  return { target: at, az, el, flip }
}

export function planPetals(parts, words, { density }) {
  const base = 0.046 * Math.sqrt(Math.max(1, 22186 / density))
  const petals = parts.map((p, part) => ({ p, part })).filter(({ p }) => p.region === 'petals')
    .map(({ p, part }) => {
      const view = petalView(p, part)
      p.flip = view.flip // as frases em arco também ficam em pé na exploração
      return { part, p, view: { ...view, w: Math.min(0.95, p.W), h: 0.95 }, message: null, lines: [] }
    })
  const special = words.map((w, id) => ({ ...w, id })).filter((w) => w.special && w.special.leaf === undefined)
  for (const m of new Set(special.map((w) => w.special.index))) {
    const lines = special.filter((w) => w.special.index === m).sort((a, b) => a.special.line - b.special.line)
    const petal = petals[lines[0].special.petal]
    const { p, view } = petal
    const room = 2 * Math.min(halfWidth(p, CENTER - 0.08), halfWidth(p, CENTER + 0.08)) * 0.86
    const em = Math.min(base, room / Math.max(...lines.map((l) => l.aspect)))
    const gap = em * 1.22, sgn = view.flip ? -1 : 1
    petal.message = { index: m, text: lines[0].special.text }
    petal.lines = lines.map((w, i) => ({
      part: petal.part, x: 0, s: CENTER * p.L + sgn * ((lines.length - 1) / 2 - i) * gap, rot: view.flip ? Math.PI : 0,
      em, len: w.aspect * em, id: w.id, bright: 2,
    }))
    const longest = Math.max(...petal.lines.map((l) => l.len))
    view.w = clamp(longest * 1.22, 0.62, 1.3)
    view.h = clamp(longest * 1.05, 0.72, 1)
  }
  // primeiro as pétalas com mensagem, na ordem delas; depois as demais, de fora para dentro
  petals.sort((a, b) => (a.message?.index ?? 100 - a.part) - (b.message?.index ?? 100 - b.part))
  return petals
}

// ── Folhas: a declaração inteira, quebrada para acompanhar a largura da folha.
const LEAF_CENTER = 0.55
const LINE = 1.08 // entrelinha, em letras
export function layoutLeaf(p, part, text, measure) {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean)
  if (!words.length) return []
  const { flip } = petalView(p, part, LEAF_CENTER)
  const widths = words.map(measure), space = 0.24
  const s0 = 0.17 * p.L, s1 = 0.965 * p.L
  const attempt = (em) => {
    const rows = Math.floor((s1 - s0) / (em * LINE)), lines = []
    const top = (s1 - s0 - rows * em * LINE) / 2
    let at = 0
    for (let r = 0; r < rows && at < words.length; r++) {
      const d = top + (r + 0.5) * em * LINE
      const s = flip ? s0 + d : s1 - d // a leitura desce na tela
      // cabe na parte mais estreita da faixa, sem encostar no contorno
      const room = 2 * (Math.min(...[-0.5, 0, 0.42].map((k) => halfWidth(p, (s + k * em) / p.L))) - 0.034) / em
      let w = -space, n = at
      while (n < words.length && w + space + widths[n] <= room) w += space + widths[n++]
      if (n > at) lines.push({ text: words.slice(at, n).join(' '), s, em })
      at = n
    }
    return at === words.length ? lines : null
  }
  let lo = 0.008, hi = 0.066
  let best = attempt(lo)
  for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2, l = attempt(m); if (l) { best = l; lo = m } else hi = m }
  return best ?? []
}

export function planLeaves(leaves, words) {
  const all = words.map((w, id) => ({ ...w, id })).filter((w) => w.special?.leaf !== undefined)
  return leaves.map(({ p, part }, i) => {
    const view = petalView(p, part, LEAF_CENTER)
    const lines = all.filter((w) => w.special.leaf === i).map((w) => ({
      part, x: 0, s: w.special.s, rot: view.flip ? Math.PI : 0, em: w.special.em, len: w.aspect * w.special.em, id: w.id, bright: 2,
    }))
    // a folha inteira na tela, com folga embaixo para os controles
    return { part, p, leaf: true, index: i, lines, message: lines.length ? { index: i } : null, view: { ...view, w: p.W * 2.25, h: p.L * 1.42, drop: 0.045 } }
  })
}

// Faixa reservada: as frases comuns contornam a mensagem em vez de cruzá-la.
export const reserved = (petal) => petal.lines.map((l) => ({ x: l.x, s: l.s, hw: l.len / 2 + l.em * 0.12, hh: l.em * 0.5 }))

// Malha da superfície: fundo escuro na exploração e alvo do toque.
export function petalGrid(p, nx = 34, ns = 40) {
  const pos = [], idx = []
  for (let j = 0; j <= ns; j++) {
    const v = lerp(0.03, 0.998, j / ns)
    for (let i = 0; i <= nx; i++) pos.push(...bladePoint(p, (i / nx * 2 - 1) * halfWidth(p, v) * 0.995, v * p.L, 1))
  }
  for (let j = 0; j < ns; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, a + 1, b, a + 1, b + 1, b) }
  return { pos, idx }
}
