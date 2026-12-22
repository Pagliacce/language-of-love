import { mulberry, lerp, clamp } from './random.js'
import { planLeaves, planPetals, reserved } from './petals.js'
import { TIME } from '../config/timeline.js'

// ─────────────────────────────────────────────────────────────
//  GEOMETRIA DA ROSA
//  Cada pétala, sépala e folha é uma "lâmina": uma superfície curva descrita
//  por poucos números. As frases são assentadas em coordenadas planas (x, s)
//  dessa lâmina, e o shader dobra cada letra sobre a superfície 3D.
//  Assim a mesma palavra acompanha a pétala do botão fechado à flor aberta.
// ─────────────────────────────────────────────────────────────
export const STEM_LENGTH = 4.7
const RECEPTACLE = 0.11 // quanto o caule entra por dentro da base das pétalas
export const PART_TEXELS = 7
const GOLDEN = 2.399963
const COLOR = { petals: 0, stem: 1, leaves: 2, center: 3 }

export function stemOffset(y) {
  return [0.2 * Math.sin(0.62 * y), 0.1 * Math.sin(0.95 * y)]
}

function makeParts(rand) {
  const parts = []
  const add = (p) => parts.push({ kind: 0, baseR: 0, baseY: 0, ruffle: 0, phase: rand() * 6.28, wrap: 0, shell: 0, curl: 0, fold: 0, glow: 0, delay: 0, shape: 'petal', ...p })

  // miolo: pétalas pequenas, enroladas e brilhantes
  for (let i = 0; i < 9; i++) {
    const t = i / 8
    const L = lerp(1.0, 1.12, t)
    add({ region: 'center', theta: i * GOLDEN + 0.4, L, W: lerp(0.24, 0.5, t), bud: [0.6, -0.3], wrap: 1, shell: i * 0.004,
      open: [lerp(0.35, 1.0, t), lerp(-0.5, -0.95, t)], cup: lerp(6.5, 2.9, t), curl: 0.05, ruffle: 0.02, glow: lerp(1, 0.4, t), delay: 0.5, tone: rand() })
  }
  // pétalas: 30, de dentro para fora
  const N = 30
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1)
    const L = lerp(1.08, 2.0, Math.pow(t, 0.9)) * lerp(0.95, 1.06, rand())
    // saem quase deitadas da base e sobem: as de dentro fecham, as de fora caem
    const open = [lerp(0.92, 1.48, t) + (rand() - 0.5) * 0.1, lerp(-1.0, 1.85, Math.pow(t, 1.6)) + (rand() - 0.5) * 0.3]
    // a concha de cada pétala acompanha a distância dela até o centro
    const kk = (open[1] - open[0]) / L
    const rAt = (Math.cos(open[0]) - Math.cos(open[0] + kk * L * 0.7)) / kk
    add({
      region: 'petals', theta: i * GOLDEN + (rand() - 0.5) * 0.35, L, W: L * lerp(0.46, 0.6, Math.pow(t, 0.5)), t, tone: rand(),
      bud: [lerp(0.8, 0.98, t), lerp(-0.42, -0.5, t) + rand() * 0.16], wrap: 1, shell: 0.03 + i * 0.006,
      open, cup: lerp(0.95, 0.7, t) / Math.max(0.26, rAt), curl: lerp(0.05, 0.2, t) * lerp(0.8, 1.25, rand()), ruffle: lerp(0.03, 0.1, t), delay: 0.5 * (1 - t), glow: 0.28 * Math.pow(1 - t, 2),
    })
  }
  // sépalas
  for (let i = 0; i < 5; i++) {
    add({ region: 'leaves', sepal: true, shape: 'leaf', theta: (i / 5) * 6.283 + 0.3, L: 0.82, W: 0.13, baseR: 0.07, baseY: 0.0, bud: [1.0, 0.0], wrap: 1, shell: 0.27,
      open: [1.3 + rand() * 0.1, 2.55 + rand() * 0.35], cup: 1.2, curl: -0.12, delay: 0.1 })
  }
  // folhas ao longo do caule (a primeira é a "folha principal" do close)
  const leaves = [
    { baseY: -1.55, theta: 1.55, L: 1.2, W: 0.44 },
    { baseY: -2.2, theta: 4.35, L: 1.12, W: 0.42 },
    { baseY: -2.95, theta: 0.35, L: 1.25, W: 0.45 },
    { baseY: -3.65, theta: 3.3, L: 1.05, W: 0.39 },
  ]
  for (const l of leaves) {
    add({ region: 'leaves', leaf: true, shape: 'leaf', baseR: 0.05, bud: [0.22, 0.3], open: [0.7, 1.75], cup: 0.35, curl: 0.0, fold: 0.32, ruffle: 0.035, delay: 0, ...l })
  }
  // caule
  add({ kind: 1, region: 'stem', theta: 0, L: STEM_LENGTH, W: 0.075, bud: [0, 0], open: [0, 0], cup: 0 })
  return parts
}

