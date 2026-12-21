// Painel das mentorias Elite, área Anne: o uso da mentora de IA no mês, as perguntas que ela não achou no material e os chamados de suporte.
// Usa as ferramentas de painel.js (api, esc, plural, quando, torrada, render, S, CONFIG, LOCAL, TELAS, AO_ENTRAR, ACOES, SELOS, eu).
(function () {
  const N = { d: null, erro: '', aberta: null, ocupado: false };
  // Só no computador de desenvolvimento: ?mentoria=slug abre outra mentoria, para os testes não tocarem na mentoria de verdade.
  const MENT = (LOCAL && new URLSearchParams(location.search).get('mentoria')) || CONFIG.mentoria;
  const napi = (acao, dados) => api(acao, Object.assign({ mentoria: MENT }, dados || {}), 'anne');
  const redesenha = () => { if (S.area === 'anne') render(true); };
  const comLogin = () => eu().modo === 'login';
  const TIPO = { conta: 'Conta', pagamento: 'Pagamento', acesso: 'Acesso', outro: 'Outro' };
  const SIT = { aberto: ['Aberto', 'l'], em_atendimento: ['Em atendimento', 'a'], resolvido: ['Resolvido', 'v'] };
  const reais = v => 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const mil = n => n >= 1e6 ? (n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi' : n >= 1e3 ? Math.round(n / 1e3) + ' mil' : String(n);

  async function carrega() {
    try { N.d = await napi('painel'); N.erro = ''; } catch (e) { N.erro = e.message; }
    redesenha(); render(true);
  }
  async function faz(acao, dados, msg) {
    if (N.ocupado) return; N.ocupado = true;
    try { await napi(acao, dados); torrada(msg); N.aberta = null; await carrega(); } catch (e) { torrada(e.message); }
    N.ocupado = false;
  }

  function pergunta(x) {
    const ab = x.situacao === 'aberta', ed = N.aberta === x.id;
    const onde = x.assunto ? `${esc(CURTO[x.disciplina] || x.disciplina)} · ${esc(x.assunto)}${x.bloco_ordem ? ' · bloco ' + x.bloco_ordem : ''}` : 'Assunto não identificado';
    return `<div class="sub"><b>${esc(x.pergunta)}</b><br><small class="suave">${onde} · ${esc(x.aluno)} · ${esc(quando(x.criado_em))}</small>
      <span class="linha" style="justify-content:flex-start;margin-top:6px;flex-wrap:wrap">
        <span class="chip ${ab ? 'l' : x.situacao === 'respondida' ? 'v' : ''}">${ab ? 'Esperando o revisor' : x.situacao === 'respondida' ? 'Respondida' : 'Encerrada sem resposta'}</span>
        <span class="chip">${x.tem_aula ? 'A aula do assunto não traz este ponto' : 'O assunto ainda não tem aula'}</span>
        ${ab && comLogin() && !ed ? `<button class="botao pet mini" data-ac="an-abre" data-v="${x.id}">Responder</button><button class="sair" data-ac="an-dispensa" data-v="${x.id}">encerrar sem resposta</button>` : ''}
        ${!ab && x.por ? `<small class="suave">por ${esc(x.por)}</small>` : ''}</span>
      ${ed ? `<label class="campo" style="margin-top:8px">Resposta para o aluno<textarea id="an-resp" rows="4" maxlength="2000" placeholder="A resposta aparece na conversa do aluno com a Anne, com a marca de professor revisor."></textarea></label><p class="erro-f" id="an-erro" role="alert"></p>
        <span class="linha" style="justify-content:flex-start;margin-top:6px"><button class="botao pet mini" data-ac="an-envia" data-v="${x.id}">Enviar a resposta</button><button class="botao sec mini" data-ac="an-desiste">Cancelar</button></span>` : ''}
      ${x.resposta ? `<div class="it"><span class="para"><small>Resposta enviada</small><br>${esc(x.resposta)}</span></div>` : ''}</div>`;
  }
  function chamado(c) {
    const s = SIT[c.situacao];
    const prox = c.situacao === 'aberto' ? [['em_atendimento', 'Peguei este chamado'], ['resolvido', 'Resolvido']] : c.situacao === 'em_atendimento' ? [['resolvido', 'Resolvido'], ['aberto', 'Devolver para a fila']] : [['aberto', 'Reabrir']];
    return `<div class="sub"><b>${esc(c.resumo)}</b><br><small class="suave">${esc(TIPO[c.tipo] || c.tipo)} · ${esc(c.aluno)} · ${esc(quando(c.criado_em))}</small>
      <div class="it"><span class="para"><small>O que o aluno escreveu</small><br>${esc(c.texto).replace(/\n/g, '<br>')}</span></div>
      <small class="suave">Contato: ${esc(c.email || 'sem e-mail')}${c.whatsapp ? ' · WhatsApp ' + esc(c.whatsapp) : ''}</small>
      <span class="linha" style="justify-content:flex-start;margin-top:6px;flex-wrap:wrap"><span class="chip ${s[1]}">${s[0]}</span>${c.responsavel ? `<small class="suave">com ${esc(c.responsavel)}</small>` : ''}
        ${comLogin() ? prox.map((p, i) => `<button class="botao ${i ? 'sec' : 'pet'} mini" data-ac="an-chamado" data-v="${c.id},${p[0]}">${p[1]}</button>`).join('') : ''}</span>
      ${c.observacao ? `<small class="suave">Observação: ${esc(c.observacao)}</small>` : ''}</div>`;
  }

  TELAS.anne = function () {
    const topo = `<div class="topo"><div><div class="rot">Anne</div><h1>O uso da mentora e o que ficou sem resposta</h1><p>A Anne responde a matéria só com o material das aulas publicadas e diz de onde tirou. O que não está no material vem para o professor revisor, e a resposta dele volta para a conversa do aluno. Conta, pagamento e acesso viram chamado.</p></div></div>`;
    if (N.erro) return topo + `<section class="cartao"><h2>Não deu para carregar a área</h2><p>${esc(N.erro)}</p><div><button class="botao pet" data-ac="an-recarregar">Tentar de novo</button></div></section>`;
    const d = N.d; if (!d) return topo + '<p class="espera">Carregando a área…</p>';
    const e = d.estado, m = d.mes, av = d.avisos, ps = d.perguntas, cs = d.chamados;
    const abertas = ps ? ps.filter(x => x.situacao === 'aberta') : [], tratadas = ps ? ps.filter(x => x.situacao !== 'aberta') : [];
    const cab = cs ? cs.filter(c => c.situacao !== 'resolvido') : [], cres = cs ? cs.filter(c => c.situacao === 'resolvido') : [];
    const estado = e.simulada ? '<div class="nota" style="border-left-color:var(--laranja)"><b>Modo simulado.</b> Nesta mentoria a Anne devolve respostas de teste, sem chamar o modelo.</div>'
      : e.ligada ? `<div class="nota" style="border-left-color:var(--certo)"><b>Anne ligada.</b> Modelo ${esc(e.modelo)}, ${e.limite} mensagens por aluno por dia. Suporte não conta no limite.</div>`
      : '<div class="nota" style="border-left-color:var(--laranja)"><b>Anne desligada.</b> Falta a chave da OpenAI nos segredos do projeto. Enquanto ela não entra, o botão da Anne não aparece para o aluno. Os avisos e a leitura da semana funcionam sem a chave.</div>';
    return topo + `
      ${m ? `<section class="cartao"><div class="meds"><div class="dest"><b class="num">${m.custo_por_aluno === null ? '—' : reais(m.custo_por_aluno)}</b><span>de custo por aluno que usou, no mês</span></div><div><b class="num">${m.mensagens}</b><span>${m.mensagens === 1 ? 'mensagem respondida' : 'mensagens respondidas'} no mês, de ${plural(m.alunos, 'aluno', 'alunos')}</span></div><div class="${abertas.length ? 'al' : ''}"><b class="num">${abertas.length}</b><span>${abertas.length === 1 ? 'pergunta esperando' : 'perguntas esperando'} o revisor</span></div><div><b class="num">${m.no_limite}</b><span>${m.no_limite === 1 ? 'vez em que um aluno chegou' : 'vezes em que um aluno chegou'} ao limite do dia</span></div></div>
        ${estado}
        <small class="suave">${m.custo === null ? `O modelo leu ${mil(m.tokens_entrada)} e escreveu ${mil(m.tokens_saida)} unidades de texto no mês. O valor em reais aparece quando o preço do modelo for informado.` : `Custo do mês: ${reais(m.custo)}, calculado pelo que o modelo leu (${mil(m.tokens_entrada)}) e escreveu (${mil(m.tokens_saida)}).`}</small></section>` : `<section class="cartao">${estado}</section>`}
      ${ps ? `<section class="cartao"><div class="linha"><h2>Perguntas que ela não soube responder</h2><b class="num">${plural(abertas.length, 'aberta', 'abertas')}</b></div>
        ${abertas.length ? abertas.map(pergunta).join('') : '<p class="suave">Nenhuma pergunta esperando.</p>'}
        ${!comLogin() && abertas.length ? '<p class="nota"><b>Resposta.</b> A resposta fica com o nome de quem respondeu, então o botão só aparece para quem entra com o próprio login.</p>' : ''}
        ${tratadas.length ? `<details><summary>Já tratadas (${tratadas.length})</summary>${tratadas.map(pergunta).join('')}</details>` : ''}</section>` : ''}
      ${cs ? `<section class="cartao"><div class="linha"><h2>Chamados de suporte</h2><b class="num">${cab.length} em aberto</b></div>
        ${cab.length ? cab.map(chamado).join('') : '<p class="suave">Nenhum chamado em aberto.</p>'}
        ${cres.length ? `<details><summary>Resolvidos (${cres.length})</summary>${cres.map(chamado).join('')}</details>` : ''}</section>` : ''}
      ${av ? `<section class="cartao"><div class="linha"><h2>O que ela fez sozinha no mês</h2><small class="suave">Avisos escritos por regra, sem modelo.</small></div>
        <div class="it"><span class="t">Quem voltou depois de dias parado<small>${plural(av.volta, 'aluno recebeu', 'alunos receberam')} as três saídas. ${plural(av.volta_respondidos, 'escolheu', 'escolheram')} uma.</small></span></div>
        <div class="it"><span class="t">Semana só no vídeo<small>${plural(av.so_video, 'aluno avisado', 'alunos avisados')} de que o edital não andou.</small></span></div>
        <div class="it"><span class="t">Leitura da semana<small>${plural(av.leitura_semana, 'leitura entregue', 'leituras entregues')} na aba Evolução.</small></span></div></section>` : ''}`;
  };

  AO_ENTRAR.anne = carrega;
  SELOS.anne = () => N.d ? (N.d.perguntas || []).filter(x => x.situacao === 'aberta').length + (N.d.chamados || []).filter(c => c.situacao === 'aberto').length : 0;
  ACOES['an-recarregar'] = () => { N.d = null; N.erro = ''; render(); carrega(); };
  ACOES['an-abre'] = v => { N.aberta = v; redesenha(); const t = document.getElementById('an-resp'); if (t) t.focus(); };
  ACOES['an-desiste'] = () => { N.aberta = null; redesenha(); };
  ACOES['an-envia'] = v => {
    const t = document.getElementById('an-resp'), r = t ? t.value.trim() : '';
    if (!r) { const e = document.getElementById('an-erro'); if (e) e.textContent = 'Escreva a resposta para o aluno.'; return; }
    faz('pergunta-responder', { id: v, resposta: r }, 'Resposta enviada para a conversa do aluno.');
  };
  ACOES['an-dispensa'] = v => { if (confirm('Encerrar esta pergunta sem responder? O aluno vê que ela foi encerrada.')) faz('pergunta-dispensar', { id: v }, 'Pergunta encerrada.'); };
  ACOES['an-chamado'] = v => { const [id, situacao] = v.split(','); faz('chamado-situacao', { id, situacao }, 'Chamado atualizado.'); };
})();
