import { useEffect, useRef } from 'react'
// Atualiza a interface direto no DOM a cada quadro, sem re-renderizar o React.
export function useFrameLoop(fn) {
  const ref = useRef(fn)
  ref.current = fn
  useEffect(() => {
    let id
    const loop = () => { ref.current(); id = requestAnimationFrame(loop) }
    loop()
    return () => cancelAnimationFrame(id)
  }, [])
}