// meia-largura do contorno na altura v (0 = base, 1 = ponta)
export function halfWidth(p, v) {
  if (v <= 0 || v >= 1) return 0
  if (p.shape === 'leaf') {
    const stalk = p.sepal ? 0 : 0.13
    if (v < stalk) return 0.012
    const u = (v - stalk) / (1 - stalk)
    return p.W * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 0.85) * (1 - 0.18 * u) + 0.006
  }
  const wob = 1 + 0.035 * Math.sin(v * 11 + p.phase) 
  return p.W * 1.06 * (0.12 + 0.88 * Math.pow(v, 0.62)) * Math.sqrt(1 - Math.pow(v, 5)) * wob
}

// Mesma função do shader (blade), usada aqui para ordem de chegada e câmera.
export function bladePoint(p, x, s, o) {
  const p0 = lerp(p.bud[0], p.open[0], o)
  const p1 = lerp(p.bud[1], p.open[1], o)
  let k = (p1 - p0) / p.L
  if (Math.abs(k) < 1e-3) k = 1e-3
  const ph = p0 + k * s
  let r = (Math.cos(p0) - Math.cos(ph)) / k + p.baseR + p.shell * (1 - o)
  let h = (Math.sin(ph) - Math.sin(p0)) / k
  const c = Math.max(1e-3, lerp(p.wrap ? 1 / Math.max(r, 0.07) : p.cup, p.cup, o))
  const v = s / p.L
  const lat = Math.sin(x * c) / c
  let inw = (1 - Math.cos(x * c)) / c
  inw += p.fold * Math.abs(x) + p.ruffle * o * v * v * Math.sin((x / p.W) * 5 + p.phase + v * 3) - p.curl * p.L * (Math.pow(v, 6) + 0.8 * v * Math.pow(x / p.W, 4)) * (0.12 + 0.88 * o)
  r -= Math.cos(ph) * inw
  h += Math.sin(ph) * inw
  const ct = Math.cos(p.theta), st = Math.sin(p.theta)
  const off = stemOffset(p.baseY + 0)
  return [ct * r - st * lat + off[0], h + p.baseY, st * r + ct * lat + off[1]]
}

export function partData(parts) {
  const d = new Float32Array(parts.length * PART_TEXELS * 4)
  parts.forEach((p, i) => {
    const off = stemOffset(p.baseY)
    d.set([
      p.kind, p.theta, p.baseR, p.baseY,
      p.L, p.W, p.ruffle, p.phase,
      p.bud[0], p.bud[1], p.wrap, p.shell,
      p.open[0], p.open[1], p.cup, p.curl,
      p.delay, p.glow, COLOR[p.region], p.fold,
      off[0], off[1], p.leaf ? 1 : 0, p.tone ?? 0.5,
    ], i * PART_TEXELS * 4)
  })
  return d
}

// Sorteio de frases que evita repetir a mesma frase por perto.
class Picker {
  constructor(words, region, rand) {
    this.rand = rand
    this.pool = words.map((w, id) => ({ ...w, id })).filter((w) => !w.special && w.regions.includes(region))
    if (!this.pool.length) this.pool = words.map((w, id) => ({ ...w, id })).filter((w) => !w.special)
    this.cum = []
    let s = 0
    for (const w of this.pool) this.cum.push((s += w.weight))
    this.sum = s
    this.unique = this.pool.length
    this.near = []
  }
  reset() { this.near = [] }
  draw() {
    const r = this.rand() * this.sum
    let a = 0, b = this.cum.length - 1
    while (a < b) { const m = (a + b) >> 1; this.cum[m] < r ? (a = m + 1) : (b = m) }
    return this.pool[a]
  }
  pick(x, s, em, maxLen) {
    const R = em * 9
    let fallback = null
    for (let i = 0; i < 12; i++) {
      const w = this.draw()
      if (w.aspect * w.scale * em > maxLen) continue
      fallback ??= w
      if (this.unique < 20) break
      let ok = true
      for (let j = this.near.length - 1, n = 0; j >= 0 && n < 260; j--, n++) {
        const q = this.near[j]
        if (q.id === w.id && Math.abs(q.x - x) < R && Math.abs(q.s - s) < R) { ok = false; break }
      }
      if (ok) { fallback = w; break }
    }
    if (fallback) this.near.push({ id: fallback.id, x, s })
    return fallback
  }
}

