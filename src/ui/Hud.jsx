import { useRef } from 'react'
import { clock } from '../lib/clock.js'
import { PHASES, TIME } from '../config/timeline.js'
import { LANGUAGES } from '../lib/phrases.js'
import { useFrameLoop } from './useFrameLoop.js'

const nf = new Intl.NumberFormat('pt-BR')
const put = (el, text) => { if (el && el.textContent !== text) el.textContent = text }

// Identificação, contadores e etapas: a leitura discreta em volta da rosa.
export default function Hud({ visible, name, ready }) {
  const root = useRef(), count = useRef(), total = useRef(), langs = useRef(), langTotal = useRef(), bar = useRef(), ticker = useRef(), phases = useRef([])
  useFrameLoop(() => {
    if (!visible || !root.current) return
    const t = clock.t
    put(count.current, nf.format(ready ? clock.count() : 0))
    put(total.current, nf.format(clock.settled.length))
    put(langs.current, String(Math.round(clock.langCount * Math.min(1, t / 2.6))))
    put(langTotal.current, String(clock.langCount))
    bar.current.style.transform = `scaleX(${t / TIME.end})`
    phases.current.forEach((el, i) => el?.classList.toggle('on', t >= PHASES[i].at))
    // idioma do momento, enquanto a rosa se forma
    const l = LANGUAGES[Math.floor(t / 0.34) % LANGUAGES.length]
    const on = clock.langCount > 1 && t > 0.8 && t < 12.5
    ticker.current.classList.toggle('on', on)
    if (on) { put(ticker.current.firstChild, l.name); put(ticker.current.lastChild, l.phrase) }
    root.current.classList.toggle('quiet', t > TIME.quote - 2)
  })
  if (!visible) return null
  return (
    <div className="hud" ref={root} aria-hidden="true">
      <header><b>Language of Love</b>{name.trim() && <span>para {name.trim()}</span>}</header>
      <dl>
        <dt>frases</dt><dd><strong ref={count}>0</strong><small>/ <span ref={total}>0</span></small></dd>
        <dt>idiomas</dt><dd><strong ref={langs}>0</strong><small>/ <span ref={langTotal}>0</span></small></dd>
      </dl>
      <p className="ticker" ref={ticker}><span /><em /></p>
      <footer>
        <div className="bar"><i ref={bar} /></div>
        <ol>{PHASES.map((p, i) => <li key={p.id} data-c={p.color} ref={(el) => { phases.current[i] = el }}>{p.label}</li>)}</ol>
      </footer>
    </div>
  )
}
