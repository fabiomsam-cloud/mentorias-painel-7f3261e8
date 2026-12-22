// Painel das mentorias Elite, área Cobertura: o que cada assunto do edital já tem.
// Só leitura. Usa as ferramentas de painel.js (api, esc, plural, pct, torrada, render, S, CURTO, CONFIG, TELAS, AO_ENTRAR, ACOES, SELOS).
(function () {
  const C = { dados: null, erro: '', filtro: 'todos', aberto: null, detalhe: {} };
  const capi = (acao, dados) => api(acao, Object.assign({ mentoria: CONFIG.mentoria }, dados || {}), 'cobertura');
  const FAIXA = [['Baixa', ''], ['Média', 'a'], ['Alta', 'l'], ['Muito alta', 'f']];
  const redesenha = () => { if (S.area === 'cobertura') render(true); };
  const minutos = s => s ? Math.max(1, Math.round(s / 60)) + ' min' : '';

  // Situação de um assunto: explicação, pacote e se já entra no plano.
  function situacao(a) {
    const m = C.dados.minimos;
    const expl = a.aula === 2 || a.videos > 0;
    const cheio = a.perguntas >= m.perguntas && a.cartoes >= m.cartoes && a.questoes >= m.questoes;
    const algum = a.perguntas + a.cartoes + a.questoes > 0;
    return { expl, pac: cheio ? 2 : algum ? 1 : 0, plano: expl && cheio };
  }
  // Frequência na banca: quatro faixas, pela posição entre os assuntos que já caíram nas provas conferidas.
  function calculaFaixas() {
    const caiu = C.dados.assuntos.filter(a => a.caiu > 0).sort((x, y) => y.caiu - x.caiu);
    C.faixa = {};
    caiu.forEach((a, i) => { C.faixa[a.id] = 3 - Math.min(3, Math.floor(i / caiu.length * 4)); });
    C.temFaixa = caiu.length > 0;
  }
  const falta = (a, s) => [!s.expl ? 'explicação (aula em blocos ou videoaula)' : '', s.pac < 2 ? 'pacote de perguntas' : ''].filter(Boolean);

  async function carrega() {
    try { C.dados = await capi('mapa'); C.erro = ''; calculaFaixas(); } catch (e) { C.erro = e.message; }
    redesenha();
  }

  function quadro(a) {
    const s = situacao(a), m = C.dados.minimos, f = C.faixa[a.id];
    const pacParcial = s.pac === 1 || (a.perguntas >= m.perguntas && s.pac < 2);
    return `<button class="tile ${s.plano ? 'no' : !s.expl ? 'des' : ''}" data-ac="cb-abre" data-v="${a.id}"><span><b>${a.cod && !a.desdobramento ? esc(a.cod) + '. ' : ''}${esc(a.nome)}</b></span>
      <span class="tres"><span class="pt ${a.aula === 2 ? 's' : a.aula === 1 ? 'm' : ''}">blocos</span><span class="pt ${a.videos ? 's' : ''}">vídeo${a.videos ? ' ' + a.videos : ''}</span><span class="pt ${s.pac === 2 ? 's' : pacParcial ? 'm' : ''}">perguntas</span></span>
      <span class="linha">${f != null ? `<span class="chip ${FAIXA[f][1]}">${FAIXA[f][0]}</span>` : '<span></span>'}<small>${s.plano ? 'no plano' : !s.expl ? 'descoberto' : 'falta o pacote'}</small></span></button>`;
  }

  TELAS.cobertura = function () {
    const topo = m => `<div class="topo"><div><div class="rot">Cobertura</div><h1>O que cada assunto do edital já tem</h1><p>Um assunto entra no plano do aluno quando tem explicação (aula em blocos ou videoaula) e o pacote completo${m ? `: ${plural(m.perguntas, 'pergunta', 'perguntas')}, ${plural(m.cartoes, 'cartão', 'cartões')} e ${plural(m.questoes, 'questão', 'questões')}` : ''}. O conteúdo é produzido no painel geral e vale para todas as mentorias que usam o tema.</p></div><button class="botao" data-ac="cb-ir" data-v="producao">Produzir o que falta</button></div>`;
    if (C.erro) return topo() + `<section class="cartao"><h2>Não deu para carregar a cobertura</h2><p>${esc(C.erro)}</p><div><button class="botao pet" data-ac="cb-recarregar">Tentar de novo</button></div></section>`;
    if (!C.dados) return topo() + '<p class="espera">Carregando a cobertura…</p>';
    const A = C.dados.assuntos, sit = A.map(a => [a, situacao(a)]);
    const np = sit.filter(x => x[1].plano).length, des = sit.filter(x => !x[1].expl).length, sp = sit.filter(x => x[1].expl && x[1].pac < 2).length;
    const filtros = [['todos', 'Todos'], ['des', 'Descobertos'], ['pac', 'Falta o pacote'], ['plano', 'No plano']].concat(C.temFaixa ? [['alta', 'Frequência alta']] : []);
    const passa = { todos: () => true, des: (a, s) => !s.expl, pac: (a, s) => s.expl && s.pac < 2, plano: (a, s) => s.plano, alta: a => C.faixa[a.id] >= 2 }[C.filtro] || (() => true);
    const discs = [];
    A.forEach(a => { if (!discs.includes(a.disciplina)) discs.push(a.disciplina); });
    const grupos = discs.map(d => {
      const todos = sit.filter(x => x[0].disciplina === d), l = todos.filter(x => passa(x[0], x[1]));
      if (!l.length) return '';
      return `<div class="dgrupo"><div class="linha"><h3>${esc(d)}</h3><small class="num">${todos.filter(x => x[1].plano).length} de ${todos.length} no plano</small></div><div class="tiles">${l.map(x => quadro(x[0])).join('')}</div></div>`;
    }).join('');
    return topo(C.dados.minimos) + `
      <section class="cartao">
        <div class="meds"><div class="dest"><b class="num">${np} de ${A.length}</b><span>assuntos prontos para o plano</span></div><div class="${des ? 'al' : ''}"><b class="num">${des}</b><span>descobertos: o edital pede e não há aula nem vídeo</span></div><div><b class="num">${sp}</b><span>têm explicação e ainda esperam o pacote de perguntas</span></div><div><b class="num">${C.dados.provas_conferidas}</b><span>${C.dados.provas_conferidas === 1 ? 'prova conferida alimenta' : 'provas conferidas alimentam'} a frequência na banca</span></div></div>
        <div><div class="linha" style="margin-bottom:6px"><small>Edital pronto para o plano</small><b class="num">${pct(np, A.length)}%</b></div><div class="trilho ${np === A.length ? 'v' : ''}"><b style="width:${pct(np, A.length)}%"></b></div></div>
        ${C.temFaixa ? '' : '<p class="nota"><b>Frequência na banca.</b> Ainda não há prova conferida, então os assuntos aparecem sem a faixa de frequência. Ela entra sozinha quando a primeira prova for conferida na área Provas.</p>'}
        <p class="nota"><b>Largada do teste.</b> A conta das quatro primeiras semanas do plano entra junto com o motor do plano, que é quem diz quais assuntos caem nessas semanas.</p>
      </section>
      <section class="cartao">
        <div class="filtros" role="group" aria-label="Filtro">${filtros.map(x => `<button data-ac="cb-filtro" data-v="${x[0]}" aria-pressed="${C.filtro === x[0]}">${x[1]}</button>`).join('')}</div>
        <div class="leg"><span><i style="background:var(--certo);border-color:var(--certo)"></i>tem</span><span><i style="background:var(--laranja);border-color:var(--laranja)"></i>em andamento</span><span><i style="background:var(--cinza-2)"></i>não tem</span><span><i style="background:var(--laranja-fraco);border-color:var(--laranja)"></i>assunto descoberto</span><span><i style="background:var(--certo-fraco);border-color:var(--certo)"></i>assunto no plano</span></div>
        <div>${grupos || '<p class="suave">Nenhum assunto neste filtro.</p>'}</div>
      </section>`;
  };

  function folhaHtml() {
    const a = C.dados.assuntos.find(x => x.id === C.aberto); if (!a) return '';
    const s = situacao(a), m = C.dados.minimos, d = C.detalhe[a.id], fa = falta(a, s), f = C.faixa[a.id];
    const conta = (tem, min, um, varios) => `${tem} de ${min} ${min === 1 ? um : varios}`;
    return `<div class="veu" data-ac="fecha"><div class="folha" role="dialog" aria-label="Detalhe do assunto">
      <div class="linha" style="align-items:flex-start"><div><small>${esc(a.disciplina)}</small><h2>${a.cod && !a.desdobramento ? esc(a.cod) + '. ' : ''}${esc(a.nome)}</h2></div><button class="botao sec mini" data-ac="fecha">Fechar</button></div>
      <div class="linha" style="justify-content:flex-start">${f != null ? `<span class="chip ${FAIXA[f][1]}">Frequência ${FAIXA[f][0].toLowerCase()}</span>` : ''}<span class="chip ${s.plano ? 'v' : !s.expl ? 'l' : ''}">${s.plano ? 'No plano' : !s.expl ? 'Descoberto' : 'Falta o pacote'}</span>${a.desdobramento ? '<span class="chip">Desdobramento da casa</span>' : ''}</div>
      <div class="kv"><div><b>Aula em blocos</b><span>${['Não tem', 'Em produção', 'Publicada'][a.aula]}</span></div>
        <div><b>Videoaulas</b><span>${a.videos ? plural(a.videos, 'ligada', 'ligadas') : 'Nenhuma ligada'}</span></div>
        <div><b>Pacote</b><span>${conta(a.perguntas, m.perguntas, 'pergunta', 'perguntas')}, ${conta(a.cartoes, m.cartoes, 'cartão', 'cartões')} e ${conta(a.questoes, m.questoes, 'questão', 'questões')}</span></div>
        <div><b>Já caiu</b><span>${a.caiu ? plural(a.caiu, 'item', 'itens') + ' nas provas conferidas' : (C.dados.provas_conferidas ? 'Não caiu nas provas conferidas' : 'Sem prova conferida ainda')}</span></div>
        <div><b>Falta</b><span>${fa.length ? fa.join(' e ') : 'Nada. O assunto já entra no plano.'}</span></div></div>
      ${!d ? '<p class="espera">Carregando o detalhe…</p>' : `
        ${d.videos.length ? `<div><h3>Videoaulas ligadas</h3>${d.videos.map(v => `<div class="sub">${esc(v.titulo)}<br><small class="suave">${[v.pasta, minutos(v.duracao_seg), v.professor].filter(Boolean).map(esc).join(' · ')}</small></div>`).join('')}</div>` : ''}
        ${d.provas.length ? `<div><h3>Onde já caiu</h3>${d.provas.map(p => `<div class="sub">${esc(p.banca)} ${esc(p.ano)} · ${esc(p.cargo)} <small class="suave">· ${plural(p.itens, 'item', 'itens')}</small></div>`).join('')}</div>` : ''}
        <div><h3>Linhas da ficha neste assunto</h3>${d.linhas.map(l => `<div class="sub"><small class="num">${esc(l.codigo)}</small> ${l.cod_subitem ? `<b>${esc(l.cod_subitem)}</b> ` : ''}${esc(l.subitem || l.assunto)}${l.conferida ? ' <span class="chip v">conferida</span>' : ''}</div>`).join('')}</div>`}
      ${!a.videos ? '<button class="botao sec" data-ac="cb-ir" data-v="acervo">Procurar videoaula no Acervo</button>' : ''}
    </div></div>`;
  }
  function desenhaFolha() { document.getElementById('folha').innerHTML = folhaHtml(); }

  AO_ENTRAR.cobertura = carrega;
  SELOS.cobertura = () => 0;
  ACOES['cb-recarregar'] = () => { C.dados = null; C.erro = ''; render(); carrega(); };
  ACOES['cb-filtro'] = v => { C.filtro = v; redesenha(); };
  ACOES['cb-abre'] = async v => {
    C.aberto = v; S.folha = { tipo: 'cobertura' }; desenhaFolha();
    if (!C.detalhe[v]) { try { C.detalhe[v] = await capi('assunto', { assunto_id: v }); } catch (e) { torrada(e.message); return; } }
    if (C.aberto === v && S.folha) desenhaFolha();
  };
  // Produção, videoaulas e provas são do painel geral: o botão leva para lá, já mostrando só o que esta mentoria usa.
  ACOES['cb-ir'] = v => { fechaFolha(); if (DA_CASA.includes(v)) paraCasa(v); else { const b = document.querySelector(`#nav button[data-v="${v}"]`); if (b) b.click(); } };
})();
