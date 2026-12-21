// Painel das mentorias Elite, área Simulados: as três medidas do aluno (diagnóstico, exame de faixa e simuladão da turma).
// Administrador e pedagógico. Usa as ferramentas de painel.js (api, esc, plural, quando, torrada, render, S, TELAS, AO_ENTRAR, ACOES, CURTO).
(function () {
  const M = { r: null, erro: '', det: null, aberto: null, registro: [], ocupado: false, novo: false, detErro: '' };
  // Só no computador de desenvolvimento: ?mentoria=slug abre outra mentoria, para os testes não tocarem na mentoria de verdade.
  const MENT = (LOCAL && new URLSearchParams(location.search).get('mentoria')) || CONFIG.mentoria;
  const sapi = (acao, dados) => api(acao, Object.assign({ mentoria: MENT }, dados || {}), 'simulados');
  const redesenha = () => { if (S.area === 'simulados') render(true); };
  const ESTADO = { rascunho: ['', 'Rascunho'], publicado: ['v', 'Publicado'], arquivado: ['', 'Arquivado'], marcado: ['a', 'Marcado'], aberto: ['v', 'Aberto'], encerrado: ['p', 'Encerrado'] };
  const chip = e => `<span class="chip ${ESTADO[e][0]}">${ESTADO[e][1]}</span>`;
  const TIPO = { diagnostico: 'Diagnóstico', simuladao: 'Simuladão da turma', exame_faixa: 'Exame de faixa' };
  const curto = n => CURTO[n] || n;
  const tempo = seg => { const m = Math.round((seg || 0) / 60); return m < 60 ? m + ' min' : Math.floor(m / 60) + 'h' + String(m % 60).padStart(2, '0'); };
  const val = id => { const e = document.getElementById(id); return e ? e.value.trim() : ''; };
  const numero = id => { const v = val(id); return v === '' ? null : Number(v); };

  async function carrega() {
    try { M.r = await sapi('resumo'); M.erro = ''; } catch (e) { M.erro = e.message; }
    sapi('registro').then(r => { M.registro = r.registro; redesenha(); }, () => {});
    if (M.aberto) await abre(M.aberto, true);
    redesenha();
  }
  async function abre(id, calado) {
    M.aberto = id; M.detErro = '';
    if (!calado) { M.det = null; redesenha(); }
    try { M.det = await sapi('detalhe', { id }); } catch (e) { M.detErro = e.message; M.det = null; }
    if (!calado) { redesenha(); const el = document.getElementById('sim-det'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }
  async function faz(acao, dados, msg) {
    if (M.ocupado) return null; M.ocupado = true; let r = null;
    try { r = await sapi(acao, dados); if (msg) torrada(typeof msg === 'function' ? msg(r) : msg); } catch (e) { torrada(e.message); }
    M.ocupado = false; await carrega(); return r;
  }

  function cartaoDiag(r) {
    const pub = r.diagnosticos.find(x => x.situacao === 'publicado'), ras = r.diagnosticos.find(x => x.situacao === 'rascunho'), d = pub || ras;
    return `<section class="cartao"><div class="linha"><h2>Diagnóstico</h2>${pub ? '<span class="chip v">Aplicado</span>' : ras ? '<span class="chip">Em rascunho</span>' : '<span class="chip">Não montado</span>'}</div>
      <p class="suave">Edital inteiro, curto, no primeiro dia.</p>
      <div class="meds dois-m"><div><b class="num">${pub ? pub.fizeram : 0}</b><span>${pub && pub.fizeram === 1 ? 'aluno fez' : 'alunos fizeram'}</span></div><div><b class="num">${pub && pub.media_pct !== null ? pub.media_pct + '%' : 'sem dado'}</b><span>de acerto médio</span></div></div>
      <small class="suave">É o ponto de partida de cada aluno e define o ponto fraco que ganha reforço no ciclo.</small>
      <div>${d ? `<button class="botao sec mini" data-ac="sim-abre" data-v="${d.id}">Abrir</button>` : '<button class="botao pet mini" data-ac="sim-criar" data-v="diagnostico">Montar o diagnóstico</button>'}${pub && !ras ? ' <button class="botao sec mini" data-ac="sim-criar" data-v="diagnostico">Montar outro</button>' : ''}</div></section>`;
  }
  function cartaoExame(r) {
    const g = r.regras;
    return `<section class="cartao"><div class="linha"><h2>Exame de faixa</h2><span class="chip v">Abre sozinho</span></div>
      <p class="suave">Só o que o aluno já estudou. Meta de ${g.meta_exame_pct}% de acerto.</p>
      <div>${r.exames.map(x => `<div class="it" style="grid-template-columns:1fr auto"><span class="t">Faixa ${x.faixa}<small>abre com ${x.limiar}% do edital coberto, pelo peso</small></span><span class="num">${x.fizeram} ${x.fizeram === 1 ? 'fez' : 'fizeram'} · ${x.passaram} ${x.passaram === 1 ? 'passou' : 'passaram'}</span></div>`).join('')}</div>
      <small class="suave">A prova é sorteada para cada aluno, do acervo conferido, na proporção das disciplinas. Quem não passa tenta de novo no dia seguinte. A faixa preta sai no simuladão, para quem cobriu o edital inteiro.</small>
      <form id="f-sim-regras" novalidate><div class="grade4"><label class="campo">Meta de acerto (%)<input id="sim-meta" type="number" min="1" max="100" value="${g.meta_exame_pct}"></label><label class="campo">Itens do exame<input id="sim-itens" type="number" min="10" max="120" value="${g.exame_itens}"></label></div>
        <div class="linha" style="margin-top:8px"><small class="suave">Vale para os próximos exames.</small><button class="botao sec mini" type="submit">Salvar as regras</button></div></form></section>`;
  }
  function cartaoSimuladao(r) {
    const vivos = r.simuladoes.filter(x => x.situacao === 'publicado'), prox = vivos.find(x => x.estado === 'aberto') || vivos.find(x => x.estado === 'marcado'), ult = vivos.find(x => x.estado === 'encerrado');
    return `<section class="cartao"><div class="linha"><h2>Simuladão da turma</h2>${prox ? chip(prox.estado) : '<span class="chip">A marcar</span>'}</div>
      <p class="suave">Prova inteira, com data única para todos. É a única medida que tem ranking, e o resultado sai separado em "já estudou" e "ainda não viu".</p>
      ${prox ? `<div class="nota"><b>${esc(prox.nome)}</b>: ${prox.estado === 'aberto' ? 'aberto até ' + quando(prox.fecha_em) : 'abre em ' + quando(prox.abre_em)} · ${plural(prox.itens, 'item', 'itens')}</div>` : '<small class="suave">A data é lançada pelo pedagógico.</small>'}
      ${ult ? `<div class="meds dois-m"><div><b class="num">${ult.fizeram}</b><span>fizeram o último</span></div><div><b class="num">${ult.media_pct !== null ? ult.media_pct + '%' : 'sem dado'}</b><span>de acerto médio</span></div></div>` : ''}
      <div><button class="botao pet mini" data-ac="sim-criar" data-v="simuladao">Montar simuladão</button></div></section>`;
  }
  function listaHtml(r) {
    const l = r.diagnosticos.concat(r.simuladoes);
    if (!l.length) return '<p class="suave">Nenhum simulado montado ainda.</p>';
    return l.map(x => `<div class="it" style="grid-template-columns:minmax(0,1.6fr) minmax(0,1fr) auto"><span class="t">${esc(x.nome)} ${chip(x.estado)}<small>${TIPO[x.tipo]} · ${plural(x.itens, 'item', 'itens')}${x.duracao_min ? ' · ' + tempo(x.duracao_min * 60) : ''}</small></span>
      <span><small class="suave">${x.tipo === 'simuladao' ? (x.abre_em ? 'Abre ' + quando(x.abre_em) + (x.fecha_em ? ' · fecha ' + quando(x.fecha_em) : '') : 'Sem data marcada') : ''}${x.fizeram ? (x.tipo === 'simuladao' ? '<br>' : '') + plural(x.fizeram, 'aluno fez', 'alunos fizeram') + (x.media_pct !== null ? ' · média de ' + x.media_pct + '%' : '') : ''}</small></span>
      <span class="ac"><button class="botao sec mini" data-ac="sim-abre" data-v="${x.id}" ${M.aberto === x.id ? 'aria-pressed="true"' : ''}>Abrir</button></span></div>`).join('');
  }
  function montarHtml(r, s) {
    const tem = r.disciplinas.reduce((a, d) => a + d.questoes, 0);
    return `<div class="nota"><b>Montar a prova.</b> Só entram questões conferidas e já ligadas a um assunto do edital. Hoje há ${plural(tem, 'questão pronta', 'questões prontas')} no acervo. Montar de novo troca a prova inteira.</div>
      <div class="duas">
        <form id="f-sim-prova" novalidate><label class="campo">De uma prova real, inteira<select id="sim-prova">${r.provas.length ? r.provas.map(p => `<option value="${p.id}">${esc(p.nome)} · ${p.prontas} de ${p.conferidas} prontas</option>`).join('') : '<option value="">Nenhuma prova conferida</option>'}</select></label>
          <div style="margin-top:8px"><button class="botao sec mini" type="submit" ${r.provas.length ? '' : 'disabled'}>Usar esta prova</button></div></form>
        <form id="f-sim-sorteio" novalidate><label class="campo">Sorteio do acervo, na proporção das disciplinas<input id="sim-n" type="number" min="5" max="200" value="${s.tipo === 'diagnostico' ? 30 : 120}" aria-label="Quantidade de itens"></label>
          <div style="margin-top:8px"><button class="botao sec mini" type="submit" ${tem ? '' : 'disabled'}>Sortear os itens</button></div></form>
      </div>
      <small class="suave">Prontas por disciplina: ${r.disciplinas.map(d => esc(curto(d.nome)) + ' ' + d.questoes).join(' · ')}.</small>`;
  }
  function detalheHtml(r) {
    if (!M.aberto) return '';
    if (M.detErro) return `<section class="cartao" id="sim-det"><h2>Não deu para abrir o simulado</h2><p>${esc(M.detErro)}</p></section>`;
    if (!M.det) return '<section class="cartao" id="sim-det"><p class="espera">Abrindo o simulado…</p></section>';
    const d = M.det, s = d.simulado, ras = s.situacao === 'rascunho', sd = s.tipo === 'simuladao', usado = d.resultados.length + s.em_andamento > 0;
    const media = d.resultados.length ? Math.round(d.resultados.reduce((a, x) => a + x.pct, 0) / d.resultados.length) : null;
    return `<section class="cartao" id="sim-det"><div class="linha"><h2>${esc(s.nome)} ${chip(s.estado)}</h2><button class="sair" data-ac="sim-fecha">fechar</button></div>
      <form id="f-sim-dados" novalidate><div class="grade4">
        <label class="campo">Nome<input id="sim-nome" maxlength="160" value="${esc(s.nome)}"></label>
        <label class="campo">Tempo de prova (min)<input id="sim-tempo" type="number" min="5" max="600" value="${s.duracao_min ?? ''}" ${usado ? 'disabled' : ''}></label>
        ${sd ? `<label class="campo">Pausa (min, 0 = sem pausa)<input id="sim-pausa" type="number" min="0" max="60" value="${s.pausa_min}" ${usado ? 'disabled' : ''}></label>
        <label class="campo">Meta de acerto (%)<input id="sim-metap" type="number" min="1" max="100" value="${s.meta_pct ?? ''}" placeholder="${r.regras.meta_exame_pct}"></label>
        <label class="campo">Abre em (horário de Brasília)<input id="sim-abre" type="datetime-local" value="${s.abre_local || ''}"></label>
        <label class="campo">Fecha em (horário de Brasília)<input id="sim-fecha" type="datetime-local" value="${s.fecha_local || ''}"></label>` : ''}</div>
        <p class="erro-f" id="sim-erro" role="alert"></p>
        <div class="linha" style="margin-top:8px"><small class="suave">${sd ? 'O ranking final e o gabarito comentado saem quando a prova fecha. ' : 'No diagnóstico não há relógio: o tempo é só a previsão mostrada ao aluno. '}${usado ? 'Já tem aluno nesta prova: o tempo não muda mais.' : ''}</small><button class="botao pet mini" type="submit">Salvar</button></div></form>
      ${ras ? montarHtml(r, s) : ''}
      <div class="linha" style="justify-content:flex-start">
        ${ras ? `<button class="botao mini" data-ac="sim-sit" data-v="publicado">Publicar</button>` : ''}
        ${s.situacao === 'publicado' && !usado ? `<button class="botao sec mini" data-ac="sim-sit" data-v="rascunho">Voltar para rascunho</button>` : ''}
        ${s.situacao !== 'arquivado' ? `<button class="botao sec mini" data-ac="sim-sit" data-v="arquivado">Arquivar</button>` : `<button class="botao sec mini" data-ac="sim-sit" data-v="rascunho" ${usado ? 'disabled' : ''}>Tirar do arquivo</button>`}
        <small class="suave">${ras ? (sd ? 'Para publicar: prova montada, tempo e janela marcados.' : 'Para publicar: prova montada. O diagnóstico anterior sai do ar.') : s.situacao === 'publicado' ? (sd ? 'Publicado: os alunos veem a data no aplicativo.' : 'Publicado: é o diagnóstico de quem entra agora.') : 'Arquivado: os alunos não veem mais.'}</small></div>
      ${d.resultados.length || s.em_andamento ? `<h2>Resultado</h2>
        <div class="meds tres-m"><div><b class="num">${d.resultados.length}</b><span>${d.resultados.length === 1 ? 'aluno entregou' : 'alunos entregaram'}</span></div><div><b class="num">${media === null ? 'sem dado' : media + '%'}</b><span>de acerto médio</span></div><div><b class="num">${s.em_andamento}</b><span>com a prova aberta agora</span></div></div>
        ${d.por_disciplina.length ? `<div>${d.por_disciplina.map(x => `<div class="it" style="grid-template-columns:minmax(0,1fr) 120px 48px"><span>${esc(x.nome)}</span><span class="trilho"><b style="width:${x.pct}%"></b></span><b class="num">${x.pct}%</b></div>`).join('')}</div>` : ''}
        ${d.resultados.length ? `<div style="overflow-x:auto"><table><thead><tr><th>${sd ? 'Posição' : 'Nº'}</th><th>Aluno</th><th class="c">Acerto</th>${d.desconta ? '<th class="c">Líquida</th>' : ''}${sd ? '<th class="c">Já estudou</th>' : ''}<th class="c">Tempo</th><th class="c">Modo</th></tr></thead><tbody>
          ${d.resultados.map((x, k) => `<tr><td class="num">${k + 1}</td><td><b>${esc(x.nome)}</b></td><td class="c num">${x.pct}% <small class="suave">(${x.acertos} de ${x.itens})</small></td>${d.desconta ? `<td class="c num">${x.erros === null ? 'sem dado' : x.acertos - x.erros}</td>` : ''}${sd ? `<td class="c num">${x.itens_estudado ? Math.round(x.acertos_estudado / x.itens_estudado * 100) + '% de ' + x.itens_estudado : 'nada'}</td>` : ''}<td class="c num">${x.segundos ? tempo(x.segundos) : 'sem relógio'}</td><td class="c">${x.modo === 'papel' ? 'Papel' : 'Tela'}</td></tr>`).join('')}</tbody></table></div>
          <small class="suave">Aqui a equipe vê o nome inteiro. No aplicativo, o ranking mostra o primeiro nome e a inicial, e o aluno pode ocultar o nome.</small>` : ''}` : ''}
      <h2>Prova: ${plural(d.questoes.length, 'item', 'itens')}</h2>
      ${d.questoes.length ? `<div>${d.questoes.map(q => `<div class="it" style="grid-template-columns:34px minmax(0,1fr) auto"><b class="num">${q.ordem}</b><span class="t" style="font-weight:500">${esc(q.enunciado)}${q.enunciado.length >= 220 ? '…' : ''}<small>${esc(curto(q.disciplina))} · ${esc(q.assunto)} · ${q.prova ? esc(q.prova) : 'inédita'} · gabarito ${esc(q.gabarito)}</small></span>
        <span class="ac">${ras ? `<button class="botao sec mini" data-ac="sim-tira" data-v="${q.id}">Tirar</button>` : ''}</span></div>`).join('')}</div>` : '<p class="suave">A prova ainda não foi montada.</p>'}</section>`;
  }
  function erradosHtml(r) {
    if (!r.errados.length) return '<p class="suave">Aparece quando os primeiros alunos fizerem o diagnóstico.</p>';
    return r.errados.map(x => `<div class="it" style="grid-template-columns:minmax(0,1fr) auto auto"><span class="t">${esc(x.nome)}<small>${esc(curto(x.disciplina))} · ${plural(x.itens, 'resposta', 'respostas')}</small></span><b class="num">${x.erro_pct}% de erro</b>
      <span class="chip ${x.tem_video && x.tem_perguntas ? 'v' : x.tem_video || x.tem_perguntas ? 'l' : 'e'}">${x.tem_video && x.tem_perguntas ? 'Tem aula e perguntas' : x.tem_video ? 'Faltam as perguntas' : x.tem_perguntas ? 'Falta a aula' : 'Descoberto'}</span></div>`).join('');
  }
  function registroHtml() {
    if (!M.registro.length) return '<p class="suave">Nenhuma ação nesta área ainda.</p>';
    return `<div class="reg">${M.registro.map(x => { const d = x.depois || {}; return `<div>${esc(x.acao.charAt(0).toUpperCase() + x.acao.slice(1))}${d.nome ? ': ' + esc(d.nome) : d.itens ? ': ' + plural(d.itens, 'item', 'itens') : d.meta_exame_pct ? `: meta de ${d.meta_exame_pct}%, ${d.exame_itens} itens` : ''}<small>${esc(quando(x.criado_em))} · ${esc(String(x.autor).replace('chave:', 'chave da equipe, '))}</small></div>`; }).join('')}</div>`;
  }

  TELAS.simulados = function () {
    const r = M.r, f = r && r.mentoria;
    const topo = `<div class="topo"><div><div class="rot">Simulados</div><h1>As três medidas do aluno</h1><p>Sempre no formato da banca.${f ? ` ${esc(f.banca)}: ${f.formato === 'certo_errado' ? 'itens de certo ou errado' : 'questões de múltipla escolha'}${f.desconta ? ', e item errado desconta um certo' : ''}.` : ''}</p></div></div>`;
    if (M.erro) return topo + `<section class="cartao"><h2>Não deu para carregar os simulados</h2><p>${esc(M.erro)}</p><div><button class="botao pet" data-ac="sim-recarregar">Tentar de novo</button></div></section>`;
    if (!r) return topo + '<p class="espera">Carregando os simulados…</p>';
    return topo + `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px;align-items:start">${cartaoDiag(r)}${cartaoExame(r)}${cartaoSimuladao(r)}</div>
      <section class="cartao"><div class="linha"><h2>Simulados montados</h2><small class="suave">${plural(r.mentoria.alunos, 'aluno ativo', 'alunos ativos')} na mentoria</small></div><div>${listaHtml(r)}</div></section>
      ${detalheHtml(r)}
      <section class="cartao"><div class="linha"><h2>Assuntos mais errados no diagnóstico</h2><small class="suave">Onde a turma chega mais fraca, e o que cada assunto já tem.</small></div><div>${erradosHtml(r)}</div></section>
      <section class="cartao"><div class="linha"><h2>Últimas ações nesta área</h2><small class="suave">Montagem, publicação e regras ficam registradas.</small></div>${registroHtml()}</section>`;
  };

  AO_ENTRAR.simulados = carrega;
  ACOES['sim-recarregar'] = () => { M.r = null; M.erro = ''; render(); carrega(); };
  ACOES['sim-abre'] = v => abre(v);
  ACOES['sim-fecha'] = () => { M.aberto = null; M.det = null; redesenha(); };
  ACOES['sim-criar'] = async v => {
    if (M.ocupado) return; M.ocupado = true;
    try { const r = await sapi('criar', { tipo: v }); M.ocupado = false; torrada('Rascunho criado. Monte a prova e publique.'); M.aberto = r.id; await carrega(); const el = document.getElementById('sim-det'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    catch (e) { M.ocupado = false; torrada(e.message); }
  };
  ACOES['sim-sit'] = v => {
    const s = M.det && M.det.simulado; if (!s) return;
    if (v === 'arquivado' && !confirm(`Arquivar "${s.nome}"? Os alunos deixam de ver este simulado.`)) return;
    if (v === 'publicado' && !confirm(s.tipo === 'simuladao' ? `Publicar "${s.nome}"? Os alunos passam a ver a data no aplicativo.` : `Publicar "${s.nome}"? Ele passa a ser o diagnóstico de quem entrar, e o anterior sai do ar.`)) return;
    faz('situacao', { id: s.id, para: v }, v === 'publicado' ? 'Publicado.' : v === 'arquivado' ? 'Arquivado.' : 'Voltou para rascunho.');
  };
  ACOES['sim-tira'] = v => faz('tirar-questao', { id: M.aberto, questao_id: v }, 'Questão tirada da prova.');
  document.addEventListener('submit', e => {
    const id = e.target.id;
    if (!['f-sim-regras', 'f-sim-dados', 'f-sim-prova', 'f-sim-sorteio'].includes(id)) return;
    e.preventDefault();
    if (id === 'f-sim-regras') faz('regras', { meta_exame_pct: numero('sim-meta'), exame_itens: numero('sim-itens') }, 'Regras do exame salvas.');
    else if (id === 'f-sim-dados') {
      const sd = M.det.simulado.tipo === 'simuladao';
      faz('salvar', { id: M.aberto, nome: val('sim-nome'), duracao_min: numero('sim-tempo'), pausa_min: sd ? (numero('sim-pausa') ?? 0) : 0, meta_pct: sd ? numero('sim-metap') : null,
        abre_em: sd ? val('sim-abre') || null : null, fecha_em: sd ? val('sim-fecha') || null : null }, 'Simulado salvo.');
    } else if (id === 'f-sim-prova') faz('montar', { id: M.aberto, fonte: 'prova', prova_id: val('sim-prova') }, r => `Prova montada com ${plural(r.itens, 'item', 'itens')}.${r.ficaram_de_fora ? ' ' + plural(r.ficaram_de_fora, 'questão ficou', 'questões ficaram') + ' de fora, por não estar conferida ou ligada a um assunto.' : ''}`);
    else faz('montar', { id: M.aberto, fonte: 'sorteio', itens: numero('sim-n') }, r => `Prova montada com ${plural(r.itens, 'item', 'itens')}.${r.ficaram_de_fora ? ' Faltaram ' + r.ficaram_de_fora + ' para o pedido: o acervo conferido ainda não tem tanto.' : ''}`);
  });
})();