// Preenche uma lâmina com linhas de texto.
function fillBlade(p, em, picker, rand, out, partIndex, zones = [], outlineOnly = false) {
  const inside = (x, s, m = 1) => Math.abs(x) < halfWidth(p, s / p.L) * m && s > 0
  const blocked = (x, s, r) => zones.some((z) => Math.abs(x - z.x) < z.hw + r && Math.abs(s - z.s) < z.hh + r)
  // a frase inteira, de ponta a ponta, precisa ficar fora das mensagens especiais
  const clear = (at, d, len, size) => {
    if (!zones.length) return true
    const n = Math.ceil(len / (size * 0.6))
    for (let i = 0; i <= n; i++) { const a = at(d + (len * i) / n); if (blocked(a[0], a[1], size * 0.34)) return false }
    return true
  }
  const put = (x, s, rot, w, size, bright) => out.push({ part: partIndex, x, s, rot, em: size, len: w.aspect * size, id: w.id, bright })
  picker.reset()

  // contorno: palavras em fila desenhando a borda
  const contour = (side, inset, size, bright, v0, v1) => {
    let v = v0
    while (v < v1) {
      const s = v * p.L, x = side * Math.max(0, halfWidth(p, v) - inset)
      const w = picker.pick(x, s, size, p.L * 0.2)
      if (!w) break
      // avança pelo contorno até percorrer o comprimento da palavra
      let v2 = v, acc = 0, px = x, ps = s
      while (acc < w.aspect * size && v2 < v1) {
        v2 += 0.0025
        const nx = side * Math.max(0, halfWidth(p, v2) - inset), ns = v2 * p.L
        acc += Math.hypot(nx - px, ns - ps); px = nx; ps = ns
      }
      if (v2 >= v1 && acc < w.aspect * size * 0.8) break
      const a = Math.atan2(ps - s, px - x)
      put((x + px) / 2, (s + ps) / 2, side > 0 ? a + Math.PI : a, w, size, bright)
      v = v2 + 0.004
    }
  }
  const tryLine = (at, dMax, size, step0, bright) => {
    let d = step0
    while (d < dMax) {
      const a = at(d)
      if (!inside(a[0], a[1], 0.97) || (zones.length && blocked(a[0], a[1], size * 0.34))) { d += size * 0.8; continue }
      const sz = size * (0.9 + rand() * 0.2)
      let w, len, m, room = p.L * 0.55
      // perto da borda, procura uma frase que ainda caiba
      for (let tries = 0; tries < 5; tries++) {
        w = picker.pick(a[0], a[1], sz, room)
        if (!w) break
        len = w.aspect * sz
        m = at(d + len / 2)
        const e = at(d + len)
        if (inside(e[0], e[1], 0.985) && inside(m[0], m[1], 0.985) && clear(at, d, len, sz)) break
        w = null
        room = len * 0.75
      }
      if (!w) { d += size; continue }
      put(m[0], m[1], m[2], w, sz, bright())
      d += len + size * (0.18 + rand() * 0.3)
    }
  }

  if (p.shape === 'leaf') {
    for (const side of [-1, 1]) contour(side, em * 0.35, em * 0.9, 0.95, 0.02, 0.985)
    if (outlineOnly) return
    if (!p.sepal) {
      let s = p.L * 0.14
      while (s < p.L * 0.95) { // nervura central
        const w = picker.pick(0, s, em * 1.15, p.L * 0.4)
        if (!w) break
        const len = w.aspect * em * 1.15
        if (s + len > p.L * 0.97) break
        put(0, s + len / 2, -Math.PI / 2, w, em * 1.15, 1); s += len + em * 0.35
      }
      for (const side of [-1, 1]) { // nervuras laterais
        const ang = side > 0 ? 0.72 : Math.PI - 0.72
        const c = Math.cos(ang), sn = Math.sin(ang)
        let size = em
        for (let s0 = -0.1 * p.L; s0 < p.L; ) {
          tryLine((d) => [c * d, s0 + sn * d, side > 0 ? ang : ang - Math.PI], p.W * 2.2, size, em * 1.35 + rand() * em, () => 0.35 + rand() * 0.55)
          const next = em * lerp(0.75, 1.45, rand())
          s0 += ((size + next) * 0.5) / Math.cos(0.72)
          size = next
        }
      }
    } else {
      for (let x = -p.W; x < p.W; x += em * 0.92) tryLine((d) => [x * (0.6 + 0.4), d, Math.PI / 2], p.L, em, rand() * em * 4, () => 0.3 + rand() * 0.6)
    }
    return
  }

  // pétala: contorno claro + linhas em leque ou em arco
  for (const side of [-1, 1]) contour(side, em * 0.25, em * 0.8, 1, 0.12, 0.999)
  const c = p.L * 0.55 // centro virtual do leque, abaixo da base
  const wobA = (rand() - 0.5) * 0.05, wobF = 2 + rand() * 2
  const bright = () => 0.1 + 0.75 * Math.pow(rand(), 1.6)
  const spacing = em * 0.93
  const maxA = 1.1
  if (p.arc) {
    let size = em
    for (let R = c + spacing * 0.6; R < c + p.L; ) {
      const n = maxA * R
      tryLine((d) => {
        const a = (d - n) / R + wobA * Math.sin(R * wobF * 3)
        const rr = R + 0.02 * p.L * Math.sin(a * 6 + p.phase)
        return [Math.sin(a) * rr, Math.cos(a) * rr - c, -a + (p.flip ? Math.PI : 0)]
      }, n * 2, size, rand() * size * 5, bright)
      const next = em * lerp(0.78, 1.3, rand())
      R += (size + next) * 0.475
      size = next
    }
  } else {
    const dA = spacing / (c + p.L * 0.78)
    const K = Math.ceil(maxA / dA)
    for (let k = -K; k <= K; k++) {
      let z = 0, q = Math.abs(k)
      if (q === 0) z = 8
      else while (q % 2 === 0) { q /= 2; z++ }
      const start = Math.max(c, spacing / (dA * Math.pow(2, z)) * 0.8)
      if (start > c + p.L) continue
      const flip = rand() < 0.5
      const a0 = k * dA
      tryLine((d) => {
        const R = start + d
        const a = a0 + wobA * Math.sin(R * wobF)
        return [Math.sin(a) * R, Math.cos(a) * R - c, Math.PI / 2 - a + (flip ? Math.PI : 0)]
      }, c + p.L - start, em, rand() * em * 5, bright)
    }
  }
}

