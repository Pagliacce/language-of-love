import { useSyncExternalStore } from 'react'
import { DEFAULT_TRACK } from '../../config/music.js'
import { checkDeezer, DeezerPlayer, searchDeezer } from './deezer.js'
import { describe, findOnSpotify, parseSpotify, SpotifyPlayer } from './spotify.js'
import { cleanArtist, parseVideoId, thumb, YouTubePlayer } from './youtube.js'
import { loadFile, saveFile } from './store.js'
import { readTags } from './tags.js'

// Estado da música. Vive fora do React e da linha do tempo da rosa: nada que
// aconteça na cena, na exploração ou no editor pausa, reinicia ou recria o som.
const KEY = 'language-of-love:music'
const NO_ADDRESS = !/^https?:$/.test(location.protocol) // aberto direto do arquivo

const { title, artist, videoId, deezerId, spotifyId, file } = DEFAULT_TRACK
const base = { title, artist, videoId, cover: DEFAULT_TRACK.cover || (videoId ? thumb(videoId) : '') }
let preset = spotifyId ? { source: 'spotify', spotifyId, deezerId, ...base } : deezerId ? { source: 'deezer', deezerId, ...base } : { source: 'youtube', ...base }
// Há um áudio em public/musica? Então o som vem dele e o YouTube fica para o clique no disco.
const findFile = () => new Promise((done) => {
  if (!file) return done(false)
  const probe = new Audio()
  const end = (ok) => { clearTimeout(timer); probe.onloadedmetadata = probe.onerror = null; probe.removeAttribute('src'); done(ok) }
  const timer = setTimeout(() => end(false), 5000)
  probe.preload = 'metadata'
  probe.onloadedmetadata = () => end(true)
  probe.onerror = () => end(false)
  probe.src = file
})

const read = () => { if (!draft) return {}; try { return JSON.parse(localStorage.getItem(KEY) || '{}') } catch { return {} } }
const write = (patch) => { if (!draft) return; try { localStorage.setItem(KEY, JSON.stringify({ ...read(), ...patch })) } catch { /* vale só nesta visita */ } }

// status: idle | loading | playing | paused | blocked | manual (falta o play no widget) | ended | error
// video: só para faixas com áudio próprio. false | 'wait' (carregando) | 'on' (o som vem do vídeo)
// Declaração salva: a faixa vem dela, e o que está guardado neste navegador não é
// lido nem alterado. locked: página pública, a faixa não pode ser trocada.
let draft = true
let localFile = null // o áudio próprio em uso
const playable = (t) => (t.source === 'file' ? { ...t, url: t.audioKey ? `/api/audio/${t.audioKey}` : t.path } : t)

let state = { locked: false, track: preset, status: 'idle', message: '', custom: false, video: false, finding: null }
const subs = new Set()
const set = (patch) => { state = { ...state, ...patch }; subs.forEach((f) => f()) }

let audio = null //  <audio> único, para arquivos
let yt = null //     player único do YouTube
let dz = null //     widget do Deezer
let sp = null //     player do Spotify
let mount = null
let spMount = null
let dzMount = null
let started = false
let objectUrl = null
let coverUrl = null
let turn = 0 //      descarta respostas de uma música que já foi trocada
let guard = 0
let panelOpen = false
const isFile = () => state.track.source === 'file' && state.video !== 'on' // o som sai do <audio>?

function getAudio() {
  if (audio) return audio
  audio = new Audio()
  audio.loop = true
  audio.preload = 'auto'
  audio.addEventListener('playing', () => { if (isFile()) set({ status: 'playing' }) })
  audio.addEventListener('pause', () => { if (isFile() && state.status === 'playing') set({ status: 'paused' }) })
  audio.addEventListener('error', () => { if (isFile()) set({ status: 'error', message: 'Não consegui abrir esse arquivo de áudio.' }) })
  return audio
}
function getYouTube() {
  return (yt ??= new YouTubePlayer(mount, (event, data) => {
    if (state.video === 'wait') return arrive(event, data)
    if (isFile()) return
    if (event !== 'loading' && event !== 'paused') clearTimeout(guard)
    if (event === 'playing') {
      let t = state.track
      // links colados chegam sem nome: o próprio player informa
      if (!t.title && data?.title && data.videoId === t.videoId) {
        t = { ...t, title: data.title, artist: cleanArtist(data.artist || '') }
        write({ track: t })
      }
      set({ status: 'playing', message: '', track: t })
    } else if (event === 'paused') { if (state.status === 'playing') set({ status: 'paused' }) }
    else if (event === 'loading') { if (state.status === 'blocked') set({ status: 'loading' }) }
    else if (event === 'blocked') set({ status: 'blocked' })
    else if (event === 'error') { if (state.video) leaveVideo(data); else set({ status: 'error', message: data }) }
  }))
}

