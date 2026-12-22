import { useEffect, useRef, useState } from 'react'
import { music, useMusic } from '../lib/music/music.js'
import { call, copy, linkOf, snapshot } from '../lib/share/client.js'
import { normalizeSlug, slugProblem } from '../lib/share/slug.js'

function CopyButton({ text, children }) {
  const [state, setState] = useState('')
  const press = async () => { setState((await copy(text)) ? 'Copiado' : 'Selecione e copie'); setTimeout(() => setState(''), 2200) }
  return <button onClick={press} aria-live="polite">{state || children}</button>
}

// Janela de salvar e compartilhar.
//  form: escolher o nome | update: já existe um link nesta visita | done: salvo | open: abrir para editar
export default function Share({ settings, session, onSession, onOpen, onClose }) {
  const [step, setStep] = useState(session ? 'update' : 'form')
  const [name, setName] = useState('')
  const [check, setCheck] = useState(null) // { state: 'wait' | 'free' | 'no', message, suggestions }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [audio, setAudio] = useState({ local: null, allowed: false })
  const { track } = useMusic()
  const dialog = useRef(), lock = useRef(false), request = useRef(crypto.randomUUID?.() ?? [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-'))
  const slug = normalizeSlug(name)

  useEffect(() => { dialog.current.showModal() }, [])
  // sem isto o foco cairia no botão de fechar
  useEffect(() => { (dialog.current.querySelector('input') ?? dialog.current.querySelector('h2')).focus() }, [step])
  // um áudio próprio só vai junto se o site tiver onde guardá-lo
  useEffect(() => {
    let live = true
    Promise.all([music.snapshot(), call('status').catch(() => ({}))]).then(([m, s]) => { if (live) setAudio({ local: m.local, track: m.track, allowed: !!s.audio }) })
    return () => { live = false }
  }, [track])
  useEffect(() => {
    setError('')
    if (step !== 'form' || !slug) return setCheck(null)
    const problem = slugProblem(slug)
    if (problem) return setCheck({ state: 'no', message: problem })
    setCheck({ state: 'wait', message: 'Verificando' })
    const c = new AbortController()
    const id = setTimeout(async () => {
      try {
        const r = await call(`slugs/${slug}`, { signal: c.signal })
        setCheck({ state: r.available ? 'free' : 'no', message: r.available ? 'Este nome está livre' : r.message, suggestions: r.suggestions })
      } catch (e) { if (e.name !== 'AbortError') setCheck({ state: 'no', message: e.message }) }
    }, 400)
    return () => { clearTimeout(id); c.abort() }
  }, [slug, step])

  const dropAudio = !!audio.local && !audio.allowed
  // a trava é imediata: um segundo clique não chega a virar pedido
  const run = async (job) => {
    if (lock.current) return
    lock.current = true; setBusy(true); setError(''); setNote('')
    try { await job() } catch (e) {
      setError(e.message || 'Não consegui salvar. Tente de novo.')
      if (e.code === 'slug_taken') setCheck({ state: 'no', message: e.message, suggestions: e.suggestions })
    } finally { lock.current = false; setBusy(false) }
  }
  const save = (e) => { e.preventDefault(); run(async () => {
    const config = await snapshot(settings, { dropAudio })
    const r = await call('declarations', { method: 'POST', body: { slug, config, requestId: request.current } })
    onSession({ slug: r.slug, code: r.editCode, remote: false })
    setStep('done')
  }) }
  const update = () => run(async () => {
    const config = await snapshot(settings, { dropAudio })
    await call(`declarations/${session.slug}`, { method: 'PUT', body: { config }, code: session.code })
    setNote('Alterações salvas. O link já mostra a versão nova.')
  })
  const open = (e) => { e.preventDefault(); const f = new FormData(e.target); run(async () => {
    const where = normalizeSlug(String(f.get('link')).trim().replace(/[?#].*$/, '').replace(/\/+$/, '').split('/').pop()), code = String(f.get('code')).trim()
    if (slugProblem(where)) throw new Error('Confira o link ou o nome da declaração.')
    if (!code) throw new Error('Digite o código de edição.')
    const r = await call(`declarations/${where}/verify`, { method: 'POST', body: { code } })
    onOpen({ slug: r.slug, code, config: r.config })
    onClose()
  }) }
  const another = () => { request.current = crypto.randomUUID?.() ?? request.current; setName(''); setNote(''); setStep('form') }

  const song = audio.track ?? track
  const sound = settings.showMusic && (audio.local
    ? audio.allowed ? <p className="note">O seu áudio, {audio.local.title || 'sem nome'}, será enviado junto (até 10 MB). Envie só o que você pode compartilhar.</p>
      : <p className="warn">O áudio “{audio.local.title || 'escolhido'}” existe só neste navegador e não pode ir no link. A declaração vai tocar {music.original().title}. Para outra, pesquise no disco antes de salvar.</p>
    : song && <p className="note">Música: {song.title || 'do YouTube'}{song.artist && `, ${song.artist}`}</p>)
  const alert = error && <p className="warn" role="alert">{error}</p>
  const kept = session && (
    <>
      <div className="keep"><span>Link</span><output>{linkOf(session.slug)}</output><CopyButton text={linkOf(session.slug)}>Copy Link</CopyButton></div>
      <div className="keep secret"><span>Código secreto de edição</span><output>{session.code}</output><CopyButton text={session.code}>Copy Edit Code</CopyButton>
        <p>Guarde este código. Só com ele dá para mudar a declaração depois, e não há como recuperá-lo. Quem recebe o link não o vê.</p></div>
      <a className="big" href={`/${session.slug}`} target="_blank" rel="noreferrer" onClick={() => { if (music.get().status === 'playing') music.toggle() }}>Preview Declaration</a>
    </>
  )

  return (
    <dialog className="share" ref={dialog} aria-labelledby="share-title" onClose={onClose} onCancel={(e) => { if (busy) e.preventDefault() }}>
      <button className="x" onClick={onClose} disabled={busy} aria-label="Fechar">×</button>

      {step === 'form' && (
        <form onSubmit={save}>
          <h2 id="share-title" tabIndex={-1}>Um link só de vocês</h2>
          <p className="note">Tudo o que está no editor agora fica guardado neste endereço. Quem abrir só assiste, sem mudar nada.</p>
          <label className="field"><span>Nome do link</span>
            <input value={name} maxLength={60} placeholder="meu-amor" autoComplete="off" autoCapitalize="none" spellCheck="false" disabled={busy} aria-describedby="share-check"
              onChange={(e) => setName(normalizeSlug(e.target.value, true))} /></label>
          <div id="share-check" className={`check ${check?.state ?? ''}`} aria-live="polite">
            <output>{location.host}/<b>{slug || 'meu-amor'}</b></output>
            <span>{check?.message}</span>
            {check?.suggestions?.length > 0 && <div>{check.suggestions.map((s) => <button type="button" key={s} onClick={() => setName(s)}>{s}</button>)}</div>}
          </div>
          {sound}{alert}
          <button className="big" disabled={busy || check?.state !== 'free'}>{busy ? 'Salvando' : 'Save & Share'}</button>
          <button type="button" className="text" disabled={busy} onClick={() => { setError(''); setStep('open') }}>Já tenho um link e quero editar</button>
        </form>
      )}

      {step === 'done' && (
        <div>
          <h2 id="share-title" tabIndex={-1}>Sua declaração está guardada</h2>
          <p className="note">Mande o link para quem você ama.</p>
          {kept}
        </div>
      )}

      {step === 'update' && (
        <div>
          <h2 id="share-title" tabIndex={-1}>Sua declaração em /{session.slug}</h2>
          <p className="note">Mudou algo no editor? Salve para atualizar o mesmo link.</p>
          {sound}{alert}{note && <p className="good" role="status">{note}</p>}
          <button className="big" disabled={busy} onClick={update}>{busy ? 'Salvando' : 'Salvar alterações'}</button>
          {kept}
          <button className="text" disabled={busy} onClick={another}>Criar outro link com o que está no editor</button>
        </div>
      )}

      {step === 'open' && (
        <form onSubmit={open}>
          <h2 id="share-title" tabIndex={-1}>Editar uma declaração salva</h2>
          <p className="note">O rascunho que está neste navegador não é alterado.</p>
          <label className="field"><span>Link ou nome</span><input name="link" placeholder={`${location.host}/meu-amor`} autoComplete="off" autoCapitalize="none" spellCheck="false" /></label>
          <label className="field"><span>Código secreto de edição</span><input name="code" className="mono" placeholder="XXXXX-XXXXX-XXXXX-XXXXX" maxLength={40} autoComplete="off" autoCapitalize="characters" spellCheck="false" /></label>
          {alert}
          <button className="big" disabled={busy}>{busy ? 'Conferindo' : 'Abrir para editar'}</button>
          <button type="button" className="text" disabled={busy} onClick={() => { setError(''); setStep('form') }}>Voltar</button>
        </form>
      )}
    </dialog>
  )
}
