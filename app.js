'use strict';

/* ---------- Utilidades ---------- */

const CHAVE = 'planner-semestral';
const app = document.getElementById('app');
const janela = document.getElementById('janela');
const dica = document.getElementById('dica');
const aviso = document.getElementById('aviso');

function el(tag, props = {}, ...filhos) {
  const no = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) no.addEventListener(k.slice(2), v);
    else if (k === 'style') for (const [p, x] of Object.entries(v)) no.style.setProperty(p, x);
    else if (k === 'class') no.className = v;
    else if (k in no && typeof v !== 'string') no[k] = v;
    else no.setAttribute(k, v === true ? '' : v);
  }
  no.append(...filhos.flat(Infinity).filter(f => f !== null && f !== undefined && f !== false));
  return no;
}

const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const copia = o => JSON.parse(JSON.stringify(o));
const soma = (lista, f) => lista.reduce((t, x) => t + f(x), 0);
const limite = (n, a, b) => Math.min(b, Math.max(a, n));

const doisDigitos = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}-${doisDigitos(d.getDate())}`;
const data = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
const mais = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const entre = (a, b) => Math.round((b - a) / 86400000);
const segunda = d => mais(d, -((d.getDay() + 6) % 7));
const diaSemana = d => (d.getDay() + 6) % 7; // 0 = segunda
const hoje = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };

const DIAS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const diaMes = d => `${d.getDate() === 1 ? '1º' : d.getDate()} de ${MESES[d.getMonth()]}`;
const dataCurta = d => `${doisDigitos(d.getDate())}/${doisDigitos(d.getMonth() + 1)}`;
const num = (n, casas = 1) => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: casas });
const plural = (n, um, varios) => `${num(n)} ${n === 1 ? um : varios}`;
const horasMin = min => {
  const h = Math.floor(min / 60), m = Math.round(min % 60);
  if (!h) return `${m} min`;
  return m ? `${h} h ${doisDigitos(m)}` : `${h} h`;
};
const emMinutos = h => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };

/* ---------- Dados ---------- */

let S = carregar();
let diaVisto = iso(hoje());
let rotinaVista = 'util';

function carregar() {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (bruto) return completar(JSON.parse(bruto));
  } catch (e) { console.error('Não deu para ler os dados salvos', e); }
  return copia(DADOS_INICIAIS);
}

// Traz dados salvos por uma versão anterior do site para o formato atual,
// sem mexer no que a pessoa já mudou.
function completar(salvo) {
  const d = { ...copia(DADOS_INICIAIS), ...salvo };
  if ((salvo.versao || 1) < 2) {
    for (const k of ['util', 'fds']) {
      const r = d.rotina[k];
      const noite = r.find(b => b.id === 'u9' && b.t === 'Noite livre');
      if (noite) noite.t = 'Jantar e tempo livre';
      if (!r.some(b => b.h === '20:00' || /jog/i.test(b.t))) {
        r.push({ id: `${k}-jogo`, h: '20:00', t: 'Jogar', tipo: 'base' });
        r.sort((x, y) => x.h.localeCompare(y.h));
      }
    }
    d.versao = 2;
  }
  return d;
}

function salvar() {
  try { localStorage.setItem(CHAVE, JSON.stringify(S)); }
  catch (e) { avisar('Não deu para salvar neste navegador. Baixe uma cópia em Ajustes.'); }
  desenhar();
}

function comDesfazer(texto, fn) {
  const antes = JSON.stringify(S);
  fn();
  salvar();
  avisar(texto, () => { S = JSON.parse(antes); salvar(); });
}

const noPeriodo = (lista, de, ate) => lista.filter(x => x.data >= de && x.data <= ate);
const semanaDe = d => { const s = segunda(d); return [iso(s), iso(mais(s, 6))]; };

const FONTES = {
  manual:  { nome: 'Eu atualizo na mão', unidade: '' },
  estudo:  { nome: 'Horas de estudo registradas', unidade: 'h' },
  leitura: { nome: 'Páginas lidas', unidade: 'páginas' },
  livros:  { nome: 'Livros terminados', unidade: 'livros' },
  treinos: { nome: 'Treinos registrados', unidade: 'treinos' },
  nado:    { nome: 'Maior trecho nadado sem parar', unidade: 'm' },
};

function valorMeta(m) {
  const desde = m.desde || S.config.inicio;
  const depois = lista => lista.filter(x => x.data >= desde);
  switch (m.fonte) {
    case 'estudo': return soma(depois(S.sessoes), x => x.min) / 60;
    case 'leitura': return soma(depois(S.leituras), x => x.paginas);
    case 'livros': return S.livros.filter(l => l.fim && l.fim >= desde).length;
    case 'treinos': return depois(S.treinos).length;
    case 'nado': return Math.max(m.atual || 0, ...S.treinos.map(t => t.trecho || 0));
    default: return m.atual || 0;
  }
}

function modalidadeDoDia(d) {
  const m = S.semanaTreino[diaSemana(d)];
  if (m !== 'alterna') return m;
  const sem = Math.floor(entre(data(S.config.inicioTreino), segunda(d)) / 7);
  return Math.abs(sem) % 2 === 0 ? 'corrida' : 'bike';
}

/* ---------- Peças de tela ---------- */

function raia(fracao, cor, rotulo, n = 20) {
  const f = limite(fracao || 0, 0, 1);
  return el('div', {
    class: 'raia', role: 'progressbar', 'aria-label': rotulo,
    'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(f * 100)),
    style: { '--c': cor },
  }, Array.from({ length: n }, (_, i) => { const x = limite(f * n - i, 0, 1); return el('i', { class: x ? '' : 'vazia', style: { '--f': `${x * 100}%` } }); }));
}

const botao = (texto, onclick, classe = '', extra = {}) =>
  el('button', { type: 'button', class: `btn ${classe}`.trim(), onclick, ...extra }, texto);

const cartao = (titulo, acoes, ...corpo) => el('section', { class: 'cartao' },
  el('div', { class: 'cabeca' }, el('h2', {}, titulo), acoes && el('div', { class: 'acoes' }, acoes)), corpo);

const tituloPagina = (titulo, texto, acoes) => el('div', { class: 'titulo-pagina' },
  el('div', {}, el('h1', {}, titulo), texto && el('p', {}, texto)),
  acoes && el('div', { class: 'acoes' }, acoes));

let relogioAviso;
function avisar(texto, desfazer) {
  clearTimeout(relogioAviso);
  aviso.replaceChildren(el('span', {}, texto));
  if (desfazer) aviso.append(el('button', { type: 'button', onclick: () => { aviso.hidden = true; desfazer(); } }, 'Desfazer'));
  aviso.hidden = false;
  relogioAviso = setTimeout(() => { aviso.hidden = true; }, desfazer ? 7000 : 4000);
}

function mostrarDica(alvo) {
  dica.textContent = alvo.dataset.dica;
  dica.hidden = false;
  const r = alvo.getBoundingClientRect(), t = dica.getBoundingClientRect();
  const y = r.top - t.height - 8;
  dica.style.left = `${limite(r.left + r.width / 2 - t.width / 2, 8, innerWidth - t.width - 8)}px`;
  dica.style.top = `${y < 8 ? r.bottom + 8 : y}px`;
}
for (const ev of ['pointerover', 'focusin']) document.addEventListener(ev, e => {
  const alvo = e.target.closest && e.target.closest('[data-dica]');
  if (alvo) mostrarDica(alvo); else dica.hidden = true;
});
addEventListener('scroll', () => { dica.hidden = true; }, true);

// Formulário genérico. Cada campo: { nome, rotulo, tipo, valor, opcoes, dica, ...atributos }
function formulario({ titulo, campos, aoSalvar, aoExcluir, texto = 'Salvar' }) {
  const entradas = campos.map(({ nome, rotulo, tipo = 'text', valor, opcoes, dica: ajuda, ...attrs }) => {
    let campo;
    if (tipo === 'select') {
      campo = el('select', { name: nome, ...attrs }, opcoes.map(([v, t]) => el('option', { value: v }, t)));
      if (valor !== undefined) campo.value = valor;
    } else {
      campo = el(tipo === 'textarea' ? 'textarea' : 'input', { name: nome, ...(tipo === 'textarea' ? {} : { type: tipo }), ...attrs });
      if (valor !== undefined && valor !== null) campo.value = valor;
    }
    return el('label', { class: 'campo' }, el('span', {}, rotulo), campo, ajuda && el('small', {}, ajuda));
  });
  const form = el('form', {
    method: 'dialog',
    onsubmit: e => {
      e.preventDefault();
      const v = {};
      for (const c of campos) {
        const x = form.elements[c.nome].value.trim();
        v[c.nome] = c.tipo === 'number' ? (x === '' ? null : Number(x)) : x;
      }
      janela.close();
      aoSalvar(v);
    },
  },
    el('h2', { id: 'janela-titulo' }, titulo), entradas,
    el('div', { class: 'pe' },
      aoExcluir && botao('Excluir', () => { janela.close(); aoExcluir(); }, 'discreto perigo'),
      botao('Cancelar', () => janela.close(), 'discreto'),
      el('button', { type: 'submit', class: 'btn forte' }, texto)));
  janela.replaceChildren(form);
  janela.showModal();
}

/* ---------- Registrar ---------- */

function registrarEstudo(min) {
  if (!S.materias.length) return editarMateria(null, () => registrarEstudo(min));
  formulario({
    titulo: 'Registrar estudo',
    campos: [
      { nome: 'materia', rotulo: 'Matéria', tipo: 'select', opcoes: S.materias.map(m => [m.id, m.nome]), valor: (S.sessoes.at(-1) || S.materias[0]).materia || S.materias[0].id },
      { nome: 'min', rotulo: 'Minutos', tipo: 'number', min: '1', max: '1440', step: '1', required: true, valor: min },
      { nome: 'data', rotulo: 'Dia', tipo: 'date', required: true, valor: iso(hoje()), max: iso(hoje()) },
      { nome: 'nota', rotulo: 'O que estudou (opcional)' },
    ],
    aoSalvar: v => {
      S.sessoes.push({ id: novoId(), ...v });
      salvar();
      avisar(`${horasMin(v.min)} de estudo registradas.`);
    },
  });
}

function registrarLeitura(livroId) {
  const lendo = S.livros.filter(l => !l.fim);
  if (!lendo.length) return editarLivro(null, id => registrarLeitura(id));
  formulario({
    titulo: 'Registrar leitura',
    campos: [
      { nome: 'livro', rotulo: 'Livro', tipo: 'select', valor: livroId || lendo[0].id, opcoes: lendo.map(l => [l.id, `${l.titulo} (página ${l.atual} de ${l.paginas})`]) },
      { nome: 'pagina', rotulo: 'Parei na página', tipo: 'number', min: '1', step: '1', required: true },
      { nome: 'data', rotulo: 'Dia', tipo: 'date', required: true, valor: iso(hoje()), max: iso(hoje()) },
    ],
    aoSalvar: v => {
      const l = S.livros.find(x => x.id === v.livro);
      const pagina = Math.min(v.pagina, l.paginas);
      const lidas = pagina - l.atual;
      if (lidas <= 0) return avisar(`Você já estava na página ${l.atual} desse livro.`);
      S.leituras.push({ id: novoId(), livro: l.id, data: v.data, paginas: lidas });
      l.atual = pagina;
      if (pagina === l.paginas) l.fim = v.data;
      salvar();
      avisar(l.fim ? `Livro terminado: ${l.titulo}.` : `${plural(lidas, 'página registrada', 'páginas registradas')}.`);
    },
  });
}

function registrarTreino(d = hoje()) {
  const previsto = modalidadeDoDia(d);
  formulario({
    titulo: 'Registrar treino',
    campos: [
      { nome: 'tipo', rotulo: 'Modalidade', tipo: 'select', valor: previsto === 'descanso' ? 'corrida' : previsto, opcoes: ['natacao', 'corrida', 'bike', 'outro'].map(k => [k, MODALIDADES[k]]) },
      { nome: 'data', rotulo: 'Dia', tipo: 'date', required: true, valor: iso(d), max: iso(hoje()) },
      { nome: 'min', rotulo: 'Minutos', tipo: 'number', min: '1', max: '1440', step: '1', required: true },
      { nome: 'km', rotulo: 'Distância em km (opcional)', tipo: 'number', min: '0', step: '0.01', dica: 'Na natação, 400 m são 0,4 km.' },
      { nome: 'trecho', rotulo: 'Natação: maior trecho sem parar, em metros (opcional)', tipo: 'number', min: '0', step: '1' },
      { nome: 'nota', rotulo: 'Como foi (opcional)' },
    ],
    aoSalvar: v => {
      if (v.tipo !== 'natacao') v.trecho = null;
      S.treinos.push({ id: novoId(), ...v });
      salvar();
      avisar('Treino registrado.');
    },
  });
}

/* ---------- Editar ---------- */

const ESCOLHA_TIPO = ['estudo', 'treino', 'leitura', 'pessoal'].map(k => [k, TIPOS[k].nome]);

function editarMeta(m, padrao = {}) {
  const x = m || { tipo: 'pessoal', prazo: 'ferias', fonte: 'manual', atual: 0, unidade: '', ...padrao };
  formulario({
    titulo: m ? 'Editar meta' : 'Nova meta',
    campos: [
      { nome: 'nome', rotulo: 'Meta', required: true, maxlength: '80', valor: x.nome },
      { nome: 'tipo', rotulo: 'Área', tipo: 'select', opcoes: ESCOLHA_TIPO, valor: x.tipo },
      { nome: 'prazo', rotulo: 'Prazo', tipo: 'select', opcoes: [['ferias', 'Até o fim das férias'], ['semestre', 'Até o fim do semestre']], valor: x.prazo },
      { nome: 'fonte', rotulo: 'Como contar', tipo: 'select', opcoes: Object.entries(FONTES).map(([k, f]) => [k, f.nome]), valor: x.fonte, dica: 'Fora a primeira opção, a barra anda sozinha com os seus registros.' },
      { nome: 'alvo', rotulo: 'Quanto quer alcançar', tipo: 'number', min: '0.1', step: 'any', required: true, valor: x.alvo },
      { nome: 'atual', rotulo: 'Quanto já fez (se conta na mão)', tipo: 'number', min: '0', step: 'any', valor: x.atual },
      { nome: 'unidade', rotulo: 'Unidade', maxlength: '20', valor: x.unidade, placeholder: 'páginas, horas, vezes' },
    ],
    aoSalvar: v => {
      v.atual = v.atual || 0;
      v.unidade = v.unidade || FONTES[v.fonte].unidade;
      if (m) Object.assign(m, v); else S.metas.push({ id: novoId(), ...v });
      salvar();
    },
    aoExcluir: m && (() => comDesfazer('Meta excluída.', () => { S.metas = S.metas.filter(y => y.id !== m.id); })),
  });
}

function editarMateria(m, depois) {
  formulario({
    titulo: m ? 'Editar matéria' : 'Nova matéria',
    campos: [
      { nome: 'nome', rotulo: 'Matéria', required: true, maxlength: '60', valor: m && m.nome },
      { nome: 'horas', rotulo: 'Meta por semana, em horas (opcional)', tipo: 'number', min: '0', step: '0.5', valor: m && m.horas },
    ],
    aoSalvar: v => {
      if (m) Object.assign(m, v); else S.materias.push({ id: novoId(), ...v });
      salvar();
      if (depois) depois();
    },
    aoExcluir: m && (() => comDesfazer('Matéria e horas dela excluídas.', () => {
      S.materias = S.materias.filter(y => y.id !== m.id);
      S.sessoes = S.sessoes.filter(y => y.materia !== m.id);
      if (S.cronometro && S.cronometro.materia === m.id) S.cronometro = null;
    })),
  });
}

function editarLivro(l, depois) {
  formulario({
    titulo: l ? 'Editar livro' : 'Novo livro',
    campos: [
      { nome: 'titulo', rotulo: 'Título', required: true, maxlength: '120', valor: l && l.titulo },
      { nome: 'autor', rotulo: 'Quem escreveu (opcional)', maxlength: '80', valor: l && l.autor },
      { nome: 'paginas', rotulo: 'Total de páginas', tipo: 'number', min: '1', step: '1', required: true, valor: l && l.paginas },
      ...(l ? [] : [{ nome: 'atual', rotulo: 'Já está em qual página?', tipo: 'number', min: '0', step: '1', valor: 0 }]),
    ],
    aoSalvar: v => {
      let id;
      if (l) {
        Object.assign(l, v);
        l.atual = Math.min(l.atual, l.paginas);
        if (l.atual < l.paginas) delete l.fim; else l.fim = l.fim || iso(hoje());
      } else {
        id = novoId();
        S.livros.push({ id, ...v, atual: limite(v.atual || 0, 0, v.paginas - 1) });
      }
      salvar();
      if (depois) depois(id);
    },
    aoExcluir: l && (() => comDesfazer('Livro excluído.', () => {
      S.livros = S.livros.filter(y => y.id !== l.id);
      S.leituras = S.leituras.filter(y => y.livro !== l.id);
    })),
  });
}

/* ---------- Metas ---------- */

function cartaoMeta(m, editavel) {
  const atual = valorMeta(m), f = atual / m.alvo;
  const pronto = f >= 1;
  return el('div', { class: 'meta' },
    el('div', { class: 'topo-meta' }, el('h3', {}, m.nome),
      el('span', { class: 'valor' }, el('strong', {}, `${Math.floor(limite(f, 0, 1) * 100)}%`))),
    raia(f, TIPOS[m.tipo].cor, m.nome),
    el('div', { class: 'rodape' },
      el('small', {}, `${num(atual)} de ${num(m.alvo)} ${m.unidade}${pronto ? ' · concluída' : ''}`),
      el('div', { class: 'acoes' },
        m.fonte === 'manual' && !pronto && botao('Somar', () => formulario({
          titulo: m.nome,
          campos: [{ nome: 'n', rotulo: `Quanto somar${m.unidade ? `, em ${m.unidade}` : ''}`, tipo: 'number', step: 'any', required: true, valor: 1 }],
          texto: 'Somar',
          aoSalvar: v => { m.atual = Math.max(0, (m.atual || 0) + v.n); salvar(); },
        })),
        editavel && botao('Editar', () => editarMeta(m), 'discreto', { 'aria-label': `Editar meta ${m.nome}` }))));
}

function convitesDeMeta() {
  const tem = tipo => S.metas.some(m => m.tipo === tipo);
  return [
    !tem('leitura') && botao('Definir meta de leitura', () => editarMeta(null, { nome: 'Ler', tipo: 'leitura', fonte: 'leitura', unidade: 'páginas' })),
    !tem('estudo') && botao('Definir meta de estudo', () => editarMeta(null, { nome: 'Estudar', tipo: 'estudo', fonte: 'estudo', unidade: 'h' })),
    !tem('pessoal') && botao('Definir meta pessoal', () => editarMeta(null)),
  ].filter(Boolean);
}

/* ---------- Página: Hoje ---------- */

function abertura() {
  const h = hoje(), ini = data(S.config.inicio), volta = data(S.config.volta);
  const falta = entre(h, volta);
  const quando = `${DIAS[diaSemana(h)]}${diaSemana(h) < 5 ? '-feira' : ''}, ${diaMes(h)}`;
  let numero, texto, total, passados, esq, dir;
  if (falta > 0) {
    numero = falta;
    texto = `${falta === 1 ? 'dia' : 'dias'} até as aulas voltarem`;
    total = Math.max(1, entre(ini, volta)); passados = limite(entre(ini, h), 0, total);
    esq = `Começo em ${diaMes(ini)}`; dir = `Aulas em ${diaMes(volta)}`;
  } else {
    numero = Math.floor(-falta / 7) + 1;
    texto = 'semana de aulas do semestre';
    total = 18; passados = Math.min(numero - 1, total);
    esq = `Aulas desde ${diaMes(volta)}`; dir = '18 semanas';
  }
  // Em períodos longos, cada boia representa mais de um dia.
  const n = Math.min(total, 90);
  const boias = Array.from({ length: n }, (_, i) => {
    const de = i * total / n, ate = (i + 1) * total / n;
    return el('i', { class: passados >= ate ? '' : passados >= de ? 'hoje' : 'vazia', style: { '--f': passados >= ate ? '100%' : '0%' } });
  });
  return el('section', { class: 'abertura', 'aria-label': 'Período' },
    el('div', { class: 'linha' },
      el('p', { class: 'contagem' }, el('strong', {}, falta > 0 ? String(numero) : `${numero}ª`), el('span', {}, texto)),
      el('p', { class: 'hoje-data' }, quando)),
    el('div', { class: 'raia', 'aria-hidden': 'true' }, boias),
    el('div', { class: 'legenda-raia' }, el('span', {}, esq), el('span', {}, dir)));
}

function linhaDoDia() {
  const d = data(diaVisto), ehHoje = diaVisto === iso(hoje());
  const blocos = S.rotina[diaSemana(d) < 5 ? 'util' : 'fds'];
  const feitos = new Set((S.dias[diaVisto] || {}).ids || []);
  const agora = new Date().getHours() * 60 + new Date().getMinutes();
  const contam = [...blocos.filter(b => b.tipo !== 'base'), ...S.habitos];

  const caixinha = b => el('input', {
    type: 'checkbox', checked: feitos.has(b.id), 'data-bloco': b.id, onchange: e => {
      const ids = new Set(feitos);
      if (e.target.checked) ids.add(b.id); else ids.delete(b.id);
      S.dias[diaVisto] = { ids: contam.filter(x => ids.has(x.id)).map(x => x.id), total: contam.length };
      salvar();
      const volta = app.querySelector(`[data-bloco="${CSS.escape(b.id)}"]`);
      if (volta) volta.focus({ preventScroll: true });
    },
  });

  const itens = blocos.map((b, i) => {
    const ini = emMinutos(b.h), fim = blocos[i + 1] ? emMinutos(blocos[i + 1].h) : ini + 60;
    const atual = ehHoje && agora >= ini && (agora < fim || i === blocos.length - 1);
    const base = b.tipo === 'base', feito = feitos.has(b.id);
    const mod = b.tipo === 'treino' ? modalidadeDoDia(d) : null;
    const nome = mod ? `${b.t}: ${MODALIDADES[mod].toLowerCase()}` : b.t;
    const corpo = [
      !base && caixinha(b),
      el('span', { class: 'texto' }, el('span', { class: 'nome' }, nome),
        blocos[i + 1] && el('small', {}, base || b.t.startsWith(TIPOS[b.tipo].nome) ? horasMin(fim - ini) : `${TIPOS[b.tipo].nome} · ${horasMin(fim - ini)}`)),
      atual && el('span', { class: 'marca-agora' }, 'Agora'),
    ];
    return el('li', { class: atual ? 'agora' : '', style: { '--dur': String(limite(fim - ini, 0, 150)), '--c': TIPOS[b.tipo].cor } },
      el('time', {}, b.h),
      el(base ? 'div' : 'label', { class: `bloco${base ? ' base' : ''}${feito ? ' feito' : ''}` }, corpo));
  });

  const ir = n => { diaVisto = iso(mais(d, n)); desenhar(); };
  return cartao(ehHoje ? 'Seu dia' : `${DIAS[diaSemana(d)]}, ${diaMes(d)}`, [
    botao('Dia anterior', () => ir(-1), 'discreto'),
    !ehHoje && botao('Voltar para hoje', () => { diaVisto = iso(hoje()); desenhar(); }),
    ehHoje && el('a', { class: 'btn', href: '#rotina', style: { 'text-decoration': 'none' } }, 'Editar rotina'),
  ], el('p', { class: 'menor', style: { 'margin-bottom': '12px' } }, `${contam.filter(b => feitos.has(b.id)).length} de ${contam.length} etapas feitas`),
  el('ol', { class: 'dia' }, itens),
  S.habitos.length > 0 && el('div', { class: 'habitos' }, el('h3', {}, 'Todo dia'),
    S.habitos.map(b => el('label', { class: `bloco${feitos.has(b.id) ? ' feito' : ''}`, style: { '--c': TIPOS.pessoal.cor } },
      caixinha(b), el('span', { class: 'texto' }, el('span', { class: 'nome' }, b.t))))));
}

function numerosDaSemana() {
  const [de, ate] = semanaDe(hoje());
  const min = soma(noPeriodo(S.sessoes, de, ate), x => x.min);
  const pag = soma(noPeriodo(S.leituras, de, ate), x => x.paginas);
  const tre = noPeriodo(S.treinos, de, ate).length;
  const previstos = S.semanaTreino.filter(x => x !== 'descanso').length;
  const linha = (tipo, valor, fn, nome) => el('li', {},
    el('span', { class: 'etiqueta', style: { '--c': TIPOS[tipo].cor } }, TIPOS[tipo].nome),
    el('strong', {}, valor), botao('Registrar', fn, '', { 'aria-label': `Registrar ${nome}` }));
  return cartao('Esta semana', null, el('ul', { class: 'numeros' },
    linha('estudo', horasMin(min), () => registrarEstudo(), 'estudo'),
    linha('leitura', plural(pag, 'página', 'páginas'), () => registrarLeitura(), 'leitura'),
    linha('treino', `${tre} de ${previstos}`, () => registrarTreino(), 'treino')));
}

function mapa() {
  const ini = segunda(data(S.config.inicio)), h = iso(hoje());
  const grade = el('div', { class: 'mapa' });
  let mesAnterior = -1, ultimaCol = -9;
  ['Seg', '', 'Qua', '', 'Sex', '', 'Dom'].forEach((t, i) =>
    t && grade.append(el('span', { class: 'sem', style: { 'grid-row': String(i + 2), 'grid-column': '1' } }, t)));
  for (let c = 0; c < 26; c++) {
    const seg = mais(ini, c * 7), fimSem = mais(seg, 6);
    if (fimSem.getMonth() !== mesAnterior && c - ultimaCol > 1) {
      grade.append(el('span', { class: 'mes', style: { 'grid-row': '1', 'grid-column': String(c + 2) } }, MESES[fimSem.getMonth()].slice(0, 3)));
      mesAnterior = fimSem.getMonth(); ultimaCol = c;
    }
    for (let l = 0; l < 7; l++) {
      const d = mais(seg, l), k = iso(d), reg = S.dias[k];
      const f = reg && reg.total ? reg.ids.length / reg.total : 0;
      const n = f === 0 ? 0 : Math.max(1, Math.ceil(f * 4));
      const situacao = reg && reg.ids.length ? `${reg.ids.length} de ${reg.total} etapas feitas` : k > h ? 'Ainda não chegou' : 'Nada marcado';
      const texto = `${DIAS[l]}, ${diaMes(d)}\n${situacao}`;
      grade.append(el('button', {
        type: 'button', tabindex: k === h ? '0' : '-1',
        class: [k < S.config.inicio && 'fora', k >= S.config.volta && 'aula', k === h && 'hoje'].filter(Boolean).join(' '),
        'data-n': String(n), 'data-dica': texto, 'aria-label': texto.replace('\n', ': '),
        style: { 'grid-row': String(l + 2), 'grid-column': String(c + 2), cursor: k <= h ? 'pointer' : 'default' },
        onclick: () => { if (k <= h) { diaVisto = k; dica.hidden = true; desenhar(); } },
      }));
    }
  }
  const amostra = i => el('i', { style: { background: `var(--calor-${i})` } });
  return cartao('Seu semestre, dia a dia', null,
    el('div', { class: 'rolagem' }, grade),
    el('div', { class: 'escala' },
      el('span', {}, 'Nada', [0, 1, 2, 3, 4].map(amostra), 'Tudo feito'),
      el('span', {}, el('i', { style: { background: 'var(--calor-0)', 'box-shadow': 'inset 0 -3px 0 color-mix(in srgb, var(--tinta) 22%, transparent)' } }), 'Dias de aula'),
      el('span', {}, 'Clique em um dia para ver ou corrigir.')));
}

function paginaHoje() {
  const convites = convitesDeMeta();
  return el('div', { class: 'pilha' },
    el('h1', { class: 'so-leitor' }, 'Hoje'),
    abertura(),
    el('div', { class: 'duas' }, linhaDoDia(),
      el('div', { class: 'pilha' },
        numerosDaSemana(),
        cartao('Metas', el('a', { class: 'btn discreto', href: '#metas', style: { 'text-decoration': 'none' } }, 'Ver todas'),
          el('div', { class: 'metas' }, S.metas.slice(0, 5).map(m => cartaoMeta(m)), convites.length > 0 && el('div', { class: 'acoes' }, convites))))),
    mapa());
}

/* ---------- Página: Metas ---------- */

function paginaMetas() {
  const grupo = (prazo, titulo) => {
    const lista = S.metas.filter(m => m.prazo === prazo);
    return cartao(titulo, null, lista.length
      ? el('div', { class: 'grade-metas' }, lista.map(m => cartaoMeta(m, true)))
      : el('p', { class: 'vazio' }, 'Nenhuma meta com esse prazo ainda.'));
  };
  const convites = convitesDeMeta();
  return el('div', { class: 'pilha' },
    tituloPagina('Metas', 'As metas ligadas a estudo, leitura e treino andam sozinhas com o que você registra.', botao('Nova meta', () => editarMeta(null), 'forte')),
    convites.length > 0 && el('div', { class: 'acoes' }, convites),
    grupo('ferias', `Férias, até ${diaMes(mais(data(S.config.volta), -1))}`),
    grupo('semestre', 'Semestre'));
}

/* ---------- Página: Estudos ---------- */

function graficoHoras() {
  const atual = segunda(hoje()), primeira = segunda(data(S.config.inicio));
  const ini = mais(atual, -49) > primeira ? mais(atual, -49) : primeira;
  const semanas = Array.from({ length: 8 }, (_, i) => {
    const s = mais(ini, i * 7);
    return { s, horas: soma(noPeriodo(S.sessoes, iso(s), iso(mais(s, 6))), x => x.min) / 60 };
  });
  const alvo = soma(S.materias, m => m.horas || 0);
  const maior = Math.max(alvo, ...semanas.map(x => x.horas), 1);
  const passo = [0.5, 1, 2, 5, 10, 20, 50].find(p => maior / p <= 4) || 50;
  const teto = Math.ceil(maior * 1.05 / passo) * passo;
  const pct = v => `${v / teto * 100}%`;
  const pico = Math.max(...semanas.map(x => x.horas));
  const marcas = [];
  for (let v = passo; v <= teto; v += passo) marcas.push(el('div', { class: 'grade', style: { bottom: pct(v) } }, el('span', {}, num(v))));
  return [
    el('p', { class: 'menor', style: { 'margin-bottom': '16px' } }, 'Horas por semana, contando de segunda a domingo'),
    el('div', { class: 'colunas' }, marcas,
      alvo > 0 && el('div', { class: 'alvo', style: { bottom: pct(alvo) } }, el('span', {}, `Meta: ${num(alvo)} h`)),
      semanas.map(x => el('button', { type: 'button', class: 'coluna', 'data-dica': `Semana de ${dataCurta(x.s)}\n${horasMin(x.horas * 60)}${alvo ? ` de ${num(alvo)} h` : ''}`, 'aria-label': `Semana de ${dataCurta(x.s)}: ${horasMin(x.horas * 60)}` },
        el('i', { style: { height: pct(x.horas) } }),
        x.horas > 0 && x.horas === pico && el('span', { class: 'topo-valor', style: { bottom: `calc(${pct(x.horas)} + 3px)` } }, `${num(x.horas)} h`),
        el('span', { class: 'eixo' }, dataCurta(x.s))))),
    el('details', {}, el('summary', {}, 'Ver em tabela'),
      el('table', {}, el('thead', {}, el('tr', {}, el('th', {}, 'Semana de'), el('th', {}, 'Tempo'))),
        el('tbody', {}, semanas.map(x => el('tr', {}, el('td', {}, dataCurta(x.s)), el('td', {}, horasMin(x.horas * 60))))))),
  ];
}

const tempoCorrido = () => {
  const s = Math.floor((Date.now() - S.cronometro.inicio) / 1000);
  return `${Math.floor(s / 3600)}:${doisDigitos(Math.floor(s / 60) % 60)}:${doisDigitos(s % 60)}`;
};

function cronometro() {
  if (!S.materias.length) return null;
  if (S.cronometro) {
    const m = S.materias.find(x => x.id === S.cronometro.materia);
    return cartao('Estudando agora', null, el('div', { class: 'cronometro' },
      el('output', { id: 'relogio' }, tempoCorrido()), el('span', {}, m ? m.nome : ''),
      el('div', { class: 'acoes' },
        botao('Parar e salvar', () => {
          const min = Math.round((Date.now() - S.cronometro.inicio) / 60000);
          const materia = S.cronometro.materia;
          S.cronometro = null;
          if (min >= 1) S.sessoes.push({ id: novoId(), materia, min, data: iso(hoje()), nota: '' });
          salvar();
          avisar(min >= 1 ? `${horasMin(min)} de estudo registrados.` : 'Menos de um minuto: nada foi registrado.');
        }, 'forte'),
        botao('Descartar', () => comDesfazer('Tempo descartado.', () => { S.cronometro = null; }), 'discreto'))));
  }
  const escolha = el('select', { 'aria-label': 'Matéria', style: { width: 'auto', 'max-width': '100%' } }, S.materias.map(m => el('option', { value: m.id }, m.nome)));
  return cartao('Cronômetro', null, el('div', { class: 'cronometro' }, escolha,
    botao('Começar a estudar', () => { S.cronometro = { materia: escolha.value, inicio: Date.now() }; salvar(); }, 'forte')));
}

function paginaEstudos() {
  const [de, ate] = semanaDe(hoje());
  const daSemana = noPeriodo(S.sessoes, de, ate);
  const nomes = Object.fromEntries(S.materias.map(m => [m.id, m.nome]));
  const recentes = [...S.sessoes].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 8);
  return el('div', { class: 'pilha' },
    tituloPagina('Estudos', null, [
      S.materias.length > 0 && botao('Registrar estudo', () => registrarEstudo(), 'forte'),
      botao('Nova matéria', () => editarMateria(null), S.materias.length ? '' : 'forte')]),
    cronometro(),
    el('div', { class: 'duas' },
      cartao('Tempo de estudo', null, graficoHoras()),
      cartao('Matérias nesta semana', null, S.materias.length
        ? el('div', { class: 'metas' }, S.materias.map(m => {
          const min = soma(daSemana.filter(x => x.materia === m.id), x => x.min);
          const total = soma(S.sessoes.filter(x => x.materia === m.id), x => x.min);
          return el('div', { class: 'meta' },
            el('div', { class: 'topo-meta' }, el('h3', {}, m.nome), el('span', { class: 'valor' }, el('strong', {}, horasMin(min)))),
            m.horas > 0 && raia(min / 60 / m.horas, 'var(--estudo)', m.nome),
            el('div', { class: 'rodape' },
              el('small', {}, `${m.horas > 0 ? `Meta de ${num(m.horas)} h · ` : ''}${horasMin(total)} no total`),
              botao('Editar', () => editarMateria(m), 'discreto', { 'aria-label': `Editar ${m.nome}` })));
        }))
        : el('p', { class: 'vazio' }, 'Adicione as matérias que você quer estudar. Cada uma pode ter uma meta de horas por semana.'))),
    recentes.length > 0 && cartao('Últimos registros', null, el('ul', { class: 'lista' }, recentes.map(s => el('li', {},
      el('div', {}, el('strong', {}, horasMin(s.min)), ` de ${nomes[s.materia] || 'matéria excluída'}`, el('br'), el('small', {}, `${dataCurta(data(s.data))}${s.nota ? ` · ${s.nota}` : ''}`)),
      botao('Excluir', () => comDesfazer('Registro excluído.', () => { S.sessoes = S.sessoes.filter(x => x.id !== s.id); }), 'discreto'))))));
}

/* ---------- Página: Leitura ---------- */

function paginaLeitura() {
  const lendo = S.livros.filter(l => !l.fim), lidos = S.livros.filter(l => l.fim);
  const [de, ate] = semanaDe(hoje());
  const daSemana = soma(noPeriodo(S.leituras, de, ate), x => x.paginas);
  const total = soma(S.leituras, x => x.paginas);
  const item = l => {
    const paginasPorDia = (() => {
      const r = S.leituras.filter(x => x.livro === l.id);
      const dias = new Set(r.map(x => x.data)).size;
      return dias ? soma(r, x => x.paginas) / dias : 0;
    })();
    const falta = l.paginas - l.atual;
    return el('div', { class: 'meta' },
      el('div', { class: 'topo-meta' }, el('h3', {}, l.titulo), el('span', { class: 'valor' }, el('strong', {}, `${Math.floor(l.atual / l.paginas * 100)}%`))),
      l.autor && el('p', { class: 'menor', style: { margin: '-6px 0 8px' } }, l.autor),
      raia(l.atual / l.paginas, 'var(--leitura)', l.titulo),
      el('div', { class: 'rodape' },
        el('small', {}, l.fim ? `Terminado em ${diaMes(data(l.fim))}`
          : `Página ${num(l.atual)} de ${num(l.paginas)}${paginasPorDia ? ` · nesse ritmo, mais ${plural(Math.ceil(falta / paginasPorDia), 'dia de leitura', 'dias de leitura')}` : ''}`),
        el('div', { class: 'acoes' },
          !l.fim && botao('Registrar', () => registrarLeitura(l.id), '', { 'aria-label': `Registrar leitura de ${l.titulo}` }),
          botao('Editar', () => editarLivro(l), 'discreto', { 'aria-label': `Editar ${l.titulo}` }))));
  };
  return el('div', { class: 'pilha' },
    tituloPagina('Leitura', total ? `${plural(daSemana, 'página', 'páginas')} nesta semana, ${num(total)} no total.` : null, botao('Novo livro', () => editarLivro(null), 'forte')),
    cartao('Lendo', null, lendo.length ? el('div', { class: 'grade-metas' }, lendo.map(item))
      : el('p', { class: 'vazio' }, 'Nenhum livro em andamento. Escolha um dos que você tem em casa e adicione com o total de páginas.')),
    lidos.length > 0 && cartao('Terminados', null, el('div', { class: 'grade-metas' }, lidos.map(item))));
}

/* ---------- Página: Treino ---------- */

function paginaTreino() {
  const h = hoje(), seg = segunda(h);
  const iniTreino = data(S.config.inicioTreino);
  const semana = Math.floor(entre(iniTreino, seg) / 7);
  const dias = DIAS.map((nome, i) => {
    const d = mais(seg, i), k = iso(d), mod = modalidadeDoDia(d);
    const feitos = S.treinos.filter(t => t.data === k);
    const folga = mod === 'descanso' && !feitos.length;
    return el('li', { class: [k === iso(h) && 'hoje', feitos.length && 'feito', folga && 'folga'].filter(Boolean).join(' ') },
      el('small', {}, `${nome}, ${dataCurta(d)}`),
      el('strong', {}, feitos.length ? feitos.map(t => MODALIDADES[t.tipo]).join(' e ') : MODALIDADES[mod]),
      feitos.length ? el('small', {}, `Feito, ${horasMin(soma(feitos, t => t.min))}`)
        : !folga && k <= iso(h) && k >= S.config.inicio && botao('Registrar', () => registrarTreino(d), '', { 'aria-label': `Registrar treino de ${nome}` }));
  });
  const nadoTexto = n => n.length === 1 ? '400 m sem parar' : `${n.map((x, i) => [x, i]).filter(([x, i]) => n.indexOf(x) === i).map(([x]) => { const q = n.filter(y => y === x).length; return `${q} de ${x} m`; }).join(' e ')}, com pausa`;
  const recentes = [...S.treinos].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 8);

  return el('div', { class: 'pilha' },
    tituloPagina('Treino', 'Cinco dias por semana, rumo a um triatlo super sprint: 400 m de natação, 10 km de bike e 2,5 km de corrida.', [
      botao('Registrar treino', () => registrarTreino(), 'forte'),
      botao('Mudar os dias', editarSemanaTreino)]),
    cartao('Esta semana', null, el('ul', { class: 'semana' }, dias)),
    cartao('Plano das férias', null,
      el('p', { class: 'vazio', style: { 'margin-bottom': '12px' } },
        `${semana < 0 ? `A semana 1 começa em ${diaMes(iniTreino)}. ` : ''}Na natação o total é sempre 400 m: o que muda é parar cada vez menos. É uma sugestão de partida, então repita uma semana sempre que ela pesar.`),
      el('ol', { class: 'plano' }, PLANO_TREINO.map((p, i) => {
        const s = mais(iniTreino, i * 7);
        return el('li', { class: i === semana ? 'atual' : '', 'aria-current': i === semana ? 'step' : null },
          el('div', {}, el('strong', {}, `Semana ${i + 1}`), el('small', { style: { margin: 0 } }, `${dataCurta(s)} a ${dataCurta(mais(s, 6))}`)),
          el('div', {}, el('div', { class: 'trechos', 'aria-hidden': 'true' }, p.nado.map(t => el('i', { style: { flex: `${t} 1 0` } }))), el('small', {}, `Natação: ${nadoTexto(p.nado)}`)),
          el('small', {}, `Corrida: ${p.corrida}`),
          el('small', {}, `Bike: ${p.bike}`));
      }))),
    recentes.length > 0 && cartao('Últimos treinos', null, el('ul', { class: 'lista' }, recentes.map(t => el('li', {},
      el('div', {}, el('strong', {}, MODALIDADES[t.tipo]), `, ${horasMin(t.min)}${t.km ? `, ${num(t.km, 2)} km` : ''}`, el('br'),
        el('small', {}, [dataCurta(data(t.data)), t.trecho && `maior trecho: ${t.trecho} m`, t.nota].filter(Boolean).join(' · '))),
      botao('Excluir', () => comDesfazer('Treino excluído.', () => { S.treinos = S.treinos.filter(x => x.id !== t.id); }), 'discreto'))))));
}

function editarSemanaTreino() {
  const opcoes = ['natacao', 'corrida', 'bike', 'alterna', 'outro', 'descanso'].map(k => [k, MODALIDADES[k]]);
  formulario({
    titulo: 'Dias de treino',
    campos: DIAS.map((d, i) => ({ nome: `d${i}`, rotulo: d, tipo: 'select', opcoes, valor: S.semanaTreino[i] })),
    aoSalvar: v => { S.semanaTreino = DIAS.map((_, i) => v[`d${i}`]); salvar(); },
  });
}

/* ---------- Página: Rotina ---------- */

function paginaRotina() {
  const lista = S.rotina[rotinaVista];
  const mudar = (b, campo, valor) => { b[campo] = valor; lista.sort((x, y) => x.h.localeCompare(y.h)); salvar(); };
  const aba = (k, t) => el('button', { type: 'button', 'aria-pressed': String(rotinaVista === k), onclick: () => { rotinaVista = k; desenhar(); } }, t);
  return el('div', { class: 'pilha' },
    tituloPagina('Rotina', 'Cada etapa vai do horário dela até o começo da próxima. O que não for pausa aparece com caixinha para marcar na página Hoje.'),
    el('section', { class: 'cartao' },
      el('div', { class: 'cabeca' }, el('div', { class: 'troca' }, aba('util', 'Segunda a sexta'), aba('fds', 'Fim de semana')),
        botao('Nova etapa', () => formulario({
          titulo: 'Nova etapa',
          campos: [
            { nome: 'h', rotulo: 'Começa às', tipo: 'time', required: true },
            { nome: 't', rotulo: 'O que é', required: true, maxlength: '80' },
            { nome: 'tipo', rotulo: 'Área', tipo: 'select', opcoes: Object.entries(TIPOS).map(([k, t]) => [k, t.nome]), valor: 'pessoal' },
          ],
          aoSalvar: v => { lista.push({ id: novoId(), ...v }); lista.sort((x, y) => x.h.localeCompare(y.h)); salvar(); },
        }), 'forte')),
      el('ol', { class: 'editor' }, lista.map(b => el('li', {},
        el('input', { type: 'time', value: b.h, 'aria-label': `Horário de ${b.t}`, onchange: e => { if (e.target.value) mudar(b, 'h', e.target.value); else e.target.value = b.h; } }),
        el('input', { class: 'nome-bloco', type: 'text', maxlength: '80', value: b.t, 'aria-label': 'Nome da etapa', onchange: e => { const t = e.target.value.trim(); if (t) mudar(b, 't', t); else e.target.value = b.t; } }),
        (() => {
          const s = el('select', { 'aria-label': `Área de ${b.t}`, onchange: e => mudar(b, 'tipo', e.target.value) }, Object.entries(TIPOS).map(([k, t]) => el('option', { value: k }, t.nome)));
          s.value = b.tipo;
          return s;
        })(),
        botao('Excluir', () => comDesfazer('Etapa excluída.', () => { S.rotina[rotinaVista] = lista.filter(x => x.id !== b.id); }), 'discreto', { 'aria-label': `Excluir ${b.t}` }))))),
    cartao('Todo dia', botao('Novo hábito', () => editarHabito(null)),
      el('p', { class: 'vazio', style: { 'margin-bottom': '8px' } }, 'Caixinhas sem horário, que aparecem todos os dias na página Hoje.'),
      el('ul', { class: 'lista' }, S.habitos.map(h => el('li', {}, el('div', {}, h.t),
        botao('Editar', () => editarHabito(h), 'discreto', { 'aria-label': `Editar ${h.t}` }))))));
}

function editarHabito(h) {
  formulario({
    titulo: h ? 'Editar hábito' : 'Novo hábito',
    campos: [{ nome: 't', rotulo: 'O que você quer marcar todo dia', required: true, maxlength: '80', valor: h && h.t }],
    aoSalvar: v => { if (h) h.t = v.t; else S.habitos.push({ id: novoId(), t: v.t }); salvar(); },
    aoExcluir: h && (() => comDesfazer('Hábito excluído.', () => { S.habitos = S.habitos.filter(x => x.id !== h.id); })),
  });
}

/* ---------- Ajustes ---------- */

function abrirAjustes() {
  const ini = el('input', { type: 'date', value: S.config.inicio });
  const volta = el('input', { type: 'date', value: S.config.volta });
  const treino = el('input', { type: 'date', value: S.config.inicioTreino });
  const arquivo = el('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: importar });
  janela.replaceChildren(el('div', { class: 'corpo-janela' },
    el('h2', { id: 'janela-titulo' }, 'Ajustes'),
    el('label', { class: 'campo' }, el('span', {}, 'Começo do planner'), ini),
    el('label', { class: 'campo' }, el('span', {}, 'Volta às aulas'), volta),
    el('label', { class: 'campo' }, el('span', {}, 'Semana 1 do treino'), treino),
    el('div', { class: 'linha-ajuste' }, el('h3', {}, 'Seus dados'),
      el('small', {}, 'Ficam guardados só neste navegador. Para levar ao celular ou a outro computador, baixe uma cópia aqui e abra o arquivo lá.'),
      el('div', { class: 'acoes' }, botao('Baixar cópia', exportar), botao('Abrir cópia', () => arquivo.click()), arquivo,
        botao('Recomeçar do zero', () => { janela.close(); comDesfazer('Tudo voltou ao começo.', () => { S = copia(DADOS_INICIAIS); }); }, 'discreto perigo'))),
    el('div', { class: 'pe' }, botao('Cancelar', () => janela.close(), 'discreto'), botao('Salvar', () => {
      if (!ini.value || !volta.value || !treino.value) return avisar('Preencha as três datas.');
      if (volta.value <= ini.value) return avisar('A volta às aulas precisa ser depois do começo.');
      S.config = { ...S.config, inicio: ini.value, volta: volta.value, inicioTreino: iso(segunda(data(treino.value))) };
      janela.close(); salvar();
    }, 'forte'))));
  janela.showModal();
}

function exportar() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' }));
  el('a', { href: url, download: `planner-${iso(hoje())}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function importar(e) {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    const listas = ['metas', 'materias', 'sessoes', 'livros', 'leituras', 'treinos', 'semanaTreino'];
    if (!d || !d.config || !d.rotina || !d.dias || listas.some(k => !Array.isArray(d[k]))) throw new Error('formato');
    janela.close();
    comDesfazer('Cópia aberta. Os dados daqui foram trocados pelos do arquivo.', () => { S = completar(d); });
  } catch (erro) {
    janela.close();
    avisar('Esse arquivo não é uma cópia do planner.');
  }
}

