import { normalizeSlug, slugProblem } from '../src/lib/share/slug.js'
import { isInvalid, readConfig } from '../src/lib/share/snapshot.js'

const MAX_JSON = 140_000 // bytes; uma declaração comum tem uns 4 mil
const MAX_AUDIO = 10 * 1024 * 1024

class Fail extends Error { constructor(status, code, message, extra) { super(message); Object.assign(this, { status, code, extra }) } }
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } })

export async function api(request, env, url) {
  try {
    const [, , area, name, action] = url.pathname.split('/')
    const is = (method, a, hasName, act) => request.method === method && area === a && !!name === hasName && action === act
    if (is('POST', 'declarations', false)) return await create(request, env)
    if (is('GET', 'declarations', true)) return await show(request, env, name)
    if (is('POST', 'declarations', true, 'verify')) return await verify(request, env, name)
    if (is('PUT', 'declarations', true)) return await update(request, env, name)
    if (is('GET', 'slugs', true)) return await available(request, env, name)
    if (is('GET', 'status', false)) return json({ audio: !!env.AUDIO })
    if (is('POST', 'audio', false)) return await saveAudio(request, env)
    if (is('GET', 'audio', true)) return await playAudio(request, env, name)
    throw new Fail(404, 'not_found', 'Este endereço da API não existe.')
  } catch (e) {
    if (e instanceof Fail) return json({ error: e.code, message: e.message, ...e.extra }, e.status)
    if (isInvalid(e)) return json({ error: 'invalid_config', message: `A configuração tem um valor inválido (${e.message}).` }, 400)
    console.error(e)
    return json({ error: 'server', message: 'Algo falhou do nosso lado. Tente de novo em instantes.' }, 500)
  }
}

// ── Declarações
const row = (env, slug) => env.DB.prepare('SELECT * FROM declarations WHERE slug = ?').bind(slug).first()
const missing = () => new Fail(404, 'not_found', 'Esta declaração não existe.')

async function create(request, env) {
  await guard(request, env.LIMIT_WRITE)
  const body = await readJson(request)
  const problem = slugProblem(body.slug)
  if (problem) throw new Fail(400, 'invalid_slug', problem)
  if (typeof body.requestId !== 'string' || !/^[0-9a-f-]{36}$/.test(body.requestId)) throw new Fail(400, 'invalid_request', 'Pedido incompleto. Recarregue a página e tente de novo.')
  const config = JSON.stringify(readConfig(body.config))
  const code = newCode(), hash = await sha(code), request_hash = await sha(body.requestId), now = new Date().toISOString()
  // quem decide se o nome está livre é o UNIQUE do banco, não uma consulta antes
  const made = await env.DB.prepare('INSERT INTO declarations (id, slug, config, code_hash, request_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (slug) DO NOTHING')
    .bind(crypto.randomUUID(), body.slug, config, hash, request_hash, now, now).run()
  if (made.meta.changes) return json({ slug: body.slug, editCode: code }, 201)
  // Mesmo pedido repetido (a resposta se perdeu na rede): vale o que já foi criado,
  // com um código novo, porque o anterior ninguém chegou a ver.
  const again = await env.DB.prepare('UPDATE declarations SET config = ?, code_hash = ?, updated_at = ? WHERE slug = ? AND request_hash = ?').bind(config, hash, now, body.slug, request_hash).run()
  if (again.meta.changes) return json({ slug: body.slug, editCode: code })
  throw new Fail(409, 'slug_taken', 'Este nome já está em uso.', { suggestions: await suggest(env, body.slug) })
}

async function show(request, env, slug) {
  await guard(request, env.LIMIT_READ, false)
  if (slugProblem(slug)) throw missing()
  const r = await env.DB.prepare('SELECT slug, config, updated_at FROM declarations WHERE slug = ?').bind(slug).first()
  if (!r) throw missing()
  return json({ slug: r.slug, config: JSON.parse(r.config), updatedAt: r.updated_at })
}

async function verify(request, env, slug) {
  const { code } = await readJson(request)
  const r = await authorize(request, env, slug, code)
  return json({ slug: r.slug, config: JSON.parse(r.config) })
}

async function update(request, env, slug) {
  const code = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  const body = await readJson(request)
  const r = await authorize(request, env, slug, code)
  const now = new Date().toISOString()
  await env.DB.prepare('UPDATE declarations SET config = ?, updated_at = ? WHERE id = ?').bind(JSON.stringify(readConfig(body.config)), now, r.id).run()
  return json({ slug: r.slug, updatedAt: now })
}

async function authorize(request, env, slug, code) {
  await guard(request, env.LIMIT_CODE)
  if (slugProblem(slug)) throw missing()
  const r = await row(env, slug)
  if (!r) throw missing()
  const given = new TextEncoder().encode(await sha(tidyCode(code))), kept = new TextEncoder().encode(r.code_hash)
  if (given.length !== kept.length || !crypto.subtle.timingSafeEqual(given, kept)) throw new Fail(403, 'wrong_code', 'O código não confere com este link.')
  return r
}

