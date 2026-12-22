import { clock } from './clock.js'
import { clamp } from './random.js'
import { SHOW_LEAF, TIME } from '../config/timeline.js'

const smooth = (t, a, b) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k) }
// Folha do close na apresentação. Se a declaração dela foi desligada, outra que tenha.
export const shownLeaf = (petals) => { const l = petals.filter((p) => p.leaf); return l[SHOW_LEAF]?.message ? l[SHOW_LEAF] : l.find((p) => p.message) ?? l[SHOW_LEAF] }

// Estado do modo "Explorar pétalas". A cena lê daqui a cada quadro.
//  goal: null = apresentação | 'rose' = rosa inteira | número = posição em petals
export const explorer = {
  petals: [],
  goal: null,
  scene: 0, //  0 = momento da animação, 1 = rosa toda aberta
  dim: 0, //    o mesmo, aliviado durante o voo
  own: 0, //    destaque pedido pela exploração
  focus: 0, //  quanto a cena está concentrada numa pétala
  weight: new Float32Array(0), // destaque de cada parte
  offAz: 0, offEl: 0, // ajuste fino feito com o dedo
  // Zoom livre no ponteiro. A câmera mostrada é a original transformada por
  // alvo * k + (ax, ay, az): k < 1 aproxima. `to` é o destino, `now` o valor suavizado.
  to: { k: 1, ax: 0, ay: 0, az: 0 },
  now: { k: 1, ax: 0, ay: 0, az: 0 },
  pivot: [0, 0, 0], // ponto da flor sob o ponteiro
  reach: 6, //         distância da câmera até ele
  limit: 0.27, //      até onde pode chegar perto dele
  anchor: null, //     posição do ponteiro em que o pivô foi escolhido
  near: 0, //          0 = normal, 1 = bem de perto
  hit: null, //        definido pela cena: (x, y) da tela -> ponto 3D
  pan: null, //        definido pela cena: (dx, dy) -> deslocamento 3D
  version: 0,
  travel: 0, // 0 a 1 a 0 durante o voo entre pétalas: a rosa reacende no caminho
  pick: null, // definido pela cena: (x, y) da tela -> posição em petals ou -1

  load(petals, partCount) {
    this.petals = petals
    this.weight = new Float32Array(partCount)
    this.eased = new Float32Array(partCount) // só a parte da exploração
    this.show = shownLeaf(petals)?.part ?? -1
    if (typeof this.goal === 'number') this.goal = Math.min(this.goal, petals.length - 1)
    this.version++
  },
  go(goal) {
    if (goal === this.goal) return
    this.goal = goal
    this.offAz = this.offEl = 0
    this.resetZoom()
    this.version++
    clock.hold = true // a apresentação espera; a câmera libera quando voltar ao lugar
    clock.yawVel = 0
  },
  get zoomed() { return this.to.k < 0.97 },
  resetZoom() { this.anchor = null; Object.assign(this.to, { k: 1, ax: 0, ay: 0, az: 0 }) },
  // f < 1 aproxima mantendo parado o ponto que está em (x, y)
  zoomAt(x, y, f) {
    const t = this.to
    if (f < 1) {
      // com o ponteiro parado, o alvo é sempre o mesmo ponto da flor
      if (!this.anchor || Math.hypot(this.anchor[0] - x, this.anchor[1] - y) > 6) {
        const h = this.hit?.(x, y)
        if (!h) return
        this.anchor = [x, y]
        this.pivot = h.point
        this.reach = h.distance
        this.limit = h.empty ? 2.4 : 0.27 // no vazio, para antes de perder a rosa de vista
      }
      const p = this.pivot, distance = this.reach
      const pending = t.k / this.now.k // o que ainda falta do giro anterior da roda
      f = Math.max(f, Math.min(1, this.limit / (distance * pending)))
      t.k *= f
      t.ax = t.ax * f + p[0] * (1 - f)
      t.ay = t.ay * f + p[1] * (1 - f)
      t.az = t.az * f + p[2] * (1 - f)
    } else {
      this.anchor = null
      // afastar refaz o caminho de volta até o enquadramento original
      const k = Math.min(this.goal === null ? 1 : 1.7, t.k * f)
      const m = k >= 0.999 ? 0 : (1 - k) / Math.max(1e-6, 1 - t.k)
      t.ax *= m; t.ay *= m; t.az *= m
      t.k = k > 0.97 && k < 1 ? 1 : k
      if (t.k === 1) t.ax = t.ay = t.az = 0
    }
    if (this.zoomed) { clock.hold = true; clock.rate = 0; clock.yawVel = 0 } // a apresentação espera enquanto você lê
  },
  drag(dx, dy) {
    if (this.zoomed) { // de perto, arrastar move a vista
      const m = this.pan?.(dx, dy)
      if (!m) return
      this.anchor = null
      for (const [i, a] of ['ax', 'ay', 'az'].entries()) { this.to[a] += m[i]; this.now[a] += m[i] }
      this.pivot = this.pivot.map((v, i) => v + m[i])
      return
    }
    const wide = this.goal === 'rose'
    this.offAz = wide ? this.offAz - dx * 0.4 : clamp(this.offAz - dx * 0.16, -38, 38)
    this.offEl = clamp(this.offEl + dy * 0.14, wide ? -40 : -28, wide ? 45 : 28)
  },
  tick(dt) {
    const d = Math.min(dt, 0.1)
    clock.still = this.zoomed
    const z = 1 - Math.exp(-d * 9)
    for (const a in this.to) this.now[a] += (this.to[a] - this.now[a]) * z
    if (Math.abs(this.now.k - this.to.k) < 1e-4) Object.assign(this.now, this.to)
    this.scene = clamp(this.scene + (this.goal === null ? -d : d) / 1.9)
    const on = typeof this.goal === 'number'
    const ease = 1 - Math.exp(-d * 3.2)
    this.own += ((on ? 1 : 0) - this.own) * ease
    if (this.own < 0.002 && !on) this.own = 0
    // na apresentação, o close da folha usa o mesmo destaque, guiado pelo tempo
    const [a, b, c, e] = TIME.leaf
    const show = on ? 0 : smooth(clock.t, a, b) * (1 - smooth(clock.t, c, e)) * (1 - this.scene)
    this.focus = Math.max(this.own, show)
    const sel = on ? this.petals[this.goal]?.part : -1
    for (let i = 0; i < this.weight.length; i++) {
      this.eased[i] += ((i === sel ? 1 : 0) - this.eased[i]) * ease
      if (this.eased[i] < 0.002) this.eased[i] = 0
      this.weight[i] = i === this.show ? Math.max(this.eased[i], show) : this.eased[i]
    }
    this.dim = this.focus * (1 - 0.6 * this.travel)
    const k = this.scene * this.scene * (3 - 2 * this.scene)
    clock.sceneT = clock.t + (Math.max(clock.t, 14.2) - clock.t) * k
  },
}
