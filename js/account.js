/* account.js
   Login, cadastro, carrinho, checkout e links de WhatsApp.
   IMPORTANTE: JavaScript no navegador NÃO substitui um servidor seguro.
   - config.json > autenticacao.modo = "demo": a conta fica salva só neste navegador, a senha NÃO é salva nem
     verificada. É apenas para testar o fluxo de telas.
   - modo = "api": usa os endpoints do seu servidor (apiBaseUrl). Esse é o caminho de produção.
   - config.json > carrinho.exigirLogin: false no PROTÓTIPO (carrinho livre). Com true, o carrinho redireciona para entrar.html.
   - O pagamento só funciona quando config.pagamento.ativo = true e houver um servidor/gateway. */
import { DB, BRL } from './catalog.js';

const LS = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } }
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function linkZap(chave, extra = {}) {
  const msg = DB.loja.mensagens[chave].replace(/\{(\w+)\}/g, (_, k) => (extra[k] != null ? extra[k] : ''));
  return `https://wa.me/${DB.loja.contato.whatsapp}?text=${encodeURIComponent(msg)}`;
}

/* ---------- Camada de API (pronta para o futuro servidor) ---------- */
async function api(caminho, opcoes = {}) {
  const base = DB.config.apiBaseUrl;
  if (!base) throw new Error('Servidor ainda não configurado (apiBaseUrl vazio em data/config.json).');
  const r = await fetch(base + caminho, { credentials: 'include', headers: { 'Content-Type': 'application/json' }, ...opcoes });
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(dados.mensagem || 'Erro ' + r.status);
  return dados;
}
const modoDemo = () => DB.config.autenticacao.modo !== 'api';

export const Auth = {
  usuario: null,
  async restaurar() {
    if (modoDemo()) { const e = LS.get('acolchoes.demo.sessao', null), c = LS.get('acolchoes.demo.contas', {}); this.usuario = e && c[e] ? c[e] : null; }
    else { try { this.usuario = (await api(DB.config.autenticacao.endpoints.perfil)).usuario; } catch (e) { this.usuario = null; } }
    return this.usuario;
  },
  async entrar(email, senha) {
    if (modoDemo()) {
      const c = LS.get('acolchoes.demo.contas', {}), u = c[email.toLowerCase()];
      if (!u) throw new Error('Conta não encontrada neste navegador. Crie uma conta.');
      LS.set('acolchoes.demo.sessao', u.email); this.usuario = u; return u;
    }
    this.usuario = (await api(DB.config.autenticacao.endpoints.login, { method: 'POST', body: JSON.stringify({ email, senha }) })).usuario; return this.usuario;
  },
  async registrar(d) {
    if (modoDemo()) {
      const c = LS.get('acolchoes.demo.contas', {}), email = d.email.toLowerCase();
      if (c[email]) throw new Error('Este e-mail já tem conta neste navegador. Use "Entrar".');
      const u = { nome: d.nome, email, telefone: d.telefone }; c[email] = u; /* a senha não é guardada */
      LS.set('acolchoes.demo.contas', c); LS.set('acolchoes.demo.sessao', email); this.usuario = u; return u;
    }
    this.usuario = (await api(DB.config.autenticacao.endpoints.registro, { method: 'POST', body: JSON.stringify(d) })).usuario; return this.usuario;
  },
  async sair() {
    if (modoDemo()) LS.set('acolchoes.demo.sessao', null); else { try { await api(DB.config.autenticacao.endpoints.sair, { method: 'POST' }); } catch (e) { /* segue */ } }
    this.usuario = null;
  }
};

