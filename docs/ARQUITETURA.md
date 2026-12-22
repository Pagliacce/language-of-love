# Como funciona

## A ideia central

Não existe um modelo 3D de rosa com textura. Cada pétala é uma superfície definida por poucos números: comprimento, largura, inclinação na base e na ponta, concha e ondulação. As frases são distribuídas em linhas sobre essa superfície ainda plana, e o shader dobra cada frase para a posição 3D.

Como a pétala tem um formato fechado (botão) e um aberto (flor), basta interpolar entre os dois para a rosa desabrochar com todas as palavras acompanhando.

## Caminho dos dados

```
defaults.js / editor
   └─ lib/phrases.js   monta a lista de frases (idiomas + sua frase + nome)
       └─ lib/atlas.js desenha cada frase uma vez numa textura única
           └─ lib/rose.js   cria as partes e assenta as frases sobre elas
               └─ scene/Words.jsx   um único desenho instanciado
```

## Pastas

| Pasta | Conteúdo |
| --- | --- |
| `src/config` | padrões e roteiro |
| `src/data` | idiomas |
| `src/lib` | frases, atlas, geometria, pétalas e mensagens, exploração, relógio, qualidade, armazenamento |
| `src/shaders` | palavras, partículas e pós-processamento |
| `src/scene` | cena 3D: palavras, partículas, câmera, efeitos |
| `src/ui` | contadores, mensagem final, controles, editor |
| `src/lib/share` | formato salvo, regras do link e chamadas à API |
| `worker` | API e entrega dos links ([detalhes](COMPARTILHAMENTO.md)) |
| `migrations` | estrutura do banco D1 |
| `scripts` | geração dos idiomas e recorte das fontes |

## Decisões

- **Tempo:** toda a cena é função de `clock.t` (`src/lib/clock.js`). Por isso pausar, voltar e pular para qualquer momento é imediato.
- **Desempenho:** 22 mil frases em uma chamada de desenho, textura de 1 byte por pixel e limite de pixel ratio. Se a taxa ficar abaixo de 33 quadros por segundo, a resolução cai aos poucos.
- **Transparência:** usa `alphaToCoverage`, que suaviza as bordas sem ordenar as palavras a cada quadro.
- **Véu escuro:** entre as letras das pétalas há um preenchimento quase preto. Ele esconde parte das camadas de trás e dá leitura de volume; de perto, some.
- **Legibilidade:** vista por trás, cada frase é espelhada de volta. Fora de foco, a letra lê um nível mais borrado da textura.
- **Repetição:** ao assentar uma frase, o sorteio recusa a mesma frase num raio de nove letras.
- **Total exato:** o tamanho da letra é ajustado até render um pouco mais que a densidade pedida, e o excedente é retirado ao acaso.

## Mensagens especiais

`src/lib/petals.js` cuida delas:

1. `splitLines` quebra textos longos em até 3 linhas, de preferência depois de vírgula.
2. `assignPetals` dá uma pétala a cada mensagem. A tabela `SLOTS` espalha as 10 entre as camadas; "Redistribuir" sorteia uma pétala por faixa de camadas, então duas nunca caem na mesma.
3. `planPetals` calcula o tamanho da letra e assenta as linhas nas mesmas coordenadas `(x, s)` das outras frases, com o mesmo shader. Por isso elas curvam junto e participam da formação e da abertura.
4. `reserved` marca a faixa ocupada. `fillBlade` contorna essa faixa, e o total de frases comuns continua exato.

Elas têm uma malha própria só porque são longas: 28 segmentos em vez de 6, para dobrar sem quinas.

## Declarações nas folhas

- `layoutLeaf` (em `lib/petals.js`) mede as palavras, quebra o texto na largura da folha em cada altura e procura a maior letra em que tudo cabe. Nenhuma palavra é cortada.
- Cada linha é uma instância da mesma malha das mensagens especiais, assentada em `(x, s)`, e dobra com a folha.
- `planLeaves` cria os alvos de exploração, que entram no fim da lista `petals` com `leaf: true`.
- Folha escrita guarda só o contorno de frases (`outlineOnly`). As frases que saem dali vão para as pétalas, e o total continua 22.186.
- `messageLeaves` define quais folhas recebem texto.

## Encerramento

`ClosingMessage` escolhe a letra e grava em `lib/layout.js` a fração da tela que o texto ocupa. `fitPlant`, em `CameraRig`, calcula a distância e a altura da câmera para o contorno da planta caber no resto. A vista da rosa inteira na exploração usa o mesmo cálculo. O encerramento antigo, se nunca foi editado, é trocado pelo novo ao carregar (`lib/settings.js`).

## Exploração

