/* entrar.js — página de login e cadastro (entrar.html).
   Usa a mesma camada de conta do site (js/account.js). Em modo "demo" nada é verificado de verdade;
   em modo "api" conversa com o servidor configurado em data/config.json. */
import { carregarDados, DB, urlImagem, imagemGrande } from './catalog.js';
import { Auth, Carrinho } from './account.js';
import { logoHTML } from './logo.js';

const $ = s => document.querySelector(s);
const params = new URLSearchParams(location.search);
/* só volta para páginas do próprio site (evita redirecionamento para sites externos) */
const destino = (() => { const v = params.get('voltar') || ''; return /^(index\.html)?(#[A-Za-z0-9/_%.\-]*)?$/.test(v) && v ? (v.startsWith('#') ? 'index.html' + v : v) : 'index.html'; })();

function aba(qual) {
  const entrar = qual === 'entrar';
  $('#tabEntrar').setAttribute('aria-selected', entrar); $('#tabCriar').setAttribute('aria-selected', !entrar);
  $('#formEntrar').hidden = !entrar; $('#formCriar').hidden = entrar;
  document.title = (entrar ? 'Entrar' : 'Criar conta') + ' | ' + DB.loja.marca;
  (entrar ? $('#eEmail') : $('#cNome')).focus({ preventScroll: true });
}
const erro = (id, texto) => { const e = $('#' + id); if (e) e.textContent = texto || ''; const i = e && e.previousElementSibling; const inp = e && (e.parentElement.querySelector('input')); if (inp) inp.setAttribute('aria-invalid', texto ? 'true' : 'false'); };
const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
const soDigitos = v => v.replace(/\D/g, '');
function mascaraTel(v) {
  const d = soDigitos(v).slice(0, 11);
  if (d.length > 6) return `(${d.slice(0, 2)}) ${d.slice(2, d.length > 10 ? 7 : 6)}-${d.slice(d.length > 10 ? 7 : 6)}`;
  if (d.length > 2) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return d;
}
function carregando(form, on) { const b = form.querySelector('.btn'); b.disabled = on; b.dataset.txt = b.dataset.txt || b.textContent; b.textContent = on ? 'Aguarde…' : b.dataset.txt; }
function sucesso() {
  Carrinho.migrarAnonimo();
  $('#areaForm').hidden = true; $('#jaLogado').hidden = false;
  $('#jaLogadoTxt').textContent = 'Tudo certo, ' + Auth.usuario.nome.split(' ')[0] + '! Levando você de volta à loja…';
  $('#irLoja').href = destino;
  setTimeout(() => { location.href = destino; }, 900);
}

function ligarFormularios() {
  document.querySelectorAll('[data-ir]').forEach(b => b.addEventListener('click', () => aba(b.dataset.ir)));
  $('#tabEntrar').addEventListener('click', () => aba('entrar')); $('#tabCriar').addEventListener('click', () => aba('criar'));
  document.querySelectorAll('[data-olho]').forEach(b => b.addEventListener('click', () => {
    const i = $('#' + b.dataset.olho), ver = i.type === 'password'; i.type = ver ? 'text' : 'password';
    b.textContent = ver ? 'Ocultar' : 'Mostrar'; b.setAttribute('aria-label', ver ? 'Ocultar senha' : 'Mostrar senha');
  }));
  $('#cTel').addEventListener('input', e => { e.target.value = mascaraTel(e.target.value); });
  $('#esqueci').addEventListener('click', () => { erro('eGeral', 'A recuperação de senha depende do servidor, que ainda será conectado. Fale com o suporte se precisar de ajuda.'); });

  $('#formEntrar').addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target, d = Object.fromEntries(new FormData(f)); let ok = true;
    erro('eGeral', '');
    erro('eEmailE', emailOk(d.email.trim()) ? '' : 'Digite um e-mail válido.'); if (!emailOk(d.email.trim())) ok = false;
    erro('eSenhaE', d.senha ? '' : 'Digite sua senha.'); if (!d.senha) ok = false;
    if (!ok) return;
    carregando(f, true);
    try { await Auth.entrar(d.email.trim(), d.senha); sucesso(); }
    catch (err) { erro('eGeral', err.message); carregando(f, false); }
  });
  $('#formCriar').addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target, d = Object.fromEntries(new FormData(f)); let ok = true;
    erro('cGeral', '');
    const regras = [['cNomeE', /\S+\s+\S+/.test(d.nome.trim()), 'Digite seu nome e sobrenome.'], ['cEmailE', emailOk(d.email.trim()), 'Digite um e-mail válido.'],
      ['cTelE', [10, 11].includes(soDigitos(d.telefone).length), 'Digite o DDD e o número do WhatsApp.'], ['cSenhaE', d.senha.length >= 6, 'Use pelo menos 6 caracteres.'], ['cSenha2E', d.senha === d.senha2, 'As senhas não são iguais.']];
    regras.forEach(([id, bom, txt]) => { erro(id, bom ? '' : txt); if (!bom) ok = false; });
    if (!ok) return;
    carregando(f, true);
    try { await Auth.registrar({ nome: d.nome.trim(), email: d.email.trim(), telefone: d.telefone, senha: d.senha }); sucesso(); }
    catch (err) { erro('cGeral', err.message); carregando(f, false); }
  });
  $('#btnSair').addEventListener('click', async () => { await Auth.sair(); location.reload(); });
}

async function iniciar() {
  try { await carregarDados(); }
  catch (e) { $('#cartao').innerHTML = `<h2>Não foi possível carregar</h2><p class="ent-sub">${e.message}</p><p class="ent-sub">Abra o site por um servidor local (veja o README).</p>`; return; }
  $('#logoEnt').innerHTML = logoHTML('e', true, DB.loja.marca, DB.loja.slogan || '');
  $('#beneficios').innerHTML = DB.loja.beneficios.map(b => `<li>${b.titulo}</li>`).join('');
  const u = urlImagem('bau-cinza'); if (u) { const img = new Image(); img.alt = ''; img.src = imagemGrande(u); img.onerror = () => { img.onerror = null; img.src = u; }; $('#foto').appendChild(img); }
  $('#rodape').innerHTML = `© ${DB.loja.ano} ${DB.loja.razaoSocial}. Todos os direitos reservados.<br>Site desenvolvido pela <a href="${DB.loja.desenvolvidoPor.url}" target="_blank" rel="noopener">${DB.loja.desenvolvidoPor.nome}</a>`;
  $('#avisoDemo').hidden = DB.config.autenticacao.modo === 'api';
  const msg = params.get('msg'); if (msg) { $('#msg').textContent = msg; $('#msg').hidden = false; }
  ligarFormularios();
  if (await Auth.restaurar()) {
    $('#areaForm').hidden = true; $('#jaLogado').hidden = false;
    $('#jaLogadoTxt').textContent = Auth.usuario.nome + ' · ' + Auth.usuario.email; $('#irLoja').href = destino;
  } else if (params.get('aba') === 'criar') aba('criar');
}
iniciar();
