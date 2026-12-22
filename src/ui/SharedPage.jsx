import { useCallback, useEffect, useState } from 'react'
import App from '../App.jsx'
import { music } from '../lib/music/music.js'
import { call } from '../lib/share/client.js'
import { readConfig } from '../lib/share/snapshot.js'

// /:slug — busca a declaração e abre a mesma experiência, sem edição.
export default function SharedPage({ slug }) {
  const [state, setState] = useState({})
  const load = useCallback(async () => {
    setState({})
    try {
      const { config } = await call(`declarations/${slug}`)
      const shared = { slug, config: readConfig(config) }
      music.open(shared.config.track, true)
      setState({ shared })
    } catch (e) { setState({ error: e.status === 404 ? 'missing' : e.message || 'Não consegui abrir esta declaração.' }) }
  }, [slug])
  useEffect(() => { load() }, [load])

  if (state.shared) return <App shared={state.shared} />
  if (!state.error) return <div className="loader" role="status"><i>abrindo a declaração</i></div>
  const missing = state.error === 'missing'
  return (
    <main className="lost">
      <h1>{missing ? 'Esta declaração não existe' : 'A declaração não abriu'}</h1>
      <p>{missing ? <>Não há nada em <b>/{slug}</b>. Confira o link com quem enviou.</> : state.error}</p>
      {!missing && <button onClick={load}>Tentar de novo</button>}
      <a href="/?new#editor">Create your own</a>
    </main>
  )
}