/* ---------- Início ---------- */

const PAGINAS = { hoje: paginaHoje, metas: paginaMetas, estudos: paginaEstudos, leitura: paginaLeitura, treino: paginaTreino, rotina: paginaRotina };
const paginaAtual = () => { const k = location.hash.slice(1); return PAGINAS[k] ? k : 'hoje'; };

function desenhar() {
  const k = paginaAtual();
  app.replaceChildren(PAGINAS[k]());
  for (const a of document.querySelectorAll('.abas a')) {
    if (a.hash === `#${k}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
}

addEventListener('hashchange', () => { dica.hidden = true; desenhar(); scrollTo(0, 0); app.focus({ preventScroll: true }); });
addEventListener('storage', e => { if (e.key === CHAVE) { S = carregar(); desenhar(); } });
document.getElementById('abrir-ajustes').addEventListener('click', abrirAjustes);

setInterval(() => { const r = document.getElementById('relogio'); if (r && S.cronometro) r.textContent = tempoCorrido(); }, 1000);

// Atualiza a marca de "Agora" e vira o dia sem precisar recarregar.
let ultimoDia = iso(hoje());
setInterval(() => {
  const h = iso(hoje());
  if (h !== ultimoDia) { if (diaVisto === ultimoDia) diaVisto = h; ultimoDia = h; }
  if (paginaAtual() === 'hoje' && !janela.open && !app.contains(document.activeElement)) desenhar();
}, 60000);

desenhar();
