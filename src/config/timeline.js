// Roteiro da apresentação, em segundos (na velocidade 1x).
export const TIME = {
  gather: 1.3, //  as palavras começam a convergir
  budEnd: 7.0, //  botão fechado e completo
  bloom: 7.8, //   as pétalas começam a abrir
  bloomEnd: 13.2,
  leaf: [14.1, 15.5, 20.3, 21.9], // close da folha: o resto da rosa apaga, espera e reacende
  quote: 37.4, //  a mensagem final aparece
  end: 53.4, //    fim (a mensagem continua na tela)
}

export const PHASES = [
  { id: 'bud', label: 'botão', at: 2.6, color: 'petal' },
  { id: 'stem', label: 'caule', at: 3.6, color: 'stem' },
  { id: 'bloom', label: 'flor', at: 8.4, color: 'petal' },
  { id: 'quote', label: 'mensagem', at: 37.4, color: 'white' },
]

// Atalhos do editor
export const SCENES = [
  { label: 'Início', t: 0 },
  { label: 'Botão', t: 7.4 },
  { label: 'Flor', t: 12.6 },
  { label: 'Folha', t: 17.6 },
  { label: 'Rosa', t: 27.5 },
  { label: 'Mensagem', t: 53.4 },
]

// Folha do close: 0 = a mais alta com declaração, 1 = a do meio, 2 = a mais baixa
export const SHOW_LEAF = 1

// Câmera: cada chave é um enquadramento. A câmera desliza entre elas sem parar.
//  target: ponto observado (x, y, z) — ou leaf: a folha do close,
//          vista de frente, com o texto em pé; fit é relativo ao tamanho dela
//  az / el: ângulo em volta da flor e altura, em graus
//  fit: [largura, altura] do mundo que precisa caber na tela
//  dof: desfoque do que está fora do foco
export const CAMERA = [
  { t: 0.0, target: [0, 0.35, 0], az: -10, el: 2, fit: [4.5, 4.6], dof: 0.25 },
  { t: 3.2, target: [0, 0.45, 0], az: -4, el: 3, fit: [3.9, 4.1], dof: 0.2 },
  { t: 7.4, target: [0, 0.72, 0], az: 12, el: 7, fit: [2.6, 2.9], dof: 0.1 },
  { t: 10.0, target: [0, 0.62, 0], az: 30, el: 24, fit: [3.3, 3.0], dof: 0.1 },
  { t: 12.6, target: [0, 0.52, 0], az: 52, el: 43, fit: [2.7, 2.5], dof: 0.35 },
  { t: 14.4, target: [0.1, -0.2, 0.1], az: 74, el: 26, fit: [3.0, 2.9], dof: 0.4 },
  { t: 16.8, leaf: true, fit: [1.22, 1.15], dof: 0.6 },
  { t: 19.8, leaf: true, fit: [1.12, 1.0], dof: 0.5 },
  { t: 21.9, target: [0, -0.95, 0], az: 128, el: -14, fit: [1.5, 1.5], dof: 0.7 },
  { t: 24.2, target: [0, -0.05, 0], az: 166, el: -30, fit: [2.0, 2.0], dof: 0.5 },
  { t: 26.6, target: [0, 0.3, 0], az: 208, el: 6, fit: [3.9, 3.5], dof: 0.15 },
  { t: 29.4, target: [0, 0.4, 0], az: 250, el: 30, fit: [3.5, 3.2], dof: 0.2 },
  { t: 32.2, target: [0, 0.35, 0], az: 284, el: 34, fit: [3.7, 3.4], dof: 0.15 },
  { t: 34.4, target: [0, -0.6, 0], az: 283, el: 28, fit: [4.2, 5.0], dof: 0.05 },
  { t: 37.6, target: [0, -1.75, 0], az: 271, el: 27, fit: [4.7, 8.1], dof: 0 },
  { t: 53.4, target: [0, -1.75, 0], az: 264, el: 26, fit: [4.65, 8.0], dof: 0 },
]
