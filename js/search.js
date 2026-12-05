/* search.js — busca de produtos: sinônimos ("bau", "queen size", "macio"), tolerância a erro de digitação,
   sugestões por categoria/produto/tamanho, pesquisas populares e recentes, navegação pelo teclado. */
import { DB, BRL, todosProdutos, semAcento, categoriaDoTipo, getCategoria } from './catalog.js';

const PARADAS = new Set(['de', 'da', 'do', 'das', 'dos', 'com', 'e', 'para', 'um', 'uma', 'quero', 'preciso', 'procuro', 'queria', 'que', 'tem', 'voces', 'a', 'o', 'na', 'no', 'em', 'por', 'cama', 'box']);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => semAcento(s).replace(/[^a-z0-9+\s]/g, ' ').replace(/\s+/g, ' ').trim();
export const tokens = q => norm(q).split(' ').filter(Boolean);

let INDICE = null, ALIAS = null;
function alias() {
  if (ALIAS) return ALIAS;
  ALIAS = [];
  Object.entries(DB.busca.sinonimos).forEach(([canon, lista]) => [...new Set([canon, ...lista])].forEach(a => ALIAS.push([norm(a), canon])));
  ALIAS.sort((a, b) => b[0].length - a[0].length); /* frases longas primeiro */
  return ALIAS;
}
function indice() {
  if (INDICE) return INDICE;
  INDICE = todosProdutos().map(p => {
    const t = DB.opcoes.tipos.find(x => x.id === p.tipo), cat = categoriaDoTipo(p.tipo), canon = new Set();
    canon.add(p.tipo.split('-')[0]); if (t.bau) canon.add('bau'); if (t.conjugada) canon.add('conjugada'); if (p.tipo === 'colchao') canon.add('colchao');
    if (t.base && !t.colchao) canon.add('base'); if (p.tamanho) canon.add(p.tamanho); if (p.cor) { canon.add(p.cor); if (p.cor !== 'branco') canon.add('suede'); }
    if (p.colchao) canon.add(p.colchao); if (p.blindada) canon.add('blindada'); if (p.interior) canon.add(p.interior); if (t.bau && !p.interior) canon.add('tnt');
    if (cat) canon.add('cat:' + cat.id);
    return { p, canon, palavras: tokens(p.nome + ' ' + (cat ? cat.nome : '')) };
  });
  return INDICE;
}
/* separa a consulta em "termos oficiais" (pelos sinônimos) e palavras livres */
function expandir(q) {
  let resto = ' ' + norm(q) + ' ';
  const canons = new Set();
  alias().forEach(([a, c]) => { const re = new RegExp(' ' + a.replace(/[+]/g, '\\+') + ' '); if (a && re.test(resto)) { canons.add(c); resto = resto.replace(re, ' '); } });
  return { canons: [...canons], livres: resto.split(' ').filter(t => t && !PARADAS.has(t)) };
}
function lev1(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, d = 0;
  while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (a.length > b.length) i++; else if (a.length < b.length) j++; else { i++; j++; } }
  return d + (a.length - i) + (b.length - j) <= 1;
}
export function pesquisar(q) {
  const { canons, livres } = expandir(q), n = canons.length + livres.length;
  const out = { q, termos: [...canons, ...livres], canons, produtos: [], parcial: false, categorias: [], tamanhos: canons.filter(c => DB.tamanhos.some(t => t.id === c)) };
  if (!n) return out;
  const pontuar = d => {
    let score = 0, hits = 0;
    canons.forEach(c => { if (d.canon.has(c)) { score += 4; hits++; } });
    livres.forEach(t => {
      if (d.palavras.includes(t)) { score += 3; hits++; } else if (t.length >= 2 && d.palavras.some(w => w.startsWith(t))) { score += 2; hits++; }
      else if (t.length >= 4 && d.palavras.some(w => lev1(w, t))) { score += 1.5; hits++; }
    });
    return { d, score, hits };
  };
  const todos = indice().map(pontuar).filter(x => x.hits > 0);
  let ach = todos.filter(x => x.hits === n);
  if (!ach.length && todos.length) { out.parcial = true; ach = todos; }
  ach.sort((a, b) => b.hits - a.hits || b.score - a.score || a.d.p.calc.total - b.d.p.calc.total);
  out.produtos = ach.map(x => x.d.p);
  const cats = new Set(); canons.forEach(c => { if (c.startsWith) { const cat = DB.categorias.find(k => k.id === c || (c === 'bau' && k.id === 'cama-box-bau') || (c === 'base' && k.id === 'bases') || (c === 'conjunto' && k.id === 'conjuntos') || (c === 'colchao' && k.id === 'colchoes') || (c === 'conjugada' && k.id === 'conjugadas') || (c === 'espelho' && k.id === 'espelhos')); if (cat) cats.add(cat.id); } });
  livres.forEach(t => DB.categorias.forEach(k => { if (tokens(k.nome).some(w => w.startsWith(t) && t.length >= 3)) cats.add(k.id); }));
  out.categorias = [...cats].map(getCategoria);
  return out;
}

