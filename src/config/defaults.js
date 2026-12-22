import { CLOSING_MESSAGE, originalLeaves, originalMessages } from './messages.js'

// ─────────────────────────────────────────────────────────────
//  CONFIGURAÇÕES PADRÃO DA EXPERIÊNCIA
//  Tudo aqui também pode ser mudado pelo editor dentro do site.
// ─────────────────────────────────────────────────────────────
export const DEFAULTS = {
  // Pessoa homenageada
  name: 'meu amor',
  nameInRose: true, //   o nome aparece nas frases que formam a rosa?
  nameFrequency: 0.14, // fração das palavras que leva o nome (0 a 0.5)

  // Mensagem principal
  message: 'I love you',
  // 'languages' = 117 idiomas | 'mixed' = idiomas + sua frase | 'custom' = só a sua frase
  composition: 'languages',

  // Mensagens especiais gravadas nas pétalas (textos em messages.js)
  specials: originalMessages(),
  specialLayout: 'balanced', // 'balanced' = todas as camadas | 'outer' = pétalas externas
  specialSeed: 0, //            muda a cada "Redistribuir"; 0 = distribuição original

  // Declarações das três folhas (textos em messages.js)
  leaves: originalLeaves(),

  // Mensagem de encerramento. Escreva {nome} onde quiser o nome da pessoa.
  closing: CLOSING_MESSAGE,

  // Aparência
  petalColor: '#e8457f',
  stemColor: '#3fae74',
  leafColor: '#58c48a',
  glow: 1, //        0 a 2
  particles: 900, // 0 a 3000
  density: 22186, // quantidade de frases que formam a flor (6000 a 30000)
  speed: 1, //       0.4 a 2

  // Música (faixa padrão em music.js)
  showMusic: true, //    disco de vinil no canto
  musicAutoplay: true, // começa junto com a apresentação

  // Exibição
  showExplore: true, // botão "Explorar pétalas" sempre à vista
  showHud: true, //    contadores e etapas discretas durante a apresentação
  quality: 'auto', // 'auto' | 'high' | 'light'
}

export const LIMITS = {
  density: [6000, 30000, 200],
  particles: [0, 3000, 50],
  glow: [0, 2, 0.05],
  speed: [0.4, 2, 0.05],
  nameFrequency: [0.02, 0.5, 0.02],
}
