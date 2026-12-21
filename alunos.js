// Painel das mentorias Elite, área Alunos: quem precisa de ajuda hoje, matrícula à mão, acesso e as compras que chegam da Hubla.
// Administrador, pedagógico e atendimento veem; administrador e atendimento agem; só o administrador mexe nas regras de oferta.
// Usa as ferramentas de painel.js (api, esc, plural, quando, torrada, render, S, CONFIG, LOCAL, TELAS, AO_ENTRAR, ACOES, SELOS, fechaFolha).
(function () {
  const A = { aba: 'alunos', d: null, erro: '', filtro: 'todos', busca: '', aberto: null, ficha: null, compras: null, erroCompras: '', registro: [], link: null, ocupado: false };
  // Só no computador de desenvolvimento: ?mentoria=slug abre outra mentoria, para os testes não tocarem na mentoria de verdade.
  const MENT = (LOCAL && new URLSearchParams(location.search).get('mentoria')) || CONFIG.mentoria;
  const APP = 'https://fabiomsam-cloud.github.io/mentorias-app-ae4be3a6/';
  const aapi = (acao, dados) => api(acao, Object.assign({ mentoria: MENT }, dados || {}), 'alunos');
  const redesenha = () => { if (S.area === 'alunos') render(true); };
  const dia = d => d ? String(d).slice(0, 10).split('-').reverse().join('/') : '';
  const hm = m => m ? Math.floor(m / 60) + 'h' + (m % 60 ? String(m % 60).padStart(2, '0') : '') : '0h';
  const maiuscula = t => t.charAt(0).toUpperCase() + t.slice(1);
  const age = () => !!(A.d && A.d.eu.age), regras = () => !!(A.compras && A.compras.eu.regras);

  const SINAL = { verde: ['v', 'Em dia'], amarelo: ['a', 'Pede atenção'], vermelho: ['r', 'Parado'], nao_entrou: ['c', 'Ainda não entrou'], sem_acesso: ['c', 'Sem acesso'] };
  const CHIP = { verde: 'v', amarelo: 'l', vermelho: 'e', nao_entrou: '', sem_acesso: '' };
  const FIM = { equipe: 'Acesso encerrado pela equipe', reembolso: 'Acesso encerrado por reembolso', chargeback: 'Acesso encerrado por chargeback' };
  const MOTIVO = { parcela_de_compra_antiga: 'Parcela de uma compra antiga: não matricula', compra_anterior_a_regra: 'Compra anterior à regra: não matricula', sem_email: 'Compra sem e-mail: não matricula' };
  const poucas = a => a.semanas_fechadas >= 2 && a.semanas_cumpridas * 2 < a.semanas_fechadas;
  const acesso = a => a.vencido ? 'Acesso vencido em ' + dia(a.acesso_ate)
    : a.situacao === 'pausada' ? (a.situacao_motivo === 'atraso' ? 'Acesso pausado por parcela em atraso' : 'Acesso pausado pela equipe')
    : a.situacao === 'encerrada' ? (FIM[a.situacao_motivo] || 'Acesso encerrado')
    : a.acesso_ate ? 'Acesso até ' + dia(a.acesso_ate) : 'Acesso sem prazo';
  const situacao = a => a.sinal === 'sem_acesso' ? acesso(a) : a.sinal === 'nao_entrou' ? 'Ainda não entrou no aplicativo'
    : a.dias_sem_estudar >= 7 ? `Parado há ${a.dias_sem_estudar} dias` : a.so_video ? 'Passou a semana só no vídeo'
    : a.dias_sem_estudar >= 3 ? `${a.dias_sem_estudar} dias sem estudar` : poucas(a) ? 'Poucas semanas cumpridas' : 'Em dia';
  const faixa = a => maiuscula(a.faixa) + (a.grau ? ` · ${a.grau}º grau` : '');
  const semanas = a => a.semanas_fechadas ? `${a.semanas_cumpridas} de ${plural(a.semanas_fechadas, 'semana cumprida', 'semanas cumpridas')}` : 'primeira semana';
  const naMetodologia = a => a.entrada.total > 0 && a.entrada.feitas < a.entrada.total;
  const FILTROS = [['todos', 'Todos', () => true], ['vermelho', 'Vermelho', a => a.sinal === 'vermelho'], ['amarelo', 'Amarelo', a => a.sinal === 'amarelo'], ['video', 'Só no vídeo', a => a.so_video],
    ['parado', 'Parados há sete dias', a => a.sinal === 'vermelho'], ['nao_entrou', 'Ainda não entraram', a => a.sinal === 'nao_entrou'], ['sem_acesso', 'Sem acesso', a => a.sinal === 'sem_acesso']];
  const aluno = id => A.d && A.d.alunos.find(x => x.matricula_id === id);
  const SIT = { ativa: 'Acesso religado pela equipe', pausada: 'Acesso pausado pela equipe', encerrada: 'Acesso encerrado pela equipe' };
  const rotulo = (r, N) => r.acao === 'mudar situação da matrícula' && r.depois && SIT[r.depois.situacao] ? SIT[r.depois.situacao] : (N[r.acao] || r.acao);

  async function carrega() {
    try { A.d = await aapi('alunos'); A.erro = ''; } catch (e) { A.erro = e.message; }
    aapi('registro').then(r => { A.registro = r.registro; redesenha(); }, () => {});
    redesenha();
    if (A.aberto && S.folha) desenhaFolha();
  }
  async function carregaCompras() {
    try { A.compras = await aapi('compras'); A.erroCompras = ''; } catch (e) { A.erroCompras = e.message; }
    redesenha();
  }

  // ---------- Link de acesso: aparece para quem pediu, que manda ao aluno
  function linkHtml() {
    const c = A.link; if (!c) return '';
    return `<div class="nota" style="border-left-color:var(--certo)"><b>Link de acesso de ${esc(c.nome)}.</b> Mande este link ao aluno. Ele vale uma vez e por cerca de uma hora. Com ele, o próprio aluno cria a senha e entra no aplicativo.
      <input class="busca" id="al-url" readonly value="${esc(c.url)}" style="max-width:none;margin:8px 0;font-size:13px" aria-label="Link de acesso">
      <span class="linha" style="justify-content:flex-start"><button class="botao pet mini" data-ac="al-copiar">Copiar o link</button>${navigator.share ? '<button class="botao sec mini" data-ac="al-enviar">Enviar por outro aplicativo</button>' : ''}<button class="sair" data-ac="al-fechar-link">fechar</button></span></div>`;
  }
  function mostraLink(nome, token) { A.link = { nome, url: APP + '#convite=' + token }; redesenha(); if (A.aberto && S.folha) desenhaFolha(); else window.scrollTo(0, 0); }

  // ---------- Aba Alunos
  function abaAlunos() {
    const d = A.d, r = d.resumo, f = FILTROS.find(x => x[0] === A.filtro) || FILTROS[0], b = sem(A.busca);
    const l = d.alunos.filter(f[2]).filter(a => !b || sem(a.nome).includes(b));
    const fora = [r.nao_entraram ? plural(r.nao_entraram, 'ainda não entrou no aplicativo', 'ainda não entraram no aplicativo') : '', r.sem_acesso ? r.sem_acesso + ' sem acesso' : ''].filter(Boolean).join(' · ');
    return `<div class="meds"><div class="dest"><b class="num">${r.total}</b><span>${r.total === 1 ? 'aluno na mentoria' : 'alunos na mentoria'}</span></div><div><b class="num">${r.em_dia}</b><span>em dia</span></div><div class="${r.atencao ? 'al' : ''}"><b class="num">${r.atencao}</b><span>${r.atencao === 1 ? 'pede atenção' : 'pedem atenção'}</span></div><div class="${r.parados ? 'al' : ''}"><b class="num">${r.parados}</b><span>${r.parados === 1 ? 'parado há sete dias ou mais' : 'parados há sete dias ou mais'}</span></div></div>
      ${fora ? `<small class="suave">${fora}.</small>` : ''}
      <div class="linha"><div class="filtros" role="group" aria-label="Filtro">${FILTROS.map(x => `<button data-ac="al-filtro" data-v="${x[0]}" aria-pressed="${A.filtro === x[0]}">${x[1]}</button>`).join('')}</div>
        <input class="busca" id="al-busca" type="search" placeholder="Procurar pelo nome" aria-label="Procurar pelo nome" value="${esc(A.busca)}"></div>
      <div id="al-lista">${l.map(a => `<div class="it al"><span class="t" style="display:flex;gap:9px;align-items:center"><i class="sf ${SINAL[a.sinal][0]}"></i><span>${esc(a.nome)}${a.aluno_teste ? ' <span class="chip">teste</span>' : ''}<small>${esc(faixa(a))} · ${esc(semanas(a))}</small></span></span>
          <span><small>${esc(situacao(a))}${naMetodologia(a) ? ' · ainda na metodologia' : ''}</small></span>
          <span class="ac"><button class="botao sec mini" data-ac="al-ficha" data-v="${a.matricula_id}">Abrir a ficha</button></span></div>`).join('') || '<p class="suave">Nenhum aluno neste filtro.</p>'}</div>`;
  }

  // ---------- Ficha do aluno
  function pagamento(a, f) {
    const k = f && f.compras.find(x => x.situacao !== 'ignorada');
    if (!k) return a.aluno_teste ? 'Aluno de teste, sem cobrança' : 'Matrícula feita à mão, sem compra registrada';
    const parc = k.parcelas_total > 1 ? `, ${k.parcelas_pagas} de ${k.parcelas_total} parcelas` : '';
    return k.situacao === 'paga' ? 'Compra paga' + parc : k.situacao === 'em_atraso' ? `Parcela em atraso desde ${dia(k.vencida_desde)}${parc}` : k.situacao === 'reembolsada' ? 'Compra reembolsada' : 'Compra com chargeback';
  }
  function folhaHtml() {
    const a = aluno(A.aberto); if (!a) return '';
    const f = A.ficha, e = a.entrada, s = SINAL[a.sinal];
    const zap = a.whatsapp ? 'https://wa.me/' + (a.whatsapp.length <= 11 ? '55' : '') + a.whatsapp : '';
    const N = { 'matricular aluno': 'Matrícula feita à mão', 'matricular pela compra': 'Matrícula pela compra', 'renovar pela compra': 'Acesso renovado pela compra', 'mudar situação da matrícula': 'Situação mudada', 'mudar prazo de acesso': 'Prazo mudado',
      'marcar aluno que veio de outra turma': 'Marca de outra turma', 'gerar link novo de acesso do aluno': 'Link novo de acesso', 'pausar acesso por parcela em atraso': 'Acesso pausado por parcela em atraso', 'religar acesso pelo pagamento': 'Acesso religado pelo pagamento',
      'cortar acesso por reembolso': 'Acesso cortado por reembolso', 'cortar acesso por chargeback': 'Acesso cortado por chargeback' };
    return `<div class="veu" data-ac="fecha"><div class="folha" role="dialog" aria-label="Ficha do aluno">
      <div class="linha" style="align-items:flex-start"><div><small class="suave">${esc(A.d.mentoria)}${a.aluno_teste ? ' · aluno de teste' : ''}</small><h2>${esc(a.nome)}</h2></div><button class="botao sec mini" data-ac="fecha">Fechar</button></div>
      <div class="linha" style="justify-content:flex-start"><span class="chip ${CHIP[a.sinal]}">${s[1]}</span>${a.so_video ? '<span class="chip l">Só no vídeo</span>' : ''}${a.migrado ? '<span class="chip a">Veio de outra turma</span>' : ''}</div>
      ${linkHtml()}
      <div class="kv">
        <div><b>Faixa</b><span>${esc(faixa(a))}</span></div>
        <div><b>Plano</b><span>${esc(maiuscula(semanas(a)))}${f ? (f.rotina_min ? ` · rotina de ${hm(f.rotina_min)} por semana` : ' · ainda não montou a rotina') : ''}</span></div>
        <div><b>Último estudo</b><span>${a.ultimo_estudo ? (a.dias_sem_estudar ? 'há ' + plural(a.dias_sem_estudar, 'dia', 'dias') : 'hoje') : 'ainda não estudou'}${a.semana_min ? ` · ${hm(a.semana_min)} nesta semana` : ''}</span></div>
        <div><b>Metodologia</b><span>${!e.total ? 'As aulas dos passos ainda não foram carregadas' : e.feitas >= e.total ? 'Três passos concluídos' : `${e.feitas} de ${plural(e.total, 'aula', 'aulas')} dos passos`}</span></div>
        <div><b>Diagnóstico</b><span>${e.diagnostico_pct !== null ? e.diagnostico_pct + '% de acerto' : e.tem_diagnostico ? 'Ainda não fez' : 'Ainda não foi publicado'}</span></div>
        <div><b>Edital</b><span>${plural(a.assuntos_concluidos, 'assunto concluído', 'assuntos concluídos')}</span></div>
        <div><b>Acesso</b><span>${esc(acesso(a))}${a.ja_entrou ? '' : ' · ainda não entrou no aplicativo'}</span></div>
        <div><b>Pagamento</b><span>${esc(pagamento(a, f))}</span></div>
        <div><b>Contato</b><span>${esc(a.email || '')}${a.whatsapp ? ' · ' + esc(a.whatsapp) : ''}</span></div>
        <div><b>Aparelhos</b><span>${!f ? '…' : !f.aparelhos.length ? 'Nenhum aparelho registrado' : esc(f.aparelhos.filter(x => x.conta).length + ' de ' + f.limite_aparelhos + ' em uso: ' + f.aparelhos.map(x => (x.nome || 'sem nome') + (x.conta ? '' : ' (parado há mais de 30 dias)')).join(' · '))}${f && f.aparelhos.length && age() ? ' <button class="sair" data-ac="al-aparelhos">liberar os aparelhos</button>' : ''}</span></div>
      </div>
      ${age() ? `<div class="linha" style="justify-content:flex-start">
          ${zap ? `<a class="botao mini" href="${esc(zap)}" target="_blank" rel="noopener">Chamar o aluno</a>` : ''}
          <button class="botao sec mini" data-ac="al-link" data-v="${a.pessoa_id}">Link de acesso</button>
          ${a.situacao === 'ativa' ? '<button class="botao sec mini" data-ac="al-sit" data-v="pausada">Pausar o acesso</button>' : '<button class="botao sec mini" data-ac="al-sit" data-v="ativa">Religar o acesso</button>'}
          ${a.situacao === 'encerrada' ? '' : '<button class="botao sec mini" data-ac="al-sit" data-v="encerrada">Encerrar</button>'}</div>
        <div class="grade4" style="align-items:end"><label class="campo">Acesso até<input id="al-prazo" type="date" value="${esc(a.acesso_ate || '')}"></label>
          <span class="linha" style="justify-content:flex-start"><button class="botao pet mini" data-ac="al-prazo-salvar">Salvar o prazo</button>${a.acesso_ate ? '<button class="botao sec mini" data-ac="al-prazo-sem">Deixar sem prazo</button>' : ''}</span></div>
        <label class="marca"><input type="checkbox" data-mud="al-migrado" ${a.migrado ? 'checked' : ''}><span>Veio de outra turma: pode confirmar com um toque que já assistiu aos Passos 1 e 2.</span></label>
        <p class="erro-f" id="f-erro" role="alert"></p>` : ''}
      <div><h3 style="font-size:14px;margin-bottom:6px">Últimas ações nesta matrícula</h3>${!f ? '<p class="suave">Carregando…</p>' : f.registro.length ? `<div class="reg">${f.registro.map(r => `<div>${esc(rotulo(r, N))}<small>${esc(quando(r.criado_em))} · ${esc(String(r.autor).replace('chave:', 'chave da equipe, ').replace('integração:', 'compra da Hubla, '))}</small></div>`).join('')}</div>` : '<p class="suave">Nenhuma ação registrada.</p>'}</div>
    </div></div>`;
  }
  function desenhaFolha() { document.getElementById('folha').innerHTML = A.aberto ? folhaHtml() : ''; }
  async function abreFicha(id) {
    A.aberto = id; A.ficha = null; A.link = null; S.folha = { tipo: 'aluno' }; desenhaFolha();
    try { const f = await aapi('ficha', { matricula_id: id }); if (A.aberto === id) { A.ficha = f; if (S.folha) desenhaFolha(); } } catch (e) { const x = document.getElementById('f-erro'); if (x) x.textContent = e.message; }
  }
  async function faz(acao, dados, msg) {
    if (A.ocupado) return null; A.ocupado = true; let r = null;
    try { r = await aapi(acao, dados); if (msg) torrada(r.mudou === false ? 'Nada mudou.' : msg); } catch (e) { const x = document.getElementById('f-erro'); if (x) x.textContent = e.message; else torrada(e.message); }
    A.ocupado = false;
    if (r) { await carrega(); if (A.aberto) { try { A.ficha = await aapi('ficha', { matricula_id: A.aberto }); } catch (e) {} if (S.folha) desenhaFolha(); } }
    return r;
  }

  // ---------- Aba Matricular
  function abaMatricular() {
    return `${linkHtml()}
      <form id="f-matricula" novalidate><div class="grade4">
          <label class="campo">Nome<input id="ma-nome" maxlength="120" autocomplete="off"></label>
          <label class="campo">E-mail<input id="ma-email" type="email" maxlength="200" autocomplete="off" autocapitalize="none"></label>
          <label class="campo">WhatsApp, com DDD (opcional)<input id="ma-fone" inputmode="tel" maxlength="20" autocomplete="off"></label>
          <label class="campo">Dias de acesso (em branco = sem prazo)<input id="ma-dias" inputmode="numeric" maxlength="4" value="365" autocomplete="off"></label></div>
        <label class="marca" style="margin-top:10px"><input type="checkbox" id="ma-teste"><span>Aluno de teste: entra sem compra e o acesso não é cortado por pagamento.</span></label>
        <label class="marca"><input type="checkbox" id="ma-migrado"><span>Veio de outra turma: pode confirmar com um toque que já assistiu aos Passos 1 e 2. O Passo 3 é para todos.</span></label>
        <p class="erro-f" id="ma-erro" role="alert"></p>
        <div class="linha" style="margin-top:8px"><small class="suave">Nenhuma mensagem é enviada. O link de acesso aparece aqui para você mandar ao aluno.</small><button class="botao" type="submit">Matricular</button></div></form>`;
  }

  // ---------- Aba Compras
  function abaCompras() {
    if (A.erroCompras) return `<p>${esc(A.erroCompras)}</p><div><button class="botao pet" data-ac="al-recarregar">Tentar de novo</button></div>`;
    const k = A.compras; if (!k) return '<p class="espera">Carregando as compras…</p>';
    const r = k.resumo, entregar = k.compras.filter((x, i, l) => x.falta_entregar && l.findIndex(y => y.falta_entregar && y.pessoa_id === x.pessoa_id) === i);
    const sit = x => x.situacao === 'paga' ? ['v', x.parcelas_total > 1 ? `Paga · ${x.parcelas_pagas} de ${x.parcelas_total} parcelas` : 'Paga'] : x.situacao === 'em_atraso' ? ['l', 'Em atraso desde ' + dia(x.vencida_desde)]
      : x.situacao === 'reembolsada' ? ['e', 'Reembolsada'] : x.situacao === 'chargeback' ? ['e', 'Chargeback'] : ['', 'Não matriculou'];
    return `<p class="nota"><b>${k.integracao.ligada ? 'Ligação com a Hubla ativa.' : 'A ligação com a Hubla ainda não foi ligada.'}</b> ${k.integracao.ligada ? (k.integracao.ultima_entrega ? 'Última entrega de faturas em ' + esc(quando(k.integracao.ultima_entrega)) + '.' : 'Nenhuma fatura chegou ainda.') : 'Nenhuma compra chega sozinha por enquanto. As regras de oferta já podem ser preparadas, e a matrícula à mão funciona.'}</p>
      <div class="meds"><div class="dest"><b class="num">${r.pagas}</b><span>${r.pagas === 1 ? 'compra paga' : 'compras pagas'}</span></div><div class="${r.em_atraso ? 'al' : ''}"><b class="num">${r.em_atraso}</b><span>com parcela em atraso e acesso pausado</span></div><div><b class="num">${r.canceladas}</b><span>com reembolso ou chargeback</span></div><div class="${r.a_entregar ? 'al' : ''}"><b class="num">${r.a_entregar}</b><span>${r.a_entregar === 1 ? 'comprador que ainda não entrou no aplicativo' : 'compradores que ainda não entraram no aplicativo'}</span></div></div>
      ${linkHtml()}
      ${entregar.length ? `<h2>Acessos a entregar</h2><small class="suave">Quem comprou e ainda não entrou no aplicativo. Gere o link na hora de mandar: ele vale por cerca de uma hora.</small>
        <div>${entregar.map(x => `<div class="it al"><span class="t">${esc(x.nome)}<small>${esc(x.email || '')}${x.whatsapp ? ' · ' + esc(x.whatsapp) : ''}</small></span><span><small>${esc(x.oferta || '')} · paga em ${esc(dia(x.primeira_paga_em))}</small></span>
          <span class="ac">${k.eu.age ? `<button class="botao pet mini" data-ac="al-link" data-v="${x.pessoa_id}">Gerar o link de acesso</button>` : ''}</span></div>`).join('')}</div>` : ''}
      <h2>Compras recebidas</h2>
      <div>${k.compras.map(x => { const s = sit(x); return `<div class="it al"><span class="t">${esc(x.nome || 'Sem nome')}<small>${esc(x.oferta || '')}</small></span>
        <span><span class="chip ${s[0]}">${esc(s[1])}</span>${x.situacao === 'ignorada' ? ` <small class="suave">${esc(MOTIVO[x.motivo] || x.motivo)}</small>` : ''}</span>
        <span><small class="suave">${x.primeira_paga_em ? 'Paga em ' + esc(dia(x.primeira_paga_em)) : 'Recebida em ' + esc(dia(x.criado_em))}${x.cancelada_em ? ' · cancelada em ' + esc(dia(x.cancelada_em)) : ''}</small></span></div>`; }).join('') || '<p class="suave">Nenhuma compra recebida ainda.</p>'}</div>
      <h2>Regras de oferta</h2>
      <small class="suave">Cada regra diz qual produto da Hubla dá acesso a esta mentoria e por quantos dias. Só a primeira parcela matricula, e só compra paga depois de a regra ser criada. Reembolso corta o acesso; parcela vencida há mais de cinco dias pausa, e o acesso volta sozinho quando o pagamento entra.</small>
      <div>${k.ofertas.map(o => `<div class="it al"><span class="t">${esc(o.nome)}<small>Produto ${esc(o.produto_hubla_id)}${o.oferta_nome_contem ? ' · oferta com “' + esc(o.oferta_nome_contem) + '” no nome' : ' · qualquer oferta'}</small></span>
        <span><span class="chip ${o.ativa ? 'v' : ''}">${o.ativa ? 'Ativa' : 'Desligada'}</span> <small class="suave">${plural(o.dias_de_acesso, 'dia', 'dias')} de acesso · vale desde ${esc(quando(o.vale_desde))} · ${plural(o.compras, 'compra', 'compras')}</small></span>
        <span class="ac">${k.eu.regras ? `<button class="botao sec mini" data-ac="of-ativa" data-v="${o.id},${o.ativa ? 0 : 1}">${o.ativa ? 'Desligar' : 'Religar'}</button>` : ''}</span></div>`).join('') || '<p class="suave">Nenhuma regra criada. Sem regra, nenhuma compra vira matrícula.</p>'}</div>
      ${k.eu.regras ? `<form id="f-oferta" novalidate><div class="grade4">
          <label class="campo">Nome da regra<input id="of-nome" maxlength="160" autocomplete="off" placeholder="Elite PRF, 1 ano"></label>
          <label class="campo">Código do produto na Hubla<input id="of-produto" maxlength="80" autocomplete="off" autocapitalize="none"></label>
          <label class="campo">Trecho do nome da oferta (opcional)<input id="of-contem" maxlength="120" autocomplete="off"></label>
          <label class="campo">Dias de acesso<input id="of-dias" inputmode="numeric" maxlength="4" value="365" autocomplete="off"></label></div>
        <p class="erro-f" id="of-erro" role="alert"></p>
        <div class="linha" style="margin-top:8px"><small class="suave">Em branco no trecho, a regra vale para qualquer oferta do produto.</small><button class="botao" type="submit">Criar a regra</button></div></form>` : ''}`;
  }

  function registroHtml() {
    if (!A.registro.length) return '<p class="suave">Nenhuma ação nesta área ainda.</p>';
    const N = { 'matricular aluno': 'Matrícula feita à mão', 'matricular pela compra': 'Matrícula pela compra', 'renovar pela compra': 'Acesso renovado pela compra', 'mudar situação da matrícula': 'Situação da matrícula mudada', 'mudar prazo de acesso': 'Prazo de acesso mudado',
      'marcar aluno que veio de outra turma': 'Marca de outra turma mudada', 'gerar link novo de acesso do aluno': 'Link novo de acesso', 'pausar acesso por parcela em atraso': 'Acesso pausado por parcela em atraso', 'religar acesso pelo pagamento': 'Acesso religado pelo pagamento',
      'cortar acesso por reembolso': 'Acesso cortado por reembolso', 'cortar acesso por chargeback': 'Acesso cortado por chargeback', 'criar regra de oferta': 'Regra de oferta criada', 'desligar regra de oferta': 'Regra de oferta desligada', 'religar regra de oferta': 'Regra de oferta religada' };
    return `<div class="reg">${A.registro.map(r => { const d = r.depois || {}; return `<div>${esc(rotulo(r, N))}${d.nome ? ': ' + esc(d.nome) : ''}<small>${esc(quando(r.criado_em))} · ${esc(String(r.autor).replace('chave:', 'chave da equipe, ').replace('integração:', 'compra da Hubla, '))}</small></div>`; }).join('')}</div>`;
  }

  TELAS.alunos = function () {
    const topo = `<div class="topo"><div><div class="rot">Alunos</div><h1>Quem precisa de ajuda hoje</h1><p>Com três dias sem estudar o aluno pede atenção. Com sete, entra na lista para a equipe chamar.</p></div></div>`;
    if (A.erro) return topo + `<section class="cartao"><h2>Não deu para carregar os alunos</h2><p>${esc(A.erro)}</p><div><button class="botao pet" data-ac="al-recarregar">Tentar de novo</button></div></section>`;
    if (!A.d) return topo + '<p class="espera">Carregando os alunos…</p>';
    const abas = [['alunos', 'Alunos · ' + A.d.resumo.total]].concat(age() ? [['matricular', 'Matricular']] : []).concat([['compras', 'Compras da Hubla']]);
    return topo + `<section class="cartao">
        <div class="filtros" role="tablist">${abas.map(x => `<button role="tab" data-ac="al-aba" data-v="${x[0]}" aria-pressed="${A.aba === x[0]}">${x[1]}</button>`).join('')}</div>
        ${A.aba === 'matricular' && age() ? abaMatricular() : A.aba === 'compras' ? abaCompras() : abaAlunos()}</section>
      <section class="cartao"><div class="linha"><h2>Últimas ações nesta área</h2><small class="suave">Matrículas, acessos e regras ficam registrados.</small></div>${registroHtml()}</section>`;
  };

  AO_ENTRAR.alunos = () => { carrega(); if (A.aba === 'compras') carregaCompras(); };
  SELOS.alunos = () => A.d ? A.d.resumo.parados : 0;
  ACOES['al-recarregar'] = () => { A.d = null; A.erro = ''; A.compras = null; A.erroCompras = ''; render(); carrega(); if (A.aba === 'compras') carregaCompras(); };
  ACOES['al-aba'] = v => { A.aba = v; A.link = null; redesenha(); if (v === 'compras') carregaCompras(); };
  ACOES['al-filtro'] = v => { A.filtro = v; redesenha(); };
  ACOES['al-ficha'] = v => abreFicha(v);
  ACOES['al-link'] = async v => {
    if (A.ocupado) return; A.ocupado = true;
    try { const r = await aapi('novo-link', { pessoa_id: v }); A.ocupado = false; mostraLink(r.nome, r.convite); aapi('registro').then(x => { A.registro = x.registro; redesenha(); }, () => {}); }
    catch (e) { A.ocupado = false; torrada(e.message); }
  };
  ACOES['al-copiar'] = async () => {
    const c = document.getElementById('al-url');
    try { await navigator.clipboard.writeText(c.value); torrada('Link copiado.'); } catch (e) { c.focus(); c.select(); torrada('Selecione e copie o link.'); }
  };
  ACOES['al-enviar'] = () => { if (A.link) navigator.share({ title: 'Seu acesso à mentoria Elite', text: 'Seu link de acesso. Vale uma vez e por cerca de uma hora.', url: A.link.url }).catch(() => {}); };
  ACOES['al-fechar-link'] = () => { A.link = null; redesenha(); if (A.aberto && S.folha) desenhaFolha(); };
  ACOES['al-sit'] = v => {
    const a = aluno(A.aberto); if (!a) return;
    const p = { pausada: `Pausar o acesso de ${a.nome}? O aluno deixa de entrar no aplicativo e o progresso fica guardado.`, encerrada: `Encerrar o acesso de ${a.nome}? O aluno deixa de entrar no aplicativo. O progresso fica guardado.` }[v];
    if (p && !confirm(p)) return;
    faz('situacao', { matricula_id: a.matricula_id, situacao: v }, v === 'ativa' ? 'Acesso religado.' : v === 'pausada' ? 'Acesso pausado.' : 'Acesso encerrado.');
  };
  ACOES['al-prazo-salvar'] = () => { const v = document.getElementById('al-prazo').value; if (!v) { const x = document.getElementById('f-erro'); if (x) x.textContent = 'Escolha a data ou use Deixar sem prazo.'; return; } faz('prazo', { matricula_id: A.aberto, acesso_ate: v }, 'Prazo de acesso salvo.'); };
  ACOES['al-aparelhos'] = () => { if (confirm('Liberar os aparelhos deste aluno? Ele volta a poder entrar em qualquer aparelho, até o limite.')) faz('aparelhos-liberar', { matricula_id: A.aberto }, 'Aparelhos liberados.'); };
  ACOES['al-prazo-sem'] = () => faz('prazo', { matricula_id: A.aberto, acesso_ate: null }, 'O acesso ficou sem prazo.');
  ACOES['of-ativa'] = async v => {
    const [id, liga] = v.split(',');
    if (A.ocupado) return; A.ocupado = true;
    try { await aapi('oferta-ativa', { id, ativa: liga === '1' }); torrada(liga === '1' ? 'Regra religada.' : 'Regra desligada.'); } catch (e) { torrada(e.message); }
    A.ocupado = false; carregaCompras(); aapi('registro').then(x => { A.registro = x.registro; redesenha(); }, () => {});
  };
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset && t.dataset.mud === 'al-migrado' && A.aberto) faz('migrado', { matricula_id: A.aberto, migrado: t.checked }, 'Marca salva.');
  });
  document.addEventListener('input', e => {
    if (e.target.id !== 'al-busca') return;
    A.busca = e.target.value; const pos = e.target.selectionStart;
    redesenha(); const c = document.getElementById('al-busca'); if (c) { c.focus(); try { c.setSelectionRange(pos, pos); } catch (x) {} }
  });
  document.addEventListener('submit', async e => {
    const v = id => document.getElementById(id).value.trim();
    if (e.target.id === 'f-matricula') {
      e.preventDefault(); if (A.ocupado) return;
      const nome = v('ma-nome'), email = v('ma-email'), dias = v('ma-dias'), erro = document.getElementById('ma-erro');
      if (!nome || !email) { erro.textContent = 'Preencha o nome e o e-mail.'; return; }
      if (dias && !/^\d{1,4}$/.test(dias)) { erro.textContent = 'Nos dias de acesso, use só números ou deixe em branco.'; return; }
      A.ocupado = true; erro.textContent = '';
      try {
        const r = await aapi('matricular', { nome, email, whatsapp: v('ma-fone'), dias_de_acesso: dias ? +dias : null, aluno_teste: document.getElementById('ma-teste').checked, migrado: document.getElementById('ma-migrado').checked });
        A.ocupado = false; torrada(r.ja_era_aluno ? 'Essa pessoa já era aluna. A matrícula foi atualizada e o link é novo.' : 'Aluno matriculado.'); mostraLink(nome, r.convite); carrega();
      } catch (err) { A.ocupado = false; erro.textContent = err.message; }
    } else if (e.target.id === 'f-oferta') {
      e.preventDefault(); if (A.ocupado) return;
      const nome = v('of-nome'), produto = v('of-produto'), dias = v('of-dias'), erro = document.getElementById('of-erro');
      if (!nome || !produto || !/^\d{1,4}$/.test(dias)) { erro.textContent = 'Preencha o nome, o código do produto e os dias de acesso.'; return; }
      A.ocupado = true; erro.textContent = '';
      try { await aapi('oferta-salvar', { nome, produto_hubla_id: produto, oferta_nome_contem: v('of-contem') || null, dias_de_acesso: +dias }); A.ocupado = false; torrada('Regra criada. Vale para compras pagas a partir de agora.'); carregaCompras(); aapi('registro').then(x => { A.registro = x.registro; redesenha(); }, () => {}); }
      catch (err) { A.ocupado = false; erro.textContent = err.message; }
    }
  });
})();
