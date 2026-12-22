// Painel das mentorias Elite, área Acervo: videoaulas do Smart Player casadas com os assuntos do edital.
// Usa as ferramentas de painel.js (api, esc, plural, torrada, render, eu, S, CURTO, CONFIG, TELAS, AO_ENTRAR, ACOES, SELOS).
(function () {
  const A = { aba: 'fila', resumo: null, erro: '', lista: null, total: 0, pagina: 0, busca: '', pasta: '', pastas: [], assuntos: null, registro: [], ocupado: false, folha: null,
    imp: { linhas: null, cab: [], mapa: {}, arquivo: '', msg: '', erro: '', ocupado: false } };
  const aapi = (acao, dados) => api(acao, Object.assign({ mentoria: mentAlvo() }, dados || {}), 'acervo');
  const ABAS = [['fila', 'Proposta da IA', 'fila'], ['ligadas', 'Ligadas', 'ligadas'], ['sem', 'Sem proposta', 'sem'], ['fora', 'Deixadas de fora', 'fora']];
  const CAMPOS = [['titulo', 'Título da aula', /t[ií]tulo|nome|title|name/i], ['smartplayer_id', 'Código no Smart Player', /c[oó]digo|code|id\b|embed/i], ['pasta', 'Pasta', /pasta|folder|m[oó]dulo|categoria/i], ['duracao', 'Duração', /dura[cç][aã]o|duration|tempo/i], ['professor', 'Professor', /professor|autor|teacher/i]];
  const podeDecidir = () => eu().modo === 'login';
  const redesenha = () => { if (S.area === 'acervo') render(true); };
  const minutos = s => s ? (s >= 3600 ? Math.floor(s / 3600) + ' h ' + String(Math.round(s % 3600 / 60)).padStart(2, '0') + ' min' : Math.max(1, Math.round(s / 60)) + ' min') : '';
  const confChip = c => c ? ` <span class="chip ${c === 'alta' ? 'v' : c === 'media' ? 'l' : 'e'}">confiança ${c === 'media' ? 'média' : c}</span>` : '';

  // ---------- Dados
  async function carregaResumo() { try { A.resumo = (await aapi('resumo')).resumo; A.erro = ''; } catch (e) { A.erro = e.message; } redesenha(); }
  async function carregaLista() {
    if (A.aba === 'trazer') return;
    try { const r = await aapi('aulas', { filtro: A.aba, busca: A.busca, pasta: A.pasta, pagina: A.pagina }); A.lista = r.aulas; A.total = r.total; A.porPagina = r.por_pagina; }
    catch (e) { A.lista = []; A.total = 0; torrada(e.message); }
    redesenha();
  }
  async function carregaApoio() {
    aapi('pastas').then(r => { A.pastas = r.pastas; redesenha(); }, () => {});
    aapi('registro').then(r => { A.registro = r.registro; redesenha(); }, () => {});
    if (!A.assuntos) aapi('assuntos').then(r => { A.assuntos = r.assuntos; }, () => {});
  }
  const recarrega = () => { carregaResumo(); carregaLista(); carregaApoio(); };

  // ---------- Lista
  function itemAula(v) {
    const prop = v.ligacoes.filter(l => !l.confirmada), conf = v.ligacoes.filter(l => l.confirmada);
    const nome = l => `<b>${esc(CURTO[l.disciplina] || l.disciplina)} · ${esc(l.nome)}</b>`;
    let para, ac = '';
    if (v.situacao === 'fora_do_edital') para = '<span class="para" style="background:var(--cinza-2)">Deixada de fora: não casa com nenhum tema.</span>';
    else if (!v.ligacoes.length) para = '<span class="para" style="background:var(--cinza-2)">Sem proposta de ligação ainda.</span>';
    else para = `<span class="para">${prop.length ? `<small>A IA propõe ligar a</small><br>${prop.map(l => nome(l) + confChip(l.confianca)).join('<br>')}` : ''}${prop.length && conf.length ? '<br>' : ''}${conf.length ? `<small>${prop.length ? 'Já ligada a' : 'Ligada a'}</small><br>${conf.map(l => nome(l) + (l.confirmada_por ? ` <small>por ${esc(l.confirmada_por)}</small>` : '')).join('<br>')}` : ''}</span>`;
    if (podeDecidir()) {
      if (v.situacao === 'fora_do_edital') ac = `<button class="botao sec mini" data-ac="ac-trocar" data-v="${v.id}">Ligar à mão</button><button class="botao sec mini" data-ac="ac-voltar" data-v="${v.id}">Voltar</button>`;
      else if (prop.length) ac = `<button class="botao pet mini" data-ac="ac-aprovar" data-v="${v.id}">Aprovar</button><button class="botao sec mini" data-ac="ac-trocar" data-v="${v.id}">Trocar</button><button class="botao sec mini" data-ac="ac-fora" data-v="${v.id}">Deixar fora</button>`;
      else if (conf.length) ac = `<span class="chip v">Ligada</span><button class="botao sec mini" data-ac="ac-trocar" data-v="${v.id}">Trocar</button><button class="botao sec mini" data-ac="ac-desfazer" data-v="${v.id}">Desfazer</button>`;
      else ac = `<button class="botao pet mini" data-ac="ac-trocar" data-v="${v.id}">Ligar à mão</button><button class="botao sec mini" data-ac="ac-fora" data-v="${v.id}">Deixar fora</button>`;
    } else if (conf.length && !prop.length && v.situacao === 'ativa') ac = '<span class="chip v">Ligada</span>';
    return `<div class="it"><span class="t">${esc(v.titulo)}<small>${[v.pasta, minutos(v.duracao_seg), v.professor].filter(Boolean).map(esc).join(' · ')}</small></span>${para}<span class="ac">${ac}</span></div>`;
  }
  function abaLista() {
    const r = A.resumo, paginas = Math.ceil(A.total / (A.porPagina || 40));
    const filtros = `<div class="linha"><span class="linha"><input class="busca" id="ac-busca" type="search" placeholder="Procurar pelo título" aria-label="Procurar pelo título" value="${esc(A.busca)}">${A.pastas.length ? `<select class="busca" data-mud="ac-pasta" aria-label="Pasta"><option value="">Todas as pastas</option>${A.pastas.map(p => `<option value="${esc(p.pasta)}" ${p.pasta === A.pasta ? 'selected' : ''}>${esc(p.pasta)} (${p.aulas})</option>`).join('')}</select>` : ''}</span>${A.aba === 'fila' && podeDecidir() && r.propostas_altas ? `<button class="botao mini" data-ac="ac-altas">Aprovar as ligações de confiança alta${A.pasta ? ' desta pasta' : ''}</button>` : ''}</div>`;
    const corpo = !A.lista ? '<p class="espera">Carregando as videoaulas…</p>'
      : A.lista.length ? A.lista.map(itemAula).join('')
      : `<p class="suave">${A.busca || A.pasta ? 'Nenhuma videoaula com esse filtro.' : { fila: 'Nenhuma proposta esperando conferência.', ligadas: 'Nenhuma videoaula ligada ainda.', sem: 'Nenhuma videoaula sem proposta.', fora: 'Nenhuma videoaula fora da mentoria.' }[A.aba]}</p>`;
    const pag = paginas > 1 ? `<div class="linha"><small class="suave">Página ${A.pagina + 1} de ${paginas} · ${plural(A.total, 'videoaula', 'videoaulas')}</small><span class="linha"><button class="botao sec mini" data-ac="ac-pag" data-v="-1" ${A.pagina ? '' : 'disabled'}>Anterior</button><button class="botao sec mini" data-ac="ac-pag" data-v="1" ${A.pagina + 1 < paginas ? '' : 'disabled'}>Próxima</button></span></div>` : '';
    return filtros + (podeDecidir() ? '' : '<p class="nota"><b>Decisões.</b> Aprovar, trocar e deixar fora ficam com o nome de quem decidiu, então só aparecem para quem entra com o próprio login.</p>') + `<div id="ac-lista">${corpo}</div>` + pag;
  }

  // ---------- Trazer aulas
  function lerCsv(texto) {
    const primeira = texto.split(/\r?\n/)[0] || '';
    const sep = [';', '\t', ','].map(s => [s, primeira.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
    const linhas = []; let campo = '', linha = [], aspas = false;
    for (let i = 0; i < texto.length; i++) {
      const c = texto[i];
      if (aspas) { if (c === '"') { if (texto[i + 1] === '"') { campo += '"'; i++; } else aspas = false; } else campo += c; }
      else if (c === '"') aspas = true;
      else if (c === sep) { linha.push(campo); campo = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && texto[i + 1] === '\n') i++; linha.push(campo); campo = ''; if (linha.some(x => x.trim())) linhas.push(linha); linha = []; }
      else campo += c;
    }
    linha.push(campo); if (linha.some(x => x.trim())) linhas.push(linha);
    return linhas;
  }
  function segundos(t) {
    t = String(t || '').trim(); if (!t) return null;
    if (/^\d+(:\d{1,2}){1,2}$/.test(t)) { const p = t.split(':').map(Number); return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1]; }
    const n = parseFloat(t.replace(',', '.')); if (!isFinite(n) || n <= 0) return null;
    return /min/i.test(t) ? Math.round(n * 60) : /h/i.test(t) ? Math.round(n * 3600) : Math.round(n);
  }
  function abaTrazer() {
    const m = A.imp;
    const aulas = m.linhas ? m.linhas.length : 0;
    return `<h2>Trazer a lista de aulas</h2>
      <p class="suave">Exporte a lista em CSV na tela Conteúdo do Smart Player e escolha o arquivo aqui. A plataforma guarda só o título, o código, a pasta, a duração e o professor. O vídeo continua no Smart Player.</p>
      <label class="arq"><b>Arquivo CSV</b><small>Uma aula por linha, com o cabeçalho na primeira linha</small><input id="ac-csv" type="file" accept=".csv,text/csv,text/plain"></label>
      ${m.linhas ? `<div class="grade4">${CAMPOS.map(c => `<label class="campo">${c[1]}<select data-mud="ac-mapa" data-v="${c[0]}"><option value="">não tem</option>${m.cab.map((h, i) => `<option value="${i}" ${String(m.mapa[c[0]]) === String(i) ? 'selected' : ''}>${esc(h || 'coluna ' + (i + 1))}</option>`).join('')}</select></label>`).join('')}</div>
        <table><thead><tr><th>Título</th><th>Código</th><th>Pasta</th><th class="c">Duração</th><th>Professor</th></tr></thead><tbody>${m.linhas.slice(0, 5).map(l => { const x = aulaDaLinha(l); return `<tr><td>${esc(x.titulo)}</td><td>${esc(x.smartplayer_id)}</td><td>${esc(x.pasta)}</td><td class="c num">${esc(minutos(x.duracao_seg))}</td><td>${esc(x.professor)}</td></tr>`; }).join('')}</tbody></table>
        <small class="suave">Acima, as 5 primeiras de ${plural(aulas, 'aula', 'aulas')} de ${esc(m.arquivo)}. Confira se cada coluna caiu no lugar certo.</small>` : ''}
      <p class="erro-f" role="alert">${esc(m.erro)}</p>
      <div class="linha"><small class="suave">${esc(m.msg || 'Trazer de novo a mesma lista não duplica: aula com o mesmo código só é atualizada.')}</small>${m.linhas ? `<button class="botao" data-ac="ac-trazer" ${m.ocupado ? 'disabled' : ''}>${m.ocupado ? 'Trazendo…' : 'Trazer ' + plural(aulas, 'aula', 'aulas')}</button>` : ''}</div>
      <p class="nota"><b>Ligação com o edital.</b> Nesta versão a proposta de ligação pela IA, que usa só o título e a pasta, ainda não começa sozinha: é feita a pedido depois que a lista entra. Enquanto isso, as aulas ficam em Sem proposta e podem ser ligadas à mão.</p>`;
  }
  function aulaDaLinha(l) {
    const m = A.imp.mapa, pega = k => (m[k] === '' || m[k] == null) ? '' : String(l[+m[k]] || '').trim();
    return { titulo: pega('titulo'), smartplayer_id: pega('smartplayer_id'), pasta: pega('pasta'), duracao_seg: segundos(pega('duracao')), professor: pega('professor') };
  }
  function recebeCsv(arquivo) {
    const m = A.imp; m.erro = ''; m.msg = ''; m.linhas = null;
    const le = (codif, de_novo) => {
      const f = new FileReader();
      f.onload = () => {
        const t = String(f.result || '');
        if (!de_novo && t.includes('\uFFFD')) return le('windows-1252', true);
        const ls = lerCsv(t.replace(/^\uFEFF/, ''));
        if (ls.length < 2) { m.erro = 'Não achei aulas neste arquivo. Ele precisa ter o cabeçalho e uma aula por linha.'; redesenha(); return; }
        m.cab = ls[0].map(x => x.trim()); m.linhas = ls.slice(1); m.arquivo = arquivo.name; m.mapa = {};
        CAMPOS.forEach(c => { const i = m.cab.findIndex(h => c[2].test(h)); m.mapa[c[0]] = i >= 0 ? i : ''; });
        redesenha();
      };
      f.onerror = () => { m.erro = 'Não consegui ler o arquivo.'; redesenha(); };
      f.readAsText(arquivo, codif);
    };
    le('utf-8', false);
  }
  async function trazer() {
    const m = A.imp; if (m.ocupado || !m.linhas) return;
    if (m.mapa.titulo === '' || m.mapa.titulo == null) { m.erro = 'Diga qual coluna tem o título da aula.'; redesenha(); return; }
    const aulas = m.linhas.map(aulaDaLinha).filter(x => x.titulo);
    if (!aulas.length) { m.erro = 'Nenhuma linha tem título.'; redesenha(); return; }
    m.ocupado = true; m.erro = ''; let novas = 0, atualizadas = 0, iguais = 0;
    try {
      for (let i = 0; i < aulas.length; i += 400) {
        m.msg = `Trazendo ${Math.min(i + 400, aulas.length)} de ${aulas.length}…`; redesenha();
        const r = await aapi('aulas-importar', { aulas: aulas.slice(i, i + 400) });
        novas += r.novas; atualizadas += r.atualizadas; iguais += r.iguais;
      }
      m.msg = `Pronto: ${plural(novas, 'aula nova', 'aulas novas')}, ${plural(atualizadas, 'atualizada', 'atualizadas')} e ${iguais} sem mudança.`; m.linhas = null;
      torrada('A lista de aulas entrou.');
    } catch (e) { m.erro = e.message; m.msg = novas + atualizadas ? `Entraram ${novas + atualizadas} antes do erro. Pode trazer a lista de novo, que nada duplica.` : ''; }
    m.ocupado = false; recarrega();
  }

  // ---------- Folha: escolher os assuntos de uma aula
  function folhaHtml() {
    const f = A.folha, v = f.aula;
    const grupos = {};
    (A.assuntos || []).forEach(a => { (grupos[a.disciplina] = grupos[a.disciplina] || []).push(a); });
    const q = sem(f.busca);
    return `<div class="veu" data-ac="fecha"><div class="folha" role="dialog" aria-label="Assuntos da videoaula">
      <div class="linha"><h2>Assuntos desta aula</h2><button class="botao sec mini" data-ac="fecha">Fechar</button></div>
      <p class="suave"><b>${esc(v.titulo)}</b><br>${[v.pasta, minutos(v.duracao_seg)].filter(Boolean).map(esc).join(' · ')}</p>
      <p class="suave">Marque todos os assuntos do edital que a aula trata. Ela aparece na porta do vídeo de cada um.</p>
      <input class="busca" id="ac-fbusca" type="search" placeholder="Procurar assunto" aria-label="Procurar assunto" value="${esc(f.busca)}" style="max-width:none">
      <div id="ac-opcoes">${!A.assuntos ? '<p class="espera">Carregando os assuntos…</p>' : Object.keys(grupos).map(d => { const as = grupos[d].filter(a => !q || sem(d + ' ' + a.nome).includes(q) || f.marcados[a.id]); return as.length ? `<div class="grupo-ass"><b>${esc(d)}</b>${as.map(a => `<label class="marca"><input type="checkbox" data-mud="ac-marca" value="${a.id}" ${f.marcados[a.id] ? 'checked' : ''}><span>${esc(a.nome)}</span></label>`).join('')}</div>` : ''; }).join('')}</div>
      <p class="erro-f" id="f-erro" role="alert"></p>
      <div class="linha"><small class="suave" id="ac-conta">${plural(Object.values(f.marcados).filter(Boolean).length, 'assunto marcado', 'assuntos marcados')}</small><button class="botao pet" data-ac="ac-salvar-ligacao">Salvar a ligação</button></div>
    </div></div>`;
  }
  function desenhaFolha(foco) { document.getElementById('folha').innerHTML = folhaHtml(); if (foco) { const c = document.getElementById('ac-fbusca'); if (c) { c.focus(); c.setSelectionRange(c.value.length, c.value.length); } } }
  function abreFolhaAula(id) {
    const v = (A.lista || []).find(x => x.id === id); if (!v) return;
    const marcados = {}; v.ligacoes.forEach(l => { marcados[l.assunto_id] = true; });
    A.folha = { aula: v, marcados, busca: '' }; S.folha = { tipo: 'acervo' };
    if (!A.assuntos) aapi('assuntos').then(r => { A.assuntos = r.assuntos; if (A.folha) desenhaFolha(); }, () => {});
    desenhaFolha(true);
  }

  // ---------- Tela
  function registroHtml() {
    if (!A.registro.length) return '<p class="suave">Nenhuma ação nesta área ainda.</p>';
    return `<div class="reg">${A.registro.map(r => {
      const d = r.depois || {};
      const o = r.acao === 'trazer videoaulas' ? `Lista de aulas trazida: ${d.novas || 0} novas, ${d.atualizadas || 0} atualizadas, ${d.iguais || 0} sem mudança`
        : r.acao === 'receber propostas de ligação' ? `Propostas de ligação recebidas: ${d.novas || 0}`
        : r.acao === 'aprovar ligações de confiança alta' ? `${plural(d.ligacoes || 0, 'ligação aprovada', 'ligações aprovadas')} de uma vez, em ${plural(d.aulas || 0, 'aula', 'aulas')} (confiança alta)`
        : r.acao === 'aprovar ligações da videoaula' ? `Ligações aprovadas: ${esc(d.titulo)}`
        : r.acao === 'ligar videoaula à mão' ? `Ligada à mão a ${plural(d.assuntos || 0, 'assunto', 'assuntos')}: ${esc(d.titulo)}`
        : r.acao === 'deixar videoaula fora da mentoria' ? `Deixada de fora: ${esc(d.titulo)}`
        : r.acao === 'voltar videoaula para a mentoria' ? `Voltou para o acervo: ${esc(d.titulo)}`
        : r.acao === 'desfazer ligações da videoaula' ? `Ligações desfeitas: ${esc(d.titulo)}`
        : esc(r.acao);
      return `<div>${o}<small>${esc(quando(r.criado_em))} · ${esc(String(r.autor).replace('chave:', 'chave da equipe, '))}</small></div>`;
    }).join('')}</div>`;
  }
  TELAS.acervo = function () {
    const topo = `<div class="topo"><div><div class="rot">Videoaulas</div><h1>Videoaulas ligadas aos temas da biblioteca</h1><p>O acervo de videoaulas é um só, da casa. Cada aula entra inteira e pode ser ligada a vários temas; a ligação vale para todas as mentorias que usam o tema. Videoaula que não casa com nenhum tema fica de fora.</p></div><button class="botao sec" data-ac="ac-aba" data-v="trazer">Trazer lista do Smart Player</button></div>`;
    if (A.erro) return topo + `<section class="cartao"><h2>Não deu para carregar o acervo</h2><p>${esc(A.erro)}</p><div><button class="botao pet" data-ac="ac-recarregar">Tentar de novo</button></div></section>`;
    if (!A.resumo) return topo + '<p class="espera">Carregando o acervo…</p>';
    const r = A.resumo;
    return topo + `<section class="cartao"><div class="meds"><div><b class="num">${r.ligadas}</b><span>videoaulas ligadas a algum assunto</span></div><div class="${r.fila ? 'al' : ''}"><b class="num">${r.fila}</b><span>com proposta da IA esperando conferência</span></div><div><b class="num">${r.fora}</b><span>fora da mentoria: não casam com o edital</span></div><div><b class="num">${r.assuntos_sem_video}</b><span>de ${r.assuntos} assuntos do edital sem nenhuma videoaula</span></div></div></section>
      <section class="cartao">
        <div class="filtros" role="tablist">${ABAS.map(x => `<button role="tab" data-ac="ac-aba" data-v="${x[0]}" aria-pressed="${A.aba === x[0]}">${x[1]} · ${r[x[2]]}</button>`).join('')}<button role="tab" data-ac="ac-aba" data-v="trazer" aria-pressed="${A.aba === 'trazer'}">Trazer aulas</button></div>
        ${A.aba === 'trazer' ? abaTrazer() : abaLista()}
        ${A.aba === 'trazer' ? '' : '<small class="suave">A proposta da IA usa só o título e a pasta da aula, nunca a transcrição.</small>'}
      </section>
      <section class="cartao"><div class="linha"><h2>Últimas ações nesta área</h2><small class="suave">Listas trazidas e decisões de ligação ficam registradas.</small></div>${registroHtml()}</section>`;
  };
  AO_ENTRAR.acervo = recarrega;
  SELOS.acervo = () => A.resumo ? A.resumo.fila : 0;

  // ---------- Ações
  async function decide(acao, id, msg) {
    if (A.ocupado) return; A.ocupado = true;
    try { await aapi(acao, { videoaula_id: id }); if (msg) torrada(msg); } catch (e) { torrada(e.message); }
    A.ocupado = false; recarrega();
  }
  let espera;
  ACOES['ac-aba'] = v => { A.aba = v; A.pagina = 0; A.lista = null; if (v === 'trazer') A.imp = { linhas: null, cab: [], mapa: {}, arquivo: '', msg: '', erro: '', ocupado: false }; render(true); carregaLista(); carregaResumo(); };
  ACOES['ac-recarregar'] = () => { A.resumo = null; A.erro = ''; render(); recarrega(); };
  ACOES['ac-pag'] = v => { A.pagina = Math.max(0, A.pagina + (+v)); A.lista = null; redesenha(); carregaLista(); };
  ACOES['ac-aprovar'] = v => decide('aula-aprovar', v, 'Ligação aprovada com o seu nome.');
  ACOES['ac-fora'] = v => decide('aula-fora', v, 'A aula ficou de fora.');
  ACOES['ac-voltar'] = v => decide('aula-voltar', v, 'A aula voltou para o acervo.');
  ACOES['ac-desfazer'] = v => decide('aula-desfazer', v, 'Ligação desfeita. A aula voltou para a fila.');
  ACOES['ac-trocar'] = v => abreFolhaAula(v);
  ACOES['ac-trazer'] = trazer;
  ACOES['ac-altas'] = async () => {
    if (A.ocupado || !confirm(`Aprovar de uma vez as ligações de confiança alta${A.pasta ? ' da pasta ' + A.pasta : ''}, com o seu nome?`)) return;
    A.ocupado = true;
    try { const r = await aapi('aulas-aprovar-altas', { pasta: A.pasta }); torrada(`${plural(r.ligacoes, 'ligação aprovada', 'ligações aprovadas')} em ${plural(r.aulas, 'aula', 'aulas')}.`); } catch (e) { torrada(e.message); }
    A.ocupado = false; recarrega();
  };
  ACOES['ac-salvar-ligacao'] = async () => {
    if (A.ocupado || !A.folha) return; A.ocupado = true;
    const ids = Object.keys(A.folha.marcados).filter(k => A.folha.marcados[k]);
    try { await aapi('aula-ligar', { videoaula_id: A.folha.aula.id, assunto_ids: ids }); A.folha = null; fechaFolha(); torrada(ids.length ? 'Ligação salva com o seu nome.' : 'A aula ficou sem nenhuma ligação.'); recarrega(); }
    catch (e) { const el = document.getElementById('f-erro'); if (el) el.textContent = e.message; }
    A.ocupado = false;
  };
  document.addEventListener('change', e => {
    const t = e.target, m = t.dataset && t.dataset.mud;
    if (t.id === 'ac-csv' && t.files[0]) recebeCsv(t.files[0]);
    else if (m === 'ac-mapa') { A.imp.mapa[t.dataset.v] = t.value; redesenha(); }
    else if (m === 'ac-pasta') { A.pasta = t.value; A.pagina = 0; A.lista = null; redesenha(); carregaLista(); carregaResumo(); }
    else if (m === 'ac-marca' && A.folha) { A.folha.marcados[t.value] = t.checked; const c = document.getElementById('ac-conta'); if (c) c.textContent = plural(Object.values(A.folha.marcados).filter(Boolean).length, 'assunto marcado', 'assuntos marcados'); }
  });
  document.addEventListener('input', e => {
    if (e.target.id === 'ac-busca') { A.busca = e.target.value; clearTimeout(espera); espera = setTimeout(() => { A.pagina = 0; carregaListaSemPerderFoco(); }, 350); }
    else if (e.target.id === 'ac-fbusca' && A.folha) { A.folha.busca = e.target.value; desenhaFolha(true); }
  });
  async function carregaListaSemPerderFoco() {
    try { const r = await aapi('aulas', { filtro: A.aba, busca: A.busca, pasta: A.pasta, pagina: A.pagina }); A.lista = r.aulas; A.total = r.total; A.porPagina = r.por_pagina; } catch (e) { return; }
    const el = document.getElementById('ac-lista');
    if (el) el.innerHTML = A.lista.length ? A.lista.map(itemAula).join('') : '<p class="suave">Nenhuma videoaula com esse filtro.</p>';
  }
})();
