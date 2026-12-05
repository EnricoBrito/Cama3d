/* bot.js — assistente de respostas automáticas (sem IA e sem servidor). Tudo vem de data/bot.json.
   Responde por palavras-chave, calcula recomendação pelo peso, acha modelos pelo catálogo e leva ao WhatsApp. */
import { DB, BRL, semAcento, menorPreco, todosProdutos } from './catalog.js';
import { pesquisar } from './search.js';
import { linkZap } from './account.js';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => ' ' + semAcento(s).replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim() + ' ';

function preencher(t) {
  const L = DB.loja;
  return t.replace(/\{\{(.+?)\}\}/g, (_, k) => {
    if (k === 'pix') return Math.round(L.pagamento.pixDesconto * 100);
    if (k === 'parcelas') return L.pagamento.parcelasSemJuros;
    if (k === 'entrega') return L.entrega.gratis ? L.entrega.titulo + '. ' + L.entrega.detalhe : L.entrega.detalhe;
    if (k === 'telefone') return L.contato.telefone;
    if (k === 'tamanhos') return DB.tamanhos.map(z => `${z.nome} (${z.largura} × ${z.comprimento} cm)`).join(', ');
    if (k.startsWith('menor:')) { const v = menorPreco(k.slice(6)); return v ? BRL(v) : 'consulte'; }
    return '';
  });
}
function recomendarPeso(kg) {
  if (kg <= 70) return { texto: `Para ${kg} kg, o Colchão D28 é uma boa escolha (indicado até 70 kg por pessoa): mais macio e confortável. Se você prefere uma cama mais firme, o D33 também serve.`, acoes: [{ rotulo: 'Ver colchões', href: '#/c/colchoes' }] };
  if (kg <= 100) return { texto: `Para ${kg} kg, recomendo o Colchão D33 (de 71 a 100 kg por pessoa): mais firme, com mais suporte e durabilidade.`, acoes: [{ rotulo: 'Ver colchões', href: '#/c/colchoes' }] };
  return { texto: `Acima de 100 kg o D33 pode ficar no limite. Para o seu caso, vale conversar com o atendimento sobre densidades maiores (sob consulta).`, acoes: [{ rotulo: 'Falar no WhatsApp', zap: 'suporte' }] };
}
function recomendarTamanho(n) {
  if (n <= 1) return { texto: 'Para 1 pessoa: Solteiro (88 × 188 cm), Solteirão (96 × 203 cm, para quem é mais alto) ou Viúva (128 × 188 cm, mais espaço).', acoes: [{ rotulo: 'Ver Solteiro', href: '#/t/solteiro' }, { rotulo: 'Ver Viúva', href: '#/t/viuva' }] };
  return { texto: 'Para 2 pessoas: Casal (138 × 188 cm, uma peça inteira), Queen (158 × 198 cm) ou King (193 × 203 cm) se vocês querem mais espaço. Queen e King são bipartidas.', acoes: [{ rotulo: 'Ver Casal', href: '#/t/casal' }, { rotulo: 'Ver Queen', href: '#/t/queen' }, { rotulo: 'Ver King', href: '#/t/king' }] };
}
export function responder(texto) {
  const B = DB.bot, t = norm(texto);
  const mk = t.match(/(\d{2,3})\s*(kg|quilos?)/) || (t.includes(' peso ') && t.match(/\b(\d{2,3})\b/));
  if (mk && +mk[1] >= 30 && +mk[1] <= 250) return recomendarPeso(+mk[1]);
  const mp = t.match(/\b(\d)\s*pessoas?\b/) || (/\b(uma|duas|dois)\b.*pessoa/.test(t) && [0, /uma/.test(t) ? 1 : 2]);
  if (mp && +mp[1] >= 1 && +mp[1] <= 4) return recomendarTamanho(+mp[1]);
  /* se o texto nomeia um modelo (ex.: "cama baú casal"), mostra os modelos */
  const r = pesquisar(texto);
  if (!r.parcial && r.produtos.length && r.termos.length >= 2) return { texto: `Encontrei ${r.produtos.length === 1 ? 'este modelo' : 'estes modelos'} para você:`, cards: r.produtos.slice(0, 3), acoes: [{ rotulo: 'Ver todos os resultados', href: '#/busca/' + encodeURIComponent(texto.trim()) }] };
  let melhor = null, ptos = 0;
  B.intencoes.forEach(i => {
    let p = 0; i.palavras.forEach(w => { const k = norm(w); if (t.includes(k)) p += k.trim().split(' ').length; });
    if (p > ptos) { ptos = p; melhor = i; }
  });
  if (melhor) return { texto: preencher(melhor.resposta), acoes: melhor.acoes || [] };
  if (!r.parcial && r.produtos.length) return { texto: 'Encontrei estes modelos:', cards: r.produtos.slice(0, 3), acoes: [] };
  return { texto: B.padrao, acoes: B.padraoAcoes || [] };
}

