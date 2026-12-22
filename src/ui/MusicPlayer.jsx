import { memo, useEffect, useRef, useState } from 'react'
import { music, useMusic } from '../lib/music/music.js'
import { parseSpotify } from '../lib/music/spotify.js'
import { parseVideoId } from '../lib/music/youtube.js'

const Play = () => <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M5 3v10l8-5z" fill="currentColor" /></svg>
const Pause = () => <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4.5 3H7v10H4.5zM9 3h2.5v10H9z" fill="currentColor" /></svg>
const STATUS = { idle: '', loading: 'carregando', playing: 'tocando em repetição', paused: 'em pausa', blocked: 'toque para ouvir', manual: '', ended: '', error: 'não tocou' }

const SPOTIFY_TIP = { idle: '', loading: 'Preparando a música.', playing: 'Tocando em repetição.', paused: 'Em pausa.', blocked: 'Toque em qualquer lugar para ouvir.', manual: 'Toque no play para ouvir.' }
const TIP = { manual: 'Esta não toca sozinha. Toque no play, ou cole aqui o link dela no Spotify.', playing: 'Tocando a prévia. Pode fechar, a música continua.', paused: 'Em pausa.', ended: 'A prévia terminou. Toque no play para repetir.' }

function Cover({ src, className }) {
  const [bad, setBad] = useState(null)
  return src && bad !== src ? <img className={className} src={src} alt="" draggable="false" onError={() => setBad(src)} /> : <i className={`${className} blank`} />
}

function Search() {
  const [q, setQ] = useState('')
  const [state, setState] = useState({ list: null, busy: false, error: '' })
  const { track, finding } = useMusic()
  const isLink = !!(parseSpotify(q) || parseVideoId(q))
  const text = q.trim()
  // pesquisa enquanto digita
  useEffect(() => {
    if (text.length < 2 || isLink) { setState({ list: null, busy: false, error: '' }); return }
    const c = new AbortController()
    const id = setTimeout(async () => {
      setState((s) => ({ ...s, busy: true, error: '' }))
      try { const list = await music.search(text, c.signal); if (!c.signal.aborted) setState({ list, busy: false, error: '' }) }
      catch (err) { if (!c.signal.aborted) setState({ list: null, busy: false, error: err.message }) }
    }, 380)
    return () => { clearTimeout(id); c.abort() }
  }, [text, isLink])
  return (
    <div className="music-search">
      <form onSubmit={(e) => { e.preventDefault(); if (isLink) { music.useLink(text); setQ('') } else document.activeElement?.blur() }} role="search">
        <input type="search" enterKeyHint="search" value={q} placeholder="Pesquisar música ou artista..." aria-label="Pesquisar música ou artista" onChange={(e) => setQ(e.target.value)} />
        {isLink && <button type="submit">Tocar</button>}
      </form>
      <div aria-live="polite">
        {state.busy && !state.list && <p>procurando</p>}
        {state.error && <p>{state.error}</p>}
        {state.list?.length === 0 && <p>Nenhuma música encontrada. Tente outro nome.</p>}
      </div>
      {state.list?.length > 0 && (
        <ul>{state.list.map((t) => (
          <li key={t.deezerId}><button aria-pressed={(finding ?? track.deezerId) === t.deezerId} onClick={() => music.choose(t)}><Cover src={t.cover} className="thumb" /><span><b>{t.title}</b><small>{finding === t.deezerId ? 'buscando no Spotify' : t.artist}</small></span></button></li>
        ))}</ul>
      )}
    </div>
  )
}

