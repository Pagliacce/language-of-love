import { useRef } from 'react'
import { clock } from '../lib/clock.js'
import { TIME } from '../config/timeline.js'
import { useFrameLoop } from './useFrameLoop.js'

// Convite discreto abaixo da mensagem final. Leva ao site principal, sem levar
// nada desta declaração.
export default function CreateOwn({ hidden }) {
  const ref = useRef()
  useFrameLoop(() => {
    const on = !hidden && clock.t > TIME.end - 3
    ref.current.classList.toggle('on', on)
    ref.current.inert = !on
  })
  return <a className="create-own" ref={ref} href="/?new#editor">Create your own</a>
}
