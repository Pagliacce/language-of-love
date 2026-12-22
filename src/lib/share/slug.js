// Regras do endereço personalizado. O mesmo arquivo vale no site e no Worker.
export const SLUG_MIN = 3
export const SLUG_MAX = 40
const VALID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const RESERVED = new Set(['api', 'assets', 'musica', 'editor', 'edit', 'editar', 'settings', 'config', 'admin', 'login', 'logout', 'conta', 'account', 'new', 'novo', 'nova', 'create', 'criar', 'share', 'save', 'salvar', 'preview', 'index', 'home', 'static', 'public', 'favicon', 'robots', 'sitemap', 'manifest', 'www', 'about', 'sobre', 'help', 'ajuda', 'terms', 'termos', 'privacy', 'privacidade', 'null', 'undefined', 'cdn-cgi'])

// "Para Ána Júlia" -> "para-ana-julia". typing: conserva o hífen do fim enquanto se digita.
export function normalizeSlug(text, typing = false) {
  const s = String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[\s_.]+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-{2,}/g, '-').replace(/^-/, '').slice(0, SLUG_MAX)
  return typing ? s : s.replace(/-$/, '')
}
// null = pode usar; senão, o motivo em português
export function slugProblem(slug) {
  if (typeof slug !== 'string' || !slug) return 'Escolha um nome para o link.'
  if (slug.length < SLUG_MIN) return `Use pelo menos ${SLUG_MIN} caracteres.`
  if (slug.length > SLUG_MAX) return `Use no máximo ${SLUG_MAX} caracteres.`
  if (!VALID.test(slug)) return 'Use só letras minúsculas, números e hífens.'
  if (RESERVED.has(slug)) return 'Este nome é reservado pelo site. Escolha outro.'
  return null
}
// caminho da página -> slug, ou null se não for um link de declaração
export function slugFromPath(path) {
  const s = path.replace(/^\/|\/$/g, '')
  return s && s.length <= SLUG_MAX && VALID.test(s) && !RESERVED.has(s) ? s : null
}
