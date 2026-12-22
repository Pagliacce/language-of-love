import { createRoot } from 'react-dom/client'
import './fonts.css'
import './styles.css'
import App from './App.jsx'
import SharedPage from './ui/SharedPage.jsx'
import { startFresh } from './lib/settings.js'
import { slugFromPath } from './lib/share/slug.js'
import { setConsoleFunction } from 'three'

// O React Three Fiber ainda usa THREE.Clock por dentro; o aviso não afeta nada.
setConsoleFunction((type, message, ...rest) => {
  if (!String(message).includes('THREE.Clock')) console[type]?.(message, ...rest)
})

// "Create your own" chega como /?new
if (new URLSearchParams(location.search).has('new')) { startFresh(); history.replaceState(null, '', `${location.pathname}${location.hash}`) }

const slug = /^https?:$/.test(location.protocol) ? slugFromPath(location.pathname) : null
createRoot(document.getElementById('root')).render(slug ? <SharedPage slug={slug} /> : <App />)
