import { useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { dustVertex, dustFragment } from '../shaders/particles.js'
import { mulberry, lerp } from '../lib/random.js'
import { stemOffset, STEM_LENGTH } from '../lib/rose.js'
import { clock } from '../lib/clock.js'

const MAX = 3000

export default function Particles({ settings, tier }) {
  const gl = useThree((s) => s.gl)
  const geometry = useMemo(() => {
    const r = mulberry(99)
    const pos = new Float32Array(MAX * 3), data = new Float32Array(MAX * 4), index = new Float32Array(MAX)
    for (let i = 0; i < MAX; i++) {
      const k = r()
      const kind = k < 0.62 ? 0 : k < 0.84 ? 1 : 2
      if (kind === 0) {
        const a = r() * 6.283, R = 1.8 + 6 * Math.sqrt(r())
        pos.set([Math.cos(a) * R, lerp(-6, 4.5, r()), Math.sin(a) * R], i * 3)
      } else if (kind === 1) {
        const a = r() * 6.283, R = 0.42 * Math.sqrt(r())
        pos.set([Math.cos(a) * R, 0.25 + r() * 0.5, Math.sin(a) * R], i * 3)
      } else {
        const y = -r() * STEM_LENGTH, a = r() * 6.283, o = stemOffset(y), R = 0.08 + 0.12 * r() * r()
        pos.set([o[0] + Math.cos(a) * R, y, o[1] + Math.sin(a) * R], i * 3)
      }
      data.set([kind === 0 ? 0.012 + 0.03 * Math.pow(r(), 6) : 0.008 + 0.008 * r(), r() * 6.283, kind, r()], i * 4)
      index[i] = i
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aData', new THREE.BufferAttribute(data, 4))
    g.setAttribute('aIndex', new THREE.BufferAttribute(index, 1))
    return g
  }, [])
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: dustVertex, fragmentShader: dustFragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uIdle: { value: 0 }, uScale: { value: 1 }, uCount: { value: 0 }, uGlow: { value: 1 }, uPetal: { value: new THREE.Color() }, uStem: { value: new THREE.Color() } },
  }), [])
  const u = material.uniforms
  u.uCount.value = Math.min(settings.particles, tier.maxParticles)
  u.uGlow.value = settings.glow
  u.uPetal.value.set(settings.petalColor)
  u.uStem.value.set(settings.stemColor)
  useFrame(({ camera }) => {
    u.uTime.value = clock.sceneT
    u.uIdle.value = clock.idle
    u.uScale.value = gl.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2))
  }, -1)
  return <points geometry={geometry} material={material} frustumCulled={false} />
}
