// As 10 mensagens de exemplo gravadas nas pétalas. Também editáveis no site.
export const SPECIAL_MESSAGES = [
  'Com você, todo lugar é casa',
  'Seu riso é a minha música',
  'Eu te escolho todos os dias',
  'Você é o meu melhor acaso',
  'O tempo para quando você chega',
  'Meu verso favorito fala de você',
  'Prometo rir das suas piadas',
  'Cada caminho me leva a você',
  'Você é calma e é tempestade',
  'Para sempre começa hoje',
]
export const originalMessages = () => SPECIAL_MESSAGES.map((text) => ({ text, on: true }))

// Declarações gravadas nas três folhas de baixo do caule, de cima para baixo.
export const LEAF_TITLES = ['O que amo em você', 'Nossos sonhos e promessas', 'Minha declaração']
export const LEAF_PLACES = ['a mais alta das três', 'a do meio', 'a mais baixa']
export const LEAF_MESSAGES = [
  'Amo o jeito como você canta fora do tom, como ri antes de terminar a piada e como transforma qualquer segunda-feira em um dia bonito.',
  'Quero acordar em cidades novas, plantar um jardim na varanda e envelhecer dividindo o último pedaço do bolo com você. Que o futuro nos encontre de mãos dadas.',
  'Se eu pudesse guardar um instante, guardaria aquele primeiro olhar. Tudo o que veio depois só confirmou o que eu já sabia.',
]
export const originalLeaves = () => LEAF_MESSAGES.map((text) => ({ text, on: true }))

// Mensagem de encerramento de exemplo. Cada quebra de linha é um parágrafo.
export const CLOSING_MESSAGE = `Dizem que o amor não cabe em palavras.
Então eu juntei todas as que encontrei,
em todas as línguas que consegui aprender.
E todas elas falavam de você, {nome}.`
// Encerramento das versões anteriores: quem não o editou recebe o novo.
export const OLD_CLOSING = 'Love has no language,\nyet every language knows how to express it.'
