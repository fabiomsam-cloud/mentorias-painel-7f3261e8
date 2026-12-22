// Painel das mentorias Elite: no painel geral, a lista de mentorias; dentro de uma mentoria, a Visão geral e as Configurações dela.
// Usa as ferramentas de painel.js (api, esc, plural, torrada, render, S, CONFIG, LOCAL, AREAS, TELAS, AO_ENTRAR, ACOES, eu, podeVer).
(function () {
  const G = { d: null, erro: '', ocupado: false };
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

  // ---------- Painel geral: a lista de todas as mentorias. Cada uma é um projeto à parte; abrir leva para o painel dela.
  const L = { ms: null, erro: '', busca: '', filtro: 'ativas', ate: 40, cs: null };
  const FILTROS = [['ativas', 'Ativas', m => m.situacao !== 'arquivada'], ['rascunho', 'Em preparação', m => m.situacao === 'rascunho'], ['publicada', 'Publicadas', m => m.situacao === 'publicada'], ['arquivada', 'Arquivadas', m => m.situacao === 'arquivada']];
  const escreve = () => eu().perfis.some(p => p === 'administrador' || p === 'pedagogico');
  // Em que ponto a mentoria está, para a pessoa saber o que falta sem abrir.
  function ponto(m) {
    if (m.situacao === 'arquivada') return ['Arquivada', ''];
    if (m.situacao === 'publicada') return ['Publicada', 'v'];
    if (!m.tem_edital) return ['Passo 1: enviar o edital', 'l'];
    if (m.a_ler > 0 || !m.assuntos) return ['Passo 1: ler as linhas do edital', 'l'];
    if (m.ligados < m.assuntos) return [`Passo 2: biblioteca, ${m.ligados} de ${m.assuntos}`, 'l'];
    return ['Passos 3 a 5: provas, conteúdo e publicação', 'a'];
  }
  const entrada = m => m.situacao === 'publicada' ? 'geral' : 'criacao';
  async function carregaLista() {
    // Em ordem alfabética: com centenas de mentorias, é a ordem em que se acha uma pelo nome. As abertas por último ficam em atalhos no topo.
    try { L.ms = (await gapi('lista')).mentorias.sort((a, b) => a.nome.localeCompare(b.nome, 'pt')); L.erro = ''; } catch (e) { L.erro = e.message; }
    if (S.area === 'mentorias') render(true);
    if (escreve() && !L.cs) { try { L.cs = (await gapi('carreiras')).carreiras; } catch (e) { L.cs = []; } if (S.area === 'mentorias') render(true); }
  }
  function linhasHtml() {
    const q = sem(L.busca.trim()), f = FILTROS.find(x => x[0] === L.filtro);
    const ms = L.ms.filter(f[2]).filter(m => !q || sem([m.nome, m.orgao, m.cargo, m.banca, m.ano, m.carreiras.join(' ')].join(' ')).includes(q));
    if (!ms.length) return `<p class="suave">${q ? 'Nenhuma mentoria com esse texto.' : L.filtro === 'arquivada' ? 'Nenhuma mentoria arquivada.' : 'Nenhuma mentoria aqui ainda.'}</p>`;
    return `<div class="ml">${ms.slice(0, L.ate).map(m => { const p = ponto(m);
      return `<button data-ac="entrar" data-v="${esc(m.slug)}" data-a="${entrada(m)}"><span class="n"><b>${esc(m.nome)}</b><small>${esc([m.orgao, m.cargo].filter(Boolean).join(' · ') || 'Órgão e cargo vêm do edital')}</small></span>
        <span class="e">${m.tem_edital ? `${esc(m.banca)} · ${esc(m.ano)}` : 'sem edital'}${m.carreiras.length ? `<small>${m.carreiras.map(esc).join(', ')}</small>` : ''}</span>
        <span class="p"><span class="chip ${p[1]}">${esc(p[0])}</span></span>
        <span class="a"><b class="num">${m.alunos}</b><small>${m.alunos === 1 ? 'aluno' : 'alunos'}</small></span></button>`; }).join('')}</div>
      ${ms.length > L.ate ? `<button class="botao sec mini" data-ac="ml-mais">Mostrar mais ${Math.min(40, ms.length - L.ate)} de ${ms.length - L.ate}</button>` : ''}`;
  }
  TELAS.mentorias = function () {
    const topo = `<div class="topo"><div><div class="rot">Painel geral</div><h1>Todas as mentorias</h1><p>Cada mentoria é um projeto à parte. Abra uma para trabalhar nela: o menu passa a ser só dela, e você volta para cá por "Todas as mentorias".</p></div>${escreve() ? '<button class="botao pet" data-ac="cm-nova">Criar mentoria</button>' : ''}</div>`;
    if (L.erro) return topo + `<section class="cartao"><h2>Não deu para carregar as mentorias</h2><p>${esc(L.erro)}</p><div><button class="botao pet" data-ac="mt-recarregar">Tentar de novo</button></div></section>`;
    if (!L.ms) return topo + '<p class="espera">Carregando…</p>';
    const rec = recentes().filter(r => L.ms.some(m => m.slug === r.slug && m.situacao !== 'arquivada')).slice(0, 5);
    return topo + `
      <section class="cartao">
        <div class="linha" style="flex-wrap:wrap;gap:10px"><div class="filtros" role="group" aria-label="Situação">${FILTROS.map(f => `<button data-ac="ml-filtro" data-v="${f[0]}" aria-pressed="${L.filtro === f[0]}">${f[1]} <i class="num">${L.ms.filter(f[2]).length}</i></button>`).join('')}</div>
          <input class="busca" id="ml-busca" type="search" placeholder="Procurar por nome, órgão, cargo ou banca" aria-label="Procurar mentoria" value="${esc(L.busca)}" style="max-width:340px"></div>
        ${rec.length ? `<div class="linha" style="justify-content:flex-start;flex-wrap:wrap;gap:6px"><small class="suave">Abertas por último neste aparelho:</small>${rec.map(r => { const m = L.ms.find(x => x.slug === r.slug); return `<button class="botao sec mini" data-ac="entrar" data-v="${esc(m.slug)}" data-a="${entrada(m)}">${esc(m.nome)}</button>`; }).join('')}</div>` : ''}
        <div id="ml-lista">${linhasHtml()}</div>
      </section>
      ${escreve() ? `<details class="cartao dobra"><summary><b>Carreiras</b><small class="suave">${L.cs ? plural(L.cs.length, 'carreira', 'carreiras') : ''} · direcionam blocos de aula a um grupo de mentorias</small></summary>
        <p class="suave" style="font-size:13.5px">Um bloco sobre a competência da PRF só aparece para as mentorias da carreira PRF. Bloco sem carreira vale para todas. A carreira de cada mentoria é escolhida nas Configurações dela.</p>
        ${(L.cs || []).map(c => `<div class="it" style="grid-template-columns:minmax(0,1fr)"><span class="t">${esc(c.nome)}<small>${plural(c.mentorias, 'mentoria', 'mentorias')} · ${plural(c.blocos, 'bloco direcionado', 'blocos direcionados')}</small></span></div>`).join('')}
        ${adm() ? `<form data-form="carreira-nova" novalidate><div class="linha" style="justify-content:flex-start;gap:8px;margin-top:10px"><input class="busca" name="nome" maxlength="60" placeholder="Nova carreira (ex.: Polícia Civil)" aria-label="Nome da nova carreira" style="max-width:300px"><button class="botao sec mini" type="submit">Criar carreira</button></div><p class="erro-f" data-erro role="alert"></p></form>` : ''}</details>` : ''}`;
  };

  // ---------- Dentro da mentoria: as configurações dela (carreiras e números da casa)
  const A = { m: null, cs: [], erro: '' };
  async function carregaAjustes() {
    try { const r = await gapi('mentoria'); A.m = r.mentorias[0]; A.cs = r.carreiras || []; A.erro = ''; } catch (e) { A.erro = e.message; }
    if (S.area === 'ajustes') render(true);
  }
  TELAS.ajustes = function () {
    const topo = `<div class="topo"><div><div class="rot">Configurações</div><h1>Carreira e números desta mentoria</h1><p>O que vale só para esta mentoria. Mudar aqui não mexe em nenhuma outra.</p></div></div>`;
    if (A.erro) return topo + `<section class="cartao"><h2>Não deu para carregar</h2><p>${esc(A.erro)}</p><div><button class="botao pet" data-ac="aj-recarregar">Tentar de novo</button></div></section>`;
    const m = A.m; if (!m) return topo + '<p class="espera">Carregando…</p>';
    const c = m.casa, f = m.fixos, pode = adm();
    const campo = (k, rot, suf, min, max) => `<label class="campo">${rot}<span class="linha" style="justify-content:flex-start"><input type="number" inputmode="numeric" min="${min}" max="${max}" data-k="${k}" value="${c[k]}" ${pode ? '' : 'disabled'} style="max-width:110px"><small class="suave">${suf}</small></span></label>`;
    return topo + `<section class="cartao"><h2>Carreiras</h2>
      <p class="suave" style="font-size:13.5px">O aluno desta mentoria vê os blocos gerais de cada aula e os blocos direcionados a estas carreiras.</p>
      ${pode ? `<form data-form="carreiras" data-id="${m.id}" novalidate><div class="linha" style="justify-content:flex-start;flex-wrap:wrap;gap:8px 16px">${A.cs.length ? A.cs.map(x => `<label class="marca"><input type="checkbox" value="${x.id}" ${m.carreiras.some(y => y.id === x.id) ? 'checked' : ''}> ${esc(x.nome)}</label>`).join('') : '<small class="suave">Nenhuma carreira criada ainda. Crie no painel geral, em Mentorias.</small>'}</div>
        <div class="linha" style="justify-content:flex-start;margin-top:8px"><button class="botao sec mini" type="submit">Salvar as carreiras</button><small class="suave">Vale na hora para os alunos desta mentoria.</small></div><p class="erro-f" data-erro role="alert"></p></form>`
        : `<div class="linha" style="justify-content:flex-start;flex-wrap:wrap">${m.carreiras.length ? m.carreiras.map(x => `<span class="chip l">${esc(x.nome)}</span>`).join('') : '<small class="suave">Nenhuma: o aluno vê só os blocos gerais.</small>'}</div>`}</section>
      <section class="cartao"><h2>Números da casa nesta mentoria</h2>
      <form data-form="casa" data-id="${m.id}" novalidate><div class="grade4">
        ${campo('meta_exame_pct', 'Meta do exame de faixa', '% de acerto', 50, 100)}${campo('semana_cumprida_pct', 'Semana cumprida', '% da carga do aluno', 50, 100)}${campo('video_concluido_pct', 'Vídeo concluído', '% assistido', 50, 100)}
        ${campo('pausas_por_mes', 'Pausa programada', 'dias por mês', 0, 15)}${campo('dias_atraso_pausa', 'Parcela atrasada pausa o acesso', 'dias de atraso', 1, 30)}${campo('anne_mensagens_dia', 'Mensagens da Anne', 'por aluno, por dia', 1, 1000)}${campo('limite_aparelhos', 'Aparelhos por aluno', 'ao mesmo tempo', 1, 10)}</div>
        <p class="erro-f" data-erro role="alert"></p>
        ${pode ? '<div class="linha" style="justify-content:flex-start;margin-top:8px"><button class="botao" type="submit">Salvar os números</button><small class="suave">Vale na hora para todos os alunos desta mentoria.</small></div>' : '<p class="nota"><b>Mudança.</b> Só o administrador muda estes números, entrando com o próprio login.</p>'}</form>
      <small class="suave">Definidos na criação da mentoria: ${f.perguntas_por_assunto} perguntas por assunto, com ${f.nota_corte_certas} certas para concluir; pacote mínimo de ${f.pacote_min_cartoes} cartões e ${f.pacote_min_questoes} questões; ${f.revisao_itens} itens por revisão; exame de faixa com ${f.exame_itens} itens. Mudar esses exige revisar o conteúdo já aprovado, então não ficam nesta tela.</small></section>`;
  };

  AO_ENTRAR.geral = carregaGeral;
  AO_ENTRAR.mentorias = carregaLista;
  AO_ENTRAR.ajustes = carregaAjustes;
  ACOES['gr-recarregar'] = () => { G.d = null; G.erro = ''; render(); carregaGeral(); };
  ACOES['mt-recarregar'] = () => { L.ms = null; L.erro = ''; render(); carregaLista(); };
  ACOES['aj-recarregar'] = () => { A.m = null; A.erro = ''; render(); carregaAjustes(); };
  ACOES['ml-filtro'] = v => { L.filtro = v; L.ate = 40; render(true); };
  ACOES['ml-mais'] = () => { L.ate += 40; render(true); };
  document.addEventListener('input', e => { if (e.target.id === 'ml-busca') { L.busca = e.target.value; L.ate = 40; const el = document.getElementById('ml-lista'); if (el) el.innerHTML = linhasHtml(); } });
  document.addEventListener('submit', async e => {
    const f = e.target; if (!f.dataset || !['carreiras', 'carreira-nova'].includes(f.dataset.form)) return;
    e.preventDefault(); if (G.ocupado) return;
    const erro = f.querySelector('[data-erro]'); erro.textContent = '';
    G.ocupado = true;
    try {
      if (f.dataset.form === 'carreiras') { const r = await gapi('mentoria-carreiras', { mentoria_id: f.dataset.id, carreiras: [...f.querySelectorAll('input:checked')].map(i => i.value) }); torrada(r.mudou ? 'Carreiras salvas. Já valem para os alunos.' : 'Nada mudou.'); await carregaAjustes(); }
      else { const nome = f.querySelector('input').value.trim(); if (!nome) throw new Error('Escreva o nome da carreira.'); await gapi('carreira-criar', { nome }); torrada('Carreira criada.'); L.cs = null; await carregaLista(); }
    } catch (x) { erro.textContent = x.message; }
    G.ocupado = false;
  });
  document.addEventListener('submit', async e => {
    const f = e.target; if (!f.dataset || f.dataset.form !== 'casa') return;
    e.preventDefault(); if (G.ocupado) return;
    const campos = {}, erro = f.querySelector('[data-erro]');
    for (const i of f.querySelectorAll('input[data-k]')) { const v = Number(i.value); if (!Number.isInteger(v) || v < Number(i.min) || v > Number(i.max)) { erro.textContent = `${i.closest('label').firstChild.textContent.trim()}: número inteiro de ${i.min} a ${i.max}.`; i.focus(); return; } campos[i.dataset.k] = v; }
    G.ocupado = true;
    try { const r = await gapi('numeros-salvar', { mentoria_id: f.dataset.id, campos }); torrada(r.mudou ? 'Números salvos. Já valem para os alunos.' : 'Nada mudou.'); await carregaAjustes(); } catch (x) { erro.textContent = x.message; }
    G.ocupado = false;
  });
})();
