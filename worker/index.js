import { api } from './api.js'
import { slugFromPath } from '../src/lib/share/slug.js'

// Arquivos existentes são servidos antes de chegar aqui.
//   /api/...  API, sempre JSON
//   /:slug    declaração: o mesmo aplicativo, que busca a configuração na API
export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return api(request, env, url)
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Método não permitido', { status: 405 })

    const slug = slugFromPath(url.pathname.toLowerCase())
    if (!slug) return new Response('Página não encontrada', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } })
    // /Maria e /maria/ levam a /maria (os arquivos do site têm caminho relativo)
    if (url.pathname !== `/${slug}`) return Response.redirect(`${url.origin}/${slug}${url.search}`, 301)

    let found = true // se o banco falhar, o aplicativo abre e mostra o erro com "tentar de novo"
    try { found = !!(await env.DB.prepare('SELECT 1 FROM declarations WHERE slug = ?').bind(slug).first()) } catch (e) { console.error(e) }
    const page = await env.ASSETS.fetch(new URL('/', url))
    const headers = new Headers(page.headers)
    headers.set('cache-control', 'no-cache')
    headers.set('x-robots-tag', 'noindex') // é pessoal: fora dos buscadores
    headers.delete('etag')
    const out = new Response(page.body, { status: found ? 200 : 404, headers })
    if (!found) return out
    const meta = '<meta property="og:title" content="Alguém fez isto para você"><meta property="og:description" content="Uma declaração escrita nas pétalas de uma rosa."><meta property="og:type" content="website">'
    return new HTMLRewriter().on('head', { element: (el) => { el.append(meta, { html: true }) } }).transform(out)
  },
}
