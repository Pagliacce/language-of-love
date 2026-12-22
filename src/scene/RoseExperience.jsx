import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { buildLeaves, buildPhrases, buildSpecials } from '../lib/phrases.js'
import { buildAtlas, textMeasurer } from '../lib/atlas.js'
import { buildRose, buildAmbient } from '../lib/rose.js'
import { explorer } from '../lib/explorer.js'
import { clock } from '../lib/clock.js'
import Words from './Words.jsx'
import PetalSurfaces from './PetalSurfaces.jsx'
import Particles from './Particles.jsx'
import CameraRig from './CameraRig.jsx'
import Effects from './Effects.jsx'

const pause = () => new Promise((r) => setTimeout(r, 0))
const STILL = new URLSearchParams(location.search).has('still') // usado só nos testes automáticos

export default function RoseExperience({ settings, tier, onReady, interactive }) {
  const { name, nameInRose, nameFrequency, message, composition, density, specials, specialLayout, specialSeed, leaves } = settings
  const specialsKey = JSON.stringify([specials, specialLayout, specialSeed, leaves])
  const [data, setData] = useState(null)
  const wrap = useRef()

  // Refaz textura e distribuição só quando o texto ou a densidade mudam.
  useEffect(() => {
    let alive = true
    const id = setTimeout(async () => {
      const phrases = buildPhrases({ name, nameInRose, nameFrequency, message, composition })
      const measure = await textMeasurer(leaves.map((l) => l.text).join(' '))
      const atlas = await buildAtlas([...phrases, ...buildSpecials({ specials, specialLayout, specialSeed }), ...buildLeaves({ leaves }, measure)], { width: tier.atlas, maxHeight: 4096, maxEm: tier.em })
      await pause()
      if (!alive) return atlas.texture.dispose()
      const rose = buildRose(atlas.words, { density: Math.min(density, tier.maxWords) })
      const ambient = buildAmbient(atlas.words, tier.ambient)
      if (!alive) return atlas.texture.dispose()
      explorer.load(rose.petals, rose.parts.length)
      clock.settled = rose.settled
      clock.langCount = new Set(phrases.map((p) => p.lang).filter((l) => l !== 'name')).size
      setData((old) => { old && setTimeout(() => old.atlas.texture.dispose(), 100); return { atlas, rose, ambient } })
      onReady?.()
    }, data ? 380 : 0)
    return () => { alive = false; clearTimeout(id) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, nameInRose, nameFrequency, message, composition, density, tier, specialsKey])

  // girar a rosa (ou inclinar a pétala explorada) com o dedo ou o mouse
  const drag = useMemo(() => {
    const pts = new Map()
    let span = 0
    const end = (e) => { pts.delete(e.pointerId); span = 0; if (!pts.size) clock.dragging = false }
    return {
      onPointerDown: (e) => { pts.set(e.pointerId, [e.clientX, e.clientY]); span = 0 },
      onPointerMove: (e) => {
        const last = pts.get(e.pointerId)
        if (!last || !interactive) return
        const dx = e.clientX - last[0], dy = e.clientY - last[1]
        pts.set(e.pointerId, [e.clientX, e.clientY])
        if (pts.size === 2) { // pinça: aproxima no ponto entre os dedos
          const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1])
          const box = wrap.current.getBoundingClientRect()
          if (span) explorer.zoomAt((a[0] + b[0]) / 2 - box.left, (a[1] + b[1]) / 2 - box.top, span / d)
          span = d
          return
        }
        if (explorer.goal !== null || explorer.zoomed) return explorer.drag(dx, dy)
        clock.dragging = true
        clock.yaw += dx * 0.007
        clock.yawVel = dx * 0.25
        clock.tilt = Math.max(-0.8, Math.min(1.1, clock.tilt + dy * 0.004))
      },
      onPointerUp: end, onPointerLeave: end, onPointerCancel: end,
    }
  }, [interactive])

  // roda do mouse: para frente aproxima do ponto sob o ponteiro, para trás afasta
  useEffect(() => {
    const el = wrap.current
    const wheel = (e) => {
      e.preventDefault()
      const box = el.getBoundingClientRect()
      const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1
      const d = Math.max(-140, Math.min(140, e.deltaY * unit * (e.ctrlKey ? 4 : 1)))
      explorer.zoomAt(e.clientX - box.left, e.clientY - box.top, Math.exp(d * 0.0024))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [])

  return (
    <div ref={wrap} className="canvas" {...drag}>
      <Canvas
        dpr={Math.min(window.devicePixelRatio || 1, tier.dpr)}
        frameloop={STILL ? 'demand' : 'always'}
        gl={{ antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }}
        flat linear
        onCreated={(s) => { s.gl.autoClear = false; if (STILL) window.__rose = { clock, explorer, state: s } }}
      >
        {data && (
          <>
            <group><Words {...data} settings={settings} tier={tier} /><PetalSurfaces petals={data.rose.petals} parts={data.rose.parts} color={settings.petalColor} leafColor={settings.leafColor} /></group>
            <Particles settings={settings} tier={tier} />
            <CameraRig rose={data.rose} />
            <Effects glow={settings.glow} tier={tier} />
          </>
        )}
      </Canvas>
    </div>
  )
}
