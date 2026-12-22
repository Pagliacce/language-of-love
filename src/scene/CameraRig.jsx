import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { CAMERA, TIME } from '../config/timeline.js'
import { bladePoint } from '../lib/rose.js'
import { explorer } from '../lib/explorer.js'
import { layout } from '../lib/layout.js'
import { clock } from '../lib/clock.js'

const RAD = Math.PI / 180
const FOV = 34
const DESIGN_ASPECT = 0.88 // proporção da janela do vídeo original

// Interpolação cúbica monotônica: passa por todas as chaves sem trancos nem exageros.
function pchip(ts, ys) {
  const n = ts.length, h = [], d = [], m = new Array(n).fill(0)
  for (let i = 0; i < n - 1; i++) { h[i] = ts[i + 1] - ts[i]; d[i] = (ys[i + 1] - ys[i]) / h[i] }
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) continue
    const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1]
    m[i] = (a + b) / (a / d[i - 1] + b / d[i])
  }
  return (t) => {
    if (t <= ts[0]) return ys[0]
    if (t >= ts[n - 1]) return ys[n - 1]
    let i = 0
    while (t > ts[i + 1]) i++
    const s = (t - ts[i]) / h[i], s2 = s * s, s3 = s2 * s
    return (2 * s3 - 3 * s2 + 1) * ys[i] + (s3 - 2 * s2 + s) * h[i] * m[i] + (3 * s2 - 2 * s3) * ys[i + 1] + (s3 - s2) * h[i] * m[i + 1]
  }
}

// Contorno aproximado da planta inteira: [raio, altura].
const OUTLINE = [[2.05, -0.35], [2.0, 0.35], [1.3, 1.05], [0.6, 1.25], [0.15, -4.72]]
// Distância e altura do alvo para a rosa inteira caber entre as margens
// (frações da altura da tela), vista na elevação el.
function fitPlant(el, halfH, halfV, top, bottom) {
  const c = Math.cos(el * RAD), s = Math.sin(el * RAD)
  const hi = 1 - 2 * top, lo = -1 + 2 * bottom
  let d = 12, y = -1.6
  for (let i = 0; i < 14; i++) {
    let max = -9, min = 9, wide = 0
    for (const [r, h] of OUTLINE) for (const f of [-1, 0, 1]) { // f: atrás, no meio, à frente
      const up = (h - y) * c - f * r * s, z = d - (h - y) * s - f * r * c
      max = Math.max(max, up / (z * halfV)); min = Math.min(min, up / (z * halfV))
      if (f === 0) wide = Math.max(wide, r / (z * halfH))
    }
    d *= Math.pow(Math.max((max - min) / (hi - lo), wide / 0.95), 0.9)
    y += (((max + min) / 2 - (hi + lo) / 2) * halfV * d) / c
  }
  return { d, y }
}

function leafFrame(leaf, [u, v]) {
  const x = u * leaf.W, s = v * leaf.L, e = 0.02
  const P = (a, b) => new THREE.Vector3(...bladePoint(leaf, a, b, 1))
  const p = P(x, s)
  const n = P(x + e, s).sub(p).cross(P(x, s + e).sub(p)).normalize()
  if (n.y > 0) n.negate() // por baixo da folha, com a flor ao fundo
  return { p, n }
}