export function iniciarBot(raiz) {
  const B = DB.bot, L = DB.loja;
  const K = 'acolchoes.bot'; let msgs = [], perguntadas = new Set(), aberto = false;
  try { const s = JSON.parse(sessionStorage.getItem(K)); if (s) { msgs = s.msgs || []; perguntadas = new Set(s.p || []); } } catch (e) { /* novo */ }
  raiz.innerHTML = `<button class="bot-fab" id="botFab" aria-label="Abrir assistente" aria-expanded="false" aria-controls="botPainel"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-5 4v-4H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/><circle cx="8.500" cy="11.500" r="1.200"/><circle cx="12" cy="11.500" r="1.200"/><circle cx="15.500" cy="11.500" r="1.200"/></svg><i class="bot-ponto"></i></button>
   <div class="bot-dica" id="botDica" hidden>${esc(B.chamada)}</div>
   <section class="bot-painel" id="botPainel" role="dialog" aria-label="${esc(B.nome)}" hidden>
    <header><span class="bot-av">A</span><div><b>${esc(B.nome)}</b><small>${esc(B.status)}</small></div><button class="x" id="botX" aria-label="Fechar assistente">×</button></header>
    <div class="bot-msgs" id="botMsgs" aria-live="polite"></div>
    <div class="bot-chips" id="botChips"></div>
    <form class="bot-form" id="botForm"><input id="botIn" type="text" placeholder="${esc(B.placeholder)}" autocomplete="off" aria-label="Sua pergunta"><button class="btn" aria-label="Enviar">Enviar</button></form>
    <p class="bot-aviso">${esc(B.aviso)}</p></section>`;
  const $ = s => raiz.querySelector(s);
  /* na sessão os cartões de produto são guardados só pelo id e reidratados ao reabrir */
  const salvar = () => { try { sessionStorage.setItem(K, JSON.stringify({ msgs: msgs.slice(-40).map(m => ({ ...m, cards: m.cards ? m.cards.map(c => c.id || c) : undefined })), p: [...perguntadas] })); } catch (e) { /* ok */ } };
  const acaoHTML = a => a.zap ? `<a class="bot-acao zap" href="${linkZap(a.zap)}" target="_blank" rel="noopener">${esc(a.rotulo)}</a>` : a.politica !== undefined ? `<a class="bot-acao" href="${esc(L.politicas[a.politica].url)}" target="_blank" rel="noopener">${esc(a.rotulo)}</a>` : `<a class="bot-acao" href="${esc(a.href)}" data-fechar>${esc(a.rotulo)}</a>`;
  const cardHTML = p => `<a class="bot-card" href="#/produto/${p.id}" data-fechar><img src="${esc(p.imagemUrl)}" alt="" loading="lazy" onerror="this.onerror=null;this.src=window.__fb"><span><b>${esc(p.nome)}</b><small>${BRL(p.calc.total)} · ${BRL(p.calc.pix)} no Pix</small></span></a>`;
  function desenhar() {
    $('#botMsgs').innerHTML = msgs.map(m => `<div class="bot-m ${m.de}"><div class="bot-b">${esc(m.texto)}${m.cards ? `<div class="bot-cards">${m.cards.map(cardHTML).join('')}</div>` : ''}${m.acoes && m.acoes.length ? `<div class="bot-acoes">${m.acoes.map(acaoHTML).join('')}</div>` : ''}</div></div>`).join('');
    const sobra = B.perguntasProntas.filter(q => !perguntadas.has(q)).slice(0, 6);
    $('#botChips').innerHTML = sobra.map(q => `<button type="button" data-q="${esc(q)}">${esc(q)}</button>`).join('');
    $('#botMsgs').scrollTop = $('#botMsgs').scrollHeight;
  }
  function falar(de, texto, extra = {}) { msgs.push({ de, texto, ...extra }); salvar(); desenhar(); }
  function perguntar(q) {
    perguntadas.add(q); falar('eu', q);
    const digitando = document.createElement('div'); digitando.className = 'bot-m bot'; digitando.innerHTML = '<div class="bot-b digitando"><i></i><i></i><i></i></div>'; $('#botMsgs').appendChild(digitando); $('#botMsgs').scrollTop = 1e6;
    setTimeout(() => { const r = /atendente|falar com/i.test(q) && !/ideal/.test(q) ? { texto: 'Claro! Nosso atendimento responde pelo WhatsApp ' + L.contato.telefone + '.', acoes: [{ rotulo: 'Abrir WhatsApp', zap: 'contato' }] } : responder(q); digitando.remove(); falar('bot', r.texto, { acoes: r.acoes, cards: r.cards }); }, 520);
  }
  /* cards guardam só o id; reidrata ao desenhar */
  const reidratar = () => { const mapa = Object.fromEntries(todosProdutos().map(p => [p.id, p])); msgs.forEach(m => { if (m.cards) m.cards = m.cards.map(c => (typeof c === 'string' ? mapa[c] : c)).filter(Boolean); }); };
  function abrir(v) {
    aberto = v; $('#botPainel').hidden = !v; $('#botFab').setAttribute('aria-expanded', v); $('#botFab').classList.toggle('aberto', v); $('#botDica').hidden = true;
    try { sessionStorage.setItem(K + '.dica', '1'); } catch (e) { /* ok */ }
    if (v) { if (!msgs.length) falar('bot', B.boasVindas); else { reidratar(); desenhar(); } setTimeout(() => $('#botIn').focus({ preventScroll: true }), 50); }
  }
  $('#botFab').addEventListener('click', () => abrir(!aberto)); $('#botX').addEventListener('click', () => abrir(false));
  $('#botChips').addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (b) perguntar(b.dataset.q); });
  $('#botForm').addEventListener('submit', e => { e.preventDefault(); const v = $('#botIn').value.trim(); if (v) { $('#botIn').value = ''; perguntar(v); } });
  $('#botMsgs').addEventListener('click', e => { if (e.target.closest('[data-fechar]')) abrir(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && aberto) abrir(false); });
  let jaViu = false; try { jaViu = !!sessionStorage.getItem(K + '.dica'); } catch (e) { /* ok */ }
  if (!jaViu) setTimeout(() => { if (!aberto) $('#botDica').hidden = false; }, 6000);
  return { abrir, perguntar, responder };
}
