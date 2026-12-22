// Lê título, artista e capa de um MP3 (etiquetas ID3v2.3/2.4).
export async function readTags(file) {
  const base = file.name.replace(/\.[^.]+$/, '')
  const [a, ...b] = base.split(' - ')
  const out = b.length ? { artist: a.trim(), title: b.join(' - ').trim() } : { artist: 'Arquivo seu', title: base }
  try {
    const head = new Uint8Array(await file.slice(0, 10).arrayBuffer())
    if (String.fromCharCode(...head.slice(0, 3)) !== 'ID3') return out
    const size = (head[6] << 21) | (head[7] << 14) | (head[8] << 7) | head[9]
    const d = new Uint8Array(await file.slice(10, 10 + Math.min(size, 12e6)).arrayBuffer())
    const v4 = head[3] === 4
    const text = (x) => new TextDecoder(['latin1', 'utf-16', 'utf-16be', 'utf-8'][x[0]] ?? 'utf-8').decode(x.slice(1)).replace(/\0+$/, '').trim()
    for (let p = 0; p + 10 < d.length && d[p]; ) {
      const id = String.fromCharCode(...d.slice(p, p + 4))
      const n = v4 ? (d[p + 4] << 21) | (d[p + 5] << 14) | (d[p + 6] << 7) | d[p + 7] : ((d[p + 4] << 24) | (d[p + 5] << 16) | (d[p + 6] << 8) | d[p + 7]) >>> 0
      const x = d.slice(p + 10, p + 10 + n)
      if (id === 'TIT2') out.title = text(x) || out.title
      if (id === 'TPE1') out.artist = text(x) || out.artist
      if (id === 'APIC') {
        let q = 1
        while (x[q]) q++
        const mime = String.fromCharCode(...x.slice(1, q)) || 'image/jpeg'
        q += 2 // fim do tipo + categoria da imagem
        if (x[0] === 1 || x[0] === 2) { while (x[q] || x[q + 1]) q += 2; q += 2 } else { while (x[q]) q++; q++ }
        out.cover = new Blob([x.slice(q)], { type: mime })
      }
      p += 10 + n
    }
  } catch { /* sem etiquetas legíveis: fica o nome do arquivo */ }
  return out
}
