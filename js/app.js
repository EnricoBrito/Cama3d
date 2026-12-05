/* app.js
   Ponto de entrada: carrega os JSON, desenha cabeçalho/navbar/rodapé, home, listagens, busca, assistente e rotas.
   Rotas (hash): #/  ·  #/c/<id>  ·  #/t/<tamanho>  ·  #/produto/<id>  ·  #/monte[/<id>]  ·  #/busca/<termo>
   Página do PRODUTO = modelo pronto (sem etapas). Página MONTE SUA CAMA = o passo a passo de personalização. */
import { carregarDados, DB, BRL, getCategoria, getTamanho, todosProdutos, filtrar, ordenar, menorPreco, urlImagem, imagemGrande } from './catalog.js';
import { criarConfigurador } from './configurator.js';
import { iniciarConta, linkZap } from './account.js';
import { logoHTML } from './logo.js';
import { iniciarBusca, pesquisar } from './search.js';
import { iniciarBot } from './bot.js';
import { aberturaHTML, iniciarAbertura } from './abertura.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
window.__fb = 'data:image/svg+xml,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 150'><rect width='200' height='150' fill='#eef3ee'/><path d='M40 95V65a8 8 0 0 1 8-8h104a8 8 0 0 1 8 8v30M32 95h136M44 95v14M156 95v14' stroke='#15803d' stroke-width='6' fill='none' stroke-linecap='round'/></svg>");

const ICO = {
  pix: '<svg viewBox="0 0 24 24"><path d="M12 3l9 9-9 9-9-9z"/><path d="M8.500 12l3.500-3.500 3.500 3.500-3.500 3.500z"/></svg>',
  entrega: '<svg viewBox="0 0 24 24"><path d="M2 6h11v10H2zM13 9h4l3 3v4h-7z"/><circle cx="6.500" cy="17.500" r="2"/><circle cx="16.500" cy="17.500" r="2"/></svg>',
  cartao: '<svg viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h5"/></svg>',
  fabrica: '<svg viewBox="0 0 24 24"><path d="M3 21V10l6 4V10l6 4V6h6v15z"/></svg>',
  user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 4-7 8-7s8 2 8 7"/></svg>',
  fone: '<svg viewBox="0 0 24 24"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="2" y="13" width="4" height="6" rx="1.500"/><rect x="18" y="13" width="4" height="6" rx="1.500"/></svg>',
  cart: '<svg viewBox="0 0 24 24"><path d="M2 3h3l3 12h11l2-8H7"/><circle cx="10" cy="20" r="1.600"/><circle cx="18" cy="20" r="1.600"/></svg>',
  lupa: '<svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="M16 16l6 6"/></svg>',
  cama: '<svg viewBox="0 0 24 24"><path d="M3 18v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6M3 18h18M5 18v3M19 18v3M7 10V8h10v2"/></svg>',
  casa: '<svg viewBox="0 0 24 24"><path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/></svg>',
  grade: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.500"/><rect x="14" y="3" width="7" height="7" rx="1.500"/><rect x="3" y="14" width="7" height="7" rx="1.500"/><rect x="14" y="14" width="7" height="7" rx="1.500"/></svg>',
  chat: '<svg viewBox="0 0 24 24"><path d="M4 5h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-5 4v-4H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/></svg>'
};

/* ---------- Pedaços de HTML reutilizáveis ---------- */
function img(url, alt, grande) {
  const g = grande ? imagemGrande(url) : url;
  return `<img src="${esc(g)}" ${grande && g !== url ? `data-peq="${esc(url)}"` : ''} alt="${esc(alt)}" loading="lazy" onerror="if(this.dataset.peq&&this.src!==this.dataset.peq){this.src=this.dataset.peq}else{this.onerror=null;this.src=window.__fb}">`;
}
function cardProduto(p) {
  const c = p.calc;
  return `<a class="cp" href="#/produto/${p.id}"><div class="cp-img">${img(p.imagemUrl, p.nome)}${c.promo ? `<span class="tag">-${c.promo.percentual}%</span>` : ''}</div>
   <div class="cp-b"><div class="cp-info"><h3>${esc(p.nome)}</h3>${c.de ? `<s>${BRL(c.de)}</s>` : ''}<strong>${BRL(c.total)}</strong><small>${BRL(c.pix)} no Pix · ${c.parcelas}x de ${BRL(c.parcela)}</small>
   ${DB.loja.entrega.gratis ? `<small class="gratis">${esc(DB.loja.entrega.titulo)}</small>` : ''}</div><span class="cp-cta">Ver modelo</span></div></a>`;
}
function tileCategoria(id) {
  const c = getCategoria(id), n = filtrar(todosProdutos(), { categoria: id }).length;
  return `<a class="tile" href="#/c/${id}">${img(urlImagem(c.imagem), c.nome)}<div><b>${esc(c.nome)}</b><small>${n} ${n === 1 ? 'produto' : 'produtos'}</small></div></a>`;
}

