import { useCallback, useState } from 'react'
import { DEFAULTS } from '../config/defaults.js'
import { OLD_CLOSING } from '../config/messages.js'

const KEY = 'language-of-love:v1'
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}')
    if (saved.closing === OLD_CLOSING) delete saved.closing
    return { ...DEFAULTS, ...saved }
  } catch { return { ...DEFAULTS } }
}
export function useSettings() {
  const [settings, set] = useState(load)
  const update = useCallback((patch) => set((s) => {
    const next = { ...s, ...patch }
    try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* sem armazenamento: vale só nesta visita */ }
    return next
  }), [])
  const reset = useCallback(() => update({ ...DEFAULTS }), [update])
  return [settings, update, reset]
}
