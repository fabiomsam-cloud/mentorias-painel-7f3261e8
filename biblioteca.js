// Painel das mentorias Elite, área Biblioteca: a grade da casa e o acervo geral, que não pertencem a nenhuma mentoria.
// A grade é a lista de temas de cada disciplina, cortada pela casa no tamanho de uma aula: a IA propõe, quem ensina a matéria aprova.
// O edital de uma mentoria não cria tema: aponta para os temas da grade. Aula, bloco, pergunta, cartão e questão ficam presos ao tema, uma vez só.
// Usa as ferramentas de painel.js (api, esc, sem, plural, quando, torrada, render, eu, S, CURTO, TELAS, AO_ENTRAR, ACOES, fechaFolha).
(function () {
  const B = { d: null, g: null, erro: '', disc: null, temas: {}, aberto: null, blocos: {}, grupos: {}, busca: '', buscaD: '', tudoD: false, guard: null, verGuard: false };
  const bapi = (acao, dados) => api(acao, dados || {}, 'aulas');
  const gapi = (acao, dados) => api(acao, dados || {}, 'grade');
  const MOLDE = { explicacao: 'Explicação', simulador: 'Simulador', classifique: 'Classifique', linha_do_tempo: 'Linha do tempo', tabela_de_numeros: 'Tabela de números', pegadinha_da_banca: 'Pegadinha da banca', resumo: 'Resumo' };
  const redesenha = () => { if (S.area === 'biblioteca') render(true); };
  const comLogin = () => eu().modo === 'login';
  const org = () => eu().perfis.some(p => p === 'administrador' || p === 'pedagogico');
  const GRANDE = 22000; // acima disto o trecho de lei não cabe numa aula e a geração em lote para
  const milhar = n => Math.round(n / 1000) + ' mil';
  const aprovada = disc => !!(B.g && B.g.grades.find(x => x.disciplina === disc && x.situacao === 'aprovada'));

  async function carrega() {
    try { const [d, g] = await Promise.all([bapi('biblioteca'), gapi('lista')]); B.d = d; B.g = g; B.erro = ''; } catch (e) { B.erro = e.message; redesenha(); return; }
    // Abre na primeira disciplina com grade aprovada.
    const ok = B.g.grades.filter(x => x.situacao === 'aprovada');
    if (!ok.find(x => x.disciplina === B.disc)) B.disc = ok.length ? ok[0].disciplina : null;
    redesenha();
    if (B.disc) carregaTemas(B.disc);
    relogio();
  }
  async function carregaTemas(disc, forca) {
    if (B.disc !== disc) { B.busca = ''; B.aberto = null; }
    B.disc = disc; redesenha();
    if (B.temas[disc] && !forca) return;
    try { B.temas[disc] = (await bapi('biblioteca-disciplina', { disciplina: disc })).temas; } catch (e) { torrada(e.message); }
    redesenha();
  }
  async function abreTema(id) {
    B.aberto = B.aberto === id ? null : id; redesenha();
    if (!B.aberto || B.blocos[id]) return;
    try { B.blocos[id] = (await bapi('biblioteca-tema', { assunto_id: id })).blocos; } catch (e) { torrada(e.message); }
    redesenha();
  }
  // Enquanto a IA monta alguma grade, a lista de disciplinas se atualiza sozinha.
  function relogio() {
    const precisa = S.area === 'biblioteca' && B.g && B.g.grades.some(x => x.situacao === 'propondo' && !x.parou);
    if (precisa && !B.rel) B.rel = setInterval(async () => { if (document.hidden) return; try { B.g = await gapi('lista'); } catch (e) { return; } if (!S.folha) redesenha(); relogio(); }, 10000);
    else if (!precisa && B.rel) { clearInterval(B.rel); B.rel = null; }
  }

  // ---------- A lista de disciplinas, com a situação da grade de cada uma
  function discLinha(x) {
    if (!x.id) return `<div class="it bib-t"><span class="t">${esc(x.disciplina)}<small>${plural(x.mentorias, 'mentoria pede', 'mentorias pedem')} esta disciplina · ${plural(x.linhas, 'linha de edital', 'linhas de edital')}</small></span>
      <span class="ac"><span class="chip l">sem grade</span><button class="botao mini" data-ac="gr-abrir" data-v="${esc(x.disciplina)}">Montar a grade</button></span></div>`;
    const ap = x.situacao === 'aprovada', prop = x.situacao === 'propondo';
    const chip = ap ? '<span class="chip v">grade aprovada</span>' : prop ? (x.parou ? '<span class="chip e">a proposta parou</span>' : '<span class="chip a">a IA está montando</span>') : x.erro ? '<span class="chip e">a proposta não terminou</span>' : '<span class="chip l">rascunho, espera a aprovação</span>';
    const txt = ap ? `${plural(x.temas, 'tema', 'temas')} · ${x.com_aula} com aula no ar${x.aprovada_por ? ' · aprovada por ' + esc(x.aprovada_por) : ''}${x.aprovada_em ? ' em ' + esc(quando(x.aprovada_em)) : ''}`
      : prop ? 'Leva de 2 a 4 minutos. Pode fechar a tela: a proposta fica guardada.' : x.propostos ? `${plural(x.propostos, 'tema proposto', 'temas propostos')} pela IA. Quem ensina a matéria ajusta e aprova.` : 'Sem proposta ainda.';
    return `<div class="it bib-t"><span class="t">${esc(x.disciplina)}<small>${txt}</small></span>
      <span class="ac">${chip}${ap && x.conferir ? `<span class="chip l">${plural(x.conferir, 'tema para conferir', 'temas para conferir')}</span>` : ''}${ap ? `<button class="botao ${x.disciplina === B.disc ? 'pet' : 'sec'} mini" data-ac="bib-disc" data-v="${esc(x.disciplina)}">${x.disciplina === B.disc ? 'Temas abaixo' : 'Ver os temas'}</button>` : `<button class="botao mini" data-ac="gr-abrir" data-v="${esc(x.disciplina)}">${prop ? 'Acompanhar' : x.propostos ? 'Abrir o rascunho' : 'Montar a grade'}</button>`}</span></div>`;
  }
  function disciplinasHtml() {
    const q = sem(B.buscaD.trim()), todas = [...B.g.grades, ...B.g.dos_editais].filter(x => !q || sem(x.disciplina).includes(q)), mostra = B.tudoD || q ? todas : todas.slice(0, 12);
    const total = B.g.grades.length + B.g.dos_editais.length;
    return `<section class="cartao">
      <div class="linha"><h2>A grade de cada disciplina</h2>${org() ? '<button class="botao sec mini" data-ac="gr-nova">Montar a grade de outra disciplina</button>' : ''}</div>
      ${total > 10 ? `<input class="busca" id="bib-busca-d" type="search" placeholder="Procurar disciplina" aria-label="Procurar disciplina" value="${esc(B.buscaD)}">` : ''}
      ${mostra.map(discLinha).join('') || '<p class="suave">Nenhuma disciplina ainda. Comece montando a grade de uma.</p>'}
      ${todas.length > 12 && !q ? `<button class="sair" style="margin:0" data-ac="bib-tudo-d">${B.tudoD ? 'mostrar só as 12 primeiras' : 'ver as outras ' + (todas.length - 12)}</button>` : ''}</section>`;
  }

  // ---------- Os temas da disciplina aberta, por unidade
  function blocosHtml(id) {
    const bs = B.blocos[id];
    if (!bs) return '<p class="espera">Carregando os blocos…</p>';
    if (!bs.length) return '<p class="suave">Nenhum bloco no ar neste tema.</p>';
    return `<div class="bib-b">${bs.map((b, k) => `<div><span class="num">${k + 1}</span><span><b>${esc(b.titulo)}</b><small>${MOLDE[b.molde] || esc(b.molde)} · ${b.min} min · ${plural(b.cartoes, 'cartão', 'cartões')}${b.aulas > 1 ? ' · em ' + b.aulas + ' aulas' : ''}</small></span>${b.carreira ? `<span class="chip l">só ${esc(b.carreira)}</span>` : '<span class="chip v">todas as mentorias</span>'}</div>`).join('')}</div>`;
  }
  function temaHtml(t) {
    const au = t.aula, ab = B.aberto === t.id;
    const estado = (au ? `<span class="chip v">aula no ar</span>` : t.videos > 0 ? '<span class="chip">só vídeo</span>' : '<span class="chip l">sem aula nem vídeo</span>')
      + (t.preparo ? `<span class="chip a">${t.preparo === 'em_revisao' ? 'aula em revisão' : 'aula em preparo'}</span>` : t.gerando ? '<span class="chip a">sendo gerada</span>' : t.pedido ? '<span class="chip a">aula pedida</span>' : '')
      + (t.conferir ? '<span class="chip l">entrou por edital: conferir</span>' : '');
    // O que dá para fazer com o tema daqui mesmo, sem abrir mentoria nenhuma.
    const fazer = (t.preparo ? `<button class="botao sec mini" data-ac="au-abrir" data-v="${t.preparo_id}">Abrir a aula em preparo</button>`
        : !au && org() ? `<button class="botao mini" data-ac="ge-abrir" data-v="${t.id}">${t.gerando ? 'Continuar a geração' : 'Gerar aula com a IA'}</button><button class="botao sec mini" data-ac="bib-montar" data-v="${t.id}">Montar com blocos</button>` : '')
      + `<button class="botao sec mini" data-ac="au-na-fila" data-v="${esc(t.nome)}">Ver na Produção</button>`;
    const pecas = [au ? `${plural(au.blocos, 'bloco', 'blocos')}${au.direcionados ? ', ' + au.direcionados + (au.direcionados === 1 ? ' direcionado' : ' direcionados') : ''}` : '', plural(t.perguntas, 'pergunta', 'perguntas'), plural(t.cartoes, 'cartão', 'cartões'),
      `${t.questoes_ce} ${t.questoes_ce === 1 ? 'questão' : 'questões'} de certo ou errado`, `${t.questoes_me} de múltipla escolha`].filter(Boolean).join(' · ');
    // A grade muda um tema de cada vez, com o nome de quem mudou.
    const grade = comLogin() ? `<span class="bib-m">${t.conferir ? `<button class="sair" data-ac="tg-conferido" data-v="${t.id}">está certo</button>` : ''}<button class="sair" data-ac="tg-editar" data-v="${t.id}">editar</button><button class="sair" data-ac="tg-mover" data-v="${t.id}" data-p="cima">subir</button><button class="sair" data-ac="tg-mover" data-v="${t.id}" data-p="baixo">descer</button><button class="sair" data-ac="tg-juntar" data-v="${t.id}">juntar com outro</button><button class="sair" data-ac="tg-excluir" data-v="${t.id}">excluir</button></span>` : '';
    return `<div class="it bib-t"><span class="t">${esc(t.nome)}${t.cobre ? `<small>${esc(t.cobre)}</small>` : ''}${t.fonte ? `<small>${esc(t.fonte)}</small>` : ''}<small>${pecas}</small><small>${t.mentorias.length ? 'Usado em: ' + t.mentorias.map(esc).join(', ') : 'Nenhuma mentoria usa este tema ainda.'}</small>${grade}</span>
      <span class="ac">${estado}${au ? `<button class="botao sec mini" data-ac="bib-tema" data-v="${t.id}" aria-expanded="${ab}">${ab ? 'Fechar os blocos' : 'Ver os blocos'}</button>` : ''}${fazer}</span>
      ${ab ? blocosHtml(t.id) : ''}</div>`;
  }
  const unidades = ts => { const m = new Map(); ts.forEach(t => { const g = t.grupo || 'Sem unidade'; if (!m.has(g)) m.set(g, []); m.get(g).push(t); }); return [...m]; };
  function temasHtml() {
    if (!B.disc) return '';
    const ts = B.temas[B.disc], q = sem(B.busca.trim());
    const cab = `<div class="linha"><h2>Temas de ${esc(B.disc)}</h2>${comLogin() && org() ? '<button class="botao sec mini" data-ac="tg-novo">Adicionar tema</button>' : ''}</div>`;
    if (!ts) return `<section class="cartao">${cab}<p class="espera">Carregando os temas…</p></section>`;
    const lista = q ? ts.filter(t => sem(t.nome + ' ' + (t.cobre || '') + ' ' + (t.fonte || '')).includes(q)) : ts, us = unidades(lista), tudo = !!q || ts.length <= 12;
    return `<section class="cartao">${cab}
      <div class="linha" style="justify-content:flex-start;flex-wrap:wrap;gap:8px"><input class="busca" id="bib-busca" type="search" placeholder="Procurar tema nesta disciplina" aria-label="Procurar tema nesta disciplina" value="${esc(B.busca)}"><small class="suave">${plural(ts.length, 'tema', 'temas')} em ${plural(unidades(ts).length, 'unidade', 'unidades')}, na ordem em que se ensina.</small></div>
      ${!comLogin() ? '<small class="suave">Mudar a grade (editar, juntar, excluir, adicionar tema) fica com o nome de quem mudou: aparece para quem entra com o próprio login.</small>' : ''}
      ${us.map(([g, l]) => { const ab = tudo || B.grupos[B.disc + '|' + g], ca = l.filter(t => t.aula).length;
        return `<div class="bib-u"><button class="bib-g" data-ac="bib-grupo" data-v="${esc(g)}" aria-expanded="${!!ab}"><b>${esc(g)}</b><small>${plural(l.length, 'tema', 'temas')}${ca ? ' · ' + ca + ' com aula' : ''}</small></button>${ab ? l.map(temaHtml).join('') : ''}</div>`; }).join('') || '<p class="suave">Nenhum tema com esse nome nesta disciplina.</p>'}</section>`;
  }

  // ---------- As aulas guardadas: ficaram fora da grade, com o tema antigo
  function guardadasHtml() {
    const n = B.g.guardadas; if (!n) return '';
    const AU = { publicada: ['aula que estava no ar', 'v'], em_revisao: ['aula em revisão', 'a'], rascunho: ['aula em preparo', ''] };
    // Onde cada uma está: grade aprovada (entra num tema daqui mesmo), rascunho (escolhe-se no rascunho) ou disciplina sem grade.
    const onde = x => x.grade === 'aprovada' ? 'A grade da disciplina já foi aprovada: a aula pode entrar num tema.'
      : x.grade ? (x.marcada_em ? `No rascunho da grade, está marcada para entrar em "${esc(x.marcada_em)}".` : 'A grade está em rascunho: o tema dela é escolhido lá, antes de aprovar.') : 'A disciplina ainda não tem grade.';
    return `<section class="cartao"><div class="linha"><h2>Aulas guardadas, fora da grade</h2><button class="botao sec mini" data-ac="bib-guard" aria-expanded="${B.verGuard}">${B.verGuard ? 'Esconder' : 'Ver as ' + n}</button></div>
      <p class="suave" style="font-size:13.5px">São aulas feitas antes da grade, em temas que vieram de um edital. Nenhum aluno vê. Cada uma pode entrar num tema da grade: no rascunho, antes de aprovar, ou depois, por aqui.</p>
      ${B.verGuard ? (B.guard ? B.guard.map(x => `<div class="it bib-t"><span class="t">${esc(x.nome)}<small>${esc(x.disciplina)}${x.aula ? ' · ' + plural(x.aula.blocos, 'bloco', 'blocos') : ''} · ${plural(x.questoes, 'questão', 'questões')}</small><small>${onde(x)}</small></span>
        <span class="ac">${x.aula ? `<span class="chip ${AU[x.aula.situacao][1]}">${AU[x.aula.situacao][0]}</span><button class="botao sec mini" data-ac="au-abrir" data-v="${x.aula.id}">Ver a aula</button>` : ''}${comLogin() && x.grade === 'aprovada' ? `<button class="botao mini" data-ac="gu-abrir" data-v="${x.id}">Usar num tema</button>` : x.grade && x.grade !== 'aprovada' ? `<button class="botao sec mini" data-ac="gr-abrir" data-v="${esc(x.disciplina)}">Abrir o rascunho</button>` : ''}</span></div>`).join('') : '<p class="espera">Carregando…</p>') : ''}
      ${B.verGuard && !comLogin() && B.guard && B.guard.some(x => x.grade === 'aprovada') ? '<small class="suave">Colocar a aula guardada num tema fica com o nome de quem colocou: aparece para quem entra com o próprio login.</small>' : ''}</section>`;
  }

  TELAS.biblioteca = function () {
    const topo = `<div class="topo"><div><div class="rot">Biblioteca</div><h1>A grade da casa e o acervo que serve a todas as mentorias</h1><p>Os temas de cada disciplina são definidos pela casa, no tamanho de uma aula. A IA propõe o corte da disciplina inteira e quem ensina a matéria aprova. O edital de cada mentoria não cria tema: aponta para os temas da grade.</p></div></div>`;
    if (B.erro) return topo + `<section class="cartao"><h2>Não deu para carregar a biblioteca</h2><p>${esc(B.erro)}</p><div><button class="botao pet" data-ac="bib-recarregar">Tentar de novo</button></div></section>`;
    const d = B.d, g = B.g; if (!d || !g) return topo + '<p class="espera">Carregando a biblioteca…</p>';
    const ds = d.disciplinas, soma = k => ds.reduce((s, x) => s + x[k], 0), ok = g.grades.filter(x => x.situacao === 'aprovada').length, esp = g.grades.length - ok;
    return topo + `
      <section class="cartao"><div class="meds"><div class="dest"><b class="num">${ok}</b><span>${ok === 1 ? 'disciplina com grade aprovada' : 'disciplinas com grade aprovada'}</span></div><div class="${esp ? 'al' : ''}"><b class="num">${esp}</b><span>${esp === 1 ? 'grade em rascunho, esperando' : 'grades em rascunho, esperando'} quem ensina a matéria</span></div><div><b class="num">${soma('temas')}</b><span>temas na grade</span></div><div><b class="num">${soma('com_aula')}</b><span>${soma('com_aula') === 1 ? 'tema com aula em blocos no ar' : 'temas com aula em blocos no ar'}</span></div></div>
        <p class="nota"><b>Por que a grade.</b> A profundidade do que o aluno estuda não depende de como o edital foi escrito. O edital pode trazer um assunto enorme numa linha só: na grade ele já está cortado em temas de uma aula, e a linha do edital aponta para todos eles. Tema novo só entra depois de a plataforma procurar parecidos, para o mesmo conteúdo não virar dois temas.</p>${ok && typeof loteFaixa === 'function' ? loteFaixa() : ''}</section>
      ${disciplinasHtml()}${temasHtml()}${guardadasHtml()}`;
  };

  AO_ENTRAR.biblioteca = carrega;
  ACOES['bib-recarregar'] = () => { B.d = null; B.g = null; B.erro = ''; B.temas = {}; B.blocos = {}; render(); carrega(); };
  ACOES['bib-disc'] = v => carregaTemas(v);
  ACOES['bib-tema'] = v => abreTema(v);
  ACOES['bib-grupo'] = v => { const k = B.disc + '|' + v; B.grupos[k] = !B.grupos[k]; redesenha(); };
  ACOES['bib-tudo-d'] = () => { B.tudoD = !B.tudoD; redesenha(); };
  ACOES['bib-guard'] = async () => { B.verGuard = !B.verGuard; redesenha(); if (B.verGuard && !B.guard) { try { B.guard = (await gapi('guardadas')).guardadas; } catch (e) { torrada(e.message); B.guard = []; } redesenha(); } };
  document.addEventListener('input', e => {
    const id = e.target.id; if (id !== 'bib-busca' && id !== 'bib-busca-d') return;
    if (id === 'bib-busca') B.busca = e.target.value; else B.buscaD = e.target.value;
    redesenha(); const i = document.getElementById(id); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
  });
  // Pedir e montar usam as mesmas ações da Produção. Depois, a lista de temas da disciplina é buscada de novo.
  const recarregaDisc = async () => { if (!B.disc) return; try { B.temas[B.disc] = (await bapi('biblioteca-disciplina', { disciplina: B.disc })).temas; } catch (e) {} redesenha(); };
  const recarregaTudo = async () => { try { const [d, g] = await Promise.all([bapi('biblioteca'), gapi('lista')]); B.d = d; B.g = g; } catch (e) {} await recarregaDisc(); relogio(); };
  ACOES['bib-atualiza'] = () => { if (B.disc) recarregaDisc(); };
  ACOES['bib-pedir'] = async v => { try { const r = await bapi('pedir', { assunto_id: v }); torrada(r.pedido === 'ja_existe' ? 'Este tema já tem pedido ou aula em preparo.' : 'Pedido registrado. Ele aparece na Produção.'); } catch (e) { torrada(e.message); } recarregaDisc(); };
  ACOES['bib-montar'] = v => { if (FILTRO) { guardaFiltro(''); FILTRO = ''; } ACOES['au-montar'](v); };

  // ---------- Folha: a grade de uma disciplina, do pedido à IA até a aprovação
  const G = { disc: '', d: null, modo: '', temas: [], sug: new Set(), sujo: false, ed: null, colados: 1, ocupado: '', erro: '', rel: null, vista: false, form: null };
  const gAberta = () => S.folha && S.folha.tipo === 'grade';
  function gDesenha() {
    if (!gAberta()) return;
    const f0 = document.querySelector('.folha'), y = f0 ? f0.scrollTop : 0;
    document.getElementById('folha').innerHTML = gHtml();
    const f = document.querySelector('.folha'); if (f) f.scrollTop = y;
    G.vista = true;
  }
  function gRelogio() {
    const precisa = gAberta() && G.modo === 'propondo';
    if (precisa && !G.rel) G.rel = setInterval(async () => { if (document.hidden || !gAberta()) { if (!gAberta()) gRelogio(); return; } try { const d = await gapi('abrir', { disciplina: G.disc }); if (gAberta() && G.modo === 'propondo') { gRecebe(d); gDesenha(); } } catch (e) {} gRelogio(); }, 6000);
    else if (!precisa && G.rel) { clearInterval(G.rel); G.rel = null; }
  }
  // Decide o que a folha mostra a partir do que o servidor diz da disciplina.
  function gRecebe(d) {
    G.d = d; G.disc = d.disciplina; const g = d.grade; G.erro = '';
    if (!g) G.modo = 'form';
    else if (g.situacao === 'propondo') G.modo = g.parou ? 'form' : 'propondo';
    else if (g.situacao === 'rascunho' && g.proposta) { G.modo = 'rascunho'; G.temas = JSON.parse(JSON.stringify(g.proposta.temas)); G.sug = new Set(G.temas.filter(t => t.guardada_id && !t.usar_guardada)); G.sujo = false; G.ed = null; }
    else if (g.situacao === 'rascunho') { G.modo = 'form'; G.erro = g.erro || ''; }
    else G.modo = 'aprovada';
    if (g && g.parou) G.erro = 'A proposta anterior não terminou. Peça de novo.';
    if (G.modo === 'form') {
      const en = (g && g.entradas) || {}, mesmo = d.editais.filter(e => sem(e.disciplina) === sem(d.disciplina)).map(e => e.id);
      G.form = { disciplina: d.disciplina, normas: en.normas || [], editais: en.editais && en.editais.length ? en.editais : mesmo, colados: en.colados && en.colados.length ? en.colados : [{ rotulo: '', texto: '' }], orientacao: en.orientacao || '' };
    }
  }
  async function gAbre(disc) {
    S.folha = { tipo: 'grade' }; G.disc = disc || ''; G.d = null; G.modo = ''; G.vista = false; G.ocupado = ''; gDesenha();
    if (!disc) { // disciplina nova: só o formulário, sem nada no servidor ainda
      try { const d = await gapi('abrir', { disciplina: 'Nova disciplina' }); d.disciplina = ''; d.grade = null; d.guardadas = []; gRecebe(d); G.form.editais = []; } catch (e) { torrada(e.message); fechaFolha(); return; }
    } else { try { gRecebe(await gapi('abrir', { disciplina: disc })); } catch (e) { torrada(e.message); fechaFolha(); return; } }
    if (G.modo === 'aprovada') { fechaFolha(); await recarregaTudo(); carregaTemas(G.disc, true); return; }
    gDesenha(); gRelogio();
  }
  // O que a pessoa digitou no formulário é lido antes de qualquer redesenho.
  function gLeForm() {
    const f = G.form, v = id => (document.getElementById(id) || {}).value;
    if (!f || !document.getElementById('gr-d')) return;
    f.disciplina = v('gr-d').trim(); f.orientacao = v('gr-o') || '';
    f.normas = [...document.querySelectorAll('[data-gn]:checked')].map(i => i.dataset.gn);
    f.editais = [...document.querySelectorAll('[data-ge]:checked')].map(i => i.dataset.ge);
    f.colados = f.colados.map((c, k) => ({ rotulo: v('gr-r' + k) || '', texto: v('gr-c' + k) || '' }));
  }
  const casca = (rot, tit, dentro, largura) => `<div class="veu" data-ac="fecha"><div class="folha au-fo" role="dialog" aria-label="${esc(rot)}" style="width:min(100%,${largura || 760}px)${G.vista ? ';animation:none' : ''}">
    <div class="linha" style="align-items:flex-start"><div><small class="au-r">${esc(rot)}</small><h2>${tit}</h2></div><button class="botao sec mini" data-ac="fecha">Fechar</button></div>${dentro}</div></div>`;
  function gFormHtml() {
    const d = G.d, f = G.form, nova = !d.grade && !G.disc;
    return casca('Grade da disciplina', nova ? 'Montar a grade de uma disciplina' : 'Montar a grade de ' + esc(G.disc), `
      <p class="nota"><b>Como funciona.</b> A IA propõe a lista de temas da disciplina inteira, cada um do tamanho de uma aula, cortando pela lógica de ensino e não pela divisão da lei. Ela usa o índice das normas, lido no site do Planalto, e os programas dos editais, que mostram a profundidade que as bancas pedem. Depois, quem ensina a matéria ajusta e aprova. Nenhum tema é criado antes da aprovação.</p>
      ${G.erro ? `<p class="nota ge-av"><b>Não deu certo.</b> ${esc(G.erro)}</p>` : ''}
      <label class="campo">Nome da disciplina na casa<input id="gr-d" maxlength="120" value="${esc(f.disciplina)}" placeholder="Direito Administrativo" ${nova ? '' : 'readonly'}></label>
      <div class="sub au-b"><small class="au-r">Normas da disciplina</small><small class="suave">Marque as leis que são o corpo da disciplina, até vinte. Matéria que não é estudo de lei (português, matemática, informática) fica sem nenhuma.</small>
        <div class="gr-cx">${d.leis.map(l => `<label><input type="checkbox" data-gn="${esc(l.sigla)}" ${f.normas.includes(l.sigla) ? 'checked' : ''}> ${esc(l.nome)}</label>`).join('')}</div></div>
      <div class="sub au-b"><small class="au-r">Programas de editais</small><small class="suave">Quanto mais editais, melhor o corte: a grade precisa servir a todos. Os das mentorias que já estão na plataforma entram com um toque.</small>
        ${d.editais.length ? `<div class="gr-cx">${d.editais.map(e => `<label><input type="checkbox" data-ge="${e.id}" ${f.editais.includes(e.id) ? 'checked' : ''}> ${esc(e.mentoria)} · ${esc(e.disciplina)} <small>(${plural(e.linhas, 'linha', 'linhas')})</small></label>`).join('')}</div>` : ''}
        ${f.colados.map((c, k) => `<label class="campo">Programa de outro edital${f.colados.length > 1 ? ' ' + (k + 1) : ''}: de que concurso é<input id="gr-r${k}" maxlength="80" value="${esc(c.rotulo)}" placeholder="PC-AM Investigador 2025"></label><label class="campo">O trecho do edital desta disciplina<textarea id="gr-c${k}" rows="4" maxlength="15000" placeholder="Cole aqui o conteúdo programático da disciplina, como está no edital.">${esc(c.texto)}</textarea></label>`).join('')}
        ${f.colados.length < 6 ? '<div><button class="sair" style="margin:0" data-ac="gr-mais-edital">colar o programa de mais um edital</button></div>' : ''}</div>
      <label class="campo">Orientação de quem ensina a matéria (opcional)<textarea id="gr-o" rows="3" maxlength="1500" placeholder="O que a IA precisa saber: o que priorizar, o que separar, o que não vale uma aula.">${esc(f.orientacao)}</textarea></label>
      <p class="erro-f" id="gr-erro" role="alert"></p>
      <div class="lt-pe"><div class="linha"><small class="suave">A proposta custa de R$ 0,30 a R$ 1 e leva de 2 a 4 minutos.</small><button class="botao" data-ac="gr-propor" ${G.ocupado ? 'disabled' : ''}>${G.ocupado ? esc(G.ocupado) : 'Pedir a proposta à IA'}</button></div></div>`);
  }
  const corridas = () => { const r = []; G.temas.forEach((t, k) => { const g = t.grupo || 'Sem unidade', u = r[r.length - 1]; if (u && u.nome === g) u.ks.push(k); else r.push({ nome: g, ks: [k] }); }); return r; };
  function gLinha(t, k) {
    const guard = t.guardada_id && (G.d.guardadas.find(x => x.id === t.guardada_id) || null), grande = t.caracteres > GRANDE;
    if (G.ed === k) return `<div class="gr-t ed"><label class="campo">Nome do tema<input id="gt-n" maxlength="160" value="${esc(t.nome)}"></label><label class="campo">Unidade<input id="gt-g" maxlength="120" value="${esc(t.grupo || '')}" list="gt-us"><datalist id="gt-us">${[...new Set(G.temas.map(x => x.grupo).filter(Boolean))].map(u => `<option value="${esc(u)}">`).join('')}</datalist></label>
      <label class="campo">O que o tema cobre<textarea id="gt-c" rows="2" maxlength="600">${esc(t.cobre || '')}</textarea></label><label class="campo">Norma e dispositivos<input id="gt-f" maxlength="300" value="${esc(t.fonte || '')}" placeholder="Constituição Federal, art. 5º, incisos I a XXXI"></label>
      <p class="erro-f" id="gt-erro" role="alert"></p><span class="linha" style="justify-content:flex-start"><button class="botao pet mini" data-ac="gr-ed-ok" data-v="${k}">Guardar</button><button class="botao sec mini" data-ac="gr-ed-nao" data-v="${k}">Cancelar</button></span></div>`;
    return `<div class="gr-t"><span class="num">${k + 1}</span><span class="t"><b>${esc(t.nome)}</b>${t.cobre ? `<small>${esc(t.cobre)}</small>` : ''}${t.fonte ? `<small class="gr-f">${esc(t.fonte)}</small>` : ''}
        ${grande ? `<small class="am">Trecho de lei de ${milhar(t.caracteres)} caracteres: é grande para uma aula. Divida em dois temas.</small>` : ''}
        ${guard && t.usar_guardada ? `<small class="gr-g">Recebe a aula guardada "${esc(guard.nome)}".</small>` : ''}</span>
      <span class="ac"><button class="sair" data-ac="gr-ed" data-v="${k}">editar</button><button class="sair" data-ac="gr-sobe" data-v="${k}" ${k ? '' : 'disabled'}>subir</button><button class="sair" data-ac="gr-desce" data-v="${k}" ${k < G.temas.length - 1 ? '' : 'disabled'}>descer</button><button class="sair" data-ac="gr-junta" data-v="${k}" ${k < G.temas.length - 1 ? '' : 'disabled'}>juntar com o de baixo</button><button class="sair" data-ac="gr-dup" data-v="${k}">dividir em dois</button><button class="sair" data-ac="gr-tira" data-v="${k}">tirar</button></span></div>`;
  }
  // As aulas que a casa já tem na disciplina: quem ensina a matéria escolhe em que tema cada uma entra. A sugestão da IA aparece, mas não vale sozinha.
  const AULA = { publicada: 'aula que estava no ar', em_revisao: 'aula em revisão', rascunho: 'aula em preparo' };
  function gGuardadasHtml() {
    const gs = G.d.guardadas || []; if (!gs.length) return '';
    const us = corridas();
    return `<div class="rv-o ok gr-ag"><h3>${gs.length === 1 ? 'A casa já tem uma aula pronta nesta disciplina' : 'A casa já tem ' + gs.length + ' aulas prontas nesta disciplina'}</h3>
      <small>Foram feitas antes da grade. Escolha em que tema cada uma entra: ao aprovar, ela passa a ser a aula desse tema. Se o recorte não bater com nenhum tema, deixe sem usar. Ela continua guardada e pode entrar depois.</small>
      ${gs.map(x => { const em = G.temas.findIndex(t => t.guardada_id === x.id && t.usar_guardada), sug = G.temas.find(t => t.guardada_id === x.id && !t.usar_guardada && t.nome);
        return `<div class="gr-a"><span class="t"><b>${esc(x.nome)}</b><small>${AULA[x.aula] || 'sem aula'}${x.blocos ? ' · blocos: ' + esc(x.blocos) : ''}</small>${sug && em < 0 ? `<small class="gr-f">Sugestão da IA: "${esc(sug.nome)}".</small>` : ''}</span>
          <label class="campo">Entra no tema<select data-gs="${x.id}"><option value="">não usar agora</option>${us.map(u => `<optgroup label="${esc(u.nome)}">${u.ks.filter(k => G.temas[k].nome).map(k => { const t = G.temas[k], outra = t.usar_guardada && t.guardada_id !== x.id;
            return `<option value="${k}" ${k === em ? 'selected' : ''} ${outra ? 'disabled' : ''}>${k + 1}. ${esc(t.nome)}${outra ? ' (já recebe outra aula)' : ''}</option>`; }).join('')}</optgroup>`).join('')}</select></label></div>`; }).join('')}</div>`;
  }
  function gRascunhoHtml() {
    const g = G.d.grade, p = g.proposta, us = corridas(), grandes = G.temas.filter(t => t.caracteres > GRANDE).length;
    return casca('Grade da disciplina · rascunho', esc(G.disc), `
      <div class="meds tres-m"><div class="dest"><b class="num">${G.temas.length}</b><span>${G.temas.length === 1 ? 'tema proposto' : 'temas propostos'}</span></div><div><b class="num">${us.length}</b><span>${us.length === 1 ? 'unidade' : 'unidades'}, na ordem de ensino</span></div><div class="${grandes ? 'al' : ''}"><b class="num">${grandes}</b><span>${grandes === 1 ? 'tema com trecho de lei grande' : 'temas com trecho de lei grande'} para uma aula</span></div></div>
      <p class="nota"><b>O que fazer aqui.</b> Leia o corte como quem vai dar as aulas. Mude nome, ordem e unidade, junte temas rasos, divida os que não cabem numa aula, tire o que não se cobra e acrescente o que faltou. Os temas só passam a existir quando você aprovar. Custo da proposta: R$ ${Number(g.custo || 0).toFixed(2).replace('.', ',')}.</p>
      ${p.aviso ? `<p class="nota"><b>Recado da IA.</b> ${esc(p.aviso)}</p>` : ''}
      ${p.sem_casa && p.sem_casa.length ? `<p class="nota ge-av"><b>Itens de edital que ficaram sem tema.</b> ${p.sem_casa.map(esc).join('; ')}. Acrescente o tema que falta ou diga à IA, em outra proposta.</p>` : ''}
      ${p.leitura && p.leitura.length ? `<p class="nota ge-av"><b>Norma que não foi lida.</b> ${p.leitura.map(esc).join(' ')}</p>` : ''}
      ${gGuardadasHtml()}
      ${us.map((u, j) => `<div class="gr-u"><div class="linha"><h3>${esc(u.nome)}</h3><span class="linha"><small class="suave num">${plural(u.ks.length, 'tema', 'temas')}</small><button class="sair" style="margin:0" data-ac="gr-ren" data-v="${j}">renomear a unidade</button></span></div>${u.ks.map(k => gLinha(G.temas[k], k)).join('')}<div><button class="sair" style="margin:0" data-ac="gr-mais" data-v="${u.ks[u.ks.length - 1]}">adicionar tema nesta unidade</button></div></div>`).join('')}
      <p class="erro-f" id="gr-erro" role="alert"></p>
      <div class="lt-pe"><div class="linha" style="flex-wrap:wrap"><span class="linha"><button class="sair" style="margin:0" data-ac="gr-descartar">descartar</button><button class="botao sec mini" data-ac="gr-outra">Pedir outra proposta</button></span>
        <span class="linha">${G.sujo ? `<button class="botao sec mini" data-ac="gr-salvar" ${G.ocupado ? 'disabled' : ''}>Salvar o rascunho</button>` : '<small class="suave">Rascunho salvo.</small>'}${comLogin() ? `<button class="botao" data-ac="gr-aprovar" ${G.ocupado || G.ed != null ? 'disabled' : ''}>${G.ocupado ? esc(G.ocupado) : 'Aprovar a grade'}</button>` : ''}</span></div>
        ${comLogin() ? '' : '<small class="suave">A aprovação fica com o nome de quem ensina a matéria: aparece para quem entra com o próprio login.</small>'}</div>`, 860);
  }
  function gHtml() {
    if (!G.d) return casca('Grade da disciplina', esc(G.disc || 'Nova disciplina'), '<p class="espera">Abrindo…</p>');
    if (G.modo === 'propondo') return casca('Grade da disciplina', esc(G.disc), `<p class="espera"><span class="lt-e"><i></i>A IA está lendo as normas e montando o corte da disciplina.</span><br><br>Leva de 2 a 4 minutos. Pode fechar esta tela: a proposta fica guardada e aparece na Biblioteca como rascunho.</p>`);
    return G.modo === 'rascunho' ? gRascunhoHtml() : gFormHtml();
  }
  const gErro = t => { const e = document.getElementById('gr-erro'); if (e) e.textContent = t; else torrada(t); };
  const muda = () => { G.sujo = true; gDesenha(); };
  ACOES['gr-abrir'] = v => gAbre(v);
  ACOES['gr-nova'] = () => gAbre('');
  ACOES['gr-mais-edital'] = () => { gLeForm(); G.form.colados.push({ rotulo: '', texto: '' }); gDesenha(); };
  ACOES['gr-propor'] = async () => {
    gLeForm(); const f = G.form;
    if (f.disciplina.length < 3) return gErro('Diga o nome da disciplina.');
    if (f.normas.length > 20) return gErro('Marque até vinte normas. Se a disciplina tem mais, escolha as principais: as outras entram como tema novo depois.');
    G.ocupado = 'Pedindo…'; gDesenha();
    try { await gapi('propor', { disciplina: f.disciplina, normas: f.normas, editais: f.editais, colados: f.colados.filter(c => c.texto.trim().length >= 20), orientacao: f.orientacao.trim() || null }); }
    catch (e) { G.ocupado = ''; gDesenha(); return gErro(e.message); }
    G.ocupado = ''; G.disc = f.disciplina; G.modo = 'propondo'; gDesenha(); gRelogio(); recarregaTudo();
  };
  ACOES['gr-ed'] = v => { G.ed = +v; gDesenha(); const c = document.getElementById('gt-n'); if (c) c.focus(); };
  ACOES['gr-ed-nao'] = v => { if (!G.temas[+v].nome) G.temas.splice(+v, 1); G.ed = null; gDesenha(); };
  ACOES['gr-ed-ok'] = v => {
    const t = G.temas[+v], val = id => document.getElementById(id).value.replace(/\s+/g, ' ').trim(), nome = val('gt-n');
    if (nome.length < 3) { document.getElementById('gt-erro').textContent = 'O nome do tema precisa de pelo menos 3 letras.'; return; }
    if (G.temas.some((x, k) => k !== +v && sem(x.nome) === sem(nome))) { document.getElementById('gt-erro').textContent = 'Já existe um tema com este nome na grade.'; return; }
    const fonte = val('gt-f') || null; if (fonte !== t.fonte) { t.caracteres = null; t.normas = []; }
    Object.assign(t, { nome, grupo: val('gt-g') || null, cobre: val('gt-c') || null, fonte }); G.ed = null; muda();
  };
  // Subir ou descer: dentro da unidade, troca de lugar; na fronteira, o tema passa para a unidade vizinha.
  ACOES['gr-sobe'] = v => { const k = +v, a = G.temas[k], b = G.temas[k - 1]; if (!b) return; if ((a.grupo || '') !== (b.grupo || '')) a.grupo = b.grupo; else { G.temas[k - 1] = a; G.temas[k] = b; } muda(); };
  ACOES['gr-desce'] = v => { const k = +v, a = G.temas[k], b = G.temas[k + 1]; if (!b) return; if ((a.grupo || '') !== (b.grupo || '')) a.grupo = b.grupo; else { G.temas[k + 1] = a; G.temas[k] = b; } muda(); };
  ACOES['gr-junta'] = v => { const k = +v, a = G.temas[k], b = G.temas[k + 1]; if (!b || !confirm(`Juntar "${a.nome}" com "${b.nome}" num tema só? Fica o nome do primeiro, e você pode mudar depois.`)) return;
    a.cobre = [a.cobre, b.cobre].filter(Boolean).join(' ').slice(0, 600) || null; a.fonte = [a.fonte, b.fonte].filter(Boolean).join('; ').slice(0, 300) || null; a.normas = [...(a.normas || []), ...(b.normas || [])].slice(0, 4);
    a.caracteres = a.caracteres && b.caracteres ? a.caracteres + b.caracteres : null; if (b.usar_guardada && !a.usar_guardada) { a.guardada_id = b.guardada_id; a.usar_guardada = true; } G.temas.splice(k + 1, 1); muda(); };
  ACOES['gr-dup'] = v => { const k = +v, a = G.temas[k]; G.temas.splice(k + 1, 0, Object.assign({}, a, { nome: '', cobre: null, guardada_id: null, usar_guardada: false, caracteres: null })); G.ed = k + 1; muda(); const c = document.getElementById('gt-n'); if (c) c.focus(); torrada('Dê o nome da segunda parte e ajuste o que cada uma cobre.'); };
  ACOES['gr-tira'] = v => { const t = G.temas[+v]; if (confirm(`Tirar "${t.nome}" da grade?`)) { G.temas.splice(+v, 1); muda(); } };
  ACOES['gr-mais'] = v => { const k = +v, base = G.temas[k]; G.temas.splice(k + 1, 0, { nome: '', grupo: base.grupo, cobre: null, fonte: null, normas: [], tipo: base.tipo, guardada_id: null, usar_guardada: false, caracteres: null }); G.ed = k + 1; muda(); const c = document.getElementById('gt-n'); if (c) c.focus(); };
  ACOES['gr-ren'] = v => { const u = corridas()[+v], n = prompt('Nome da unidade', u.nome); if (n == null) return; const nome = n.replace(/\s+/g, ' ').trim(); if (nome.length < 2) return; u.ks.forEach(k => { G.temas[k].grupo = nome; }); muda(); };
  // Escolher o tema de uma aula guardada. Tirar a escolha devolve o tema ao que era: só a sugestão da IA continua anotada.
  document.addEventListener('change', e => {
    const id = e.target.dataset && e.target.dataset.gs; if (!id || !gAberta()) return;
    G.temas.forEach(t => { if (t.guardada_id === id && t.usar_guardada) { t.usar_guardada = false; if (!G.sug.has(t)) t.guardada_id = null; } });
    if (e.target.value !== '') { const t = G.temas[+e.target.value]; if (t && !(t.usar_guardada && t.guardada_id !== id)) { t.guardada_id = id; t.usar_guardada = true; } }
    muda();
  });
  async function gSalva() {
    if (G.temas.some(t => !t.nome)) { gErro('Há tema sem nome. Dê um nome ou tire o tema.'); return false; }
    try { await gapi('salvar', { grade_id: G.d.grade.id, temas: G.temas }); G.d.grade.proposta.temas = JSON.parse(JSON.stringify(G.temas)); G.sujo = false; return true; } catch (e) { gErro(e.message); return false; }
  }
  ACOES['gr-salvar'] = async () => { G.ocupado = 'Salvando…'; gDesenha(); const ok = await gSalva(); G.ocupado = ''; gDesenha(); if (ok) torrada('Rascunho salvo.'); };
  ACOES['gr-aprovar'] = async () => {
    const usa = G.temas.filter(t => t.usar_guardada && t.guardada_id).length;
    if (!confirm(`Aprovar a grade de ${G.disc}, com o seu nome? Os ${G.temas.length} temas passam a existir na biblioteca${usa ? ', e ' + plural(usa, 'aula guardada entra', 'aulas guardadas entram') + ' no tema marcado' : ''}. Depois disso, a grade muda um tema de cada vez.`)) return;
    G.ocupado = 'Aprovando…'; gDesenha();
    if (G.sujo && !(await gSalva())) { G.ocupado = ''; gDesenha(); return; }
    try { const r = await gapi('aprovar', { grade_id: G.d.grade.id }); torrada(`Grade aprovada: ${plural(r.temas, 'tema', 'temas')} na biblioteca.`); }
    catch (e) { G.ocupado = ''; gDesenha(); return gErro(e.message); }
    G.ocupado = ''; const disc = G.disc; fechaFolha(); B.temas = {}; await recarregaTudo(); carregaTemas(disc, true);
  };
  ACOES['gr-outra'] = () => { if (!confirm('Pedir outra proposta? O rascunho de agora, com o que você mexeu, é trocado pela proposta nova.')) return; const d = G.d; d.grade = Object.assign({}, d.grade, { proposta: null, situacao: 'rascunho', erro: null }); gRecebe(d); gDesenha(); };
  ACOES['gr-descartar'] = async () => { if (!confirm(`Descartar o rascunho da grade de ${G.disc}? A disciplina volta a ficar sem grade.`)) return; try { await gapi('descartar', { grade_id: G.d.grade.id }); torrada('Rascunho descartado.'); } catch (e) { return gErro(e.message); } fechaFolha(); recarregaTudo(); };

  // ---------- Folha: a aula guardada entra num tema da grade já aprovada
  const U = { g: null, disc: '', temas: null, busca: '', ocupado: false, vista: false };
  const uAberta = () => S.folha && S.folha.tipo === 'guardada';
  const uLivres = () => (U.temas || []).filter(t => !t.aula && !t.preparo);
  function uDesenha() { if (!uAberta()) return; document.getElementById('folha').innerHTML = uHtml(); U.vista = true; }
  function uHtml() {
    const x = U.g, ok = B.g.grades.filter(g => g.situacao === 'aprovada'), q = sem(U.busca.trim()), livres = uLivres(), mostra = q ? livres.filter(t => sem(t.nome + ' ' + (t.cobre || '')).includes(q)) : livres;
    return `<div class="veu" data-ac="fecha"><div class="folha" role="dialog" aria-label="Usar a aula guardada num tema" style="${U.vista ? 'animation:none' : ''}">
      <div class="linha" style="align-items:flex-start"><div><small class="au-r">Aula guardada</small><h2>${esc(x.nome)}</h2></div><button class="botao sec mini" data-ac="fecha">Fechar</button></div>
      <p class="suave">Escolha o tema da grade que esta aula ensina. A aula, os blocos, as perguntas, os cartões e as questões dela passam a ser desse tema, com o nome e o recorte que ele tem na grade. Confira antes se o recorte da aula é o mesmo do tema.</p>
      ${ok.length > 1 ? `<label class="campo">Disciplina<select id="gu-disc">${ok.map(g => `<option ${g.disciplina === U.disc ? 'selected' : ''}>${esc(g.disciplina)}</option>`).join('')}</select></label>` : ''}
      ${!U.temas ? '<p class="espera">Carregando os temas…</p>' : !livres.length ? `<p class="nota ge-av">Todos os temas de ${esc(U.disc)} já têm aula ou aula em preparo.</p>` : `
        ${livres.length > 12 ? `<input class="busca" id="gu-busca" type="search" placeholder="Procurar tema" aria-label="Procurar tema" value="${esc(U.busca)}">` : ''}
        <label class="campo">Tema que recebe a aula<select id="gu-tema" size="${Math.min(10, Math.max(4, mostra.length + 2))}">${unidades(mostra).map(([g, l]) => `<optgroup label="${esc(g)}">${l.map(t => `<option value="${t.id}">${esc(t.nome)}</option>`).join('')}</optgroup>`).join('')}</select></label>
        <small class="suave">${q ? plural(mostra.length, 'tema encontrado', 'temas encontrados') : plural(livres.length, 'tema sem aula', 'temas sem aula')} em ${esc(U.disc)}. Tema que já tem aula não aparece.</small>`}
      <p class="erro-f" id="gu-erro" role="alert"></p>
      <div class="linha"><button class="botao sec mini" data-ac="fecha">Cancelar</button><button class="botao pet" data-ac="gu-ok" ${U.ocupado || !livres.length ? 'disabled' : ''}>${U.ocupado ? 'Colocando…' : 'Usar a aula neste tema'}</button></div></div></div>`;
  }
  async function uCarrega(disc) { U.disc = disc; U.temas = null; U.busca = ''; uDesenha(); try { U.temas = (await gapi('abrir', { disciplina: disc })).temas; } catch (e) { torrada(e.message); U.temas = []; } uDesenha(); }
  ACOES['gu-abrir'] = v => { const x = (B.guard || []).find(g => g.id === v); if (!x) return; U.g = x; U.ocupado = false; U.vista = false; S.folha = { tipo: 'guardada' }; uCarrega(x.disciplina); };
  document.addEventListener('change', e => { if (e.target.id === 'gu-disc' && uAberta()) uCarrega(e.target.value); });
  document.addEventListener('input', e => { if (e.target.id !== 'gu-busca' || !uAberta()) return; U.busca = e.target.value; uDesenha(); const i = document.getElementById('gu-busca'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } });
  ACOES['gu-ok'] = async () => {
    const sel = document.getElementById('gu-tema'), id = sel && sel.value, alvo = (U.temas || []).find(t => t.id === id), erro = t => { const e = document.getElementById('gu-erro'); if (e) e.textContent = t; };
    if (!alvo) return erro('Escolha o tema que recebe a aula.');
    const sit = U.g.aula && U.g.aula.situacao, depois = sit === 'publicada' ? 'Como a aula estava no ar, ela passa a aparecer para os alunos das mentorias que usam esse tema.' : sit ? 'A aula continua em preparo ou em revisão até ser aprovada.' : '';
    if (!confirm(`A aula guardada "${U.g.nome}" passa a ser a aula do tema "${alvo.nome}", em ${U.disc}, com o seu nome. ${depois} Não dá para desfazer por aqui. Confirma?`)) return;
    U.ocupado = true; uDesenha();
    try { await gapi('guardada-usar', { guardada_id: U.g.id, assunto_id: id }); } catch (e) { U.ocupado = false; uDesenha(); return erro(e.message); }
    const disc = U.disc; fechaFolha(); torrada('A aula entrou no tema.'); B.guard = null; B.temas = {}; await recarregaTudo();
    if (B.verGuard && B.g.guardadas) { try { B.guard = (await gapi('guardadas')).guardadas; } catch (e) { B.guard = []; } }
    carregaTemas(disc, true);
  };

  // ---------- Folha: a grade aprovada muda um tema de cada vez
  const T = { modo: '', tema: null, parecidos: null, ocupado: false, vista: false };
  const tAberta = () => S.folha && S.folha.tipo === 'tema-grade';
  const temaPor = id => (B.temas[B.disc] || []).find(t => t.id === id);
  function tDesenha() { if (!tAberta()) return; document.getElementById('folha').innerHTML = tHtml(); T.vista = true; }
  function tHtml() {
    const t = T.tema || {}, us = [...new Set((B.temas[B.disc] || []).map(x => x.grupo).filter(Boolean))], casca2 = (tit, dentro) => `<div class="veu" data-ac="fecha"><div class="folha" role="dialog" aria-label="${esc(tit)}" style="${T.vista ? 'animation:none' : ''}">
      <div class="linha" style="align-items:flex-start"><div><small class="au-r">${esc(B.disc)}</small><h2>${esc(tit)}</h2></div><button class="botao sec mini" data-ac="fecha">Fechar</button></div>${dentro}</div></div>`;
    if (T.modo === 'juntar') {
      const outros = (B.temas[B.disc] || []).filter(x => x.id !== t.id);
      return casca2('Juntar com outro tema', `<p class="suave">Use quando dois temas dizem a mesma coisa. O tema <b>${esc(t.nome)}</b> sai. As linhas de edital, as questões, as perguntas e os cartões dele passam para o tema que fica. Não dá para desfazer.</p>
        <label class="campo">Tema que fica<select id="tg-fica">${unidades(outros).map(([g, l]) => `<optgroup label="${esc(g)}">${l.map(x => `<option value="${x.id}">${esc(x.nome)}${x.aula ? ' (com aula)' : ''}</option>`).join('')}</optgroup>`).join('')}</select></label>
        <p class="erro-f" id="tg-erro" role="alert"></p><div class="linha"><button class="botao sec mini" data-ac="fecha">Cancelar</button><button class="botao pet" data-ac="tg-juntar-ok" ${T.ocupado ? 'disabled' : ''}>Juntar os dois</button></div>`);
    }
    const novo = T.modo === 'novo';
    return casca2(novo ? 'Adicionar tema à grade' : 'Editar o tema', `
      ${novo ? '<p class="suave">Antes de criar, a plataforma procura tema parecido em toda a biblioteca, para o mesmo conteúdo não virar dois temas.</p>' : ''}
      <label class="campo">Nome do tema<input id="tg-n" maxlength="160" value="${esc(t.nome || '')}"></label>
      <label class="campo">Unidade<input id="tg-g" maxlength="120" value="${esc(t.grupo || '')}" list="tg-us"><datalist id="tg-us">${us.map(u => `<option value="${esc(u)}">`).join('')}</datalist></label>
      <label class="campo">O que o tema cobre<textarea id="tg-c" rows="3" maxlength="600">${esc(t.cobre || '')}</textarea></label>
      <label class="campo">Norma e dispositivos (opcional)<input id="tg-f" maxlength="300" value="${esc(t.fonte || '')}" placeholder="Lei nº 8.112/1990, arts. 116 a 142"></label>
      ${T.parecidos ? `<div class="rv-o"><h3>Já existe tema parecido</h3><small>Se for o mesmo conteúdo, não crie: use o tema que já existe.</small>${T.parecidos.map(p => `<p class="rv-a"><b>${esc(p.disciplina)} · ${esc(p.nome)}</b>${p.cobre ? '<br>' + esc(p.cobre) : ''}</p>`).join('')}</div>` : ''}
      <p class="erro-f" id="tg-erro" role="alert"></p>
      <div class="linha"><button class="botao sec mini" data-ac="fecha">Cancelar</button><button class="botao pet" data-ac="tg-salvar" data-v="${T.parecidos ? 'sim' : ''}" ${T.ocupado ? 'disabled' : ''}>${novo ? (T.parecidos ? 'É outro conteúdo: criar o tema' : 'Criar o tema') : 'Salvar'}</button></div>`);
  }
  const tErro = t => { const e = document.getElementById('tg-erro'); if (e) e.textContent = t; };
  const tAbre = (modo, tema) => { T.modo = modo; T.tema = tema; T.parecidos = null; T.conferido = ''; T.ocupado = false; T.vista = false; S.folha = { tipo: 'tema-grade' }; tDesenha(); const c = document.querySelector('#folha input, #folha select'); if (c) c.focus(); };
  ACOES['tg-novo'] = () => tAbre('novo', {});
  ACOES['tg-editar'] = v => { const t = temaPor(v); if (t) tAbre('editar', Object.assign({}, t)); };
  ACOES['tg-juntar'] = v => { const t = temaPor(v); if (t) tAbre('juntar', t); };
  ACOES['tg-salvar'] = async v => {
    const val = id => document.getElementById(id).value.replace(/\s+/g, ' ').trim(), dados = { nome: val('tg-n'), grupo: val('tg-g') || null, cobre: val('tg-c') || null, fonte: val('tg-f') || null };
    if (dados.nome.length < 3) return tErro('O nome do tema precisa de pelo menos 3 letras.');
    Object.assign(T.tema, dados); T.ocupado = true; tDesenha();
    try {
      // O "é outro conteúdo" só vale para o nome que a plataforma já conferiu: se o nome mudou, ela procura parecidos de novo.
      if (T.modo === 'novo') { const r = await gapi('tema-criar', Object.assign({ disciplina: B.disc, confirmo: v === 'sim' && dados.nome === T.conferido }, dados)); if (!r.criado) { T.parecidos = r.parecidos; T.conferido = dados.nome; T.ocupado = false; tDesenha(); return; } torrada('Tema criado na grade.'); }
      else { await gapi('tema-editar', Object.assign({ assunto_id: T.tema.id }, dados)); torrada('Tema salvo.'); }
    } catch (e) { T.ocupado = false; tDesenha(); return tErro(e.message); }
    fechaFolha(); recarregaTudo();
  };
  ACOES['tg-juntar-ok'] = async () => {
    const fica = document.getElementById('tg-fica').value, alvo = temaPor(fica);
    if (!fica || !confirm(`Juntar: "${T.tema.nome}" sai e "${alvo ? alvo.nome : ''}" fica. Confirma?`)) return;
    T.ocupado = true;
    try { const r = await gapi('tema-juntar', { sai: T.tema.id, fica }); torrada(`Temas juntados. ${plural(r.linhas, 'linha de edital passou', 'linhas de edital passaram')} para o tema que ficou.`); } catch (e) { T.ocupado = false; return tErro(e.message); }
    fechaFolha(); recarregaTudo();
  };
  ACOES['tg-excluir'] = async v => { const t = temaPor(v); if (!t || !confirm(`Excluir "${t.nome}" da grade? Só dá para excluir tema vazio.`)) return; try { await gapi('tema-excluir', { assunto_id: v }); torrada('Tema excluído.'); } catch (e) { torrada(e.message); return; } recarregaTudo(); };
  ACOES['tg-mover'] = async (v, b) => { try { await gapi('tema-mover', { assunto_id: v, para: b.dataset.p }); } catch (e) { torrada(e.message); return; } recarregaDisc(); };
  ACOES['tg-conferido'] = async v => { try { await gapi('tema-conferido', { assunto_id: v }); torrada('Tema conferido.'); } catch (e) { torrada(e.message); return; } recarregaTudo(); };
})();