/* ---------- Estrutura fixa: cabeçalho, navbar, abas do celular, rodapé ---------- */
function desenharEstrutura() {
  const L = DB.loja, dev = L.desenvolvidoPor, c = L.contato;
  $('#hdr').innerHTML = `<div class="w hdr-in"><a class="logo" href="#/" aria-label="${esc(L.marca)} - início">${logoHTML('h', true, L.marca, L.slogan || '')}</a>
   <form class="busca" id="formBusca" role="search"><span class="busca-i">${ICO.lupa}</span><input id="q" type="search" placeholder="Buscar: cama baú casal, colchão D33, conjunto queen…" autocomplete="off" aria-label="Buscar produtos"><kbd class="busca-k" aria-hidden="true">/</kbd><button class="busca-b">Buscar</button><div id="res" class="res" hidden></div></form>
   <div class="acoes"><a class="ac conta" id="btnConta" href="entrar.html">${ICO.user}<span><b>Entrar</b><small>ou cadastre-se</small></span></a><a class="ac" id="btnSuporte" href="${linkZap('suporte')}" target="_blank" rel="noopener">${ICO.fone}<span>Suporte</span></a>
   <button class="ac" id="btnCarrinho" aria-label="Carrinho">${ICO.cart}<i id="qtdCarrinho" class="qtd-car" hidden>0</i><span>Carrinho</span></button></div></div>`;
  $('#nav').innerHTML = `<div class="w nav-in">${DB.categorias.map(k => `<a href="#/c/${k.id}" data-nav="c/${k.id}">${esc(k.nome)}</a>`).join('')}<a href="#/c/promocoes" data-nav="c/promocoes" class="promo">Promoções</a><a href="#/monte" data-nav="monte" class="monte">${ICO.cama}Monte sua cama</a></div>`;
  $('#rodape').innerHTML = `<div class="w rod-in"><div class="rod-marca">${logoHTML('f', true, L.marca, L.slogan || '')}<p>Fábrica de camas box e colchões, desde 2012, em São Paulo.</p><a class="rod-ig" href="${esc(c.instagram)}" target="_blank" rel="noopener">Instagram @acolchoesfabricaa</a></div>
   <div><h4>Categorias</h4><ul>${DB.categorias.map(k => `<li><a href="#/c/${k.id}">${esc(k.nome)}</a></li>`).join('')}<li><a href="#/c/promocoes">Promoções</a></li></ul></div>
   <div><h4>Atendimento</h4><ul><li><a href="${linkZap('contato')}" target="_blank" rel="noopener">WhatsApp ${esc(c.telefone)}</a></li><li>${esc(c.email)}</li><li><a href="${linkZap('suporte')}" target="_blank" rel="noopener">Suporte</a></li></ul></div>
   <div><h4>Políticas</h4><ul>${L.politicas.map(x => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.nome)}</a></li>`).join('')}</ul></div></div>
   <div class="w rod-leg"><span>© ${L.ano} ${esc(L.razaoSocial)}. Todos os direitos reservados.${L.cnpj ? ' CNPJ ' + esc(L.cnpj) + '.' : ''}</span><a href="#" data-topo class="rod-topo">Voltar ao topo ↑</a><span>Site desenvolvido pela <a href="${esc(dev.url)}" target="_blank" rel="noopener">${esc(dev.nome)}</a></span></div>`;
  $('#zapFab').href = linkZap('contato');
  /* abas do celular + folha de categorias */
  const tb = document.createElement('nav'); tb.className = 'tabbar'; tb.id = 'tabbar'; tb.setAttribute('aria-label', 'Atalhos');
  tb.innerHTML = `<a href="#/" data-tab="home">${ICO.casa}<span>Início</span></a><button id="tabCats">${ICO.grade}<span>Categorias</span></button><button id="tabBusca">${ICO.lupa}<span>Buscar</span></button><button id="tabCart">${ICO.cart}<i class="qtd-car" hidden>0</i><span>Carrinho</span></button><button id="tabAjuda">${ICO.chat}<span>Ajuda</span></button>`;
  document.body.appendChild(tb);
  const dc = document.createElement('dialog'); dc.id = 'dlgCats'; dc.className = 'folha';
  dc.innerHTML = `<div class="dlg-in"><button class="x" data-fechar aria-label="Fechar">×</button><h3>Categorias</h3><div class="folha-g">${DB.categorias.map(k => `<a href="#/c/${k.id}" data-fechar>${esc(k.nome)}</a>`).join('')}<a href="#/c/promocoes" data-fechar>Promoções</a><a href="#/monte" data-fechar class="mt">Monte sua cama</a></div><h4>Pelo tamanho</h4><div class="folha-t">${DB.tamanhos.map(z => `<a href="#/t/${z.id}" data-fechar>${esc(z.nome)}</a>`).join('')}</div></div>`;
  document.body.appendChild(dc);
  dc.addEventListener('click', e => { if (e.target.closest('[data-fechar]') && dc.close) dc.close(); });
}

/* ---------- Home ---------- */
function heroHTML() {
  const B = DB.home.banners;
  return `<section class="w hero" aria-roledescription="carousel" aria-label="Destaques"><div class="hero-in">${B.map((b, i) => {
    const ap = b.aPartirDeCategoria ? menorPreco(b.aPartirDeCategoria) : null;
    return `<article class="slide ${i ? '' : 'on'}" aria-roledescription="slide" aria-label="${i + 1} de ${B.length}"><div class="slide-t"><span class="slide-n">${i + 1} / ${B.length}</span><h2>${esc(b.titulo)}</h2><p>${esc(b.subtitulo)}</p>${ap ? `<div class="ap">a partir de <b>${BRL(ap)}</b></div>` : ''}<a class="btn claro" href="${esc(b.link)}">${esc(b.botao)}</a></div><div class="slide-i">${img(urlImagem(b.imagem), b.titulo, true)}</div></article>`;
  }).join('')}<button class="hero-seta ant" aria-label="Banner anterior"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><button class="hero-seta prox" aria-label="Próximo banner"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button><div class="pts">${B.map((_, i) => `<button aria-label="Banner ${i + 1}" aria-current="${!i}"></button>`).join('')}</div></div></section>`;
}
function tamanhosHTML() {
  return `<section class="w sec tam-sec"><div class="sec-h"><h2>${esc(DB.home.tamanhosTitulo || 'Escolha pelo tamanho')}</h2></div><div class="tam-chips">${DB.tamanhos.map(t => {
    const w = Math.round(22 + (t.largura - 88) / (193 - 88) * 26);
    return `<a class="tam" href="#/t/${t.id}"><svg viewBox="0 0 60 36" aria-hidden="true"><rect x="${(60 - w) / 2}" y="12" width="${w}" height="14" rx="4"/><rect x="${(60 - w) / 2 + 3}" y="7" width="${Math.round(w * 0.34)}" height="8" rx="3.500" class="tp"/><rect x="${(60 - w) / 2 + 2}" y="26" width="3" height="5" rx="1.500"/><rect x="${(60 + w) / 2 - 5}" y="26" width="3" height="5" rx="1.500"/></svg><b>${esc(t.nome)}</b><small>${t.largura} × ${t.comprimento} cm</small></a>`;
  }).join('')}</div></section>`;
}
function homeHTML() {
  const H = DB.home;
  const beneficios = `<div class="w beneficios">${DB.loja.beneficios.map(b => `<div>${ICO[b.icone] || ''}<span>${esc(b.titulo)}</span></div>`).join('')}</div>`;
  const faixas = `<section class="w faixas">${H.faixas.map(f => `<a class="faixa" href="${esc(f.link)}"><div><b>${esc(f.titulo)}</b><span>${esc(f.texto)}</span></div>${img(urlImagem(f.imagem), f.titulo)}</a>`).join('')}</section>`;
  const secoes = H.secoes.map(s => {
    if (s.estilo === 'categorias') return `<section class="w sec"><div class="sec-h"><h2>${esc(s.titulo)}</h2></div><div class="tiles">${s.categorias.map(tileCategoria).join('')}</div></section>`;
    const l = filtrar(todosProdutos(), s.filtro).slice(0, s.limite || 4);
    return l.length ? `<section class="w sec" id="s-${s.id}"><div class="sec-h"><h2>${esc(s.titulo)}</h2><a href="#/c/${s.id}">Ver todos →</a></div><div class="grade">${l.map(cardProduto).join('')}</div></section>` : '';
  }).join('');
  return aberturaHTML() + `<div class="destaques-t w"><h2>Destaques</h2></div>` + heroHTML() + beneficios + tamanhosHTML() + faixas + secoes;
}
let tHero;
function ligarHero() {
  const slides = [...document.querySelectorAll('.slide')], pts = [...document.querySelectorAll('.pts button')], area = $('.hero-in'); let i = 0;
  const ir = n => { i = (n + slides.length) % slides.length; slides.forEach((s, k) => s.classList.toggle('on', k === i)); pts.forEach((p, k) => p.setAttribute('aria-current', k === i)); };
  const reduz = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
  function play() { clearInterval(tHero); if (!reduz && slides.length > 1) tHero = setInterval(() => { if (!document.querySelector('.hero:hover') && !document.querySelector('.hero:focus-within')) ir(i + 1); }, 7000); }
  pts.forEach((p, k) => p.addEventListener('click', () => { ir(k); play(); }));
  $('.hero-seta.ant').addEventListener('click', () => { ir(i - 1); play(); }); $('.hero-seta.prox').addEventListener('click', () => { ir(i + 1); play(); });
  area.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') { ir(i - 1); play(); } else if (e.key === 'ArrowRight') { ir(i + 1); play(); } });
  let x0 = null; area.addEventListener('pointerdown', e => { x0 = e.clientX; }); area.addEventListener('pointerup', e => { if (x0 != null && Math.abs(e.clientX - x0) > 50) { ir(i + (e.clientX < x0 ? 1 : -1)); play(); } x0 = null; });
  play();
}

/* ---------- Listagem com filtros ---------- */
function listaHTML(titulo, descricao, base, extra = '') {
  const tams = DB.tamanhos.filter(t => base.some(p => p.tamanho === t.id)), tipos = [...new Set(base.map(p => p.tipo))];
  const chips = (nome, itens) => itens.length > 1 ? `<div class="filtro"><span>${nome}</span>${itens.map(i => `<button data-f="${i.k}" data-v="${i.v}" aria-pressed="false">${esc(i.n)}</button>`).join('')}</div>` : '';
  const tNomes = Object.fromEntries(DB.opcoes.tipos.map(t => [t.id, t.nome]));
  return `<div class="w"><nav class="mig"><a href="#/">Início</a> › <span>${esc(titulo)}</span></nav><div class="lista-h"><div><h1>${esc(titulo)}</h1>${descricao ? `<p>${esc(descricao)}</p>` : ''}</div><label class="ord">Ordenar<select id="ord"><option value="">Destaques</option><option value="menor">Menor preço</option><option value="maior">Maior preço</option><option value="nome">Nome</option></select></label></div>
   ${extra}<div class="filtros">${chips('Tamanho', tams.map(t => ({ k: 'tamanho', v: t.id, n: t.nome })))}${chips('Tipo', tipos.map(t => ({ k: 'tipo', v: t, n: tNomes[t] })))}</div><p class="cont" id="cont"></p><div class="grade" id="grade"></div></div>`;
}
function viewLista(id, q, tam) {
  let base, titulo, desc = '', extra = '';
  if (q != null) {
    const r = pesquisar(q); base = r.produtos; titulo = `Resultados para “${q}”`;
    if (r.parcial && base.length) desc = 'Não achamos exatamente isso. Veja modelos parecidos.';
    if (!base.length) extra = `<div class="vazio-busca"><p>Não encontramos “${esc(q)}”. Tente uma destas:</p><div class="bsq-chips">${DB.busca.populares.map(p => `<a class="chip" href="#/busca/${encodeURIComponent(p)}">${esc(p)}</a>`).join('')}</div></div>`;
  } else if (tam) {
    const z = getTamanho(tam); if (!z) return naoEncontrado();
    base = filtrar(todosProdutos(), { tamanho: tam }); titulo = `Tamanho ${z.nome}`; desc = `${z.largura} × ${z.comprimento} cm. Todos os modelos disponíveis neste tamanho.`;
    extra = `<a class="btn ghost mt-monte" href="#/monte">Montar uma cama ${esc(z.nome)} do meu jeito</a>`;
  } else if (id === 'promocoes' || DB.home.secoes.find(s => s.id === id && s.filtro)) {
    const s = DB.home.secoes.find(x => x.id === id); base = filtrar(todosProdutos(), s.filtro); titulo = s.titulo; const c = getCategoria(id); desc = c ? c.descricao : '';
  } else if (getCategoria(id)) { const c = getCategoria(id); base = filtrar(todosProdutos(), { categoria: id }); titulo = c.nome; desc = c.descricao; }
  else return naoEncontrado();
  $('#vLoja').innerHTML = listaHTML(titulo, desc, base, extra);
  const est = { tamanho: '', tipo: '', ordem: '' };
  const pintar = () => {
    let l = filtrar(base, { tamanho: est.tamanho, tipo: est.tipo }); if (est.ordem) l = ordenar(l, est.ordem);
    $('#grade').innerHTML = l.length ? l.map(cardProduto).join('') : '<p class="vazio">Nenhum produto com esses filtros.</p>';
    $('#cont').textContent = `${l.length} ${l.length === 1 ? 'produto' : 'produtos'}`;
    document.querySelectorAll('[data-f]').forEach(b => b.setAttribute('aria-pressed', est[b.dataset.f] === b.dataset.v));
  };
  $('#vLoja').onclick = e => { const b = e.target.closest('[data-f]'); if (b) { est[b.dataset.f] = est[b.dataset.f] === b.dataset.v ? '' : b.dataset.v; pintar(); } };
  $('#ord').onchange = e => { est.ordem = e.target.value; pintar(); };
  pintar(); document.title = titulo + ' | ' + DB.loja.marca;
}
function naoEncontrado() { $('#vLoja').innerHTML = '<div class="w vazio"><h1>Página não encontrada</h1><p><a href="#/">Voltar para a loja</a></p></div>'; }

/* ---------- Rotas ---------- */
let configurador = null, conta = null, bot = null, abertura = null;
function rota() {
  const partes = (location.hash || '#/').replace(/^#\/?/, '').split('/'), r = partes[0], arg = decodeURIComponent(partes.slice(1).join('/'));
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('ativo', a.dataset.nav === r + (arg ? '/' + arg : '') || (r === 'monte' && a.dataset.nav === 'monte')));
  if (abertura) { abertura.parar(); abertura = null; }
  const monte = r === 'monte' || r === 'produto';
  document.body.dataset.pg = monte ? r : r === '' ? 'home' : 'lista';
  $('#vLoja').hidden = monte; $('#vMonte').hidden = !monte;
  if (monte) {
    if (!configurador) configurador = criarConfigurador($('#vMonte'), { onAdd: item => conta.adicionar(item) });
    const ok = r === 'produto' ? configurador.abrir({ produtoId: arg, modo: 'produto' }) : configurador.abrir({ produtoId: arg || undefined, modo: 'monte' });
    if (!ok) { $('#vMonte').hidden = true; $('#vLoja').hidden = false; naoEncontrado(); }
    document.title = (r === 'monte' ? 'Monte sua cama' : 'Modelo') + ' | ' + DB.loja.marca;
  } else if (r === 'c') viewLista(arg);
  else if (r === 't') viewLista(null, null, arg);
  else if (r === 'busca') viewLista(null, arg);
  else { $('#vLoja').innerHTML = homeHTML(); ligarHero(); try { abertura = iniciarAbertura($('#ab3d')); } catch (e) { abertura = null; $('#ab3d').classList.add('sem3d'); } document.title = `${DB.loja.marca} – Camas, colchões e conjuntos direto da fábrica`; const alvo = r && document.getElementById(r); if (alvo) alvo.scrollIntoView(); }
  if (!(r === '' && location.hash.length > 2)) window.scrollTo(0, 0);
}

function ligarNavegacao() {
  const cab = $('#cab');
  const medir = () => document.documentElement.style.setProperty('--hh', cab.offsetHeight + 'px');
  if (window.ResizeObserver) new ResizeObserver(medir).observe(cab); medir();
  window.addEventListener('scroll', () => cab.classList.toggle('compacto', scrollY > 40), { passive: true });
  document.addEventListener('click', e => { if (e.target.closest('[data-topo]')) { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); } });
  $('#tabCats').addEventListener('click', () => { const d = $('#dlgCats'); d.showModal ? d.showModal() : d.setAttribute('open', ''); });
  $('#tabBusca').addEventListener('click', () => { window.scrollTo(0, 0); setTimeout(() => $('#q').focus(), 60); });
  $('#tabCart').addEventListener('click', () => $('#btnCarrinho').click());
  $('#tabAjuda').addEventListener('click', () => bot.abrir(true));
}

async function iniciar() {
  try { await carregarDados(); }
  catch (e) {
    $('#vLoja').innerHTML = `<div class="w erro-carga"><h1>Não foi possível carregar a loja</h1><p>${esc(e.message)}</p><p>Este site lê arquivos JSON, então precisa ser aberto por um servidor (não clicando duas vezes no arquivo). Na pasta do projeto, rode <code>python3 -m http.server 8000</code> e acesse <code>http://localhost:8000</code>.</p></div>`;
    return;
  }
  desenharEstrutura();
  iniciarBusca({ input: $('#q'), form: $('#formBusca'), painel: $('#res') });
  conta = iniciarConta(); await conta.iniciar();
  bot = iniciarBot($('#bot'));
  ligarNavegacao();
  window.addEventListener('hashchange', rota);
  rota();
}
iniciar();
