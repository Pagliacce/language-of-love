// As 10 mensagens pessoais gravadas nas pétalas. Também editáveis no site.
export const SPECIAL_MESSAGES = [
  'Você ainda é meu lugar favorito',
  'Perdoe minhas imperfeições, minha rainha',
  'Eu amo você minha Priya',
  'Que nunca nos falte vontade de tentar',
  'Nunca vamos desistir de nós',
  'Eu escolheria você, em todas as vidas que eu viesse',
  'Você é a minha razão',
  'Você é a minha paixão',
  'Nós vamos conseguir, juntos',
  'Você é minha, e eu sou seu',
]
export const originalMessages = () => SPECIAL_MESSAGES.map((text) => ({ text, on: true }))

// Declarações gravadas nas três folhas de baixo do caule, de cima para baixo.
export const LEAF_TITLES = ['O que amo em você', 'Nossos sonhos e promessas', 'Minha declaração']
export const LEAF_PLACES = ['a mais alta das três', 'a do meio', 'a mais baixa']
export const LEAF_MESSAGES = [
  'Amo seu sorriso, sua voz, seu jeito de ser e cada pequeno detalhe que faz você ser única. Amo suas manias, suas brincadeiras e até suas imperfeições. Amo a maneira como você consegue tornar meus dias melhores simplesmente sendo você. Nunca quero que esqueça o quanto é especial para mim.',
  'Quero conhecer lugares novos, realizar sonhos e criar inúmeras lembranças ao seu lado. Prometo continuar aprendendo, melhorando e enfrentando as dificuldades junto com você. Que nunca nos falte amor, paciência e vontade de construir nosso futuro de mãos dadas.',
  'Não prometo ser perfeito, nem que todos os nossos dias serão fáceis. Mas prometo continuar tentando, aprendendo e melhorando ao seu lado. Quero que tenhamos coragem para enfrentar nossas dificuldades e nunca desistir um do outro. Em todas as vidas que eu pudesse viver, ainda desejaria encontrar você.',
]
export const originalLeaves = () => LEAF_MESSAGES.map((text) => ({ text, on: true }))

// Mensagem de encerramento. Cada quebra de linha é um parágrafo.
export const CLOSING_MESSAGE = `Talvez o universo não tenha nos aproximado por acaso.
Talvez algumas almas reconheçam umas às outras e, antes mesmo de se encontrarem, já tenham sido destinadas a se encontrar.
Infelizmente na nossa vez a proximidade veio acompanhada de inúmeros problemas e empecilhos, mas nós vamos superar e vencer quaisquer que sejam eles
Me desculpe por ser como sou, eu ainda estou aprendendo a amar...
E pretendo aprender a amar apenas você!`
// Encerramento das versões anteriores: quem não o editou recebe o novo.
export const OLD_CLOSING = 'Love has no language,\nyet every language knows how to express it.'