// ── Áudio próprio + vídeo do YouTube no clique. O áudio só para quando o vídeo
// de fato começa; se o vídeo falhar, a música nem percebe.
function arrive(event, data) {
  if (event === 'playing') {
    set({ video: 'on', message: '', status: 'playing' })
    audio?.pause()
  } else if (event === 'error') leaveVideo(data)
  else if (event === 'blocked') leaveVideo('O navegador bloqueou o vídeo. Toque no disco de novo.')
}
function enterVideo() {
  const t = state.track
  if (t.source !== 'file' || !t.videoId || state.video || state.status !== 'playing') return
  if (NO_ADDRESS) return set({ message: 'O vídeo só abre pelo iniciar.bat do projeto. A música continua.' })
  set({ video: 'wait', message: '' })
  getYouTube().load(t.videoId, audio.currentTime).catch(() => leaveVideo('Sem conexão com o YouTube. A música continua.'))
}
function leaveVideo(message = '') {
  if (!state.video) return
  const was = state.video, playing = state.status === 'playing' || state.status === 'loading', [at] = yt?.time() ?? [0]
  set({ video: false, message })
  yt?.stop()
  if (was !== 'on' || !audio) return
  if (audio.duration) audio.currentTime = at % audio.duration // segue do ponto em que o vídeo estava
  if (playing) begin()
  else set({ status: 'paused' })
}

// No Deezer o site só prepara o widget: quem toca e pausa é o botão dele.
function getDeezer() {
  return (dz ??= new DeezerPlayer(dzMount, (status) => { if (state.track.source === 'deezer') set({ status, message: '' }) }))
}
async function beginDeezer(me, id) {
  getDeezer().open(id)
  set({ status: 'manual', message: '' })
  try { await checkDeezer(id) } catch {
    if (me !== turn || state.status === 'playing') return
    dz.close()
    set({ status: 'error', message: 'O Deezer não abriu aqui. Verifique a internet, desligue bloqueadores e abra o site direto no Chrome, no Edge ou no Safari.' })
  }
}

// O Spotify aceita o play do site. Se ele não abrir ou o navegador não deixar
// começar sozinho, o player fica à vista para a pessoa dar o play nele.
function getSpotify() {
  return (sp ??= new SpotifyPlayer(spMount, (event) => {
    if (state.track.source !== 'spotify') return
    set({ status: event === 'stuck' ? 'manual' : event, message: '' })
  }))
}
async function beginSpotify(me, t) {
  set({ status: 'loading', message: '' })
  try { await getSpotify().open(t.spotifyId) } catch {
    if (me !== turn) return
    if (t.deezerId) { set({ track: { ...t, source: 'deezer' } }); return begin() }
    return set({ status: 'error', message: 'O Spotify não abriu aqui. Verifique a internet, desligue bloqueadores e tente de novo.' })
  }
  if (me === turn) sp.play()
}

