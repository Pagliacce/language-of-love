// Deezer: pesquisa aberta (sem chave e sem login) e widget oficial.
// As regras do Deezer só permitem ouvir pelo widget. Ele toca 30 s para quem não
// está logado, só começa com um clique no play DELE (ignora autoplay e comandos
// de fora) e avisa por mensagem quando toca e quando pausa. Não avisa o fim.
const PREVIEW = 30
const ORIGIN = 'https://widget.deezer.com'

export class DeezerPlayer {
  constructor(mount, on) {
    this.mount = mount; this.on = on; this.frame = null
    this.played = 0 //  segundos já ouvidos desta prévia
    this.since = 0 //   desde quando está tocando; 0 = parado
    addEventListener('message', (e) => {
      if (e.origin !== ORIGIN || !this.frame || e.source !== this.frame.contentWindow) return
      let action = e.data?.action
      if (typeof e.data === 'string') { try { action = JSON.parse(e.data).action } catch { return } }
      if (action === 'play') {
        this.since = performance.now()
        clearTimeout(this.timer)
        this.timer = setTimeout(() => this.finish(), (PREVIEW - this.played + 1.2) * 1000)
        this.on('playing')
      } else if (action === 'pause' && this.since) {
        this.played = this.time()[0]
        this.since = 0
        clearTimeout(this.timer)
        this.on('paused')
      }
    })
  }
  open(id) {
    this.close()
    this.id = id
    const f = (this.frame = document.createElement('iframe'))
    f.title = 'Player do Deezer'
    f.allow = 'autoplay; encrypted-media; clipboard-write'
    f.src = `${ORIGIN}/widget/dark/track/${id}?tracklist=false&radius=false`
    this.mount.replaceChildren(f)
  }
  // acabou: recarrega para o play voltar no lugar do convite "ouça no Deezer"
  finish() { this.open(this.id); this.on('ended') }
  close() { clearTimeout(this.timer); this.since = this.played = 0; this.frame?.remove(); this.frame = null }
  time() { return [Math.min(PREVIEW, this.played + (this.since ? (performance.now() - this.since) / 1000 : 0)), PREVIEW] }
}

// Confere se o Deezer responde neste navegador, para avisar em vez de mostrar um quadro vazio.
let reachable = null
export const checkDeezer = (id) => (reachable ??= jsonp(`https://api.deezer.com/track/${id}?`).catch((e) => { reachable = null; throw e }))

let n = 0
export function jsonp(url, signal) {
  return new Promise((ok, no) => {
    const name = `__deezer${++n}`, s = document.createElement('script')
    const end = (fn, v) => { clearTimeout(timer); s.remove(); window[name] = () => {}; fn(v) }
    const timer = setTimeout(() => end(no, new Error('offline')), 12000)
    window[name] = (d) => end(ok, d)
    s.onerror = () => end(no, new Error('offline'))
    signal?.addEventListener('abort', () => end(no, new DOMException('', 'AbortError')))
    s.src = `${url}&output=jsonp&callback=${name}`
    document.head.appendChild(s)
  })
}

const cache = new Map()
export async function searchDeezer(query, signal) {
  const q = query.trim().toLowerCase()
  if (cache.has(q)) return cache.get(q)
  let data
  try { data = await jsonp(`https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=15`, signal) } catch (e) {
    if (e.name === 'AbortError') throw e
    throw new Error('Sem conexão com o Deezer. Verifique a internet e tente de novo.')
  }
  if (data.error) throw new Error(data.error.code === 4 ? 'Muitas pesquisas seguidas. Espere alguns segundos.' : 'O Deezer não conseguiu pesquisar agora. Tente de novo.')
  // só entram faixas que têm prévia para tocar
  const list = (data.data ?? []).filter((t) => t.preview && t.readable !== false).map((t) => ({
    source: 'deezer', deezerId: t.id, title: t.title, artist: t.artist?.name ?? '', cover: t.album?.cover_big || t.album?.cover_medium || '',
  }))
  cache.set(q, list)
  return list
}
