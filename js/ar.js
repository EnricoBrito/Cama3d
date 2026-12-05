/* ar.js — "Ver no meu ambiente (AR)": realidade aumentada de verdade, sem foto de fundo.
   • Android (Chrome + ARCore): WebXR com detecção de piso (hit-test), anel-guia, escala real 1:1, girar e mover.
   • iPhone (Safari): gera um arquivo USDZ do próprio modelo no navegador e abre o AR Quick Look do iOS,
     com escala travada em tamanho real (#allowsContentScaling=0).
   • Computador: explica e oferece o link/QR para abrir no celular.
   Precisa de HTTPS no celular (exceto localhost). 'modelosHospedados' em data/ar.json permite usar arquivos .glb/.usdz prontos. */
import { DB } from './catalog.js';
import { construirCama } from './cama3d.js';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tx = (t, d = {}) => t.replace(/\{(\w+)\}/g, (_, k) => (d[k] != null ? d[k] : ''));

/* ---------- o que este aparelho consegue fazer ---------- */
export async function capacidades(w = window) {
  const n = w.navigator, ua = n.userAgent || '';
  const ios = /iPad|iPhone|iPod/.test(ua) || (n.platform === 'MacIntel' && n.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  let webxr = false; try { webxr = !!(n.xr && (await n.xr.isSessionSupported('immersive-ar'))); } catch (e) { webxr = false; }
  let quicklook = false; try { const a = w.document.createElement('a'); quicklook = !!(a.relList && a.relList.supports && a.relList.supports('ar')); } catch (e) { quicklook = false; }
  const h = (w.location && w.location.hostname) || '';
  return { ios, android, webxr, quicklook, seguro: !!w.isSecureContext, local: /^(localhost|127\.|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h) || h.endsWith('.local') };
}
export function escolherCaminho(c, cfg = DB.ar) {
  if (!cfg.ativo) return 'desligado';
  if (c.webxr && cfg.webxr) return 'webxr';
  if (c.ios && c.quicklook) return 'quicklook';
  if (c.android) return 'android-sem-xr';
  return 'desktop';
}
/* Android sem WebXR: Scene Viewer do Google, precisa de um .glb hospedado em HTTPS */
export function urlSceneViewer({ glb, titulo, voltar }) {
  return `intent://arvr.google.com/scene-viewer/1.0?file=${encodeURIComponent(glb)}&mode=ar_preferred&title=${encodeURIComponent(titulo)}#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;S.browser_fallback_url=${encodeURIComponent(voltar)};end;`;
}

/* ---------- posicionamento no chão (lógica pura, testável) ---------- */
export function aceitarHit(m, alturaOlhos) {
  const horizontal = m[5] > 0.85, abaixo = alturaOlhos - m[13] > 0.5;
  return { x: m[12], y: m[13], z: m[14], horizontal, piso: horizontal && abaixo };
}
export class PosicionadorAR {
  constructor() { this.reiniciar(); }
  reiniciar() { this.estado = 'procurando'; this.pos = null; this.rotY = 0; this.reticle = null; }
  hit(h) {
    this.reticle = h;
    if (this.estado === 'colocado') return;
    if (this.estado === 'movendo') { if (h && h.piso) this.pos = { x: h.x, y: h.y, z: h.z }; return; }
    this.estado = !h ? 'procurando' : h.piso ? 'pronto' : 'mesa';
  }
  colocar() { if (this.estado === 'pronto' && this.reticle) { this.pos = { x: this.reticle.x, y: this.reticle.y, z: this.reticle.z }; this.estado = 'colocado'; return true; } return false; }
  mover() { if (this.estado === 'colocado') { this.estado = 'movendo'; return true; } return false; }
  fixar() { if (this.estado === 'movendo') { this.estado = 'colocado'; return true; } return false; }
  girar(rad) { this.rotY = (this.rotY + rad) % (Math.PI * 2); }
}

/* ---------- exportação USDZ (iPhone) ---------- */
/* O exportador do three.js aceita 1 material por malha e não repete textura: dividimos as malhas por material,
   "assamos" a repetição nos UVs e usamos só MeshStandardMaterial. */
export function prepararParaExportar(THREE, raiz) {
  raiz.updateMatrixWorld(true);
  const copia = raiz.clone(true), porImagem = new Map();
  const texUnica = t => { if (!t || !t.image) return null; let u = porImagem.get(t.image); if (!u) { u = t.clone(); u.repeat.set(1, 1); u.needsUpdate = true; porImagem.set(t.image, u); } return u; };
  const malhas = []; copia.traverse(o => { if (o.isMesh) malhas.push(o); });
  malhas.forEach(o => {
    const pai = o.parent, g0 = o.geometry, partes = Array.isArray(o.material) ? g0.groups.map(g => ({ g, mat: o.material[g.materialIndex] })) : [{ g: null, mat: o.material }];
    pai.remove(o);
    partes.forEach(({ g, mat }) => {
      const geo = new THREE.BufferGeometry();
      Object.keys(g0.attributes).forEach(k => geo.setAttribute(k, g0.attributes[k].clone()));
      if (g0.index) geo.setIndex(new THREE.BufferAttribute(g ? g0.index.array.slice(g.start, g.start + g.count) : g0.index.array.slice(), 1));
      const rep = mat.map && mat.map.repeat;
      if (rep && (rep.x !== 1 || rep.y !== 1) && geo.attributes.uv) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * rep.x, uv.getY(i) * rep.y); }
      const nm = new THREE.MeshStandardMaterial({ color: mat.color ? mat.color.clone() : new THREE.Color(0xffffff), roughness: mat.roughness != null ? mat.roughness : 0.8, metalness: mat.metalness || 0, map: texUnica(mat.map) });
      const nova = new THREE.Mesh(geo, nm); nova.position.copy(o.position); nova.quaternion.copy(o.quaternion); nova.scale.copy(o.scale); pai.add(nova);
    });
  });
  copia.updateMatrixWorld(true);
  return copia;
}
export const adaptarExportador = (src, base) => src.replace(/from\s+['"]\.\.\/libs\/fflate\.module\.js['"]/, `from '${base}libs/fflate.module.js'`);
export async function carregarExportador(base = DB.ar.exportador.base) {
  const src = await (await fetch(base + 'exporters/USDZExporter.js')).text();
  const url = URL.createObjectURL(new Blob([adaptarExportador(src, base)], { type: 'text/javascript' }));
  try { return (await import(url)).USDZExporter; } finally { URL.revokeObjectURL(url); }
}
export async function gerarUSDZ(THREE, modelo, Exportador) {
  const cama = construirCama(THREE, modelo), raiz = new THREE.Group(); raiz.add(cama.group); raiz.scale.setScalar(0.01); /* cm → m */
  const bytes = await new Exportador().parse(prepararParaExportar(THREE, raiz));
  return new Blob([bytes], { type: 'model/vnd.usdz+zip' });
}

/* ---------- interface ---------- */
function folha(html) {
  let d = document.getElementById('dlgAR');
  if (!d) { d = document.createElement('dialog'); d.id = 'dlgAR'; d.className = 'dlg-ar'; document.body.appendChild(d); d.addEventListener('click', e => { if (e.target.closest('[data-fechar]') && d.close) d.close(); }); }
  d.innerHTML = `<div class="dlg-in"><button class="x" data-fechar aria-label="Fechar">×</button>${html}</div>`;
  if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute('open', '');
  return d;
}
function avisoDesktop(c) {
  const T = DB.ar.textos, url = location.href, qr = DB.ar.qr && DB.ar.qr.servico && !c.local ? DB.ar.qr.servico.replace('{url}', encodeURIComponent(url)) : '';
  const d = folha(`<h3>${esc(T.semSuporteTitulo)}</h3><p>${esc(T.semSuporteDesktop)}</p>${qr ? `<img class="ar-qr" src="${esc(qr)}" alt="QR code do link desta página" onerror="this.remove()">` : ''}
    <div class="ar-link"><input readonly value="${esc(url)}" aria-label="Link desta página"><button class="btn" data-copiar>${esc(T.copiar)}</button></div>
    ${c.local ? `<p class="aviso-demo">${esc(T.enderecoLocal)}</p>` : ''}${!c.seguro && !c.local ? `<p class="aviso-demo">${esc(T.semHttps)}</p>` : ''}`);
  d.querySelector('[data-copiar]').addEventListener('click', async e => { try { await navigator.clipboard.writeText(url); e.target.textContent = T.copiado; } catch (_) { d.querySelector('input').select(); } });
}
async function iniciarQuickLook(modelo, titulo, produtoId) {
  const T = DB.ar.textos, d = folha(`<h3>${esc(titulo)}</h3><p class="ar-st">${esc(T.preparando)}</p><div class="ar-barra"><i></i></div>`);
  const hosp = DB.ar.modelosHospedados[produtoId];
  try {
    const url = hosp && hosp.usdz ? hosp.usdz : URL.createObjectURL(await gerarUSDZ(window.THREE, modelo, await carregarExportador()));
    d.querySelector('.dlg-in').innerHTML = `<button class="x" data-fechar aria-label="Fechar">×</button><h3>${esc(titulo)}</h3><p>${esc(T.iosAjuda)}</p>
      <a class="btn grande ar-abrir" rel="ar" href="${esc(url)}#allowsContentScaling=0"><img alt="" width="1" height="1" src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==">${esc(T.abrirIos)}</a>`;
    setTimeout(() => { const a = d.querySelector('.ar-abrir'); if (a) a.click(); }, 150); /* tenta abrir sozinho; o botão garante */
  } catch (e) { d.querySelector('.dlg-in').innerHTML = `<button class="x" data-fechar aria-label="Fechar">×</button><h3>${esc(titulo)}</h3><p>${esc(T.erro)}</p>`; }
}
function androidSemXR(c, titulo, produtoId) {
  const T = DB.ar.textos, hosp = DB.ar.modelosHospedados[produtoId];
  if (hosp && hosp.glb) { location.href = urlSceneViewer({ glb: hosp.glb, titulo, voltar: location.href }); return; }
  folha(`<h3>${esc(T.semSuporteTitulo)}</h3><p>${esc(T.semSuporteAndroid)}</p>${!c.seguro ? `<p class="aviso-demo">${esc(T.semHttps)}</p>` : ''}`);
}

/* ---------- WebXR (Android) ---------- */
async function iniciarWebXR(modelo, titulo) {
  const THREE = window.THREE, T = DB.ar.textos, cama = construirCama(THREE, { ...modelo });
  const ui = document.createElement('div'); ui.className = 'ar-ui'; ui.style.display = 'none';
  ui.innerHTML = `<div class="ar-topo"><button class="ar-x" aria-label="Fechar AR">×</button><div class="ar-dica" id="arDica"></div></div>
    <div class="ar-baixo"><div class="ar-escala">${esc(tx(T.escala, { largura: modelo.w, comprimento: modelo.l }))}</div>
    <div class="ar-botoes"><button id="arColocar" class="btn">Colocar aqui</button><button id="arMover" class="btn ghost-claro" hidden>Mover</button><button id="arFixar" class="btn" hidden>Fixar</button>
    <button id="arGirE" class="ar-ic" aria-label="Girar à esquerda" hidden>↺</button><button id="arGirD" class="ar-ic" aria-label="Girar à direita" hidden>↻</button><button id="arBau" class="btn ghost-claro" hidden>Abrir baú</button></div></div>`;
  document.body.appendChild(ui);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.xr.enabled = true; renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb0b0a8, 0.9));
  const sol = new THREE.DirectionalLight(0xffffff, 1.1); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); Object.assign(sol.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5, near: 0.1, far: 12 }); scene.add(sol, sol.target);
  const raiz = new THREE.Group(); raiz.scale.setScalar(0.01); raiz.visible = false; raiz.add(cama.group); scene.add(raiz);
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.ShadowMaterial({ opacity: 0.32 })); chao.rotation.x = -Math.PI / 2; chao.position.y = 0.05; chao.receiveShadow = true; raiz.add(chao);
  const reticle = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.18, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff })); reticle.matrixAutoUpdate = false; reticle.visible = false; scene.add(reticle);
  const sessao = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test'], optionalFeatures: ['dom-overlay', 'local-floor'], domOverlay: { root: ui } });
  renderer.xr.setReferenceSpaceType('local'); await renderer.xr.setSession(sessao); ui.style.display = '';
  const viewer = await sessao.requestReferenceSpace('viewer'), fonte = await sessao.requestHitTestSource({ space: viewer });
  const P = new PosicionadorAR(); let anim = 0, animT = 0;
  const q = s => ui.querySelector(s), mostrar = (el, v) => { el.hidden = !v; };
  ui.addEventListener('beforexrselect', e => e.preventDefault());
  q('.ar-x').onclick = () => sessao.end();
  q('#arColocar').onclick = () => P.colocar(); q('#arMover').onclick = () => P.mover(); q('#arFixar').onclick = () => P.fixar();
  q('#arGirE').onclick = () => P.girar(-Math.PI / 12); q('#arGirD').onclick = () => P.girar(Math.PI / 12);
  q('#arBau').onclick = e => { animT = animT ? 0 : 1; e.target.textContent = animT ? 'Fechar baú' : 'Abrir baú'; };
  let x0 = null; ui.addEventListener('pointerdown', e => { if (!e.target.closest('button')) x0 = e.clientX; });
  ui.addEventListener('pointermove', e => { if (x0 != null && P.estado === 'colocado') { P.girar((e.clientX - x0) * 0.012); x0 = e.clientX; } });
  ui.addEventListener('pointerup', () => { x0 = null; });
  const hip = new THREE.Vector3();
  renderer.setAnimationLoop((t, frame) => {
    if (frame) {
      const ref = renderer.xr.getReferenceSpace(), res = frame.getHitTestResults(fonte); let h = null;
      if (res.length) { const pose = res[0].getPose(ref), vp = frame.getViewerPose(ref); if (pose) { h = aceitarHit(pose.transform.matrix, vp ? vp.transform.position.y : 1.5); reticle.matrix.fromArray(pose.transform.matrix); } }
      P.hit(h);
      reticle.visible = !!h && P.estado !== 'colocado';
      if (P.pos) { raiz.position.set(P.pos.x, P.pos.y, P.pos.z); raiz.visible = true; sol.position.set(P.pos.x + 1.2, P.pos.y + 3.2, P.pos.z + 1.0); sol.target.position.copy(raiz.position); }
      raiz.rotation.y = P.rotY;
      const e = P.estado; q('#arDica').textContent = e === 'procurando' ? T.procurando : e === 'mesa' ? T.mesa : e === 'pronto' ? T.pronto : e === 'movendo' ? T.mover : T.colocado;
      mostrar(q('#arColocar'), e === 'pronto' || e === 'mesa' || e === 'procurando'); q('#arColocar').disabled = e !== 'pronto';
      mostrar(q('#arMover'), e === 'colocado'); mostrar(q('#arFixar'), e === 'movendo'); mostrar(q('#arGirE'), e === 'colocado'); mostrar(q('#arGirD'), e === 'colocado'); mostrar(q('#arBau'), e === 'colocado' && !!cama.lidG);
      if (Math.abs(animT - anim) > 0.002) { anim += (animT - anim) * 0.1; cama.aplicar(anim); }
    }
    renderer.render(scene, camera);
  });
  sessao.addEventListener('end', () => { renderer.setAnimationLoop(null); renderer.dispose(); ui.remove(); });
  return sessao;
}

/* ---------- ponto de entrada ---------- */
export async function abrirAR(modelo, { titulo = 'Cama', produtoId = '' } = {}) {
  const c = await capacidades(), caminho = escolherCaminho(c);
  try {
    if (caminho === 'webxr') return await iniciarWebXR(modelo, titulo);
    if (caminho === 'quicklook') return await iniciarQuickLook(modelo, titulo, produtoId);
    if (caminho === 'android-sem-xr') return androidSemXR(c, titulo, produtoId);
    return avisoDesktop(c);
  } catch (e) { folha(`<h3>${esc(titulo)}</h3><p>${esc(DB.ar.textos.erro)}</p>`); }
}
