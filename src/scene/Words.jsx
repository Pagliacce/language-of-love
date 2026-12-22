import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { wordVertex, wordFragment } from '../shaders/words.js'
import { partData, PART_TEXELS } from '../lib/rose.js'
import { mulberry, lerp, clamp } from '../lib/random.js'
import { TIME } from '../config/timeline.js'
import { explorer } from '../lib/explorer.js'
import { clock } from '../lib/clock.js'

function makeGeometry({ rose, all, words, segments }) {
  const g = new THREE.InstancedBufferGeometry()
  const pos = [], idx = []
  for (let i = 0; i <= segments; i++) for (const y of [-0.5, 0.5]) pos.push(i / segments - 0.5, y, 0)
  for (let i = 0; i < segments; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)

  const n = all.length
  const A = { iPlace: 4, iUv: 4, iMeta: 4, iTint: 4, iScatter: 4 }
  for (const k in A) A[k] = new Float32Array(n * 4)
  const rand = mulberry(4242)
  all.forEach((w, i) => {
    const o = i * 4, word = words[w.id]
    A.iPlace.set([w.x, w.s, w.rot, w.em], o)
    A.iUv.set(word.uv, o)
    A.iMeta.set([w.part, w.len, w.t0, w.rnd], o)
    A.iTint.set([...word.rgb, w.bright > 1.5 ? 2 : clamp(w.bright)], o)
    // de onde a palavra vem: um grande volume escuro em volta da flor
    const p = rose.parts[w.part]
    const side = rand() < 0.5 ? -1 : 1
    let x = side * 5.4 * Math.pow(rand(), 0.75)
    let z = lerp(-6.5, 3, rand())
    const y0 = !p ? lerp(-3, 3.2, rand()) : p.kind === 1 || p.leaf ? lerp(-2.6, 0.4, rand()) : lerp(-1.6, 2.7, rand())
    let scale = 1.1 + 2.2 * Math.pow(rand(), 2)
    if (rand() < 0.012) { scale = 4 + rand() * 4.5; z = lerp(-1, 2.6, rand()) } // algumas maiores e mais próximas
    if (w.part < 0) { scale = 1; x *= 1.15 }
    A.iScatter.set([x, y0, z, scale], o)
  })
  for (const k in A) g.setAttribute(k, new THREE.InstancedBufferAttribute(A[k], 4))
  g.instanceCount = n
  return g
}

export default function Words({ rose, ambient, atlas, settings, tier }) {
  const gl = useThree((s) => s.gl)
  const mesh = useRef()

  const geometry = useMemo(() => makeGeometry({ rose, all: [...rose.placed, ...ambient], words: atlas.words, segments: tier.segments }), [rose, ambient, atlas, tier])
  // as mensagens são longas: mais segmentos para dobrar junto com a pétala
  const specialGeometry = useMemo(() => makeGeometry({ rose, all: rose.specials, words: atlas.words, segments: 28 }), [rose, atlas])
  const parts = useMemo(() => {
    const t = new THREE.DataTexture(partData(rose.parts), PART_TEXELS, rose.parts.length, THREE.RGBAFormat, THREE.FloatType)
    t.needsUpdate = true
    return t
  }, [rose])

  const material = useMemo(() => new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: wordVertex,
    fragmentShader: wordFragment,
    side: THREE.DoubleSide,
    alphaToCoverage: true, // bordas suaves sem precisar ordenar 22 mil palavras
    uniforms: {
      uParts: { value: null }, uAtlas: { value: null }, uAtlasSize: { value: new THREE.Vector2() },
      uTime: { value: 0 }, uIdle: { value: 0 }, uCell: { value: 1.46 }, uAmbient: { value: 1 },
      uBloomStart: { value: TIME.bloom }, uBloomEnd: { value: TIME.bloomEnd },
      uPetal: { value: new THREE.Color() }, uStem: { value: new THREE.Color() }, uLeaf: { value: new THREE.Color() },
      uGlow: { value: 1 }, uFocus: { value: 6 }, uDof: { value: 0 }, uPx: { value: 1 }, uExplore: { value: 0 }, uNear: { value: 0 },
    },
  }), [])

  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => specialGeometry.dispose(), [specialGeometry])
  useEffect(() => () => parts.dispose(), [parts])
  useEffect(() => () => material.dispose(), [material])

  const u = material.uniforms
  u.uParts.value = parts
  u.uAtlas.value = atlas.texture
  u.uAtlasSize.value.set(...atlas.size)
  u.uCell.value = atlas.cell
  u.uPetal.value.set(settings.petalColor)
  u.uStem.value.set(settings.stemColor)
  u.uLeaf.value.set(settings.leafColor)
  u.uGlow.value = settings.glow

  useFrame(({ camera }) => {
    const t = clock.sceneT
    u.uTime.value = t
    u.uIdle.value = clock.idle
    u.uFocus.value = camera.userData.focus ?? 6
    u.uDof.value = camera.userData.dof ?? 0
    u.uPx.value = gl.domElement.height / 60
    u.uNear.value = explorer.near
    u.uExplore.value = explorer.dim
    // destaque de cada pétala, guardado no último texel da parte
    const d = parts.image.data, w = explorer.weight
    let changed = false
    for (let i = 0; i < rose.parts.length; i++) {
      const o = (i * PART_TEXELS + 6) * 4, v = w[i] ?? 0
      if (d[o] !== v) { d[o] = v; changed = true }
    }
    if (changed) parts.needsUpdate = true
    // as palavras soltas vão embora quando a flor abre e voltam, discretas, no final
    const out = 1 - THREE.MathUtils.smoothstep(t, 7, 11)
    const back = THREE.MathUtils.smoothstep(t, 33, 37) * 0.3
    u.uAmbient.value = Math.max(out, back) * (1 - explorer.focus)
    mesh.current.parent.rotation.y = clock.yaw
  }, -1)

  return (
    <>
      <mesh ref={mesh} geometry={geometry} material={material} frustumCulled={false} />
      {rose.specials.length > 0 && <mesh geometry={specialGeometry} material={material} frustumCulled={false} />}
    </>
  )
}
