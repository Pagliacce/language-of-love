import { useRef, useState } from 'react'
import { explorer } from '../lib/explorer.js'
import { useFrameLoop } from './useFrameLoop.js'

// Aparece só com zoom: mostra o quanto e desfaz de uma vez.
export default function ZoomPill({ onChange }) {
  const [on, setOn] = useState(false)
  const label = useRef()
  useFrameLoop(() => {
    if (explorer.zoomed !== on) { setOn(explorer.zoomed); onChange(explorer.zoomed) }
    const text = `${(1 / Math.min(1, explorer.now.k)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}×`
    if (on && label.current && label.current.textContent !== text) label.current.textContent = text
  })
  return <button className={`zoom-pill ${on ? 'on' : ''}`} inert={!on} onClick={() => explorer.resetZoom()}><span ref={label}>1×</span>Tirar zoom</button>
}