- **Estado:** `src/lib/explorer.js`. `goal` vale `null` (apresentação), `'rose'` ou a posição da pétala.
- **Tempo:** `clock.t` fica parado e `clock.sceneT` avança até a rosa aberta. Ao sair, `sceneT` volta para `t`. `clock.hold` só libera a apresentação quando a câmera chega.
- **Câmera:** `petalView` calcula o ângulo pela normal da superfície e escolhe o lado em que o texto fica em pé. `CameraRig` interpola alvo, ângulo e distância, afastando-se no meio do voo.
- **Pétalas na frente:** as palavras entre a câmera e a pétala se dissolvem no shader; o resto da rosa escurece e desfoca.
- **Fundo da pétala:** `PetalSurfaces.jsx` desenha uma pele escura curva atrás das letras, só na pétala explorada. A mesma malha recebe o raio do toque; se o toque cai fora da flor, vale a pétala mais próxima.

## Zoom no ponteiro

`explorer.zoomAt(x, y, f)` lança um raio até a pétala, folha ou caule sob o ponteiro e escala a câmera em torno desse ponto, que por isso fica parado na tela. A transformação (`k` e deslocamento) é aplicada em `CameraRig` por cima de qualquer câmera, sem mexer no roteiro. Afastar reduz o deslocamento na mesma proporção, então o caminho de volta termina no enquadramento original. A distância mínima é 0,27, limite de nitidez da textura das frases.

## Música

- `lib/music/music.js` guarda o estado fora do React e da linha do tempo. A rosa só chama `music.start()` uma vez, quando fica pronta. `MusicPlayer` é montado uma vez e não recebe propriedades, então re-renderizações da cena não o alcançam.
- Há no máximo um `<audio>`, um widget do Deezer e um player do YouTube por visita, e só um toca. Trocar de música reutiliza o mesmo player (`loadVideoById`). `turn` descarta respostas de uma música que já foi trocada.
- **Spotify (padrão):** `spotify.js` usa a iFrame API oficial. O iframe carrega parado; o primeiro `click` ou `keydown` da página chama `play()`. O estado vem de `playback_update`. O player não repete: ao chegar ao fim, `restart()` é chamado. `ready` dispara a cada `loadUri`, por isso só o primeiro conta. Sem reprodução em 6 s, o status vira `manual` e o player fica à vista.
- **Pesquisa → Spotify:** `findOnSpotify` pede ao Deezer os artistas e o ISRC da faixa, consulta o ListenBrainz com variações de nome e artista e, por último, o MusicBrainz pelo ISRC.
- **Deezer (pesquisa e reserva):** `deezer.js` pesquisa por JSONP, o que dispensa chave e funciona até com o HTML aberto do disco, e toca pelo widget em um iframe. O widget ignora `autoplay=true` e mensagens de fora, mas envia `{action: 'play' | 'pause'}`; é isso que gira o disco. O fim não é avisado, então os 30 s são contados e o iframe é recarregado para o play voltar.
- **Loop dos demais:** arquivos usam `audio.loop`; no YouTube, um relógio volta ao início 0,35 s antes do fim, com `ENDED` como reserva.
- **Bloqueio de início:** áudio usa `NotAllowedError` e o YouTube, `onAutoplayBlocked`; o primeiro toque na tela libera. No Deezer, sempre falta o clique no widget (`manual`).
- **Disco:** animação CSS pausada com `animation-play-state`, que guarda o ângulo.
- **Áudio próprio com vídeo no clique:** `state.video` diz de onde sai o som. `enterVideo` carrega o vídeo no tempo do áudio, que só para quando o vídeo começa; se ele falhar, a música segue. `leaveVideo` faz o caminho inverso. `findFile` testa se o arquivo padrão existe.
- **Janela do vídeo:** visível sempre que o YouTube toca, conforme as políticas III.I.7 e III.I.9 de desenvolvedores. O nó do iframe nunca muda de lugar no DOM, porque isso o recarregaria; só o CSS muda.
- Arquivos escolhidos pelo visitante ficam no IndexedDB (`store.js`); etiquetas ID3 são lidas em `tags.js`.

## Adicionar um idioma

1. Acrescente uma linha em `scripts/make-languages.mjs` e rode `node scripts/make-languages.mjs`, ou edite o JSON direto.
2. Se o alfabeto for novo, instale numa pasta à parte os pacotes `@fontsource/noto-*` citados em `scripts/subset-fonts.py`, mais `cormorant-garamond`, `space-grotesk` e `jetbrains-mono`, e rode `python3 scripts/subset-fonts.py <pasta>`. Sem isso, o texto usa a fonte do aparelho.

## Fontes

Cormorant Garamond, Noto Serif, Noto Naskh Arabic, Space Grotesk e JetBrains Mono, todas sob a SIL Open Font License.
