import { music } from '../music/music.js'
import { makeConfig, isInvalid } from './snapshot.js'

export const ONLINE = /^https?:$/.test(location.protocol)

export class ApiError extends Error { constructor(message, data = {}, status = 0) { super(message); Object.assign(this, { status, code: data.error, suggestions: data.suggestions ?? [] }) } }
export async function call(path, { method = 'GET', body, code, signal, raw } = {}) {
  if (!ONLINE) throw new ApiError('Esta cópia foi aberta direto do arquivo. Para salvar e compartilhar, use o site publicado.')
  let r
  try {
    r = await fetch(`/api/${path}`, {
      method, signal, body: raw ?? (body && JSON.stringify(body)),
      headers: { ...(body && { 'content-type': 'application/json' }), ...(code && { authorization: `Bearer ${code}` }) },
    })
  } catch (e) {
    if (e.name === 'AbortError') throw e
    throw new ApiError('Sem conexão. Verifique a internet e tente de novo.')
  }
  const data = await r.json().catch(() => null)
  if (!data) throw new ApiError('O servidor não respondeu como esperado. Tente de novo em instantes.', {}, r.status)
  if (!r.ok) throw new ApiError(data.message, data, r.status)
  return data
}

export const linkOf = (slug) => `${location.origin}/${slug}`

// Capa embutida no arquivo de áudio, reduzida para caber junto com a declaração.
async function smallCover(blob) {
  try {
    const img = await createImageBitmap(blob), c = document.createElement('canvas'), side = Math.min(img.width, img.height)
    c.width = c.height = 240
    c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 240, 240)
    return c.toDataURL('image/jpeg', 0.8)
  } catch { return '' }
}

// Fotografia completa do editor neste instante. dropAudio: troca o áudio que só
// existe neste navegador pela música original.
export async function snapshot(settings, { dropAudio } = {}) {
  let { track, local } = await music.snapshot()
  if (local && dropAudio) track = music.original()
  else if (local) {
    local.audioKey ??= (await call('audio', { method: 'POST', raw: local.blob })).audioKey
    track = { source: 'file', audioKey: local.audioKey, title: local.title, artist: local.artist, videoId: local.videoId, cover: local.cover ? await smallCover(local.cover) : '' }
  }
  try { return makeConfig(settings, track) } catch (e) {
    if (isInvalid(e)) throw new ApiError(`Uma das opções está com um valor inválido (${e.message}). Ajuste no editor e tente de novo.`)
    throw e
  }
}

export async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true } catch { /* tenta do jeito antigo */ }
  const t = Object.assign(document.createElement('textarea'), { value: text })
  ;(document.querySelector('dialog[open]') ?? document.body).append(t)
  t.select()
  const ok = document.execCommand('copy')
  t.remove()
  return ok
}
