/* abertura.js — a abertura da home: céu estrelado, texto animado e a cama sendo MONTADA em 3D diante do cliente
   (base cai, colchão desce, roupa de cama pousa) e depois gira devagar, reagindo ao mouse/dedo.
   Usa o mesmo desenho realista do produto (cama3d.js). Respeita "reduzir movimento" e pausa fora da tela. */
import { DB, BRL, modelo3D, cfgDoProduto, produtoPorId, nomeDoConfig, menorPreco } from './catalog.js';
import { construirCama } from './cama3d.js';
import { abrirAR } from './ar.js';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const c01 = x => Math.max(0, Math.min(1, x));
const outBack = x => { x = c01(x); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const outCubic = x => 1 - Math.pow(1 - c01(x), 3);

/* linha do tempo da montagem (t em segundos): cada camada cai de cima com um leve "quique" */
export function linhaDoTempo(t) {
  const D = 260, camada = (ini, dur) => ({ y: D * (1 - outBack((t - ini) / dur)), visivel: t >= ini });
  return { base: camada(0.25, 1.1), colchao: camada(1.0, 1.1), roupa: camada(1.75, 1.1), fim: t >= 3.0, giro: 0.75 + 0.55 * (1 - outCubic(t / 3.2)), dist: 1 + 0.5 * (1 - outCubic(t / 3.2)) };
}

export function aberturaHTML() {
  const A = DB.home.abertura, preco = menorPreco(A.categoriaPreco);
  const palavras = A.titulo.split(/(\{\{.+?\}\})/).filter(Boolean).flatMap(p => p.startsWith('{{') ? [`<span class="ab-dest">${p.slice(2, -2).split(' ').map(w => `<span class="ab-p" style="--i:@@">${esc(w)}</span>`).join(' ')}</span>`] : p.trim().split(/\s+/).map(w => `<span class="ab-p" style="--i:@@">${esc(w)}</span>`));
  let i = 0; const titulo = palavras.join(' ').replace(/@@/g, () => i++);
  const estrelas = Array.from({ length: 46 }, (_, k) => { const a = (k * 9301 + 49297) % 233280 / 233280, b = (k * 7919 + 1013) % 233280 / 233280, c = (k * 3331 + 211) % 233280 / 233280; return `<i class="ab-es" style="--x:${(a * 100).toFixed(1)}%;--y:${(b * 100).toFixed(1)}%;--d:${(c * 4).toFixed(1)}s;--s:${(1 + c * 2.2).toFixed(1)}px"></i>`; }).join('');
  return `<section class="abertura" id="abertura" aria-label="Abertura"><div class="ab-fundo" aria-hidden="true"><span class="ab-lua"></span>${estrelas}<span class="ab-brilho"></span></div>
   <div class="w ab-in"><div class="ab-texto"><span class="ab-selo">${esc(A.selo)}</span><h1>${titulo}</h1><p>${esc(A.subtitulo)}</p>
   <div class="ab-cta"><a class="btn claro" href="#/monte">${esc(A.botaoMontar)}</a><button class="btn ghost-claro" id="abAR"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l9 5v10l-9 5-9-5V7zM12 12l9-5M12 12v10M12 12L3 7"/></svg>${esc(A.botaoAR)}</button></div>
   <ul class="ab-sel">${DB.loja.beneficios.slice(0, 3).map(b => `<li>${esc(b.titulo)}</li>`).join('')}</ul></div>
   <div class="ab-palco"><div class="ab-3d" id="ab3d" role="img" aria-label="Cama em 3D sendo montada"></div>
   ${preco ? `<div class="ab-chip c1"><small>conjuntos a partir de</small><b>${BRL(preco)}</b></div>` : ''}<div class="ab-chip c2"><b>360°</b><small>gire e aproxime</small></div><div class="ab-chip c3"><b>AR</b><small>no seu quarto</small></div></div></div>
   <a class="ab-rolar" href="#s-mais-vendidos"><span>${esc(A.rolar)}</span><i></i></a></section>`;
}

export function iniciarAbertura(raiz) {
  const A = DB.home.abertura, produto = produtoPorId(A.produtoDestaque), cfg = cfgDoProduto(produto), modelo = modelo3D(cfg, true);
  const bAR = document.getElementById('abAR');
  if (bAR) bAR.addEventListener('click', () => abrirAR(modelo3D(cfg, true), { titulo: nomeDoConfig(cfg), produtoId: produto.id }));
  const THREE = window.THREE; let parado = false, raf = 0, renderer = null;
  const reduz = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
  const falha = () => { raiz.classList.add('sem3d'); return { parar() {} }; };
  if (!THREE) return falha();
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { return falha(); }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setClearColor(0x000000, 0);
  renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.86;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; raiz.appendChild(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 1, 4000);
  const probe = new THREE.LightProbe(); probe.sh.coefficients[0].set(0.55, 0.58, 0.55); probe.sh.coefficients[1].set(0.25, 0.27, 0.25); scene.add(probe);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x7fae8f, 0.2));
  const sol = new THREE.DirectionalLight(0xfffaf2, 1.0); sol.position.set(230, 380, 210); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0004;
  Object.assign(sol.shadow.camera, { left: -300, right: 300, top: 300, bottom: -300, near: 10, far: 1200 }); scene.add(sol);
  const rim = new THREE.DirectionalLight(0x9fe8bf, 0.75); rim.position.set(-240, 160, -200); scene.add(rim);
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.ShadowMaterial({ opacity: 0.4 })); chao.rotation.x = -Math.PI / 2; chao.receiveShadow = true; scene.add(chao);
  function radial(c0, c1) { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'), r = g.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, `rgb(${c0},${c0},${c0})`); r.addColorStop(0.6, `rgb(${c1},${c1},${c1})`); r.addColorStop(1, 'rgb(0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(cv); }
  const cama = construirCama(THREE, modelo); scene.add(cama.group);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(300, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color('#3fd07f').convertSRGBToLinear(), alphaMap: radial(120, 50), transparent: true, opacity: 0.45, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = -0.2; scene.add(glow);
  const cs = new THREE.Mesh(new THREE.PlaneGeometry(modelo.w + 80, modelo.l + 80), new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: radial(200, 90), transparent: true, depthWrite: false, toneMapped: false })); cs.rotation.x = -Math.PI / 2; cs.position.y = 0.1; scene.add(cs);
  let fit = 420; const cy = cama.cy;
  const medir = () => { const w = raiz.clientWidth, h = raiz.clientHeight; if (!w || !h) return; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); fit = cama.ext * 0.92 / (2 * Math.tan(Math.PI * 32 / 360) * Math.min(1, w / h)); };
  if (window.ResizeObserver) new ResizeObserver(medir).observe(raiz); medir();
  let px = 0, py = 0, sx = 0, sy = 0, visivel = true, t0 = null;
  const area = raiz.closest('.abertura') || raiz;
  area.addEventListener('pointermove', e => { const r = area.getBoundingClientRect(); px = ((e.clientX - r.left) / r.width - 0.5) * 2; py = ((e.clientY - r.top) / r.height - 0.5) * 2; });
  if (window.IntersectionObserver) new IntersectionObserver(e => { visivel = e[0].isIntersecting; }).observe(raiz);
  function quadro(agora) {
    if (parado) return; raf = requestAnimationFrame(quadro);
    if (!visivel || document.hidden || !raiz.clientWidth) return;
    if (t0 == null) t0 = agora; const t = reduz ? 99 : (agora - t0) / 1000, L = linhaDoTempo(t);
    [['base', cama.camadas.gBase], ['colchao', cama.camadas.gCol], ['roupa', cama.camadas.gRoupa]].forEach(([k, g]) => { g.visible = L[k].visivel; g.position.y = L[k].y; });
    cs.material.opacity = c01((t - 0.2) / 1.2); glow.material.opacity = 0.2 + 0.25 * c01(t / 2.5);
    sx += (px - sx) * 0.06; sy += (py - sy) * 0.06;
    const th = L.giro + (reduz ? 0 : Math.max(0, t - 3.2) * 0.09) + sx * 0.35, ph = 1.1 - sy * 0.1, d = fit * L.dist;
    camera.position.set(d * Math.sin(ph) * Math.sin(th), cy + d * Math.cos(ph), d * Math.sin(ph) * Math.cos(th)); camera.lookAt(0, cy + 2, 0);
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(quadro);
  return {
    parar() { parado = true; cancelAnimationFrame(raf); renderer.dispose(); if (renderer.domElement.parentNode) renderer.domElement.remove(); },
    _estado: () => ({ cama, linhaDoTempo })
  };
}
