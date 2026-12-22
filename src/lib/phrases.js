import LANGUAGES from '../data/languages.json'
import { messageLeaves } from './rose.js'
import { assignPetals, layoutLeaf, splitLines } from './petals.js'

export { LANGUAGES }

// Idiomas em que "frase, Nome" funciona com naturalidade.
const NAME_FRIENDLY = ['en', 'pt', 'es', 'fr', 'it', 'de', 'nl', 'ca', 'gl', 'ro', 'pl', 'sv', 'la']
const ALL = ['petals', 'center', 'stem', 'leaves']
const clean = (s) => s.replace(/\s+/g, ' ').trim().slice(0, 60)

// Monta a lista de frases usadas na rosa a partir das configurações.
export function buildPhrases({ name, nameInRose, nameFrequency, message, composition }) {
  const msg = clean(message) || 'I love you'
  const person = clean(name)
  const list = []
  const langs = composition === 'custom' ? [] : LANGUAGES
  for (const l of langs) {
    list.push({ text: l.id === 'en' && composition === 'languages' ? msg : l.phrase, lang: l.id, langName: l.name, color: l.color, ...l.distribution })
  }
  const total = () => list.reduce((s, p) => s + p.weight, 0)
  if (composition === 'custom') list.push({ text: msg, lang: 'custom', color: '#ff8fb8', weight: 1, scale: 1, regions: ALL })
  if (composition === 'mixed') list.push({ text: msg, lang: 'custom', color: '#ffd3df', weight: total() * 0.45, scale: 1, regions: ALL })

  if (nameInRose && person) {
    const named = [{ text: person, w: 1.4 }, { text: `${msg}, ${person}`, w: 2.4 }]
    if (composition !== 'custom') for (const l of LANGUAGES) if (NAME_FRIENDLY.includes(l.id) && l.id !== 'en') named.push({ text: `${l.phrase}, ${person}`, w: 0.5 })
    const sum = named.reduce((s, n) => s + n.w, 0)
    const f = Math.min(0.6, Math.max(0, nameFrequency))
    const budget = (total() * f) / (1 - f)
    for (const n of named) list.push({ text: n.text, lang: 'name', color: '#ffe3ea', weight: (n.w / sum) * budget, scale: 1, regions: ALL })
  }
  return list
}

// As mensagens especiais entram na mesma textura, uma linha por recorte.
export function buildSpecials({ specials, specialLayout, specialSeed }) {
  const slots = assignPetals(specials.length, specialLayout, specialSeed)
  return specials.flatMap((m, index) => (m.on ? splitLines(m.text) : []).map((text, line) => ({
    text, lang: 'special', color: '#ffd9e4', weight: 0, scale: 1, regions: [],
    special: { index, line, petal: slots[index], text: m.text.trim() },
  })))
}

// As declarações das folhas, já quebradas em linhas.
export function buildLeaves({ leaves }, measure) {
  return messageLeaves().flatMap(({ p, part }, leaf) => {
    const m = leaves[leaf]
    if (!m?.on) return []
    return layoutLeaf(p, part, m.text, measure).map(({ text, s, em }, line) => ({
      text, lang: 'special', color: '#dcffe9', weight: 0, scale: 1, regions: [], special: { leaf, line, s, em },
    }))
  })
}

export const closingText = ({ closing, name }) => closing.replace(/\{nome\}/gi, name.trim())
