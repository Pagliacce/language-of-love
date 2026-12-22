import { DEFAULTS, LIMITS } from '../../config/defaults.js'
import { LEAF_TITLES } from '../../config/messages.js'

// O que uma declaração guarda. O site monta com estas funções e o Worker confere
// com as mesmas, então uma opção nova em DEFAULTS já entra sozinha.
export const VERSION = 1
const TEXT = { name: 40, message: 60, closing: 900 }
const CHOICES = { composition: ['languages', 'mixed', 'custom'], specialLayout: ['balanced', 'outer'], quality: ['auto', 'high', 'light'] }
const LISTS = { specials: 80, leaves: 600 } // tamanho máximo de cada texto
const COLOR = /^#[0-9a-f]{6}$/i

class Invalid extends Error {}
const need = (ok, what) => { if (!ok) throw new Invalid(what) }

function setting(key, v) {
  const base = DEFAULTS[key]
  if (LISTS[key]) {
    need(Array.isArray(v) && v.length === base.length, key)
    return v.map((m) => { need(m && typeof m.text === 'string' && m.text.length <= LISTS[key] && typeof m.on === 'boolean', key); return { text: m.text, on: m.on } })
  }
  need(typeof v === typeof base, key)
  if (typeof v === 'number') {
    need(Number.isFinite(v), key)
    const [min, max] = LIMITS[key] ?? [0, 1e6]
    return Math.min(max, Math.max(min, v))
  }
  if (typeof v === 'string') {
    if (CHOICES[key]) need(CHOICES[key].includes(v), key)
    else if (COLOR.test(base)) need(COLOR.test(v), key)
    else need(v.length <= (TEXT[key] ?? 200), key)
  }
  return v
}
export const cleanSettings = (raw) => Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, setting(k, raw?.[k] ?? DEFAULTS[k])]))

// ── Música: só os dados para tocar a mesma faixa, nunca o estado do áudio.
const COVER_HOST = /^https:\/\/(?:[\w-]+\.)*(?:dzcdn\.net|scdn\.co|spotifycdn\.com|ytimg\.com|youtube\.com)\/[^\s"'()\\<>]{1,500}$/
const COVER_DATA = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{1,80000}$/
const words = (v) => (typeof v === 'string' ? v.slice(0, 200) : '')
export function cleanTrack(t) {
  if (t == null) return null
  const out = { source: t.source, title: words(t.title), artist: words(t.artist), cover: typeof t.cover === 'string' && (COVER_HOST.test(t.cover) || COVER_DATA.test(t.cover)) ? t.cover : '' }
  const ids = {
    spotifyId: (v) => /^[A-Za-z0-9]{22}$/.test(v),
    deezerId: (v) => Number.isSafeInteger(v) && v > 0,
    videoId: (v) => /^[\w-]{11}$/.test(v),
    audioKey: (v) => /^[0-9a-f-]{36}$/.test(v),
    path: (v) => /^musica\/[^/\\?#]{1,120}$/.test(v),
  }
  for (const [k, ok] of Object.entries(ids)) if (t[k]) { need(ok(t[k]), 'music'); out[k] = t[k] }
  need({ spotify: out.spotifyId, deezer: out.deezerId, youtube: out.videoId, file: out.audioKey || out.path }[t.source], 'music')
  return out
}

export const makeConfig = (settings, track) => ({ v: VERSION, settings: cleanSettings(settings), leafTitles: [...LEAF_TITLES], track: cleanTrack(track) })
export function readConfig(raw) {
  need(raw && typeof raw === 'object' && raw.v === VERSION, 'version')
  const titles = raw.leafTitles
  need(Array.isArray(titles) && titles.length === LEAF_TITLES.length && titles.every((t) => typeof t === 'string' && t.length <= 80), 'leafTitles')
  return { v: VERSION, settings: cleanSettings(raw.settings), leafTitles: titles, track: cleanTrack(raw.track) }
}
export const isInvalid = (e) => e instanceof Invalid
