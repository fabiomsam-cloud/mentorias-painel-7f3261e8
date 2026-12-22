// Painel das mentorias Elite, área Biblioteca: o acervo geral, que não pertence a nenhuma mentoria.
// Tema, aula, bloco, pergunta, cartão e questão ficam aqui uma vez só. Cada mentoria usa o que o edital dela pede.
// Usa as ferramentas de painel.js (api, esc, plural, torrada, render, S, CURTO, TELAS, AO_ENTRAR, ACOES).
(function () {
  const B = { d: null, erro: '', disc: null, temas: {}, aberto: null, blocos: {} };
  const bapi = (acao, dados) => api(acao, dados || {}, 'aulas');
  const MOLDE = { explicacao: 'Explicação', simulador: 'Simulador', classifique: 'Classifique', linha_do_tempo: 'Linha do tempo', tabela_de_numeros: 'Tabela de números', pegadinha_da_banca: 'Pegadinha da banca', resumo: 'Resumo' };
  const redesenha = () => { if (S.area === 'biblioteca') render(true); };

  async function carrega() {
    try { B.d = await bapi('biblioteca'); B.erro = ''; } catch (e) { B.erro = e.message; redesenha(); return; }
    // Abre na primeira disciplina que já tem aula; sem nenhuma, na primeira da lista.
    if (!B.disc && B.d.disciplinas.length) B.disc = (B.d.disciplinas.find(d => d.com_aula) || B.d.disciplinas[0]).disciplina;
    redesenha();
    if (B.disc) carregaTemas(B.disc);
  }
  async function carregaTemas(disc) {
    B.disc = disc; B.aberto = null; redesenha();
    if (B.temas[disc]) return;
    try { B.temas[disc] = (await bapi('biblioteca-disciplina', { disciplina: disc })).temas; } catch (e) { torrada(e.message); }
    redesenha();
  }
  async function abreTema(id) {
    B.aberto = B.aberto === id ? null : id; redesenha();
    if (!B.aberto || B.blocos[id]) return;
    try { B.blocos[id] = (await bapi('biblioteca-tema', { assunto_id: id })).blocos; } catch (e) { torrada(e.message); }
    redesenha();
  }

  function blocosHtml(id) {
    const bs = B.blocos[id];
    if (!bs) return '<p class="espera">Carregando os blocos…</p>';
    if (!bs.length) return '<p class="suave">Nenhum bloco no ar neste tema.</p>';
    return `<div class="bib-b">${bs.map((b, k) => `<div><span class="num">${k + 1}</span><span><b>${esc(b.titulo)}</b><small>${MOLDE[b.molde] || esc(b.molde)} · ${b.min} min · ${plural(b.cartoes, 'cartão', 'cartões')}${b.aulas > 1 ? ' · em ' + b.aulas + ' aulas' : ''}</small></span>${b.carreira ? `<span class="chip l">só ${esc(b.carreira)}</span>` : '<span class="chip v">todas as mentorias</span>'}</div>`).join('')}</div>`;
  }
  function temaHtml(t) {
    const au = t.aula, ab = B.aberto === t.id;
    const estado = (au ? `<span class="chip v">aula no ar</span>` : t.videos > 0 ? '<span class="chip">só vídeo</span>' : '<span class="chip l">sem explicação</span>')
      + (t.preparo ? `<span class="chip a">${t.preparo === 'em_revisao' ? 'aula em revisão' : 'aula em preparo'}</span>` : t.gerando ? '<span class="chip a">sendo gerada</span>' : t.pedido ? '<span class="chip a">aula pedida</span>' : '');
    // O que dá para fazer com o tema daqui mesmo, sem abrir mentoria nenhuma.
    const org = eu().perfis.some(p => p === 'administrador' || p === 'pedagogico');
    const fazer = (t.preparo ? `<button class="botao sec mini" data-ac="au-abrir" data-v="${t.preparo_id}">Abrir a aula em preparo</button>`
        : !au && org ? `<button class="botao mini" data-ac="ge-abrir" data-v="${t.id}">${t.gerando ? 'Continuar a geração' : 'Gerar aula com a IA'}</button><button class="botao sec mini" data-ac="bib-montar" data-v="${t.id}">Montar com blocos</button>${t.gerando ? '' : `<button class="sair" style="margin:0" data-ac="dv-abrir" data-v="${t.id}">dividir o tema</button>`}` : '')
      + `<button class="botao sec mini" data-ac="au-na-fila" data-v="${esc(t.nome)}">Ver na Produção</button>`;
    const pecas = [au ? `${plural(au.blocos, 'bloco', 'blocos')}${au.direcionados ? ', ' + au.direcionados + (au.direcionados === 1 ? ' direcionado' : ' direcionados') : ''}` : '', plural(t.perguntas, 'pergunta', 'perguntas'), plural(t.cartoes, 'cartão', 'cartões'),
      `${t.questoes_ce} ${t.questoes_ce === 1 ? 'questão' : 'questões'} de certo ou errado`, `${t.questoes_me} de múltipla escolha`].filter(Boolean).join(' · ');
    return `<div class="it bib-t"><span class="t">${esc(t.nome)}<small>${pecas}</small><small>${t.mentorias.length ? 'Usado em: ' + t.mentorias.map(esc).join(', ') : 'Nenhuma mentoria usa este tema ainda.'}</small></span>
      <span class="ac">${estado}${au ? `<button class="botao sec mini" data-ac="bib-tema" data-v="${t.id}" aria-expanded="${ab}">${ab ? 'Fechar os blocos' : 'Ver os blocos'}</button>` : ''}${fazer}</span>
      ${ab ? blocosHtml(t.id) : ''}</div>`;
  }

  TELAS.biblioteca = function () {
    const topo = `<div class="topo"><div><div class="rot">Biblioteca</div><h1>O acervo geral, que serve a todas as mentorias</h1><p>Tema, aula, bloco, pergunta, cartão e questão não pertencem a nenhuma mentoria. Ficam aqui uma vez só, e cada mentoria usa o que o edital dela pede. O que é exclusivo de um concurso entra como bloco direcionado à carreira dele.</p></div></div>`;
    if (B.erro) return topo + `<section class="cartao"><h2>Não deu para carregar a biblioteca</h2><p>${esc(B.erro)}</p><div><button class="botao pet" data-ac="bib-recarregar">Tentar de novo</button></div></section>`;
    const d = B.d; if (!d) return topo + '<p class="espera">Carregando a biblioteca…</p>';
    const ds = d.disciplinas, soma = k => ds.reduce((s, x) => s + x[k], 0), temas = B.temas[B.disc];
    return topo + `
      <section class="cartao"><div class="meds"><div class="dest"><b class="num">${soma('temas')}</b><span>temas na biblioteca, em ${plural(ds.length, 'disciplina', 'disciplinas')}</span></div><div><b class="num">${soma('com_aula')}</b><span>${soma('com_aula') === 1 ? 'tema com aula em blocos no ar' : 'temas com aula em blocos no ar'}</span></div><div><b class="num">${soma('blocos')}</b><span>blocos no ar</span></div><div><b class="num">${d.carreiras.length}</b><span>${d.carreiras.length === 1 ? 'carreira' : 'carreiras'} para direcionar bloco${d.carreiras.length ? ': ' + d.carreiras.map(c => esc(c.nome)).join(', ') : ''}</span></div></div>
        <p class="nota"><b>Produzir daqui.</b> Cada tema tem os botões para gerar a aula com a IA, montar com blocos de outras aulas ou abrir a fila da Produção já no tema. Não é preciso abrir nenhuma mentoria: o que for publicado vale para todas as que usam o tema.</p>${typeof loteFaixa === 'function' ? loteFaixa() : ''}
        <p class="nota"><b>Como uma mentoria nova aproveita isto.</b> Quando o edital dela pede um tema que já está aqui, a aula, os cartões e as perguntas já valem para ela. As questões entram pelo formato da banca: a mentoria de certo ou errado só usa as de certo ou errado, e a de múltipla escolha, as de múltipla escolha.</p></section>
      <section class="cartao">
        <div class="linha"><h2>Temas por disciplina</h2><small class="suave">Os números são do acervo, não de uma mentoria.</small></div>
        <div class="filtros" role="group" aria-label="Disciplina">${ds.map(x => `<button data-ac="bib-disc" data-v="${esc(x.disciplina)}" aria-pressed="${x.disciplina === B.disc}">${esc(CURTO[x.disciplina] || x.disciplina)}${x.com_aula ? ` <i class="num">${x.com_aula}</i>` : ''}</button>`).join('')}</div>
        ${temas ? temas.map(temaHtml).join('') || '<p class="suave">Nenhum tema nesta disciplina.</p>' : '<p class="espera">Carregando os temas…</p>'}
      </section>`;
  };

  AO_ENTRAR.biblioteca = carrega;
  ACOES['bib-recarregar'] = () => { B.d = null; B.erro = ''; B.temas = {}; B.blocos = {}; render(); carrega(); };
  ACOES['bib-disc'] = v => carregaTemas(v);
  ACOES['bib-tema'] = v => abreTema(v);
  // Pedir e montar usam as mesmas ações da Produção. Depois, a lista de temas da disciplina é buscada de novo.
  const recarregaDisc = async () => { delete B.temas[B.disc]; try { B.temas[B.disc] = (await bapi('biblioteca-disciplina', { disciplina: B.disc })).temas; } catch (e) {} redesenha(); };
  ACOES['bib-atualiza'] = () => { if (B.disc) recarregaDisc(); };
  ACOES['bib-pedir'] = async v => { try { const r = await bapi('pedir', { assunto_id: v }); torrada(r.pedido === 'ja_existe' ? 'Este tema já tem pedido ou aula em preparo.' : 'Pedido registrado. Ele aparece na Produção.'); } catch (e) { torrada(e.message); } recarregaDisc(); };
  ACOES['bib-montar'] = v => { if (FILTRO) { guardaFiltro(''); FILTRO = ''; } ACOES['au-montar'](v); };
})();
