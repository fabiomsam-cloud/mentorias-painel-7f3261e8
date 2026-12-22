// Painel das mentorias Elite, área Produção: a fila do pacote de cada assunto (perguntas, cartões e questões inéditas).
// Usa as ferramentas de painel.js (api, esc, plural, torrada, render, eu, S, CURTO, CONFIG, TELAS, AO_ENTRAR, ACOES, SELOS, fechaFolha).
(function () {
  const R = { dados: null, erro: '', registro: [], aberto: null, pecas: {}, editando: null, ocupado: false, tudo: {} };
  const rapi = (acao, dados) => api(acao, Object.assign({ mentoria: mentAlvo() }, dados || {}), 'producao');
  const ETAPAS = ['A gerar', 'Gerada pela IA', 'Em revisão', 'Publicada'];
  const FAIXA = [['Baixa', ''], ['Média', 'a'], ['Alta', 'l'], ['Muito alta', 'f']];
  const organiza = () => eu().perfis.some(p => p === 'administrador' || p === 'pedagogico');
  const revisa = () => eu().modo === 'login' && eu().perfis.some(p => ['administrador', 'pedagogico', 'revisor'].includes(p));
  const redesenha = () => { if (S.area === 'producao') render(true); };
  const nome = a => `${esc(CURTO[a.disciplina] || a.disciplina)} · ${a.cod && !a.desdobramento ? esc(a.cod) + '. ' : ''}${esc(a.nome)}`;

  // Quantas mentorias usam o tema e que formato de questão elas pedem. Só aparece na casa inteira.
  const usoHtml = a => FILTRO ? '' : `<small class="uso">${a.usos ? plural(a.usos, 'mentoria usa', 'mentorias usam') : 'nenhuma mentoria usa ainda'}${a.pede_ce && a.pede_me ? ` · questões: ${a.questoes_ce} de certo ou errado, ${a.questoes_me} de múltipla escolha` : ''}</small>`;
  function estado(a) {
    const m = R.dados.minimos, rasc = a.perguntas_r + a.cartoes_r + a.questoes_r;
    const completo = a.perguntas >= m.perguntas && a.cartoes >= m.cartoes && a.questoes >= m.questoes;
    const et = completo && !rasc ? 3 : a.pedido && a.pedido.situacao === 'em_revisao' ? 2 : rasc ? 1 : 0;
    const falta = [[m.perguntas - a.perguntas, 'pergunta', 'perguntas'], [m.cartoes - a.cartoes, 'cartão', 'cartões'], [m.questoes - a.questoes, 'questão', 'questões']].filter(x => x[0] > 0).map(x => plural(x[0], x[1], x[2]));
    return { et, completo, rasc, falta, expl: a.tem_aula || a.videos > 0 };
  }
  function calculaFaixas() {
    const caiu = R.dados.assuntos.filter(a => a.caiu > 0).sort((x, y) => y.caiu - x.caiu);
    R.faixa = {}; caiu.forEach((a, i) => { R.faixa[a.id] = 3 - Math.min(3, Math.floor(i / caiu.length * 4)); });
  }
  // Ordem da fila: primeiro o que mais cai; no empate, quem já tem explicação, depois quem está mais perto de completar, depois a ordem do edital.
  const feito = a => a.perguntas + a.cartoes + a.questoes;
  // Na casa inteira, vem antes o tema que mais mentorias usam: produzir esse destrava mais de uma de uma vez.
  const ordem = (x, y) => (FILTRO ? 0 : y.usos - x.usos) || (y.caiu - x.caiu) || ((y.tem_aula || y.videos > 0) - (x.tem_aula || x.videos > 0)) || (feito(y) - feito(x)) || (x.disciplina_ordem - y.disciplina_ordem) || (x.ordem - y.ordem);

  async function carrega() {
    try { R.dados = await rapi('fila'); R.erro = ''; calculaFaixas(); } catch (e) { R.erro = e.message; }
    rapi('registro').then(r => { R.registro = r.registro; redesenha(); }, () => {});
    redesenha();
  }

  function cartao(a) {
    const s = estado(a), f = R.faixa[a.id], p = a.pedido;
    const botao = s.et === 0
      ? (p ? `<span class="chip a">pedido feito${p.pedido_por ? ' por ' + esc(p.pedido_por) : ''}</span>${organiza() ? `<button class="sair" data-ac="pr-cancelar" data-v="${a.id}">cancelar</button>` : ''}` : (organiza() ? `<button class="botao sec mini" data-ac="pr-pedir" data-v="${a.id}">Pedir à IA</button>` : ''))
      : s.et === 1 ? `<button class="botao sec mini" data-ac="pr-abrir" data-v="${a.id}">Ver as peças</button>${organiza() ? `<button class="botao sec mini" data-ac="pr-enviar" data-v="${a.id}">Enviar ao revisor</button>` : ''}`
      : s.et === 2 ? `<button class="botao mini" data-ac="pr-abrir" data-v="${a.id}">${revisa() ? 'Revisar' : 'Ver as peças'}</button>`
      : `<button class="botao sec mini" data-ac="pr-abrir" data-v="${a.id}">Ver as peças</button>`;
    return `<div class="pc"><b>${nome(a)}</b>
      <span class="linha" style="justify-content:flex-start">${f != null ? `<span class="chip ${FAIXA[f][1]}">${FAIXA[f][0]}</span>` : ''}<span class="chip ${s.expl ? 'v' : 'l'}">${s.expl ? (a.tem_aula ? 'tem aula' : 'tem vídeo') : 'sem explicação'}</span></span>
      <small>${s.et === 3 ? 'Pacote completo e aprovado.' : s.et === 0 ? 'Falta: ' + s.falta.join(', ') : `${plural(s.rasc, 'peça espera', 'peças esperam')} ${s.et === 2 ? 'a revisão' : 'o envio ao revisor'}`}</small>
      ${usoHtml(a)}
      <span class="linha" style="justify-content:flex-start">${botao}</span></div>`;
  }

  TELAS.producao = function () {
    const topo = `<div class="topo"><div><div class="rot">Produção</div><h1>O que falta produzir, na ordem do Raio-X</h1><p>A fila nasce do mapa de cobertura: primeiro o que mais cai. Aqui anda o pacote de cada assunto, com perguntas, cartões e questões inéditas. Nada é publicado sem a aprovação de uma pessoa.</p></div></div>`;
    if (R.erro) return topo + `<section class="cartao"><h2>Não deu para carregar a fila</h2><p>${esc(R.erro)}</p><div><button class="botao pet" data-ac="pr-recarregar">Tentar de novo</button></div></section>`;
    if (!R.dados) return topo + '<p class="espera">Carregando a fila…</p>';
    const A = R.dados.assuntos.filter(passaBusca).sort(ordem), cols = ETAPAS.map((e, k) => A.filter(a => estado(a).et === k));
    const pedidos = cols[0].filter(a => a.pedido).length;
    return topo + `
      <section class="cartao"><div class="meds"><div class="dest"><b class="num">${cols[3].length} de ${A.length}</b><span>assuntos com o pacote completo e aprovado</span></div><div class="${pedidos ? 'al' : ''}"><b class="num">${pedidos}</b><span>${pedidos === 1 ? 'pedido à IA esperando' : 'pedidos à IA esperando'} a geração</span></div><div><b class="num">${cols[1].length + cols[2].length}</b><span>gerados, à espera do envio ou em revisão</span></div><div><b class="num">${cols[0].length - pedidos}</b><span>ainda sem pedido</span></div></div>
        <p class="nota"><b>Geração pela IA.</b> As perguntas e as questões do tema saem junto com a aula, quando ela é gerada na aba Aula em blocos, e entram aqui na coluna seguinte. O botão Pedir à IA desta aba só registra o pedido.</p></section>
      <section class="cartao">
        <div class="etapas">${ETAPAS.map((e, k) => { const mostra = R.tudo[k] ? cols[k] : cols[k].slice(0, 8);
          return `<div class="col"><div class="linha"><h3>${e}</h3><small class="num">${cols[k].length}</small></div>${mostra.map(cartao).join('') || '<small style="padding:4px">Nada nesta etapa.</small>'}${cols[k].length > 8 ? `<button class="sair" style="margin:0 4px" data-ac="pr-tudo" data-v="${k}">${R.tudo[k] ? 'mostrar só os 8 primeiros' : 'ver os outros ' + (cols[k].length - 8) + ', na mesma ordem'}</button>` : ''}</div>`; }).join('')}</div>
      </section>
      <section class="cartao"><div class="linha"><h2>Últimas ações nesta área</h2><small class="suave">Pedidos, pacotes recebidos e aprovações ficam registrados.</small></div>${registroHtml()}</section>`;
  };

  function registroHtml() {
    if (!R.registro.length) return '<p class="suave">Nenhuma ação nesta área ainda.</p>';
    const N = { 'pedir a geração do pacote': 'Pedido de geração', 'cancelar o pedido do pacote': 'Pedido cancelado', 'receber o pacote gerado': 'Pacote gerado recebido', 'receber o pacote gerado pela plataforma': 'Pacote gerado pela plataforma', 'enviar o pacote ao revisor': 'Enviado ao revisor', 'aprovar peça do pacote': 'Peça aprovada', 'retirar peça do pacote': 'Peça retirada', 'editar peça do pacote': 'Peça editada', 'aprovar o pacote inteiro': 'Pacote aprovado' };
    return `<div class="reg">${R.registro.map(r => { const d = r.depois || {};
      const extra = r.acao === 'receber o pacote gerado' || r.acao === 'receber o pacote gerado pela plataforma' || r.acao === 'aprovar o pacote inteiro' ? ` (${d.perguntas || 0} perguntas, ${d.cartoes || 0} cartões, ${d.questoes || 0} questões)` : d.tipo ? ` (${esc({ pergunta: 'pergunta', cartao: 'cartão', questao: 'questão' }[d.tipo] || d.tipo)})` : '';
      return `<div>${esc(N[r.acao] || r.acao)}: ${esc(d.assunto)}${extra}<small>${esc(quando(r.criado_em))} · ${esc(String(r.autor).replace('chave:', 'chave da equipe, '))}</small></div>`; }).join('')}</div>`;
  }

  // ---------- Folha: as peças de um assunto
  const CE = v => v === true || v === 'C' ? 'Certo' : v === false || v === 'E' ? 'Errado' : esc(v);
  function peca(tipo, x) {
    const rasc = x.situacao === 'rascunho', ed = R.editando && R.editando.id === x.id;
    if (ed) {
      const corpo = tipo === 'cartao'
        ? `<label class="campo">Frente<textarea id="pe-a" rows="2" maxlength="800">${esc(x.frente)}</textarea></label><label class="campo">Verso<textarea id="pe-b" rows="3" maxlength="1500">${esc(x.verso)}</textarea></label>`
        : `<label class="campo">Enunciado<textarea id="pe-a" rows="4" maxlength="${tipo === 'pergunta' ? 1200 : 6000}">${esc(x.enunciado)}</textarea></label><label class="campo">Gabarito<select id="pe-g"><option value="C" ${CE(tipo === 'pergunta' ? x.gabarito_certo : x.gabarito) === 'Certo' ? 'selected' : ''}>Certo</option><option value="E" ${CE(tipo === 'pergunta' ? x.gabarito_certo : x.gabarito) === 'Errado' ? 'selected' : ''}>Errado</option></select></label><label class="campo">Comentário<textarea id="pe-b" rows="3" maxlength="2000">${esc(x.comentario)}</textarea></label>`;
      return `<div class="sub">${corpo}<p class="erro-f" id="pe-erro" role="alert"></p><span class="linha" style="justify-content:flex-start;margin-top:8px"><button class="botao pet mini" data-ac="pr-salvar" data-v="${tipo},${x.id}">Salvar</button><button class="botao sec mini" data-ac="pr-desistir">Cancelar</button></span></div>`;
    }
    const texto = tipo === 'cartao' ? `<b>${esc(x.frente)}</b><br>${esc(x.verso)}` : `${esc(x.enunciado)}<br><small><b>Gabarito: ${CE(tipo === 'pergunta' ? x.gabarito_certo : x.gabarito)}</b>${x.comentario ? ' · ' + esc(x.comentario) : ''}</small>`;
    const acoes = rasc && revisa() ? `<button class="botao pet mini" data-ac="pr-aprovar" data-v="${tipo},${x.id}">Aprovar</button><button class="botao sec mini" data-ac="pr-editar" data-v="${tipo},${x.id}">Editar</button><button class="sair" data-ac="pr-retirar" data-v="${tipo},${x.id}">retirar</button>`
      : rasc ? '<span class="chip">esperando revisão</span>' : `<span class="chip v">${x.origem === 'prova_real' ? 'de prova real' : x.da_aula ? 'da aula em blocos' : 'aprovada'}</span>${x.conferida_por_nome ? `<small class="suave">por ${esc(x.conferida_por_nome)}</small>` : ''}`;
    return `<div class="sub">${texto}<span class="linha" style="justify-content:flex-start;margin-top:6px">${acoes}</span></div>`;
  }
  function folhaHtml() {
    const a = R.dados.assuntos.find(x => x.id === R.aberto); if (!a) return '';
    const s = estado(a), m = R.dados.minimos, p = R.pecas[a.id];
    const bloco = (titulo, tipo, lista, tem, min) => `<div><h3>${titulo} · ${tem} de ${min} ${tipo === 'cartao' ? 'aprovados' : 'aprovadas'}</h3>${lista.length ? lista.map(x => peca(tipo, x)).join('') : '<p class="suave">Nenhuma ainda.</p>'}${tipo === 'cartao' ? '<p class="suave"><small>Os cartões de uma aula em blocos entram nesta conta quando a aula é publicada, na aba Aula em blocos.</small></p>' : ''}</div>`;
    return `<div class="veu" data-ac="fecha"><div class="folha" role="dialog" aria-label="Peças do assunto" style="width:min(100%,560px)">
      <div class="linha" style="align-items:flex-start"><div><small>${esc(a.disciplina)}</small><h2>${a.cod && !a.desdobramento ? esc(a.cod) + '. ' : ''}${esc(a.nome)}</h2></div><button class="botao sec mini" data-ac="fecha">Fechar</button></div>
      <div class="linha" style="justify-content:flex-start"><span class="chip ${s.et === 3 ? 'v' : s.et === 2 ? 'l' : ''}">${ETAPAS[s.et]}</span>${s.rasc ? `<span class="chip">${plural(s.rasc, 'peça em rascunho', 'peças em rascunho')}</span>` : ''}</div>
      ${a.pedido && a.pedido.observacao && s.rasc ? `<p class="nota ge-av"><b>Olhe primeiro.</b> ${esc(a.pedido.observacao)}</p>` : ''}
      ${!p ? '<p class="espera">Carregando as peças…</p>' : bloco('Perguntas de certo ou errado', 'pergunta', p.perguntas, a.perguntas, m.perguntas) + bloco('Cartões de revisão', 'cartao', p.cartoes, a.cartoes, m.cartoes) + bloco('Questões no formato da banca', 'questao', p.questoes, a.questoes, m.questoes)}
      ${!revisa() && s.rasc ? '<p class="nota"><b>Revisão.</b> Aprovar, editar e retirar ficam com o nome de quem revisou, então só aparecem para quem entra com o próprio login.</p>' : ''}
      ${revisa() && s.rasc && !R.editando ? `<div class="linha"><small class="suave">Aprova de uma vez tudo o que está em rascunho.</small><button class="botao" data-ac="pr-aprovar-tudo" data-v="${a.id}">Aprovar tudo e publicar</button></div>` : ''}
    </div></div>`;
  }
  function desenhaFolha() { const y = (document.querySelector('.folha') || {}).scrollTop || 0; document.getElementById('folha').innerHTML = R.aberto ? folhaHtml() : ''; const f = document.querySelector('.folha'); if (f) f.scrollTop = y; }
  async function abre(id, forca) {
    R.aberto = id; S.folha = { tipo: 'producao' }; if (!forca) R.editando = null; desenhaFolha();
    if (!R.pecas[id] || forca) { try { R.pecas[id] = await rapi('pecas', { assunto_id: id }); } catch (e) { torrada(e.message); return; } }
    if (R.aberto === id && S.folha) desenhaFolha();
  }
  async function recarregaAberto() { await carrega(); if (R.aberto && S.folha) await abre(R.aberto, true); }

  AO_ENTRAR.producao = carrega;
  SELOS.producao = () => R.dados ? R.dados.assuntos.filter(a => estado(a).et === 2).length : 0;
  async function faz(acao, dados, msg) {
    if (R.ocupado) return null; R.ocupado = true; let r = null;
    try { r = await rapi(acao, dados); if (msg) torrada(typeof msg === 'function' ? msg(r) : msg); } catch (e) { torrada(e.message); }
    R.ocupado = false; await recarregaAberto(); return r;
  }
  ACOES['pr-recarregar'] = () => { R.dados = null; R.erro = ''; render(); carrega(); };
  ACOES['pr-tudo'] = v => { R.tudo[v] = !R.tudo[v]; redesenha(); };
  ACOES['pr-pedir'] = v => faz('pedir', { assunto_id: v }, 'Pedido registrado.');
  ACOES['pr-cancelar'] = v => faz('cancelar-pedido', { assunto_id: v }, 'Pedido cancelado.');
  ACOES['pr-enviar'] = v => faz('enviar-revisor', { assunto_id: v }, 'Pacote enviado ao revisor.');
  ACOES['pr-abrir'] = v => abre(v);
  ACOES['pr-aprovar'] = v => { const [tipo, id] = v.split(','); faz('peca-aprovar', { tipo, id }, r => r.completo && !r.rascunhos ? 'Peça aprovada. O pacote ficou completo.' : 'Peça aprovada com o seu nome.'); };
  ACOES['pr-retirar'] = v => { const [tipo, id] = v.split(','); if (confirm('Retirar esta peça do pacote? Ela deixa de contar e não aparece para o aluno.')) faz('peca-retirar', { tipo, id }, 'Peça retirada.'); };
  ACOES['pr-editar'] = v => { const [tipo, id] = v.split(','); R.editando = { tipo, id }; desenhaFolha(); const c = document.getElementById('pe-a'); if (c) c.focus(); };
  ACOES['pr-desistir'] = () => { R.editando = null; desenhaFolha(); };
  ACOES['pr-salvar'] = async v => {
    if (R.ocupado) return; const [tipo, id] = v.split(','), a = document.getElementById('pe-a').value, b = document.getElementById('pe-b').value, g = document.getElementById('pe-g');
    const campos = tipo === 'cartao' ? { frente: a, verso: b } : tipo === 'pergunta' ? { enunciado: a, gabarito_certo: g.value === 'C', comentario: b } : { enunciado: a, gabarito: g.value, comentario: b };
    R.ocupado = true;
    try { await rapi('peca-editar', { tipo, id, campos }); R.editando = null; R.ocupado = false; torrada('Peça salva.'); await recarregaAberto(); }
    catch (e) { R.ocupado = false; const el = document.getElementById('pe-erro'); if (el) el.textContent = e.message; }
  };
  ACOES['pr-aprovar-tudo'] = v => { if (confirm('Aprovar de uma vez todas as peças em rascunho deste assunto, com o seu nome?')) faz('aprovar-tudo', { assunto_id: v }, r => r.completo ? 'Pacote aprovado e completo. O assunto já conta na cobertura.' : 'Peças aprovadas. O pacote ainda não chegou ao mínimo.'); };
})();
