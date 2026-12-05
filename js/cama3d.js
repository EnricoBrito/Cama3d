/* cama3d.js
   Constrói o modelo 3D da cama (só geometria e materiais: sem renderizador e sem cena).
   É usado em três lugares com o mesmo desenho: o visualizador do produto, a abertura da home,
   e a realidade aumentada (WebXR no Android e arquivo USDZ no iPhone). Recebe o objeto THREE por parâmetro.
   Unidade: centímetros. Origem: centro da cama, no chão (y = 0).
   modelo m = { roupa, espelho, w, l, base, bau, unido, aux, blind, bip, interior:'tnt'|'suede', colchao:'d28'|'d33'|null,
                cor3d:{lado,topo,linha}, hex, pes, corpo, alt:{colchao:{d28,d33}} }
   Acabamento: quinas arredondadas, camurça com grão e costura, saia preta, colchão matelassê com almofadas de
   volume real (geometria), travesseiros, roupa de cama, puxadores e pistões, etiqueta bordada. */
export function construirCama(THREE, m, o = {}) {
  const group = new THREE.Group(), gBase = new THREE.Group(), gCol = new THREE.Group(), gRoupa = new THREE.Group();
  group.add(gBase, gCol, gRoupa);
  gBase.name = 'base'; gCol.name = 'colchao'; gRoupa.name = 'roupa';
  let alvo = gBase, lidG = null, auxG = null; const pist = [];
  const LID_MAX = 1.25, Y = new THREE.Vector3(0, 1, 0);
  const cor = h => new THREE.Color(h).convertSRGBToLinear();

  /* ---------- texturas geradas no navegador ---------- */
  function cv(w, h, draw) { try { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; } catch (e) { return null; } }
  function tex(c, rx, ry, tileY, srgb = true) {
    if (!c) return null;
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.wrapT = tileY ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    t.repeat.set(rx, ry); t.anisotropy = 8; if (srgb) t.encoding = THREE.sRGBEncoding; return t;
  }
  const escurecer = (hex, f) => '#' + new THREE.Color(hex).multiplyScalar(f).getHexString();
  const memo = {}; const unico = (k, f) => memo[k] || (memo[k] = f());
  /* camurça: fibras curtas + granulado; costura dupla opcional perto do topo */
  const cvTecido = (hex, costura) => unico('t' + hex + costura, () => cv(256, 256, (g, w, h) => {
    g.fillStyle = hex; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4500; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.055)' : 'rgba(0,0,0,.07)'; g.fillRect(Math.random() * w, Math.random() * h, 1.6, 1.6); }
    for (let i = 0; i < 1100; i++) { const x = Math.random() * w, y = Math.random() * h, a = Math.random() * 6.28, l = 3 + Math.random() * 6; g.strokeStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.09)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    if (costura) {
      g.setLineDash([]); g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 24); g.lineTo(w, 24); g.stroke();
      g.setLineDash([13, 8]); g.strokeStyle = escurecer(hex, 0.55); g.lineWidth = 3; g.beginPath(); g.moveTo(0, 30); g.lineTo(w, 30); g.stroke();
      g.setLineDash([]); g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 20); g.lineTo(w, 20); g.stroke();
    }
  }));
  const matTec = (c, rx, ry, tileY, bump = 1.2, rough = 0.94) => { const t = tex(c, rx, ry, tileY); return new THREE.MeshStandardMaterial({ color: t ? 0xffffff : 0x888888, map: t, bumpMap: t, bumpScale: bump, roughness: rough }); };
  /* ordem das faces do BoxGeometry: +x, -x, +y, -y, +z, -z */
  function tecidoFaces(hex, w, h, l, costura) {
    const lado = cvTecido(hex, costura), topo = cvTecido(hex, false);
    return [matTec(lado, l / 30, 1, false), matTec(lado, l / 30, 1, false), matTec(topo, w / 30, l / 30, true), matTec(topo, w / 30, l / 30, true), matTec(lado, w / 30, 1, false), matTec(lado, w / 30, 1, false)];
  }
  const tecidoSimples = (hex, rx, ry) => matTec(cvTecido(hex, false), rx, ry, true);
  const cvTNT = () => unico('tnt', () => cv(256, 256, (g, w, h) => {
    g.fillStyle = '#3b3a37'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { const x = Math.random() * w, y = Math.random() * h, a = Math.random() * 3.14, l = 4 + Math.random() * 10; g.strokeStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.16)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  }));
  /* lateral do colchão: viés com vivo (cordão) em cima e embaixo + costura */
  const cvLadoColchao = (lado, linha) => cv(256, 256, (g, w, h) => {
    g.fillStyle = lado; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3200; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.05)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 1); }
    [14, 242].forEach(y => { g.fillStyle = linha; g.fillRect(0, y - 5, w, 10); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(0, y - 4, w, 2); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, y + 3, w, 2); });
    g.setLineDash([9, 7]); g.strokeStyle = linha; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 30); g.lineTo(w, 30); g.moveTo(0, 226); g.lineTo(w, 226); g.stroke();
  });
  /* topo matelassê: peça de s × s cm; costura em X; luz nos centros das almofadas (pontos médios das bordas) */
  const cvQuilt = (topo, linha) => cv(256, 256, (g, w, h) => {
    g.fillStyle = topo; g.fillRect(0, 0, w, h);
    [[w / 2, 0], [0, h / 2], [w, h / 2], [w / 2, h]].forEach(([x, y]) => { const r = g.createRadialGradient(x, y, 4, x, y, w * 0.42); r.addColorStop(0, 'rgba(255,255,255,.26)'); r.addColorStop(1, 'rgba(0,0,0,.08)'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
    for (let i = 0; i < 3500; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.05)'; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); }
    const X = () => { g.beginPath(); g.moveTo(-8, -8); g.lineTo(w + 8, h + 8); g.moveTo(-8, h + 8); g.lineTo(w + 8, -8); g.stroke(); };
    g.setLineDash([]); g.strokeStyle = 'rgba(0,0,0,.20)'; g.lineWidth = 9; X(); g.setLineDash([11, 7]); g.strokeStyle = linha; g.lineWidth = 3.2; X();
  });
  const cvLinho = hex => unico('l' + hex, () => cv(256, 256, (g, w, h) => {
    g.fillStyle = hex; g.fillRect(0, 0, w, h);
    for (let i = 0; i < h; i += 3) { g.fillStyle = i % 6 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.05)'; g.fillRect(0, i, w, 1); }
    for (let i = 0; i < w; i += 3) { g.fillStyle = i % 6 ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.04)'; g.fillRect(i, 0, 1, h); }
    for (let i = 0; i < 1800; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.06)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 1); }
  }));
  const matLinho = (hex, rx, ry) => matTec(cvLinho(hex), rx, ry, true, 0.5, 0.96);
  const cvEtiqueta = (txt, bg, fg, borda) => cv(256, 128, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = borda || 'rgba(0,0,0,.25)'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
    g.fillStyle = fg; g.font = 'bold 36px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2);
  });

  /* ---------- geometria: caixa com quinas arredondadas e UV por face ---------- */
  function rgeo(w, h, l, r) {
    r = Math.max(0.05, Math.min(r, w / 2 - 0.01, h / 2 - 0.01, l / 2 - 0.01));
    const seg = 5, g = new THREE.BoxGeometry(1, 1, 1, seg, seg, seg), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    const half = 0.5 / seg, bx = w / 2 - r, by = h / 2 - r, bz = l / 2 - r, per = (seg + 1) * (seg + 1), v = new THREE.Vector3(), nn = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      nn.set(v.x - Math.sign(v.x) * half, v.y - Math.sign(v.y) * half, v.z - Math.sign(v.z) * half).normalize();
      const X = bx * Math.sign(v.x) + nn.x * r, Yy = by * Math.sign(v.y) + nn.y * r, Z = bz * Math.sign(v.z) + nn.z * r;
      p.setXYZ(i, X, Yy, Z); n.setXYZ(i, nn.x, nn.y, nn.z);
      const f = Math.floor(i / per);
      if (f < 2) uv.setXY(i, (Z + l / 2) / l, (Yy + h / 2) / h); else if (f < 4) uv.setXY(i, (X + w / 2) / w, (Z + l / 2) / l); else uv.setXY(i, (X + w / 2) / w, (Yy + h / 2) / h);
    }
    return g;
  }
  function rb(w, h, l, r, mt, x, y, z, pai, sombra = true) {
    const ob = new THREE.Mesh(rgeo(w, h, l, r), mt); ob.position.set(x, y + h / 2, z); ob.castShadow = sombra; ob.receiveShadow = true; (pai || alvo).add(ob); return ob;
  }
  function caixa(w, h, l, mt, x, y, z, pai) {
    const ob = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), mt); ob.position.set(x, y + h / 2, z); ob.castShadow = ob.receiveShadow = true; (pai || alvo).add(ob); return ob;
  }
  const lisa = (hex, rough = 0.6, metal = 0) => new THREE.MeshStandardMaterial({ color: cor(hex), roughness: rough, metalness: metal });
  /* almofadas do colchão: cada "gomo" do matelassê é um relevo de verdade (não só textura) */
  function topoPuff(w, l, s, amp, passo) {
    const nx = Math.max(8, Math.round(w / passo)), nz = Math.max(8, Math.round(l / passo));
    const g = new THREE.PlaneGeometry(w, l, nx, nz); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), u = (x + z) / s, v = (x - z) / s, fu = u - Math.floor(u), fv = v - Math.floor(v);
      const h = Math.pow(Math.max(0, Math.sin(Math.PI * fu) * Math.sin(Math.PI * fv)), 0.6);
      const f = Math.max(0, Math.min(1, Math.min((w / 2 - Math.abs(x)) / 7, (l / 2 - Math.abs(z)) / 7)));
      p.setY(i, amp * h * f); uv.setXY(i, x / s, z / s);
    }
    g.computeVertexNormals(); return g;
  }

  /* ---------- colchão matelassê + travesseiros ---------- */
  function colchao(pai, W, L, y, z, travesseiros) {
    const c3 = m.cor3d || { lado: '#ebe5d6', topo: '#f6f2e8', linha: '#d3cbb8' }, mh = m.alt.colchao[m.colchao], d33 = m.colchao === 'd33', s = d33 ? 22 : 26, amp = d33 ? 1.4 : 1.8;
    const cl = cvLadoColchao(c3.lado, c3.linha);
    const lado = matTec(cl, (2 * (W + L)) / 90, 1, false, 0.8, 0.9);
    rb(W - 0.4, mh - 0.8, L - 0.4, Math.min(5, (mh - 0.8) / 2 - 0.1), [lado, lado, lado, lado, lado, lado], 0, y, z, pai);
    const tq = tex(cv(256, 256, () => {}) && cvQuilt(c3.topo, c3.linha), 1, 1, true);
    const painel = new THREE.Mesh(topoPuff(W - 9, L - 9, s, amp, s / 7), new THREE.MeshStandardMaterial({ color: tq ? 0xffffff : cor(c3.topo), map: tq, bumpMap: tq, bumpScale: 0.5, roughness: 0.9 }));
    painel.position.set(0, y + mh - 0.8, z); painel.castShadow = painel.receiveShadow = true; pai.add(painel);
    const et = tex(cvEtiqueta('ACOLCHÕES', '#f4f1e8', '#15803d'), 1, 1, false);
    if (et) { const p = new THREE.Mesh(new THREE.PlaneGeometry(11, 5.5), new THREE.MeshStandardMaterial({ map: et, roughness: 0.8 })); p.position.set(W / 2 - 26, y + mh * 0.5, z + L / 2 - 0.15); pai.add(p); }
    if (travesseiros) {
      const n = Math.max(1, Math.floor(W / 56)), cvP = cvTecido('#f3efe6', false);
      for (let i = 0; i < n; i++) {
        const mp = matTec(cvP, 1.2, 0.8, true, 0.7, 0.95), px = (i - (n - 1) / 2) * (W / n);
        const p = rb(50, 15, 31, 6.5, mp, px, y + mh - 0.4, z - L / 2 + 26, pai); p.rotation.x = -0.16; p.rotation.y = (i % 2 ? 1 : -1) * 0.03;
      }
    }
  }
  /* ---------- roupa de cama: edredom caído, dobra, manta e almofadas ---------- */
  function roupaDeCama(pai, W, L, y, z) {
    const mh = m.alt.colchao[m.colchao], topo = y + mh, comp = L * 0.62, zc = z + L * 0.17, lin = '#e0dccf', lin2 = '#cbc5b4', salvia = '#5f8a6c';
    rb(W + 6, 7, comp, 3.5, matLinho(lin, (W + 6) / 40, comp / 40), 0, topo - 0.2, zc, pai);
    [-1, 1].forEach(a => rb(4.5, mh * 0.75, comp - 4, 2.2, matLinho(lin, 0.3, comp / 40), a * (W / 2 + 2), y + mh * 0.22, zc, pai));
    rb(W + 6, mh * 0.7, 4.5, 2.2, matLinho(lin, (W + 6) / 40, 0.4), 0, y + mh * 0.25, zc + comp / 2 - 2.2, pai);
    rb(W + 6, 5, 13, 2.5, matLinho(lin2, (W + 6) / 40, 0.5), 0, topo + 5, zc - comp / 2 + 6.5, pai);
    rb(W * 0.62, 3.2, 34, 1.6, matLinho(salvia, W / 60, 0.8), 0, topo + 6.8, zc + comp / 2 - 22, pai);
    [-1, 1].forEach(a => { const c = rb(34, 10, 24, 5, matLinho(salvia, 0.8, 0.6), a * W * 0.19, topo + 0.4, z - L / 2 + 52, pai); c.rotation.x = -0.3; c.rotation.y = a * 0.2; });
  }

  /* ---------- montagem ---------- */
  let ext = 300, cy = 30, H = 0;
  if (m.espelho) {
    const g = new THREE.Group(); g.rotation.x = -0.08; group.add(g);
    const mold = matTec(cvTecido('#4a3a2a', false), 1, 4, true, 0.4, 0.5);
    rb(60, 170, 3.5, 1.4, mold, 0, 0, 0, g); caixa(52, 162, 0.6, new THREE.MeshStandardMaterial({ color: cor('#dfe8e2'), roughness: 0.06, metalness: 0.6 }), 0, 4, 1.9, g);
    [-1, 1].forEach(a => rb(4, 6, 10, 1.2, mold, a * 22, 0, -6, g));
    return { group, lidG: null, auxG: null, pist, camadas: { gBase, gCol, gRoupa }, altura: 170, largura: 60, comprimento: 4, ext: 240, cy: 85, aplicar() {} };
  }
  const W = m.w, L = m.l, lh = m.pes, bh = m.corpo, mh = m.colchao ? m.alt.colchao[m.colchao] : 0, sk = 4;
  const preto = lisa('#171717', 0.55), cromo = lisa('#cfcfcf', 0.32, 0.35), eucalipto = lisa('#dcb67f', 0.7);
  let topo = 0;
  if (m.base) {
    topo = lh + bh;
    const mi = m.bau ? (m.interior === 'suede' ? tecidoSimples(m.hex, L / 30, W / 30) : matTec(cvTNT(), L / 30, W / 30, true, 0.8, 0.95)) : null;
    const px = W / 2 - 9, pz = L / 2 - 9, pts = [[-px, -pz], [px, -pz], [-px, pz], [px, pz]];
    if (W >= 128) pts.push([0, -pz], [0, pz]);
    pts.forEach(([x, z]) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.0, lh, 24), preto); p.position.set(x, lh / 2, z); p.castShadow = true; gBase.add(p);
      const pl = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 0.9, 24), preto); pl.position.set(x, lh - 0.45, z); gBase.add(pl);
    });
    caixa(W - 1.4, 1.2, L - 1.4, m.blind ? eucalipto : preto, 0, lh - 1.2, 0);
    rb(W - 1.6, sk + 0.6, L - 1.6, 1.4, preto, 0, lh, 0); /* saia preta (rodapé de tecido) */
    const yb = lh + sk, hb = bh - sk;
    if (!m.bau) {
      if (m.bip) { const hw = (W - 1) / 2; rb(hw, hb, L, 2.2, tecidoFaces(m.hex, hw, hb, L, true), -(hw / 2 + 0.5), yb, 0); rb(hw, hb, L, 2.2, tecidoFaces(m.hex, hw, hb, L, true), hw / 2 + 0.5, yb, 0); caixa(1.2, hb - 2, L - 4, preto, 0, yb + 1, 0); }
      else rb(W, hb, L, 2.4, tecidoFaces(m.hex, W, hb, L, true), 0, yb, 0);
    } else {
      const wh = bh - 4, tw = lh + wh, hw = wh - sk;
      rb(3.6, hw, L, 1.2, tecidoFaces(m.hex, 3.6, hw, L, true), -(W / 2 - 1.8), yb, 0); rb(3.6, hw, L, 1.2, tecidoFaces(m.hex, 3.6, hw, L, true), W / 2 - 1.8, yb, 0);
      rb(W - 7, hw, 3.6, 1.2, tecidoFaces(m.hex, W - 7, hw, 3.6, true), 0, yb, -(L / 2 - 1.8)); rb(W - 7, hw, 3.6, 1.2, tecidoFaces(m.hex, W - 7, hw, 3.6, true), 0, yb, L / 2 - 1.8);
      caixa(W - 7, 1.5, L - 7, mi, 0, yb, 0);
      caixa(0.4, hw - 1.5, L - 7, mi, -(W / 2 - 3.7), yb + 1.5, 0); caixa(0.4, hw - 1.5, L - 7, mi, W / 2 - 3.7, yb + 1.5, 0);
      caixa(W - 7, hw - 1.5, 0.4, mi, 0, yb + 1.5, -(L / 2 - 3.7)); caixa(W - 7, hw - 1.5, 0.4, mi, 0, yb + 1.5, L / 2 - 3.7);
      if (m.bip) { rb(3.6, hw - 1.5, L - 7, 1, tecidoFaces(m.hex, 3.6, hw, L, false), 0, yb + 1.5, 0); [-1, 1].forEach(a => caixa(0.8, hw, 0.9, preto, 0, yb, a * (L / 2 + 0.1))); }
      [-1, 1].forEach(a => { caixa(1, 0.8, L - 1, preto, a * (W / 2 - 0.8), tw - 0.6, 0); caixa(W - 2, 0.8, 1, preto, 0, tw - 0.6, a * (L / 2 - 0.8)); });
      lidG = new THREE.Group(); lidG.position.set(0, tw, -L / 2); group.add(lidG);
      const f = tecidoFaces(m.hex, W, 4, L, true); f[3] = mi;
      rb(W, 4, L, 1.4, f, 0, 0, L / 2, lidG); /* tampa inteiriça, mesmo na queen/king */
      [-1, 1].forEach(a => {
        const hx = a * W * 0.24;
        const barra = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 17, 16), cromo); barra.rotation.z = Math.PI / 2; barra.position.set(hx, tw - 9, L / 2 + 4); barra.castShadow = true; gBase.add(barra);
        [-1, 1].forEach(sg => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 4, 12), cromo); p.rotation.x = Math.PI / 2; p.position.set(hx + sg * 7.5, tw - 9, L / 2 + 2); gBase.add(p); });
        const cil = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 1, 16), lisa('#7d7f7b', 0.4, 0.3)); cil.castShadow = true; gBase.add(cil);
        const hast = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1, 14), lisa('#bdbdb8', 0.28, 0.4)); gBase.add(hast);
        caixa(5, 3, 1.2, preto, a * (W / 2 - 6), tw - 18, -L / 2 + 33);
        pist.push({ cil, hast, x: a * (W / 2 - 6), ay: tw - 16, az: -L / 2 + 34, tw, L });
      });
      [-1, 1].forEach(a => caixa(8, 3.2, 1.6, preto, a * W * 0.3, tw - 2.5, -L / 2 + 0.6));
    }
    /* etiqueta bordada da marca e placa da blindada, no pé da cama */
    const ey = yb + hb * (m.bau ? 0.4 : 0.5), eb = tex(cvEtiqueta('Acolchões', '#2b2a27', '#e8d9a8', '#b79b4a'), 1, 1, false);
    if (eb) { const p = new THREE.Mesh(new THREE.PlaneGeometry(14, 4.6), new THREE.MeshStandardMaterial({ map: eb, roughness: 0.7 })); p.position.set(W / 2 - 16, ey, L / 2 + 0.2); gBase.add(p); }
    if (m.blind) {
      const pl = tex(cvEtiqueta('BLINDADA', '#d4a73a', '#2b2100'), 1, 1, false);
      if (pl) { const p = new THREE.Mesh(new THREE.PlaneGeometry(18, 5), new THREE.MeshStandardMaterial({ map: pl, roughness: 0.35, metalness: 0.4 })); p.position.set(-W / 2 + 22, ey, L / 2 + 0.25); gBase.add(p); }
    }
    if (m.aux) {
      auxG = new THREE.Group(); gBase.add(auxG);
      rb(W - 30, 9, L - 16, 1.5, tecidoFaces(m.hex, W - 30, 9, L - 16, false), 0, 1, 0, auxG); caixa(18, 2, 2, cromo, 0, 4, (L - 16) / 2 + 1, auxG);
      const ca = m.cor3d || { lado: '#ebe5d6', topo: '#f6f2e8', linha: '#d3cbb8' };
      rb(W - 34, 9, L - 20, 3.5, [lisa(ca.lado, 0.9), lisa(ca.lado, 0.9), matTec(cvQuilt(ca.topo, ca.linha), (W - 34) / 24, (L - 20) / 24, true, 0.5, 0.9), lisa(ca.lado, 0.9), lisa(ca.lado, 0.9), lisa(ca.lado, 0.9)], 0, 10, 0, auxG);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { const r = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 1.6, 14), preto); r.rotation.z = Math.PI / 2; r.position.set(a * (W / 2 - 18), 1.5, b * (L / 2 - 14)); auxG.add(r); });
    }
  }
  if (m.colchao) { alvo = gCol; if (lidG) colchao(lidG, W, L, 4, L / 2, true); else colchao(gCol, W, L, topo, 0, m.base); }
  if (m.roupa && m.base && m.colchao) { alvo = gRoupa; if (lidG) roupaDeCama(lidG, W, L, 4, L / 2); else roupaDeCama(gRoupa, W, L, topo, 0); }
  H = (m.base ? lh + bh : 0) + mh; ext = Math.hypot(W, L) + 40 + (m.aux ? 60 : 0); cy = Math.max(H, 20) / 2;

  /* abre/fecha o baú (tampa + pistões) ou puxa a cama auxiliar: anim vai de 0 a 1 */
  function aplicar(anim) {
    if (lidG) {
      lidG.rotation.x = -anim * LID_MAX;
      pist.forEach(p => {
        const ang = anim * LID_MAX, by = p.tw + 45 * Math.sin(ang), bz = -p.L / 2 + 45 * Math.cos(ang);
        const dy = by - p.ay, dz = bz - p.az, len = Math.hypot(dy, dz), dir = new THREE.Vector3(0, dy / len, dz / len), q = new THREE.Quaternion().setFromUnitVectors(Y, dir);
        const meio = len * 0.5, a = new THREE.Vector3(p.x, p.ay, p.az), b = new THREE.Vector3(p.x, by, bz);
        p.cil.scale.y = meio; p.cil.position.copy(a).addScaledVector(dir, meio / 2); p.cil.quaternion.copy(q);
        p.hast.scale.y = len - meio; p.hast.position.copy(b).addScaledVector(dir, -(len - meio) / 2); p.hast.quaternion.copy(q);
      });
    }
    if (auxG) auxG.position.z = anim * L * 0.55;
  }
  aplicar(0);
  return { group, lidG, auxG, pist, camadas: { gBase, gCol, gRoupa }, altura: H, largura: W, comprimento: L, ext, cy, aplicar };
}
