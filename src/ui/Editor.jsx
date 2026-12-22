import { useRef, useState } from 'react'
import { DEFAULTS, LIMITS } from '../config/defaults.js'
import { LEAF_PLACES, LEAF_TITLES, originalLeaves, originalMessages } from '../config/messages.js'
import { music, useMusic } from '../lib/music/music.js'
import { SCENES, TIME } from '../config/timeline.js'
import { clock } from '../lib/clock.js'
import { hasBackup, restoreBackup } from '../lib/settings.js'
import { useFrameLoop } from './useFrameLoop.js'

const PETALS = [['Rosa', '#e8457f'], ['Vermelha', '#d91f3c'], ['Coral', '#f2694f'], ['Lilás', '#a765e0'], ['Azul', '#3f7df0'], ['Dourada', '#e0a03a'], ['Branca', '#d9cdd2']]
const GREENS = [['Verde', '#3fae74'], ['Musgo', '#6f9a3f'], ['Água', '#2fa7a0'], ['Prata', '#93a69c']]
const LEAVES = [['Verde', '#58c48a'], ['Musgo', '#8fb552'], ['Água', '#45c2b8'], ['Prata', '#adc0b5']]

function Slider({ label, k, settings, update, format }) {
  const [min, max, step] = LIMITS[k]
  // densidade só é aplicada ao soltar, porque refaz a flor inteira
  const [local, setLocal] = useState(null)
  const v = local ?? settings[k]
  const heavy = k === 'density' || k === 'nameFrequency'
  const commit = () => { if (local !== null) { update({ [k]: local }); setLocal(null) } }
  return (
    <label className="slider">
      <span>{label}</span><output>{format(v)}</output>
      <input type="range" min={min} max={max} step={step} value={v}
        style={{ '--p': `${((v - min) / (max - min)) * 100}%` }}
        onChange={(e) => { const n = +e.target.value; heavy ? setLocal(n) : update({ [k]: n }) }}
        onPointerUp={commit} onKeyUp={commit} onBlur={commit} />
    </label>
  )
}
function Colors({ label, k, options, settings, update }) {
  return (
    <fieldset className="colors">
      <legend>{label}</legend>
      <div>
        {options.map(([n, c]) => <button key={c} type="button" title={n} aria-label={`${label}: ${n}`} aria-pressed={settings[k] === c} style={{ '--c': c }} onClick={() => update({ [k]: c })} />)}
        <label className="any" style={{ '--c': settings[k] }}><input type="color" value={settings[k]} aria-label={`${label}: escolher outra cor`} onChange={(e) => update({ [k]: e.target.value })} />outra</label>
      </div>
    </fieldset>
  )
}
const Switch = ({ label, k, settings, update }) => (
  <label className="switch"><span>{label}</span><input type="checkbox" role="switch" checked={settings[k]} onChange={(e) => update({ [k]: e.target.checked })} /></label>
)

function MusicSection({ settings, update }) {
  const { track } = useMusic()
  return (
    <section>
      <h2>Música</h2>
      <p className="note">Tocando: {track.title || 'música do YouTube'}{track.artist && `, ${track.artist}`}. Para trocar, toque no disco e pesquise.</p>
      <Switch label="Mostrar o disco de vinil" k="showMusic" settings={settings} update={(p) => { if (!p.showMusic && music.get().status === 'playing') music.toggle(); update(p) }} />
      <Switch label="Tocar ao começar" k="musicAutoplay" settings={settings} update={update} />
    </section>
  )
}