export const Carrinho = {
  itens: [],
  chave() { return 'acolchoes.carrinho.' + (Auth.usuario ? Auth.usuario.email : 'anon'); },
  carregar() { this.itens = LS.get(this.chave(), []); },
  salvar() { LS.set(this.chave(), this.itens); /* FUTURO: se config.carrinho.persistencia === 'api', sincronizar com o servidor aqui */ },
  adicionar(item) { this.itens.push({ ...item, uid: Date.now() + Math.random(), qtd: 1 }); this.salvar(); },
  remover(uid) { this.itens = this.itens.filter(i => i.uid !== uid); this.salvar(); },
  qtd(uid, d) { const i = this.itens.find(x => x.uid === uid); if (i) { i.qtd = Math.max(1, Math.min(9, i.qtd + d)); this.salvar(); } },
  total() { return +this.itens.reduce((a, i) => a + i.total * i.qtd, 0).toFixed(2); },
  quantidade() { return this.itens.reduce((a, i) => a + i.qtd, 0); },
  /* Ao entrar, os itens escolhidos antes do login passam para a conta */
  migrarAnonimo() {
    const anon = LS.get('acolchoes.carrinho.anon', []);
    if (!anon.length || !Auth.usuario) return;
    this.carregar(); this.itens = this.itens.concat(anon); this.salvar(); LS.set('acolchoes.carrinho.anon', []);
  }
};

/* ---------- Checkout (pagamento) ---------- */
export async function iniciarCheckout(itens, total) {
  const pg = DB.config.pagamento;
  if (!pg.ativo || !DB.config.apiBaseUrl) return { ok: false, motivo: pg.mensagemIndisponivel };
  try {
    const r = await api(pg.endpoint, { method: 'POST', body: JSON.stringify({ itens: itens.map(i => ({ nome: i.nome, qtd: i.qtd, cfg: i.cfg })), total }) });
    if (r.urlPagamento) { location.href = r.urlPagamento; return { ok: true }; }
    return { ok: false, motivo: 'Resposta inesperada do servidor de pagamento.' };
  } catch (e) { return { ok: false, motivo: e.message }; }
}

/* ---------- Telas: minha conta, aviso e gaveta do carrinho ---------- */
export function urlLogin(msg) {
  const atual = (location.pathname.split('/').pop() || 'index.html') + location.hash;
  return `${DB.config.carrinho.paginaLogin || 'entrar.html'}?voltar=${encodeURIComponent(atual)}${msg ? '&msg=' + encodeURIComponent(msg) : ''}`;
}

