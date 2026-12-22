import { TIME } from '../config/timeline.js'

// Relógio único da experiência. Toda a cena é função de clock.t, por isso
// pausar, voltar e reiniciar são instantâneos.
export const clock = {
  t: 0,
  idle: 0, //   tempo contínuo, para respiração e poeira
  sceneT: 0, // tempo mostrado pela cena (a exploração mostra a rosa já aberta)
  playing: false,
  still: false, // zoom ligado: até a respiração da flor para
  hold: false, // a exploração segura a apresentação
  rate: 0, //   acelera e freia com suavidade
  speed: 1,
  yaw: 0, //    giro feito com o dedo no final
  yawVel: 0,
  tilt: 0,
  dragging: false,
  settled: new Float32Array(0),
  langCount: 0,
  tick(dt) {
    const d = Math.min(dt, 0.1)
    const run = this.playing && !this.hold
    this.rate += ((run ? 1 : 0) - this.rate) * (1 - Math.exp(-d * (run ? 5 : 7)))
    if (!run && this.rate < 0.01) this.rate = 0
    this.t = Math.min(TIME.end, this.t + d * this.speed * this.rate)
    this.idle += d * this.speed * (this.hold && !this.still ? Math.max(this.rate, 0.45) : this.rate)
    if (!this.dragging) {
      this.yaw += this.yawVel * d
      this.yawVel *= Math.exp(-d * 1.6)
      // depois do fim, a rosa segue girando bem devagar
      if (run && this.t >= TIME.end) this.yaw += d * 0.05
      this.tilt *= Math.exp(-d * 1.2)
    }
  },
  seek(t) { this.t = this.sceneT = Math.max(0, Math.min(TIME.end, t)); this.yaw = this.yawVel = this.tilt = 0 },
  // quantas frases já pousaram
  count() {
    const a = this.settled
    let lo = 0, hi = a.length
    while (lo < hi) { const m = (lo + hi) >> 1; a[m] <= this.t ? (lo = m + 1) : (hi = m) }
    return lo
  },
}
