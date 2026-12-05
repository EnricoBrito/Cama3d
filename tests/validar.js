/* tests/validar.js — validação automática do site (sem navegador): dados, preços, home, busca, assistente,
   modelo pronto × Monte sua cama, 3D, AR (Android/iPhone/computador), exportação USDZ real, abertura e estilos.
   Uso:  cd tests && npm i jsdom three@0.128.0 @napi-rs/canvas && node validar.js   (ou NODE_PATH=…/node_modules node validar.js) */
const fs = require('fs'), path = require('path'); const { JSDOM } = require('jsdom');
const ROOT = path.resolve(__dirname, '..') + '/', rd = f => fs.readFileSync(ROOT + f, 'utf8'); let ok = 0, fail = 0;
const T = (n, c, x = '') => { c ? ok++ : fail++; console.log((c ? '  ✔ ' : '  ✘ ') + n + (x ? '  → ' + x : '')); }; const sec = t => console.log('\n' + t);
const MODS = ['catalog', 'logo', 'cama3d', 'viewer3d', 'account', 'search', 'bot', 'ar', 'configurator', 'abertura', 'app'];
function empacotar(mods, alvo = '__M') {
  let b = ''; for (const m of mods) {
    let s = rd('js/' + m + '.js'); const e = [];
    s = s.replace(/^export (async )?(function|const|let|class) (\w+)/gm, (a, as, k, n) => { e.push(n); return (as || '') + k + ' ' + n; }).replace(/^import \{([^}]*)\} from '\.\/(\w+)\.js';/gm, (a, n, mod) => `const {${n}} = M_${mod};`);
    b += `const M_${m}=(()=>{\n${s}\nreturn {${e.join(',')}};})();\n`;
  } return b + `window.${alvo}={` + mods.map(m => m + ':M_' + m).join(',') + '};';
}
const bundle = empacotar(MODS); new Function(bundle);
const THREE_SRC = fs.readFileSync(require.resolve('three/build/three.min.js'), 'utf8');
const shim = u => { const f = path.join(ROOT, u); return fs.existsSync(f) ? Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(JSON.parse(fs.readFileSync(f, 'utf8'))) }) : Promise.resolve({ ok: false, status: 404 }); };
function janela(html, url, ua) {
  const w = new JSDOM(html.replace(/<script[^>]*><\/script>/g, ''), { runScripts: 'outside-only', pretendToBeVisual: true, url }).window; w.eval(THREE_SRC); w.fetch = shim;
  if (ua) Object.defineProperty(w.navigator, 'userAgent', { get: () => ua });
  w.scrollTo = () => {}; w.Element.prototype.scrollIntoView = function () {}; w.ResizeObserver = class { observe() {} }; w.IntersectionObserver = class { observe() {} };
  w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); }; w.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
  Object.defineProperty(w.HTMLElement.prototype, 'clientWidth', { get: () => 800 }); Object.defineProperty(w.HTMLElement.prototype, 'clientHeight', { get: () => 400 });
  w.THREE.WebGLRenderer = function () { const c = w.document.createElement('canvas'); c.getBoundingClientRect = () => ({ left: 0, top: 0, width: 800, height: 400 }); return { domElement: c, setPixelRatio() {}, setSize() {}, render() {}, setClearColor() {}, dispose() {}, shadowMap: {} }; };
  return w;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const J = {}; for (const n of ['loja', 'config', 'tamanhos', 'opcoes', 'precos', 'promocoes', 'categorias', 'imagens', 'produtos', 'home', 'busca', 'bot', 'ar']) J[n] = JSON.parse(rd('data/' + n + '.json'));
  sec('1. DADOS');
  T('13 arquivos JSON válidos (inclui ar.json, bot.json e busca.json)', Object.keys(J).length === 13);
  const tipos = Object.fromEntries(J.opcoes.tipos.map(t => [t.id, t])); const er = [];
  J.produtos.forEach(p => { const t = tipos[p.tipo]; if (!t) return er.push(p.id); if (t.tamanhos.length && !t.tamanhos.includes(p.tamanho)) er.push(p.id); });
  T('produtos coerentes com tipos e tamanhos', !er.length, er.join(','));
  T('bot: 10 perguntas prontas; sem política inventada; deixa claro que é automático', J.bot.perguntasProntas.length === 10 && !/\b(30|60|90) dias|dias úteis/i.test(JSON.stringify(J.bot)) && /automática/i.test(J.bot.aviso));
  T('ar.json: textos, exportador e QR configuráveis; AR ativo; WebXR ligado', J.ar.ativo && J.ar.webxr && /jsdelivr/.test(J.ar.exportador.base) && !!J.ar.textos.botao);
  T('abertura da home vem do JSON', /\{\{.+\}\}/.test(J.home.abertura.titulo) && J.home.abertura.produtoDestaque && J.produtos.some(p => p.id === J.home.abertura.produtoDestaque));
  T('WhatsApp com 13 dígitos', /^55\d{11}$/.test(J.loja.contato.whatsapp));

  const w = janela(rd('index.html'), 'http://localhost:8000/'); const errs = []; w.addEventListener('error', e => errs.push(e.message)); w.addEventListener('unhandledrejection', e => errs.push('rej:' + e.reason));
  w.eval(bundle); await sleep(500); const D = w.document, M = w.__M, C = M.catalog;
  const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true })); const hash = async h => { w.location.hash = h; await sleep(80); };

  sec('2. CABEÇALHO, NAVEGAÇÃO E LOGO');
  T('sem erros ao iniciar', errs.length === 0, errs.join('|'));
  const logo = D.querySelector('#hdr .logo');
  T('logo: ícone SVG (cama + lua, degradê), nome e slogan; link para a home', !!logo.querySelector('svg.logo-i linearGradient') && /Acolchões/.test(logo.textContent) && /Camas e colchões de fábrica/.test(logo.textContent) && logo.getAttribute('href') === '#/');
  T('cabeçalho fixo (.cab sticky) e navbar com 8 itens (Monte sua cama discreto)', /\.cab\{position:sticky;top:0/.test(rd('css/style.css')) && [...D.querySelectorAll('#nav a')].map(a => a.textContent.trim()).join('|') === 'Colchões|Conjuntos box|Cama box baú|Bases para cama|Camas conjugadas|Espelhos|Promoções|Monte sua cama');
  T('TOPO removido, assistente no lugar; "Voltar ao topo" no rodapé', !D.querySelector('#topo') && !!D.querySelector('#botFab') && !!D.querySelector('#rodape [data-topo]'));
  T('abas do celular + folha de categorias', [...D.querySelectorAll('#tabbar > * > span')].map(e => e.textContent.trim()).join('|') === 'Início|Categorias|Buscar|Carrinho|Ajuda' && !!D.querySelector('#dlgCats'));
  T('rodapé: ©2026, razão social, CNPJ, EGM com link', /© 2026 A COLCHOES LTDA\. Todos os direitos reservados/.test(D.querySelector('#rodape').textContent) && !!D.querySelector('#rodape a[href="https://egm.tech.br"]'));

  sec('3. BANNER COM SETAS');
  const slides = () => [...D.querySelectorAll('.slide')], atual = () => slides().findIndex(s => s.classList.contains('on'));
  T('setas anterior/próxima + 3 pontos', !!D.querySelector('.hero-seta.ant') && !!D.querySelector('.hero-seta.prox') && D.querySelectorAll('.pts button').length === 3);
  click(D.querySelector('.hero-seta.prox')); T('seta → avança', atual() === 1); click(D.querySelector('.hero-seta.prox')); click(D.querySelector('.hero-seta.prox')); T('infinito: volta ao primeiro', atual() === 0);
  click(D.querySelector('.hero-seta.ant')); T('seta ← vai ao último', atual() === 2);
  const hi = D.querySelector('.hero-in'); hi.dispatchEvent(new w.MouseEvent('pointerdown', { clientX: 400, bubbles: true })); hi.dispatchEvent(new w.MouseEvent('pointerup', { clientX: 300, bubbles: true })); T('deslizar o dedo avança', atual() === 0);

  sec('4. TAMANHOS E BUSCA');
  T('"Escolha pelo tamanho": 6 tamanhos com medidas', D.querySelectorAll('.tam').length === 6 && /138 × 188 cm/.test(D.querySelector('a.tam[href="#/t/casal"]').textContent));
  await hash('#/t/casal'); T('#/t/casal lista só Casal + atalho para montar', D.querySelectorAll('#grade .cp').length > 5 && [...D.querySelectorAll('#grade .cp h3')].every(h => /Casal/.test(h.textContent)) && /Montar uma cama Casal/.test(D.querySelector('.mt-monte').textContent));
  const P = q => M.search.pesquisar(q);
  T('busca: "bau casal" → só baú de casal; "queen size" → Queen; "macio" → D28; "bicama" → conjugadas', P('bau casal').produtos.every(p => /Baú/.test(p.nome) && /Casal/.test(p.nome)) && P('queen size').produtos.every(p => p.tamanho === 'queen') && P('macio').produtos.every(p => p.colchao === 'd28') && P('bicama').produtos.length === 3);
  T('busca tolera erro e acento ("conjnto casal", "COLCHÃO d33")', P('conjnto casal').produtos.every(p => /Conjunto/.test(p.nome)) && P('COLCHÃO d33').produtos.every(p => p.tipo === 'colchao' && p.colchao === 'd33'));
  const q = D.querySelector('#q'), res = D.querySelector('#res'); await hash('#/');
  q.focus(); q.dispatchEvent(new w.Event('focus')); T('barra vazia: populares + tamanhos', !res.hidden && /Pesquisas populares/.test(res.textContent) && /Pelo tamanho/.test(res.textContent));
  q.value = 'queen'; q.dispatchEvent(new w.Event('input')); T('digitar: modelos com foto/preço, destaque e atalho "Montar uma cama Queen"', res.querySelectorAll('.bsq-i.prod img').length >= 3 && !!res.querySelector('mark') && /Montar uma cama Queen/.test(res.textContent));
  q.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); const alvo = res.querySelector('[role=option].ativo').getAttribute('href'); q.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); await sleep(60); T('teclado: ↓ + Enter abre o item', w.location.hash === alvo);
  q.value = 'baú casal'; D.querySelector('#formBusca').dispatchEvent(new w.Event('submit', { cancelable: true, bubbles: true })); await sleep(70); T('Enter abre resultados (#/busca)', w.location.hash === '#/busca/' + encodeURIComponent('baú casal') && D.querySelectorAll('#grade .cp').length >= 4);

  sec('5. ASSISTENTE');
  const R = t => M.bot.responder(t);
  T('peso: 65 kg → D28; 82 kg → D33; 120 kg → consulta', /D28/.test(R('tenho 65 kg').texto) && /Colchão D33/.test(R('peso 82kg').texto) && R('120 kg').acoes.some(a => a.zap));
  T('"2 pessoas" → Casal/Queen/King; "cama baú casal" → cartões', /Casal.*Queen.*King/.test(R('somos 2 pessoas').texto) && R('cama baú casal').cards.every(p => /Baú/.test(p.nome)));
  T('entrega grátis sem inventar prazo; Pix 3% e 3x; garantia só com lei dos 7 dias + políticas oficiais', /Entrega grátis/.test(R('entrega').texto) && !/\d+ dias/.test(R('qual o prazo de entrega').texto) && /3% de desconto/.test(R('pagamento').texto) && /7 dias/.test(R('garantia').texto) && R('garantia').acoes.every(a => a.politica !== undefined));
  click(D.querySelector('#botFab')); T('painel abre com boas-vindas e aviso de respostas automáticas', !D.querySelector('#botPainel').hidden && /Respostas automáticas/.test(D.querySelector('#botPainel').textContent));
  click(D.querySelector('#botChips button')); await sleep(700); D.querySelector('#botIn').value = 'cama baú casal'; D.querySelector('#botForm').dispatchEvent(new w.Event('submit', { cancelable: true, bubbles: true })); await sleep(700);
  T('pergunta pronta e pergunta livre respondem (cartões de produto com link)', /D28|D33|kg/.test(D.querySelector('#botMsgs').textContent) && D.querySelectorAll('#botMsgs .bot-card').length >= 1 && JSON.parse(w.sessionStorage.getItem('acolchoes.bot')).msgs.length >= 5);
  D.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); T('Esc fecha o assistente', D.querySelector('#botPainel').hidden);

  sec('6. MODELO PRONTO × MONTE SUA CAMA');
  await hash('#/produto/conjugada-casal-preto'); await sleep(500);
  T('modelo pronto: sem etapas; preço R$ 441,00 / Pix R$ 427,77 / 3x R$ 147,00', D.querySelector('#mPassos').hidden && /441,00/.test(D.querySelector('#mTot').textContent) && /427,77/.test(D.querySelector('#mPix').textContent) && /147,00/.test(D.querySelector('#mParc').textContent));
  T('modelo pronto: "Comprar este modelo", 3D, ficha, entrega grátis e "Personalizar" → #/monte/<id>', D.querySelector('#mAdd').textContent === 'Comprar este modelo' && !!D.querySelector('#mGl canvas') && /Entrega grátis/.test(D.querySelector('#mEntrega').textContent) && D.querySelector('#mPers').getAttribute('href') === '#/monte/conjugada-casal-preto');
  await hash('#/monte'); T('Monte sua cama: passo a passo, 1º passo tamanho (6 opções)', !D.querySelector('#mPassos').hidden && D.querySelector('#mPersonalizar').hidden && D.querySelectorAll('#mOpts .opt').length === 6);
  await hash('#/monte/conjugada-casal-preto'); T('#/monte/<id> abre o passo a passo já com o modelo', !D.querySelector('#mPassos').hidden && /Conjugada/.test(D.querySelector('#mTitulo').textContent));
  const pt = () => [...D.querySelectorAll('#mProg .pg')].map(b => b.textContent.replace(/^\d\/\d/, '')).join(' > '), mods = () => [...D.querySelectorAll('#mOpts .opt b')].map(b => b.textContent);
  const opt = t => [...D.querySelectorAll('#mOpts .opt')].find(o => o.textContent.includes(t)), aba = i => click(D.querySelector(`#mProg [data-p="${i}"]`));
  await hash('#/monte'); click(opt('Solteirão')); click(D.querySelector('#mNext')); T('Solteirão: só base e baú', mods().join() === 'Base box,Cama box baú');
  aba(0); click(opt('Casal')); click(D.querySelector('#mNext')); click(opt('Cama box baú')); T('baú: Tamanho > Modelo > Revestimento > Interior do baú > Estrutura', pt() === 'Tamanho > Modelo > Revestimento > Interior do baú > Estrutura');
  aba(1); click(opt('Cama conjugada')); aba(0); click(opt('Solteiro')); T('conjugada solteiro liga o passo Auxiliar', /Auxiliar$/.test(pt()));
  aba(0); click(opt('Casal')); T('casal inteiriça; queen bipartida', /inteiriça/.test(D.querySelector('#mDica').textContent) && (click(opt('Queen')), /bipartidas/.test(D.querySelector('#mDica').textContent)));
  const v = o => C.calcular(C.normalizar({ ...C.DB.opcoes.padrao, tamanho: 'casal', ...o })).subtotal;
  T('âncoras de preço: conjunto casal D28 = R$ 519; baú casal = R$ 490; espelho = R$ 249,99', v({ tipo: 'conjunto', colchao: 'd28' }) === 519 && v({ tipo: 'base-bau' }) === 490 && C.calcular(C.normalizar({ ...C.DB.opcoes.padrao, tipo: 'espelho' })).total === 249.99);

  sec('7. 3D NO PRODUTO');
  await hash('#/produto/conjbau-casal-cinza-d33'); await sleep(80); const spec = () => D.querySelector('#mSpec').textContent;
  T('ficha do modelo + medidas desenhadas (138 × 188 × 63 cm)', /Conjunto Box Baú Casal Suede Cinza/.test(spec()) && /138 × 188 × 63 cm/.test(spec()) && [...D.querySelectorAll('.stage-in .cotas .cota')].map(e => e.textContent).join('|') === '138 cm|188 cm|63 cm');
  const cv = D.querySelector('#mGl canvas'), ev = (t, x, y) => cv.dispatchEvent(new w.MouseEvent(t, { clientX: x, clientY: y, bubbles: true }));
  await sleep(300); ev('pointerdown', 400, 200); ev('pointerup', 400, 200); await sleep(150); T('tocar na cama abre o baú; arrastar não alterna', /fechar o baú/.test(D.querySelector('#mHint').textContent) && (ev('pointerdown', 300, 200), ev('pointermove', 380, 215), ev('pointerup', 380, 215), /fechar o baú/.test(D.querySelector('#mHint').textContent)));
  T('toggle "Roupa de cama" visível com colchão e oculto sem colchão', !D.querySelector('#mRoupaL').hidden && (await hash('#/produto/baubase-casal-cinza'), await sleep(60), D.querySelector('#mRoupaL').hidden));

  sec('8. CONSTRUTOR 3D REALISTA (cama3d.js)');
  const mp = id => C.modelo3D(C.cfgDoProduto(C.produtoPorId(id)), true), THW = w.THREE;
  const cama = M.cama3d.construirCama(THW, mp('conj-casal-cinza-d28')); const meshes = g => { const a = []; g.traverse(o => { if (o.isMesh) a.push(o); }); return a; };
  T('3 camadas (base, colchão, roupa) para a animação de montagem', cama.camadas.gBase.children.length > 5 && cama.camadas.gCol.children.length > 3 && cama.camadas.gRoupa.children.length >= 6);
  const painel = meshes(cama.camadas.gCol).find(o => o.geometry.parameters && o.geometry.parameters.widthSegments > 20);
  painel.geometry.computeBoundingBox(); const bb = painel.geometry.boundingBox;
  T('colchão com almofadas em RELEVO de verdade (malha densa e deslocada, não só textura)', painel.geometry.attributes.position.count > 1000 && bb.max.y - bb.min.y > 1.2, `${painel.geometry.attributes.position.count} vértices, relevo ${(bb.max.y - bb.min.y).toFixed(2)} cm`);
  T('etiquetas bordadas (marca na base e no colchão) com textura', meshes(cama.group).filter(o => o.geometry.type === 'PlaneGeometry' && o.material.map).length >= 2);
  T('quinas arredondadas e UV recalculado (caixas com 216 vértices)', meshes(cama.group).some(o => o.geometry.attributes.position.count === 216));
  const mb = M.cama3d.construirCama(THW, mp('conjbau-casal-cinza-d33')); T('baú: tampa, 2 pistões articulados e interior', !!mb.lidG && mb.pist.length === 2 && (mb.aplicar(1), mb.lidG.rotation.x < -1.2));
  T('altura final correta (colchão D28 casal: 12 + 28 + 18 = 58 cm)', cama.altura === 58);

  sec('9. ABERTURA DA HOME');
  await hash('#/'); await sleep(120); const ab = D.querySelector('#vLoja').firstElementChild;
  T('a abertura é a 1ª coisa da página, seguida de "Destaques" e do banner com setas', ab.id === 'abertura' && ab.nextElementSibling.classList.contains('destaques-t') && ab.nextElementSibling.nextElementSibling.classList.contains('hero'));
  T('título animado palavra por palavra (--i crescente) com trecho destacado', (() => { const is = [...ab.querySelectorAll('h1 .ab-p')].map(e => +e.getAttribute('style').match(/--i:(\d+)/)[1]); return is.length >= 7 && is.every((x, i) => x === i) && /no seu quarto/.test(ab.querySelector('.ab-dest').textContent); })());
  T('céu estrelado (46 estrelas), lua, brilho, selos flutuantes com preço e botões', ab.querySelectorAll('.ab-es').length === 46 && !!ab.querySelector('.ab-lua') && /R\$/.test(ab.querySelector('.ab-chip.c1').textContent) && ab.querySelector('a.btn[href="#/monte"]') && !!ab.querySelector('#abAR'));
  T('3D da abertura monta (canvas) e não quebra a home se falhar', !!ab.querySelector('#ab3d canvas') && /try \{ abertura = iniciarAbertura/.test(rd('js/app.js')));
  const L = M.abertura.linhaDoTempo;
  T('montagem: no início tudo no alto e invisível; base → colchão → roupa; no fim tudo no chão', L(0).base.y > 200 && !L(0).colchao.visivel && L(0.5).base.visivel && !L(0.5).colchao.visivel && L(1.3).colchao.visivel && !L(1.3).roupa.visivel && Math.abs(L(4).roupa.y) < 0.5 && Math.abs(L(4).base.y) < 0.5 && L(4).fim);
  T('"reduzir movimento": palavras e selos ficam visíveis sem animação', /prefers-reduced-motion:reduce\)\{\.ab-p\{opacity:1!important/.test(rd('css/style.css')));

  sec('10. REALIDADE AUMENTADA — lógica');
  const AR = M.ar, fake = (ua, o = {}) => ({ navigator: { userAgent: ua, platform: o.platform || 'Linux armv8l', maxTouchPoints: 5, xr: o.xr === undefined ? undefined : { isSessionSupported: async () => o.xr } }, document: { createElement: () => ({ relList: { supports: s => !!o.ql && s === 'ar' } }) }, isSecureContext: o.seguro !== false, location: { hostname: o.host || 'loja.com.br' } });
  const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile Safari/604.1', AND = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/124 Mobile Safari/537.36', DESK = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124';
  const cA = await AR.capacidades(fake(AND, { xr: true })), cI = await AR.capacidades(fake(IOS, { ql: true })), cD = await AR.capacidades(fake(DESK, { host: 'localhost' })), cA2 = await AR.capacidades(fake(AND, { xr: false }));
  T('Android com ARCore → WebXR; iPhone → AR Quick Look; Android sem XR; computador', AR.escolherCaminho(cA) === 'webxr' && AR.escolherCaminho(cI) === 'quicklook' && AR.escolherCaminho(cA2) === 'android-sem-xr' && AR.escolherCaminho(cD) === 'desktop' && cI.ios && cA.android);
  T('AR desligável pelo JSON; detecta endereço local', AR.escolherCaminho(cA, { ativo: false }) === 'desligado' && cD.local);
  T('Scene Viewer (Android sem WebXR) com .glb hospedado e retorno ao site', (u => /scene-viewer\/1\.0\?file=https%3A%2F%2Fx\.com%2Fc\.glb&mode=ar_preferred/.test(u) && /package=com\.google\.android\.googlequicksearchbox/.test(u) && /S\.browser_fallback_url=/.test(u))(AR.urlSceneViewer({ glb: 'https://x.com/c.glb', titulo: 'Cama', voltar: 'https://loja/' })));
  const M4 = (y, up, py) => { const m = new Array(16).fill(0); m[0] = 1; m[5] = up; m[10] = 1; m[12] = 0.3; m[13] = py; m[14] = -2; m[15] = 1; return m; };
  T('detecção de piso: chão (1,5 m abaixo) aceita; mesa (0,4 m) e parede rejeitadas', AR.aceitarHit(M4(0, 1, -1.5), 0).piso && !AR.aceitarHit(M4(0, 1, -0.4), 0).piso && AR.aceitarHit(M4(0, 1, -0.4), 0).horizontal && !AR.aceitarHit(M4(0, 0.1, -1.5), 0).horizontal);
  const Pz = new AR.PosicionadorAR(); const piso = { x: 1, y: -1.4, z: -2, piso: true }, mesa = { x: 0, y: -0.3, z: -1, piso: false };
  Pz.hit(null); const e0 = Pz.estado; Pz.hit(mesa); const e1 = Pz.estado; T('máquina de estados: procurando → mesa (aviso) → pronto', e0 === 'procurando' && e1 === 'mesa' && !Pz.colocar());
  Pz.hit(piso); T('piso detectado → pronto → colocar fixa a posição', Pz.estado === 'pronto' && Pz.colocar() && Pz.estado === 'colocado' && Pz.pos.x === 1);
  Pz.hit({ ...piso, x: 5 }); T('depois de colocada, a cama NÃO anda sozinha', Pz.pos.x === 1);
  Pz.girar(Math.PI / 2); Pz.girar(Math.PI * 2); T('girar acumula e dá a volta', Math.abs(Pz.rotY - Math.PI / 2) < 1e-9);
  T('mover → acompanha o chão (e ignora mesa) → fixar', Pz.mover() && (Pz.hit({ ...piso, x: 3 }), Pz.pos.x === 3) && (Pz.hit(mesa), Pz.pos.x === 3) && Pz.fixar() && Pz.estado === 'colocado');

  sec('11. REALIDADE AUMENTADA — interface');
  await hash('#/produto/conj-casal-cinza-d28'); await sleep(80);
  T('botão "Ver no meu ambiente (AR)" no produto (e na abertura)', /Ver no meu ambiente \(AR\)/.test(D.querySelector('#mAR').textContent) && /Ver no meu ambiente \(AR\)/.test(rd('data/home.json')));
  click(D.querySelector('#mAR')); await sleep(250); const dlg = D.querySelector('#dlgAR');
  T('computador: explica que usa a câmera do celular, mostra link copiável e avisa que localhost só abre aqui', dlg.hasAttribute('open') && /câmera do celular/.test(dlg.textContent) && dlg.querySelector('.ar-link input').value === w.location.href && /só abre neste computador/.test(dlg.textContent) && !!dlg.querySelector('[data-copiar]'));
  click(D.querySelector('#hdr')); const wi = janela(rd('index.html'), 'https://loja.com.br/#/produto/conj-casal-cinza-d28', IOS);
  Object.defineProperty(wi.HTMLAnchorElement.prototype, 'relList', { get() { return { supports: () => true }; } }); wi.eval(bundle); await sleep(450);
  const Di = wi.document, DBi = wi.__M.catalog.DB; DBi.ar.modelosHospedados['conj-casal-cinza-d28'] = { usdz: 'https://cdn.loja.com.br/cama.usdz' };
  Di.querySelector('#mAR').dispatchEvent(new wi.MouseEvent('click', { bubbles: true })); await sleep(500); const a = Di.querySelector('#dlgAR a.ar-abrir');
  T('iPhone: abre o AR Quick Look (rel="ar", tamanho real travado, botão "Abrir em AR")', !!a && a.getAttribute('rel') === 'ar' && /#allowsContentScaling=0$/.test(a.getAttribute('href')) && /Abrir em AR/.test(a.textContent) && a.getAttribute('href').startsWith('https://cdn.loja.com.br/cama.usdz'));
  DBi.ar.modelosHospedados = {}; Di.querySelector('#mAR').dispatchEvent(new wi.MouseEvent('click', { bubbles: true })); await sleep(500);
  T('iPhone sem rede para o exportador: mensagem de erro clara (sem travar)', /Não foi possível abrir o AR/.test(Di.querySelector('#dlgAR').textContent));

  sec('12. EXPORTAÇÃO USDZ (iPhone) — arquivo real');
  global.window = w; global.document = w.document; global.HTMLCanvasElement = w.HTMLCanvasElement; global.HTMLImageElement = w.HTMLImageElement; new Function(empacotar(['catalog', 'cama3d', 'ar'], '__N'))(); const AN = w.__N.ar;
  const NT = require('three'), tmp = path.join(__dirname, '.usdz_tmp.mjs'); const jsm = path.dirname(require.resolve('three/examples/jsm/exporters/USDZExporter.js'));
  fs.writeFileSync(tmp, AN.adaptarExportador(fs.readFileSync(path.join(jsm, 'USDZExporter.js'), 'utf8'), 'file://' + path.resolve(jsm, '..') + '/'));
  const { USDZExporter } = await import('file://' + tmp); const fflate = await import('file://' + path.resolve(jsm, '../libs/fflate.module.js'));
  T('o adaptador troca o caminho do fflate para o CDN configurado', /from 'https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/examples\/jsm\/libs\/fflate\.module\.js'/.test(AN.adaptarExportador("import * as fflate from '../libs/fflate.module.js';", J.ar.exportador.base)));
  const modeloAR = mp('conj-casal-cinza-d28'), prep = AN.prepararParaExportar(NT, (() => { const r = new NT.Group(), c = M.cama3d.construirCama(NT, modeloAR); r.add(c.group); r.scale.setScalar(0.01); return r; })());
  const ms = []; prep.traverse(o => { if (o.isMesh) ms.push(o); });
  T('preparação: nenhuma malha com vários materiais; todas com UV; só MeshStandardMaterial', ms.length > 30 && ms.every(o => !Array.isArray(o.material) && o.material.isMeshStandardMaterial && o.geometry.attributes.uv && o.geometry.index));
  T('repetição das texturas "assada" nos UVs (senão o tecido esticaria no iPhone)', ms.some(o => { const u = o.geometry.attributes.uv; let mx = 0; for (let i = 0; i < u.count; i++) mx = Math.max(mx, u.getX(i), u.getY(i)); return mx > 1.5; }));
  const bx = new NT.Box3().setFromObject(prep), sz = bx.getSize(new NT.Vector3());
  T('ESCALA REAL em metros: largura ~1,4 m, comprimento ~1,9 m, altura ~0,7 m', sz.x > 1.3 && sz.x < 1.6 && sz.z > 1.8 && sz.z < 2.1 && sz.y > 0.55 && sz.y < 0.85 && bx.min.y > -0.01, sz.toArray().map(x => x.toFixed(2)).join(' × '));
  const blob = await AN.gerarUSDZ(NT, modeloAR, USDZExporter), arq = fflate.unzipSync(new Uint8Array(await blob.arrayBuffer())), nomes = Object.keys(arq), usda = new TextDecoder().decode(arq[nomes.find(n => n.endsWith('.usda'))]);
  T('USDZ gerado: tipo MIME correto, .usda + texturas, metersPerUnit=1, Y para cima', blob.type === 'model/vnd.usdz+zip' && /metersPerUnit = 1/.test(usda) && /upAxis = "Y"/.test(usda) && nomes.filter(n => /\.(jpg|png)$/.test(n)).length >= 3, `${nomes.length} arquivos, ${(blob.size / 1024).toFixed(0)} KB`);
  T('USDZ com dezenas de malhas e tamanho razoável para celular (< 12 MB)', (usda.match(/def Mesh/g) || []).length > 30 && blob.size < 12 * 1024 * 1024, (usda.match(/def Mesh/g) || []).length + ' malhas');
  const blobB = await AN.gerarUSDZ(NT, mp('conjbau-casal-cinza-d33'), USDZExporter); T('USDZ também do baú (tampa e pistões, fechado) sem erro', blobB.size > 100000);
  fs.unlinkSync(tmp);

  sec('13. ESTILO E ESTRUTURA');
  const css = rd('css/style.css') + rd('css/entrar.css'), fontes = ['js/ar.js', 'js/abertura.js', 'js/cama3d.js', 'js/app.js', 'js/bot.js', 'js/search.js', 'js/configurator.js', 'js/account.js', 'js/logo.js', 'js/viewer3d.js', 'index.html', 'entrar.html'].map(rd).join('\n');
  const usadas = new Set(); (fontes.match(/class(?:Name)?=\s*["'`]([^"'`$]*)["'`]/g) || []).forEach(m => m.replace(/class(?:Name)?=\s*["'`]/, '').slice(0, -1).split(/\s+/).forEach(c => c && usadas.add(c))); [...fontes.matchAll(/classList\.(?:toggle|add)\('([\w-]+)'/g)].forEach(m => usadas.add(m[1]));
  const faltam = [...usadas].filter(c => !/^\d/.test(c) && !new RegExp('[.#]' + c.replace(/-/g, '\\-') + '(?![\\w-])').test(css)); T('toda classe usada tem regra de estilo', !faltam.length, faltam.join(', '));
  const hex = [...new Set((css + fontes + JSON.stringify(J.opcoes)).match(/#[0-9a-fA-F]{6}\b/g) || [])];
  const hsl = h => { const r = parseInt(h.slice(1, 3), 16) / 255, g = parseInt(h.slice(3, 5), 16) / 255, b = parseInt(h.slice(5, 7), 16) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let H = 0; if (d) { H = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; H = (H * 60 + 360) % 360; } const L = (mx + mn) / 2, S = d ? d / (1 - Math.abs(2 * L - 1)) : 0; return { H, S, L }; };
  const azuis = hex.filter(h => { const { H, S, L } = hsl(h); return H >= 185 && H <= 265 && S > 0.12 && L > 0.04 && L < 0.96; }); T(`nenhuma cor azul entre ${hex.length} cores`, !azuis.length, azuis.join(','));
  T('sem frameworks; nenhum arquivo de imagem no projeto', !/react|vue|angular|jquery|bootstrap|tailwind/i.test(fontes) && !fs.readdirSync(ROOT, { recursive: true }).some(f => /\.(png|jpe?g|gif|webp|svg)$/i.test(f) && !/node_modules/.test(f)));
  const ids = [...rd('index.html').matchAll(/\sid="([^"]+)"/g)].map(m => m[1]); T('sem ids duplicados', ids.length === new Set(ids).size);
  T('erros de página durante toda a sessão', errs.length === 0, errs.join('|'));
  console.log(`\n==== ${ok} ok · ${fail} falhas ====`); process.exit(fail ? 1 : 0);
})();
