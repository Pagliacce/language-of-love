import * as THREE from 'three'

// Todas as frases são desenhadas UMA vez numa única textura. As 22 mil
// palavras da rosa são recortes dessa textura, então a placa de vídeo resolve
// tudo num só desenho.
const FAMILY = "'Cormorant Garamond','Love Scripts','Noto Serif','Noto Sans',serif"
const ASCENT = 1.02
const DESCENT = 0.44
const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/

// Largura de cada texto, em letras. Usada para quebrar as declarações das folhas.
export async function textMeasurer(sample) {
  await document.fonts.load(`600 48px ${FAMILY}`, sample).catch(() => {})
  const ctx = document.createElement('canvas').getContext('2d')
  ctx.font = `600 100px ${FAMILY}`
  return (t) => ctx.measureText(t).width / 100
}

export async function buildAtlas(phrases, { width = 4096, maxHeight = 4096, maxEm = 104 } = {}) {
  await Promise.allSettled(phrases.map((p) => document.fonts.load(`600 48px ${FAMILY}`, p.text)))

  const canvas = document.createElement('canvas')
  let ctx = canvas.getContext('2d')
  ctx.font = `600 100px ${FAMILY}`
  const sizes = phrases.map((p) => {
    const m = ctx.measureText(p.text)
    const l = Math.max(0, m.actualBoundingBoxLeft)
    const r = Math.max(m.width, m.actualBoundingBoxRight)
    return { left: l / 100, w: (l + r) / 100 }
  })
  const order = phrases.map((_, i) => i).sort((a, b) => sizes[b].w - sizes[a].w)

  const pack = (em) => {
    const pad = Math.ceil(em * 0.14)
    const rowH = Math.ceil(em * (ASCENT + DESCENT)) + pad
    const rows = []
    const cells = []
    for (const i of order) {
      const w = Math.ceil(sizes[i].w * em) + pad * 2
      if (w > width) return null
      let row = rows.find((r) => r.x + w <= width)
      if (!row) rows.push((row = { x: 0, y: rows.length * rowH }))
      cells[i] = { x: row.x + pad, y: row.y, w: w - pad * 2 }
      row.x += w
    }
    return { em, pad, rowH, cells, height: rows.length * rowH }
  }
  let em = maxEm
  let p = pack(em)
  while (!p || p.height > maxHeight) p = pack((em *= 0.95))

  canvas.width = width
  canvas.height = Math.min(maxHeight, Math.ceil(p.height / 256) * 256)
  ctx = canvas.getContext('2d', { alpha: false })
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#fff'
  ctx.font = `600 ${p.em}px ${FAMILY}`
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'

  const lineH = p.em * (ASCENT + DESCENT)
  const words = phrases.map((ph, i) => {
    const c = p.cells[i]
    ctx.direction = RTL.test(ph.text) ? 'rtl' : 'ltr'
    ctx.fillText(ph.text, c.x + sizes[i].left * p.em, c.y + ASCENT * p.em)
    return {
      ...ph,
      aspect: c.w / p.em, // comprimento em "em"
      uv: [c.x / canvas.width, c.y / canvas.height, c.w / canvas.width, lineH / canvas.height],
      rgb: new THREE.Color(ph.color).toArray(),
    }
  })

  const texture = new THREE.CanvasTexture(canvas)
  texture.format = THREE.RedFormat // 1 byte por pixel: 4x menos memória
  texture.flipY = false
  texture.generateMipmaps = true
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.anisotropy = 8
  texture.unpackAlignment = 1
  // libera a memória do canvas depois que a textura chega à placa de vídeo
  texture.onUpdate = () => { canvas.width = canvas.height = 1; texture.onUpdate = null }
  return { texture, words, size: [canvas.width, canvas.height], cell: ASCENT + DESCENT }
}
