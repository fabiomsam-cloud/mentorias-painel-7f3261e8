// Painel das mentorias Elite, área Provas: provas reais da banca, envio dos arquivos e conferência em lote.
// Usa as ferramentas de painel.js (api, esc, plural, torrada, render, eu, S, CURTO, TELAS, AO_ENTRAR, ACOES, SELOS).
(function () {
  const P = { aba: 'lista', provas: null, erro: '', prova: null, dados: {}, assuntos: null, registro: [], soPend: true, apoio: {}, env: { etapa: 0, msg: '', erro: '', ocupado: false }, ocupado: false };
  const papi = (acao, dados) => api(acao, dados, 'provas');
  const SIT = { enviada: ['Esperando a separação', 'l'], separando: ['Separando as questões', 'l'], em_conferencia: ['Esperando conferência', 'a'], conferida: ['Conferida', 'v'] };
  const PASSOS = ['Arquivos enviados', 'A IA separa as questões', 'Cruza com o gabarito definitivo', 'Classifica por assunto e artigo', 'Uma pessoa confere em lote'];
  const podeEnviar = () => eu().perfis.some(p => p === 'administrador' || p === 'pedagogico');
  const podeConferirQ = () => eu().modo === 'login' && eu().perfis.some(p => ['administrador', 'pedagogico', 'revisor'].includes(p));
  const pendentes = () => (P.provas || []).reduce((s, p) => s + p.pendentes, 0);
  const gab = q => q.anulada ? 'anulado' : q.gabarito === 'C' ? 'Certo' : q.gabarito === 'E' ? 'Errado' : (q.gabarito || 'sem gabarito');
  const redesenha = () => { if (S.area === 'provas') render(true); };

  // ---------- Dados
  async function carregaProvas() {
    try { P.provas = (await papi('provas')).provas; P.erro = ''; } catch (e) { P.erro = e.message; }
    redesenha();
  }
  async function carregaRegistro() { try { P.registro = (await papi('registro')).registro; redesenha(); } catch (e) {} }
  async function carregaQuestoes(id, forca) {
    P.prova = id;
    if (!P.assuntos) papi('assuntos', { mentoria: mentAlvo() }).then(r => { P.assuntos = r.assuntos; redesenha(); }, () => {});
    if (P.dados[id] && !forca) { redesenha(); return; }
    redesenha();
    try { P.dados[id] = await papi('questoes', { prova_id: id }); } catch (e) { torrada(e.message); }
    redesenha();
  }
  function provaDaConferencia() {
    const com = (P.provas || []).filter(p => p.questoes > 0);
    return com.find(p => p.id === P.prova) || com.find(p => p.pendentes > 0) || com[0] || null;
  }

  // ---------- Lista
  function itemProva(p) {
    const st = SIT[p.situacao] || [p.situacao, ''];
    const falta = [!p.tem_caderno && 'o caderno', !p.tem_gabarito && 'o gabarito'].filter(Boolean);
    const meio = falta.length ? `Falta enviar ${falta.join(' e ')}.`
      : p.situacao === 'conferida' ? `${plural(p.validas, 'item válido', 'itens válidos')} e ${plural(p.anuladas, 'anulado', 'anulados')}, todos ligados ao edital`
      : p.questoes ? `${p.validas + p.anuladas} de ${plural(p.questoes, 'item conferido', 'itens conferidos')}`
      : 'Arquivos recebidos. As questões ainda não foram separadas.';
    return `<div class="it"><span class="t">${esc(p.banca)} · ${esc(p.ano)} · ${esc(p.orgao)}<small>${esc(p.cargo)}${p.questoes ? ' · ' + plural(p.questoes, 'item', 'itens') : ''}${p.enviada_por_nome ? ' · enviada por ' + esc(p.enviada_por_nome) : ''}</small></span>
      <span><small>${meio}</small></span>
      <span class="ac"><span class="chip ${st[1]}">${st[0]}</span>${p.questoes ? `<button class="botao pet mini" data-ac="pv-conferir" data-v="${p.id}">${p.pendentes ? 'Conferir' : 'Ver itens'}</button>` : ''}${p.tem_caderno ? `<button class="botao sec mini" data-ac="pv-abrir" data-v="${p.id},caderno">Caderno</button>` : ''}${p.tem_gabarito ? `<button class="botao sec mini" data-ac="pv-abrir" data-v="${p.id},gabarito">Gabarito</button>` : ''}</span></div>`;
  }
  function abaLista() {
    if (!P.provas.length) return `<section class="cartao"><p class="suave">Nenhuma prova enviada ainda. ${podeEnviar() ? 'Comece pela aba Enviar prova.' : ''}</p></section>`;
    return `<section class="cartao"><div>${P.provas.map(itemProva).join('')}</div><small class="suave">A contagem do Raio-X usa só as provas conferidas.</small></section>`;
  }

  // ---------- Conferência
  function escolhaAssunto(q) {
    if (!P.assuntos) return '<small>Carregando os assuntos do edital…</small>';
    const grupos = {};
    P.assuntos.forEach(a => { (grupos[a.disciplina] = grupos[a.disciplina] || []).push(a); });
    return `<select data-mud="pv-assunto" data-v="${q.id}" aria-label="Assunto do edital do item ${esc(q.numero)}"><option value="">Escolha o assunto do edital</option>${Object.keys(grupos).map(d => `<optgroup label="${esc(d)}">${grupos[d].map(a => `<option value="${a.id}" ${a.id === q.assunto_id ? 'selected' : ''}>${esc(a.nome)}</option>`).join('')}</optgroup>`).join('')}</select>`;
  }
  function itemQuestao(q) {
    const pend = q.situacao === 'rascunho';
    const classe = q.assunto_id ? `<b>${esc(CURTO[q.disciplina] || q.disciplina)} · ${esc(q.assunto)}</b>` : '<b>Sem assunto proposto</b>';
    const conf = q.confianca ? ` <span class="chip ${q.confianca === 'alta' ? 'v' : 'l'}">confiança ${q.confianca === 'media' ? 'média' : esc(q.confianca)}</span>` : '';
    const acoes = pend
      ? (podeConferirQ() ? (q.anulada ? `<button class="botao pet mini" data-ac="pv-anulada-ok" data-v="${q.id}">Confirmar anulação</button>` : `<button class="botao pet mini" data-ac="pv-aprovar" data-v="${q.id}">Aprovar</button><button class="botao sec mini" data-ac="pv-anular" data-v="${q.id}">Anulada</button>`) : '<span class="chip">esperando conferência</span>')
      : `<span class="chip ${q.anulada ? 'e' : 'v'}">${q.anulada ? 'Anulada' : 'Aprovada'}</span>${podeConferirQ() ? `<button class="sair" data-ac="pv-reabrir" data-v="${q.id}">reabrir</button>` : ''}<small>${q.conferida_por_nome ? 'por ' + esc(q.conferida_por_nome) + ' · ' : ''}${q.conferida_em ? esc(quando(q.conferida_em)) : ''}</small>`;
    return `<div class="it q"><span class="t"><small class="num">Item ${esc(q.numero)}</small><span class="enun">${esc(q.enunciado)}</span>${q.tem_apoio ? `<br><span class="chip l" style="margin-top:6px">Depende de texto de apoio: conferir à mão</span> <button class="sair" data-ac="pv-apoio" data-v="${q.id}">${P.apoio[q.id] ? 'esconder o texto' : 'ver o texto'}</button>${P.apoio[q.id] ? `<div class="apoio">${esc(q.apoio)}</div>` : ''}` : ''}</span>
      <span class="para"><small>Gabarito definitivo: <b>${esc(gab(q))}</b></small><br>${pend && podeConferirQ() ? escolhaAssunto(q) : classe}${q.linha ? `<br><small>linha ${esc(q.linha)}</small>` : ''}${q.artigo ? `<br><small>${esc(q.artigo)}</small>` : ''}${conf}</span>
      <span class="ac">${acoes}</span></div>`;
  }
  function abaConferencia() {
    const p = provaDaConferencia();
    if (!p) return '<section class="cartao"><p class="suave">Nenhuma prova tem questões separadas ainda. Depois do envio, a separação coloca as questões aqui.</p></section>';
    const d = P.dados[p.id];
    if (!d) { if (P.prova !== p.id) setTimeout(() => carregaQuestoes(p.id), 0); return '<p class="espera">Carregando as questões…</p>'; }
    const qs = d.questoes, pend = qs.filter(q => q.situacao === 'rascunho'), ok = qs.filter(q => q.situacao === 'conferida' && !q.anulada).length, anu = qs.filter(q => q.situacao === 'conferida' && q.anulada).length;
    const altas = pend.filter(q => q.confianca === 'alta' && !q.anulada && q.gabarito && !q.tem_apoio).length;
    const mostra = P.soPend && pend.length ? pend : qs;
    const outras = (P.provas || []).filter(x => x.questoes > 0);
    return `<section class="cartao">
      <div class="linha"><h2>${esc(d.prova.banca)} · ${esc(d.prova.ano)} · conferência em lote</h2><span class="linha">${outras.length > 1 ? `<select data-mud="pv-trocar" aria-label="Prova">${outras.map(x => `<option value="${x.id}" ${x.id === p.id ? 'selected' : ''}>${esc(x.banca)} ${esc(x.ano)} · ${esc(x.cargo)}</option>`).join('')}</select>` : ''}${podeConferirQ() && altas ? `<button class="botao mini" data-ac="pv-altas" data-v="${p.id}">Aprovar as ${altas} de confiança alta</button>` : ''}</span></div>
      <div class="meds"><div><b class="num">${pend.length}</b><span>esperando conferência</span></div><div><b class="num">${ok}</b><span>aprovadas</span></div><div><b class="num">${anu}</b><span>anuladas: ficam fora da contagem</span></div><div><b class="num">${qs.length}</b><span>itens desta prova no painel</span></div></div>
      ${podeConferirQ() ? '' : '<p class="nota"><b>Conferência.</b> Aprovar e anular ficam com o nome de quem conferiu, então só aparecem para quem entra com o próprio login.</p>'}
      <div class="linha"><small class="suave">${esc(d.prova.orgao)} · ${esc(d.prova.cargo)}</small>${pend.length && pend.length < qs.length ? `<button class="botao sec mini" data-ac="pv-sopend" aria-pressed="${P.soPend}">${P.soPend ? 'Mostrar todos os itens' : 'Só os pendentes'}</button>` : ''}</div>
      <div>${mostra.map(itemQuestao).join('')}</div>
    </section>
    ${d.por_disciplina.length ? `<section class="cartao"><div class="linha"><h2>Itens por disciplina nesta prova</h2><b class="num">${plural(ok, 'item aprovado', 'itens aprovados')}</b></div>
      <table><thead><tr><th>Disciplina</th><th class="c">Itens</th></tr></thead><tbody>${d.por_disciplina.map(x => `<tr><td>${esc(x.disciplina)}</td><td class="c num">${x.itens}</td></tr>`).join('')}</tbody></table>
      <small class="suave">Conta só os itens aprovados e não anulados. É a divisão que o ciclo do plano usa.</small></section>` : ''}`;
  }

  // ---------- Envio
  function abaEnvio() {
    if (!podeEnviar()) return '<section class="cartao"><p class="suave">Seu perfil não envia provas.</p></section>';
    const e = S.ed.edital, v = P.env;
    return `<section class="cartao"><h2>Enviar uma prova</h2>
      <form id="f-prova" novalidate>
        <div class="grade4"><label class="campo">Banca<input id="pv-banca" maxlength="80" value="${esc(e.banca)}"></label><label class="campo">Ano<input id="pv-ano" inputmode="numeric" maxlength="4" placeholder="2021"></label><label class="campo">Órgão<input id="pv-orgao" maxlength="160" value="${esc(e.orgao)}"></label><label class="campo">Cargo<input id="pv-cargo" maxlength="160" value="${esc(e.cargo)}"></label></div>
        <div class="duas" style="margin-top:12px"><label class="arq"><b>Caderno de prova</b><small>PDF do caderno, como a banca publicou</small><input id="pv-caderno" type="file" accept="application/pdf,.pdf"></label><label class="arq"><b>Gabarito definitivo</b><small>PDF do gabarito depois dos recursos, com as anulações</small><input id="pv-gabarito" type="file" accept="application/pdf,.pdf"></label></div>
        <label class="marca" style="margin-top:12px"><input id="pv-def" type="checkbox"><span>Este é o gabarito definitivo, publicado depois dos recursos.</span></label>
        <div class="passos" style="margin-top:12px">${PASSOS.map((p, k) => `<div class="${k < v.etapa ? 'f' : ''}">${p}</div>`).join('')}</div>
        <p class="erro-f" id="pv-erro" role="alert">${esc(v.erro)}</p>
        <div class="linha" style="margin-top:6px"><small class="suave">${esc(v.msg || 'Os dois arquivos vão juntos. Cada um pode ter até 50 MB.')}</small><button class="botao" type="submit" ${v.ocupado ? 'disabled' : ''}>${v.ocupado ? 'Enviando…' : 'Enviar os dois arquivos'}</button></div>
      </form>
      <p class="nota"><b>Regras.</b> Sem gabarito definitivo a prova não entra. Questão anulada fica guardada, mas fora da contagem. Texto de apoio ou figura usada por vários itens é conferido à mão.</p>
      <p class="nota"><b>Separação das questões.</b> Nesta versão a separação e a classificação pela IA ainda não começam sozinhas depois do envio: são feitas a pedido. Quando terminam, a prova aparece em Conferência.</p></section>`;
  }
  async function sobe(url, arquivo) {
    let r;
    try {
      r = LOCAL
        ? await fetch('/envio', { method: 'PUT', headers: { 'content-type': 'application/pdf', 'x-destino': url }, body: arquivo })
        : await fetch(url, { method: 'PUT', headers: { 'content-type': 'application/pdf' }, body: arquivo });
    } catch (e) { throw new Error('O envio do arquivo falhou. Confira a internet e tente de novo.'); }
    if (!r.ok) throw new Error('O envio do arquivo falhou. Tente de novo.');
  }
  async function enviar() {
    const v = P.env; if (v.ocupado) return;
    const val = id => document.getElementById(id).value.trim(), arq = id => document.getElementById(id).files[0];
    const dados = { banca: val('pv-banca'), ano: +val('pv-ano'), orgao: val('pv-orgao'), cargo: val('pv-cargo'), gabarito_definitivo: document.getElementById('pv-def').checked };
    const cad = arq('pv-caderno'), gb = arq('pv-gabarito'), erro = t => { document.getElementById('pv-erro').textContent = t; };
    const ehPdf = f => f && (f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
    if (!dados.banca || !dados.orgao || !dados.cargo) return erro('Preencha banca, órgão e cargo.');
    if (!Number.isInteger(dados.ano) || dados.ano < 1990 || dados.ano > 2100) return erro('Informe o ano da prova, com quatro números.');
    if (!ehPdf(cad) || !ehPdf(gb)) return erro('Escolha os dois arquivos em PDF: o caderno e o gabarito.');
    if (cad.size > 50 * 1024 * 1024 || gb.size > 50 * 1024 * 1024) return erro('Cada arquivo pode ter até 50 MB.');
    if (!dados.gabarito_definitivo) return erro('Marque que este é o gabarito definitivo. Sem ele a prova não entra.');
    v.ocupado = true; v.erro = ''; v.etapa = 0; v.msg = 'Criando a prova…'; redesenha();
    try {
      const r = await papi('prova-criar', dados);
      v.msg = 'Enviando o caderno…'; redesenha();
      await sobe(r.envio.caderno, cad); await papi('prova-arquivo-ok', { prova_id: r.prova_id, qual: 'caderno' });
      v.msg = 'Enviando o gabarito…'; redesenha();
      await sobe(r.envio.gabarito, gb); await papi('prova-arquivo-ok', { prova_id: r.prova_id, qual: 'gabarito' });
      v.etapa = 1; v.msg = 'Recebido. A prova está na lista, esperando a separação das questões.';
      torrada('Os dois arquivos chegaram.');
      carregaProvas(); carregaRegistro();
    } catch (e) { v.erro = e.message; v.msg = ''; carregaProvas(); }
    v.ocupado = false; redesenha();
  }

  // ---------- Tela
  function registroHtml() {
    if (!P.registro.length) return '<p class="suave">Nenhuma ação nesta área ainda.</p>';
    return `<div class="reg">${P.registro.map(r => {
      const d = r.depois || {};
      const o = r.acao === 'enviar prova' ? `Prova enviada: ${esc(d.nome)}`
        : r.acao === 'receber questões separadas' ? `Questões separadas recebidas: ${d.novas || 0} novas, ${d.trocadas || 0} trocadas${d.sem_assunto ? ', ' + d.sem_assunto + ' sem assunto proposto' : ''}`
        : r.acao === 'aprovar questões de confiança alta' ? `${plural(d.aprovadas || 0, 'item aprovado', 'itens aprovados')} de uma vez (confiança alta)`
        : r.acao === 'aprovar questão' ? `Item ${esc(d.numero)} aprovado${d.assunto_trocado ? ', com o assunto corrigido' : ''}`
        : r.acao === 'conferir questão como anulada' ? `Item ${esc(d.numero)} conferido como anulado`
        : r.acao === 'reabrir questão' ? `Item ${esc(d.numero)} reaberto`
        : esc(r.acao);
      return `<div>${o}<small>${esc(quando(r.criado_em))} · ${esc(String(r.autor).replace('chave:', 'chave da equipe, '))}</small></div>`;
    }).join('')}</div>`;
  }
  TELAS.provas = function () {
    const topo = `<div class="topo"><div><div class="rot">Provas</div><h1>Provas reais das bancas</h1><p>As provas são da casa: cada uma serve a todas as mentorias da mesma banca. É daqui que saem a frequência de cada tema, o selo "já caiu" e o Raio-X do aluno. Só entra prova com gabarito definitivo.</p></div>${podeEnviar() ? '<button class="botao" data-ac="pv-aba" data-v="envio">Enviar prova</button>' : ''}</div>`;
    if (P.erro) return topo + `<section class="cartao"><h2>Não deu para carregar as provas</h2><p>${esc(P.erro)}</p><div><button class="botao pet" data-ac="pv-recarregar">Tentar de novo</button></div></section>`;
    if (!P.provas) return topo + '<p class="espera">Carregando as provas…</p>';
    const abas = [['lista', 'Provas enviadas'], ['conf', 'Conferência · ' + pendentes()]].concat(podeEnviar() ? [['envio', 'Enviar prova']] : []);
    return topo + `<div class="filtros" role="tablist">${abas.map(x => `<button role="tab" data-ac="pv-aba" data-v="${x[0]}" aria-pressed="${P.aba === x[0]}">${x[1]}</button>`).join('')}</div>
      ${P.aba === 'lista' ? abaLista() : P.aba === 'conf' ? abaConferencia() : abaEnvio()}
      <section class="cartao"><div class="linha"><h2>Últimas ações nesta área</h2><small class="suave">Envios, separações e conferências ficam registrados.</small></div>${registroHtml()}</section>`;
  };
  AO_ENTRAR.provas = function () { carregaProvas(); carregaRegistro(); };
  SELOS.provas = pendentes;

  // ---------- Ações
  async function comQuestao(id, acao, dados, depois) {
    if (P.ocupado) return; P.ocupado = true;
    const d = P.dados[P.prova], q = d && d.questoes.find(x => x.id === id);
    try {
      const r = await papi(acao, Object.assign({ id }, dados || {}));
      if (q) depois(q, r);
      await carregaQuestoes(P.prova, true); carregaProvas(); carregaRegistro();
    } catch (e) { torrada(e.message); }
    P.ocupado = false;
  }
  ACOES['pv-aba'] = v => { P.aba = v; if (v === 'envio') P.env = { etapa: 0, msg: '', erro: '', ocupado: false }; render(v !== 'conf'); if (v === 'conf') { const p = provaDaConferencia(); if (p) carregaQuestoes(p.id); } };
  ACOES['pv-recarregar'] = () => { P.provas = null; P.erro = ''; render(); carregaProvas(); };
  ACOES['pv-conferir'] = v => { P.aba = 'conf'; P.soPend = true; carregaQuestoes(v); };
  ACOES['pv-sopend'] = () => { P.soPend = !P.soPend; redesenha(); };
  ACOES['pv-apoio'] = v => { P.apoio[v] = !P.apoio[v]; redesenha(); };
  ACOES['pv-abrir'] = async v => {
    const [prova_id, qual] = v.split(',');
    const aba = window.open('', '_blank');
    try { const r = await papi('prova-abrir', { prova_id, qual }); if (aba) aba.location = r.url; else location.href = r.url; }
    catch (e) { if (aba) aba.close(); torrada(e.message); }
  };
  ACOES['pv-anulada-ok'] = v => comQuestao(v, 'questao-conferir', { anulada: true }, () => {});
  ACOES['pv-aprovar'] = v => comQuestao(v, 'questao-conferir', { anulada: false, assunto_id: (document.querySelector(`select[data-mud="pv-assunto"][data-v="${v}"]`) || {}).value || undefined }, () => {});
  ACOES['pv-anular'] = v => { if (confirm('Marcar este item como anulado pela banca? Ele fica guardado, mas fora da contagem.')) comQuestao(v, 'questao-conferir', { anulada: true }, () => {}); };
  ACOES['pv-reabrir'] = v => comQuestao(v, 'questao-reabrir', null, () => {});
  ACOES['pv-altas'] = async v => {
    if (P.ocupado || !confirm('Aprovar de uma vez os itens de confiança alta, com o seu nome? Itens com texto de apoio ficam de fora.')) return;
    P.ocupado = true;
    try { const r = await papi('questoes-aprovar-altas', { prova_id: v }); torrada(plural(r.aprovadas, 'item aprovado', 'itens aprovados') + ' com o seu nome.'); await carregaQuestoes(v, true); carregaProvas(); carregaRegistro(); }
    catch (e) { torrada(e.message); }
    P.ocupado = false;
  };
  document.addEventListener('change', e => {
    const t = e.target, m = t.dataset && t.dataset.mud;
    if (m === 'pv-trocar') carregaQuestoes(t.value);
    else if (m === 'pv-assunto') { const d = P.dados[P.prova], q = d && d.questoes.find(x => x.id === t.dataset.v); if (q) q.assunto_id = t.value || null; }
  });
  document.addEventListener('submit', e => { if (e.target.id === 'f-prova') { e.preventDefault(); enviar(); } });
})();
