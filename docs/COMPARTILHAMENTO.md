# Declarações e links compartilháveis

Qualquer visitante personaliza a rosa em `/`, toca em **Save & Share** e recebe um link próprio, como `/para-maria`. Quem abre o link vê a mesma experiência, com a personalização salva e sem edição.

## Arquitetura

Um só Worker do Cloudflare entrega o site e a API.

| Endereço | Quem responde |
| --- | --- |
| `/` e arquivos do site | arquivos de `dist`, sem passar pelo código do Worker |
| `/api/...` | `worker/api.js`, sempre em JSON |
| `/:slug` | `worker/index.js` devolve o mesmo aplicativo, que busca a declaração na API. Se ela não existe, a resposta é 404 e a página avisa |

`/Maria` e `/maria/` são redirecionados para `/maria`. As páginas de declaração pedem aos buscadores que não as indexem, mas quem tiver o link consegue abrir: não há senha.

| Arquivo | Papel |
| --- | --- |
| `src/lib/share/snapshot.js` | formato e validação da configuração, usado no site e no Worker |
| `src/lib/share/slug.js` | regras do nome do link, também usado nos dois |
| `src/lib/share/client.js` | chamadas à API e cópia para a área de transferência |
| `src/ui/Share.jsx` | janela Save & Share, tela de sucesso e edição por código |
| `src/ui/SharedPage.jsx` | carrega `/:slug`, com espera, erro e página inexistente |
| `src/ui/CreateOwn.jsx` | convite "Create your own" |

### O que é salvo

`{ v, settings, leafTitles, track }`: mensagens das pétalas (texto, ligada ou não, pétala escolhida), folhas e seus títulos, encerramento, nome, cores, brilho, densidade, velocidade e demais opções, e a música (origem, identificador, título, artista e capa).

Ao criar uma opção nova no editor, acrescente-a em `src/config/defaults.js` e confira se `cleanSettings`, em `snapshot.js`, aceita o tipo dela. Declarações antigas recebem o valor padrão da opção que faltar. Mudar o valor padrão de uma opção existente não altera links já salvos.

### Rascunho e link são coisas separadas

- O rascunho de quem cria fica no navegador, como antes. Abrir o link de outra pessoa não lê nem grava esse rascunho.
- "Create your own" abre `/` com os valores padrão. Se havia um rascunho ali, ele é guardado e o editor oferece "Recuperar meu rascunho anterior".

## Links

De 3 a 40 caracteres: letras minúsculas, números e hífens. O texto digitado é convertido ("Para Ána" vira `para-ana`). Nomes usados pelo site (`api`, `assets`, `editor` e outros, em `slug.js`) são recusados. Quem garante que não há repetição é o `UNIQUE` do banco, então dois pedidos simultâneos nunca ficam com o mesmo nome.

O link não muda depois de criado. Quem quiser outro nome cria outro link.

## Código secreto de edição

- O servidor gera 20 símbolos aleatórios (100 bits) e o mostra uma única vez, depois do primeiro salvamento.
- O banco guarda só o hash SHA-256. O código não aparece no link nem em nenhuma resposta pública.
- Para editar: `/` → Personalizar → Save & Share → "Já tenho um link e quero editar".
- **Código perdido não tem recuperação.** A declaração continua no ar, mas ninguém consegue editá-la pelo site.

## Endpoints

| Método e caminho | Função |
| --- | --- |
| `POST /api/declarations` | cria. Corpo: `slug`, `config`, `requestId`. Devolve `slug` e `editCode` |
| `GET /api/declarations/:slug` | leitura pública. Devolve `slug`, `config`, `updatedAt` |
| `POST /api/declarations/:slug/verify` | confere o código (`{ "code": "..." }`) e devolve a configuração |
| `PUT /api/declarations/:slug` | salva alterações. Cabeçalho `Authorization: Bearer CÓDIGO` |
| `GET /api/slugs/:slug` | diz se o nome está livre e sugere outros |
| `GET /api/status` | diz se o envio de áudio está ligado |
| `POST /api/audio` | envia um áudio (só com R2) |
| `GET /api/audio/:key` | toca um áudio enviado (só com R2) |