export function iniciarConta() {
  const $ = s => document.querySelector(s);
  const abrir = d => (d.showModal ? d.showModal() : d.setAttribute('open', ''));
  const fechar = d => (d.close ? d.close() : d.removeAttribute('open'));

  $('#dlgConta').innerHTML = `<div class="dlg-in"><button class="x" data-fechar aria-label="Fechar">×</button><h3>Minha conta</h3><p id="contaDados"></p>${modoDemo() ? '<p class="aviso-demo">Modo demonstração: conta salva apenas neste navegador.</p>' : ''}<button class="btn ghost" id="btnSair">Sair</button></div>`;
  $('#dlgAviso').innerHTML = `<div class="dlg-in"><button class="x" data-fechar aria-label="Fechar">×</button><h3 id="avisoTitulo"></h3><p id="avisoTexto"></p><a class="btn ghost" id="avisoZap" target="_blank" rel="noopener">Falar com o atendimento</a></div>`;
  $('#drawer').innerHTML = `<div class="ov" data-fechar-drawer></div><aside role="dialog" aria-label="Carrinho"><div class="dh"><h3>Meu carrinho</h3><button class="x" data-fechar-drawer aria-label="Fechar">×</button></div>
    <div id="cartLista" class="cart-lista"></div><div class="cart-rod"><div class="lin"><span>Subtotal</span><b id="cartSub"></b></div><div class="lin ok"><span>${esc(DB.loja.entrega.titulo)}</span><b>R$ 0,00</b></div><div class="lin ok"><span>No Pix (${Math.round(DB.loja.pagamento.pixDesconto * 100)}% off)</span><b id="cartPix"></b></div>
    <button class="btn" id="btnFinalizar">Finalizar compra</button><a class="btn ghost" href="#/" data-fechar-drawer>Continuar comprando</a></div></aside>`;

  document.addEventListener('click', e => {
    if (e.target.closest('[data-fechar]')) { const d = e.target.closest('dialog'); if (d) fechar(d); }
    if (e.target.closest('[data-fechar-drawer]')) $('#drawer').classList.remove('open');
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') $('#drawer').classList.remove('open'); });
  function aviso(titulo, texto) { $('#avisoTitulo').textContent = titulo; $('#avisoTexto').textContent = texto; $('#avisoZap').href = linkZap('suporte'); abrir($('#dlgAviso')); }

  /* Protótipo: carrinho livre. Com exigirLogin = true, vai para a página de login e volta depois. */
  function exigirLogin(cb, msg) {
    if (!DB.config.carrinho.exigirLogin || Auth.usuario) { cb(); return; }
    location.href = urlLogin(msg);
  }
  function atualizar() {
    const n = Carrinho.quantidade();
    document.querySelectorAll('.qtd-car').forEach(q => { q.textContent = n; q.hidden = !n; });
    const t = $('#btnConta b'), s = $('#btnConta small');
    if (t) { t.textContent = Auth.usuario ? Auth.usuario.nome.split(' ')[0] : 'Entrar'; s.textContent = Auth.usuario ? 'Minha conta' : 'ou cadastre-se'; }
    $('#contaDados').textContent = Auth.usuario ? Auth.usuario.nome + ' · ' + Auth.usuario.email : '';
    const tot = Carrinho.total(); $('#cartSub').textContent = BRL(tot); $('#cartPix').textContent = BRL(tot * (1 - DB.loja.pagamento.pixDesconto));
    $('#cartLista').innerHTML = Carrinho.itens.length ? Carrinho.itens.map(i => `<div class="ci"><img src="${esc(i.imagem || '')}" alt="" onerror="this.onerror=null;this.src=window.__fb"><div><b>${esc(i.nome)}</b><small>${i.linhas.map(l => esc(l.rotulo)).join(' · ')}</small>
      <div class="qt"><button data-q="${i.uid}" data-d="-1" aria-label="Diminuir">−</button><span>${i.qtd}</span><button data-q="${i.uid}" data-d="1" aria-label="Aumentar">+</button><button class="rm" data-rm="${i.uid}">Remover</button></div></div><b class="pr">${BRL(i.total * i.qtd)}</b></div>`).join('') : '<p class="vazio">Seu carrinho está vazio.</p>';
    $('#btnFinalizar').disabled = !Carrinho.itens.length;
  }
  $('#cartLista').addEventListener('click', e => {
    const q = e.target.closest('[data-q]'), r = e.target.closest('[data-rm]');
    if (q) Carrinho.qtd(+q.dataset.q, +q.dataset.d); if (r) Carrinho.remover(+r.dataset.rm); atualizar();
  });
  $('#btnFinalizar').addEventListener('click', async () => {
    const r = await iniciarCheckout(Carrinho.itens, Carrinho.total());
    if (!r.ok) { $('#drawer').classList.remove('open'); aviso('Pagamento', r.motivo); }
  });
  $('#btnSair').addEventListener('click', async () => { await Auth.sair(); Carrinho.carregar(); fechar($('#dlgConta')); atualizar(); });
  $('#btnCarrinho').addEventListener('click', () => exigirLogin(() => { atualizar(); $('#drawer').classList.add('open'); }, 'Entre ou crie uma conta para acessar o carrinho.'));
  /* "Entrar" é um link para entrar.html; logado, abre a janela da conta */
  $('#btnConta').addEventListener('click', e => { if (Auth.usuario) { e.preventDefault(); abrir($('#dlgConta')); } else $('#btnConta').href = urlLogin(); });

  return {
    async iniciar() { await Auth.restaurar(); Carrinho.carregar(); atualizar(); },
    adicionar(item) { exigirLogin(() => { Carrinho.adicionar(item); atualizar(); $('#drawer').classList.add('open'); }, 'Entre ou crie uma conta para adicionar ao carrinho.'); },
    atualizar
  };
}
