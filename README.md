# Acolchões – loja (HTML + CSS + JavaScript + JSON)

Sem frameworks e sem build. Tudo que a loja mostra vem de arquivos JSON.

## Como abrir
O site lê arquivos JSON, então precisa de um servidor local (abrir o `index.html` com duplo clique não funciona):

    cd acolchoes
    python3 -m http.server 8000      # depois acesse http://localhost:8000
    # ou use a extensão "Live Server" do VS Code

## Estrutura
    index.html            casca da página (cabeçalho, navbar, áreas, rodapé)
    css/style.css         visual (cores em variáveis no topo do arquivo)
    js/app.js             rotas, home, listagens com filtros, busca, cabeçalho e rodapé
    js/catalog.js         lê os JSON; calcula preço, nome, imagem; filtros e ordenação
    js/configurator.js    "Monte sua cama" e página de produto (tamanho → modelo → opções)
    js/cama3d.js          construtor do modelo 3D da cama (compartilhado pelo produto, abertura e AR)
    js/viewer3d.js        visualizador do produto (câmera, luz, sombras, medidas, interação)
    js/abertura.js        abertura cinematográfica da home (cama sendo montada em 3D)
    js/ar.js              realidade aumentada (WebXR no Android, USDZ/Quick Look no iPhone)
    js/search.js · bot.js · logo.js   busca inteligente, assistente de respostas automáticas, logo
    tests/validar.js      validação automática
    js/account.js         conta, carrinho, checkout e links de WhatsApp
    entrar.html           página própria de login e cadastro (css/entrar.css + js/entrar.js)
    data/*.json           TODOS os dados da loja (veja abaixo)

## O que editar (sem mexer em código)
| Arquivo | Conteúdo |
|---|---|
| `data/loja.json` | nome, razão social, CNPJ, WhatsApp, e-mail, mensagens prontas, entrega grátis, Pix %, parcelas, políticas, crédito EGM |
| `data/produtos.json` | lista de produtos (tipo, tamanho, cor, colchão, blindada, tags `mais-vendido` / `lancamento`) |
| `data/precos.json` | **referência de R$ 519** (conjunto casal) e proporções de cada componente; `precosFixos` para preços reais |
| `data/promocoes.json` | promoções por tipo/tamanho (`ativa: true/false`). As atuais são EXEMPLO |
| `data/tamanhos.json` | medidas e fator de preço de cada tamanho |
| `data/opcoes.json` | tipos de produto e tamanhos compatíveis, passos, cores, estruturas, colchões e peso, textos de ajuda, alturas do 3D |
| `data/categorias.json` | categorias do menu |
| `data/imagens.json` | **imagens por URL** (várias provisórias; use `@chave` para reaproveitar) |
| `data/home.json` | banners, faixas e seções da home |
| `data/config.json` | preparação para servidor/API e gateway de pagamento |

### Como os preços funcionam
`preço = referencia.valor × proporção do componente × fator do tamanho` (arredondado em reais).
Âncoras (casal): conjunto box com colchão D28 = **R$ 519** (referência do dono) e cama box baú avulsa = **R$ 490** (preço real do banner do site atual).
Exemplo (casal): base R$ 280 · base com baú R$ 490 · colchão D28 R$ 239 · conjunto R$ 519 · conjunto baú R$ 729 · conjugada R$ 441.
Adicionais: colchão D33, blindagem, interior do baú em suede e cama auxiliar. Mudar `referencia.valor` reajusta tudo; mudar uma proporção reajusta só aquele componente.
Os valores são **estimativas** (exceto o espelho, que é real). Confira a margem de lucro antes de publicar.

### Regras de produto (confirmadas com o dono e pesquisa)
- **Casal é inteiriça**. **Queen e King são bipartidas** (duas bases; no baú a tampa é inteiriça). Controle em `tamanhos.json` (`bipartida`).
- **Cama conjugada** = colchão e base unidos em uma peça só (solteiro e casal). Em solteiro pode ter **cama auxiliar** embutida.
- **Baú**: o cliente escolhe o forro interno, **TNT** (padrão) ou **suede**. Medidas: 6 cm de pés + 35 cm de corpo = 41 cm.
- **Blindada**: chapa de eucalipto de 4 mm revestindo o box, suporta até 150 kg.

### Imagens (fotos reais por link, sem arquivos no projeto)
Tudo em `data/imagens.json`. Hoje usa as **fotos reais da própria loja** (CDN `cdn.awsli.com.br`, tamanho 800x800):
- `arquivos`: uma URL por foto principal (`bau-cinza`, `bau-bege`, `colchao`, ...). Troque a URL e todos os produtos daquela cor/tipo mudam.
- `regras`: qual foto cada tipo de produto usa (ex.: `"conjunto": "bau-{cor}"`).
- `galerias`: lista de fotos extras por chave (guardada para uso futuro; a página do produto agora mostra o 3D).
- `render-*`: as renderizações (desenho) antigas ficam guardadas, mas **não são usadas**.
- Várias fotos são **provisórias** (ex.: conjunto, base e conjugada usam a foto do baú da mesma cor; colchão usa a foto do colchão Aylla D33).

**Como pegar o link de uma foto sua:** envie a foto no painel da loja (ou em qualquer hospedagem de imagem), abra a imagem, clique com o botão direito em "Copiar endereço da imagem" e cole em `imagens.json` (ou me mande os links que eu coloco). Se uma URL falhar, aparece uma imagem neutra.

## 3D realista e abertura
O desenho da cama está em `js/cama3d.js` (um só construtor usado no produto, na abertura e no AR). Tudo é gerado no navegador, sem arquivos de modelo:
quinas arredondadas, camurça com grão e costura dupla, saia preta, **colchão matelassê com almofadas em relevo de verdade** (malha deslocada),
vivo na borda, etiquetas bordadas, travesseiros, roupa de cama (edredom, manta, almofadas), baú com pistões articulados, forro TNT/suede, blindada com placa.
Luz de estúdio (sonda de luz + luz principal com sombra), sombra de contato e **medidas desenhadas em volta da cama**; sobre o 3D aparece a ficha do modelo.
Controles: arrastar gira · + e − aproximam (Ctrl+rolagem também) · tocar na cama abre o baú/puxa a auxiliar · setas do teclado.
A **abertura da home** (`js/abertura.js`, textos em `data/home.json → abertura`) monta a cama diante do cliente (base cai, colchão desce, roupa pousa), com céu estrelado e texto animado. Respeita "reduzir movimento" e, se o 3D falhar, a home segue normal.
Cores, alturas e tecidos: `data/opcoes.json`.

## Realidade aumentada (AR) — "Ver no meu ambiente"
Câmera de verdade, sem foto de fundo. Configuração e textos em `data/ar.json`.
| Aparelho | Como funciona |
|---|---|
| **Android** (Chrome + "Google Play Services para RA") | WebXR com detecção de piso: anel-guia, "Colocar aqui", escala real 1:1, girar (arrastar ou ↺ ↻), "Mover", abrir o baú |
| **iPhone** (Safari) | O site gera um arquivo **USDZ** do próprio modelo e abre o **AR Quick Look** do iOS com escala travada em tamanho real (`#allowsContentScaling=0`) |
| **Computador** | Explica e mostra link para copiar (e QR) para abrir no celular |
**Requisitos:** o site precisa estar em **HTTPS** no celular (localhost só abre no próprio computador). Para testar: publique (Netlify, GitHub Pages, Vercel) ou use um túnel (`ngrok http 5500`).
O iPhone baixa o exportador do CDN (jsDelivr) na hora; precisa de internet.
**Qualidade máxima (opcional):** hospede arquivos `.glb` (Android) e `.usdz` (iPhone) prontos e informe em `data/ar.json → modelosHospedados` (chave = id do produto).

## Testes automáticos
`tests/validar.js` valida dados, preços, busca, assistente, produto × Monte sua cama, 3D, a lógica do AR, a exportação real do USDZ, a abertura e os estilos.
    cd tests && npm i jsdom three@0.128.0 @napi-rs/canvas && node validar.js
Não substituem o teste em aparelho real do AR (câmera e ARCore/ARKit).

## Login, carrinho e pagamento (importante)
JavaScript no navegador **não é seguro** para autenticação ou pagamento.
- `entrar.html` é a página de login/cadastro. `config.json → autenticacao.modo = "demo"`: a conta fica só neste navegador e a senha **não é salva nem verificada**. Serve para testar as telas. Há aviso visível.
- Para produção: suba um servidor, preencha `apiBaseUrl`, troque `modo` para `"api"` e implemente os endpoints de `config.json`
  (`POST /auth/login`, `/auth/register`, `/auth/logout`, `GET /me`; `POST /checkout` devolvendo `{ "urlPagamento": "..." }`).
- Pagamento: `config.pagamento.ativo = false` por padrão. Enquanto isso, "Finalizar compra" mostra um aviso (com WhatsApp apenas como atendimento, não como fim obrigatório da compra).
- **Protótipo**: o carrinho funciona sem conta (`config.json → carrinho.exigirLogin = false`). Para exigir login, mude para `true`: o site leva à `entrar.html` e volta depois. Itens escolhidos antes do login passam para a conta.
- O carrinho é salvo localmente; o ponto de sincronização com a API está marcado em `js/account.js` (`Carrinho.salvar`).

## Próximas etapas sugeridas
1. Imagens definitivas e CNPJ conferido. 2. Ajustes finos do configurador. 3. Servidor + login real + gateway de pagamento.