async function begin() {
  const me = ++turn, t = state.track
  clearTimeout(guard)
  if (t.source === 'spotify') return beginSpotify(me, t)
  if (t.source === 'deezer') return beginDeezer(me, t.deezerId)
  if (isFile()) {
    yt?.stop()
    const a = getAudio()
    if (a.dataset.url !== t.url) { a.src = t.url; a.dataset.url = t.url }
    set({ status: 'loading', message: state.message })
    try { await a.play(); if (me === turn && panelOpen) enterVideo() } catch (e) {
      if (me !== turn) return
      if (e.name === 'NotAllowedError') set({ status: 'blocked' })
      else if (e.name !== 'AbortError') set({ status: 'error', message: 'Não consegui abrir esse arquivo de áudio.' })
    }
    return
  }
  audio?.pause()
  if (NO_ADDRESS) return set({ status: 'error', message: 'Aberto direto do arquivo, o YouTube não toca. Abra pelo iniciar.bat do projeto ou escolha um áudio seu.' })
  set({ status: 'loading', message: '' })
  // alguns navegadores bloqueiam sem avisar
  guard = setTimeout(() => { if (me === turn && state.status === 'loading') set({ status: 'blocked' }) }, 9000)
  try { await getYouTube().load(t.videoId) } catch {
    if (me === turn) { clearTimeout(guard); set({ status: 'error', message: 'Sem conexão com o YouTube. Verifique a internet e tente de novo.' }) }
  }
}

function select(track, custom = true) {
  started = true
  set({ track, custom, message: '', status: 'loading', video: false, finding: null })
  audio?.pause() // a anterior para antes de a nova começar
  dz?.close()
  if (track.source !== 'spotify') sp?.pause()
  if (track.source === 'youtube') yt?.pause()
  else yt?.stop()
  return begin()
}

