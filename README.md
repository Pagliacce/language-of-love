# Language of Love

Uma rosa 3D construída com 22.186 frases de amor em 117 idiomas. As palavras surgem espalhadas no escuro, formam um botão, o botão se abre, a câmera percorre a flor e tudo termina com uma mensagem abaixo dela.

React 19, Three.js, React Three Fiber e shaders GLSL. No ar em https://language-of-love.flowers-dev.workers.dev. Cada pessoa pode criar a sua declaração e receber um link próprio.

## Executar

Precisa do [Node.js](https://nodejs.org) 20.19 ou mais novo.

```bash
npm install
npm run dev
```

No Windows, dá para pular isso: dois cliques em `iniciar.bat` instalam o que falta e abrem o site.

Abra o endereço `Local` que aparecer no terminal (normalmente `http://localhost:5173`). Para ver no celular, conecte-o ao mesmo Wi-Fi e abra o endereço `Network`.

| Comando | Para que serve |
| --- | --- |
| `npm run dev` | desenvolvimento, atualiza ao salvar |
| `npm run build` e `npm run preview` | versão final otimizada, para medir desempenho real |
| `npm run dev:api` | site com API e banco locais, para testar Save & Share (rode `npm run build` antes) |
| `npm run build:arquivo-unico` | gera `dist-arquivo-unico/index.html`, que abre com dois cliques |

## Usar

- **Toque na tela** durante a apresentação para mostrar Pausar, Recomeçar e Personalizar. Eles somem sozinhos.
- **Arraste** para girar a rosa.
- No teclado: `espaço` pausa, `r` recomeça, `e` abre e fecha o editor.
- **Explorar pétalas** aproxima a câmera para ler as frases (veja abaixo).
- `#editor` no fim do endereço abre direto na personalização.

## Explorar pétalas

O botão fica no canto superior direito. A apresentação freia, a rosa se abre e a câmera voa até uma pétala. A sequência tem 33 paradas: as 10 pétalas com mensagens especiais, as outras 20 e as 3 folhas com declarações. Os botões dizem para onde levam ("Próxima pétala", "Próxima folha"), e os atalhos **Pétalas** e **Folhas** pulam direto para cada grupo.

| Ação | Celular | Computador |
| --- | --- | --- |
| Trocar de pétala | "Pétala anterior" e "Próxima pétala" | os botões ou `←` `→` |
| Escolher uma pétala ou folha | tocar nela | clicar nela |
| Inclinar a visão | arrastar (sem zoom) | arrastar (sem zoom) |
| Aproximar ou afastar | pinça | roda do mouse, no ponto do ponteiro |
| Ver a flor inteira sem sair | "Voltar para a rosa" | "Voltar para a rosa" |
| Voltar à apresentação | "Sair da exploração" | o botão ou `Esc` |

Ao sair, a animação continua do ponto em que estava. Se você já a tinha pausado, ela volta pausada. Durante a apresentação, dois toques numa pétala aberta também entram na exploração.

Para apresentar sem o botão, desligue "Mostrar botão Explorar pétalas" no editor. Ele ainda aparece quando você toca na tela.

## Zoom

Funciona na apresentação, na exploração e no editor.

- **Roda do mouse para frente:** aproxima do ponto que está sob o ponteiro. **Para trás:** afasta, até voltar ao enquadramento original.
- **Celular:** pinça, aproximando entre os dedos.
- **Arrastar** com o zoom ligado move a vista.
- **Tirar zoom** (botão à direita) ou `Esc` volta de uma vez.

A apresentação espera enquanto há zoom e continua do mesmo ponto quando ele é desfeito.

## Mensagens especiais

São 10 mensagens, cada uma gravada em uma pétala diferente. No editor, em "Mensagens especiais", dá para editar, ligar e desligar cada uma, ver na pétala, escolher entre todas as camadas ou só as externas, redistribuir e restaurar as originais. Os textos padrão ficam em `src/config/messages.js`.

Elas são somadas às 22.186 frases, não entram no contador.

## Folhas

O caule tem quatro folhas. As três de baixo levam uma declaração cada; a mais alta, perto da flor, continua com as frases nos idiomas, porque é a do close da animação. No editor, em "Folhas", dá para editar, ligar e desligar, ver na folha e restaurar. A letra se ajusta sozinha para o texto caber inteiro. Os textos padrão ficam em `src/config/messages.js`.

## Encerramento

A mensagem final surge parágrafo por parágrafo, no ritmo de leitura, e fica na tela até você recomeçar. Cada quebra de linha é um parágrafo. A letra se adapta à tela, e a câmera encaixa a rosa inteira no espaço acima do texto.

## Música

**A música começa sozinha no primeiro clique ou toque em qualquer lugar do site** e repete. Vem com **Life Eternal, do Ghost**, em prévia de 30 segundos do Spotify, sem login. Antes desse primeiro toque nenhum navegador permite som.

O disco de vinil no canto inferior esquerdo gira enquanto ela toca. Clicar nele abre o painel, onde a pessoa pesquisa outra música ou cola um link do Spotify; a escolhida toca na hora e fica guardada naquele navegador. Fechar o painel, explorar a flor ou chegar ao encerramento não interrompe a música.

**A barrinha do Spotify:** fica à vista enquanto a música toca, porque os termos deles não permitem esconder nem alterar o player. Dá para arrastá-la. Ela some quando a música é pausada.

**Como funciona:** a pesquisa usa a API pública do Deezer e a mesma faixa é localizada no Spotify por bases abertas (ListenBrainz e MusicBrainz). Se uma música não for encontrada, ela abre no player do Deezer, que exige um clique no play dele. Colar o link do Spotify resolve esses casos. Uso pessoal e não comercial.

**Se não começar sozinha:** alguns navegadores (Safari e iPhone, principalmente) podem exigir o toque dentro do player. Nesse caso a barrinha aparece com o botão de play.

**Trocar a música padrão:** em `src/config/music.js`, mude `spotifyId` (o código no link: `open.spotify.com/track/CÓDIGO`), `title`, `artist` e `cover`. Apague ou troque também `deezerId`, que é a reserva.

**Música inteira:** com um arquivo que você tem direito de usar, escolha "Usar um áudio meu" no painel, ou coloque-o em `public/musica` e preencha `file`. Colar um link do YouTube no campo de pesquisa também funciona, mas com a janela do vídeo à vista, como o YouTube exige, e só com o site aberto por um endereço.

## Personalizar

**Pelo site:** toque na tela e escolha Personalizar. As mudanças aparecem na hora e ficam salvas no navegador. "Apresentar" mostra tudo sem controles.

**Pelo código:**

| O que mudar | Onde |
| --- | --- |
| Valores padrão: nome, mensagens, cores, brilho, densidade, velocidade | `src/config/defaults.js` |
| Mensagens das pétalas, das folhas e do encerramento | `src/config/messages.js` |
| Música padrão | `src/config/music.js` |
| Tempos das etapas e enquadramentos da câmera | `src/config/timeline.js` |
| Idiomas, traduções, cor e distribuição de cada um | `src/data/languages.json` |
| Formato das pétalas, folhas e caule | `makeParts` em `src/lib/rose.js` |

Na mensagem final, escreva `{nome}` onde quiser o nome da pessoa.

Se você já mexeu no editor, o navegador usa o que foi salvo e não o `defaults.js`. Toque em "Voltar ao padrão" para ver os novos valores.

Cada idioma tem este formato:

```json
{"id":"pt","name":"Português","phrase":"Eu te amo","color":"#ffb8cd",
 "distribution":{"weight":1,"scale":1,"regions":["petals","center","stem","leaves"]}}
```

`weight` é a chance de a frase ser sorteada; `scale` limita frases largas demais; `regions` diz em que partes ela pode aparecer. `color` é um leve matiz nas pétalas.

Mais detalhes de funcionamento em [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md).

## Save & Share

Em Personalizar, **Save & Share** salva tudo o que foi personalizado e cria um link como `/para-maria`. Quem abre o link vê a declaração sem poder editar e, no fim, encontra o convite "Create your own". Depois do primeiro salvamento aparece um código secreto, o único jeito de editar aquele link mais tarde.

Banco de dados, API, código de edição, publicação e testes locais: [`docs/COMPARTILHAMENTO.md`](docs/COMPARTILHAMENTO.md).

## Limitações conhecidas

- Código de edição perdido não tem recuperação.
- "Usar um áudio meu" só vai junto no link se o R2 estiver ligado (desligado por padrão).
- As traduções são expressões correntes de "eu te amo", mas não passaram por revisão de falantes nativos. Alguns idiomas mudam conforme o gênero de quem fala ou de quem ouve (hindi, urdu, punjabi, marata, hebraico, árabe, amárico, hauçá). O arquivo traz uma das formas.
- Um texto digitado em alfabeto não latino e fora da lista usa a fonte do aparelho.
- Precisa de WebGL 2 (Chrome, Edge, Firefox e Safari 15 em diante).
- Em aparelhos muito simples, a rosa usa até 16 mil frases e menos partículas.
