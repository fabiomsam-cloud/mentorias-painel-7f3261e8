// Painel administrativo das mentorias Elite. Primeira área real: Edital.
// A tela não lê o banco direto: tudo passa pela função "painel", que identifica quem está usando.
const CONFIG = {
  funcao: 'https://pqvxoxxuzowvzpeuonsq.supabase.co/functions/v1/painel',
  auth: 'https://pqvxoxxuzowvzpeuonsq.supabase.co/auth/v1',
  apikey: 'sb_publishable_ewXiMi_WH97zGGRM8rOy5Q_3Bj_kQSG', // chave pública do projeto: sozinha não abre nenhuma tabela
  mentoria: null, // a mentoria aberta; nula no painel geral da casa
  publicado: 'https://fabiomsam-cloud.github.io/mentorias-painel-7f3261e8/',
};
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
// O painel tem dois níveis. Sem mentoria aberta, é o painel geral da casa: a lista de mentorias, a biblioteca e a equipe.
// Com uma mentoria aberta, o menu é só dela, como um projeto à parte. A mentoria aberta fica guardada neste aparelho.
try { const g = localStorage.getItem('painel-mentoria'); if (g && /^[a-z0-9-]{2,60}$/.test(g)) CONFIG.mentoria = g; } catch (e) {}
if (LOCAL) { const m = new URLSearchParams(location.search).get('mentoria'); if (m) CONFIG.mentoria = m; } // só no desenvolvimento
const NA_CASA = !CONFIG.mentoria;
function trocaMentoria(slug, area) {
  try { if (slug) localStorage.setItem('painel-mentoria', slug); else localStorage.removeItem('painel-mentoria'); } catch (e) {}
  try { history.replaceState(null, '', location.pathname + (area ? '#' + area : '')); } catch (e) {}
  location.reload();
}
// As últimas mentorias abertas neste aparelho, para voltar a elas com um toque.
const recentes = () => { try { return JSON.parse(localStorage.getItem('painel-recentes') || '[]'); } catch (e) { return []; } };
function lembra(slug, nome) { try { const r = recentes().filter(x => x.slug !== slug); r.unshift({ slug, nome }); localStorage.setItem('painel-recentes', JSON.stringify(r.slice(0, 6))); } catch (e) {} }
function esquece(slug) { try { localStorage.setItem('painel-recentes', JSON.stringify(recentes().filter(x => x.slug !== slug))); } catch (e) {} }
// No computador de desenvolvimento a página só fala com o servidor local, que repassa os pedidos.
const BASE_FUNCAO = LOCAL ? '/api' : CONFIG.funcao;
const BASE_AUTH = LOCAL ? '/auth' : CONFIG.auth;

// ---------- Quem está usando: login por pessoa (sessão) ou chave provisória
let SESSAO = null, CHAVE = '';
try { SESSAO = JSON.parse(localStorage.getItem('painel-sessao') || 'null'); CHAVE = localStorage.getItem('painel-chave') || ''; } catch (e) {}
const mk = location.hash.match(/k=([A-Za-z0-9_-]{32,200})/);
const mc = location.hash.match(/convite=([A-Za-z0-9_-]{20,200})/);
const CONVITE = mc ? mc[1] : '';
if (mk) { CHAVE = mk[1]; try { localStorage.setItem('painel-chave', CHAVE); } catch (e) {} }
if (mk || mc) try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
const PEDE_LOGIN = LOCAL && /[?&]login\b/.test(location.search); // só para testar a tela de entrada no desenvolvimento
const semLogin = () => !SESSAO && (LOCAL ? !PEDE_LOGIN : !!CHAVE); // entra pela chave (ou pela ponte local)

