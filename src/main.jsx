import { createRoot } from 'react-dom/client'
import './fonts.css'
import './styles.css'
import App from './App.jsx'
import { setConsoleFunction } from 'three'

// O React Three Fiber ainda usa THREE.Clock por dentro; o aviso não afeta nada.
setConsoleFunction((type, message, ...rest) => {
  if (!String(message).includes('THREE.Clock')) console[type]?.(message, ...rest)
})

createRoot(document.getElementById('root')).render(<App />)
