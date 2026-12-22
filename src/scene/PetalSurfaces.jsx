import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { stemOffset, STEM_LENGTH } from '../lib/rose.js'
import { petalGrid } from '../lib/petals.js'
import { explorer } from '../lib/explorer.js'
import { clock } from '../lib/clock.js'

const vertexShader = /* glsl */ `
uniform float uW, uExplore; varying vec3 vN, vV;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vV = -mv.xyz; vN = normalMatrix * normal;
  mv.xyz *= 1.0 + 0.02 / max(0.2, -mv.z); // logo atrás das letras
  gl_Position = projectionMatrix * mv;
  gl_Position.z = mix(gl_Position.z, gl_Position.w, 0.9 * uExplore * (1.0 - uW)); // igual ao das palavras
}`
const fragmentShader = /* glsl */ `
uniform vec3 uColor; uniform float uW; varying vec3 vN, vV;
void main() {
  float f = abs(dot(normalize(vN), normalize(vV)));
  gl_FragColor = vec4(uColor * (0.012 + 0.05 * pow(1.0 - f, 2.0)), smoothstep(0.0, 0.9, uW));
}`

// caule simplificado, só para o zoom saber onde ele está
function stemGrid(n = 40, m = 8) {
  const pos = [], idx = []
  for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) {
    const y = (-j / n) * STEM_LENGTH, o = stemOffset(y), a = (i / m) * 6.2832
    pos.push(o[0] + Math.cos(a) * 0.085, y, o[1] + Math.sin(a) * 0.085)
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const a = j * (m + 1) + i, b = a + m + 1; idx.push(a, a + 1, b, a + 1, b + 1, b) }
  return { pos, idx }
}

// A pele escura de cada pétala: aparece na pétala explorada e no zoom de perto,
// para esconder o que está atrás das letras. Serve também de alvo para o toque e o zoom.
// As demais partes entram depois das pétalas, só como alvo (o miolo também tem pele).
export default function PetalSurfaces({ petals, parts, color, leafColor }) {
  const group = useRef()
  const { camera, size } = useThree()
  const items = useMemo(() => [
    ...petals.map((q) => ({ p: q.p, part: q.part, skin: true })),
    ...parts.map((p, part) => ({ p, part, skin: p.region === 'center' })).filter(({ p, part }) => !petals.some((q) => q.part === part)),
  ].map((q) => {
    const { pos, idx } = q.p.kind === 1 ? stemGrid() : q.skin ? petalGrid(q.p) : petalGrid(q.p, 6, 14)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geometry.setIndex(idx)
    geometry.computeVertexNormals()
    const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { uColor: { value: new THREE.Color() }, uW: { value: 0 }, uExplore: { value: 0 } } })
    return { geometry, material, part: q.part, skin: q.skin, leaf: q.p.leaf }
  }), [petals, parts])
  useEffect(() => () => items.forEach((i) => { i.geometry.dispose(); i.material.dispose() }), [items])
  items.forEach((i) => i.material.uniforms.uColor.value.set(i.leaf ? leafColor : color))

  useEffect(() => {
    const ray = new THREE.Raycaster(), v = new THREE.Vector3()
    explorer.pick = (x, y) => {
      const meshes = group.current?.children.slice(0, petals.length)
      if (!meshes) return -1
      group.current.parent.updateMatrixWorld(true)
      camera.updateMatrixWorld()
      ray.setFromCamera({ x: (x / size.width) * 2 - 1, y: 1 - (y / size.height) * 2 }, camera)
      const cur = typeof explorer.goal === 'number' ? explorer.goal : -1
      // na exploração, as pétalas da frente estão invisíveis: o toque passa por elas
      const min = cur >= 0 ? (camera.userData.focus ?? 0) + 0.18 : 0
      const hit = ray.intersectObjects(meshes).find((h) => h.object.userData.i === cur || h.distance > min)
      if (hit) return hit.object.userData.i
      // fora da flor: a pétala com o ponto mais perto do toque
      let best = -1, dist = 70
      meshes.forEach((m, i) => {
        const p = m.geometry.attributes.position
        for (let k = 0; k < p.count; k += 11) {
          v.fromBufferAttribute(p, k).applyMatrix4(m.matrixWorld)
          if (cur >= 0 && i !== cur && v.distanceTo(camera.position) < min) continue
          v.project(camera)
          const d = Math.hypot(((v.x + 1) / 2) * size.width - x, ((1 - v.y) / 2) * size.height - y)
          if (v.z < 1 && d < dist) { dist = d; best = i }
        }
      })
      return best
    }
    // ponto da flor sob o ponteiro; fora dela, o plano do foco
    explorer.hit = (x, y) => {
      if (!group.current) return null
      group.current.parent.updateMatrixWorld(true)
      camera.updateMatrixWorld()
      ray.setFromCamera({ x: (x / size.width) * 2 - 1, y: 1 - (y / size.height) * 2 }, camera)
      const cur = typeof explorer.goal === 'number' ? explorer.goal : -1
      const min = cur >= 0 ? (camera.userData.focus ?? 0) * 1.15 : 0
      const h = clock.sceneT > 12.5 && ray.intersectObjects(group.current.children).find((q) => q.object.userData.i === cur || q.distance > min)
      if (h) return { point: h.point.toArray(), distance: h.distance }
      camera.getWorldDirection(v)
      const distance = (camera.userData.focus ?? 5) / Math.max(0.3, ray.ray.direction.dot(v))
      return { point: ray.ray.at(distance, v).toArray(), distance, empty: true }
    }
    explorer.pan = (dx, dy) => {
      const s = (2 * Math.tan((camera.fov * Math.PI) / 360) * (camera.userData.focus ?? 1)) / size.height
      const e = camera.matrixWorld.elements
      return [0, 1, 2].map((i) => (-dx * e[i] + dy * e[4 + i]) * s)
    }
    return () => { explorer.pick = explorer.hit = explorer.pan = null }
  }, [items, petals, camera, size])

  useFrame(() => {
    group.current.children.forEach((m, i) => {
      const sel = explorer.weight[items[i]?.part] ?? 0
      const w = items[i]?.skin ? Math.max(sel, explorer.near * (1 - explorer.focus)) : 0
      m.visible = w > 0.01 && clock.sceneT > 13
      m.material.uniforms.uW.value = w
      m.material.uniforms.uExplore.value = sel > 0 ? explorer.dim : 0
    })
  }, -1)
  return <group ref={group}>{items.map((it, i) => <mesh key={it.part} geometry={it.geometry} material={it.material} frustumCulled={false} visible={false} userData={{ i }} />)}</group>
}