async function available(request, env, raw) {
  await guard(request, env.LIMIT_READ, false)
  const slug = normalizeSlug(safeDecode(raw)), problem = slugProblem(slug)
  if (problem) return json({ slug, available: false, message: problem, suggestions: [] })
  const taken = await env.DB.prepare('SELECT 1 FROM declarations WHERE slug = ?').bind(slug).first()
  return json(taken ? { slug, available: false, message: 'Este nome já está em uso.', suggestions: await suggest(env, slug) } : { slug, available: true, suggestions: [] })
}
async function suggest(env, slug) {
  const s = slug.slice(0, 30).replace(/-$/, '')
  const ideas = [`para-${s}`, `${s}-amor`, `com-amor-${s}`, `${s}-2`, `${s}-3`, `${s}-${new Date().getUTCFullYear()}`].filter((x) => !slugProblem(x))
  const { results } = await env.DB.prepare(`SELECT slug FROM declarations WHERE slug IN (${ideas.map(() => '?').join()})`).bind(...ideas).all()
  const used = new Set(results.map((r) => r.slug))
  return ideas.filter((x) => !used.has(x)).slice(0, 3)
}

// ── Áudio próprio (só com o bucket R2 ligado em wrangler.jsonc)
const sniff = (b) => {
  const s = String.fromCharCode(...b.slice(0, 12))
  if (s.startsWith('ID3') || (b[0] === 0xff && (b[1] & 0xe6) === 0xe2)) return 'audio/mpeg'
  if (b[0] === 0xff && (b[1] & 0xf6) === 0xf0) return 'audio/aac'
  if (s.slice(4, 8) === 'ftyp') return 'audio/mp4'
  if (s.startsWith('OggS')) return 'audio/ogg'
  if (s.startsWith('fLaC')) return 'audio/flac'
  if (s.startsWith('RIFF') && s.slice(8, 12) === 'WAVE') return 'audio/wav'
  return null
}
async function saveAudio(request, env) {
  if (!env.AUDIO) throw new Fail(501, 'audio_off', 'O envio de áudio próprio não está ligado neste site.')
  await guard(request, env.LIMIT_WRITE)
  const data = await readBytes(request, MAX_AUDIO, 'O áudio passa de 10 MB.')
  const type = sniff(data) // vale o conteúdo, não o que o navegador diz
  if (!type) throw new Fail(415, 'audio_type', 'Envie um áudio MP3, M4A, AAC, OGG, FLAC ou WAV.')
  const key = crypto.randomUUID()
  await env.AUDIO.put(key, data, { httpMetadata: { contentType: type } })
  return json({ audioKey: key }, 201)
}
async function playAudio(request, env, key) {
  const file = env.AUDIO && /^[0-9a-f-]{36}$/.test(key) ? await env.AUDIO.get(key, { range: request.headers }) : null
  if (!file) throw new Fail(404, 'not_found', 'Este áudio não existe.')
  const headers = new Headers({ 'content-type': file.httpMetadata.contentType, 'accept-ranges': 'bytes', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff', etag: file.httpEtag })
  const part = request.headers.has('range') && file.range // o iPhone só toca com respostas parciais
  if (!part) { headers.set('content-length', file.size); return new Response(file.body, { headers }) }
  const from = part.offset ?? file.size - (part.suffix ?? file.size), length = part.length ?? file.size - from
  headers.set('content-range', `bytes ${from}-${from + length - 1}/${file.size}`)
  headers.set('content-length', length)
  return new Response(file.body, { status: 206, headers })
}

// ── Proteções
async function guard(request, limiter, write = true) {
  const origin = request.headers.get('origin')
  if (write && origin && origin !== new URL(request.url).origin) throw new Fail(403, 'origin', 'Pedido vindo de outro site.')
  const { success } = (await limiter?.limit({ key: request.headers.get('cf-connecting-ip') ?? 'local' })) ?? { success: true }
  if (!success) throw new Fail(429, 'slow_down', 'Muitas tentativas seguidas. Espere um minuto e tente de novo.')
}
async function readBytes(request, max, message) {
  if (Number(request.headers.get('content-length')) > max) throw new Fail(413, 'too_big', message)
  const parts = []
  let size = 0
  for await (const chunk of request.body ?? []) {
    if ((size += chunk.length) > max) throw new Fail(413, 'too_big', message)
    parts.push(chunk)
  }
  const all = new Uint8Array(size)
  parts.reduce((at, p) => (all.set(p, at), at + p.length), 0)
  return all
}
async function readJson(request) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw new Fail(415, 'not_json', 'Envie os dados em JSON.')
  const data = await readBytes(request, MAX_JSON, 'A declaração passou do tamanho permitido.')
  let body
  try { body = JSON.parse(new TextDecoder().decode(data)) } catch { /* cai no erro abaixo */ }
  if (!body || typeof body !== 'object') throw new Fail(400, 'invalid_json', 'Os dados chegaram incompletos. Tente de novo.')
  return body
}
const safeDecode = (s) => { try { return decodeURIComponent(s) } catch { return '' } }

// ── Código de edição: 20 símbolos sem letras parecidas, 100 bits aleatórios.
// Com essa entropia, SHA-256 basta; não é uma senha escolhida por gente.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const newCode = () => [...crypto.getRandomValues(new Uint8Array(20))].map((b) => ALPHABET[b & 31]).join('').replace(/.{5}(?=.)/g, '$&-')
const tidyCode = (c) => String(c ?? '').slice(0, 60).toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1').replace(/.{5}(?=.)/g, '$&-')
async function sha(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
