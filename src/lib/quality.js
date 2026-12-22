// Escolhe o nível de qualidade conforme o aparelho.
export function detectTier() {
  const mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 760
  const cores = navigator.hardwareConcurrency || 4
  const mem = navigator.deviceMemory || 4
  if (mobile && (cores < 4 || mem <= 2)) return 'light'
  return mobile ? 'mobile' : 'high'
}
export const TIERS = {
  high: { dpr: 2, segments: 6, maxWords: 30000, maxParticles: 3000, atlas: 4096, em: 104, samples: 4, ambient: 320 },
  mobile: { dpr: 2, segments: 4, maxWords: 30000, maxParticles: 1500, atlas: 4096, em: 84, samples: 4, ambient: 240 },
  light: { dpr: 1.5, segments: 3, maxWords: 16000, maxParticles: 600, atlas: 2048, em: 60, samples: 4, ambient: 150 },
}
export const resolveTier = (q) => TIERS[q === 'auto' ? detectTier() : q] ?? TIERS.mobile
