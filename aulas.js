// Painel das mentorias Elite, área Produção, aba Aula em blocos: a ficha da aula de cada assunto, da geração à publicação.
// Carregado depois de producao.js. Usa as ferramentas de painel.js (api, esc, plural, torrada, render, eu, S, CURTO, CONFIG, TELAS, AO_ENTRAR, ACOES, SELOS, quando).
(function () {
  const U = { aba: 'pacote', dados: null, erro: '', registro: [], aberto: null, ficha: null, editando: null, devolvendo: false, ocupado: false, tudo: {}, mont: null, seq: null };
  const uapi = (acao, dados) => api(acao, Object.assign({ mentoria: mentAlvo() }, dados || {}), 'aulas');
  const ETAPAS = ['A gerar', 'Em preparo', 'Em revisão', 'No ar'];
  const MOLDE = { explicacao: 'Explicação', simulador: 'Simulador', classifique: 'Classifique', linha_do_tempo: 'Linha do tempo', tabela_de_numeros: 'Tabela de números', pegadinha_da_banca: 'Pegadinha da banca', resumo: 'Resumo' };
  const TAMANHO = { completa: 'Aula completa', padrao: 'Aula padrão', letra_de_lei: 'Letra de lei' };
  const FAIXA = [['Baixa', ''], ['Média', 'a'], ['Alta', 'l'], ['Muito alta', 'f']];
  const INCID = [null, 'Baixa', 'Média', 'Alta', 'Muito alta'];
  const organiza = () => eu().perfis.some(p => p === 'administrador' || p === 'pedagogico');
  const revisa = () => eu().modo === 'login' && eu().perfis.some(p => ['administrador', 'pedagogico', 'revisor'].includes(p));
  const naTela = () => S.area === 'producao' && U.aba === 'aulas';
  const redesenha = () => { if (S.area === 'producao') render(true); };
  const nome = a => `${esc(CURTO[a.disciplina] || a.disciplina)} · ${a.cod && !a.desdobramento ? esc(a.cod) + '. ' : ''}${esc(a.nome)}`;
  const CE = v => v ? 'Certo' : 'Errado';
  // Para quem o bloco vale: sem carreira, todas as mentorias; com carreira, só as mentorias dela.
  const valeChip = b => b.carreira ? `<span class="chip l">só ${esc(b.carreira)}</span>` : '<span class="chip v">todas as mentorias</span>';
  const carreiras = () => (U.dados && U.dados.carreiras) || [];

  // Em que etapa o assunto está: a aula em preparo manda; sem ela, vale a que está no ar.
  const etapa = a => a.rascunho ? (a.rascunho.situacao === 'em_revisao' ? 2 : 1) : a.publicada ? 3 : 0;
  function calculaFaixas() {
    const caiu = U.dados.assuntos.filter(a => a.caiu > 0).sort((x, y) => y.caiu - x.caiu);
    U.faixa = {}; caiu.forEach((a, i) => { U.faixa[a.id] = 3 - Math.min(3, Math.floor(i / caiu.length * 4)); });
  }
  // Ordem da fila: quem já tem pedido, depois o que mais cai, depois quem ainda não tem explicação nenhuma, depois a ordem do edital.
  // Na casa inteira, vem antes o tema que mais mentorias usam.
  const ordem = (x, y) => ((!!y.pedido) - (!!x.pedido)) || (FILTRO ? 0 : y.usos - x.usos) || (y.caiu - x.caiu) || ((x.videos > 0) - (y.videos > 0)) || (x.disciplina_ordem - y.disciplina_ordem) || (x.ordem - y.ordem);

  async function carrega() {
    try { U.dados = await uapi('fila'); U.erro = ''; calculaFaixas(); } catch (e) { U.erro = e.message; }
    uapi('registro').then(r => { U.registro = r.registro; redesenha(); }, () => {});
    redesenha();
    // Ação feita a partir da Biblioteca: a linha do tema lá também precisa mostrar o estado novo.
    if (S.area === 'biblioteca' && ACOES['bib-atualiza']) ACOES['bib-atualiza']();
  }

  function cartao(a) {
    const et = etapa(a), f = U.faixa[a.id], p = a.pedido, r = a.rascunho, pub = a.publicada;
    const botao = et === 0
      ? (p && p.situacao === 'em_producao' ? (organiza() ? `<button class="botao mini" data-ac="ge-abrir" data-v="${a.id}">Continuar a geração</button>` : '<span class="chip a">sendo gerada</span>')
        : (p ? `<span class="chip a" style="white-space:normal;line-height:1.35">pedido feito${p.pedido_por ? ' por ' + esc(p.pedido_por) : ''}</span>` : '') + (organiza() ? `<button class="botao mini" data-ac="ge-abrir" data-v="${a.id}">Gerar com a IA</button>${p ? `<button class="sair" style="margin:0" data-ac="au-cancelar" data-v="${a.id}">cancelar o pedido</button>` : `<button class="botao sec mini" data-ac="au-pedir" data-v="${a.id}">Só pedir</button><button class="botao sec mini" data-ac="au-montar" data-v="${a.id}">Montar com blocos</button>`}<button class="sair" style="margin:0" data-ac="dv-abrir" data-v="${a.id}">dividir o tema</button>` : ''))
      : et === 1 ? `<button class="botao sec mini" data-ac="au-abrir" data-v="${r.id}">Ver a aula</button>${organiza() ? `<button class="botao sec mini" data-ac="au-enviar" data-v="${r.id}">Enviar ao revisor</button>` : ''}`
      : et === 2 ? `<button class="botao mini" data-ac="au-abrir" data-v="${r.id}">${revisa() ? 'Revisar' : 'Ver a aula'}</button>`
      : `<button class="botao sec mini" data-ac="au-abrir" data-v="${pub.id}">Ver a aula</button>`;
    const texto = et === 0 ? (p ? (p.situacao === 'em_producao' ? 'A geração foi começada e ainda não terminou.' : 'Pedido registrado. Qualquer pessoa do pedagógico pode gerar.') : a.videos > 0 ? 'Hoje o aluno estuda este assunto pela videoaula.' : 'Sem aula e sem videoaula: o assunto está fora do plano.')
      : et === 3 ? `${pub.vale < pub.blocos ? `${pub.vale} de ${pub.blocos} blocos valem para a mentoria do filtro · ${pub.min_vale} min` : `${plural(pub.blocos, 'bloco', 'blocos')} · ${pub.min} min`} · versão ${pub.versao}${pub.iniciaram ? ` · ${plural(pub.concluiram, 'aluno concluiu', 'alunos concluíram')} de ${pub.iniciaram}` : ''}`
      : `${plural(r.blocos, 'bloco', 'blocos')} · ${r.min} min · versão ${r.versao}${pub ? '. A versão anterior segue no ar.' : ''}${et === 1 && p && p.observacao ? '. Devolvida pelo revisor.' : ''}`;
    return `<div class="pc"><b>${nome(a)}</b>
      <span class="linha" style="justify-content:flex-start">${f != null ? `<span class="chip ${FAIXA[f][1]}">${FAIXA[f][0]}</span>` : ''}<span class="chip ${pub ? 'v' : a.videos > 0 ? '' : 'l'}">${pub ? 'aula no ar' : a.videos > 0 ? 'só vídeo' : 'sem explicação'}</span></span>
      <small>${texto}</small>${FILTRO ? '' : `<small class="uso">${a.usos ? plural(a.usos, 'mentoria usa', 'mentorias usam') : 'nenhuma mentoria usa ainda'}</small>`}
      <span class="linha" style="justify-content:flex-start;flex-wrap:wrap">${botao}</span></div>`;
  }

  function telaAulas() {
    const topo = `<div class="topo"><div><div class="rot">Produção</div><h1>A aula em blocos de cada assunto</h1><p>Uma ficha por assunto. Dela saem os blocos, as perguntas de fecho, os cartões, o mapa mental e a apostila em PDF. Quando a aula entra no ar, ela vira a tarefa da missão do aluno e a videoaula passa para a porta ao lado.</p></div></div>`;
    if (U.erro) return topo + `<section class="cartao"><h2>Não deu para carregar a fila</h2><p>${esc(U.erro)}</p><div><button class="botao pet" data-ac="au-recarregar">Tentar de novo</button></div></section>`;
    if (!U.dados) return topo + '<p class="espera">Carregando a fila…</p>';
    const A = U.dados.assuntos.filter(passaBusca).sort(ordem), cols = ETAPAS.map((e, k) => A.filter(a => etapa(a) === k));
    const pedidos = cols[0].filter(a => a.pedido).length, noAr = A.filter(a => a.publicada).length;
    return topo + `
      <section class="cartao"><div class="meds"><div class="dest"><b class="num">${noAr} de ${A.length}</b><span>assuntos com aula em blocos no ar</span></div><div class="${pedidos ? 'al' : ''}"><b class="num">${pedidos}</b><span>${pedidos === 1 ? 'pedido à IA esperando' : 'pedidos à IA esperando'} a geração</span></div><div><b class="num">${cols[1].length + cols[2].length}</b><span>geradas, à espera do envio ou em revisão</span></div><div><b class="num">${A.filter(a => !a.publicada && !a.rascunho && a.videos > 0).length}</b><span>assuntos hoje só com videoaula</span></div></div>
        <p class="nota"><b>Geração pela IA.</b> O botão Gerar com a IA busca a lei do tema no site do Planalto, monta o plano da aula para você aprovar, escreve os blocos, confere cada item e entrega a aula na coluna Em preparo, junto com as perguntas e as questões do tema. Nada vai para o aluno sem a aprovação de uma pessoa, com o nome dela.</p>${typeof loteFaixa === 'function' ? loteFaixa() : ''}${revFaixa()}</section>
      <section class="cartao">
        <div class="etapas">${ETAPAS.map((e, k) => { const mostra = U.tudo[k] ? cols[k] : cols[k].slice(0, 8);
          return `<div class="col"><div class="linha"><h3>${e}</h3><small class="num">${cols[k].length}</small></div>${mostra.map(cartao).join('') || '<small style="padding:4px">Nada nesta etapa.</small>'}${cols[k].length > 8 ? `<button class="sair" style="margin:0 4px" data-ac="au-tudo" data-v="${k}">${U.tudo[k] ? 'mostrar só os 8 primeiros' : 'ver os outros ' + (cols[k].length - 8) + ', na mesma ordem'}</button>` : ''}</div>`; }).join('')}</div>
      </section>
      <section class="cartao"><div class="linha"><h2>Últimas ações nas aulas</h2><small class="suave">Pedidos, aulas recebidas, edições e publicações ficam registrados.</small></div>${registroHtml()}</section>`;
  }

  function registroHtml() {
    if (!U.registro.length) return '<p class="suave">Nenhuma ação nas aulas ainda.</p>';
    const N = { 'pedir a aula em blocos': 'Pedido de aula', 'cancelar o pedido da aula': 'Pedido cancelado', 'receber a aula gerada': 'Aula gerada recebida', 'receber a aula gerada pela plataforma': 'Aula gerada pela plataforma', 'começar a geração da aula': 'Geração começada', 'aprovar o plano da aula gerada': 'Plano da aula aprovado', 'cancelar a geração da aula': 'Geração cancelada', 'dividir o tema': 'Tema dividido', 'começar um lote de geração': 'Lote de geração começado', 'pausar o lote de geração': 'Lote de geração pausado', 'retomar o lote de geração': 'Lote de geração retomado', 'cancelar o lote de geração': 'Lote de geração cancelado', 'enviar a aula ao revisor': 'Enviada ao revisor', 'devolver a aula para ajuste': 'Devolvida para ajuste',
      'publicar a aula': 'Aula publicada', 'tirar a aula do ar': 'Aula tirada do ar', 'abrir versão nova da aula': 'Versão nova aberta', 'descartar a aula em preparo': 'Aula em preparo descartada', 'editar bloco da aula': 'Bloco editado', 'direcionar bloco da aula': 'Bloco direcionado', 'montar a aula com blocos da biblioteca': 'Aula montada com blocos' };
    return `<div class="reg">${U.registro.map(r => { const d = r.depois || {};
      const extra = [d.versao ? 'versão ' + d.versao : '', d.bloco ? 'bloco ' + d.bloco : '', d.blocos ? plural(d.blocos, 'bloco', 'blocos') : '', d.vale_para ? 'vale para ' + d.vale_para : '', Array.isArray(d.partes) ? 'em ' + d.partes.length + ' temas: ' + d.partes.map(x => x.nome).join('; ') : ''].filter(Boolean).join(', ');
      return `<div>${esc(N[r.acao] || r.acao)}: ${esc(d.assunto)}${extra ? ' (' + esc(extra) + ')' : ''}${d.observacao ? `<br><span class="suave">${esc(d.observacao)}</span>` : ''}<small>${esc(quando(r.criado_em))} · ${esc(String(r.autor).replace('chave:', 'chave da equipe, '))}</small></div>`; }).join('')}</div>`;
  }

  // ---------- Folha: a ficha da aula, bloco a bloco
  const trocaHtml = t => t ? `<br><small><b>Palavra trocada.</b> Na lei: ${esc(t.na_lei)} · No item: ${esc(t.no_item)} · ${esc(t.fonte)}</small>` : '';
  const pergHtml = (rot, q) => `<p><b>${rot}.</b> ${esc(q.enunciado)}<br><small><b>Gabarito: ${CE(q.gabarito_certo)}.</b> ${esc(q.comentario)}</small>${trocaHtml(q.troca)}</p>`;
  function pecaHtml(b) {
    const p = b.peca; if (!p) return '';
    let t = '';
    if (b.molde === 'simulador') t = `<table class="au-t"><tr><th>${esc(p.rotulo_linhas)}</th>${p.colunas.map(c => `<th>${esc(c)}</th>`).join('')}</tr>${p.linhas.map((l, i) => `<tr><td>${esc(l)}</td>${p.colunas.map((c, j) => `<td><b class="${p.celulas[i][j].ok ? 'sim' : 'nao'}">${esc(p.celulas[i][j].ok ? p.sim : p.nao)}</b><br>${esc(p.celulas[i][j].texto)}</td>`).join('')}</tr>`).join('')}</table>${p.missao ? `<small><b>Antes de achar.</b> ${esc(p.missao)} <b>Ao achar.</b> ${esc(p.achou)}</small>` : ''}`;
    else if (b.molde === 'classifique') t = `<table class="au-t"><tr><th>Item</th><th>Resposta</th><th>Por quê</th></tr>${p.itens.map(x => `<tr><td>${esc(x.texto)}</td><td><b class="${x.certo ? 'sim' : 'nao'}">${esc(x.certo ? p.sim : p.nao)}</b></td><td>${esc(x.porque)}</td></tr>`).join('')}</table>`;
    else if (b.molde === 'linha_do_tempo') t = `<table class="au-t"><tr><th>${esc(p.eixo)}</th>${p.criterios.map(c => `<th>${esc(c)}</th>`).join('')}</tr>${p.marcos.map(m => `<tr><td>${esc(m.quando)}</td>${m.leituras.map((x, i) => `<td>${m.alerta[i] ? `<b class="nao">${esc(x)}</b>` : esc(x)}</td>`).join('')}</tr>`).join('')}</table>${p.missao ? `<small><b>Antes de achar.</b> ${esc(p.missao)} <b>Ao achar.</b> ${esc(p.achou)}</small>` : ''}`;
    else if (b.molde === 'tabela_de_numeros') t = `<table class="au-t"><tr><th>Situação</th><th>Número</th><th>Como contar</th><th>Onde está</th><th>Incidência</th></tr>${p.linhas.map(x => `<tr><td>${esc(x.situacao)}</td><td><b>${esc(x.numero)}</b></td><td>${esc(x.como || '')}</td><td>${esc(x.onde || '')}</td><td>${x.incidencia ? INCID[x.incidencia] : ''}</td></tr>`).join('')}</table>${p.itens.map((q, k) => pergHtml('Item ' + (k + 1), q)).join('')}`;
    return `<div class="au-peca"><small class="au-r">Peça de explorar</small>${t}</div>`;
  }
  const leiHtml = l => l ? `<div class="au-lei"><small class="au-r">${esc(l.fonte)}</small><p>${l.trechos.map((x, k) => (k && !/^[,.;:!?)]/.test(typeof x === 'string' ? x : x.grifo) ? ' ' : '') + (typeof x === 'string' ? esc(x) : `<mark class="g${x.forca}" title="${esc(x.como || '')}">${esc(x.grifo)}</mark>`)).join('')}</p>${l.trechos.filter(x => x.como).map(x => `<small><b>${esc(x.grifo)}:</b> ${esc(x.como)}</small>`).join('<br>')}</div>` : '';
  const noHtml = n => `<li>${esc(n.t)}${n.s ? ` <small>${esc(n.s)}</small>` : ''}${n.bloco ? ` <span class="chip">abre no bloco ${n.bloco}</span>` : ''}${n.f && n.f.length ? `<ul>${n.f.map(noHtml).join('')}</ul>` : ''}</li>`;

  function blocoHtml(b, k, pode) {
    if (U.editando === b.id) {
      const ta = (id, v, rows, max) => `<textarea id="${id}" rows="${rows}" maxlength="${max}">${esc(v || '')}</textarea>`;
      const perg = (pre, rot, q) => `<label class="campo">${rot}: enunciado${ta(pre + '-e', q.enunciado, 3, 1200)}</label><label class="campo">Gabarito<select id="${pre}-g"><option value="C" ${q.gabarito_certo ? 'selected' : ''}>Certo</option><option value="E" ${q.gabarito_certo ? '' : 'selected'}>Errado</option></select></label><label class="campo">Comentário${ta(pre + '-c', q.comentario, 2, 2000)}</label>`;
      return `<div class="sub au-b au-ed" id="au-b${k + 1}"><small class="au-r">Bloco ${k + 1} · ${MOLDE[b.molde]}</small>
        <label class="campo">Título<input id="be-t" maxlength="160" value="${esc(b.titulo)}"></label><label class="campo">Minutos<input id="be-m" type="number" min="1" max="15" value="${b.min}"></label>
        ${b.paragrafos.map((p, j) => `<label class="campo">Parágrafo ${j + 1}${ta('be-p' + j, p.texto, 4, 1200)}</label><label class="campo">De outro jeito${j ? ' (opcional)' : ''}${ta('be-o' + j, p.outro_jeito, 3, 1200)}</label><label class="campo">Na apostila, se o texto for diferente (opcional)${ta('be-a' + j, p.apostila, 2, 1200)}</label><label class="campo">Cartão${j ? ' (opcional)' : ''}: frente${ta('be-f' + j, p.cartao && p.cartao.frente, 2, 800)}</label><label class="campo">Cartão: verso${ta('be-v' + j, p.cartao && p.cartao.verso, 2, 1500)}</label>`).join('')}
        ${perg('be-q1', 'Pergunta de fecho', b.pergunta)}${perg('be-q2', 'Segunda pergunta', b.segunda)}
        <small class="suave">Negrito, itálico e grifo no texto: &lt;b&gt;, &lt;i&gt; e &lt;mark&gt;. A lei grifada, a peça de explorar e o mapa mudam pela ficha da aula.</small>
        <p class="erro-f" id="be-erro" role="alert"></p><span class="linha" style="justify-content:flex-start;margin-top:8px"><button class="botao pet mini" data-ac="au-salvar" data-v="${b.id}">Salvar o bloco</button><button class="botao sec mini" data-ac="au-desistir">Cancelar</button></span></div>`;
    }
    const dirige = pode && organiza() && !U.editando;
    return `<div class="sub au-b" id="au-b${k + 1}"><div class="linha"><small class="au-r">Bloco ${k + 1} · ${MOLDE[b.molde]} · ${b.min} min</small>${pode && !U.editando ? `<button class="botao sec mini" data-ac="au-editar" data-v="${b.id}">Editar o texto</button>` : ''}</div>
      <div class="linha" style="justify-content:flex-start;flex-wrap:wrap">${valeChip(b)}${b.outros_temas.length ? `<span class="chip a">também em ${plural(b.outros_temas.length, 'outro tema', 'outros temas')}</span>` : ''}${dirige ? `<label class="au-dir">Vale para <select data-dir="${b.id}" aria-label="Para quem o bloco ${k + 1} vale"><option value="">Todas as mentorias</option>${carreiras().map(c => `<option value="${c.id}" ${c.id === b.carreira_id ? 'selected' : ''}>Só ${esc(c.nome)}</option>`).join('')}</select></label>` : ''}</div>
      ${b.outros_temas.length ? `<small class="suave">Este bloco também está na aula de: ${b.outros_temas.map(esc).join('; ')}.${pode ? ' Se você mexer nele aqui, esta aula ganha uma cópia, e a outra aula não muda.' : ''}</small>` : ''}
      ${((U.ficha && U.ficha.avisos) || []).filter(x => x.bloco === k + 1).map(x => `<p class="nota ge-av"><b>A conferência automática pede atenção.</b> ${esc(x.texto)}</p>`).join('')}
      <h3>${esc(b.titulo)}</h3>
      ${b.paragrafos.map(p => `<p>${p.texto}</p>${p.outro_jeito ? `<p class="au-oj"><b>De outro jeito.</b> ${p.outro_jeito}</p>` : ''}${p.apostila ? `<p class="au-oj"><b>Na apostila.</b> ${p.apostila}</p>` : ''}${p.cartao ? `<p class="au-ct"><b>Cartão.</b> ${esc(p.cartao.frente)} <b>→</b> ${esc(p.cartao.verso)}</p>` : ''}`).join('')}
      ${leiHtml(b.lei)}${pecaHtml(b)}
      ${pergHtml('Pergunta de fecho', b.pergunta)}${pergHtml('Segunda pergunta, para quem errar', b.segunda)}</div>`;
  }
  function folhaHtml() {
    const x = U.ficha;
    if (!x) return `<div class="veu" data-ac="fecha"><div class="folha" role="dialog" aria-label="Aula" style="width:min(100%,760px)"><p class="espera">Abrindo a aula…</p></div></div>`;
    const a = x.aula, f = x.ficha, sit = a.situacao, ass = U.dados && U.dados.assuntos.find(s => s.id === a.assunto_id), obs = ass && ass.pedido && ass.pedido.observacao;
    const pode = revisa() && (sit === 'rascunho' || sit === 'em_revisao'), min = f.blocos.reduce((s, b) => s + b.min, 0);
    const chip = { rascunho: ['Em preparo', ''], em_revisao: ['Em revisão', 'l'], publicada: ['No ar', 'v'], substituida: ['Fora do ar', 'e'] }[sit];
    let pe = '';
    if (!U.editando) {
      if (sit === 'rascunho' && organiza()) pe = `<div class="linha"><span class="linha"><button class="sair" style="margin:0" data-ac="au-descartar" data-v="${a.id}">descartar esta aula</button><button class="botao sec mini" data-ac="au-montar" data-v="${a.assunto_id}">Mudar a montagem</button></span><button class="botao" data-ac="au-enviar" data-v="${a.id}">Enviar ao revisor</button></div>`;
      else if (sit === 'em_revisao' && revisa()) pe = U.devolvendo
        ? `<label class="campo">O que precisa mudar<textarea id="au-obs" rows="3" maxlength="1500"></textarea></label><p class="erro-f" id="au-obs-erro" role="alert"></p><div class="linha"><button class="botao sec mini" data-ac="au-nao-devolver">Cancelar</button><button class="botao pet mini" data-ac="au-devolver-ok" data-v="${a.id}">Devolver para ajuste</button></div>`
        : `<div class="linha"><button class="botao sec mini" data-ac="au-devolver">Devolver para ajuste</button><button class="botao" data-ac="au-publicar" data-v="${a.id}">Aprovar e publicar</button></div>`;
      else if (sit === 'publicada' && organiza()) pe = `<div class="linha"><button class="sair" style="margin:0" data-ac="au-retirar" data-v="${a.id}">tirar do ar</button><button class="botao sec mini" data-ac="au-nova" data-v="${a.assunto_id}">Abrir versão nova para corrigir</button></div>`;
    }
    return `<div class="veu" data-ac="fecha"><div class="folha au-fo" role="dialog" aria-label="Aula em blocos" style="width:min(100%,760px)">
      <div class="linha" style="align-items:flex-start"><div><small>${esc(a.disciplina)} · ${esc(a.assunto)}</small><h2>${esc(f.titulo || a.assunto)}</h2>${f.fonte ? `<small>${esc(f.fonte)}</small>` : ''}</div><button class="botao sec mini" data-ac="fecha">Fechar</button></div>
      <div class="linha" style="justify-content:flex-start;flex-wrap:wrap"><span class="chip ${chip[1]}">${chip[0]}</span><span class="chip">versão ${a.versao}</span><span class="chip">${TAMANHO[f.tamanho]}</span><span class="chip">${plural(f.blocos.length, 'bloco', 'blocos')} · ${min} min</span>${f.blocos.some(b => b.carreira) ? `<span class="chip l">${plural(f.blocos.filter(b => b.carreira).length, 'bloco direcionado', 'blocos direcionados')}</span>` : ''}${f.blocos.some(b => b.molde === 'resumo') ? '' : '<span class="chip e">sem bloco de resumo</span>'}${a.revisada_por ? `<small class="suave">aprovada por ${esc(a.revisada_por)} em ${esc(quando(a.publicada_em))}</small>` : ''}</div>
      ${obs && sit === 'rascunho' ? `<p class="nota"><b>Devolvida pelo revisor.</b> ${esc(obs)}</p>` : ''}
      ${x.gerada && sit !== 'publicada' && sit !== 'substituida' ? `<p class="nota"><b>Gerada pela plataforma${x.gerada.em_lote ? ', em lote,' : ''}</b> em ${esc(quando(x.gerada.em))}${x.gerada.lei ? `, com o texto de ${esc(x.gerada.lei)} lido no Planalto em ${esc(quando(x.gerada.lei_lida_em))}` : ', sem texto de lei: o conteúdo vem das regras da disciplina e precisa do olho de quem ensina a matéria'}. ${x.avisos.length ? `A conferência automática deixou ${plural(x.avisos.length, 'ponto', 'pontos')} para você olhar, no bloco de cada um.` : 'A conferência automática não deixou ponto em aberto.'} Custo: R$ ${Number(x.gerada.custo || 0).toFixed(2).replace('.', ',')}.${x.gerada.em_lote ? ' No lote, ninguém conferiu a lei nem o plano antes da escrita: veja se a aula cobre o tema inteiro.' : ''}</p>${x.avisos.filter(v => !v.bloco).map(v => `<p class="nota ge-av"><b>A conferência automática pede atenção.</b> ${esc(v.texto)}</p>`).join('')}` : ''}
      <p class="nota"><b>Uma aula, várias mentorias.</b> O bloco marcado "todas as mentorias" aparece para qualquer mentoria que tenha este assunto no edital. O bloco marcado com uma carreira só aparece para as mentorias dela.</p>
      ${pode && a.tem_no_ar ? '<p class="nota"><b>Versão nova.</b> Os blocos são os mesmos da aula que está no ar. O bloco que você mexer ganha uma cópia só nesta versão. Os outros continuam os mesmos, com os cartões e as respostas que os alunos já deram.</p>' : ''}
      ${f.blocos.map((b, k) => blocoHtml(b, k, pode)).join('')}
      <div class="sub au-b"><small class="au-r">Mapa mental</small><ul class="au-mm"><li><b>${esc(f.titulo || a.assunto)}</b><ul>${f.mapa.ramos.map(noHtml).join('')}</ul></li></ul>${f.lembrete ? `<p class="au-ct"><b>Para lembrar na prova.</b> ${esc(f.lembrete.frase)}${f.lembrete.nota ? ' · ' + esc(f.lembrete.nota) : ''}</p>` : ''}</div>
      ${!revisa() && (sit === 'rascunho' || sit === 'em_revisao') ? '<p class="nota"><b>Revisão.</b> Editar, devolver e publicar ficam com o nome de quem revisou, então só aparecem para quem entra com o próprio login.</p>' : ''}
      ${pe}</div></div>`;
  }

  // ---------- Revisão em sequência: uma aula atrás da outra, sem voltar à lista
  // A aula devolvida espera ajuste, não revisão: fica fora da fila até alguém mexer e enviar de novo.
  const devolvida = a => !!(a.rascunho && a.rascunho.situacao === 'rascunho' && a.pedido && a.pedido.observacao);
  // Quem organiza a produção revisa direto a aula em preparo. Quem só revisa vê as que foram enviadas a ele.
  const paraRevisar = a => !!a.rascunho && (a.rascunho.situacao === 'em_revisao' || (organiza() && !devolvida(a)));
  // Uma disciplina de cada vez; dentro dela, primeiro o que já foi enviado ao revisor e o que mais cai.
  const ordemRev = (x, y) => (x.disciplina_ordem - y.disciplina_ordem) || ((y.rascunho.situacao === 'em_revisao') - (x.rascunho.situacao === 'em_revisao')) || (y.caiu - x.caiu) || (x.ordem - y.ordem);
  const seqPend = () => U.seq.itens.filter(i => (!U.seq.disc || i.disciplina === U.seq.disc) && (!i.feito || i.feito === 'pulada'));
  const seqConta = c => U.seq.itens.filter(i => i.feito === c).length;

  function revFaixa() {
    if (!U.dados) return '';
    const A = U.dados.assuntos, f = A.filter(paraRevisar), dev = organiza() ? A.filter(devolvida).length : 0;
    if (!f.length && !dev) return '';
    const env = f.filter(a => a.rascunho.situacao === 'em_revisao').length, prep = f.length - env, av = f.filter(a => a.rascunho.avisos > 0).length;
    const devTxt = dev ? ` ${plural(dev, 'devolvida espera', 'devolvidas esperam')} ajuste, na coluna Em preparo.` : '';
    if (!f.length) return `<div class="lt-fx"><span><b>Revisão em sequência.</b> Nenhuma aula esperando a revisão.${devTxt}</span></div>`;
    const partes = [env ? plural(env, 'enviada ao revisor', 'enviadas ao revisor') : '', prep ? `${prep} em preparo` : ''].filter(Boolean).join(' e ');
    return `<div class="lt-fx an"><span><b>Revisão em sequência.</b> ${plural(f.length, 'aula espera', 'aulas esperam')} a revisão: ${partes}.${av ? ` Em ${av}, a conferência automática marcou ponto para olhar.` : ''}${devTxt}</span><button class="botao mini" data-ac="rv-abrir">${revisa() ? 'Revisar em sequência' : 'Ver em sequência'}</button></div>`;
  }

  function seqAbre() {
    if (!U.dados) return;
    const itens = U.dados.assuntos.filter(paraRevisar).sort(ordemRev).map(a => ({ id: a.rascunho.id, disciplina: a.disciplina, nome: a.nome, sit: a.rascunho.situacao, avisos: a.rascunho.avisos || 0, sem_lei: !!a.rascunho.sem_lei, blocos: a.rascunho.blocos, min: a.rascunho.min, feito: '' }));
    if (!itens.length) { torrada('Nenhuma aula esperando a revisão.'); return; }
    U.mont = null; U.seq = { itens, disc: '', pos: 0, lista: false, tudo: false, trava: false, fim: false, subir: true };
    seqMostra();
  }
  // Abre a aula da vez. O botão de aprovar fica travado por um instante, para um clique dobrado não aprovar a aula seguinte sem leitura.
  function seqMostra() {
    const q = U.seq, p = seqPend();
    U.ficha = null; U.editando = null; U.devolvendo = false; q.subir = true; q.lista = false; clearTimeout(q.rel);
    if (q.pos < 0) q.pos = 0;
    if (q.pos >= p.length) { q.fim = true; U.aberto = null; S.folha = { tipo: 'aulas' }; desenhaFolha(); return; }
    q.fim = false; q.trava = true;
    // A trava conta a partir do momento em que a aula aparece na tela.
    const id = p[q.pos].id; U.aberto = null;
    abre(id, true).then(() => { if (U.seq !== q || U.aberto !== id) return; q.rel = setTimeout(() => { q.trava = false; if (U.seq === q && S.folha && S.folha.tipo === 'aulas' && !U.editando && !U.devolvendo) desenhaFolha(); }, 1200); });
  }
  async function seqDecide(tipo, obs) {
    const q = U.seq, it = seqPend()[q.pos]; if (!it || U.ocupado || !U.ficha) return;
    U.ocupado = true; desenhaFolha();
    try { await uapi(tipo === 'aprovada' ? 'publicar' : 'devolver', { aula_id: it.id, observacao: obs }); }
    catch (e) { U.ocupado = false; torrada(e.message); desenhaFolha(); return; }
    U.ocupado = false; it.feito = tipo; // a aula sai da fila e a seguinte ocupa o lugar dela
    torrada(tipo === 'aprovada' ? 'Aula publicada. Ela já aparece para o aluno.' : 'Aula devolvida para ajuste.');
    carrega();
    if (U.seq === q && S.folha) seqMostra();
  }

  const seqLinha = (it, k, atual) => `<button class="rv-l ${k === atual ? 'at' : ''}" data-ac="rv-ir" data-v="${k}"><span><b>${esc(CURTO[it.disciplina] || it.disciplina)} · ${esc(it.nome)}</b><small>${it.sit === 'em_revisao' ? 'Enviada ao revisor' : 'Em preparo'} · ${plural(it.blocos, 'bloco', 'blocos')} · ${it.min} min${it.sem_lei ? ' · sem texto de lei' : ''}</small></span><span class="linha" style="flex:0 0 auto">${it.avisos ? `<span class="chip l">${plural(it.avisos, 'ponto', 'pontos')}</span>` : ''}${it.feito === 'pulada' ? '<span class="chip">pulada</span>' : ''}</span></button>`;

  function seqHtml() {
    const q = U.seq, p = seqPend(), ap = seqConta('aprovada'), dv = seqConta('devolvida');
    const feitas = [ap ? plural(ap, 'aprovada', 'aprovadas') : '', dv ? plural(dv, 'devolvida', 'devolvidas') : ''].filter(Boolean).join(' · ');
    // A folha só desliza na primeira vez: de uma aula para a outra, e a cada redesenho, ela fica parada.
    const casca = (dentro) => { const parada = q.vista; q.vista = true; return `<div class="veu" data-ac="fecha"><div class="folha au-fo" role="dialog" aria-label="Revisão em sequência" style="width:min(100%,820px)${parada ? ';animation:none' : ''}">${dentro}</div></div>`; };
    const topo = (rot, tit, sub) => `<div class="linha" style="align-items:flex-start"><div><small class="au-r">${rot}</small><h2>${tit}</h2>${sub ? `<small>${sub}</small>` : ''}</div><button class="botao sec mini" data-ac="fecha">Fechar</button></div>`;
    if (q.fim || !p.length) {
      const fora = q.disc ? q.itens.filter(i => i.disciplina !== q.disc && (!i.feito || i.feito === 'pulada')).length : 0;
      return casca(`${topo('Revisão em sequência', p.length ? 'Você chegou ao fim da fila' : 'Fila terminada', q.disc ? esc(q.disc) : '')}
        <div class="meds tres-m"><div class="dest"><b class="num">${ap}</b><span>${ap === 1 ? 'aula aprovada e publicada' : 'aulas aprovadas e publicadas'}</span></div><div><b class="num">${dv}</b><span>${dv === 1 ? 'devolvida para ajuste' : 'devolvidas para ajuste'}</span></div><div class="${p.length ? 'al' : ''}"><b class="num">${p.length}</b><span>${p.length === 1 ? 'ficou sem decisão' : 'ficaram sem decisão'}</span></div></div>
        ${p.length ? '<p class="nota"><b>O que ficou.</b> As aulas que você pulou continuam na fila, do jeito que estavam.</p>' : ''}
        <div class="linha" style="justify-content:flex-start;flex-wrap:wrap">${p.length ? `<button class="botao" data-ac="rv-voltar">Voltar ${p.length === 1 ? 'à que ficou' : 'às ' + p.length + ' que ficaram'}</button>` : ''}${fora ? `<button class="botao ${p.length ? 'sec' : ''}" data-ac="rv-todas">Seguir com as ${fora} de outras disciplinas</button>` : ''}<button class="botao sec" data-ac="fecha">Fechar</button></div>`);
    }
    const it = p[q.pos], x = U.ficha, total = q.itens.filter(i => !q.disc || i.disciplina === q.disc).length, vez = `aula ${q.pos + 1} de ${p.length}${feitas ? ' · ' + feitas : ''}`;
    if (!x) return casca(`${topo('Revisão em sequência · ' + vez, esc(it.nome), esc(it.disciplina))}<div class="rv-bar"><i style="width:${pct(total - p.length, total)}%"></i></div><p class="espera">Abrindo a aula…</p>`);
    const a = x.aula, f = x.ficha, pode = revisa(), min = f.blocos.reduce((s, b) => s + b.min, 0), g = x.gerada;
    const discs = {}; q.itens.forEach(i => { if (!i.feito || i.feito === 'pulada') discs[i.disciplina] = (discs[i.disciplina] || 0) + 1; });
    const todas = Object.values(discs).reduce((s, n) => s + n, 0), mostra = q.tudo ? p : p.slice(0, 30);
    const gerais = x.avisos.filter(v => !v.bloco), porBloco = x.avisos.filter(v => v.bloco);
    const pontos = [
      ...porBloco.map(v => `<button class="rv-a" data-ac="rv-bloco" data-v="${v.bloco}"><b>Bloco ${v.bloco}.</b> ${esc(v.texto)} <span class="suave">Ir ao bloco.</span></button>`),
      ...gerais.map(v => `<p class="rv-a">${esc(v.texto)}</p>`),
      g && g.em_lote ? '<p class="rv-a">Esta aula saiu de um lote: ninguém conferiu a lei nem o plano antes da escrita. Veja se ela cobre o tema inteiro.</p>' : '',
      g && !g.lei ? '<p class="rv-a">Sem texto de lei: o conteúdo vem das regras da disciplina e precisa do olho de quem ensina a matéria.</p>' : '',
      f.blocos.some(b => b.molde === 'resumo') ? '' : '<p class="rv-a">A aula não tem bloco de resumo.</p>',
    ].filter(Boolean);
    const origem = g ? `Gerada pela plataforma em ${esc(quando(g.em))}${g.lei ? `, com o texto de ${esc(g.lei)} lido no Planalto em ${esc(quando(g.lei_lida_em))}` : ''}.` : 'Esta aula não veio do gerador, então não passou pela conferência automática.';
    const pe = U.editando ? '<div class="lt-pe"><small class="suave">Salve ou cancele a edição do bloco para decidir sobre a aula.</small></div>'
      : !pode ? `<div class="lt-pe"><div class="linha"><span class="linha"><button class="botao sec mini" data-ac="rv-ant" ${q.pos ? '' : 'disabled'}>Anterior</button><button class="botao sec mini" data-ac="rv-pular">Próxima</button></span><small class="suave">Aprovar e devolver ficam com o nome de quem revisou: aparecem para quem entra com o próprio login.</small></div></div>`
      : U.devolvendo ? `<div class="lt-pe"><label class="campo">O que precisa mudar<textarea id="au-obs" rows="3" maxlength="1500"></textarea></label><p class="erro-f" id="au-obs-erro" role="alert"></p><div class="linha"><button class="botao sec mini" data-ac="au-nao-devolver">Cancelar</button><button class="botao pet mini" data-ac="rv-devolver-ok" ${U.ocupado ? 'disabled' : ''}>Devolver e abrir a próxima</button></div></div>`
      : `<div class="lt-pe"><div class="linha" style="flex-wrap:wrap"><span class="linha"><button class="botao sec mini" data-ac="rv-ant" ${q.pos ? '' : 'disabled'}>Anterior</button><button class="botao sec mini" data-ac="rv-pular">Pular</button></span><span class="linha"><button class="botao sec mini" data-ac="au-devolver">Devolver para ajuste</button><button class="botao" data-ac="rv-aprovar" ${q.trava || U.ocupado ? 'disabled' : ''}>${U.ocupado ? 'Publicando…' : 'Aprovar e publicar'}</button></span></div><small class="suave">Aprovar publica a aula com o seu nome e abre a próxima. Pular deixa a aula na fila, como está.</small></div>`;
    return casca(`${topo('Revisão em sequência · ' + vez, esc(f.titulo || a.assunto), `${esc(a.disciplina)} · ${esc(a.assunto)}${f.fonte ? ' · ' + esc(f.fonte) : ''}`)}
      <div class="rv-bar"><i style="width:${pct(total - p.length, total)}%"></i></div>
      <div class="linha" style="justify-content:flex-start;flex-wrap:wrap;gap:8px"><label class="au-dir">Disciplina <select data-rv="disc" aria-label="Revisar uma disciplina de cada vez"><option value="">Todas (${todas})</option>${Object.keys(discs).map(d => `<option value="${esc(d)}" ${d === q.disc ? 'selected' : ''}>${esc(d)} (${discs[d]})</option>`).join('')}</select></label><button class="botao sec mini" data-ac="rv-lista" aria-expanded="${q.lista}">${q.lista ? 'Esconder a fila' : 'Ver a fila'}</button></div>
      ${q.lista ? `<div class="rv-ls">${mostra.map((i, k) => seqLinha(i, k, q.pos)).join('')}${p.length > 30 ? `<button class="sair" style="margin:8px 12px" data-ac="rv-tudo">${q.tudo ? 'mostrar só as 30 primeiras' : 'ver as outras ' + (p.length - 30) + ', na mesma ordem'}</button>` : ''}</div>` : ''}
      <div class="linha" style="justify-content:flex-start;flex-wrap:wrap"><span class="chip ${a.situacao === 'em_revisao' ? 'l' : ''}">${a.situacao === 'em_revisao' ? 'Enviada ao revisor' : 'Em preparo'}</span><span class="chip">versão ${a.versao}</span><span class="chip">${TAMANHO[f.tamanho]}</span><span class="chip">${plural(f.blocos.length, 'bloco', 'blocos')} · ${min} min</span>${f.blocos.some(b => b.carreira) ? `<span class="chip l">${plural(f.blocos.filter(b => b.carreira).length, 'bloco direcionado', 'blocos direcionados')}</span>` : ''}${a.tem_no_ar ? '<span class="chip a">a versão anterior segue no ar</span>' : ''}</div>
      <div class="rv-o ${pontos.length ? '' : 'ok'}"><div class="linha"><h3>${pontos.length ? 'Olhe primeiro' : 'Nenhum ponto marcado'}</h3>${pontos.length ? `<small class="num">${plural(pontos.length, 'ponto', 'pontos')}</small>` : ''}</div><small>${origem}${pontos.length ? '' : g ? ' A conferência automática não deixou ponto em aberto.' : ''}</small>${pontos.join('')}</div>
      ${pode && a.tem_no_ar ? '<p class="nota"><b>Versão nova.</b> O bloco que você mexer ganha uma cópia só nesta versão. Os outros continuam os mesmos, com os cartões e as respostas que os alunos já deram.</p>' : ''}
      ${f.blocos.map((b, k) => blocoHtml(b, k, pode)).join('')}
      <div class="sub au-b"><small class="au-r">Mapa mental</small><ul class="au-mm"><li><b>${esc(f.titulo || a.assunto)}</b><ul>${f.mapa.ramos.map(noHtml).join('')}</ul></li></ul>${f.lembrete ? `<p class="au-ct"><b>Para lembrar na prova.</b> ${esc(f.lembrete.frase)}${f.lembrete.nota ? ' · ' + esc(f.lembrete.nota) : ''}</p>` : ''}</div>
      ${pe}`);
  }
  ACOES['rv-abrir'] = seqAbre;
  ACOES['rv-pular'] = () => { const q = U.seq, it = seqPend()[q.pos]; if (!it || U.ocupado) return; if (!it.feito) it.feito = 'pulada'; q.pos++; seqMostra(); };
  ACOES['rv-ant'] = () => { if (U.ocupado || !U.seq.pos) return; U.seq.pos--; seqMostra(); };
  ACOES['rv-ir'] = v => { if (U.ocupado) return; U.seq.pos = +v; seqMostra(); };
  ACOES['rv-voltar'] = () => { U.seq.pos = 0; seqMostra(); };
  ACOES['rv-todas'] = () => { U.seq.disc = ''; U.seq.pos = 0; seqMostra(); };
  ACOES['rv-lista'] = () => { U.seq.lista = !U.seq.lista; desenhaFolha(); };
  ACOES['rv-tudo'] = () => { U.seq.tudo = !U.seq.tudo; desenhaFolha(); };
  ACOES['rv-bloco'] = v => { const el = document.getElementById('au-b' + v); if (!el) return; el.scrollIntoView({ block: 'start', behavior: 'smooth' }); el.classList.add('alvo'); setTimeout(() => el.classList.remove('alvo'), 1600); };
  ACOES['rv-aprovar'] = () => { if (U.seq.trava || U.editando) return; seqDecide('aprovada'); };
  ACOES['rv-devolver-ok'] = () => {
    const obs = document.getElementById('au-obs').value.trim();
    if (!obs) { document.getElementById('au-obs-erro').textContent = 'Escreva o que precisa mudar na aula.'; return; }
    seqDecide('devolvida', obs);
  };
  document.addEventListener('change', e => { if (!(e.target.dataset && e.target.dataset.rv === 'disc') || !U.seq || U.ocupado) return; U.seq.disc = e.target.value; U.seq.pos = 0; seqMostra(); });

  // ---------- Folha: montar a aula escolhendo blocos da biblioteca
  const blocoLinha = (b, extra) => `<span><b>${esc(b.titulo)}</b><small>${MOLDE[b.molde] || esc(b.molde)} · ${b.min} min${b.tema ? ' · ' + esc(b.tema) : ''}</small></span>${b.carreira ? `<span class="chip l">só ${esc(b.carreira)}</span>` : '<span class="chip v">todas</span>'}${extra}`;
  function montHtml() {
    const m = U.mont, n = m.blocos.length, min = m.blocos.reduce((s, b) => s + b.min, 0), dentro = new Set(m.blocos.map(b => b.id));
    const temas = (m.temas[m.disc] || []).filter(t => t.aula), lista = m.listas[m.tema];
    const resumoFora = m.blocos.some((b, k) => b.molde === 'resumo' && k !== n - 1);
    return `<div class="veu" data-ac="fecha"><div class="folha au-fo" role="dialog" aria-label="Montar a aula" style="width:min(100%,760px)">
      <div class="linha" style="align-items:flex-start"><div><small>Montar a aula com blocos da biblioteca</small><h2>${esc(m.nome)}</h2></div><button class="botao sec mini" data-ac="fecha">Fechar</button></div>
      <p class="nota"><b>Como funciona.</b> O bloco escolhido não é copiado: a aula aponta para ele. Se depois você mexer no texto de um bloco aqui, só esta aula ganha uma cópia. A aula só vai para o aluno depois da revisão e da publicação.</p>
      <div class="sub au-b"><div class="linha"><small class="au-r">Montagem desta aula</small><b class="num">${plural(n, 'bloco', 'blocos')} · ${min} min</b></div>
        ${n ? `<div class="bib-b mont">${m.blocos.map((b, k) => `<div><span class="num">${k + 1}</span>${blocoLinha(b, `<span class="linha"><button class="sair" style="margin:0" data-ac="mt-sobe" data-v="${k}" ${k ? '' : 'disabled'} aria-label="Subir o bloco ${k + 1}">subir</button><button class="sair" style="margin:0" data-ac="mt-desce" data-v="${k}" ${k < n - 1 ? '' : 'disabled'} aria-label="Descer o bloco ${k + 1}">descer</button><button class="sair" style="margin:0" data-ac="mt-tira" data-v="${k}">tirar</button></span>`)}</div>`).join('')}</div>` : '<p class="suave">Nenhum bloco ainda. Escolha abaixo.</p>'}
        ${resumoFora ? '<small class="am">O bloco de resumo precisa ser o último.</small>' : n >= 3 && !m.blocos.some(b => b.molde === 'resumo') ? '<small class="suave">Esta montagem não tem bloco de resumo. Você pode pôr o resumo de outra aula no fim e ajustar o texto dele depois.</small>' : ''}
        <small class="suave">A aula tem de 3 a 12 blocos.</small></div>
      <div class="sub au-b"><small class="au-r">Blocos da biblioteca</small>
        <div class="linha" style="justify-content:flex-start;flex-wrap:wrap;gap:8px"><label class="au-dir">Disciplina <select data-mt="disc">${m.discs.map(d => `<option ${d.disciplina === m.disc ? 'selected' : ''} value="${esc(d.disciplina)}">${esc(d.disciplina)} (${d.com_aula})</option>`).join('')}</select></label>
          <label class="au-dir">Tema <select data-mt="tema">${temas.map(t => `<option value="${t.id}" ${t.id === m.tema ? 'selected' : ''}>${esc(t.nome)}</option>`).join('') || '<option value="">Nenhum tema com aula nesta disciplina</option>'}</select></label></div>
        ${!m.discs.length ? '<p class="suave">Ainda não há nenhuma aula publicada na biblioteca.</p>' : !m.tema ? '' : !lista ? '<p class="espera">Carregando os blocos…</p>'
          : `<div class="bib-b mont">${lista.map((b, k) => `<div><span class="num">${k + 1}</span>${blocoLinha(b, dentro.has(b.id) ? '<span class="chip">já está na montagem</span>' : `<button class="botao sec mini" data-ac="mt-poe" data-v="${b.id}" ${n >= 12 ? 'disabled' : ''}>Adicionar</button>`)}</div>`).join('')}</div>`}</div>
      <p class="erro-f" id="mt-erro" role="alert"></p>
      <div class="linha"><small class="suave">Salvar cria a aula em preparo deste tema, ou troca a montagem da que já existe.</small><button class="botao" data-ac="mt-salvar" ${n >= 3 && n <= 12 && !resumoFora && !U.ocupado ? '' : 'disabled'}>Salvar a montagem</button></div></div></div>`;
  }
  async function montCarrega(disc) {
    const m = U.mont; m.disc = disc;
    if (!m.temas[disc]) { try { m.temas[disc] = (await uapi('biblioteca-disciplina', { disciplina: disc })).temas; } catch (e) { torrada(e.message); m.temas[disc] = []; } }
    if (U.mont !== m) return;
    const ts = m.temas[disc].filter(t => t.aula);
    await montTema(ts.some(t => t.id === m.tema) ? m.tema : (ts[0] || {}).id || null);
  }
  async function montTema(id) {
    const m = U.mont; m.tema = id; desenhaFolha();
    if (!id || m.listas[id]) return;
    try { const r = await uapi('biblioteca-tema', { assunto_id: id }); m.listas[id] = r.blocos.map(b => Object.assign(b, { tema: r.tema.nome })); } catch (e) { torrada(e.message); m.listas[id] = []; }
    if (U.mont === m) desenhaFolha();
  }
  async function montAbre(assuntoId) {
    // Chamado também da Biblioteca, que não carrega a fila: busca antes.
    let a = U.dados && U.dados.assuntos.find(x => x.id === assuntoId);
    if (!a) { try { U.dados = await uapi('fila'); calculaFaixas(); } catch (e) { torrada(e.message); return; } a = U.dados.assuntos.find(x => x.id === assuntoId); }
    if (!a) { torrada('Este tema não está na fila que o filtro mostra. Tire o filtro de mentoria.'); return; }
    U.aberto = null; U.ficha = null; U.editando = null; U.seq = null;
    const m = U.mont = { assunto_id: assuntoId, nome: `${a.disciplina} · ${a.nome}`, blocos: [], discs: [], disc: null, temas: {}, tema: null, listas: {} };
    S.folha = { tipo: 'aulas' }; desenhaFolha();
    try {
      // A aula em preparo, se já existe, abre com a montagem atual dela.
      if (a.rascunho) { const r = await uapi('aula', { aula_id: a.rascunho.id }); m.blocos = r.ficha.blocos.map(b => ({ id: b.bloco_id, titulo: b.titulo, molde: b.molde, min: b.min, carreira: b.carreira, tema: null })); }
      m.discs = (await uapi('biblioteca')).disciplinas.filter(d => d.com_aula > 0);
    } catch (e) { torrada(e.message); }
    if (U.mont !== m) return;
    // Abre na disciplina do próprio tema, se ela já tem aula; senão, na primeira que tem.
    const d0 = m.discs.find(d => d.disciplina === a.disciplina) || m.discs[0];
    if (d0) await montCarrega(d0.disciplina); else desenhaFolha();
  }

  function desenhaFolha() {
    let y = (document.querySelector('.folha') || {}).scrollTop || 0;
    if (U.seq && U.seq.subir) { y = 0; U.seq.subir = false; } // aula nova na sequência começa do alto
    document.getElementById('folha').innerHTML = U.mont ? montHtml() : U.seq ? seqHtml() : U.aberto ? folhaHtml() : '';
    const f = document.querySelector('.folha'); if (f) f.scrollTop = y;
  }
  async function abre(id, forca) {
    if (U.aberto !== id) { U.ficha = null; U.editando = null; U.devolvendo = false; }
    U.mont = null; U.aberto = id; S.folha = { tipo: 'aulas' }; desenhaFolha();
    if (!U.ficha || forca) { try { const r = await uapi('aula', { aula_id: id }); if (U.aberto === id) U.ficha = r; } catch (e) { torrada(e.message); return; } }
    if (U.aberto === id && S.folha) desenhaFolha();
  }
  function fecha() { U.aberto = null; U.ficha = null; U.editando = null; U.devolvendo = false; U.mont = null; U.seq = null; fechaFolha(); }

  // A aba fica dentro da área Produção: o pacote do assunto de um lado, a aula em blocos do outro.
  const telaPacote = TELAS.producao, entraPacote = AO_ENTRAR.producao, seloPacote = SELOS.producao;
  TELAS.producao = () => `<div class="filtros" role="tablist" aria-label="O que produzir">${[['pacote', 'Pacote do assunto'], ['aulas', 'Aula em blocos']].map(x => `<button role="tab" data-ac="au-aba" data-v="${x[0]}" aria-pressed="${U.aba === x[0]}">${x[1]}</button>`).join('')}</div>` + (U.aba === 'aulas' ? telaAulas() : telaPacote());
  AO_ENTRAR.producao = () => { entraPacote(); carrega(); };
  SELOS.producao = () => (seloPacote ? seloPacote() : 0) + (U.dados ? U.dados.assuntos.filter(a => etapa(a) === 2).length : 0);

  async function faz(acao, dados, msg, depois) {
    if (U.ocupado) return null; U.ocupado = true; let r = null;
    try { r = await uapi(acao, dados); if (msg) torrada(typeof msg === 'function' ? msg(r) : msg); } catch (e) { torrada(e.message); U.ocupado = false; return null; }
    U.ocupado = false;
    if (depois === 'fecha') fecha();
    await carrega();
    if (U.aberto && S.folha && depois !== 'fecha') await abre(U.aberto, true);
    return r;
  }
  ACOES['au-aba'] = v => { U.aba = v; render(); };
  // Da Biblioteca para a fila de aulas, já procurando o tema.
  ACOES['au-na-fila'] = v => { BUSCA = v; U.aba = 'aulas'; S.area = 'producao'; try { history.replaceState(null, '', location.pathname + '#producao'); } catch (x) {} render(); AO_ENTRAR.producao(); };
  ACOES['au-recarregar'] = () => { U.dados = null; U.erro = ''; render(); carrega(); };
  ACOES['au-tudo'] = v => { U.tudo[v] = !U.tudo[v]; redesenha(); };
  ACOES['au-pedir'] = v => faz('pedir', { assunto_id: v }, 'Pedido registrado.');
  ACOES['au-cancelar'] = v => faz('cancelar-pedido', { assunto_id: v }, 'Pedido cancelado.');
  ACOES['au-abrir'] = v => { U.seq = null; abre(v, true); };
  ACOES['au-enviar'] = v => faz('enviar-revisor', { aula_id: v }, 'Aula enviada ao revisor.');
  ACOES['au-descartar'] = v => { if (confirm('Descartar esta aula em preparo? O texto dela é apagado. A aula que estiver no ar não muda.')) faz('descartar', { aula_id: v }, 'Aula em preparo descartada.', 'fecha'); };
  ACOES['au-publicar'] = v => { if (confirm('Aprovar e publicar esta aula, com o seu nome? Ela passa a ser a tarefa da missão dos alunos neste assunto.')) faz('publicar', { aula_id: v }, r => r.substituiu ? 'Aula publicada. Ela entrou no lugar da versão anterior.' : 'Aula publicada. Ela já aparece para o aluno.'); };
  ACOES['au-devolver'] = () => { U.devolvendo = true; desenhaFolha(); const c = document.getElementById('au-obs'); if (c) c.focus(); };
  ACOES['au-nao-devolver'] = () => { U.devolvendo = false; desenhaFolha(); };
  ACOES['au-devolver-ok'] = async v => {
    const obs = document.getElementById('au-obs').value.trim();
    if (!obs) { document.getElementById('au-obs-erro').textContent = 'Escreva o que precisa mudar na aula.'; return; }
    U.devolvendo = false; await faz('devolver', { aula_id: v, observacao: obs }, 'Aula devolvida para ajuste.');
  };
  ACOES['au-retirar'] = v => { if (confirm('Tirar esta aula do ar? O assunto volta a depender da videoaula, em todas as mentorias que têm este assunto.')) faz('retirar', { aula_id: v }, 'Aula tirada do ar.', 'fecha'); };
  ACOES['au-nova'] = async v => { const r = await faz('nova-versao', { assunto_id: v }, 'Versão nova aberta, com os mesmos blocos. A aula que está no ar não muda até a nova ser publicada.', 'fecha'); if (r && r.aula_id) abre(r.aula_id); };
  ACOES['au-editar'] = v => { U.editando = v; desenhaFolha(); const c = document.getElementById('be-t'); if (c) c.focus(); };
  ACOES['au-desistir'] = () => { U.editando = null; desenhaFolha(); };
  ACOES['au-montar'] = v => montAbre(v);
  const troca = (i, j) => { const b = U.mont.blocos; [b[i], b[j]] = [b[j], b[i]]; desenhaFolha(); };
  ACOES['mt-sobe'] = v => troca(+v, +v - 1);
  ACOES['mt-desce'] = v => troca(+v, +v + 1);
  ACOES['mt-tira'] = v => { U.mont.blocos.splice(+v, 1); desenhaFolha(); };
  ACOES['mt-poe'] = v => { const m = U.mont, b = (m.listas[m.tema] || []).find(x => x.id === v); if (!b || m.blocos.length >= 12) return; const fim = m.blocos.length && m.blocos[m.blocos.length - 1].molde === 'resumo' && b.molde !== 'resumo' ? m.blocos.length - 1 : m.blocos.length; m.blocos.splice(fim, 0, b); desenhaFolha(); };
  ACOES['mt-salvar'] = async () => {
    if (U.ocupado) return; const m = U.mont; U.ocupado = true; desenhaFolha();
    try {
      const r = await uapi('montar', { assunto_id: m.assunto_id, blocos: m.blocos.map(b => b.id) });
      U.ocupado = false; U.mont = null; torrada(r.tem_resumo ? 'Montagem salva. A aula está em preparo.' : 'Montagem salva, sem bloco de resumo. A aula está em preparo.');
      await carrega(); await abre(r.aula_id, true);
    } catch (e) { U.ocupado = false; desenhaFolha(); const el = document.getElementById('mt-erro'); if (el) el.textContent = e.message; }
  };
  document.addEventListener('change', e => { const k = e.target.dataset && e.target.dataset.mt; if (!k || !U.mont) return; if (k === 'disc') { U.mont.tema = null; montCarrega(e.target.value); } else montTema(e.target.value || null); });
  document.addEventListener('change', async e => {
    const id = e.target.dataset && e.target.dataset.dir; if (!id || U.ocupado) return;
    U.ocupado = true;
    try { const r = await uapi('bloco-direcionar', { bloco_id: id, carreira_id: e.target.value || null }); torrada(!r.mudou ? 'Nada mudou.' : r.copia ? 'Direção salva. Esta aula ganhou uma cópia do bloco.' : 'Direção salva.'); } catch (x) { torrada(x.message); }
    U.ocupado = false;
    await carrega(); if (U.aberto && S.folha) await abre(U.aberto, true);
  });
  ACOES['au-salvar'] = async v => {
    if (U.ocupado) return;
    const b = U.ficha.ficha.blocos.find(x => x.id === v), val = id => document.getElementById(id).value;
    const perg = pre => ({ enunciado: val(pre + '-e'), gabarito_certo: val(pre + '-g') === 'C', comentario: val(pre + '-c') });
    const campos = { titulo: val('be-t'), min: parseInt(val('be-m'), 10), pergunta: perg('be-q1'), segunda: perg('be-q2'),
      paragrafos: b.paragrafos.map((p, j) => ({ texto: val('be-p' + j), outro_jeito: val('be-o' + j), apostila: val('be-a' + j), cartao: { frente: val('be-f' + j), verso: val('be-v' + j) } })) };
    U.ocupado = true;
    try { const r = await uapi('bloco-editar', { bloco_id: v, campos }); U.editando = null; U.ocupado = false; torrada(r.copia ? 'Bloco salvo. Esta aula ganhou uma cópia dele; a outra aula não mudou.' : 'Bloco salvo.'); await carrega(); await abre(U.aberto, true); }
    catch (e) { U.ocupado = false; const el = document.getElementById('be-erro'); if (el) el.textContent = e.message; }
  };
})();