export default function Editor({ settings, update, reset, playing, seek, restart, toggle, present, viewMessage, viewLeaf, session, onShare }) {
  const time = useRef(), closing = useRef()
  useFrameLoop(() => {
    const el = time.current
    if (el && document.activeElement !== el) el.value = clock.t
    el?.style.setProperty('--p', `${(clock.t / TIME.end) * 100}%`)
  })
  const setMessage = (message) => {
    // ao trocar a frase, ela já entra na rosa junto com os idiomas
    const patch = { message }
    if (settings.composition === 'languages' && message.trim() && message.trim() !== DEFAULTS.message) patch.composition = 'mixed'
    update(patch)
  }
  const insertName = () => {
    const el = closing.current, at = el.selectionStart ?? settings.closing.length
    update({ closing: settings.closing.slice(0, at) + '{nome}' + settings.closing.slice(el.selectionEnd ?? at) })
  }
  const setSpecial = (i, patch) => update({ specials: settings.specials.map((m, j) => (j === i ? { ...m, ...patch } : m)) })
  const setLeaf = (i, patch) => update({ leaves: settings.leaves.map((m, j) => (j === i ? { ...m, ...patch } : m)) })
  const ctx = { settings, update }
  const pct = (v) => `${Math.round(v * 100)}%`

  return (
    <aside className="editor" aria-label="Personalizar a rosa">
      <div className="transport">
        <input ref={time} type="range" min="0" max={TIME.end} step="0.05" defaultValue="0" aria-label="Momento da animação" onChange={(e) => seek(+e.target.value)} />
        <div>
          <button onClick={toggle}>{playing ? 'Pausar' : 'Continuar'}</button>
          <button onClick={restart}>Recomeçar</button>
          <button className="primary" onClick={present}>Apresentar</button>
        </div>
        <button className="share-open" onClick={onShare}>Save &amp; Share</button>
        {session?.remote && <p className="editing">Editando <b>/{session.slug}</b><a href="/">Sair da edição</a></p>}
      </div>
      <div className="fields">
        <nav aria-label="Ir para um momento">{SCENES.map((s) => <button key={s.label} onClick={() => seek(s.t)}>{s.label}</button>)}</nav>

        <section>
          <h2>Para quem é</h2>
          <label className="field"><span>Nome</span><input type="text" value={settings.name} maxLength={40} autoComplete="off" onChange={(e) => update({ name: e.target.value })} /></label>
          <Switch label="Escrever o nome nas pétalas" k="nameInRose" {...ctx} />
          {settings.nameInRose && <Slider label="Frequência do nome" k="nameFrequency" format={pct} {...ctx} />}
        </section>

        <section>
          <h2>Palavras da rosa</h2>
          <label className="field"><span>Mensagem principal</span><input type="text" value={settings.message} maxLength={60} autoComplete="off" onChange={(e) => setMessage(e.target.value)} /></label>
          <div className="segmented" role="radiogroup" aria-label="Composição">
            {[['languages', '117 idiomas'], ['mixed', 'Misturar'], ['custom', 'Só a minha']].map(([v, l]) => (
              <button key={v} role="radio" aria-checked={settings.composition === v} onClick={() => update({ composition: v })}>{l}</button>
            ))}
          </div>
          <Slider label="Densidade dos textos" k="density" format={(v) => `${v.toLocaleString('pt-BR')} frases`} {...ctx} />
        </section>

        <section>
          <h2>Mensagens especiais</h2>
          <p className="note">Cada uma fica gravada em uma pétala.</p>
          <ol className="specials">
            {settings.specials.map((m, i) => (
              <li key={i} className={m.on ? '' : 'off'}>
                <textarea rows={2} maxLength={80} value={m.text} aria-label={`Mensagem ${i + 1}`} onChange={(e) => setSpecial(i, { text: e.target.value.replace(/\n/g, ' ') })} />
                <div>
                  <button className="quiet" disabled={!m.on || !m.text.trim()} onClick={() => viewMessage(i)} aria-label={`Ver mensagem ${i + 1} na pétala`}>Ver na pétala</button>
                  <label className="switch"><input type="checkbox" role="switch" checked={m.on} aria-label={`Mostrar mensagem ${i + 1}`} onChange={(e) => setSpecial(i, { on: e.target.checked })} /></label>
                </div>
              </li>
            ))}
          </ol>
          <div className="segmented" role="radiogroup" aria-label="Distribuição das mensagens">
            {[['balanced', 'Todas as camadas'], ['outer', 'Pétalas externas']].map(([v, l]) => (
              <button key={v} role="radio" aria-checked={settings.specialLayout === v} onClick={() => update({ specialLayout: v, specialSeed: 0 })}>{l}</button>
            ))}
          </div>
          <button onClick={() => update({ specialSeed: settings.specialSeed + 1 })}>Redistribuir nas pétalas</button>
          <button className="quiet" onClick={() => update({ specials: originalMessages(), specialLayout: 'balanced', specialSeed: 0 })}>Restaurar mensagens originais</button>
        </section>

        <section>
          <h2>Folhas</h2>
          <p className="note">As três folhas de baixo do caule, cada uma com uma declaração. A letra se ajusta sozinha ao tamanho do texto.</p>
          <ol className="specials">
            {settings.leaves.map((m, i) => (
              <li key={i} className={`leaf ${m.on ? '' : 'off'}`}>
                <p>{LEAF_TITLES[i]}<small>{LEAF_PLACES[i]}</small></p>
                <textarea rows={6} maxLength={600} value={m.text} aria-label={`Folha ${i + 1}: ${LEAF_TITLES[i]}`} onChange={(e) => setLeaf(i, { text: e.target.value })} />
                <div>
                  <button className="quiet" onClick={() => viewLeaf(i)} aria-label={`Ver folha ${i + 1}`}>Ver na folha</button>
                  <label className="switch"><input type="checkbox" role="switch" checked={m.on} aria-label={`Mostrar mensagem da folha ${i + 1}`} onChange={(e) => setLeaf(i, { on: e.target.checked })} /></label>
                </div>
              </li>
            ))}
          </ol>
          <button className="quiet" onClick={() => update({ leaves: originalLeaves() })}>Restaurar textos das folhas</button>
        </section>

        <section>
          <h2>Mensagem de encerramento</h2>
          <label className="field"><span>Aparece abaixo da rosa</span>
            <textarea ref={closing} rows={9} maxLength={900} value={settings.closing} onFocus={() => { if (clock.t < TIME.end) seek(TIME.end) }} onChange={(e) => update({ closing: e.target.value })} /></label>
          <button className="quiet" onClick={insertName}>Inserir o nome no texto</button>
        </section>

        <section>
          <h2>Aparência</h2>
          <Colors label="Pétalas" k="petalColor" options={PETALS} {...ctx} />
          <Colors label="Caule" k="stemColor" options={GREENS} {...ctx} />
          <Colors label="Folhas" k="leafColor" options={LEAVES} {...ctx} />
          <Slider label="Brilho" k="glow" format={pct} {...ctx} />
          <Slider label="Partículas" k="particles" format={(v) => v.toLocaleString('pt-BR')} {...ctx} />
        </section>

        <MusicSection {...ctx} />

        <section>
          <h2>Apresentação</h2>
          <Slider label="Velocidade" k="speed" format={(v) => `${v.toLocaleString('pt-BR')}×`} {...ctx} />
          <Switch label="Mostrar botão Explorar pétalas" k="showExplore" {...ctx} />
          <Switch label="Mostrar contadores e etapas" k="showHud" {...ctx} />
          <div className="segmented" role="radiogroup" aria-label="Qualidade">
            {[['auto', 'Automática'], ['high', 'Alta'], ['light', 'Leve']].map(([v, l]) => (
              <button key={v} role="radio" aria-checked={settings.quality === v} onClick={() => update({ quality: v })}>{l}</button>
            ))}
          </div>
          <button className="quiet" onClick={reset}>Voltar ao padrão</button>
          {!session?.remote && hasBackup() && <button className="quiet" onClick={restoreBackup}>Recuperar meu rascunho anterior</button>}
        </section>
      </div>
    </aside>
  )
}
