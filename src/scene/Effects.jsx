import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { quadVertex, downFragment, upFragment, finalFragment } from '../shaders/post.js'
import { clock } from '../lib/clock.js'
import { explorer } from '../lib/explorer.js'

// Pós-processamento próprio e enxuto: brilho (bloom) em 5 níveis reduzidos,
// interferência de holograma, vinheta e correção de cor.
const LEVELS = 5
const mat = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: quadVertex, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false })

export default function Effects({ glow, tier }) {
  const { gl, scene, camera, size, viewport, setDpr } = useThree()
  const fx = useMemo(() => {
    const opt = { type: THREE.HalfFloatType, depthBuffer: false }
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
    quad.frustumCulled = false
    const qs = new THREE.Scene()
    qs.add(quad)
    return {
      main: new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: tier.samples }),
      down: Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(4, 4, opt)),
      up: Array.from({ length: LEVELS - 1 }, () => new THREE.WebGLRenderTarget(4, 4, opt)),
      dm: mat(downFragment, { tMap: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 0 } }),
      um: mat(upFragment, { tMap: { value: null }, tAdd: { value: null }, uTexel: { value: new THREE.Vector2() }, uMix: { value: 0.9 } }),
      fm: mat(finalFragment, { tScene: { value: null }, tBloom: { value: null }, uBloom: { value: 1 }, uGlitch: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 1 } }),
      quad, qs, qc: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    }
  }, [tier])

  useEffect(() => () => {
    fx.main.dispose(); [...fx.down, ...fx.up].forEach((r) => r.dispose())
    fx.dm.dispose(); fx.um.dispose(); fx.fm.dispose(); fx.quad.geometry.dispose()
  }, [fx])

  useEffect(() => {
    const w = Math.max(2, Math.floor(size.width * viewport.dpr)), h = Math.max(2, Math.floor(size.height * viewport.dpr))
    fx.main.setSize(w, h)
    for (let i = 0; i < LEVELS; i++) {
      const a = Math.max(2, w >> (i + 1)), b = Math.max(2, h >> (i + 1))
      fx.down[i].setSize(a, b)
      fx.up[i]?.setSize(a, b)
    }
  }, [fx, size, viewport.dpr])

  // Se o aparelho não acompanhar, a resolução cai aos poucos (e só ela).
  const perf = useRef({ acc: 0, n: 0, slow: 0 })
  useFrame((_, dt) => {
    clock.tick(dt)
    explorer.tick(dt)
    const p = perf.current
    if (dt < 0.25 && clock.playing) { p.acc += dt; p.n++ }
    if (p.n >= 45) {
      const avg = p.acc / p.n
      p.acc = p.n = 0
      p.slow = avg > 1 / 33 ? p.slow + 1 : 0
      if (p.slow >= 2 && viewport.dpr > 0.9) { p.slow = 0; setDpr(Math.max(0.9, viewport.dpr * 0.82)) }
    }
  }, -3)

  useFrame(() => {
    const pass = (m, target) => { fx.quad.material = m; gl.setRenderTarget(target); gl.render(fx.qs, fx.qc) }
    gl.setRenderTarget(fx.main)
    gl.setClearColor(0x000000, 1)
    gl.clear()
    gl.render(scene, camera)
    let src = fx.main
    for (let i = 0; i < LEVELS; i++) {
      fx.dm.uniforms.tMap.value = src.texture
      fx.dm.uniforms.uTexel.value.set(1 / src.width, 1 / src.height)
      fx.dm.uniforms.uThreshold.value = i === 0 ? 0.32 : 0
      pass(fx.dm, (src = fx.down[i]))
    }
    for (let i = LEVELS - 2; i >= 0; i--) {
      fx.um.uniforms.tMap.value = src.texture
      fx.um.uniforms.tAdd.value = fx.down[i].texture
      fx.um.uniforms.uTexel.value.set(0.5 / src.width, 0.5 / src.height)
      pass(fx.um, (src = fx.up[i]))
    }
    const t = clock.sceneT, f = fx.fm.uniforms
    f.tScene.value = fx.main.texture
    f.tBloom.value = src.texture
    const neon = 1 - THREE.MathUtils.smoothstep(t, 6.5, 10)
    f.uBloom.value = glow * (0.17 + 0.16 * neon) * (1 - 0.45 * Math.max(explorer.focus, explorer.near)) // menos névoa sobre as letras
    f.uGlitch.value = 0.75 * neon * THREE.MathUtils.smoothstep(t, 1.8, 3.2)
    f.uTime.value = clock.idle % 100
    f.uAspect.value = size.width / size.height
    pass(fx.fm, null)
  }, 1)
  return null
}
