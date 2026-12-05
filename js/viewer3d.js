/* viewer3d.js
   Visualizador 3D do produto (three.js pelo CDN): câmera, luz de estúdio, sombras, medidas e interação.
   A cama em si vem de cama3d.js (o mesmo desenho usado na abertura da home e no AR).
   Interação: arrastar gira · botões + e − (ou Ctrl+rolagem) aproximam · tocar na cama abre o baú / puxa a auxiliar. */
import { construirCama } from './cama3d.js';

export function criarViewer(host) {
  const THREE = window.THREE;
  if (!THREE) { host.innerHTML = '<p class="v-erro">Não foi possível carregar o visualizador 3D. Você ainda pode montar o produto e ver o preço.</p>'; return null; }
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
  catch (e) { host.innerHTML = '<p class="v-erro">Seu navegador não suporta o visualizador 3D. Você ainda pode montar o produto e ver o preço.</p>'; return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, 1, 4000);
  /* luz de estúdio: sonda de luz (ambiente "de céu" mais claro em cima), luz principal quente com sombra e preenchimento suave; sem tom azul */
  const probe = new THREE.LightProbe(); probe.sh.coefficients[0].set(0.58, 0.59, 0.57); probe.sh.coefficients[1].set(0.26, 0.27, 0.25); probe.sh.coefficients[3].set(0.05, 0.05, 0.05); scene.add(probe);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xa9a9a4, 0.22));
  const sol = new THREE.DirectionalLight(0xfffaf2, 1.2); sol.position.set(230, 380, 210); sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0004; sol.shadow.radius = 3;
  Object.assign(sol.shadow.camera, { left: -300, right: 300, top: 300, bottom: -300, near: 10, far: 1200 }); scene.add(sol);
  const luz2 = new THREE.DirectionalLight(0xf4f2ea, 0.34); luz2.position.set(-260, 170, -130); scene.add(luz2);
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.ShadowMaterial({ opacity: 0.26 }));
  chao.rotation.x = -Math.PI / 2; chao.receiveShadow = true; scene.add(chao);
  const group = new THREE.Group(); scene.add(group);

  const LID_MAX = 1.25;
  let m = null, cama = null, rotulos = [], anim = 0, animT = 0, ext = 300, fit = 420, cy = 30, chaveDim = '', visivel = true;
  const V = { th: 0.7, ph: 1.0, d: 420 }, T = { th: 0.7, ph: 1.0, d: 420 };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lim = () => [Math.max(60, fit * 0.16), fit * 1.8];

  function limpar(o) {
    while (o.children.length) { const k = o.children.pop(); limpar(k); if (k.geometry) k.geometry.dispose(); [].concat(k.material || []).forEach(x => { ['map', 'bumpMap', 'alphaMap'].forEach(c => { if (x[c]) x[c].dispose(); }); x.dispose(); }); }
  }
  function cv(w, h, draw) { try { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; } catch (e) { return null; } }
  function texA(c) { if (!c) return null; const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; }
  /* degradê radial em tons de cinza usado como mapa de transparência (evita a franja escura do alpha) */
  const cvRadial = (centro, meio) => cv(128, 128, (g, w, h) => { const r = g.createRadialGradient(64, 64, 6, 64, 64, 64); r.addColorStop(0, `rgb(${centro},${centro},${centro})`); r.addColorStop(0.6, `rgb(${meio},${meio},${meio})`); r.addColorStop(1, 'rgb(0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
  function ajustarEnquadramento() {
    const asp = renderer.domElement.clientWidth / Math.max(1, renderer.domElement.clientHeight);
    fit = ext * 1.15 / (2 * Math.tan(Math.PI * 35 / 360) * Math.min(1, asp || 1));
  }

  /* ---------- medidas (cotas) em volta da cama ---------- */
  const camadaCotas = (() => { const d = document.createElement('div'); d.className = 'cotas'; (host.parentNode || host).appendChild(d); return d; })();
  function cotas(W, L, H) {
    const mt = new THREE.LineBasicMaterial({ color: 0x2f4a38 }), pts = [], seg = (a, b) => pts.push(...a, ...b);
    const zf = L / 2 + 18, xr = W / 2 + 18, t = 4;
    seg([-W / 2, 0.4, zf], [W / 2, 0.4, zf]); seg([-W / 2, 0.4, zf - t], [-W / 2, 0.4, zf + t]); seg([W / 2, 0.4, zf - t], [W / 2, 0.4, zf + t]);
    seg([xr, 0.4, -L / 2], [xr, 0.4, L / 2]); seg([xr - t, 0.4, -L / 2], [xr + t, 0.4, -L / 2]); seg([xr - t, 0.4, L / 2], [xr + t, 0.4, L / 2]);
    const xl = -W / 2 - 18; seg([xl, 0, zf], [xl, H, zf]); seg([xl - t, 0, zf], [xl + t, 0, zf]); seg([xl - t, H, zf], [xl + t, H, zf]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    group.add(new THREE.LineSegments(g, mt));
    const defs = [[`${W} cm`, 0, 0.4, zf + 2], [`${L} cm`, xr + 2, 0.4, 0], [`${Math.round(H)} cm`, xl, H / 2, zf]];
    camadaCotas.innerHTML = defs.map(d => `<span class="cota">${d[0]}</span>`).join('');
    rotulos = [...camadaCotas.children].map((el, i) => ({ el, pos: new THREE.Vector3(defs[i][1], defs[i][2], defs[i][3]) }));
  }
  const semCotas = () => { camadaCotas.innerHTML = ''; rotulos = []; };

  function montar() {
    limpar(group); semCotas(); cama = null;
    if (!m) return;
    cama = construirCama(THREE, m); group.add(cama.group);
    if (!m.espelho) {
      const W = m.w, L = m.l;
      const ts = new THREE.CanvasTexture(cvRadial(190, 90)), sombra = new THREE.Mesh(new THREE.PlaneGeometry(W + 70, L + 70), new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: ts, transparent: true, depthWrite: false, toneMapped: false }));
      sombra.rotation.x = -Math.PI / 2; sombra.position.y = 0.1; group.add(sombra);
      const tp = new THREE.CanvasTexture(cvRadial(255, 200)), piso = new THREE.Mesh(new THREE.CircleGeometry(340, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color('#f3f5f0').convertSRGBToLinear(), alphaMap: tp, transparent: true, depthWrite: false, toneMapped: false }));
      piso.rotation.x = -Math.PI / 2; piso.position.y = -0.1; group.add(piso);
      cotas(W, L, cama.altura);
    }
    ext = cama.ext; cy = cama.cy; finalizar(m.espelho ? 'espelho' : m.w + 'x' + m.l + (m.bau ? 'b' : '') + (m.aux ? 'a' : ''));
  }
  function finalizar(chave) {
    ajustarEnquadramento();
    if (chave !== chaveDim) { chaveDim = chave; T.d = fit; animT = 0; anim = 0; }
    T.d = clamp(T.d, ...lim());
    group.scale.setScalar(0.94); aplicarAnim(); avisar();
  }
  const aplicarAnim = () => { if (cama) cama.aplicar(anim); };
  const animavel = () => !!(cama && (cama.lidG || cama.auxG));
  function alternar() {
    if (!animavel()) return;
    animT = animT > 0 ? 0 : 1;
    if (animT) T.ph = Math.min(T.ph, 0.85);
    avisar();
  }
  function dica() {
    if (cama && cama.lidG) return animT > 0 ? 'Toque na cama para fechar o baú' : 'Toque na cama para abrir o baú';
    if (cama && cama.auxG) return animT > 0 ? 'Toque na cama para guardar a cama auxiliar' : 'Toque na cama para puxar a cama auxiliar';
    return '';
  }
  const avisar = () => host.dispatchEvent(new CustomEvent('viewer-dica'));

  /* ---------- interação ---------- */
  const el = renderer.domElement, ptr = new Map(), rc = new THREE.Raycaster(); let mv = 0;
  el.tabIndex = 0; el.setAttribute('role', 'img');
  el.setAttribute('aria-label', 'Produto em 3D. Setas giram, + e - aproximam. Enter abre o baú quando houver.');
  el.addEventListener('keydown', e => {
    const k = e.key, [a, b] = lim();
    if (k === 'ArrowLeft') T.th -= 0.2; else if (k === 'ArrowRight') T.th += 0.2;
    else if (k === 'ArrowUp') T.ph = clamp(T.ph - 0.1, 0.1, 1.62); else if (k === 'ArrowDown') T.ph = clamp(T.ph + 0.1, 0.1, 1.62);
    else if (k === '+' || k === '=') T.d = clamp(T.d * 0.85, a, b); else if (k === '-') T.d = clamp(T.d * 1.15, a, b);
    else if (k === 'Enter' || k === ' ') alternar(); else return;
    e.preventDefault();
  });
  el.addEventListener('pointerdown', e => { try { el.setPointerCapture(e.pointerId); } catch (_) {} ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 1) mv = 0; });
  el.addEventListener('pointermove', e => {
    const p = ptr.get(e.pointerId); if (!p) return; const [a, b] = lim();
    mv += Math.abs(e.clientX - p[0]) + Math.abs(e.clientY - p[1]);
    if (ptr.size === 1) { T.th -= (e.clientX - p[0]) * 0.008; T.ph = clamp(T.ph - (e.clientY - p[1]) * 0.006, 0.1, 1.62); }
    else { const o = [...ptr].find(([id]) => id !== e.pointerId)[1]; T.d = clamp(T.d * Math.hypot(p[0] - o[0], p[1] - o[1]) / Math.max(1, Math.hypot(e.clientX - o[0], e.clientY - o[1])), a, b); }
    ptr.set(e.pointerId, [e.clientX, e.clientY]);
  });
  el.addEventListener('pointerup', e => {
    const unico = ptr.size === 1 && ptr.has(e.pointerId); ptr.delete(e.pointerId);
    if (unico && mv < 8 && animavel()) {
      const r = el.getBoundingClientRect();
      rc.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }, camera);
      if (rc.intersectObjects(cama.group.children, true).length) alternar();
    }
  });
  ['pointercancel', 'pointerleave'].forEach(n => el.addEventListener(n, e => ptr.delete(e.pointerId)));
  /* A rolagem comum NÃO é capturada, para não atrapalhar a navegação. Zoom: Ctrl+rolagem ou botões. */
  el.addEventListener('wheel', e => { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); const [a, b] = lim(); T.d = clamp(T.d * (1 + e.deltaY * 0.0012), a, b); }, { passive: false });

  const redimensionar = () => {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); ajustarEnquadramento();
  };
  if (window.ResizeObserver) new ResizeObserver(redimensionar).observe(host); else addEventListener('resize', redimensionar);
  redimensionar();
  if (window.IntersectionObserver) new IntersectionObserver(e => { visivel = e[0].isIntersecting; }).observe(host);

  const tmp = new THREE.Vector3();
  function posicionarRotulos() {
    const w = host.clientWidth, h = host.clientHeight;
    rotulos.forEach(r => {
      tmp.copy(r.pos).applyMatrix4(group.matrixWorld).project(camera);
      const vis = tmp.z < 1 && Math.abs(tmp.x) < 1.1 && Math.abs(tmp.y) < 1.1;
      r.el.style.display = vis ? '' : 'none'; if (vis) r.el.style.transform = `translate(${((tmp.x * 0.5 + 0.5) * w).toFixed(1)}px,${((-tmp.y * 0.5 + 0.5) * h).toFixed(1)}px) translate(-50%,-50%)`;
    });
  }
  (function loop() {
    requestAnimationFrame(loop);
    if (!visivel || !m || !host.clientWidth) return;
    V.th += (T.th - V.th) * 0.14; V.ph += (T.ph - V.ph) * 0.14; V.d += (T.d - V.d) * 0.12;
    if (Math.abs(animT - anim) > 0.002) { anim += (animT - anim) * 0.09; aplicarAnim(); }
    const s = group.scale.x; if (s < 0.999) group.scale.setScalar(s + (1 - s) * 0.18);
    const lid = !!(cama && cama.lidG), k = 1 + anim * (lid ? 0.3 : 0.1), ty = cy + anim * (lid ? 45 : 0);
    camera.position.set(V.d * k * Math.sin(V.ph) * Math.sin(V.th), ty + V.d * k * Math.cos(V.ph), V.d * k * Math.sin(V.ph) * Math.cos(V.th));
    camera.lookAt(0, ty, 0); camera.updateMatrixWorld(); group.updateMatrixWorld(true); renderer.render(scene, camera); posicionarRotulos();
  })();

  return {
    atualizar(modelo) { m = modelo; montar(); },
    resetar() { T.th = m && m.espelho ? 0.35 : 0.7; T.ph = 1.0; T.d = fit; animT = 0; },
    zoom(f) { const [a, b] = lim(); T.d = clamp(T.d * f, a, b); },
    alternar, dica, animavel,
    /* ganchos para teste: posiciona a câmera/animação sem esperar a suavização */
    _pose(th, ph, d, a) { T.th = V.th = th; T.ph = V.ph = ph; if (d) T.d = V.d = d; if (a != null) { animT = anim = a; aplicarAnim(); } group.scale.setScalar(1); },
    _estado: () => ({ anim, animT, cama, lidG: cama && cama.lidG, auxG: cama && cama.auxG, pist: cama ? cama.pist : [], group: cama ? cama.group : group, camera, T, rotulos, fit: () => fit })
  };
}
