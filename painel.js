// Painel administrativo das mentorias Elite. Primeira área real: Edital.
// A tela não lê o banco direto: tudo passa pela função "painel", que confere a chave da equipe.
const CONFIG = { funcao: 'https://pqvxoxxuzowvzpeuonsq.supabase.co/functions/v1/painel', mentoria: 'elite-prf' };
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);

// A chave chega no endereço (#k=...), fica guardada neste aparelho até a pessoa sair, e some do endereço.
let CHAVE = '';
try { CHAVE = localStorage.getItem('painel-chave') || ''; } catch (e) {}
const mk = location.hash.match(/k=([A-Za-z0-9_-]{32,200})/);
if (mk) {
  CHAVE = mk[1];
  try { localStorage.setItem('painel-chave', CHAVE); history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
}
const PONTE = LOCAL && !CHAVE; // no computador de desenvolvimento, o servidor local guarda a chave

async function api(acao, dados) {
  let r, j = null;
  try {
    r = await fetch(PONTE ? '/api' : CONFIG.funcao, {
      method: 'POST',
      headers: Object.assign({ 'content-type': 'application/json' }, PONTE ? {} : { 'x-chave': CHAVE }),
      body: JSON.stringify(Object.assign({ acao }, dados || {})),
    });
    j = await r.json();
  } catch (e) { throw new Error('Não consegui falar com o banco. Confira a internet e tente de novo.'); }
  if (!r.ok || !j || j.erro) throw new Error((j && j.erro) || 'O banco não respondeu como esperado. Tente de novo.');
  return j;
}

const AREAS = [['geral', 'Visão geral', ''],
  ['edital', 'Edital', 'Conteúdo'], ['cobertura', 'Cobertura', 'Conteúdo'], ['acervo', 'Acervo', 'Conteúdo'], ['provas', 'Provas', 'Conteúdo'], ['producao', 'Produção', 'Conteúdo'],
  ['simulados', 'Simulados', 'Alunos'], ['alunos', 'Alunos', 'Alunos'], ['comunidade', 'Comunidade', 'Alunos'], ['anne', 'Anne', 'Alunos'],
  ['mentorias', 'Mentorias', 'Negócio'], ['comercial', 'Comercial', 'Negócio'], ['marketing', 'Marketing', 'Negócio'], ['equipe', 'Equipe', 'Negócio']];
const NO_AR = ['edital'];
const TIPOS = ['Teoria', 'Letra de lei', 'Cálculo', 'Interpretação de texto'];
const CURTO = { 'Língua Portuguesa': 'Português', 'Raciocínio Lógico-Matemático': 'Rac. Lógico', 'Ética e Cidadania': 'Ética', 'Língua Estrangeira (Inglês ou Espanhol)': 'Líng. Estrangeira', 'Legislação de Trânsito': 'Trânsito', 'Direito Administrativo': 'Administrativo', 'Direito Constitucional': 'Constitucional', 'Direito Penal': 'Penal', 'Direito Processual Penal': 'Proc. Penal', 'Legislação Especial': 'Leg. Especial', 'Direitos Humanos': 'Dir. Humanos' };
const SITUACAO = { referencia: 'Edital de referência: é o último publicado', publicado: 'Edital publicado', encerrado: 'Edital encerrado' };
const FORMATO = { certo_errado: 'Certo ou errado', multipla_escolha: 'Múltipla escolha' };
const PERFIL = { administrador: 'Administrador', pedagogico: 'Pedagógico', revisor: 'Revisor', marketing: 'Marketing', comercial: 'Comercial', atendimento: 'Atendimento' };

const S = { ed: null, erro: '', disc: null, linhas: {}, carregandoLinhas: false, erroLinhas: '', busca: '', folha: null, salvando: false, registro: [] };

const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const sem = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
const quando = d => new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const podeEscrever = () => S.ed && ['administrador', 'pedagogico'].includes(S.ed.perfil);
const discAtual = () => S.ed.disciplinas.find(d => d.id === S.disc);

let relogio;
function torrada(t) { const e = document.getElementById('torrada'); e.textContent = t; e.hidden = false; clearTimeout(relogio); relogio = setTimeout(() => { e.hidden = true; }, 3800); }

// ---------- Moldura
function moldura() {
  let g = '';
  const falta = S.ed ? S.ed.disciplinas.reduce((s, d) => s + d.linhas - d.conferidas, 0) : 0;
  document.getElementById('nav').innerHTML = AREAS.map(a => {
    const t = a[2] && a[2] !== g ? `<span class="grp">${a[2]}</span>` : ''; g = a[2];
    const vivo = NO_AR.includes(a[0]);
    return t + `<button ${vivo ? 'aria-current="page"' : 'disabled'}>${a[1]}${vivo ? (falta ? `<i class="num">${falta}</i>` : '') : '<small>em breve</small>'}</button>`;
  }).join('');
  if (S.ed) {
    const e = S.ed.edital;
    document.getElementById('ment').innerHTML = `<b>${esc(e.mentoria)}</b><small>Edital de ${esc(e.ano)} · ${esc(e.banca)} · ficha versão ${esc(e.versao_ficha)}</small>`;
    document.getElementById('acesso').innerHTML = 'Acesso: chave da equipe · ' + esc(PERFIL[S.ed.perfil] || S.ed.perfil) + (CHAVE ? ' <button class="sair" data-ac="sair">Sair deste aparelho</button>' : '');
  }
}

// ---------- Edital
function grupos(ls) {
  const g = [];
  ls.forEach(l => {
    const u = g[g.length - 1];
    if (u && u.cod === l.cod_assunto && u.nome === l.assunto) u.l.push(l); else g.push({ cod: l.cod_assunto, nome: l.assunto, l: [l] });
  });
  return g;
}
function linhaFicha(l) {
  const casa = l.origem !== 'edital';
  return `<div class="fl ${casa ? 'casa' : ''}"><span class="id num">${esc(l.codigo)}</span><span class="tx">${l.cod_subitem ? `<b>${esc(l.cod_subitem)}</b> ` : ''}${l.subitem ? esc(l.subitem) : '<span class="suave">sem subitem: o assunto é a própria linha</span>'}${casa ? '<br><small>Desdobramento da casa</small>' : ''}${l.observacao ? `<br><small>${esc(l.observacao)}</small>` : ''}</span><span class="az">${esc(l.lei_ligada)}</span><span class="az">${esc(l.tipo)}</span><span class="cf">${podeEscrever() ? `<button class="botao sec mini" data-ac="editar" data-v="${l.id}">Editar</button>` : ''}</span></div>`;
}
function listaHtml() {
  if (S.erroLinhas) return `<p class="nota"><b>Não deu para carregar as linhas.</b> ${esc(S.erroLinhas)} <button class="botao sec mini" data-ac="disc" data-v="${S.disc}">Tentar de novo</button></p>`;
  const todas = S.linhas[S.disc];
  if (!todas) return '<p class="espera">Carregando as linhas…</p>';
  const q = sem(S.busca.trim());
  const gs = grupos(todas).map((g, i) => ({ i, cod: g.cod, nome: g.nome, total: g.l.length, l: q ? g.l.filter(l => sem([l.codigo, l.assunto, l.cod_subitem, l.subitem, l.lei_ligada].join(' ')).includes(q)) : g.l })).filter(g => g.l.length);
  if (!gs.length) return '<p class="suave">Nenhuma linha desta disciplina tem esse texto.</p>';
  return gs.map(g => `<div class="ass"><header><b>${g.cod ? esc(g.cod) + '. ' : ''}${esc(g.nome)}</b><span class="linha"><small class="num">${plural(g.total, 'linha', 'linhas')}</small>${podeEscrever() ? `<button class="botao sec mini" data-ac="renomear" data-v="${g.i}">Renomear</button>` : ''}</span></header>${g.l.map(linhaFicha).join('')}</div>`).join('');
}
function registroHtml() {
  if (!S.registro.length) return '<p class="suave">Nenhuma alteração feita ainda.</p>';
  return `<div class="reg">${S.registro.map(r => {
    const d = r.depois || {}, a = r.antes || {};
    const o = r.acao === 'renomear assunto do edital'
      ? `Assunto «${esc(a.assunto)}» passou a «${esc(d.assunto)}» em ${plural(d.linhas || 0, 'linha', 'linhas')}`
      : `${r.codigo ? esc(r.codigo) + ': ' : ''}` + Object.keys(d).map(k => `${esc({ subitem: 'subitem', cod_subitem: 'código do subitem', lei_ligada: 'lei ligada', tipo: 'tipo', observacao: 'observação' }[k] || k)} de «${esc(a[k] == null ? 'vazio' : a[k])}» para «${esc(d[k] == null ? 'vazio' : d[k])}»`).join('; ');
    return `<div>${o}<small>${esc(quando(r.criado_em))} · ${esc(String(r.autor).replace('chave:', 'chave da equipe, '))}</small></div>`;
  }).join('')}</div>`;
}
function telaEdital() {
  const e = S.ed.edital, ds = S.ed.disciplinas, d = discAtual();
  const total = ds.reduce((s, x) => s + x.linhas, 0), conf = ds.reduce((s, x) => s + x.conferidas, 0), itens = S.ed.blocos.reduce((s, b) => s + (b.itens || 0), 0);
  return `
  <div class="topo"><div><div class="rot">Edital</div><h1>Ficha do edital, linha a linha</h1><p>Tudo na mentoria nasce daqui. Aula, videoaula, pergunta e questão só existem presas a uma linha desta ficha.</p></div></div>
  <section class="cartao">
    <div class="linha"><h2>Conferência da ficha</h2><b class="num">${conf} de ${total} linhas conferidas</b></div>
    <div class="trilho v"><b style="width:${pct(conf, total)}%"></b></div>
    <div class="leg"><span><i style="background:#fff"></i>texto do edital</span><span><i style="background:var(--azul-fraco)"></i>proposta da IA</span><span><i style="background:#FFE2B8"></i>desdobramento da casa</span></div>
    ${e.fonte ? `<p class="nota"><b>Atenção.</b> ${esc(e.fonte)}</p>` : ''}
    <p class="nota"><b>Conferir linha.</b> A conferência fica com o nome de quem conferiu, então o botão entra junto com o login da equipe. Por enquanto esta tela corrige os textos.</p>
  </section>
  <div class="duas">
    <section class="cartao"><h2>Dados da prova</h2>
      <div class="kv"><div><b>Órgão</b><span>${esc(e.orgao)}</span></div><div><b>Cargo</b><span>${esc(e.cargo)}</span></div><div><b>Banca</b><span>${esc(e.banca)} · edital de ${esc(e.ano)}</span></div><div><b>Escolaridade</b><span>${esc(e.escolaridade)}</span></div><div><b>Situação</b><span>${esc(SITUACAO[e.situacao] || e.situacao)}</span></div><div><b>Formato</b><span>${esc(FORMATO[e.formato_questoes] || e.formato_questoes)}${e.tem_discursiva ? ' · com ' + esc(String(e.discursiva_descricao || 'prova discursiva').toLowerCase()) : ''}</span></div><div><b>Pontuação</b><span>${esc(e.regra_pontuacao)}</span></div><div><b>Data da prova</b><span>${e.data_prova ? esc(new Date(e.data_prova).toLocaleDateString('pt-BR', { timeZone: 'UTC' })) + (e.data_prova_tipo === 'provavel' ? ' (provável)' : '') : '<span class="am">a lançar pelo pedagógico</span>'}</span></div></div></section>
    <section class="cartao"><div class="linha"><h2>Blocos da prova</h2><b class="num">${plural(itens, 'item', 'itens')}</b></div>
      <div class="blocos">${S.ed.blocos.map(b => `<div><b class="num">${esc(b.itens)}</b><small>${esc(b.nome || 'Bloco ' + b.bloco)} · ${plural(b.disciplinas, 'disciplina', 'disciplinas')}</small></div>`).join('')}</div>
      ${ds.some(x => x.questoes_prova == null) ? '<p class="nota"><b>Itens por disciplina.</b> O edital só informa o total por bloco. A divisão por disciplina, que o ciclo do plano usa, sai das provas enviadas na área Provas.</p>' : ''}</section>
  </div>
  <section class="cartao">
    <div class="linha"><h2>Assuntos do edital</h2><input class="busca" id="busca" type="search" placeholder="Procurar nesta disciplina" aria-label="Procurar nesta disciplina" value="${esc(S.busca)}"></div>
    <div class="filtros" role="group" aria-label="Disciplina">${ds.map(x => `<button data-ac="disc" data-v="${x.id}" aria-pressed="${x.id === S.disc}">${esc(CURTO[x.disciplina] || x.disciplina)}</button>`).join('')}</div>
    <div class="linha"><span><b>${esc(d.disciplina)}</b> <span class="suave">· Bloco ${esc(d.bloco)} · ${plural(d.assuntos, 'assunto', 'assuntos')} · ${plural(d.linhas, 'linha', 'linhas')} · ${d.conferidas} conferidas</span></span></div>
    <div id="lista">${listaHtml()}</div>
  </section>
  <section class="cartao"><div class="linha"><h2>Últimas alterações</h2><small class="suave">Toda mudança fica registrada com o valor de antes e o de depois.</small></div><div id="registro">${registroHtml()}</div></section>`;
}

// ---------- Folhas de edição
function folhaHtml() {
  const f = S.folha; if (!f) return '';
  if (f.tipo === 'linha') {
    const l = f.linha;
    return `<div class="veu" data-ac="fecha"><div class="folha" role="dialog" aria-label="Editar linha ${esc(l.codigo)}">
      <div class="linha"><h2>${esc(l.codigo)}</h2><button class="botao sec mini" data-ac="fecha">Fechar</button></div>
      <p class="suave">${esc(discAtual().disciplina)} · ${l.cod_assunto ? esc(l.cod_assunto) + '. ' : ''}${esc(l.assunto)}</p>
      <label class="campo">Código do subitem<input id="f-cod" maxlength="20" value="${esc(l.cod_subitem)}"></label>
      <label class="campo">Subitem do edital<textarea id="f-sub" rows="4" maxlength="600">${esc(l.subitem)}</textarea></label>
      <label class="campo">Lei ou norma ligada<input id="f-lei" maxlength="300" value="${esc(l.lei_ligada)}"></label>
      <label class="campo">Tipo<select id="f-tipo">${TIPOS.map(t => `<option ${t === l.tipo ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="campo">Observação do pedagógico<textarea id="f-obs" rows="3" maxlength="1000">${esc(l.observacao)}</textarea></label>
      <p class="erro-f" id="f-erro" role="alert"></p>
      <div class="linha"><small class="suave">A alteração fica registrada.</small><button class="botao pet" data-ac="salvar-linha">Salvar</button></div>
    </div></div>`;
  }
  return `<div class="veu" data-ac="fecha"><div class="folha" role="dialog" aria-label="Renomear assunto">
    <div class="linha"><h2>Renomear assunto</h2><button class="botao sec mini" data-ac="fecha">Fechar</button></div>
    <p class="suave">${esc(discAtual().disciplina)} · vale para ${f.total === 1 ? 'a única linha' : 'as ' + f.total + ' linhas'} deste assunto.</p>
    <label class="campo">Nome do assunto no edital<textarea id="f-nome" rows="3" maxlength="600">${esc(f.nome)}</textarea></label>
    <p class="erro-f" id="f-erro" role="alert"></p>
    <div class="linha"><small class="suave">A alteração fica registrada.</small><button class="botao pet" data-ac="salvar-assunto">Salvar</button></div>
  </div></div>`;
}
function abreFolha(f) { S.folha = f; document.getElementById('folha').innerHTML = folhaHtml(); const c = document.querySelector('#folha textarea, #folha input'); if (c) c.focus(); }
function fechaFolha() { S.folha = null; document.getElementById('folha').innerHTML = ''; }
function erroFolha(t) { const e = document.getElementById('f-erro'); if (e) e.textContent = t; }

// ---------- Desenho e dados
function render(manter) {
  const y = window.scrollY, app = document.getElementById('app');
  moldura();
  if (S.erro) app.innerHTML = `<section class="cartao"><h2>Não deu para abrir o painel</h2><p>${esc(S.erro)}</p><div><button class="botao pet" data-ac="recarregar">Tentar de novo</button></div></section>`;
  else if (!S.ed) app.innerHTML = '<p class="espera">Carregando o edital…</p>';
  else app.innerHTML = telaEdital();
  if (manter) window.scrollTo(0, y);
}
function redesenhaLista() { const e = document.getElementById('lista'); if (e) e.innerHTML = listaHtml(); }

async function carregaRegistro() {
  try { S.registro = (await api('registro')).registro; const e = document.getElementById('registro'); if (e) e.innerHTML = registroHtml(); } catch (e) {}
}
async function carregaLinhas(id) {
  S.disc = id; S.busca = ''; S.erroLinhas = '';
  render(true);
  if (S.linhas[id]) return;
  try { S.linhas[id] = (await api('linhas', { disciplina_id: id })).linhas; }
  catch (e) { S.erroLinhas = e.message; }
  if (S.disc === id) redesenhaLista();
}
async function inicio() {
  S.erro = ''; S.ed = null; render();
  if (!PONTE && !CHAVE) { S.erro = 'Acesso restrito. Abra o painel pelo link com a chave da equipe.'; render(); return; }
  try { S.ed = await api('edital', { mentoria: CONFIG.mentoria }); }
  catch (e) { S.erro = e.message; render(); return; }
  carregaRegistro();
  await carregaLinhas(S.ed.disciplinas[0].id);
}

async function salvarLinha() {
  if (S.salvando) return;
  const l = S.folha.linha, v = id => document.getElementById(id).value;
  const campos = { cod_subitem: v('f-cod'), subitem: v('f-sub'), lei_ligada: v('f-lei'), tipo: v('f-tipo'), observacao: v('f-obs') };
  S.salvando = true; erroFolha('');
  try {
    const r = await api('salvar-linha', { id: l.id, campos });
    const limpa = t => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t || null; };
    Object.assign(l, { cod_subitem: limpa(campos.cod_subitem), subitem: limpa(campos.subitem), lei_ligada: limpa(campos.lei_ligada), tipo: campos.tipo, observacao: limpa(campos.observacao) });
    fechaFolha(); redesenhaLista();
    torrada(r.mudou ? 'Linha salva. A alteração ficou registrada.' : 'Nada mudou nesta linha.');
    if (r.mudou) carregaRegistro();
  } catch (e) { erroFolha(e.message); }
  S.salvando = false;
}
async function salvarAssunto() {
  if (S.salvando) return;
  const f = S.folha, para = document.getElementById('f-nome').value.replace(/\s+/g, ' ').trim();
  if (!para) { erroFolha('Escreva o nome do assunto.'); return; }
  S.salvando = true; erroFolha('');
  try {
    const r = await api('renomear-assunto', { disciplina_id: S.disc, cod_assunto: f.cod, de: f.nome, para });
    S.linhas[S.disc].forEach(l => { if (l.assunto === f.nome && l.cod_assunto === f.cod) { l.assunto = para; if (r.catalogo && l.origem === 'edital' && l.catalogo_nome === f.nome) l.catalogo_nome = para; } });
    fechaFolha(); redesenhaLista();
    torrada(r.linhas ? 'Assunto renomeado em ' + plural(r.linhas, 'linha', 'linhas') + '.' : 'O nome já era esse.');
    if (r.linhas) carregaRegistro();
  } catch (e) { erroFolha(e.message); }
  S.salvando = false;
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-ac]'); if (!b || b.disabled) return;
  const ac = b.dataset.ac, v = b.dataset.v;
  if (ac === 'fecha') { if (b.classList.contains('veu') && e.target.closest('.folha')) return; fechaFolha(); }
  else if (ac === 'recarregar') inicio();
  else if (ac === 'sair') { try { localStorage.removeItem('painel-chave'); } catch (x) {} location.reload(); }
  else if (ac === 'disc') { if (S.erroLinhas) delete S.linhas[v]; carregaLinhas(v); }
  else if (ac === 'editar') { const l = (S.linhas[S.disc] || []).find(x => x.id === v); if (l) abreFolha({ tipo: 'linha', linha: l }); }
  else if (ac === 'renomear') { const g = grupos(S.linhas[S.disc] || [])[+v]; if (g) abreFolha({ tipo: 'assunto', cod: g.cod, nome: g.nome, total: g.l.length }); }
  else if (ac === 'salvar-linha') salvarLinha();
  else if (ac === 'salvar-assunto') salvarAssunto();
});
document.addEventListener('input', e => { if (e.target.id === 'busca') { S.busca = e.target.value; redesenhaLista(); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.folha) fechaFolha(); });

inicio();