export default function CameraRig({ rose }) {
  const path = useMemo(() => {
    const leaf = rose.parts.find((p) => p.leaf)
    let prev = 0
    const keys = CAMERA.map((k) => {
      let { az, el, target } = k
      if (k.leaf) {
        const f = leafFrame(leaf, k.leaf)
        target = f.p.toArray()
        az = Math.atan2(f.n.x, f.n.z) / RAD
        el = Math.asin(f.n.y) / RAD
        while (az - prev > 180) az -= 360
        while (az - prev < -180) az += 360
      }
      prev = az
      return { t: k.t, az, el, target, w: Math.log(k.fit[0]), h: Math.log(k.fit[1]), dof: k.dof }
    })
    const ts = keys.map((k) => k.t)
    const f = (g) => pchip(ts, keys.map(g))
    return { az: f((k) => k.az), el: f((k) => k.el), x: f((k) => k.target[0]), y: f((k) => k.target[1]), z: f((k) => k.target[2]), w: f((k) => k.w), h: f((k) => k.h), dof: f((k) => k.dof) }
  }, [rose])

  const look = useMemo(() => new THREE.Vector3(), [])
  // pose atual da câmera e a transição em curso
  const rig = useMemo(() => ({ cur: null, from: null, version: explorer.version, k: 1, dur: 2, lift: 0 }), [])

  // Enquadramento da exploração: a rosa inteira ou uma pétala.
  const exploreGoal = (halfH, halfV, size) => {
    const { goal, petals, offAz, offEl } = explorer
    const fit = (w, h) => Math.log(Math.max(w / (2 * halfH), h / (2 * halfV)))
    if (goal === 'rose') { // a planta toda, com as folhas acima dos botões
      const { d, y } = fitPlant(26, halfH, halfV, Math.min(0.2, 66 / size.height), Math.min(0.38, 150 / size.height))
      return { x: 0, y, z: 0, az: 250 + offAz, el: 26 + offEl, ld: Math.log(d) }
    }
    const { view } = petals[goal]
    const c = Math.cos(clock.yaw), s = Math.sin(clock.yaw), [x, y, z] = view.target
    return { x: c * x + s * z, y: y - (view.drop ?? 0) * view.h, z: -s * x + c * z, az: view.az + clock.yaw / RAD + offAz + Math.sin(clock.idle * 0.5) * 1.2, el: THREE.MathUtils.clamp(view.el + offEl, -30, 80), ld: fit(view.w, view.h) }
  }

  useFrame(({ camera, size }, dt) => {
    const t = clock.t, i = clock.idle
    const aspect = size.width / size.height
    // Em telas estreitas a largura manda; em telas largas, a altura.
    const halfV = Math.tan((FOV / 2) * RAD) * Math.max(1, Math.min(1.7, DESIGN_ASPECT / aspect))
    const halfH = halfV * aspect
    let dist = Math.max(Math.exp(path.w(t)) / (2 * halfH), Math.exp(path.h(t)) / (2 * halfV))
    // no encerramento, a rosa inteira ocupa a área livre acima da mensagem
    const fin = THREE.MathUtils.smootherstep(t, 33.6, 38.6)
    let sink = 0
    if (fin > 0) {
      layout.eased += (layout.closing - layout.eased) * (1 - Math.exp(-Math.min(dt, 0.1) * 4))
      const last = fitPlant(path.el(t), halfH, halfV, aspect < 1 ? 0.075 : 0.05, layout.eased + 0.01)
      dist = Math.exp(THREE.MathUtils.lerp(Math.log(dist), Math.log(last.d), fin))
      sink = fin * (path.y(t) - last.y)
    } else layout.eased = layout.closing
    // leve respiração de câmera na mão, para não parecer mecânica
    const sway = Math.min(1, dist / 5)
    let pose = {
      az: path.az(t) + Math.sin(i * 0.41) * 0.9 + Math.sin(i * 0.23 + 1) * 0.8,
      el: THREE.MathUtils.clamp(path.el(t) + Math.sin(i * 0.33 + 2) * 0.6 + clock.tilt * 40, -80, 85),
      x: path.x(t) + Math.sin(i * 0.29) * 0.03 * sway, y: path.y(t) - sink + Math.sin(i * 0.37 + 0.6) * 0.03 * sway, z: path.z(t),
      ld: Math.log(dist),
    }
    const exploring = explorer.goal !== null
    if (exploring && explorer.petals.length) pose = exploreGoal(halfH, halfV, size)

    // nova meta: desliza da pose atual até ela, afastando-se no meio do caminho
    const turn = (a, b) => ((((b - a) % 360) + 540) % 360) - 180
    if (rig.version !== explorer.version) {
      rig.version = explorer.version
      if (rig.cur) {
        const near = Math.abs(turn(rig.cur.az, pose.az)) / 180
        rig.from = { ...rig.cur }
        rig.k = 0
        rig.dur = 1.9 + near * 1.1
        rig.lift = typeof explorer.goal === 'number' && rig.cur.ld < 1.3 ? 0.3 + near * 0.8 : 0.1
      }
    }
    if (rig.k < 1) {
      rig.k = Math.min(1, rig.k + Math.min(dt, 0.1) / rig.dur)
      const e = rig.k * rig.k * rig.k * (rig.k * (rig.k * 6 - 15) + 10), f = rig.from, g = pose
      const mix = (a, b) => a + (b - a) * e
      pose = { x: mix(f.x, g.x), y: mix(f.y, g.y), z: mix(f.z, g.z), el: mix(f.el, g.el), az: f.az + turn(f.az, g.az) * e, ld: mix(f.ld, g.ld) + Math.sin(Math.PI * e) * rig.lift }
    }
    explorer.travel = rig.k < 1 ? Math.sin(Math.PI * rig.k) : 0
    if (!exploring && rig.k >= 1 && !explorer.zoomed && explorer.now.k > 0.985) clock.hold = false // chegou: a apresentação continua
    rig.cur = pose

    const az = pose.az * RAD, el = pose.el * RAD, d = Math.exp(pose.ld) * explorer.now.k
    const z = explorer.now
    look.set(pose.x * z.k + z.ax, pose.y * z.k + z.ay, pose.z * z.k + z.az)
    camera.position.set(look.x + Math.sin(az) * Math.cos(el) * d, look.y + Math.sin(el) * d, look.z + Math.cos(az) * Math.cos(el) * d)
    camera.fov = (2 * Math.atan(halfV)) / RAD
    camera.near = 0.05
    camera.far = 60
    camera.lookAt(look)
    camera.updateProjectionMatrix()
    // no zoom livre, o foco é o ponto sob o ponteiro e nada fica desfocado
    const amt = THREE.MathUtils.smoothstep(1 - z.k, 0.03, 0.35)
    const reach = Math.hypot(camera.position.x - explorer.pivot[0], camera.position.y - explorer.pivot[1], camera.position.z - explorer.pivot[2])
    explorer.reach = reach
    explorer.near = amt * (1 - THREE.MathUtils.smoothstep(reach, 1.6, 3.2))
    camera.userData.focus = THREE.MathUtils.lerp(d, reach, amt)
    camera.userData.dof = THREE.MathUtils.lerp(path.dof(t), 0.5, explorer.focus) * (explorer.goal === 'rose' ? 1 - explorer.scene : 1) * (1 - amt)
  }, -2)
  return null
}
