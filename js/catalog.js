/* catalog.js
   Carrega os arquivos de /data e oferece funções de preço, nome, imagem e filtro.
   Aqui não existe nada de tela. Tudo que muda a loja (preços, produtos, textos) está nos JSON. */
export const DB = {};
const ARQUIVOS = ['loja', 'config', 'tamanhos', 'opcoes', 'precos', 'promocoes', 'categorias', 'imagens', 'produtos', 'home', 'busca', 'bot', 'ar'];

export async function carregarDados(base = 'data/') {
  const r = await Promise.all(ARQUIVOS.map(async n => {
    const resp = await fetch(base + n + '.json');
    if (!resp.ok) throw new Error('Não foi possível carregar ' + n + '.json (' + resp.status + ')');
    return resp.json();
  }));
  ARQUIVOS.forEach((n, i) => { DB[n] = r[i]; });
  cache = null;
  return DB;
}

export const BRL = n => Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const achar = (lista, id) => lista.find(x => x.id === id);
export const getTamanho = id => achar(DB.tamanhos, id);
export const getTipo = id => achar(DB.opcoes.tipos, id);
export const getCor = id => achar(DB.opcoes.cores, id);
export const getColchao = id => achar(DB.opcoes.colchoes, id);
export const getCategoria = id => achar(DB.categorias, id);
export const produtoPorId = id => DB.produtos.find(p => p.id === id);
export const semAcento = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/* ---------- Configuração de uma cama ---------- */
/* cfg = { tipo, tamanho, cor, estrutura:'padrao'|'blindada', colchao:'d28'|'d33'|null,
           interior:'tnt'|'suede'|null (só baú), auxiliar:'sim'|'nao' (só conjugada solteiro), nome? } */
export const getInterior = id => achar(DB.opcoes.interiores, id);
export const auxiliarPossivel = c => { const t = getTipo(c.tipo); return !!(t.conjugada && (t.auxiliarTamanhos || []).includes(c.tamanho)); };

export function normalizar(c) {
  const o = { ...c };
  const t0 = getTipo(o.tipo);
  if (t0.tamanhos.length && !t0.tamanhos.includes(o.tamanho)) {
    const compat = DB.opcoes.tipos.find(t => t.montavel !== false && t.tamanhos.includes(o.tamanho));
    if (compat) o.tipo = compat.id;
  }
  const t = getTipo(o.tipo);
  if (!t.tamanhos.length) o.tamanho = null;
  if (!t.colchao) o.colchao = null; else if (!o.colchao) o.colchao = DB.opcoes.padrao.colchao;
  if (!t.estruturas) o.estrutura = 'padrao';
  o.interior = t.bau ? (o.interior || DB.opcoes.padrao.interior) : null;
  o.auxiliar = auxiliarPossivel(o) && o.auxiliar === 'sim' ? 'sim' : 'nao';
  if (!o.cor) o.cor = DB.opcoes.padrao.cor;
  return o;
}

export function cfgDoProduto(p) {
  return normalizar({
    id: p.id, nome: p.nome || null, tipo: p.tipo, tamanho: p.tamanho || null,
    cor: p.cor || DB.opcoes.padrao.cor, estrutura: p.blindada ? 'blindada' : 'padrao',
    colchao: p.colchao || null, interior: p.interior || null, auxiliar: p.auxiliar || 'nao'
  });
}

export function nomeDoConfig(c) {
  if (c.nome) return c.nome;
  const t = getTipo(c.tipo);
  if (!t.tamanhos.length) return t.nome;
  const T = getTamanho(c.tamanho).nome;
  const D = c.colchao ? getColchao(c.colchao).nome.replace('Colchão ', '') : '';
  if (c.tipo === 'colchao') return `Colchão ${T} ${D}`;
  if (t.conjugada) return `${t.prefixo} ${T} ${getCor(c.cor).nome} ${D}${c.auxiliar === 'sim' ? ' com Cama Auxiliar' : ''}`;
  return `${t.prefixo} ${T} ${getCor(c.cor).nome}${c.estrutura === 'blindada' ? ' Blindada' : ''}${t.colchao ? ' + Colchão ' + D : ''}`;
}

/* ---------- Preços ---------- */
const arred = v => (DB.precos.arredondar === 'inteiro' ? Math.round(v) : Math.round(v * 100) / 100);

export function linhasDePreco(c) {
  const t = getTipo(c.tipo), P = DB.precos, ref = P.referencia.valor, pp = P.proporcoes;
  const fixo = P.precosFixos && P.precosFixos[c.tipo];
  if (fixo) return [{ rotulo: fixo.rotulo || t.nome, valor: fixo.valor }];
  const tam = getTamanho(c.tamanho), L = [];
  const add = (rotulo, prop) => L.push({ rotulo, valor: arred(ref * prop * tam.fator) });
  const dens = c.colchao === 'd33' ? pp.colchaoD33Extra : 0;
  const D = c.colchao ? getColchao(c.colchao).nome : '';
  if (t.conjugada) {
    add(`Cama conjugada ${tam.nome} ${getCor(c.cor).nome} (${D} + base unidos)`, pp.conjugadaD28 + dens);
    if (c.auxiliar === 'sim') add('Cama auxiliar embutida', pp.adicionalAuxiliar);
    return L;
  }
  if (t.base) {
    add(`Base box ${tam.nome} ${getCor(c.cor).nome}`, pp.base);
    if (t.bau) add('Compartimento baú (pistão a gás)', pp.adicionalBau);
    if (t.bau && c.interior === 'suede') add('Interior do baú em suede', pp.adicionalInteriorSuede);
    if (c.estrutura === 'blindada') add('Blindagem em chapa de eucalipto', pp.adicionalBlindada);
  }
  if (t.colchao) add(`${D} ${tam.nome}`, pp.colchaoD28 + dens);
  return L;
}