/* ---------- interface da barra de pesquisa ---------- */
const lerRecentes = () => { try { return JSON.parse(localStorage.getItem('acolchoes.buscas')) || []; } catch (e) { return []; } };
const gravarRecente = q => { try { const l = [q, ...lerRecentes().filter(x => x.toLowerCase() !== q.toLowerCase())].slice(0, 5); localStorage.setItem('acolchoes.buscas', JSON.stringify(l)); } catch (e) { /* sem armazenamento */ } };
function destacar(texto, termos) {
  let h = esc(texto);
  termos.filter(t => t.length > 1).forEach(t => { const re = new RegExp('(' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig'); h = h.replace(re, '<mark>$1</mark>'); });
  return h;
}

export function iniciarBusca({ input, form, painel }) {
  let itens = [], ativo = -1, aberto = false;
  const img = u => `<img src="${esc(u)}" alt="" loading="lazy" onerror="this.onerror=null;this.src=window.__fb">`;
  function fechar() { aberto = false; painel.hidden = true; ativo = -1; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); }
  function marcar(i) {
    ativo = i; painel.querySelectorAll('[role=option]').forEach((e, k) => { e.classList.toggle('ativo', k === i); e.setAttribute('aria-selected', k === i); });
    if (i >= 0) { input.setAttribute('aria-activedescendant', 'bsq-' + i); const e = painel.querySelector('#bsq-' + i); if (e && e.scrollIntoView) e.scrollIntoView({ block: 'nearest' }); } else input.removeAttribute('aria-activedescendant');
  }
  function montar() {
    const t = input.value.trim(); itens = []; let html = '';
    const op = (href, inner, cls = '') => { const i = itens.length; itens.push({ href }); return `<a id="bsq-${i}" role="option" aria-selected="false" class="bsq-i ${cls}" href="${esc(href)}">${inner}</a>`; };
    if (!t) {
      const rec = lerRecentes();
      if (rec.length) html += `<div class="bsq-s"><h4>Pesquisas recentes</h4>${rec.map(r => op('#/busca/' + encodeURIComponent(r), `<span class="bsq-ic">↺</span><span>${esc(r)}</span>`)).join('')}</div>`;
      html += `<div class="bsq-s"><h4>Pesquisas populares</h4>${DB.busca.populares.map(r => op('#/busca/' + encodeURIComponent(r), `<span class="bsq-ic">⌕</span><span>${esc(r)}</span>`)).join('')}</div>`;
      html += `<div class="bsq-s"><h4>Pelo tamanho</h4><div class="bsq-chips">${DB.tamanhos.map(z => op('#/t/' + z.id, esc(z.nome), 'chip')).join('')}</div></div>`;
    } else {
      const r = pesquisar(t), termos = r.termos;
      if (r.categorias.length) html += `<div class="bsq-s"><h4>Categorias</h4>${r.categorias.slice(0, 2).map(c => op('#/c/' + c.id, `<span class="bsq-ic">▦</span><span>${destacar(c.nome, termos)}</span><small>ver tudo</small>`)).join('')}</div>`;
      if (r.produtos.length) {
        html += `<div class="bsq-s"><h4>${r.parcial ? 'Modelos parecidos' : 'Modelos'}</h4>${r.produtos.slice(0, 5).map(p => op('#/produto/' + p.id, `${img(p.imagemUrl)}<span class="bsq-n">${destacar(p.nome, termos)}<small>${BRL(p.calc.total)} · ${BRL(p.calc.pix)} no Pix</small></span>`, 'prod')).join('')}</div>`;
        if (r.produtos.length > 5) html += op('#/busca/' + encodeURIComponent(t), `<b>Ver todos os ${r.produtos.length} resultados</b>`, 'todos');
      } else html += `<div class="bsq-s"><p class="bsq-vazio">Nenhum modelo para “${esc(t)}”. Tente “casal”, “baú” ou “colchão D33”.</p></div>`;
      if (r.tamanhos.length) html += op('#/monte', `<span class="bsq-ic">✦</span><span>Montar uma cama ${esc(DB.tamanhos.find(z => z.id === r.tamanhos[0]).nome)} do seu jeito</span>`, 'monte');
    }
    painel.innerHTML = `<div role="listbox" id="bsq-lista" aria-label="Sugestões de busca">${html}</div>`; painel.hidden = false; aberto = true; input.setAttribute('aria-expanded', 'true'); ativo = -1;
  }
  input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list'); input.setAttribute('aria-controls', 'bsq-lista'); input.setAttribute('aria-expanded', 'false');
  input.addEventListener('input', montar); input.addEventListener('focus', montar);
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!aberto) montar(); e.preventDefault(); const n = itens.length; if (n) marcar(e.key === 'ArrowDown' ? (ativo + 1) % n : (ativo - 1 + n) % n); }
    else if (e.key === 'Enter' && ativo >= 0) { e.preventDefault(); const t = input.value.trim(); if (t) gravarRecente(t); location.hash = itens[ativo].href; fechar(); input.blur(); }
    else if (e.key === 'Escape') { fechar(); input.blur(); }
  });
  form.addEventListener('submit', e => { e.preventDefault(); const t = input.value.trim(); if (!t) return; gravarRecente(t); location.hash = '#/busca/' + encodeURIComponent(t); fechar(); input.blur(); });
  painel.addEventListener('mousemove', e => { const a = e.target.closest('[role=option]'); if (a) marcar([...painel.querySelectorAll('[role=option]')].indexOf(a)); });
  painel.addEventListener('click', e => { const a = e.target.closest('a'); if (a) { const t = input.value.trim(); if (t) gravarRecente(t); fechar(); input.value = ''; } });
  document.addEventListener('click', e => { if (!e.target.closest('.busca')) fechar(); });
  document.addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); input.focus(); input.select(); } });
  return { fechar, focar: () => { input.focus(); } };
}
