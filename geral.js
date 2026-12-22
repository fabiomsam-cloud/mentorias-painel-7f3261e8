// Painel das mentorias Elite, áreas Visão geral e Mentorias.
// Usa as ferramentas de painel.js (api, esc, plural, torrada, render, S, CONFIG, LOCAL, AREAS, TELAS, AO_ENTRAR, ACOES, eu, podeVer).
(function () {
  const G = { d: null, erro: '', ms: null, cs: [], erroMs: '', ocupado: false };
  // Só no computador de desenvolvimento: ?mentoria=slug abre outra mentoria, para os testes não tocarem na mentoria de verdade.
  const MENT = (LOCAL && new URLSearchParams(location.search).get('mentoria')) || CONFIG.mentoria;
  const gapi = (acao, dados) => api(acao, Object.assign({ mentoria: MENT }, dados || {}), 'geral');
  const SIT = { rascunho: ['Em preparação', 'l'], publicada: ['Publicada', 'v'], arquivada: ['Arquivada', ''] };
  const nomeArea = a => (AREAS.find(x => x[0] === a) || [0, a])[1];
  const adm = () => eu().modo === 'login' && eu().perfis.includes('administrador');

  async function carregaGeral() {
    try { G.d = await gapi('geral'); G.erro = ''; } catch (e) { G.erro = e.message; }
    if (S.area === 'geral') render(true);
  }
  async function carregaMs() {
    try { const r = await gapi('mentorias'); G.ms = r.mentorias; G.cs = r.carreiras || []; G.erroMs = ''; } catch (e) { G.erroMs = e.message; }
    if (S.area === 'mentorias') render(true);
  }

  TELAS.geral = function () {
    const topo = `<div class="topo"><div><div class="rot">Visão geral</div><h1>Como a operação está hoje</h1><p>Os alertas mostram só o que é das suas áreas e levam direto para onde o trabalho é feito.</p></div></div>`;
    if (G.erro) return topo + `<section class="cartao"><h2>Não deu para carregar a visão geral</h2><p>${esc(G.erro)}</p><div><button class="botao pet" data-ac="gr-recarregar">Tentar de novo</button></div></section>`;
    const d = G.d; if (!d) return topo + '<p class="espera">Carregando…</p>';
    const n = d.numeros, al = d.alertas.filter(a => podeVer(a.area)), s = SIT[d.mentoria.situacao] || SIT.rascunho;
    return topo + `
      <section class="cartao"><div class="linha"><h2>${esc(d.mentoria.nome)}</h2><span class="chip ${s[1]}">${s[0]}</span></div>
        <div class="meds"><div class="dest"><b class="num">${n.alunos}</b><span>${n.alunos === 1 ? 'aluno ativo' : 'alunos ativos'}</span></div><div><b class="num">${n.com_rotina} de ${n.alunos}</b><span>montaram a rotina</span></div><div><b class="num">${n.estudaram_7d} de ${n.alunos}</b><span>estudaram nos últimos 7 dias</span></div><div><b class="num">${n.semanas_cumpridas} de ${n.semanas_fechadas}</b><span>semanas de plano cumpridas, das que já fecharam</span></div></div>
        <div class="it"><span class="t">Conteúdo<small>${n.assuntos_no_plano} de ${plural(n.assuntos, 'assunto pronto', 'assuntos prontos')} para o plano, com explicação e pacote aprovados.</small></span></div>
        <div class="it"><span class="t">Exame de faixa<small>${plural(n.fizeram_exame, 'aluno já fez', 'alunos já fizeram')} um exame de faixa.</small></span></div>
        <div class="it"><span class="t">Suporte<small>${plural(n.chamados_mes, 'chamado aberto', 'chamados abertos')} pelos alunos neste mês.</small></span></div></section>
      <section class="cartao"><div class="linha"><h2>O que pede atenção</h2><b class="num">${plural(al.length, 'alerta', 'alertas')}</b></div>
        ${al.length ? al.map(a => `<button class="alerta" data-ac="area" data-v="${a.area}"><b class="num">${a.n.toLocaleString('pt-BR')}</b><span>${esc(a.texto)}</span><span class="chip">${esc(nomeArea(a.area))}</span></button>`).join('') : '<p class="suave">Nada pendente nas suas áreas.</p>'}</section>`;
  };

  function mentoria(m) {
    const n = m.numeros, s = SIT[m.situacao] || SIT.rascunho, c = m.casa, f = m.fixos, pode = adm();
    const ck = !n ? [] : [[n.linhas > 0 && n.linhas_conferidas === n.linhas, `Ficha do edital conferida: ${n.linhas_conferidas} de ${n.linhas} linhas`], [n.provas_conferidas > 0, n.provas_conferidas ? plural(n.provas_conferidas, 'prova da banca conferida', 'provas da banca conferidas') : 'Nenhuma prova da banca conferida'],
      [n.assuntos > 0 && n.assuntos_no_plano === n.assuntos, `Assuntos prontos para o plano: ${n.assuntos_no_plano} de ${n.assuntos}`], [n.ofertas_ativas > 0, n.ofertas_ativas ? 'Oferta da Hubla ligada' : 'Nenhuma oferta da Hubla ligada']];
    const campo = (k, rot, suf, min, max) => `<label class="campo">${rot}<span class="linha" style="justify-content:flex-start"><input type="number" inputmode="numeric" min="${min}" max="${max}" data-k="${k}" value="${c[k]}" ${pode ? '' : 'disabled'} style="max-width:110px"><small class="suave">${suf}</small></span></label>`;
    return `<section class="cartao"><div class="linha"><h2>${esc(m.nome)}</h2><span class="linha"><span class="chip ${s[1]}">${s[0]}</span><button class="botao sec mini" data-ac="cm-abrir" data-v="${m.id}">${m.situacao === 'publicada' ? 'Ver os passos' : 'Continuar a criação'}</button></span></div>
      <small class="suave">${m.tem_edital ? `Edital de ${m.ano} · ${esc(m.banca)}` : 'Ainda sem edital'}${n ? ' · ' + plural(n.alunos, 'aluno ativo', 'alunos ativos') : ''}${m.cargo ? ' · ' + esc(m.cargo) : ''}</small>
      ${ck.length ? `<div class="ck">${ck.map(x => `<div class="${x[0] ? 's' : ''}"><i>${x[0] ? '✓' : ''}</i>${esc(x[1])}</div>`).join('')}</div>` : ''}
      <h3>Carreiras desta mentoria</h3>
      <p class="suave" style="font-size:13.5px">O aluno desta mentoria vê os blocos gerais de cada aula e os blocos direcionados a estas carreiras.</p>
      ${pode ? `<form data-form="carreiras" data-id="${m.id}" novalidate><div class="linha" style="justify-content:flex-start;flex-wrap:wrap;gap:8px 16px">${G.cs.length ? G.cs.map(c => `<label class="marca"><input type="checkbox" value="${c.id}" ${m.carreiras.some(x => x.id === c.id) ? 'checked' : ''}> ${esc(c.nome)}</label>`).join('') : '<small class="suave">Nenhuma carreira criada ainda.</small>'}</div>
        <div class="linha" style="justify-content:flex-start;margin-top:8px"><button class="botao sec mini" type="submit">Salvar as carreiras</button><small class="suave">Vale na hora para os alunos desta mentoria.</small></div><p class="erro-f" data-erro role="alert"></p></form>`
        : `<div class="linha" style="justify-content:flex-start;flex-wrap:wrap">${m.carreiras.length ? m.carreiras.map(c => `<span class="chip l">${esc(c.nome)}</span>`).join('') : '<small class="suave">Nenhuma: o aluno vê só os blocos gerais.</small>'}</div>`}
      <h3>Números da casa nesta mentoria</h3>
      <form data-form="casa" data-id="${m.id}" novalidate><div class="grade4">
        ${campo('meta_exame_pct', 'Meta do exame de faixa', '% de acerto', 50, 100)}${campo('semana_cumprida_pct', 'Semana cumprida', '% da carga do aluno', 50, 100)}${campo('video_concluido_pct', 'Vídeo concluído', '% assistido', 50, 100)}
        ${campo('pausas_por_mes', 'Pausa programada', 'dias por mês', 0, 15)}${campo('dias_atraso_pausa', 'Parcela atrasada pausa o acesso', 'dias de atraso', 1, 30)}${campo('anne_mensagens_dia', 'Mensagens da Anne', 'por aluno, por dia', 1, 1000)}${campo('limite_aparelhos', 'Aparelhos por aluno', 'ao mesmo tempo', 1, 10)}</div>
        <p class="erro-f" data-erro role="alert"></p>
        ${pode ? '<div class="linha" style="justify-content:flex-start;margin-top:8px"><button class="botao" type="submit">Salvar os números</button><small class="suave">Vale na hora para todos os alunos desta mentoria.</small></div>' : '<p class="nota"><b>Mudança.</b> Só o administrador muda estes números, entrando com o próprio login.</p>'}</form>
      <small class="suave">Definidos na criação da mentoria: ${f.perguntas_por_assunto} perguntas por assunto, com ${f.nota_corte_certas} certas para concluir; pacote mínimo de ${f.pacote_min_cartoes} cartões e ${f.pacote_min_questoes} questões; ${f.revisao_itens} itens por revisão; exame de faixa com ${f.exame_itens} itens. Mudar esses exige revisar o conteúdo já aprovado, então não ficam nesta tela.</small></section>`;
  }
  TELAS.mentorias = function () {
    const topo = `<div class="topo"><div><div class="rot">Mentorias</div><h1>O que existe e em que estado</h1><p>Existe um só tipo de mentoria, por aulas em blocos. Toda mentoria nasce do edital.</p></div></div>`;
    if (G.erroMs) return topo + `<section class="cartao"><h2>Não deu para carregar as mentorias</h2><p>${esc(G.erroMs)}</p><div><button class="botao pet" data-ac="mt-recarregar">Tentar de novo</button></div></section>`;
    if (!G.ms) return topo + '<p class="espera">Carregando…</p>';
    const carreiras = `<section class="cartao"><div class="linha"><h2>Carreiras</h2><b class="num">${G.cs.length}</b></div>
      <p class="suave" style="font-size:13.5px">A carreira direciona um bloco de aula a um grupo de mentorias. Exemplo: um bloco sobre a competência da PRF só aparece para as mentorias da carreira PRF. Bloco sem carreira vale para todas.</p>
      ${G.cs.map(c => `<div class="it" style="grid-template-columns:minmax(0,1fr) auto"><span class="t">${esc(c.nome)}<small>${plural(c.mentorias, 'mentoria', 'mentorias')} · ${plural(c.blocos, 'bloco direcionado', 'blocos direcionados')}</small></span></div>`).join('')}
      ${adm() ? `<form data-form="carreira-nova" novalidate><div class="linha" style="justify-content:flex-start;gap:8px;margin-top:10px"><input class="busca" name="nome" maxlength="60" placeholder="Nova carreira (ex.: Polícia Civil)" aria-label="Nome da nova carreira" style="max-width:300px"><button class="botao sec mini" type="submit">Criar carreira</button></div><p class="erro-f" data-erro role="alert"></p></form>` : ''}</section>`;
    const nova = `<section class="cartao"><div class="linha"><span><b>Mentoria nova</b><br><small class="suave">Envie o edital. A plataforma lê, monta a ficha e mostra o que a biblioteca já tem pronto para ela.</small></span><button class="botao pet" data-ac="cm-nova">Criar mentoria</button></div></section>`;
    return topo + nova + G.ms.map(mentoria).join('') + carreiras;
  };

  AO_ENTRAR.geral = carregaGeral;
  AO_ENTRAR.mentorias = carregaMs;
  ACOES['gr-recarregar'] = () => { G.d = null; G.erro = ''; render(); carregaGeral(); };
  ACOES['mt-recarregar'] = () => { G.ms = null; G.erroMs = ''; render(); carregaMs(); };
  document.addEventListener('submit', async e => {
    const f = e.target; if (!f.dataset || !['carreiras', 'carreira-nova'].includes(f.dataset.form)) return;
    e.preventDefault(); if (G.ocupado) return;
    const erro = f.querySelector('[data-erro]'); erro.textContent = '';
    G.ocupado = true;
    try {
      if (f.dataset.form === 'carreiras') { const r = await gapi('mentoria-carreiras', { mentoria_id: f.dataset.id, carreiras: [...f.querySelectorAll('input:checked')].map(i => i.value) }); torrada(r.mudou ? 'Carreiras salvas. Já valem para os alunos.' : 'Nada mudou.'); }
      else { const nome = f.querySelector('input').value.trim(); if (!nome) throw new Error('Escreva o nome da carreira.'); await gapi('carreira-criar', { nome }); torrada('Carreira criada.'); }
      await carregaMs();
    } catch (x) { erro.textContent = x.message; }
    G.ocupado = false;
  });
  document.addEventListener('submit', async e => {
    const f = e.target; if (!f.dataset || f.dataset.form !== 'casa') return;
    e.preventDefault(); if (G.ocupado) return;
    const campos = {}, erro = f.querySelector('[data-erro]');
    for (const i of f.querySelectorAll('input[data-k]')) { const v = Number(i.value); if (!Number.isInteger(v) || v < Number(i.min) || v > Number(i.max)) { erro.textContent = `${i.closest('label').firstChild.textContent.trim()}: número inteiro de ${i.min} a ${i.max}.`; i.focus(); return; } campos[i.dataset.k] = v; }
    G.ocupado = true;
    try { const r = await gapi('numeros-salvar', { mentoria_id: f.dataset.id, campos }); torrada(r.mudou ? 'Números salvos. Já valem para os alunos.' : 'Nada mudou.'); await carregaMs(); } catch (x) { erro.textContent = x.message; }
    G.ocupado = false;
  });
})();
