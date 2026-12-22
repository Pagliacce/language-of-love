// Player oficial do YouTube (IFrame Player API), para links colados.
let api = null
function loadApi() {
  return (api ??= new Promise((ok, no) => {
    if (window.YT?.Player) return ok(window.YT)
    const fail = () => { api = null; clearTimeout(timer); no(new Error('offline')) }
    const timer = setTimeout(fail, 15000)
    window.onYouTubeIframeAPIReady = () => { clearTimeout(timer); ok(window.YT) }
    const s = document.createElement('script')
    s.src = 'https://www.youtube.com/iframe_api'
    s.async = true
    s.onerror = () => { s.remove(); fail() }
    document.head.appendChild(s)
  }))
}

// Aceita links de youtube.com, music.youtube.com, youtu.be, shorts e live.
export function parseVideoId(text) {
  const m = text.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/)
  return m ? m[1] : null
}

const NO_EMBED = 'O dono desse vídeo não permite tocar fora do YouTube. Escolha outra versão.'
const ERRORS = {
  2: 'Esse link não é válido.',
  5: 'O player do YouTube falhou. Tente de novo.',
  100: 'Essa música não está mais disponível.',
  101: NO_EMBED,
  150: NO_EMBED,
  153: 'O YouTube só toca quando o site é aberto por um endereço, como http://localhost:5173.',
}

// Um único player para toda a visita. `on` recebe os eventos já traduzidos.
export class YouTubePlayer {
  constructor(mount, on) { this.mount = mount; this.on = on; this.player = null; this.ready = null; this.wanted = null }
  async load(videoId, start = 0) {
    this.wanted = videoId
    start = Math.floor(start)
    const first = !this.ready
    if (first) {
      this.ready = loadApi().then((YT) => new Promise((ok) => {
        const el = document.createElement('div')
        this.mount.replaceChildren(el)
        this.current = this.wanted
        this.player = new YT.Player(el, {
          width: '100%', height: '100%', videoId: this.current,
          playerVars: { autoplay: 1, controls: 1, playsinline: 1, rel: 0, start, origin: location.origin },
          events: {
            onReady: () => ok(),
            onStateChange: (e) => {
              if (!this.wanted) return // parado de propósito
              const S = YT.PlayerState
              if (e.data === S.PLAYING) this.on('playing', this.info())
              else if (e.data === S.PAUSED) this.on('paused')
              else if (e.data === S.BUFFERING) this.on('loading')
              else if (e.data === S.ENDED) { this.player.seekTo(0, true); this.player.playVideo() } // loop
            },
            onAutoplayBlocked: () => this.on('blocked'),
            onError: (e) => { if (this.wanted) this.on('error', ERRORS[e.data] ?? 'Não consegui tocar essa música.') },
          },
        })
      })).catch((e) => { this.ready = null; throw e })
    }
    await this.ready
    if (this.wanted !== videoId) return // trocaram de música enquanto carregava
    if (first && this.current === videoId) this.player.playVideo()
    else { this.current = videoId; this.player.loadVideoById({ videoId, startSeconds: start }) }
  }
  info() { const d = this.player?.getVideoData?.(); return d ? { videoId: d.video_id, title: d.title, artist: d.author } : null }
  play() { this.player?.playVideo?.() }
  pause() { this.player?.pauseVideo?.() }
  stop() { this.wanted = null; this.player?.stopVideo?.() }
  time() { return [this.player?.getCurrentTime?.() || 0, this.player?.getDuration?.() || 0] }
  // volta ao começo um instante antes do fim: não passa pela tela final
  loop() { const [t, d] = this.time(); if (d > 5 && d - t < 0.35) this.player.seekTo(0, true) }
}

export const cleanArtist = (s) => s.replace(/\s+-\s+Topic$/, '').replace(/VEVO$/, '')
export const thumb = (id) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