Erros vêm como `{ "error": "slug_taken", "message": "..." }`. Repetir um `POST` com o mesmo `requestId` não cria outra declaração.

**Proteções:** validação de cada campo no servidor, limite de 140 KB por declaração e 10 MB por áudio, recusa de pedidos vindos de outros sites e limites por visitante a cada minuto: 8 gravações, 10 tentativas de código e 120 leituras (`ratelimits` em `wrangler.jsonc`).

## Banco D1

| Item | Valor |
| --- | --- |
| Nome | `language-of-love` |
| ID | `edc7192b-7646-46bc-b79a-b06b2fa2119d` |
| Binding | `DB` |
| Tabela | `declarations`, definida em `migrations/0001_declarations.sql` |

| Coluna | Conteúdo |
| --- | --- |
| `id` | identificador interno |
| `slug` | nome do link, único |
| `config` | configuração em JSON |
| `code_hash` | hash do código de edição |
| `request_hash` | hash do pedido que criou, para não duplicar |
| `created_at`, `updated_at` | datas em UTC |

O ID não é segredo: sem acesso à conta ele não abre nada.

**Em outra conta:** crie um banco em Storage & databases → D1, troque o `database_id` em `wrangler.jsonc` e cole o conteúdo de `migrations/0001_declarations.sql` na aba Console do banco. Pelo terminal, o equivalente é `npx wrangler d1 migrations apply language-of-love --remote`.

**Apagar uma declaração**, no Console do banco:

```sql
DELETE FROM declarations WHERE slug = 'nome-do-link';
```

## Música e R2 (opcional)

Músicas do Spotify, do Deezer e do YouTube são salvas só pelo identificador e tocam no player oficial de cada um. Se o navegador de quem recebe impedir o início automático, a música começa no primeiro toque ou pelo botão de play.

Um arquivo escolhido em "Usar um áudio meu" existe apenas no navegador de quem o escolheu. Sem R2, a janela avisa isso antes de salvar e o link usa a música padrão. Para compartilhar esses arquivos:

1. No painel, abra R2 Object Storage e ative-o. O Cloudflare pede uma forma de pagamento, mesmo na faixa gratuita.
2. Crie um bucket chamado `language-of-love-audio`. Deixe-o privado.
3. Em `wrangler.jsonc`, tire o comentário do bloco `r2_buckets` e ponha a vírgula indicada ali.
4. Publique. O site percebe sozinho e passa a oferecer o envio.

Com isso ligado, qualquer visitante pode enviar arquivos ao seu bucket. Só envie áudio que você tem direito de usar.

## Publicar

O repositório está ligado ao Worker `language-of-love`. Cada `git push` na `main` publica sozinho.

| Configuração em Settings → Build | Valor |
| --- | --- |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Root directory | `/` |

Bindings e limites vêm de `wrangler.jsonc`; não há variáveis nem segredos a cadastrar. Mudanças na estrutura do banco não são aplicadas pelo push: rode o novo arquivo de `migrations` no Console antes de publicar.

Para publicar do próprio computador: `npx wrangler login` e depois `npm run deploy`.

## Testar no computador

No Windows, dois cliques em `testar.bat` fazem tudo e abrem o site. Pelo terminal:

```bash
npm install
npm run build
npm run dev:api
```

Abra `http://localhost:8787`. O banco é uma cópia local em `.wrangler`; nada vai para o banco real. Para desenvolver com atualização ao salvar, deixe `npm run dev:api` aberto e rode `npm run dev` em outro terminal: ele repassa `/api` para o primeiro. Links `/:slug` devem ser abertos pelo endereço 8787.

Só com `iniciar.bat` ou com o arquivo HTML único a rosa e o editor funcionam, mas Save & Share não, porque falta o servidor.
