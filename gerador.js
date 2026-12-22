// Painel das mentorias Elite: o gerador de aulas. A plataforma busca a lei na fonte oficial, monta o plano para a equipe aprovar,
// escreve os blocos, confere, conserta e entrega a aula como "em preparo", com as perguntas e as questões do tema.
// Abre a partir da Produção (aba Aula em blocos) e da Biblioteca. Usa as ferramentas de painel.js (api, esc, plural, torrada, quando, eu, S, ACOES).
(function () {
  const G = { tema: null, d: null, erro: '', ocupado: '', rodando: false, passos: [], fontes: null, sujo: false, pedido: '', tirar: {}, cadastro: null };
  const gapi = (acao, dados) => api(acao, dados || {}, 'gerador');
  const aapi = (acao, dados) => api(acao, dados || {}, 'aulas');
  const papi = (acao, dados) => api(acao, dados || {}, 'producao');
  const MOLDE = { explicacao: 'Explicação', simulador: 'Simulador', classifique: 'Classifique', linha_do_tempo: 'Linha do tempo', tabela_de_numeros: 'Tabela de números', pegadinha_da_banca: 'Pegadinha da banca', resumo: 'Resumo' };
  const reais = v => 'R$ ' + Number(v || 0).toFixed(2).replace('.', ',');
  const aberta = () => S.folha && S.folha.tipo === 'gerador';
  const ger = () => G.d && G.d.geracao;
  function desenha() {
    if (!aberta()) return;
    const f0 = document.querySelector('.folha'), y = f0 ? f0.scrollTop : 0;
    document.getElementById('folha').innerHTML = html();
    const f = document.querySelector('.folha'); if (f) f.scrollTop = y;
    G.vista = true; // a folha só entra deslizando na primeira vez; ao redesenhar, fica parada
  }
  // Guarda o que veio do servidor e prepara a lista de fontes que a equipe pode corrigir.
  function recebe(g) {
    G.d.geracao = g; G.sujo = false; G.tirar = {};
    const fo = g && g.fontes;
    G.fontes = fo ? { sem_lei: !!g.sem_lei, aviso: fo.aviso, normas: (fo.lista || []).map(x => Object.assign({}, x)) } : null;
  }
  async function atualiza() { G.d = await gapi('estado', { assunto_id: G.tema }); recebe(G.d.geracao); return G.d; }
  // Uma chamada por vez nas etapas de conferir fontes e plano. O texto diz à pessoa o que está acontecendo.
  async function faz(texto, fn) {
    if (G.ocupado || G.rodando) return; G.ocupado = texto; G.erro = ''; desenha();
    try { await fn(); } catch (e) { G.erro = e.message; }
    G.ocupado = ''; desenha();
  }

  // ---------- A tela
  function fontesHtml(g) {
    const f = G.fontes, cat = G.d.catalogo || [];
    const total = f.normas.reduce((s, n) => s + (n.caracteres || 0), 0);
    const linha = (n, i) => `<div class="ge-n"><span><b>${esc(n.nome || n.sigla || 'Norma')}</b>${n.porque ? `<small>${esc(n.porque)}</small>` : ''}${n.erro ? `<small class="ge-e">${esc(n.erro)}</small>` : ''}${(n.recentes || []).length ? `<small>Mudou há pouco: ${n.recentes.map(r => esc(r.norma)).join('; ')}</small>` : ''}</span>
      <span class="ge-a">arts. <input data-gf="${i},de" value="${esc(n.de)}" maxlength="7" aria-label="Artigo inicial"> a <input data-gf="${i},ate" value="${esc(n.ate)}" maxlength="7" aria-label="Artigo final"></span>
      <span class="chip ${n.situacao === 'lida' ? 'v' : n.situacao === 'fora_do_catalogo' ? 'l' : n.situacao === 'erro' ? 'e' : ''}">${n.situacao === 'lida' ? plural(n.artigos, 'artigo lido', 'artigos lidos') : n.situacao === 'fora_do_catalogo' ? 'fora do catálogo' : n.situacao === 'erro' ? 'não deu para ler' : 'a ler'}</span>
      <button class="sair" style="margin:0" data-ac="ge-tira-norma" data-v="${i}">tirar</button></div>`;
    const cad = G.cadastro;
    return `<h3>1. De onde sai a aula</h3>
      ${f.sem_lei
        ? `<p class="nota"><b>Tema sem texto de lei.</b> A aula sai das regras consolidadas da disciplina, com exemplos escritos para ela. Um segundo modelo resolve cada item sem ver o gabarito, e o que ele contestar vai marcado para quem revisa.</p>
           <div class="linha" style="justify-content:flex-start"><button class="botao sec mini" data-ac="ge-tem-lei">Este tema tem lei: escolher a norma</button></div>`
        : `<p class="suave">A plataforma leu estes trechos no site do Planalto agora. Confira se são os artigos que o tema cobra: dá para mudar a faixa, tirar uma norma ou acrescentar outra.</p>
           ${f.normas.map(linha).join('') || '<p class="suave">Nenhuma norma escolhida.</p>'}
           <div class="ge-n ge-add"><span><select id="ge-add-s" aria-label="Norma do catálogo"><option value="">Acrescentar norma…</option>${cat.map(l => `<option value="${esc(l.sigla)}">${esc(l.nome)}</option>`).join('')}</select></span>
             <span class="ge-a">arts. <input id="ge-add-de" maxlength="7" aria-label="Artigo inicial"> a <input id="ge-add-ate" maxlength="7" aria-label="Artigo final"></span><button class="botao sec mini" data-ac="ge-poe-norma">Acrescentar</button></div>
           ${cad ? `<div class="sub"><b>Norma nova no catálogo</b><p class="suave">Abra a norma em www.planalto.gov.br, copie o endereço da página do texto e cole aqui. Ela passa a valer para todos os temas.</p>
               <label class="campo">Nome, como deve aparecer<input id="ge-c-nome" maxlength="160" value="${esc(cad.nome)}" placeholder="Lei nº 9.503/1997 (Código de Trânsito)"></label>
               <label class="campo">Sigla curta, só letras e números<input id="ge-c-sigla" maxlength="20" value="${esc(cad.sigla)}" placeholder="l9503"></label>
               <label class="campo">Endereço da página no Planalto<input id="ge-c-url" maxlength="300" value="${esc(cad.url)}" placeholder="https://www.planalto.gov.br/ccivil_03/…"></label>
               <div class="linha" style="justify-content:flex-start"><button class="botao pet mini" data-ac="ge-cadastrar">Pôr no catálogo</button><button class="botao sec mini" data-ac="ge-nao-cadastrar">Cancelar</button></div></div>`
             : `<div class="linha" style="justify-content:flex-start;flex-wrap:wrap"><button class="sair" style="margin:0" data-ac="ge-cadastro">a norma não está na lista</button><button class="sair" style="margin:0" data-ac="ge-sem-lei">este tema não tem lei</button></div>`}
           ${total > 22000 ? `<p class="nota"><b>Trecho grande para uma aula só.</b> São ${total.toLocaleString('pt-BR')} caracteres de lei. A aula tem no máximo 12 blocos, então vai ficar panorâmica. Para uma aula mais funda, reduza a faixa de artigos ou divida o tema em dois na biblioteca.</p>` : ''}`}
      ${f.aviso ? `<p class="nota"><b>Recado da IA.</b> ${esc(f.aviso)}</p>` : ''}
      <div class="linha"><small class="suave">Custo até aqui: ${reais(g.custo)}</small><button class="botao" data-ac="ge-plano">Conferi: montar o plano da aula</button></div>`;
  }
  function planoHtml(g) {
    const p = g.plano, n = p.blocos.length;
    return `<h3>2. O plano da aula</h3>
      <p class="suave">${esc(p.titulo)}${p.fonte ? ' · ' + esc(p.fonte) : ''}. Confira se o plano cobre o tema. Desmarque o bloco que não deve entrar, ou peça outro plano com um recado.</p>
      ${p.blocos.map((b, k) => `<label class="ge-b"><input type="checkbox" data-gt="${k + 1}" ${G.tirar[k + 1] ? '' : 'checked'} ${k === n - 1 ? 'disabled' : ''} aria-label="Bloco ${k + 1} entra na aula">
        <span><b>${k + 1}. ${esc(b.titulo)}</b><small>${MOLDE[b.molde] || esc(b.molde)} · ${b.min} min${b.dispositivos ? ' · ' + esc(b.dispositivos) : ''}</small><small>${esc(b.cobre)}</small>${b.mudanca ? `<small class="ge-m"><b>Mudança na lei.</b> ${esc(b.mudanca)}</small>` : ''}</span></label>`).join('')}
      ${p.sem_bloco && p.sem_bloco.length ? `<p class="nota"><b>Artigos lidos que nenhum bloco cita:</b> ${p.sem_bloco.map(esc).join(', ')}. Se fazem parte do tema, peça outro plano dizendo para incluir. Se não fazem, volte às fontes e reduza a faixa.</p>` : ''}
      <label class="campo">Recado para outro plano (opcional)<textarea id="ge-pedido" rows="2" maxlength="600" placeholder="Ex.: dê um bloco só para os crimes de responsabilidade; junte os blocos 6 e 7.">${esc(G.pedido)}</textarea></label>
      <div class="linha" style="flex-wrap:wrap"><span class="linha"><button class="botao sec mini" data-ac="ge-fontes-voltar">Voltar às fontes</button><button class="botao sec mini" data-ac="ge-plano">Pedir outro plano</button></span><button class="botao" data-ac="ge-aprovar">Aprovar e escrever a aula</button></div>
      <small class="suave">Custo até aqui: ${reais(g.custo)}. Escrever e conferir a aula costuma levar de 5 a 10 minutos.</small>`;
  }
  const passosHtml = () => G.passos.length ? `<div class="ge-p">${G.passos.map(p => `<div class="${p.s}"><i></i><span><b>${esc(p.t)}</b>${p.d ? `<small>${esc(p.d)}</small>` : ''}</span></div>`).join('')}</div>` : '';
  function escritaHtml(g) {
    const n = g.escritos.length, ok = g.escritos.filter(Boolean).length;
    return `<h3>3. Escrita e conferência</h3>
      ${G.rodando ? `<p class="suave">A plataforma está escrevendo, conferindo e consertando a aula. Pode fechar esta janela: a geração continua enquanto o painel ficar aberto nesta aba.</p>`
        : `<p class="nota"><b>A geração parou no meio.</b> ${ok} de ${n} blocos já estão escritos. Ela continua de onde parou, sem pagar de novo pelo que já foi feito.</p><div class="linha" style="justify-content:flex-start"><button class="botao" data-ac="ge-continuar">Continuar</button></div>`}
      ${passosHtml()}
      <small class="suave">Custo até aqui: ${reais(g.custo)}</small>`;
  }
  function entregueHtml(g) {
    const c = g.conferencia || {}, av = Object.values(c.por_bloco || {}).reduce((s, x) => s + x.length, 0), pk = g.pacote;
    return `<h3>Aula entregue para revisão</h3>
      ${passosHtml()}
      <p class="nota"><b>Está na coluna Em preparo.</b> ${plural(g.escritos.length, 'bloco', 'blocos')}${g.lei ? ', com a lei lida no Planalto em ' + esc(quando(g.lei.lido_em)) : ''}. ${av ? `A conferência automática deixou ${plural(av, 'ponto', 'pontos')} para quem revisa olhar: eles aparecem dentro da aula, no bloco de cada um.` : 'A conferência automática não deixou nenhum ponto em aberto.'} ${pk ? `O pacote do tema entrou na Produção com ${plural(pk.perguntas, 'pergunta', 'perguntas')} e ${plural(pk.questoes + pk.questoes_me, 'questão', 'questões')}${pk.avisos.length ? `, ${pk.avisos.length} com o gabarito contestado pelo conferente` : ''}.` : ''} Nada vai para o aluno antes de uma pessoa aprovar.</p>
      <div class="linha"><small class="suave">Custo desta aula: ${reais(g.custo)} em ${plural(g.chamadas, 'chamada', 'chamadas')} à IA</small>${g.aula_id ? `<button class="botao" data-ac="au-abrir" data-v="${g.aula_id}">Abrir a aula em preparo</button>` : `<button class="botao sec mini" data-ac="ge-comecar">Gerar de novo</button>`}</div>`;
  }
  function html() {
    const d = G.d;
    const casca = corpo => `<div class="veu" data-ac="fecha"><div class="folha ge-fo" role="dialog" aria-label="Gerar aula com a IA" style="width:min(100%,720px)${G.vista ? ';animation:none' : ''}">${corpo}</div></div>`;
    if (!d) return casca(G.erro ? `<div class="linha"><h2>Gerar aula com a IA</h2><button class="botao sec mini" data-ac="fecha">Fechar</button></div><p class="erro-f" role="alert">${esc(G.erro)}</p>` : '<p class="espera">Abrindo…</p>');
    const g = d.geracao, t = d.tema, sit = g ? g.situacao : '';
    const ETAPA = { fontes: 'Fontes', plano: 'Plano', escrevendo: 'Escrita', conferindo: 'Conferência', entregue: 'Entregue' };
    let corpo;
    if (G.ocupado) corpo = `<p class="espera">${esc(G.ocupado)}</p>`;
    else if (!g || !G.fontes && sit === 'fontes') corpo = `<p class="suave">O que os editais pedem neste tema: ${esc(t.itens)}</p>
      <p class="nota"><b>Como funciona.</b> A plataforma descobre que lei o tema cobra e busca o texto no site do Planalto. Você confere as fontes e aprova o plano da aula. Depois ela escreve os blocos, confere cada item com um segundo modelo, conserta o que achar e entrega a aula na coluna Em preparo, com as perguntas e as questões do tema. Nada vai para o aluno sem a aprovação de uma pessoa.</p>
      <div class="linha"><small class="suave">Uma aula costuma custar entre R$ 1 e R$ 2.</small><button class="botao" data-ac="ge-comecar">Começar</button></div>`;
    else if (sit === 'fontes') corpo = fontesHtml(g);
    else if (sit === 'plano') corpo = planoHtml(g);
    else if (sit === 'entregue') corpo = entregueHtml(g);
    else corpo = escritaHtml(g);
    return casca(`<div class="linha" style="align-items:flex-start"><div><small>${esc(t.disciplina)}</small><h2>${esc(t.nome)}</h2></div><button class="botao sec mini" data-ac="fecha">Fechar</button></div>
      <div class="linha" style="justify-content:flex-start;flex-wrap:wrap"><span class="chip p">Gerar aula com a IA</span>${sit ? `<span class="chip ${sit === 'entregue' ? 'v' : 'a'}">${ETAPA[sit] || esc(sit)}</span>` : ''}${g && g.autor ? `<small class="suave">começada por ${esc(String(g.autor).replace('chave:', 'chave da equipe, '))} em ${esc(quando(g.criado_em))}</small>` : ''}</div>
      ${corpo}
      ${G.erro ? `<p class="erro-f" role="alert">${esc(G.erro)}</p>` : ''}
      ${g && ['fontes', 'plano', 'escrevendo', 'conferindo'].includes(sit) && !G.rodando && !G.ocupado ? `<div class="linha" style="justify-content:flex-start"><button class="sair" style="margin:0" data-ac="ge-cancelar">cancelar esta geração</button></div>` : ''}`);
  }

  // ---------- A escrita, a conferência e a entrega, uma chamada de cada vez (quatro blocos ao mesmo tempo)
  async function emLotes(ns, fn) { const fila = ns.slice(), um = async () => { while (fila.length) await fn(fila.shift()); }; await Promise.all(Array.from({ length: Math.min(4, fila.length) }, um)); }
  const passo = t => { const p = { t, s: 'andando', d: '' }; G.passos.push(p); desenha(); return p; };
  const fim = (p, s, d) => { p.s = s; p.d = d || ''; desenha(); };
  function achados(c, forma) {
    const partes = [];
    if (c.por_codigo) partes.push(plural(c.por_codigo, 'defeito de forma ou de citação', 'defeitos de forma ou de citação'));
    if (c.divergencias) partes.push(`${plural(c.divergencias, 'item contestado', 'itens contestados')} pelo segundo modelo, em ${c.itens}`);
    if (forma) partes.push(plural(forma, 'bloco fora do formato', 'blocos fora do formato'));
    return partes.length ? partes.join('; ') + '.' : `Os ${c.itens} itens fecharam com o gabarito${c.leis_grifadas ? ` e as ${c.leis_grifadas} leis grifadas conferem com o texto oficial` : ''}.`;
  }
  async function roda() {
    if (G.rodando || !ger()) return;
    const id = ger().id, tema = G.tema, meu = () => G.tema === tema;
    G.rodando = true; G.erro = ''; G.passos = []; desenha();
    try {
      const g0 = (await gapi('estado', { assunto_id: tema })).geracao;
      const falta = g0.escritos.map((ok, i) => ok ? 0 : i + 1).filter(Boolean);
      if (falta.length) {
        const p = passo(`Escrever ${plural(falta.length, 'bloco', 'blocos')}`), ruins = []; let feitos = 0;
        await emLotes(falta, async n => {
          for (let k = 0; k < 2; k++) { try { await gapi('bloco', { geracao_id: id, n }); feitos++; p.d = `${feitos} de ${falta.length} escritos`; desenha(); return; } catch (e) { if (k) ruins.push(n); } }
        });
        if (ruins.length) { fim(p, 'erro', `Faltou ${ruins.length === 1 ? 'o bloco ' + ruins[0] : 'os blocos ' + ruins.sort((a, b) => a - b).join(', ')}.`); throw new Error('A IA não devolveu todos os blocos. Toque em Continuar para tentar só os que faltam.'); }
        fim(p, 'ok', `${falta.length} de ${falta.length} escritos`);
      }
      for (let volta = 0; volta < 3; volta++) {
        const p = passo(volta ? 'Conferir de novo' : 'Conferir a lei citada, a forma e o gabarito de cada item');
        const c = (await gapi('conferir', { geracao_id: id })).conferencia, f = await aapi('gerador-forma', { geracao_id: id }), ruins = f.blocos_com_defeito;
        fim(p, ruins.length ? 'aviso' : 'ok', achados(c, f.forma));
        if (!ruins.length) break;
        if (c.rodada >= 3) { passo('O que sobrou vai marcado para quem revisa').s = 'aviso'; desenha(); break; }
        const q = passo(`Consertar ${ruins.length === 1 ? 'o bloco ' + ruins[0] : 'os blocos ' + ruins.join(', ')}`); let ok = 0;
        await emLotes(ruins, async n => { try { if ((await gapi('consertar', { geracao_id: id, n })).consertado) ok++; } catch (e) { /* o bloco fica como está e a próxima conferência aponta */ } q.d = `${ok} de ${ruins.length} reescritos`; desenha(); });
        fim(q, 'ok', `${ok} de ${ruins.length} reescritos`);
      }
      const pk = passo('Escrever as perguntas e as questões do tema');
      try { const r = await gapi('pacote', { geracao_id: id }); fim(pk, r.avisos.length ? 'aviso' : 'ok', `${plural(r.perguntas, 'pergunta', 'perguntas')} e ${plural(r.questoes + r.questoes_me, 'questão', 'questões')}${r.avisos.length ? `; ${plural(r.avisos.length, 'gabarito contestado', 'gabaritos contestados')} pelo segundo modelo` : ''}.`); }
      catch (e) { fim(pk, 'erro', 'Não saiu agora. A aula segue sem o pacote, que pode ser pedido depois na Produção.'); }
      const pe = passo('Entregar a aula para revisão'); let r = null;
      for (let k = 0; !r; k++) {
        try { r = await aapi('gerador-entregar', { geracao_id: id }); }
        catch (e) {
          // Um bloco que ainda está fora do formato é escrito de novo, até duas vezes.
          const m = /^Bloco (\d+)/.exec(e.message); if (!m || k >= 2) throw e;
          pe.d = `O bloco ${m[1]} saiu fora do formato. Escrevendo de novo.`; desenha();
          await gapi('bloco', { geracao_id: id, n: +m[1] }); await gapi('conferir', { geracao_id: id }); await aapi('gerador-forma', { geracao_id: id });
        }
      }
      fim(pe, r.avisos ? 'aviso' : 'ok', `${plural(r.blocos, 'bloco', 'blocos')} e ${plural(r.cartoes, 'cartão', 'cartões')}${r.avisos ? `; ${plural(r.avisos, 'ponto', 'pontos')} para quem revisa` : ''}.`);
      try { await papi('gerador-pacote', { geracao_id: id }); } catch (e) { /* o pacote fica guardado na geração */ }
      if (meu()) await atualiza();
      torrada('Aula gerada. Ela está na coluna Em preparo, esperando a revisão.');
    } catch (e) {
      const ult = G.passos[G.passos.length - 1]; if (ult && ult.s === 'andando') ult.s = 'erro';
      if (meu()) { G.erro = e.message; try { await atualiza(); } catch (x) { /* fica com o que tinha */ } } else torrada(e.message);
    }
    G.rodando = false; desenha();
    listas();
  }
  // As listas de trás (a fila da Produção ou os temas da Biblioteca) mostram o estado novo do tema.
  function listas() { if (S.area === 'producao' && ACOES['au-recarregar']) ACOES['au-recarregar'](); else if (S.area === 'biblioteca' && ACOES['bib-atualiza']) ACOES['bib-atualiza'](); }

  // ---------- Ações
  async function abre(assuntoId) {
    if (G.rodando && G.tema !== assuntoId) { torrada('Já há uma aula sendo gerada. Espere ela terminar para começar outra.'); return; }
    S.folha = { tipo: 'gerador' }; G.vista = false;
    if (G.tema !== assuntoId) { G.tema = assuntoId; G.d = null; G.passos = []; G.pedido = ''; G.cadastro = null; }
    G.erro = ''; desenha();
    if (G.rodando) return;
    try { await atualiza(); } catch (e) { G.erro = e.message; }
    desenha();
  }
  const normasDaTela = () => G.fontes.normas.filter(n => n.sigla).map(n => ({ sigla: n.sigla, de: String(n.de || '').trim().toUpperCase(), ate: String(n.ate || '').trim().toUpperCase() }));
  async function salvaFontes() {
    const f = G.fontes;
    if (!f.sem_lei && f.normas.some(n => !n.sigla)) throw new Error('Há uma norma fora do catálogo. Ponha ela no catálogo ou tire da lista.');
    if (!f.sem_lei && !f.normas.length) throw new Error('Escolha pelo menos uma norma, ou diga que o tema não tem lei.');
    const r = await gapi('fontes-salvar', { geracao_id: ger().id, sem_lei: f.sem_lei, normas: normasDaTela() });
    recebe(r.geracao);
  }
  ACOES['ge-abrir'] = v => abre(v);
  ACOES['ge-comecar'] = () => faz('Descobrindo a lei do tema e buscando o texto no Planalto…', async () => {
    const r = await gapi('iniciar', { assunto_id: G.tema });
    const f = await gapi('fontes', { geracao_id: r.geracao_id });
    recebe(f.geracao); listas();
  });
  ACOES['ge-tira-norma'] = v => { G.fontes.normas.splice(+v, 1); G.sujo = true; desenha(); };
  ACOES['ge-poe-norma'] = () => {
    const s = document.getElementById('ge-add-s').value, de = document.getElementById('ge-add-de').value.trim().toUpperCase(), ate = document.getElementById('ge-add-ate').value.trim().toUpperCase();
    if (!s || !de || !ate) { G.erro = 'Escolha a norma e diga o artigo inicial e o final.'; desenha(); return; }
    const l = (G.d.catalogo || []).find(x => x.sigla === s);
    G.fontes.normas.push({ sigla: s, nome: l ? l.nome : s, de, ate, situacao: 'a_ler' }); G.fontes.sem_lei = false; G.sujo = true; G.erro = ''; desenha();
  };
  ACOES['ge-sem-lei'] = () => { if (confirm('Marcar que este tema não tem texto de lei? A aula passa a sair das regras da disciplina, sem lei grifada.')) { G.fontes.sem_lei = true; G.sujo = true; desenha(); } };
  ACOES['ge-tem-lei'] = () => { G.fontes.sem_lei = false; G.sujo = true; desenha(); };
  ACOES['ge-cadastro'] = () => { if (eu().modo !== 'login') { torrada('Para pôr norma no catálogo, entre com o seu login: fica com o seu nome.'); return; } G.cadastro = { nome: '', sigla: '', url: '' }; desenha(); const c = document.getElementById('ge-c-nome'); if (c) c.focus(); };
  ACOES['ge-nao-cadastrar'] = () => { G.cadastro = null; desenha(); };
  ACOES['ge-cadastrar'] = () => { const c = G.cadastro; faz('Abrindo a página da norma no Planalto…', async () => {
    const r = await gapi('catalogar', c); G.d.catalogo = r.catalogo; G.cadastro = null; torrada(`${r.nome} entrou no catálogo, com ${plural(r.artigos, 'artigo', 'artigos')}.`);
    // A norma que a IA pediu e não estava no catálogo passa a ter sigla.
    const fora = G.fontes.normas.find(n => !n.sigla); if (fora) { fora.sigla = r.sigla; fora.nome = r.nome; fora.situacao = 'a_ler'; G.sujo = true; }
  }); };
  ACOES['ge-plano'] = () => faz(ger().situacao === 'plano' ? 'Montando outro plano…' : 'Montando o plano da aula…', async () => {
    if (ger().situacao === 'fontes' && (G.sujo || G.fontes.normas.some(n => n.situacao !== 'lida'))) { G.ocupado = 'Lendo as normas no Planalto…'; desenha(); await salvaFontes(); G.ocupado = 'Montando o plano da aula…'; desenha(); }
    const r = await gapi('plano', { geracao_id: ger().id, pedido: G.pedido });
    G.pedido = ''; recebe(r.geracao);
  });
  ACOES['ge-fontes-voltar'] = () => { if (confirm('Voltar às fontes? O plano atual é descartado e outro é montado depois.')) faz('Voltando às fontes…', salvaFontes); };
  ACOES['ge-aprovar'] = async () => {
    if (G.ocupado || G.rodando) return;
    const tirar = Object.keys(G.tirar).filter(k => G.tirar[k]).map(Number);
    G.ocupado = 'Aprovando o plano…'; G.erro = ''; desenha();
    try { await gapi('plano-aprovar', { geracao_id: ger().id, tirar }); await atualiza(); } catch (e) { G.erro = e.message; G.ocupado = ''; desenha(); return; }
    G.ocupado = ''; roda();
  };
  ACOES['ge-continuar'] = () => roda();
  ACOES['ge-cancelar'] = () => { if (confirm('Cancelar esta geração? O que já foi escrito é descartado.')) faz('Cancelando…', async () => { await gapi('cancelar', { geracao_id: ger().id }); await atualiza(); G.passos = []; torrada('Geração cancelada.'); listas(); }); };

  // O que a pessoa digita fica guardado, para a tela poder ser redesenhada sem perder nada.
  document.addEventListener('input', e => {
    const t = e.target; if (!aberta() || !t) return;
    if (t.id === 'ge-pedido') G.pedido = t.value;
    else if (t.dataset && t.dataset.gf && G.fontes) { const [i, k] = t.dataset.gf.split(','); if (G.fontes.normas[+i]) { G.fontes.normas[+i][k] = t.value.trim().toUpperCase(); G.fontes.normas[+i].situacao = 'a_ler'; G.sujo = true; } }
    else if (G.cadastro && /^ge-c-/.test(t.id)) G.cadastro[t.id.slice(5)] = t.value;
  });
  document.addEventListener('change', e => { const t = e.target; if (aberta() && t && t.dataset && t.dataset.gt) G.tirar[+t.dataset.gt] = !t.checked; });
  // Sair da página com a aula sendo escrita interrompe a geração: o navegador pergunta antes.
  window.addEventListener('beforeunload', e => { if (G.rodando) { e.preventDefault(); e.returnValue = ''; } });
})();