export const music = {
  get: () => state,
  subscribe: (f) => { subs.add(f); return () => subs.delete(f) },
  attach(youtube, deezer, spotify) { mount ??= youtube; dzMount ??= deezer; spMount ??= spotify },
  // o painel aberto mostra o vídeo; fechado, volta só o som
  panel(open) { panelOpen = open; if (open) enterVideo(); else leaveVideo() },

  // chamado quando a apresentação começa; só vale na primeira vez
  async start(autoplay) {
    if (started) return
    started = true
    const saved = read(), me = turn
    if (draft && await findFile()) preset = { source: 'file', url: file, ...base }
    if (me !== turn) return // já escolheram outra enquanto isso
    set({ track: preset })
    if (saved.local) {
      const f = await loadFile()
      if (me !== turn) return
      if (f?.blob) this.useBlob(f, false)
    } else if (saved.track?.videoId || saved.track?.deezerId || saved.track?.spotifyId) set({ track: saved.track, custom: true })
    if (state.track.source === 'deezer' && draft) {
      // escolha guardada por uma versão anterior
      const id = await findOnSpotify(state.track)
      if (me !== turn) return
      if (!id) return begin()
      set({ track: { ...state.track, source: 'spotify', spotifyId: id } })
    }
    if (state.track.source === 'deezer') return begin()
    const spotify = state.track.source === 'spotify'
    if (spotify) getSpotify().open(state.track.spotifyId).catch(() => { /* begin() tenta de novo e avisa */ })
    if (!autoplay) return set({ status: 'paused' })
    // nenhum navegador deixa sair som antes do primeiro toque: ele, em qualquer
    // lugar do site, começa a música
    if (spotify && !navigator.userActivation?.hasBeenActive) set({ status: 'blocked' })
    else begin()
    const first = (e) => {
      if (e.target.closest?.('.music')) return // o disco cuida do próprio toque
      if (e.type === 'keydown' && (e.repeat || !/^(Enter| |Arrow\w+|\w)$/.test(e.key))) return // Esc, Tab etc. não liberam o som
      if (state.status === 'blocked') { this.toggle(); stop() } else if (state.status !== 'loading') stop()
    }
    const stop = () => ['click', 'keydown'].forEach((t) => removeEventListener(t, first, true))
    ;['click', 'keydown'].forEach((t) => addEventListener(t, first, true))
  },
  toggle() {
    if (state.track.source === 'spotify') {
      if (state.status === 'playing') { sp.pause(); set({ status: 'paused' }) } else begin()
    } else if (state.track.source === 'deezer') begin() // tentar de novo depois de um erro
    else if (state.status === 'playing') {
      isFile() ? audio.pause() : yt.pause()
      set({ status: 'paused' })
    } else if (!isFile() && ['paused', 'blocked'].includes(state.status) && yt?.player?.playVideo && yt.wanted === state.track.videoId) {
      set({ status: 'loading' })
      yt.play()
    } else begin()
  },
  async choose(track) {
    if (state.locked) return
    if (track.source === 'deezer') {
      const me = ++turn // o que tocava segue até a nova ser encontrada
      set({ finding: track.deezerId, message: '' })
      const id = await findOnSpotify(track)
      if (me !== turn) return
      if (id) track = { ...track, source: 'spotify', spotifyId: id }
    }
    write({ track, local: false })
    return select(track)
  },
  useLink(text) {
    if (state.locked) return false
    const song = parseSpotify(text)
    if (song) {
      const track = { source: 'spotify', spotifyId: song, title: 'Música do Spotify', artist: '', cover: '' }
      this.choose(track)
      describe(song).then((d) => {
        if (!d?.title || state.track.spotifyId !== song) return
        const named = { ...state.track, title: d.title, cover: d.thumbnail_url ?? '' }
        set({ track: named }); write({ track: named })
      })
      return true
    }
    const id = parseVideoId(text)
    if (!id) return false
    this.choose({ source: 'youtube', videoId: id, title: '', artist: '', cover: thumb(id) })
    return true
  },
  useBlob(data, play = true) {
    const { blob, title, artist, cover, videoId } = localFile = data
    if (objectUrl) URL.revokeObjectURL(objectUrl)
    if (coverUrl) URL.revokeObjectURL(coverUrl)
    objectUrl = URL.createObjectURL(blob)
    coverUrl = cover ? URL.createObjectURL(cover) : null
    const track = { source: 'file', url: objectUrl, title, artist, videoId, cover: coverUrl ?? (videoId ? thumb(videoId) : '') }
    if (play) return select(track)
    set({ track, custom: true })
  },
  async useFile(file) {
    if (state.locked) return
    if (!/^audio\//.test(file.type) && !/\.(mp3|m4a|aac|ogg|opus|wav|flac)$/i.test(file.name)) return set({ message: 'Escolha um arquivo de áudio, como MP3 ou M4A.' })
    const tags = await readTags(file)
    // é o áudio da música que já está no disco? então o vídeo dela continua valendo
    const plain = (x = '') => x.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '')
    const same = [state.track, preset].find((t) => t.videoId && plain(t.title) && (plain(tags.title).includes(plain(t.title)) || plain(t.title).includes(plain(tags.title))))
    const data = { blob: file, ...tags, videoId: same?.videoId }
    write({ local: true, track: null })
    if (draft) saveFile(data)
    this.useBlob(data)
  },
  reset() { if (state.locked) return; write({ track: null, local: false }); return select(preset, false) },
  // passa a usar a faixa de uma declaração salva
  open(track, locked) {
    draft = false
    if (track) preset = playable(track)
    set({ locked, track: preset, custom: false })
    if (started) select(preset, false)
  },
  // a faixa escolhida, para salvar; local = áudio que só existe neste navegador
  async snapshot() {
    for (let i = 0; state.finding && i < 40; i++) await new Promise((r) => setTimeout(r, 200))
    if (!started) { // disco desligado: a escolha ainda está só guardada
      const saved = read(), f = saved.local && await loadFile()
      if (f?.blob) return { local: (localFile = f) }
      if (saved.track) return { track: saved.track }
    }
    const t = state.track
    if (t.source !== 'file') return { track: t.source === 'youtube' && !t.videoId ? null : t }
    return t.url.startsWith('blob:') ? { local: localFile } : { track: t.audioKey ? t : { ...t, path: t.url } }
  },
  original: () => (preset.source === 'file' && !preset.audioKey ? { ...preset, path: preset.url } : preset),
  search: searchDeezer,
  // fração tocada, para o indicador
  progress() {
    const [t, d] = state.track.source === 'deezer' ? dz?.time() ?? [0, 0] : isFile() ? [audio?.currentTime || 0, audio?.duration || 0] : yt?.time() ?? [0, 0]
    return d ? t / d : 0
  },
}
setInterval(() => { if (state.status === 'playing' && state.track.source === 'youtube') yt?.loop() }, 150)
export const useMusic = () => useSyncExternalStore(music.subscribe, music.get)