// Montado uma única vez na raiz do palco. `memo` sem propriedades: a rosa pode
// re-renderizar à vontade que o player não percebe.
export default memo(function MusicPlayer() {
  const { track, status, message, custom, video: clip, locked } = useMusic()
  const [open, setOpen] = useState(false)
  const root = useRef(), frame = useRef(), widget = useRef(), spot = useRef(), bar = useRef(), disc = useRef()

  useEffect(() => { music.attach(frame.current, widget.current, spot.current) }, [])
  useEffect(() => { music.panel(open) }, [open])
  useEffect(() => {
    if (!open) return
    const id = setInterval(() => { if (bar.current) bar.current.style.transform = `scaleX(${music.progress()})` }, 400)
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); disc.current?.focus() } }
    addEventListener('keydown', key, true)
    // teclado virtual: o painel sobe junto com a área visível
    const vv = window.visualViewport
    const fit = () => {
      root.current?.style.setProperty('--kb', `${Math.max(0, innerHeight - vv.height - vv.offsetTop)}px`)
      root.current?.style.setProperty('--vh', `${vv.height}px`)
    }
    fit(); vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit)
    return () => { clearInterval(id); removeEventListener('keydown', key, true); vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit) }
  }, [open])

  // arrastar a janela do YouTube pela alça
  const move = useRef({ x: 0, y: 0, from: null })
  const card = useRef()
  const place = () => { card.current.style.translate = `${move.current.x}px ${move.current.y}px` }
  useEffect(() => { if (open) card.current.style.translate = 'none'; else place() }, [open])
  const handle = {
    onPointerDown: (e) => { e.currentTarget.setPointerCapture(e.pointerId); move.current.from = [e.clientX - move.current.x, e.clientY - move.current.y, card.current.getBoundingClientRect(), move.current.x, move.current.y] },
    onPointerMove: (e) => {
      const m = move.current
      if (!m.from) return
      const [fx, fy, r, x0, y0] = m.from
      m.x = Math.max(x0 - r.left, Math.min(x0 + innerWidth - r.right, e.clientX - fx))
      m.y = Math.max(y0 - r.top, Math.min(y0 + innerHeight - r.bottom, e.clientY - fy))
      place()
    },
    onPointerUp: () => { move.current.from = null }, onPointerCancel: () => { move.current.from = null },
  }

  const playing = status === 'playing'
  // o player do YouTube está sempre à vista enquanto é ele que toca
  const deezer = track.source === 'deezer'
  // o do Spotify também: à vista sempre que toca, com o painel aberto ou não
  const spotify = track.source === 'spotify'
  const spotUp = spotify && status !== 'error' && (open || playing || status === 'loading' || status === 'manual')
  const widgetUp = (deezer || spotify) && status !== 'error' // o player do Deezer já traz capa, nome e botão
  const video = clip || track.source === 'youtube' && (playing || status === 'loading' || status === 'blocked')
  const name = track.title || 'Música do YouTube'
  const press = () => {
    if (status === 'blocked') return music.toggle()
    setOpen((o) => !o)
  }
  return (
    <div className={`music ${open ? 'open' : ''} ${playing ? 'playing' : ''}`} ref={root}>
      <div className={`music-card ${video ? 'has-video' : ''}`} ref={card}>
        <div className="music-video" hidden={!video}>
          {!open && <div className="music-handle" {...handle}>arraste para mover</div>}
          <div className="music-frame" ref={frame} />
        </div>
        <div className={`music-spot ${spotUp ? 'shown' : ''}`} hidden={!spotify} inert={!spotUp}>
          {!open && <div className="music-handle" {...handle}>arraste para mover</div>}
          <div ref={spot} />
        </div>
        <div className={`music-widget ${open && status !== 'error' ? 'shown' : ''}`} hidden={!deezer} inert={!open} ref={widget} />
        {open && (
          <section className="music-panel" aria-label="Música">
            {!widgetUp && track.cover && <div className="music-glow" style={{ backgroundImage: `url("${track.cover}")` }} />}
            {widgetUp
              ? <p className="music-tip">{locked && !spotify && status === 'manual' ? 'Toque no play para ouvir.' : (spotify ? SPOTIFY_TIP : TIP)[status]}</p>
              : <><div className="music-now">
              <Cover src={track.cover} className="art" />
              <div><b>{name}</b><small>{track.artist}</small><em>{STATUS[status]}</em></div>
              <button className="round" onClick={() => music.toggle()} aria-label={playing ? 'Pausar música' : 'Tocar música'}>{playing ? <Pause /> : <Play />}</button>
            </div>
            <div className="music-bar"><i ref={bar} /></div></>}
            {message && <p className="music-msg" role="alert">{message}</p>}
            {!locked && <Search />}
            <div className="music-actions">
              {!locked && custom && <button onClick={() => music.reset()}>Música original</button>}
              {!locked && <label className="music-file">Usar um áudio meu<input type="file" accept="audio/*,.mp3,.m4a" onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) music.useFile(f) }} /></label>}
              <button onClick={() => setOpen(false)}>Fechar</button>
            </div>
          </section>
        )}
      </div>
      <button className="disc" ref={disc} onClick={press} aria-expanded={open} aria-label={status === 'blocked' ? `Tocar ${name}` : `Música: ${name}${track.artist ? `, ${track.artist}` : ''}`}>
        <span className="vinyl"><Cover src={track.cover} className="label" /></span>
      </button>
      {!open && ['blocked', 'manual', 'ended'].includes(status) && !(spotify && status === 'manual') && <button className="music-hint" onClick={press} tabIndex={-1}>{status === 'ended' ? 'tocar de novo' : 'toque para ouvir'}</button>}
      {!open && status === 'error' && <button className="music-hint" onClick={press} tabIndex={-1}>música indisponível</button>}
    </div>
  )
})