function promoPara(c) {
  return DB.promocoes
    .filter(p => p.ativa && (!p.aplicaEm.tipos || p.aplicaEm.tipos.includes(c.tipo)) && (!p.aplicaEm.tamanhos || p.aplicaEm.tamanhos.includes(c.tamanho)))
    .sort((a, b) => b.percentual - a.percentual)[0] || null;
}

export function calcular(c) {
  const linhas = linhasDePreco(c);
  const subtotal = +linhas.reduce((a, l) => a + l.valor, 0).toFixed(2);
  const fixo = DB.precos.precosFixos && DB.precos.precosFixos[c.tipo];
  let total = subtotal, de = null, promo = null;
  if (fixo && fixo.precoDe) { de = fixo.precoDe; promo = { nome: 'Promoção', percentual: Math.round((1 - subtotal / de) * 100) }; }
  else if ((promo = promoPara(c))) { total = arred(subtotal * (1 - promo.percentual / 100)); de = subtotal; }
  const { pixDesconto, parcelasSemJuros: n } = DB.loja.pagamento;
  return { linhas, subtotal, total, de, promo, pix: +(total * (1 - pixDesconto)).toFixed(2), pixDesconto, parcelas: n, parcela: +(total / n).toFixed(2) };
}

/* ---------- Imagens (sempre por URL, definidas em imagens.json) ---------- */
const resolverArquivo = v => (/^https?:/.test(v) ? v : DB.imagens.base + v);
export function urlImagem(chave) {
  const v = DB.imagens.arquivos[chave];
  if (!v) return null;
  if (v[0] === '@') return urlImagem(v.slice(1));
  return resolverArquivo(v);
}
const chaveDaRegra = (tipo, cor) => (DB.imagens.regras[tipo] || '').replace('{cor}', cor || '');
export function imagemDoProduto(p) {
  if (p.imagem) return urlImagem(p.imagem);
  return urlImagem(chaveDaRegra(p.tipo, p.cor)) || urlImagem(DB.imagens.padrao);
}
/* Fotos da aba "Fotos" do produto: galeria da chave (se houver) ou a foto principal */
export function fotosDoConfig(c) {
  const chave = chaveDaRegra(c.tipo, c.cor), g = DB.imagens.galerias && DB.imagens.galerias[chave];
  if (g && g.length) return g.map(resolverArquivo);
  const u = urlImagem(chave) || urlImagem(DB.imagens.padrao);
  return u ? [u] : [];
}
/* Se alguém colar uma URL pequena (300x300), usamos a de 800x800 nos banners */
export const imagemGrande = u => (u ? u.replace('/300x300/', '/800x800/') : u);

/* ---------- Lista de produtos, filtros e ordenação ---------- */
let cache = null;
export const categoriaDoTipo = tipo => DB.categorias.find(c => c.tipos.includes(tipo));
function enriquecer(p) {
  const cfg = cfgDoProduto(p);
  return { ...p, cfg, calc: calcular(cfg), nome: p.nome || nomeDoConfig(cfg), imagemUrl: imagemDoProduto(p), categoria: categoriaDoTipo(p.tipo).id };
}
export const todosProdutos = () => cache || (cache = DB.produtos.map(enriquecer));

export function filtrar(lista, f = {}) {
  let r = lista;
  if (f.categoria) r = r.filter(p => p.categoria === f.categoria);
  if (f.tag) r = r.filter(p => (p.tags || []).includes(f.tag));
  if (f.promocao) r = r.filter(p => p.calc.de);
  if (f.tamanho) r = r.filter(p => p.tamanho === f.tamanho);
  if (f.tipo) r = r.filter(p => p.tipo === f.tipo);
  if (f.cor) r = r.filter(p => p.cor === f.cor);
  if (f.q) { const ts = semAcento(f.q).split(/\s+/).filter(Boolean); r = r.filter(p => ts.every(t => semAcento(p.nome + ' ' + categoriaDoTipo(p.tipo).nome).includes(t))); }
  return r;
}
export function ordenar(lista, modo) {
  const l = [...lista];
  if (modo === 'menor') l.sort((a, b) => a.calc.total - b.calc.total);
  if (modo === 'maior') l.sort((a, b) => b.calc.total - a.calc.total);
  if (modo === 'nome') l.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  return l;
}
export function menorPreco(categoria) {
  const l = filtrar(todosProdutos(), { categoria });
  return l.length ? Math.min(...l.map(p => p.calc.total)) : null;
}

/* ---------- Modelo 3D a partir de uma configuração (usado pelo 3D do produto, abertura e AR) ---------- */
export function modelo3D(cfg, roupa = true) {
  const t = getTipo(cfg.tipo), tam = cfg.tamanho ? getTamanho(cfg.tamanho) : null, col = cfg.colchao ? getColchao(cfg.colchao) : null;
  const aux = cfg.auxiliar === 'sim';
  return {
    roupa: !!(roupa && t.base && t.colchao), espelho: cfg.tipo === 'espelho', w: tam && tam.largura, l: tam && tam.comprimento,
    base: t.base, bau: t.bau, unido: !!t.conjugada, aux, blind: cfg.estrutura === 'blindada', bip: !!(tam && tam.bipartida && t.base),
    interior: cfg.interior, colchao: cfg.colchao, cor3d: col && col.cor3d, hex: getCor(cfg.cor).hex,
    pes: aux && t.alturaPesAux ? t.alturaPesAux : t.alturaPes || 0, corpo: t.alturaCorpo || 0, alt: DB.opcoes.alturas
  };
}
