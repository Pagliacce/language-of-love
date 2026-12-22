import { useEffect, useRef, useState } from 'react'
import { clock } from '../lib/clock.js'
import { TIME } from '../config/timeline.js'
import { useFrameLoop } from './useFrameLoop.js'
import { LEAF_TITLES } from '../config/messages.js'

const Arrow = ({ back }) => <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d={back ? 'M10 2.5 4.5 8l5.5 5.5' : 'M6 2.5 11.5 8 6 13.5'} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>

export function ExploreButton({ visible, onClick }) {
  // no encerramento, em telas estreitas, fica só o ícone para não cobrir a rosa
  const ref = useRef()
  useFrameLoop(() => ref.current?.classList.toggle('compact', clock.t > TIME.quote - 3))
  return (
    <button ref={ref} aria-label="Explorar pétalas" className={`explore-open ${visible ? 'on' : ''}`} inert={!visible} onClick={onClick}>
      <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M8 14C3.5 11.5 2.6 6.4 8 2c5.4 4.4 4.5 9.5 0 12ZM8 14V7.5" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      <span>Explorar pétalas</span>
    </button>
  )
}

// Controles do modo de exploração: cantos de cima e faixa de baixo, longe da superfície.
// A sequência é uma só: 30 pétalas e depois as 3 folhas. Os botões dizem para onde levam.
export default function Explore({ goal, petals, titles = LEAF_TITLES, onMove, onGo, onRose, onExit }) {
  const [hint, setHint] = useState(true)
  useEffect(() => { const id = setTimeout(() => setHint(false), 6000); return () => clearTimeout(id) }, [])
  const cur = typeof goal === 'number' ? petals[goal] : null
  const total = petals.length, leafCount = petals.filter((p) => p.leaf).length, petalCount = total - leafCount
  const at = (step) => petals[cur ? (goal + step + total) % total : step > 0 ? 0 : total - 1]
  return (
    <div className="explore">
      <div className="explore-top">
        <button onClick={onRose} disabled={!cur}>Voltar para a rosa</button>
        <button onClick={onExit}>Sair da exploração</button>
      </div>
      <div className="explore-bottom">
        <p aria-live="polite">
          {!cur && <span>toque em uma pétala ou folha para ler de perto</span>}
          {cur?.leaf && <em>Folha {cur.index + 1} de {leafCount} — {titles[cur.index]}</em>}
          {cur && !cur.leaf && <span>{cur.message ? `mensagem ${cur.message.index + 1} · ` : ''}pétala {goal + 1} de {petalCount}</span>}
          {cur && !cur.leaf && cur.message && <em>{cur.message.text}</em>}
          {cur && !cur.leaf && !cur.message && hint && <em>arraste para inclinar</em>}
        </p>
        <div className="kinds">
          <button aria-pressed={!!cur && !cur.leaf} onClick={() => onGo(0)}>Pétalas</button>
          <button className="leafy" aria-pressed={!!cur?.leaf} onClick={() => onGo(petalCount)}>Folhas</button>
        </div>
        <div>
          <button onClick={() => onMove(-1)}><Arrow back />{at(-1)?.leaf ? 'Folha anterior' : 'Pétala anterior'}</button>
          <button onClick={() => onMove(1)}>{at(1)?.leaf ? 'Próxima folha' : 'Próxima pétala'}<Arrow /></button>
        </div>
      </div>
    </div>
  )
}
