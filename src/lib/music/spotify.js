import { jsonp } from './deezer.js'

// Spotify: player oficial (iFrame API). Sem login, toca a prévia de ~30 s, e é o
// único dos players de prévia que aceita play, pausa e troca vindos do site.
// Os termos pedem o player à vista e sem alteração enquanto toca.
const API = 'https://open.spotify.com/embed/iframe-api/v1'
export const parseSpotify = (text) => text.match(/(?:open\.spotify\.com\/(?:intl-[\w-]+\/)?(?:embed\/)?track\/|spotify:track:)([A-Za-z0-9]{22})/)?.[1] ?? null

let api = null
const loadApi = () => (api ??= new Promise((ok, no) => {
  const s = document.createElement('script')
  const timer = setTimeout(() => no(new Error('offline')), 15000)
  window.onSpotifyIframeApiReady = (a) => { clearTimeout(timer); ok(a) }
  s.onerror = () => { clearTimeout(timer); no(new Error('offline')) }
  s.src = API
  document.head.appendChild(s)
}).catch((e) => { api = null; throw e }))

export class SpotifyPlayer {
  // on: 'playing' | 'paused' | 'stuck' (o navegador não deixou começar sozinho)
  constructor(mount, on) { this.mount = mount; this.on = on; this.want = false }

  // carrega a faixa sem tocar; devolve quando o player aceita comandos
  async open(id) {
    if (this.id === id && this.ready) return this.ready
    this.id = id
    if (this.ready) {
      await this.ready
      if (this.id === id) { clearTimeout(this.again); this.player.loadUri(`spotify:track:${id}`) }
      return
    }
    this.ready = loadApi().then((a) => new Promise((ok, no) => {
      const el = document.createElement('div'), first = this.id
      this.mount.replaceChildren(el)
      const timer = setTimeout(() => no(new Error('offline')), 15000)
      a.createController(el, { uri: `spotify:track:${first}`, width: '100%', height: 80 }, (c) => {
        this.player = c
        c.addListener('playback_update', (e) => this.update(e.data))
        let up = false // 'ready' volta a cada troca de faixa; só o primeiro interessa
        c.addListener('ready', () => {
          if (up) return
          up = true
          clearTimeout(timer)
          if (this.id !== first) c.loadUri(`spotify:track:${this.id}`)
          ok()
        })
      })
    })).catch((e) => { this.ready = null; throw e })
    return this.ready
  }
  play() {
    this.want = true
    this.player.play()
    clearTimeout(this.guard)
    this.guard = setTimeout(() => { if (this.want) { this.want = false; this.on('stuck') } }, 6000)
  }
  pause() { this.want = false; clearTimeout(this.guard); clearTimeout(this.again); this.player?.pause() }

  update({ isPaused, position, duration }) {
    const end = duration > 0 && position >= duration - 60
    if (end) {
      // o player não repete sozinho: recomeça assim que a prévia acaba
      if (this.want) { clearTimeout(this.again); this.again = setTimeout(() => { if (this.want) this.player.restart() }, 250) }
      return
    }
    if (isPaused) {
      if (!this.want || !position) return // ainda carregando, ou pausa pedida pelo site
      this.want = false
      this.on('paused')
    } else if (position > 0 || this.want) {
      clearTimeout(this.guard)
      this.want = true // também vale o play dado no próprio player
      this.on('playing')
    }
  }
}

// ── A pesquisa vem do Deezer; aqui se descobre o número da mesma faixa no Spotify,
// em bases abertas (ListenBrainz e MusicBrainz), sem chave e sem login.
const get = (url) => {
  const c = new AbortController(), timer = setTimeout(() => c.abort(), 7000)
  return fetch(url, { signal: c.signal }).then((r) => (r.ok ? r.json() : null)).catch(() => null).finally(() => clearTimeout(timer))
}
const LABS = 'https://labs.api.listenbrainz.org'
const E = encodeURIComponent
const byName = ([artist, title]) => get(`${LABS}/spotify-id-from-metadata/json?artist_name=${E(artist)}&release_name=&track_name=${E(title)}`).then((j) => j?.[0]?.spotify_track_ids?.[0] ?? null)

async function byIsrc(isrc) {
  const j = isrc && await get(`https://musicbrainz.org/ws/2/isrc/${E(isrc)}?fmt=json&inc=url-rels`)
  for (const r of j?.recordings ?? []) {
    const link = r.relations?.map((x) => parseSpotify(x.url?.resource ?? '')).find(Boolean)
    if (link) return link
    const m = await get(`${LABS}/spotify-id-from-mbid/json?recording_mbid=${r.id}`)
    if (m?.[0]?.spotify_track_ids?.[0]) return m[0].spotify_track_ids[0]
  }
  return null
}

const found = new Map()
export async function findOnSpotify(track) {
  if (track.spotifyId) return track.spotifyId
  if (found.has(track.deezerId)) return found.get(track.deezerId)
  const info = await jsonp(`https://api.deezer.com/track/${track.deezerId}?`).catch(() => ({}))
  const title = info.title || track.title
  const plain = title.replace(/\s*[([].*$/, '').trim() || title
  const live = /ao vivo|\blive\b/i.test(title)
  const artists = [...new Set([track.artist, info.contributors?.map((c) => c.name).join(', ')].filter(Boolean))]
  const titles = [...new Set([title, live && `${plain} (Ao Vivo)`, live && `${plain} (Live)`, plain].filter(Boolean))]
  const tries = titles.flatMap((t) => artists.map((a) => [a, t]))
  // todas de uma vez; vale a primeira da lista, da mais exata para a mais aberta
  const code = byIsrc(info.isrc)
  const id = (await Promise.all(tries.map(byName))).find(Boolean) ?? await code
  if (id) found.set(track.deezerId, id)
  return id ?? null
}

// nome e capa de um link colado
export const describe = (id) => get(`https://open.spotify.com/oembed?url=${E(`https://open.spotify.com/track/${id}`)}`)
