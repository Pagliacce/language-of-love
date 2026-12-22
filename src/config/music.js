// ─────────────────────────────────────────────────────────────
//  MÚSICA DA APRESENTAÇÃO
// ─────────────────────────────────────────────────────────────
// Música que toca para quem abre o site. Ordem de preferência:
//  1. file:     arquivo SEU em public/musica (ex.: 'musica/faixa.mp3'), inteiro
//  2. spotifyId: prévia de 30 s do Spotify, sem login. Começa no primeiro toque
//               no site e repete. É o código do link: open.spotify.com/track/CÓDIGO
//     deezerId:  reserva, usada se o Spotify não abrir (pede um clique no play)
//  3. videoId:  YouTube, com a janela do vídeo à vista
export const DEFAULT_TRACK = {
  title: 'Life Eternal',
  artist: 'Ghost',
  cover: 'https://cdn-images.dzcdn.net/images/cover/03aec724767662a7461d5ea2a73af1d6/500x500-000000-80-0-0.jpg',
  spotifyId: '7qkKJFIYBsLEVOjgAwqTlz',
  deezerId: 505508492,
  file: '',
  videoId: '',
}
