import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import RoseExperience from './scene/RoseExperience.jsx'
import Hud from './ui/Hud.jsx'
import ClosingMessage from './ui/ClosingMessage.jsx'
import Controls from './ui/Controls.jsx'
import Editor from './ui/Editor.jsx'
import Explore, { ExploreButton } from './ui/Explore.jsx'
import ZoomPill from './ui/ZoomPill.jsx'
import MusicPlayer from './ui/MusicPlayer.jsx'
import Share from './ui/Share.jsx'
import CreateOwn from './ui/CreateOwn.jsx'
import { music } from './lib/music/music.js'
import { explorer } from './lib/explorer.js'
import { useSettings } from './lib/settings.js'
import { resolveTier } from './lib/quality.js'
import { clock } from './lib/clock.js'

const hasWebGL = () => { try { return !!document.createElement('canvas').getContext('webgl2') } catch { return false } }

// shared: declaração salva, aberta por /:slug. Só visualização: o editor nem é montado.
export default function App({ shared = null }) {
  const [settings, update, reset, openSettings] = useSettings(shared?.config.settings)
  const [session, setSession] = useState(null) // { slug, code, remote } da declaração salva ou em edição
  const [sharing, setSharing] = useState(false)
  const [mode, setMode] = useState(!shared && location.hash === '#editor' ? 'edit' : 'show')
  const [ready, setReady] = useState(false)
  const [playing, setPlaying] = useState(true)
  const [chrome, setChrome] = useState(false) // controles da apresentação visíveis?
  const [goal, setGoal] = useState(null) // exploração: null | 'rose' | posição da pétala
  const [zoomed, setZoomed] = useState(false)
  const [petals, setPetals] = useState([])
  const [supported] = useState(hasWebGL)
  const tier = useMemo(() => resolveTier(settings.quality), [settings.quality])
  const hide = useRef()

  useEffect(() => { clock.speed = settings.speed }, [settings.speed])
  useEffect(() => { clock.playing = ready && playing }, [ready, playing])
  // a música começa com a apresentação e, daí em diante, segue por conta própria
  useEffect(() => { if (ready && settings.showMusic) music.start(settings.musicAutoplay) }, [ready, settings.showMusic, settings.musicAutoplay])
  useEffect(() => { document.title = settings.name.trim() ? `Language of Love · ${settings.name.trim()}` : 'Language of Love' }, [settings.name])

  const wake = useCallback((ms = 3500) => {
    setChrome(true)
    clearTimeout(hide.current)
    if (ms) hide.current = setTimeout(() => setChrome(false), ms) // ms = 0: ficam até o próximo toque
  }, [])
  const sleep = () => { clearTimeout(hide.current); setChrome(false) }

  // modo de exploração
  const go = useCallback((g) => { explorer.go(g); setGoal(g) }, [])
  const exit = useCallback(() => go(null), [go])
  const explore = useCallback((at = 0) => { clearTimeout(hide.current); setChrome(false); go(at) }, [go])
  const move = useCallback((step) => setGoal((g) => {
    const n = explorer.petals.length
    const next = typeof g === 'number' ? (g + step + n) % n : step > 0 ? 0 : n - 1
    explorer.go(next)
    return next
  }), [])
  const viewMessage = (i) => { const at = explorer.petals.findIndex((p) => !p.leaf && p.message?.index === i); if (at >= 0) go(at) }
  const viewLeaf = (i) => { const at = explorer.petals.findIndex((p) => p.leaf && p.index === i); if (at >= 0) go(at) }
  const onRoseReady = useCallback(() => { setReady(true); setPetals(explorer.petals) }, [])

  const restart = useCallback(() => { explorer.resetZoom(); exit(); clock.seek(0); setPlaying(true) }, [exit])
  const seek = useCallback((t) => { explorer.resetZoom(); exit(); clock.seek(t) }, [exit])
  const toggle = useCallback(() => setPlaying((p) => !p), [])
  const openEditor = () => { sleep(); setMode('edit') }
  const present = () => { sleep(); setMode('show'); restart() }
  const openSaved = ({ slug, code, config }) => {
    openSettings(config.settings)
    music.open(config.track, false)
    setSession({ slug, code, remote: true })
    setMode('edit')
  }
  const exploring = goal !== null

  useEffect(() => {
    const key = (e) => {
      if (document.querySelector('dialog[open]')) return
      if (e.target.closest?.('input,textarea') || (e.code === 'Space' && e.target.closest?.('button'))) return
      if (e.key === 'Escape' && explorer.zoomed) return explorer.resetZoom()
      if (exploring) {
        if (e.key === 'ArrowRight') { e.preventDefault(); return move(1) }
        if (e.key === 'ArrowLeft') { e.preventDefault(); return move(-1) }
        if (e.key === 'Escape') return exit()
        if (e.code === 'Space') return
      }
      if (e.code === 'Space') { e.preventDefault(); toggle() }
      if (e.key === 'r') restart()
      if (e.key === 'e' && !shared) setMode((m) => (m === 'edit' ? 'show' : 'edit'))
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [toggle, restart, exploring, move, exit, shared])

  // toque curto mostra os controles; arrastar gira a rosa
  const down = useRef(null), lastTap = useRef(0)
  const stage = {
    onPointerDown: (e) => { down.current = [e.clientX, e.clientY, performance.now()] },
    onPointerUp: (e) => {
      const d = down.current
      down.current = null
      if (!d || e.target.closest('button, .music')) return
      const now = performance.now()
      if (Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 8 || now - d[2] > 400) return
      // um toque escolhe a pétala na exploração; na apresentação, dois toques entram nela
      const box = e.currentTarget.getBoundingClientRect()
      const pick = () => explorer.pick?.(e.clientX - box.left, e.clientY - box.top) ?? -1
      if (exploring) { const i = pick(); if (i >= 0) go(i); return }
      if (now - lastTap.current < 320 && clock.t > 12) { const i = pick(); if (i >= 0) return explore(i) }
      lastTap.current = now
      if (mode === 'show') chrome ? sleep() : wake(playing ? 3500 : 0)
    },
  }

  if (!supported) return <p className="nogl">Este navegador não tem WebGL 2, necessário para a rosa 3D. Tente abrir no Chrome, Edge, Firefox ou Safari atualizados.</p>

  return (
    <div className={`app ${mode} ${settings.showMusic ? 'with-music' : ''} ${exploring ? 'exploring' : ''} ${zoomed ? 'zoomed' : ''} ${shared ? 'shared' : ''}`}>
      <main className="stage" {...stage}>
        <RoseExperience settings={settings} tier={tier} interactive onReady={onRoseReady} />
        <Hud visible={settings.showHud} name={settings.name} ready={ready} />
        <ClosingMessage settings={settings} />
        {mode === 'show' && <Controls visible={chrome && !exploring} playing={playing} onToggle={() => { toggle(); wake(playing ? 0 : 1800) }} onRestart={() => { restart(); sleep() }} onEdit={shared ? null : openEditor} />}
        {shared && <CreateOwn hidden={exploring || zoomed || chrome} />}
        <ExploreButton visible={ready && !exploring && (settings.showExplore || chrome || mode === 'edit')} onClick={() => explore(0)} />
        <ZoomPill onChange={setZoomed} />
        {exploring && <Explore titles={shared?.config.leafTitles} goal={goal} petals={petals} onMove={move} onGo={go} onRose={() => go('rose')} onExit={exit} />}
        {settings.showMusic && <MusicPlayer />}
        <div className={`loader ${ready ? 'done' : ''}`} role="status"><i>preparando as palavras</i></div>
      </main>
      {mode === 'edit' && !shared && <Editor {...{ session, onShare: () => setSharing(true), settings, update, reset, playing, seek, restart, toggle, present, viewMessage, viewLeaf }} />}
      {sharing && <Share settings={settings} session={session} onSession={setSession} onOpen={openSaved} onClose={() => setSharing(false)} />}
    </div>
  )
}