function fillStem(p, em, picker, rand, out, partIndex) {
  picker.reset()
  const around = 2 * Math.PI * p.W
  // receptáculo: anéis de frases que alargam o topo do caule até encostar nas pétalas
  for (let s = -RECEPTACLE; s < 0.1; s += em * 0.8) {
    const k = 1 + 0.9 * Math.exp(s * -7) // mesmo alargamento do shader
    for (let x = rand() * em; x < around; ) {
      const w = picker.pick(x, s, em * 0.9, around * k * 0.3)
      if (!w) break
      const len = w.aspect * em * 0.9
      out.push({ part: partIndex, x: x + len / k / 2, s, rot: 0, em: em * 0.9, len: len / k, id: w.id, bright: 0.2 + rand() * 0.6 })
      x += (len + em * 0.25) / k
    }
  }
  const cols = Math.max(4, Math.round(around / (em * 0.86)))
  for (let c = 0; c < cols; c++) {
    let s = 0.02 + rand() * 0.05
    const flip = rand() < 0.5
    while (s < p.L) {
      const size = em * lerp(0.8, 1.25, rand())
      const x = ((c + (rand() - 0.5) * 0.4) / cols) * around
      const w = picker.pick(x, s, size, 0.9)
      if (!w) { s += em; continue }
      const len = w.aspect * size
      out.push({ part: partIndex, x, s: s + len / 2, rot: flip ? Math.PI / 2 : -Math.PI / 2, em: size, len, id: w.id, bright: 0.15 + rand() * 0.7 })
      s += len + size * 0.25
    }
  }
}

const SEED = 20260214
// As três folhas de baixo, já com a mesma forma que terão na rosa.
export const messageLeaves = (parts = makeParts(mulberry(SEED))) =>
  parts.map((p, part) => ({ p, part })).filter(({ p }) => p.leaf).slice(1)

const SHARE = { petals: 0.855, center: 0.05, stem: 0.05, leaves: 0.045 }

