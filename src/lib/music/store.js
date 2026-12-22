// Guarda o arquivo de áudio escolhido neste navegador (IndexedDB).
const open = () => new Promise((ok, no) => {
  const r = indexedDB.open('language-of-love', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('musica')
  r.onsuccess = () => ok(r.result)
  r.onerror = () => no(r.error)
})
const run = async (mode, fn) => {
  const db = await open()
  try {
    return await new Promise((ok, no) => {
      const q = fn(db.transaction('musica', mode).objectStore('musica'))
      q.onsuccess = () => ok(q.result)
      q.onerror = () => no(q.error)
    })
  } finally { db.close() }
}
export const saveFile = (v) => run('readwrite', (s) => s.put(v, 'faixa')).catch(() => {})
export const loadFile = () => run('readonly', (s) => s.get('faixa')).catch(() => null)
