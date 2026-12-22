import { useCallback, useState } from 'react'
import { DEFAULTS } from '../config/defaults.js'
import { OLD_CLOSING } from '../config/messages.js'

const KEY = 'language-of-love:v1'
const MUSIC = 'language-of-love:music'
const BACKUP = 'language-of-love:rascunho-anterior'

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}')
    if (saved.closing === OLD_CLOSING) delete saved.closing
    return { ...DEFAULTS, ...saved }
  } catch { return { ...DEFAULTS } }
}

// Em "/", as mudanças ficam no rascunho deste navegador. Com uma declaração salva
// (página pública ou edição por código), o rascunho não é lido nem alterado.
export function useSettings(saved = null) {
  const [{ settings, draft }, set] = useState(() => (saved ? { settings: saved, draft: false } : { settings: load(), draft: true }))
  const update = useCallback((patch) => set((s) => {
    const next = { ...s.settings, ...patch }
    if (s.draft) try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* sem armazenamento: vale só nesta visita */ }
    return { ...s, settings: next }
  }), [])
  const reset = useCallback(() => update({ ...DEFAULTS }), [update])
  const open = useCallback((settings) => set({ settings, draft: false }), [])
  return [settings, update, reset, open]
}

// "Create your own" começa do padrão. Se havia um rascunho aqui, ele é guardado, não apagado.
export function startFresh() {
  try {
    const mine = { settings: localStorage.getItem(KEY), music: localStorage.getItem(MUSIC) }
    if (mine.settings || mine.music) localStorage.setItem(BACKUP, JSON.stringify(mine))
    localStorage.removeItem(KEY)
    localStorage.removeItem(MUSIC)
  } catch { /* sem armazenamento não há rascunho */ }
}
export const hasBackup = () => { try { return !!localStorage.getItem(BACKUP) } catch { return false } }
export function restoreBackup() {
  try {
    const old = JSON.parse(localStorage.getItem(BACKUP))
    for (const [key, v] of [[KEY, old.settings], [MUSIC, old.music]]) v ? localStorage.setItem(key, v) : localStorage.removeItem(key)
    localStorage.removeItem(BACKUP)
  } catch { return }
  location.reload()
}
