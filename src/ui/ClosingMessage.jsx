import { useLayoutEffect, useRef } from 'react'
import { clock } from '../lib/clock.js'
import { layout } from '../lib/layout.js'
import { TIME } from '../config/timeline.js'
import { closingText } from '../lib/phrases.js'
import { useFrameLoop } from './useFrameLoop.js'

const FADE = 1.45 // segundos que cada parágrafo leva para surgir
const PAUSE = 0.21 // respiro entre parágrafos
const REST = 3.6 //   tempo final com tudo na tela

export default function ClosingMessage({ settings }) {
  const ref = useRef()
  const text = closingText(settings)
  const lines = text.split('\n')

  // Maior letra que mantém o texto em até ~42% da altura; a câmera recebe a
  // medida e encaixa a rosa inteira no espaço que sobra.
  useLayoutEffect(() => {
    const el = ref.current, stage = el.parentElement
    const fit = () => {
      const H = stage.clientHeight, W = stage.clientWidth
      if (!H) return
      const wide = W > H
      const max = Math.min(34, Math.max(20, Math.min(W * 0.058, H * 0.04)))
      const min = H < 420 ? 8 : W < 340 ? 13 : 14.5
      const limit = H * (H < 420 ? 0.46 : wide ? 0.36 : 0.42)
      let size = max
      el.style.fontSize = `${size}px`
      while (size > min && el.offsetHeight > limit) el.style.fontSize = `${(size = Math.max(min, size - 0.5))}px`
      const bottom = stage.getBoundingClientRect().bottom - el.getBoundingClientRect().bottom
      layout.closing = Math.min(0.6, (el.offsetHeight + bottom + 10) / H)
    }
    fit()
    document.fonts.ready.then(fit)
    const ro = new ResizeObserver(fit)
    ro.observe(stage)
    return () => ro.disconnect()
  }, [text])

  // Cada parágrafo espera o tempo de leitura do anterior.
  const total = Math.max(1, text.length)
  const pace = Math.min(0.0216, (TIME.end - TIME.quote - FADE - REST) / total)
  let read = 0
  const starts = lines.map((l) => { const s = TIME.quote + read; read += l.length * pace + PAUSE; return s })

  useFrameLoop(() => {
    if (!ref.current) return
    ;[...ref.current.children].forEach((el, i) => {
      const k = Math.min(1, Math.max(0, (clock.t - starts[i]) / FADE))
      const e = k * k * (3 - 2 * k)
      el.style.opacity = e
      el.style.transform = `translateY(${(1 - e) * 10}px)`
      el.style.filter = e < 1 ? `blur(${(1 - e) * 5}px)` : 'none'
    })
  })
  return <p className="closing" ref={ref}>{lines.map((l, i) => <span key={i} style={{ opacity: 0 }}>{l || '\u00a0'}</span>)}</p>
}