export function buildRose(words, { density, seed = SEED }) {
  const rand = mulberry(seed)
  const parts = makeParts(rand)
  parts.forEach((p) => { p.arc = p.region === 'center' ? rand() < 0.5 : rand() < 0.42 })
  const placed = []

  // pétalas exploráveis e mensagens especiais, antes de assentar o resto
  const petals = [...planPetals(parts, words, { density }), ...planLeaves(messageLeaves(parts), words)]
  const zones = Object.fromEntries(petals.filter((q) => q.message && !q.leaf).map((q) => [q.part, reserved(q)]))
  const specials = petals.flatMap((q) => q.lines)

  const goals = {}
  for (const k in SHARE) goals[k] = Math.round(density * SHARE[k])
  goals.petals += density - Object.values(goals).reduce((a, b) => a + b, 0) // total exato

  for (const region of ['leaves', 'petals', 'center', 'stem']) {
    const mine = parts.map((p, i) => [p, i]).filter(([p]) => p.region === region)
    let goal = goals[region]
    const written = new Set(petals.filter((q) => q.leaf && q.lines.length).map((q) => q.part))
    const gen = (em, final) => {
      const out = []
      const r = mulberry(seed + region.length * 77)
      const picker = new Picker(words, region, r)
      for (const [p, i] of mine) p.kind === 1 ? fillStem(p, em, picker, r, out, i) : fillBlade(p, em * (p.sepal ? 0.8 : 1), picker, r, out, i, zones[i], final && written.has(i))
      return out
    }
    // acha o tamanho de letra que rende a quantidade pedida
    let em = region === 'petals' ? 0.03 : 0.024
    let best = null
    for (let k = 0; k < 7; k++) {
      const out = gen(em)
      if (out.length >= goal && (!best || out.length < best.length)) best = out
      const ratio = out.length / goal
      if (ratio >= 1 && ratio < 1.025) break
      em *= Math.pow(ratio * 0.99, 0.5)
    }
    best ??= gen(em * 0.9)
    if (region === 'leaves' && written.size) {
      // Folha com declaração guarda só o contorno de frases. A letra das demais não
      // muda; as frases que saíram daqui vão para as pétalas e o total se mantém.
      best = gen(em, true)
      goals.petals += goal - best.length
      goal = best.length
    }
    // retira o excedente ao acaso para bater o número exato
    for (let extra = best.length - goal; extra > 0; extra--) {
      const j = Math.floor(rand() * best.length)
      best[j] = best[best.length - 1]; best.pop()
    }
    for (const w of best) placed.push(w)
  }

  // instante em que cada palavra chega ao lugar
  const settled = new Float32Array(placed.length)
  placed.forEach((w, i) => {
    const p = parts[w.part]
    const r = rand()
    let t0
    if (p.kind === 1) t0 = 1.5 + (w.s / p.L) * 3.4 + r * 0.7
    else if (p.leaf) t0 = 3.4 + (-p.baseY - 1.5) * 0.75 + (w.s / p.L) * 0.9 + r * 0.5
    else if (p.sepal) t0 = 1.9 + (w.s / p.L) * 1.2 + r * 0.5
    else {
      const h = clamp(bladePoint(p, w.x, w.s, 0)[1] / 1.75)
      t0 = TIME.gather + Math.pow(h, 0.9) * 2.4 + Math.pow(r, 0.8) * 1.6
    }
    w.t0 = t0
    w.dur = 1.35 + rand() * 0.55
    w.rnd = rand()
    settled[i] = t0 + w.dur * 0.92
  })
  settled.sort()
  specials.forEach((w, i) => { w.t0 = parts[w.part].leaf ? 4.2 + (i % 12) * 0.12 : TIME.gather + 2.6 + (i % 7) * 0.25; w.dur = 1.6; w.rnd = 0.05 + ((i * 0.618) % 0.9) })
  return { parts, placed, settled, petals, specials }
}

// Palavras soltas que flutuam ao redor e nunca pousam.
export function buildAmbient(words, count, seed = 77) {
  const rand = mulberry(seed)
  const pool = words.map((_, id) => id).filter((id) => !words[id].special)
  return Array.from({ length: count }, () => {
    const id = pool[Math.floor(rand() * pool.length)]
    const em = 0.03 + 0.09 * Math.pow(rand(), 3)
    return { part: -1, x: 0, s: 0, rot: 0, em, len: words[id].aspect * em, id, bright: rand(), t0: rand() * 6, dur: 1, rnd: rand() }
  })
}