function guardaSessao(j) {
  SESSAO = j && j.access_token ? { a: j.access_token, r: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000 } : null;
  try { if (SESSAO) localStorage.setItem('painel-sessao', JSON.stringify(SESSAO)); else localStorage.removeItem('painel-sessao'); } catch (e) {}
}
function esqueceChave() { CHAVE = ''; try { localStorage.removeItem('painel-chave'); } catch (e) {} }
function traduz(j) {
  const t = j ? [j.error_code, j.code, j.error, j.msg, j.error_description, j.message].join(' ') : '';
  if (/invalid_credentials|invalid_grant|Invalid login/i.test(t)) return 'E-mail ou senha incorretos.';
  if (/otp_expired|expired|invalid.*token|token.*invalid/i.test(t)) return 'Este link já foi usado ou venceu. Peça um link novo.';
  if (/weak_password|at least|should be/i.test(t)) return 'Senha fraca. Use pelo menos 10 caracteres.';
  if (/same_password/i.test(t)) return 'Escolha uma senha diferente da anterior.';
  if (/rate|too many/i.test(t)) return 'Muitas tentativas. Espere um minuto e tente de novo.';
  return 'Não deu para entrar. Tente de novo.';
}
async function auth(caminho, corpo, metodo, portador) {
  let r, j = null;
  try {
    r = await fetch(BASE_AUTH + caminho, {
      method: metodo || 'POST',
      headers: Object.assign({ 'content-type': 'application/json', apikey: CONFIG.apikey }, portador ? { authorization: 'Bearer ' + portador } : {}),
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
    j = await r.json().catch(() => null);
  } catch (e) { throw new Error('Não consegui falar com o servidor de login. Confira a internet e tente de novo.'); }
  if (!r.ok) throw new Error(traduz(j));
  return j;
}
let renovando = null;
async function tokenValido() {
  if (!SESSAO) return '';
  if (SESSAO.exp - Date.now() > 90000) return SESSAO.a;
  if (!renovando) renovando = auth('/token?grant_type=refresh_token', { refresh_token: SESSAO.r }).then(guardaSessao, () => guardaSessao(null)).finally(() => { renovando = null; });
  await renovando;
  return SESSAO ? SESSAO.a : '';
}

async function api(acao, dados, funcao) {
  const t = await tokenValido();
  let r, j = null;
  try {
    r = await fetch(BASE_FUNCAO + (funcao ? (LOCAL ? '/' : '-') + funcao : ''), {
      method: 'POST',
      headers: Object.assign({ 'content-type': 'application/json' }, t ? { authorization: 'Bearer ' + t } : (!LOCAL && CHAVE ? { 'x-chave': CHAVE } : {})),
      body: JSON.stringify(Object.assign({ acao }, dados || {})),
    });
    j = await r.json();
  } catch (e) { throw new Error('Não consegui falar com o banco. Confira a internet e tente de novo.'); }
  if (r.status === 401 && t) { guardaSessao(null); S.tela = 'login'; S.ed = null; render(); throw new Error('Sua entrada venceu. Entre de novo.'); }
  if (!r.ok || !j || j.erro) throw new Error((j && j.erro) || 'O banco não respondeu como esperado. Tente de novo.');
  return j;
}

// O conteúdo é da casa: biblioteca, produção, videoaulas e provas ficam no painel geral e servem a todas as mentorias.
// Dentro da mentoria fica só o que é dela: o edital, o que falta para ela, os alunos e as configurações.
const AREAS = NA_CASA
  ? [['mentorias', 'Mentorias', ''],
    ['biblioteca', 'Biblioteca', 'Conteúdo da casa'], ['producao', 'Produção', 'Conteúdo da casa'], ['acervo', 'Videoaulas', 'Conteúdo da casa'], ['provas', 'Provas', 'Conteúdo da casa'],
    ['equipe', 'Equipe', 'Casa'], ['comercial', 'Comercial', 'Casa'], ['marketing', 'Marketing', 'Casa']]
  : [['geral', 'Visão geral', ''], ['criacao', 'Passos da criação', ''],
    ['edital', 'Edital', 'Conteúdo'], ['cobertura', 'Cobertura', 'Conteúdo'],
    ['simulados', 'Simulados', 'Alunos'], ['alunos', 'Alunos', 'Alunos'], ['comunidade', 'Comunidade', 'Alunos'], ['anne', 'Anne', 'Alunos'],
    ['ajustes', 'Configurações', 'Mentoria']];
const NO_AR = NA_CASA ? ['mentorias', 'biblioteca', 'producao', 'acervo', 'provas', 'equipe'] : ['geral', 'criacao', 'edital', 'cobertura', 'simulados', 'alunos', 'comunidade', 'anne', 'ajustes'];
// Áreas que só fazem sentido depois que a mentoria tem a ficha do edital.
const PEDE_EDITAL = ['geral', 'edital', 'cobertura', 'simulados', 'alunos', 'comunidade', 'anne'];
// Áreas do painel geral em que dá para ver a casa inteira ou só o que uma mentoria usa.
const DA_CASA = ['biblioteca', 'producao', 'acervo', 'provas'], COM_FILTRO = ['producao', 'acervo', 'provas'];
let FILTRO = '', BUSCA = '';
try { if (NA_CASA) FILTRO = localStorage.getItem('painel-filtro') || ''; } catch (e) {}
// A mentoria a que o pedido se refere: dentro de uma, ela; no painel geral, a do filtro (ou nenhuma, que é a casa inteira).
const mentAlvo = () => NA_CASA ? (FILTRO || null) : CONFIG.mentoria;
const passaBusca = a => { const q = sem(BUSCA.trim()); return !q || sem(a.disciplina + ' ' + a.nome).includes(q); };
function guardaFiltro(slug) { try { if (slug) localStorage.setItem('painel-filtro', slug); else localStorage.removeItem('painel-filtro'); } catch (e) {} }
// De dentro de uma mentoria para uma área do painel geral, já mostrando só o que essa mentoria usa.
function paraCasa(area) { guardaFiltro(CONFIG.mentoria); trocaMentoria('', area); }
function filtroHtml() {
  const ms = (S.ments || []).filter(m => m.tem_edital), comBusca = S.area === 'producao';
  return `<div class="filtro-m"><label>Mostrar <select id="filtro-ment" aria-label="Mostrar a casa inteira ou o que uma mentoria usa"><option value="">A casa inteira</option>${ms.map(m => `<option value="${esc(m.slug)}" ${m.slug === FILTRO ? 'selected' : ''}>Só o que usa: ${esc(m.nome)}</option>`).join('')}</select></label>
    ${comBusca ? `<input class="busca" id="filtro-busca" type="search" placeholder="Procurar tema ou disciplina" aria-label="Procurar tema ou disciplina" value="${esc(BUSCA)}" style="max-width:300px">` : ''}
    ${FILTRO ? '<button class="sair" style="margin:0" data-ac="filtro-limpa">ver a casa inteira</button>' : ''}</div>`;
}
// Quem vê cada área que já está no ar. Cada pessoa vê só as áreas do seu perfil. A lista de mentorias é a entrada de todos.
const QUEM_VE = { edital: ['administrador', 'pedagogico'], cobertura: ['administrador', 'pedagogico'], acervo: ['administrador', 'pedagogico'], provas: ['administrador', 'pedagogico', 'revisor'], producao: ['administrador', 'pedagogico', 'revisor'], biblioteca: ['administrador', 'pedagogico', 'revisor'], simulados: ['administrador', 'pedagogico'], alunos: ['administrador', 'pedagogico', 'atendimento'], comunidade: ['administrador', 'pedagogico', 'atendimento'], anne: ['administrador', 'pedagogico', 'revisor', 'atendimento'], criacao: ['administrador', 'pedagogico'], ajustes: ['administrador', 'pedagogico'], equipe: ['administrador'] };
const TELAS = {}, AO_ENTRAR = {}, ACOES = {}, SELOS = {}; // cada área registra a sua tela, a carga de dados, as ações e o selo do menu
const TIPOS = ['Teoria', 'Letra de lei', 'Cálculo', 'Interpretação de texto'];
const CURTO = { 'Língua Portuguesa': 'Português', 'Raciocínio Lógico-Matemático': 'Rac. Lógico', 'Ética e Cidadania': 'Ética', 'Língua Estrangeira (Inglês ou Espanhol)': 'Líng. Estrangeira', 'Legislação de Trânsito': 'Trânsito', 'Direito Administrativo': 'Administrativo', 'Direito Constitucional': 'Constitucional', 'Direito Penal': 'Penal', 'Direito Processual Penal': 'Proc. Penal', 'Legislação Especial': 'Leg. Especial', 'Direitos Humanos': 'Dir. Humanos' };
const SITUACAO = { referencia: 'Edital de referência: é o último publicado', publicado: 'Edital publicado', encerrado: 'Edital encerrado' };
const FORMATO = { certo_errado: 'Certo ou errado', multipla_escolha: 'Múltipla escolha' };
const PERFIL = { administrador: 'Administrador', pedagogico: 'Pedagógico', revisor: 'Revisor', marketing: 'Marketing', comercial: 'Comercial', atendimento: 'Atendimento' };
const CAMPO = { subitem: 'subitem', cod_subitem: 'código do subitem', lei_ligada: 'lei ligada', tipo: 'tipo', observacao: 'observação' };

const S = { ments: null, semEdital: false, tela: 'app', area: NO_AR.includes(location.hash.slice(1)) ? location.hash.slice(1) : NO_AR[0], ed: null, erro: '', disc: null, linhas: {}, erroLinhas: '', busca: '', soFalta: false, folha: null, salvando: false, registro: [], conviteOk: false };

const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const sem = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
const quando = d => new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const eu = () => (S.ed && S.ed.eu) || { nome: '', perfis: [], modo: '' };
const podeEscrever = () => eu().perfis.some(p => p === 'administrador' || p === 'pedagogico');
const podeConferir = () => podeEscrever() && eu().modo === 'login';
const discAtual = () => S.ed.disciplinas.find(d => d.id === S.disc);
const podeVer = a => !QUEM_VE[a] || eu().perfis.some(p => QUEM_VE[a].includes(p));

let relogio;
function torrada(t) { const e = document.getElementById('torrada'); e.textContent = t; e.hidden = false; clearTimeout(relogio); relogio = setTimeout(() => { e.hidden = true; }, 3800); }

// ---------- Moldura
function moldura() {
  let g = '';
  const falta = S.ed ? S.ed.disciplinas.reduce((s, d) => s + d.linhas - d.conferidas, 0) : 0;
  const fechada = a => S.semEdital && PEDE_EDITAL.includes(a);
  document.getElementById('nav').innerHTML = AREAS.filter(a => !S.ed || !NO_AR.includes(a[0]) || podeVer(a[0])).map(a => {
    const t = a[2] && a[2] !== g ? `<span class="grp">${a[2]}</span>` : ''; g = a[2];
    const vivo = NO_AR.includes(a[0]) && !fechada(a[0]);
    const selo = a[0] === 'edital' ? falta : (S.ed && SELOS[a[0]] ? SELOS[a[0]]() : 0);
    return t + `<button ${vivo ? `data-ac="area" data-v="${a[0]}" ${S.area === a[0] ? 'aria-current="page"' : ''}` : 'disabled'}>${a[1]}${vivo ? (selo ? `<i class="num">${selo}</i>` : '') : `<small>${fechada(a[0]) ? 'depois do edital' : 'em breve'}</small>`}</button>`;
  }).join('');
  const ac = document.getElementById('acesso'), ment = document.getElementById('ment');
  if (!S.ed) { ac.textContent = ''; return; }
  const e = S.ed.edital, q = eu();
  // No topo do menu: no painel geral, nenhuma mentoria; dentro de uma, o nome dela e o caminho de volta.
  ment.className = NA_CASA ? 'ment casa' : 'ment';
  ment.innerHTML = NA_CASA ? '<b>Painel geral</b><small>Todas as mentorias da casa</small>'
    : `<button class="volta" data-ac="casa">← Todas as mentorias</button><b>${esc(e.mentoria)}</b><small>${e.edital_id ? `Edital de ${esc(e.ano)} · ${esc(e.banca)}` : 'Ainda sem edital'} · ${e.mentoria_situacao === 'publicada' ? 'publicada' : e.mentoria_situacao === 'arquivada' ? 'arquivada' : 'em preparação'}</small>`;
  const perfis = q.perfis.map(p => PERFIL[p] || p).join(', ');
  ac.innerHTML = q.modo === 'login'
    ? `${esc(q.nome)} · ${esc(perfis)} <button class="sair" data-ac="sair">Sair</button>`
    : `Acesso: chave da equipe · ${esc(perfis)}${CHAVE ? ' <button class="sair" data-ac="sair">Sair deste aparelho</button>' : ''}`;
}

// ---------- Entrada
function telaLogin() {
  return `<section class="cartao entrar"><div class="rot">Painel das mentorias Elite</div><h1>Entrar</h1>
    <form id="f-login" novalidate>
      <label class="campo">E-mail<input id="l-email" type="email" autocomplete="username" inputmode="email" autocapitalize="none"></label>
      <label class="campo">Senha<input id="l-senha" type="password" autocomplete="current-password"></label>
      <p class="erro-f" id="l-erro" role="alert"></p>
      <button class="botao pet" type="submit">Entrar</button>
    </form>
    <p class="suave">Esqueceu a senha ou é o primeiro acesso? Peça um link novo a um administrador.</p></section>`;
}
function telaConvite() {
  return `<section class="cartao entrar"><div class="rot">Painel das mentorias Elite</div><h1>Crie a sua senha</h1>
    <p class="suave">Ela vale para as próximas entradas, junto com o seu e-mail. Use pelo menos 10 caracteres.</p>
    <form id="f-convite" novalidate>
      <label class="campo">Nova senha<input id="c-senha" type="password" autocomplete="new-password"></label>
      <label class="campo">Repita a senha<input id="c-senha2" type="password" autocomplete="new-password"></label>
      <p class="erro-f" id="c-erro" role="alert"></p>
      <button class="botao pet" type="submit">Salvar a senha e entrar</button>
    </form></section>`;
}
async function entrar() {
  if (S.salvando) return;
  const email = document.getElementById('l-email').value.trim(), senha = document.getElementById('l-senha').value, erro = document.getElementById('l-erro');
  if (!email || !senha) { erro.textContent = 'Preencha o e-mail e a senha.'; return; }
  S.salvando = true; erro.textContent = '';
  try { guardaSessao(await auth('/token?grant_type=password', { email, password: senha })); esqueceChave(); S.salvando = false; inicio(); return; }
  catch (e) { erro.textContent = e.message; }
  S.salvando = false;
}
async function criarSenha() {
  if (S.salvando) return;
  const s1 = document.getElementById('c-senha').value, s2 = document.getElementById('c-senha2').value, erro = document.getElementById('c-erro');
  if (s1.length < 10) { erro.textContent = 'Use pelo menos 10 caracteres.'; return; }
  if (s1 !== s2) { erro.textContent = 'As duas senhas não são iguais.'; return; }
  S.salvando = true; erro.textContent = '';
  try {
    if (!S.conviteOk) { guardaSessao(await auth('/verify', { type: 'recovery', token_hash: CONVITE })); S.conviteOk = true; }
    await auth('/user', { password: s1 }, 'PUT', await tokenValido());
    esqueceChave(); S.salvando = false; S.tela = 'app'; inicio(); torrada('Senha criada. Nas próximas vezes, entre com o seu e-mail e a senha.'); return;
  } catch (e) { erro.textContent = e.message; }
  S.salvando = false;
}
async function sair() {
  if (SESSAO) { try { await auth('/logout', null, 'POST', SESSAO.a); } catch (e) {} guardaSessao(null); }
  esqueceChave();
  location.replace(location.pathname + (LOCAL ? '?login' : ''));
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
  const conf = l.conferido_em
    ? `<span class="ok-c">Conferida</span>${podeConferir() ? `<button class="sair" data-ac="desconferir" data-v="${l.id}">desfazer</button>` : ''}`
    : (podeConferir() ? `<button class="botao pet mini" data-ac="conferir" data-v="${l.id}">Conferir</button>` : '');
  return `<div class="fl ${casa ? 'casa' : ''}"><span class="id num">${esc(l.codigo)}</span><span class="tx">${l.cod_subitem ? `<b>${esc(l.cod_subitem)}</b> ` : ''}${l.subitem ? esc(l.subitem) : '<span class="suave">sem subitem: o assunto é a própria linha</span>'}${casa ? '<br><small>Desdobramento da casa</small>' : ''}${l.observacao ? `<br><small>${esc(l.observacao)}</small>` : ''}</span><span class="az">${esc(l.lei_ligada)}</span><span class="az">${esc(l.tipo)}</span><span class="cf">${conf}${podeEscrever() ? `<button class="botao sec mini" data-ac="editar" data-v="${l.id}">Editar</button>` : ''}${l.conferido_em ? `<small class="quem">${l.conferido_por_nome ? 'por ' + esc(l.conferido_por_nome) + ' · ' : ''}${esc(quando(l.conferido_em))}</small>` : ''}</span></div>`;
}
function listaHtml() {
  if (S.erroLinhas) return `<p class="nota"><b>Não deu para carregar as linhas.</b> ${esc(S.erroLinhas)} <button class="botao sec mini" data-ac="disc" data-v="${S.disc}">Tentar de novo</button></p>`;
  const todas = S.linhas[S.disc];
  if (!todas) return '<p class="espera">Carregando as linhas…</p>';
  const q = sem(S.busca.trim());
  const serve = l => (!S.soFalta || !l.conferido_em) && (!q || sem([l.codigo, l.assunto, l.cod_subitem, l.subitem, l.lei_ligada].join(' ')).includes(q));
  const gs = grupos(todas).map((g, i) => ({ i, cod: g.cod, nome: g.nome, total: g.l.length, l: g.l.filter(serve) })).filter(g => g.l.length);
  if (!gs.length) return `<p class="suave">${q ? 'Nenhuma linha desta disciplina tem esse texto.' : 'Todas as linhas desta disciplina já foram conferidas.'}</p>`;
  return gs.map(g => `<div class="ass"><header><b>${g.cod ? esc(g.cod) + '. ' : ''}${esc(g.nome)}</b><span class="linha"><small class="num">${plural(g.total, 'linha', 'linhas')}</small>${podeEscrever() ? `<button class="botao sec mini" data-ac="renomear" data-v="${g.i}">Renomear</button>` : ''}</span></header>${g.l.map(linhaFicha).join('')}</div>`).join('');
}
function registroHtml() {
  const doEdital = S.registro.filter(r => /edital|linha|disciplina|acesso/.test(r.acao));
  if (!doEdital.length) return '<p class="suave">Nenhuma alteração feita ainda.</p>';
  return `<div class="reg">${doEdital.map(r => {
    const d = r.depois || {}, a = r.antes || {}, cod = r.codigo ? esc(r.codigo) + ': ' : '';
    let o;
    if (r.acao === 'renomear assunto do edital') o = `Assunto «${esc(a.assunto)}» passou a «${esc(d.assunto)}» em ${plural(d.linhas || 0, 'linha', 'linhas')}`;
    else if (r.acao === 'conferir linha do edital') o = cod + 'linha conferida';
    else if (r.acao === 'desfazer conferência da linha') o = cod + 'conferência desfeita';
    else if (r.acao === 'conferir disciplina inteira') o = `Disciplina inteira conferida (${plural(d.linhas || 0, 'linha', 'linhas')})`;
    else if (r.acao === 'dar acesso ao painel') o = `Acesso ao painel para ${esc(d.nome)} (${esc(PERFIL[d.perfil] || d.perfil)})`;
    else if (r.acao === 'gerar link novo de acesso') o = `Link novo de acesso para ${esc(d.nome)}`;
    else o = cod + Object.keys(d).filter(k => CAMPO[k]).map(k => `${CAMPO[k]} de «${esc(a[k] == null ? 'vazio' : a[k])}» para «${esc(d[k] == null ? 'vazio' : d[k])}»`).join('; ') + (d.conferida === false ? ' (a conferência voltou a zero)' : '');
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
    ${podeConferir() ? '<p class="nota"><b>Conferir linha.</b> A conferência fica com o seu nome e a data. Se o texto de uma linha conferida mudar, a conferência dela volta a zero.</p>' : '<p class="nota"><b>Conferir linha.</b> A conferência fica com o nome de quem conferiu, então só aparece para quem entra com o próprio login.</p>'}
  </section>
  <div class="duas">
    <section class="cartao"><h2>Dados da prova</h2>
      <div class="kv"><div><b>Órgão</b><span>${esc(e.orgao)}</span></div><div><b>Cargo</b><span>${esc(e.cargo)}</span></div><div><b>Banca</b><span>${esc(e.banca)} · edital de ${esc(e.ano)}</span></div><div><b>Escolaridade</b><span>${esc(e.escolaridade)}</span></div><div><b>Situação</b><span>${esc(SITUACAO[e.situacao] || e.situacao)}</span></div><div><b>Formato</b><span>${esc(FORMATO[e.formato_questoes] || e.formato_questoes)}${e.tem_discursiva ? ' · com ' + esc(String(e.discursiva_descricao || 'prova discursiva').toLowerCase()) : ''}</span></div><div><b>Pontuação</b><span>${esc(e.regra_pontuacao)}</span></div><div><b>Data da prova</b><span>${e.data_prova ? esc(new Date(e.data_prova).toLocaleDateString('pt-BR', { timeZone: 'UTC' })) + (e.data_prova_tipo === 'provavel' ? ' (provável)' : '') : '<span class="am">a lançar pelo pedagógico</span>'}</span></div></div></section>
    <section class="cartao"><div class="linha"><h2>Blocos da prova</h2><b class="num">${plural(itens, 'item', 'itens')}</b></div>
      <div class="blocos">${S.ed.blocos.map(b => `<div><b class="num">${esc(b.itens)}</b><small>${esc(b.nome || 'Bloco ' + b.bloco)} · ${plural(b.disciplinas, 'disciplina', 'disciplinas')}</small></div>`).join('')}</div>
      ${ds.some(x => x.questoes_prova == null) ? '<p class="nota"><b>Itens por disciplina.</b> O edital só informa o total por bloco. A divisão por disciplina, que o ciclo do plano usa, sai das provas enviadas na área Provas.</p>' : ''}</section>
  </div>
  <section class="cartao">
    <div class="linha"><h2>Assuntos do edital</h2><span class="linha"><button class="botao sec mini" data-ac="sofalta" aria-pressed="${S.soFalta}">${S.soFalta ? 'Mostrar todas as linhas' : 'Só as não conferidas'}</button><input class="busca" id="busca" type="search" placeholder="Procurar nesta disciplina" aria-label="Procurar nesta disciplina" value="${esc(S.busca)}"></span></div>
    <div class="filtros" role="group" aria-label="Disciplina">${ds.map(x => `<button data-ac="disc" data-v="${x.id}" aria-pressed="${x.id === S.disc}">${esc(CURTO[x.disciplina] || x.disciplina)}</button>`).join('')}</div>
    <div class="linha"><span><b>${esc(d.disciplina)}</b> <span class="suave">· Bloco ${esc(d.bloco)} · ${plural(d.assuntos, 'assunto', 'assuntos')} · ${plural(d.linhas, 'linha', 'linhas')} · ${plural(d.conferidas, 'conferida', 'conferidas')}</span></span>${podeConferir() ? `<button class="botao pet mini" data-ac="confdisc" ${d.conferidas === d.linhas ? 'disabled' : ''}>Conferir a disciplina inteira</button>` : ''}</div>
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
      <div class="linha"><small class="suave">${l.conferido_em ? 'Mudar o texto zera a conferência desta linha.' : 'A alteração fica registrada.'}</small><button class="botao pet" data-ac="salvar-linha">Salvar</button></div>
    </div></div>`;
  }
  return `<div class="veu" data-ac="fecha"><div class="folha" role="dialog" aria-label="Renomear assunto">
    <div class="linha"><h2>Renomear assunto</h2><button class="botao sec mini" data-ac="fecha">Fechar</button></div>
    <p class="suave">${esc(discAtual().disciplina)} · vale para ${f.total === 1 ? 'a única linha' : 'as ' + f.total + ' linhas'} deste assunto. Linhas já conferidas voltam para conferência.</p>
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
  if (S.tela === 'login') app.innerHTML = telaLogin();
  else if (S.tela === 'convite') app.innerHTML = telaConvite();
  else if (S.erro) app.innerHTML = `<section class="cartao"><h2>Não deu para abrir o painel</h2><p>${esc(S.erro)}</p><div><button class="botao pet" data-ac="recarregar">Tentar de novo</button></div></section>`;
  else if (!S.ed) app.innerHTML = '<p class="espera">Carregando…</p>';
  else if (!podeVer(S.area)) app.innerHTML = '<section class="cartao"><h2>Seu perfil ainda não tem área no ar</h2><p class="suave">As áreas do seu perfil ainda estão em construção. Quando a primeira entrar no ar, ela aparece no menu ao lado.</p></section>';
  else app.innerHTML = (NA_CASA && COM_FILTRO.includes(S.area) ? filtroHtml() : '') + (TELAS[S.area] || telaEdital)();
  if (manter) window.scrollTo(0, y);
  if (S.tela !== 'app') { const c = app.querySelector('input'); if (c) c.focus(); }
}
function redesenhaLista() { const e = document.getElementById('lista'); if (e) e.innerHTML = listaHtml(); }

async function carregaRegistro() {
  try { S.registro = (await api('registro', { mentoria: CONFIG.mentoria })).registro; const e = document.getElementById('registro'); if (e) e.innerHTML = registroHtml(); } catch (e) {}
}
async function carregaLinhas(id) {
  S.disc = id; S.busca = ''; S.erroLinhas = '';
  render(true);
  if (S.linhas[id]) return;
  try { S.linhas[id] = (await api('linhas', { disciplina_id: id })).linhas; }
  catch (e) { if (S.tela !== 'app') return; S.erroLinhas = e.message; }
  if (S.disc === id) redesenhaLista();
}
async function inicio() {
  S.erro = ''; S.ed = null; S.linhas = {};
  if (CONVITE && !S.conviteOk) { S.tela = 'convite'; render(); return; }
  if (!SESSAO && !semLogin()) { S.tela = 'login'; render(); return; }
  S.tela = 'app'; render();
  try {
    if (NA_CASA) {
      const r = await api('eu'); S.ed = { eu: r.eu, edital: null, blocos: [], disciplinas: [] };
      // As mentorias do filtro. Se a do filtro guardado não existe mais, o filtro sai.
      api('seletor', null, 'geral').then(x => { S.ments = x.mentorias; if (FILTRO && !S.ments.some(m => m.slug === FILTRO)) { guardaFiltro(''); location.reload(); return; } if (COM_FILTRO.includes(S.area)) render(true); }, () => {});
    }
    else S.ed = await api('edital', { mentoria: CONFIG.mentoria });
  } catch (e) {
    if (S.tela !== 'app') return;
    // A mentoria guardada neste aparelho não existe mais: volta para o painel geral.
    if (!NA_CASA && /não encontrada/i.test(e.message)) { esquece(CONFIG.mentoria); trocaMentoria(''); return; }
    S.erro = e.message; render(); return;
  }
  S.semEdital = !NA_CASA && !S.ed.edital.edital_id;
  if (!NA_CASA) lembra(CONFIG.mentoria, S.ed.edital.mentoria);
  if (S.semEdital && PEDE_EDITAL.includes(S.area)) S.area = 'criacao';
  if (!podeVer(S.area)) S.area = NO_AR.find(a => podeVer(a) && !(S.semEdital && PEDE_EDITAL.includes(a))) || S.area;
  const comEdital = !NA_CASA && !S.semEdital && podeVer('edital');
  if (comEdital) carregaRegistro();
  if (S.area !== 'edital' && podeVer(S.area) && AO_ENTRAR[S.area]) AO_ENTRAR[S.area]();
  if (comEdital && S.ed.disciplinas.length) await carregaLinhas(S.ed.disciplinas[0].id);
  else render();
}
// Depois que a ficha do edital nasce, pelos passos da criação, o menu e a área Edital passam a valer sem recarregar a página.
async function recarregaEd() {
  try { S.ed = await api('edital', { mentoria: CONFIG.mentoria }); } catch (e) { return; }
  S.semEdital = !S.ed.edital.edital_id; S.linhas = {};
  if (!S.semEdital && podeVer('edital') && S.ed.disciplinas.length) { carregaRegistro(); await carregaLinhas(S.ed.disciplinas[0].id); } else render(true);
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
    if (r.desconferida) { l.conferido_em = null; l.conferido_por_nome = null; discAtual().conferidas--; }
    fechaFolha(); render(true);
    torrada(!r.mudou ? 'Nada mudou nesta linha.' : r.desconferida ? 'Linha salva. Ela voltou para conferência.' : 'Linha salva. A alteração ficou registrada.');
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
    if (r.linhas) S.linhas[S.disc].forEach(l => { if (l.assunto === f.nome && l.cod_assunto === f.cod) { l.assunto = para; l.conferido_em = null; l.conferido_por_nome = null; if (r.catalogo && l.origem === 'edital' && l.catalogo_nome === f.nome) l.catalogo_nome = para; } });
    if (r.desconferidas) discAtual().conferidas -= r.desconferidas;
    fechaFolha(); render(true);
    torrada(r.linhas ? 'Assunto renomeado em ' + plural(r.linhas, 'linha', 'linhas') + '.' : 'O nome já era esse.');
    if (r.linhas) carregaRegistro();
  } catch (e) { erroFolha(e.message); }
  S.salvando = false;
}
async function conferir(id, marcar) {
  if (S.salvando) return;
  const l = (S.linhas[S.disc] || []).find(x => x.id === id); if (!l) return;
  S.salvando = true;
  try {
    const r = await api('conferir-linha', { id, conferida: marcar });
    if (r.mudou) { l.conferido_em = marcar ? new Date().toISOString() : null; l.conferido_por_nome = marcar ? r.conferido_por_nome : null; discAtual().conferidas += marcar ? 1 : -1; carregaRegistro(); }
    render(true);
  } catch (e) { torrada(e.message); }
  S.salvando = false;
}
async function conferirDisciplina() {
  if (S.salvando) return;
  const d = discAtual(), falta = d.linhas - d.conferidas;
  if (!falta || !confirm(`Marcar ${falta === 1 ? 'a linha' : 'as ' + falta + ' linhas'} ainda não conferidas de ${d.disciplina} como conferidas por você?`)) return;
  S.salvando = true;
  try {
    const r = await api('conferir-disciplina', { disciplina_id: d.id });
    const agora = new Date().toISOString();
    (S.linhas[d.id] || []).forEach(l => { if (!l.conferido_em) { l.conferido_em = agora; l.conferido_por_nome = r.conferido_por_nome; } });
    d.conferidas = d.linhas; render(true); carregaRegistro();
    torrada('Disciplina conferida: ' + plural(r.linhas, 'linha', 'linhas') + ' com o seu nome.');
  } catch (e) { torrada(e.message); }
  S.salvando = false;
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-ac]'); if (!b || b.disabled) return;
  const ac = b.dataset.ac, v = b.dataset.v;
  if (ac === 'fecha') { if (b.classList.contains('veu') && e.target.closest('.folha')) return; fechaFolha(); }
  else if (ac === 'recarregar') inicio();
  else if (ac === 'sair') sair();
  else if (ac === 'disc') { if (S.erroLinhas) delete S.linhas[v]; carregaLinhas(v); }
  else if (ac === 'sofalta') { S.soFalta = !S.soFalta; render(true); }
  else if (ac === 'conferir') conferir(v, true);
  else if (ac === 'desconferir') conferir(v, false);
  else if (ac === 'confdisc') conferirDisciplina();
  else if (ac === 'editar') { const l = (S.linhas[S.disc] || []).find(x => x.id === v); if (l) abreFolha({ tipo: 'linha', linha: l }); }
  else if (ac === 'renomear') { const g = grupos(S.linhas[S.disc] || [])[+v]; if (g) abreFolha({ tipo: 'assunto', cod: g.cod, nome: g.nome, total: g.l.length }); }
  else if (ac === 'salvar-linha') salvarLinha();
  else if (ac === 'salvar-assunto') salvarAssunto();
  else if (ac === 'casa') trocaMentoria('');
  else if (ac === 'entrar') trocaMentoria(v, b.dataset.a || '');
  else if (ac === 'filtro-limpa') { guardaFiltro(''); location.reload(); }
  else if (ac === 'area' && !NA_CASA && DA_CASA.includes(v)) paraCasa(v);
  else if (ac === 'area') { if (!S.ed || S.tela !== 'app' || v === S.area || !podeVer(v) || !NO_AR.includes(v) || (S.semEdital && PEDE_EDITAL.includes(v))) return; S.area = v; try { history.replaceState(null, '', location.pathname + location.search + '#' + v); } catch (x) {} fechaFolha(); render(); if (AO_ENTRAR[v]) AO_ENTRAR[v](); }
  else if (ACOES[ac]) ACOES[ac](v, b, e);
});
document.addEventListener('submit', e => {
  if (e.target.id === 'f-login') { e.preventDefault(); entrar(); }
  else if (e.target.id === 'f-convite') { e.preventDefault(); criarSenha(); }
});
document.addEventListener('input', e => {
  if (e.target.id === 'busca') { S.busca = e.target.value; redesenhaLista(); }
  // A busca do painel geral redesenha a área e devolve o cursor ao campo.
  else if (e.target.id === 'filtro-busca') { BUSCA = e.target.value; render(true); const i = document.getElementById('filtro-busca'); if (i) { i.focus(); i.setSelectionRange(BUSCA.length, BUSCA.length); } }
});
// Trocar o filtro recarrega a página: cada área guarda os dados que já buscou, e eles são da mentoria anterior.
document.addEventListener('change', e => { if (e.target.id === 'filtro-ment') { guardaFiltro(e.target.value); location.reload(); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.folha) fechaFolha(); });
// Endereço com a área (#provas, #acervo, #cobertura) aberto ou trocado com a página já carregada.
window.addEventListener('hashchange', () => { const v = location.hash.slice(1); if (NO_AR.includes(v) && v !== S.area && S.ed && S.tela === 'app' && podeVer(v) && !(S.semEdital && PEDE_EDITAL.includes(v))) { S.area = v; fechaFolha(); render(); if (AO_ENTRAR[v]) AO_ENTRAR[v](); } });

inicio();
