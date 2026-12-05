/* configurator.js
   Duas telas no mesmo módulo: MODELO PRONTO (modo 'produto': sem etapas, só 3D + resumo + comprar)
   e MONTE SUA CAMA (modo 'monte': o passo a passo). Ordem lógica: 1) tamanho  2) modelo compatível  3) opções do modelo.
   Tudo (passos, textos, opções, tipos, tamanhos) vem de data/opcoes.json e data/tamanhos.json. */
import { DB, BRL, modelo3D, getTamanho, getTipo, getCor, getColchao, getInterior, auxiliarPossivel, categoriaDoTipo, normalizar, calcular, nomeDoConfig, cfgDoProduto, produtoPorId, imagemDoProduto } from './catalog.js';
import { criarViewer } from './viewer3d.js';
import { linkZap } from './account.js';
import { abrirAR } from './ar.js';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function criarConfigurador(root, hooks) {
  root.innerHTML = `<div class="w"><nav class="mig" id="mMig" aria-label="Caminho"></nav><h1 class="ph-t" id="mTitulo"></h1>
  <div class="cfg">
   <div class="stage"><div class="stage-in"><div id="mGl" class="gl"></div><div class="spec" id="mSpec"></div>
     <label class="roupa" id="mRoupaL"><input type="checkbox" id="mRoupa" checked><span>Roupa de cama</span></label>
     <div class="zoom"><button id="mMais" aria-label="Aproximar">+</button><button id="mMenos" aria-label="Afastar">−</button></div>
     <div class="hint" id="mHint"></div></div>
    <div class="stage-bar"><button class="ar-btn" id="mAR"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l9 5v10l-9 5-9-5V7zM12 12l9-5M12 12v10M12 12L3 7"/></svg>Ver no meu ambiente (AR)</button><small>Tamanho real na câmera do celular</small></div></div>
   <div class="painel">
    <section class="cartao" id="mPassos"><div class="prog" id="mProg"></div><h2 class="q" id="mQ"></h2><p class="qs" id="mQs"></p><div id="mOpts" role="radiogroup"></div><div class="dica" id="mDica" hidden></div>
      <div class="nav2"><button class="btn ghost" id="mPrev">← Voltar</button><button class="btn" id="mNext">Próximo →</button></div></section>
    <section class="cartao resumo" id="mResumo"><h2>Resumo</h2><ul class="linhas" id="mLinhas"></ul><dl class="ficha" id="mFicha"></dl>
      <div class="tot-row"><div class="tot" id="mTot"></div><s class="de" id="mDe"></s><span class="delta" id="mDelta"></span></div>
      <p class="promo-l" id="mPromo" hidden></p>
      <p class="pix" id="mPix"></p><p class="parc" id="mParc"></p><p class="entrega" id="mEntrega"></p>
      <button class="btn grande" id="mAdd">Adicionar ao carrinho</button><a class="link-duvida" id="mDuvida" target="_blank" rel="noopener">Dúvidas sobre este produto? Fale com a gente</a></section>
    <section class="cartao personalizar" id="mPersonalizar" hidden><h2>Quer outro tamanho, cor ou colchão?</h2><p>Este é um modelo pronto. Para mudar as opções, monte a sua cama partindo dele.</p><a class="btn ghost grande" id="mPers" href="#/monte">Personalizar no Monte sua cama</a></section>
   </div></div></div>
  <div class="mbar"><div><small>Total</small><b id="mBarTot"></b></div><button class="btn" id="mBarAdd">Adicionar ao carrinho</button></div>`;
  const $ = s => root.querySelector(s);
  let modo = 'monte', roupa = true, cfg = normalizar({ ...DB.opcoes.padrao }), passo = 0, alcancou = 0, peso = null, viewer = null, ultimo = null, tDelta, origem = null;

  const passosDe = () => { const t = getTipo(cfg.tipo); return t.montavel === false ? [] : ['tamanho', 'tipo', ...t.passos.filter(k => k !== 'auxiliar' || auxiliarPossivel(cfg))]; };

  function opcoesDoPasso(k) {
    const O = DB.opcoes;
    if (k === 'tamanho') { const ids = new Set(O.tipos.filter(t => t.montavel !== false).flatMap(t => t.tamanhos)); return DB.tamanhos.filter(t => ids.has(t.id)).map(t => ({ v: t.id, n: t.nome, d: `${t.largura} × ${t.comprimento} cm` })); }
    if (k === 'tipo') return O.tipos.filter(t => t.montavel !== false && t.tamanhos.includes(cfg.tamanho)).map(t => ({ v: t.id, n: t.nome, d: t.descricao }));
    if (k === 'cor') return O.cores.map(c => ({ v: c.id, n: c.nome, hex: c.hex }));
    if (k === 'estrutura') return O.estruturas.map(e => ({ v: e.id, n: e.nome, d: e.descricao }));
    if (k === 'colchao') return O.colchoes.map(c => ({ v: c.id, n: c.nome, d: c.descricao }));
    if (k === 'interior') return O.interiores.map(i => ({ v: i.id, n: i.nome, d: i.descricao }));
    if (k === 'auxiliar') return O.auxiliares.map(a => ({ v: a.id, n: a.nome, d: a.descricao }));
    return [];
  }
  const atual = k => cfg[k];
  const comOpcao = (k, v) => normalizar({ ...cfg, [k]: v, nome: null });

  function dicaHTML(d) {
    return `<h3>${esc(d.titulo)}</h3>${d.itens ? '<ul>' + d.itens.map(i => `<li>${esc(i)}</li>`).join('') + '</ul>' : ''}${d.nota ? `<p class="nota">${esc(d.nota)}</p>` : ''}`;
  }
  function dicaDoPasso(k) {
    const D = DB.opcoes.dicas, t = getTipo(cfg.tipo), tam = cfg.tamanho && getTamanho(cfg.tamanho);
    if (k === 'tamanho' && t.base) return dicaHTML(D[tam && tam.bipartida ? 'tamanho-bipartida' : 'tamanho-inteirica']);
    if (k === 'tipo' && t.conjugada) return dicaHTML(D.conjugada);
    if (k === 'tipo' && t.bau) return dicaHTML(D.bau);
    if (k === 'interior') return dicaHTML(D.interior);
    if (k === 'estrutura') return dicaHTML(D.estrutura);
    if (k === 'auxiliar') return dicaHTML(D.auxiliar);
    if (k === 'colchao') {
      const fx = DB.opcoes.faixasPeso, ch = fx.map((f, i) => `<button aria-pressed="${peso === i}" data-peso="${i}">${esc(f.rotulo)}</button>`).join('');
      const msg = peso === null ? 'Toque no seu peso para ver a recomendação.' : fx[peso].aviso ? esc(fx[peso].aviso) : `Recomendamos o <b>${esc(getColchao(fx[peso].colchao).nome)}</b> para você.`;
      return `<h3>${esc(D.colchao.titulo)}</h3><div class="chips">${ch}</div><p>${msg}</p><p class="nota">${esc(D.colchao.nota)}</p>`;
    }
    return '';
  }

  function ficha() {
    const t = getTipo(cfg.tipo), r = [];
    if (!t.tamanhos.length) return r;
    const tam = getTamanho(cfg.tamanho), pes = alturaPes(), alt = (t.base ? pes + t.alturaCorpo : 0) + (t.colchao ? DB.opcoes.alturas.colchao[cfg.colchao] : 0);
    r.push(['Medidas', `${tam.largura} × ${tam.comprimento} cm`], ['Altura total', `aprox. ${alt} cm`]);
    if (t.base) {
      r.push(['Formato', tam.bipartida ? 'Bipartida (duas bases que se encaixam)' : 'Inteiriça (uma peça só)']);
      if (t.conjugada) r.push(['Conjugada', 'Colchão e base unidos em uma peça']);
      else r.push(['Estrutura', cfg.estrutura === 'blindada' ? 'Madeira + chapa de eucalipto 4 mm (blindada)' : 'Madeira de reflorestamento']);
      if (cfg.estrutura === 'blindada') r.push(['Box suporta', 'até 150 kg']);
      if (t.bau) r.push(['Baú', 'Pistão a gás, 2 puxadores' + (tam.bipartida ? ', tampa inteiriça' : '')], ['Interior do baú', getInterior(cfg.interior).nome]);
      if (cfg.auxiliar === 'sim') r.push(['Cama auxiliar', 'Embutida (bicama)']);
    }
    if (t.colchao) r.push(['Colchão', `${getColchao(cfg.colchao).nome}, ${getColchao(cfg.colchao).faixaPeso}`]);
    return r;
  }
  const alturaTotal = () => { const t = getTipo(cfg.tipo); return (t.base ? alturaPes() + t.alturaCorpo : 0) + (t.colchao ? DB.opcoes.alturas.colchao[cfg.colchao] : 0); };
  const alturaPes = () => { const t = getTipo(cfg.tipo); return cfg.auxiliar === 'sim' && t.alturaPesAux ? t.alturaPesAux : t.alturaPes || 0; };

  const modelo = () => modelo3D(cfg, roupa);

  function renderPassos() {
    const P = passosDe(), K = P[passo];
    $('#mPassos').hidden = !P.length || modo === 'produto';
    if (!P.length) return;
    const def = DB.opcoes.passos[K], base = calcular(cfg).total;
    $('#mProg').innerHTML = P.map((k, i) => `<button class="pg ${i === passo ? 'on' : i <= alcancou ? 'done' : ''}" data-p="${i}" aria-label="Etapa ${i + 1}: ${esc(DB.opcoes.passos[k].titulo)}"><small>${i + 1}/${P.length}</small>${esc(DB.opcoes.passos[k].titulo)}</button>`).join('');
    $('#mQ').textContent = def.pergunta; $('#mQs').textContent = def.ajuda;
    const grade = K === 'tamanho' || K === 'cor';
    $('#mOpts').className = 'opts' + (grade ? ' g2' : '');
    $('#mOpts').innerHTML = opcoesDoPasso(K).map((o, i) => {
      const sel = String(atual(K)) === String(o.v), x = calcular(comOpcao(K, o.v)).total - base;
      const dl = sel ? 'Selecionado' : Math.abs(x) < 0.005 ? 'Mesmo preço' : (x > 0 ? '+ ' : '− ') + BRL(Math.abs(x));
      const rec = K === 'colchao' && peso !== null && DB.opcoes.faixasPeso[peso].colchao === o.v ? '<i class="rec">Recomendado para você</i>' : '';
      return `<button class="opt" role="radio" aria-checked="${sel}" data-i="${i}">${rec}${o.hex ? `<i class="sw" style="background:${o.hex}"></i>` : ''}<span><b>${esc(o.n)}</b>${o.d ? `<small>${esc(o.d)}</small>` : ''}</span><em>${dl}</em></button>`;
    }).join('');
    const dica = dicaDoPasso(K); $('#mDica').innerHTML = dica; $('#mDica').hidden = !dica;
    $('#mPrev').disabled = passo === 0; $('#mNext').textContent = passo === P.length - 1 ? 'Ver resumo ↓' : 'Próximo →';
  }

  function renderResumo() {
    const c = calcular(cfg), nome = nomeDoConfig(cfg), t = getTipo(cfg.tipo), E = DB.loja.entrega;
    $('#mTitulo').textContent = nome;
    const cat = categoriaDoTipo(cfg.tipo);
    $('#mMig').innerHTML = `<a href="#/">Início</a> › ${origem === 'monte' ? '<a href="#/monte">Monte sua cama</a>' : `<a href="#/c/${cat.id}">${esc(cat.nome)}</a> › <span>${esc(nome)}</span>`}`;
    $('#mRoupaL').hidden = !(t.base && t.colchao);
    $('#mLinhas').innerHTML = c.linhas.map(l => `<li><span>${esc(l.rotulo)}</span><b>${BRL(l.valor)}</b></li>`).join('');
    $('#mFicha').innerHTML = ficha().map(a => `<dt>${esc(a[0])}</dt><dd>${esc(a[1])}</dd>`).join('');
    $('#mTot').textContent = BRL(c.total); $('#mBarTot').textContent = BRL(c.total);
    $('#mDe').textContent = c.de ? BRL(c.de) : ''; $('#mDe').hidden = !c.de;
    $('#mPromo').hidden = !c.promo; if (c.promo) $('#mPromo').textContent = `${c.promo.nome}: ${c.promo.percentual}% de desconto`;
    $('#mPix').textContent = `${BRL(c.pix)} no Pix (${Math.round(c.pixDesconto * 100)}% off)`;
    $('#mParc').textContent = `ou ${c.parcelas}x de ${BRL(c.parcela)} sem juros`;
    $('#mEntrega').innerHTML = E.gratis ? `<b>${esc(E.titulo)}</b> · ${esc(E.detalhe)}` : '';
    $('#mDuvida').href = linkZap('produto', { produto: nome });
    if (ultimo !== null && Math.abs(c.total - ultimo) > 0.004) {
      const d = c.total - ultimo, e = $('#mDelta'); e.textContent = (d > 0 ? '+ ' : '− ') + BRL(Math.abs(d)); e.className = 'delta ' + (d > 0 ? 'up' : 'dn');
      clearTimeout(tDelta); tDelta = setTimeout(() => { e.className = 'delta'; }, 2200);
    }
    ultimo = c.total;
    const tam = cfg.tamanho && getTamanho(cfg.tamanho);
    const tags = !tam ? [] : [t.conjugada ? 'Conjugada' : t.bau ? 'Baú' : t.base ? 'Base box' : 'Colchão', tam.bipartida && t.base ? 'Bipartida' : t.base ? 'Inteiriça' : null, t.bau ? 'Interior ' + getInterior(cfg.interior).nome : null, cfg.estrutura === 'blindada' ? 'Blindada' : null, cfg.auxiliar === 'sim' ? 'Com auxiliar' : null, cfg.colchao ? cfg.colchao.toUpperCase() : null].filter(Boolean);
    $('#mSpec').innerHTML = `<b>${esc(nome)}</b>${tam ? `<span>${tam.largura} × ${tam.comprimento} × ${alturaTotal()} cm</span><i>${tags.map(x => `<em>${esc(x)}</em>`).join('')}</i>` : ''}`;
  }
  function dicaViewer() {
    const d = viewer ? viewer.dica() : '';
    $('#mHint').innerHTML = `<span>${d ? d + ' · ' : ''}Arraste para girar · use + e − para aproximar</span>`;
  }
  function render() { renderPassos(); renderResumo(); if (viewer) viewer.atualizar(modelo()); dicaViewer(); }

  function aplicar(k, v) {
    cfg = comOpcao(k, v);
    if (k === 'colchao' && peso !== null && DB.opcoes.faixasPeso[peso].colchao !== cfg.colchao) peso = null;
    const n = passosDe().length; if (passo >= n) passo = Math.max(0, n - 1);
    alcancou = Math.max(alcancou, passo); render();
  }
  $('#mOpts').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) { const K = passosDe()[passo]; aplicar(K, opcoesDoPasso(K)[+b.dataset.i].v); } });
  $('#mProg').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) { passo = +b.dataset.p; alcancou = Math.max(alcancou, passo); renderPassos(); } });
  $('#mDica').addEventListener('click', e => { const b = e.target.closest('[data-peso]'); if (b) { peso = +b.dataset.peso; cfg = comOpcao('colchao', DB.opcoes.faixasPeso[peso].colchao); render(); } });
  $('#mPrev').onclick = () => { if (passo > 0) { passo--; renderPassos(); } };
  $('#mNext').onclick = () => { if (passo < passosDe().length - 1) { passo++; alcancou = Math.max(alcancou, passo); renderPassos(); } else $('#mResumo').scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  const adicionar = () => { const c = calcular(cfg); hooks.onAdd({ nome: nomeDoConfig(cfg), cfg: { ...cfg }, linhas: c.linhas, total: c.total, imagem: imagemDoProduto({ tipo: cfg.tipo, cor: cfg.cor }) }); };
  $('#mAdd').onclick = $('#mBarAdd').onclick = adicionar;
  $('#mRoupa').addEventListener('change', e => { roupa = e.target.checked; if (viewer) viewer.atualizar(modelo()); });
  $('#mAR').addEventListener('click', () => abrirAR(modelo(), { titulo: nomeDoConfig(cfg), produtoId: cfg.id || '' }));
  $('#mMais').onclick = () => viewer && viewer.zoom(0.8); $('#mMenos').onclick = () => viewer && viewer.zoom(1.25);
  $('#mGl').addEventListener('viewer-dica', dicaViewer);

  return {
    /* abrir({produtoId}) abre um produto já configurado; abrir({}) começa do zero (Monte sua cama) */
    abrir({ produtoId, modo: m = 'monte' } = {}) {
      const p = produtoId && produtoPorId(produtoId);
      if (produtoId && !p) return false;
      modo = m; cfg = p ? cfgDoProduto(p) : normalizar({ ...DB.opcoes.padrao });
      origem = modo === 'produto' ? 'produto' : 'monte'; peso = null; passo = 0; alcancou = 0; ultimo = null;
      $('#mPersonalizar').hidden = modo !== 'produto'; if (p) $('#mPers').href = '#/monte/' + p.id;
      $('#mAdd').textContent = modo === 'produto' ? 'Comprar este modelo' : 'Adicionar ao carrinho';
      if (!viewer) viewer = criarViewer($('#mGl'));
      render(); if (viewer) viewer.resetar();
      return !!p || !produtoId;
    }
  };
}
