// Painel das mentorias Elite: o gerador de aulas. A plataforma busca a lei na fonte oficial, monta o plano para a equipe aprovar,
// escreve os blocos, confere, conserta e entrega a aula como "em preparo", com as perguntas e as questões do tema.
// Em lote, a equipe marca vários temas e a plataforma gera todos sozinha, no servidor: a folha "Gerar aulas em lote" fica no fim deste arquivo.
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
           ${total > 22000 ? `<p class="nota ge-av"><b>Trecho grande para uma aula só.</b> São ${total.toLocaleString('pt-BR')} caracteres de lei. A aula tem no máximo 12 blocos, então ficaria panorâmica. O melhor é dividir o tema em temas menores, cada um com a sua aula.</p><div class="linha" style="justify-content:flex-start"><button class="botao pet mini" data-ac="dv-abrir" data-v="${G.tema}">Dividir este tema em temas menores</button></div>` : ''}`}
      ${f.sem_lei || total <= 22000 ? `<div class="linha" style="justify-content:flex-start"><button class="sair" style="margin:0" data-ac="dv-abrir" data-v="${G.tema}">o tema é grande demais para uma aula: dividir em temas menores</button></div>` : ''}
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
    else if (d.lote) corpo = `<p class="nota"><b>Este tema está num lote de geração.</b> ${d.lote.situacao === 'na_fila' ? 'Ele está na fila, e a plataforma vai gerar a aula sozinha.' : 'A plataforma está gerando a aula sozinha, no servidor.'}${d.lote.lote === 'pausado' ? ' O lote está pausado.' : ''} Quando terminar, a aula aparece na coluna Em preparo. Para gerar por aqui, com você conferindo a lei e o plano, tire o tema do lote.</p>
      <div class="linha" style="justify-content:flex-start"><button class="botao" data-ac="lt-abrir">Acompanhar o lote</button></div>`;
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
      ${g && !d.lote && ['fontes', 'plano', 'escrevendo', 'conferindo'].includes(sit) && !G.rodando && !G.ocupado ? `<div class="linha" style="justify-content:flex-start"><button class="sair" style="margin:0" data-ac="ge-cancelar">cancelar esta geração</button></div>` : ''}`);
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


  // ---------- Dividir um tema grande em temas menores, cada um do tamanho de uma aula
  const D = { tema: null, d: null, erro: '', ocupado: '', pedido: '', partes: null, vista: false };
  const dAberta = () => S.folha && S.folha.tipo === 'dividir';
  function dDesenha() {
    if (!dAberta()) return;
    const f0 = document.querySelector('.folha'), y = f0 ? f0.scrollTop : 0;
    document.getElementById('folha').innerHTML = dHtml();
    const f = document.querySelector('.folha'); if (f) f.scrollTop = y;
    D.vista = true;
  }
  async function dCarrega() {
    D.ocupado = 'Lendo a lei no Planalto e montando a proposta de divisão…'; D.erro = ''; dDesenha();
    try { const r = await gapi('dividir-sugerir', { assunto_id: D.tema, pedido: D.pedido }); D.d = r; D.partes = (r.partes || []).map(p => Object.assign({}, p, { linhas: p.linhas.slice() })); D.pedido = ''; }
    catch (e) { D.erro = e.message; }
    D.ocupado = ''; dDesenha();
  }
  function dHtml() {
    const d = D.d, casca = corpo => `<div class="veu" data-ac="fecha"><div class="folha ge-fo" role="dialog" aria-label="Dividir o tema" style="width:min(100%,720px)${D.vista ? ';animation:none' : ''}">${corpo}</div></div>`;
    const topo = t => `<div class="linha" style="align-items:flex-start"><div><small>${t ? esc(t.disciplina) : ''}</small><h2>${t ? esc(t.nome) : 'Dividir o tema'}</h2></div><button class="botao sec mini" data-ac="fecha">Fechar</button></div>
      <div class="linha" style="justify-content:flex-start"><span class="chip p">Dividir em temas menores</span></div>`;
    if (D.ocupado) return casca(topo(d && d.tema) + `<p class="espera">${esc(D.ocupado)}</p>`);
    if (!d) return casca(topo(null) + `<p class="erro-f" role="alert">${esc(D.erro)}</p><div class="linha" style="justify-content:flex-start"><button class="botao sec mini" data-ac="dv-pedir">Tentar de novo</button></div>`);
    if (d.impedimento) return casca(topo(d.tema) + `<p class="nota"><b>Este tema não pode ser dividido.</b> ${esc(d.impedimento)}</p>`);
    const ps = D.partes, linha = id => d.linhas.find(l => l.id === id), variosEditais = new Set(d.linhas.map(l => l.edital_id)).size > 1;
    const tamanho = p => p.caracteres == null ? '' : p.recorte ? `<span class="chip">usa só parte de um artigo · o trecho inteiro tem ${p.caracteres.toLocaleString('pt-BR')} caracteres</span>`
      : `<span class="chip ${p.caracteres > d.cabe * 1.25 ? 'l' : 'v'}">${p.caracteres.toLocaleString('pt-BR')} caracteres de lei · ${p.caracteres > d.cabe * 1.25 ? 'ainda grande para uma aula' : 'cabe em uma aula'}</span>`;
    const parte = (p, k) => `<div class="ge-d"><div class="linha"><small class="au-r">Tema ${k + 1}${k ? '' : ' · fica no lugar do tema atual'}</small>${ps.length > 1 ? `<button class="sair" style="margin:0" data-ac="dv-tira" data-v="${k}">tirar esta parte</button>` : ''}</div>
      <label class="campo">Nome do tema<input data-dn="${k}" maxlength="160" value="${esc(p.nome)}"></label>
      ${p.nome_em_uso ? '<small class="ge-e">Já existe um tema com este nome na disciplina. Mude o nome.</small>' : ''}
      <div class="linha" style="justify-content:flex-start;flex-wrap:wrap">${p.faixa ? `<small>${esc(p.faixa)}</small>` : ''}${tamanho(p)}</div>
      ${p.porque ? `<small class="suave">${esc(p.porque)}</small>` : ''}
      ${p.linhas.map(id => { const l = linha(id); return l ? `<div class="ge-l"><span>${esc(l.texto)}<small>${esc(l.codigo)}${variosEditais ? ' · ' + esc(l.mentoria) : ''}</small></span><select data-dl="${l.id}" aria-label="Parte desta linha do edital">${ps.map((x, j) => `<option value="${j}" ${j === k ? 'selected' : ''}>Tema ${j + 1}</option>`).join('')}</select></div>` : ''; }).join('')
        || '<small class="suave">Nenhuma linha do edital é só desta parte. Ao dividir, ela ganha uma linha própria no edital, marcada como desdobramento da casa.</small>'}</div>`;
    return casca(topo(d.tema) + `
      <p class="suave">Cada tema da biblioteca vira uma aula de até 12 blocos. ${d.total ? `A lei deste tema tem ${d.total.toLocaleString('pt-BR')} caracteres, e uma aula cobre bem até cerca de ${d.cabe.toLocaleString('pt-BR')}. ` : ''}${ps.length > 1 ? `A IA propôs ${ps.length} temas. Confira os nomes e a que tema cada linha do edital pertence.` : ''}</p>
      ${!ps.length ? '<p class="nota"><b>A IA não propôs nenhuma parte.</b> Peça outra proposta, com um recado dizendo como dividir, ou acrescente as partes à mão.</p>' : ps.length < 2 ? '<p class="nota"><b>A IA entende que este tema cabe em uma aula só.</b> Para dividir assim mesmo, acrescente uma parte e passe para ela as linhas do edital que são dela.</p>' : ''}
      ${d.aviso ? `<p class="nota"><b>Recado da IA.</b> ${esc(d.aviso)}</p>` : ''}
      ${ps.map(parte).join('')}
      <div class="linha" style="justify-content:flex-start"><button class="botao sec mini" data-ac="dv-nova">Acrescentar uma parte</button></div>
      <label class="campo">Recado para outra proposta (opcional)<textarea id="dv-pedido" rows="2" maxlength="600" placeholder="Ex.: junte nacionalidade e direitos políticos; separe os remédios constitucionais.">${esc(D.pedido)}</textarea></label>
      <div class="linha" style="justify-content:flex-start"><button class="botao sec mini" data-ac="dv-pedir">Pedir outra proposta</button></div>
      <p class="nota"><b>O que acontece ao dividir.</b> O tema atual passa a ter o nome do Tema 1, e os outros nascem como temas novos em ${esc(d.tema.disciplina)}. Cada linha do edital passa para o tema dela, em todas as mentorias que usam este tema. O pedido de aula que estava esperando é repetido em cada tema novo. Cada um ganha o botão Gerar com a IA. Não dá para desfazer pela tela.</p>
      ${D.erro ? `<p class="erro-f" role="alert">${esc(D.erro)}</p>` : ''}
      <div class="linha"><small class="suave">Custo da proposta: ${reais(d.custo)}</small><button class="botao" data-ac="dv-dividir" ${ps.length < 2 ? 'disabled' : ''}>Dividir em ${ps.length} temas</button></div>`);
  }
  ACOES['dv-abrir'] = v => {
    if (G.rodando) { torrada('Há uma aula sendo gerada. Espere ela terminar para dividir um tema.'); return; }
    S.folha = { tipo: 'dividir' }; D.tema = v || G.tema; D.d = null; D.partes = null; D.erro = ''; D.pedido = ''; D.vista = false; dCarrega();
  };
  ACOES['dv-pedir'] = () => { if (!D.ocupado) dCarrega(); };
  ACOES['dv-nova'] = () => { if (D.partes.length < 12) { D.partes.push({ nome: '', linhas: [], faixa: null, caracteres: null, porque: '' }); dDesenha(); } };
  // As linhas da parte tirada passam para a parte anterior (ou para a seguinte, se ela for a primeira).
  ACOES['dv-tira'] = v => { const k = +v, p = D.partes[k]; if (!p || D.partes.length < 2) return; D.partes.splice(k, 1); const alvo = D.partes[Math.max(0, k - 1)]; alvo.linhas = alvo.linhas.concat(p.linhas); dDesenha(); };
  ACOES['dv-dividir'] = async () => {
    if (D.ocupado) return;
    const ps = D.partes.map(p => ({ nome: String(p.nome || '').trim(), linhas: p.linhas }));
    if (ps.some(p => p.nome.length < 3)) { D.erro = 'Toda parte precisa de um nome.'; dDesenha(); return; }
    if (!confirm(`Dividir "${D.d.tema.nome}" em ${ps.length} temas?\n\n${ps.map((p, k) => (k + 1) + '. ' + p.nome).join('\n')}\n\nNão dá para desfazer pela tela.`)) return;
    D.ocupado = 'Dividindo o tema…'; D.erro = ''; dDesenha();
    try {
      const r = await gapi('dividir', { assunto_id: D.tema, partes: ps });
      D.ocupado = ''; if (G.tema === D.tema) { G.tema = null; G.d = null; }
      fechaFolha(); listas();
      torrada(`Tema dividido em ${r.partes.length}. Cada um tem o botão Gerar com a IA.`);
    } catch (e) { D.ocupado = ''; D.erro = e.message; dDesenha(); }
  };
  document.addEventListener('input', e => {
    const t = e.target; if (!dAberta() || !t || !D.partes) return;
    if (t.id === 'dv-pedido') D.pedido = t.value;
    else if (t.dataset && t.dataset.dn && D.partes[+t.dataset.dn]) { D.partes[+t.dataset.dn].nome = t.value; D.partes[+t.dataset.dn].nome_em_uso = false; }
  });
  // Trocar a parte de uma linha do edital.
  document.addEventListener('change', e => {
    const t = e.target; if (!dAberta() || !t || !t.dataset || !t.dataset.dl || !D.partes) return;
    const id = t.dataset.dl, para = D.partes[+t.value]; if (!para) return;
    D.partes.forEach(p => { p.linhas = p.linhas.filter(x => x !== id); }); para.linhas.push(id); dDesenha();
  });

  // ---------- Gerar aulas em lote: a equipe marca os temas e a plataforma gera todos sozinha, no servidor
  const L = { modo: 'ver', d: null, ver: null, temas: null, max: 150, marc: {}, abertas: {}, busca: '', erro: '', ocupado: '', vista: false, tudo: {}, relogio: null, faixa: null };
  const lAberta = () => S.folha && S.folha.tipo === 'lote';
  const podeLote = () => eu().perfis.some(p => p === 'administrador' || p === 'pedagogico');
  const semAc = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const quem = a => String(a || '').replace('chave:', 'chave da equipe, ');
  const loteAtivo = () => { const l = L.d && L.d.lotes[0]; return l && l.situacao !== 'encerrado' ? l : null; };
  function lDesenha() {
    if (!lAberta()) return;
    const f0 = document.querySelector('.folha'), y = f0 ? f0.scrollTop : 0, foco = document.activeElement && document.activeElement.id === 'lt-busca';
    document.getElementById('folha').innerHTML = lHtml();
    const f = document.querySelector('.folha'); if (f) f.scrollTop = y;
    if (foco) { const i = document.getElementById('lt-busca'); if (i) { i.focus(); i.setSelectionRange(L.busca.length, L.busca.length); } }
    L.vista = true;
  }
  // O estado dos lotes. Serve à folha e à faixa que aparece na Produção e na Biblioteca.
  async function lCarrega() {
    const r = await gapi('lote-estado', L.ver ? { lote_id: L.ver } : {});
    L.d = r;
    // A faixa mostra o lote que está andando; sem ele, o lote dos últimos sete dias que ainda tem tema parado esperando uma pessoa.
    L.faixa = r.lotes.find(l => l.situacao !== 'encerrado') || r.lotes.find(l => l.parados && Date.now() - new Date(l.encerrado_em).getTime() < 7 * 864e5) || null;
    return r;
  }
  // Enquanto há lote andando, a folha (e a faixa) se atualizam sozinhas.
  function lRelogio() {
    const precisa = !!loteAtivo() && (lAberta() || S.area === 'producao' || S.area === 'biblioteca');
    if (precisa && !L.relogio) L.relogio = setInterval(async () => {
      if (document.hidden) return;
      const foto = () => L.faixa ? L.faixa.id + L.faixa.situacao + L.faixa.entregues : '', antes = foto();
      try { await lCarrega(); } catch (e) { return; }
      if (lAberta() && L.modo === 'ver' && !L.ocupado) lDesenha();
      // Aula nova entregue, ou lote terminado: a lista de trás mostra o estado novo. Sem mudança, só a faixa é redesenhada.
      if (foto() !== antes && (!S.folha || lAberta())) listas(); else lFaixaDesenha();
      lRelogio();
    }, lAberta() ? 8000 : 20000);
    else if (!precisa && L.relogio) { clearInterval(L.relogio); L.relogio = null; }
  }
  const reinicia = () => { if (L.relogio) { clearInterval(L.relogio); L.relogio = null; } lRelogio(); };

  // A faixa na Produção e na Biblioteca: a porta de entrada do lote e o resumo do que está andando.
  function faixaHtml() {
    if (!podeLote()) return '';
    const l = L.faixa;
    if (!l) return `<div class="lt-fx" id="lt-fx"><span><b>Geração em lote.</b> Marque vários temas de uma vez e a plataforma gera as aulas sozinha. Elas chegam na coluna Em preparo, para a revisão.</span><button class="botao mini" data-ac="lt-novo">Gerar em lote</button></div>`;
    const partes = [`${l.entregues} de ${l.temas} ${l.temas === 1 ? 'aula entregue' : 'aulas entregues'}`, l.gerando ? plural(l.gerando, 'sendo gerada', 'sendo geradas') : '', l.na_fila ? `${l.na_fila} na fila` : '', l.parados ? `${plural(l.parados, 'parou e espera', 'pararam e esperam')} você` : ''].filter(Boolean).join(' · ');
    return `<div class="lt-fx ${l.situacao === 'encerrado' ? '' : 'an'}" id="lt-fx"><span><b>${l.situacao === 'andando' ? 'Lote em andamento.' : l.situacao === 'pausado' ? 'Lote pausado.' : 'Lote terminado, com tema esperando você.'}</b> ${partes}.</span><span class="linha" style="flex:0 0 auto">${l.situacao === 'encerrado' ? '<button class="botao sec mini" data-ac="lt-novo">Gerar em lote</button>' : ''}<button class="botao mini" data-ac="lt-abrir" data-v="${l.situacao === 'encerrado' ? l.id : ''}">${l.situacao === 'encerrado' ? 'Ver o lote' : 'Acompanhar o lote'}</button></span></div>`;
  }
  window.loteFaixa = faixaHtml;
  function lFaixaDesenha() { const el = document.getElementById('lt-fx'); if (el) el.outerHTML = faixaHtml(); }
  async function lFaixa() { if (!podeLote()) return; try { await lCarrega(); } catch (e) { return; } lFaixaDesenha(); lRelogio(); }
  // Ao entrar na Produção ou na Biblioteca, a faixa busca o estado do lote.
  ['producao', 'biblioteca'].forEach(a => { const antes = AO_ENTRAR[a]; AO_ENTRAR[a] = function () { if (antes) antes.apply(this, arguments); lFaixa(); }; });

  // --- Escolher os temas
  const tempo = n => { const min = Math.ceil(n / ((L.d && L.d.paralelo) || 3)) * 8; return min < 90 ? `cerca de ${min} minutos` : `cerca de ${Math.round(min / 60)} horas`; };
  const marcados = () => Object.keys(L.marc).filter(k => L.marc[k]);
  function escolherHtml() {
    const ts = L.temas, b = semAc(L.busca.trim());
    const passa = t => !b || semAc(t.nome).includes(b) || semAc(t.disciplina).includes(b);
    const discs = []; ts.forEach(t => { if (!passa(t)) return; let d = discs.find(x => x.nome === t.disciplina); if (!d) discs.push(d = { nome: t.disciplina, temas: [] }); d.temas.push(t); });
    const n = marcados().length, pedidos = ts.filter(t => t.pedido).length, filtro = mentAlvo() && S.ments ? (S.ments.find(m => m.slug === mentAlvo()) || {}).nome : '';
    const tema = t => `<label class="ge-b lt-t"><input type="checkbox" data-lt="${t.id}" ${L.marc[t.id] ? 'checked' : ''} aria-label="Marcar ${esc(t.nome)}">
      <span><b>${esc(t.nome)}</b><small>${[t.pedido ? 'aula pedida' : '', t.videos > 0 ? 'hoje só com videoaula' : 'sem explicação nenhuma', t.usos ? plural(t.usos, 'mentoria usa', 'mentorias usam') : 'nenhuma mentoria usa ainda'].filter(Boolean).join(' · ')}</small></span></label>`;
    const grupo = d => { const m = d.temas.filter(t => L.marc[t.id]).length, ab = L.abertas[d.nome] || !!b, mostra = L.tudo[d.nome] ? d.temas : d.temas.slice(0, 30);
      return `<div class="lt-d"><label><input type="checkbox" data-ld="${esc(d.nome)}" ${m === d.temas.length ? 'checked' : ''} aria-label="Marcar todos de ${esc(d.nome)}"><span><b>${esc(d.nome)}</b><small>${plural(d.temas.length, 'tema sem aula', 'temas sem aula')}${m ? ` · ${m === d.temas.length ? 'todos marcados' : m + (m === 1 ? ' marcado' : ' marcados')}` : ''}</small></span></label>
        <button class="sair" style="margin:0" data-ac="lt-disc" data-v="${esc(d.nome)}" aria-expanded="${ab}">${ab ? 'fechar' : 'ver os temas'}</button></div>
        ${ab ? `<div class="lt-ts">${mostra.map(tema).join('')}${d.temas.length > 30 ? `<button class="sair" style="margin:6px 0 0" data-ac="lt-tudo" data-v="${esc(d.nome)}">${L.tudo[d.nome] ? 'mostrar só os 30 primeiros' : 'ver os outros ' + (d.temas.length - 30)}</button>` : ''}</div>` : ''}`; };
    return `<p class="nota"><b>Como funciona.</b> A plataforma gera sozinha a aula de cada tema marcado, ${(L.d && L.d.paralelo) || 3} ao mesmo tempo, mesmo com o painel fechado. Cada aula chega na coluna Em preparo, com as perguntas e as questões do tema. No lote ninguém confere a lei nem o plano antes da escrita. Por isso a plataforma para e avisa, em vez de escrever, quando a norma do tema não está no catálogo ou quando a lei é grande demais para uma aula só. Nada vai para o aluno sem a aprovação de uma pessoa.</p>
      ${!ts.length ? `<p class="suave">${filtro ? 'Todos os temas de ' + esc(filtro) + ' já têm aula, geração em andamento ou estão num lote.' : 'Todos os temas da biblioteca já têm aula, geração em andamento ou estão num lote.'}</p>` : `
      <div class="linha" style="flex-wrap:wrap"><small class="suave">${plural(ts.length, 'tema sem aula', 'temas sem aula')}${filtro ? ' em ' + esc(filtro) + ' (o filtro de mentoria do painel)' : ' na casa inteira'}.</small><input class="busca" id="lt-busca" placeholder="Procurar tema ou disciplina" value="${esc(L.busca)}" aria-label="Procurar tema ou disciplina"></div>
      <div class="linha" style="justify-content:flex-start;flex-wrap:wrap">${pedidos ? `<button class="botao sec mini" data-ac="lt-pedidos">Marcar ${pedidos === 1 ? 'o tema que tem' : 'os ' + pedidos + ' que têm'} pedido de aula</button>` : ''}<button class="botao sec mini" data-ac="lt-todos">${b ? 'Marcar os ' + discs.reduce((x, d) => x + d.temas.length, 0) + ' da busca' : 'Marcar todos'}</button>${n ? '<button class="sair" style="margin:0" data-ac="lt-nenhum">desmarcar tudo</button>' : ''}</div>
      ${discs.map(grupo).join('') || '<p class="suave">Nenhum tema com esse nome.</p>'}`}
      ${L.erro ? `<p class="erro-f" role="alert">${esc(L.erro)}</p>` : ''}
      ${L.d && L.d.lotes.length ? `<div class="linha" style="justify-content:flex-start"><button class="sair" style="margin:0" data-ac="lt-abrir">ver ${loteAtivo() ? 'o lote em andamento' : 'os lotes já feitos'}</button></div>` : ''}
      <div class="linha lt-pe"><small class="suave">${n ? `<b>${plural(n, 'tema marcado', 'temas marcados')}.</b> Custo estimado: de ${reais(n)} a ${reais(n * 2)}. Tempo: ${tempo(n)}.` : `Marque os temas. Um lote leva até ${L.max}.`}</small><button class="botao" data-ac="lt-comecar" ${n ? '' : 'disabled'}>Começar o lote</button></div>`;
  }

  // --- Acompanhar o lote
  const ETAPA_L = { fontes: 'Lendo a lei no Planalto', plano: 'Montando o plano da aula', conferir: 'Conferindo e consertando', pacote: 'Escrevendo as perguntas e as questões', entregar: 'Entregando a aula' };
  const AULA_L = { rascunho: ['em preparo', ''], em_revisao: ['em revisão', 'l'], publicada: ['no ar', 'v'], substituida: ['fora do ar', 'e'] };
  // O tema que parou no lote e depois foi gerado pela tela conta como entregue.
  const sitItem = i => i.situacao === 'parou' && i.geracao === 'entregue' ? 'entregue' : i.situacao;
  function itemHtml(i) {
    const s = sitItem(i), nome = `<b>${esc(i.nome)}</b><small>${esc(CURTO[i.disciplina] || i.disciplina)}</small>`;
    if (s === 'parou') return `<div class="lt-i pa"><span>${nome}<small class="lt-m">${esc(i.motivo || 'Parou sem dizer o motivo.')}</small></span>
      <span class="ac">${i.saida === 'dividir' ? `<button class="botao pet mini" data-ac="dv-abrir" data-v="${i.assunto_id}">Dividir o tema</button>` : ''}${i.saida === 'abrir' ? `<button class="botao pet mini" data-ac="ge-abrir" data-v="${i.assunto_id}">Abrir o tema</button>` : ''}${i.saida !== 'dividir' ? `<button class="botao sec mini" data-ac="lt-repetir" data-v="${i.id}">Tentar de novo</button>` : ''}</span></div>`;
    if (s === 'gerando') { const pausa = (L.d.lotes.find(x => x.id === L.d.aberto) || {}).situacao === 'pausado', et = i.fase === 'escrever' && i.blocos ? `${pausa ? 'escrevendo' : 'Escrevendo'} os blocos: ${i.escritos} de ${i.blocos}` : i.fase === 'escrever' ? `${pausa ? 'escrevendo' : 'Escrevendo'} os blocos` : pausa ? (ETAPA_L[i.fase] || '').toLowerCase() : ETAPA_L[i.fase] || '';
      return `<div class="lt-i"><span>${nome}</span><span class="lt-e ${pausa ? 'pz' : ''}"><i></i>${pausa ? 'Em pausa, ' + et : et}${i.tentativas ? ` · ${i.tentativas + 1}ª tentativa` : ''}</span><span class="ac"><button class="sair" style="margin:0" data-ac="lt-tirar" data-v="${i.id}">interromper</button></span></div>`; }
    if (s === 'na_fila') return `<div class="lt-i"><span>${nome}</span><span class="chip">na fila</span><span class="ac"><button class="sair" style="margin:0" data-ac="lt-tirar" data-v="${i.id}">tirar do lote</button></span></div>`;
    if (s === 'cancelado') return `<div class="lt-i"><span>${nome}</span><span class="chip">não foi gerada</span><span class="ac"></span></div>`;
    const a = AULA_L[i.aula];
    return `<div class="lt-i"><span>${nome}<small>${i.blocos ? plural(i.blocos, 'bloco', 'blocos') + ' · ' : ''}${i.sem_lei ? 'sem texto de lei · ' : ''}${i.avisos ? plural(i.avisos, 'ponto', 'pontos') + ' para quem revisa · ' : 'nenhum ponto em aberto · '}${reais(i.custo)}</small></span>
      <span class="chip ${a ? a[1] : 'e'}">${a ? a[0] : 'aula descartada'}</span><span class="ac">${a && i.aula_id ? `<button class="botao sec mini" data-ac="au-abrir" data-v="${i.aula_id}">${i.aula === 'publicada' || i.aula === 'substituida' ? 'Ver a aula' : 'Abrir a aula'}</button>` : ''}</span></div>`;
  }
  function secao(chave, titulo, itens, explica) {
    if (!itens.length) return '';
    const mostra = L.tudo[chave] ? itens : itens.slice(0, 8);
    return `<div class="lt-s"><div class="linha"><h3>${titulo}</h3><small class="num">${itens.length}</small></div>${explica ? `<small class="suave">${explica}</small>` : ''}
      ${mostra.map(itemHtml).join('')}${itens.length > 8 ? `<button class="sair" style="margin:8px 0 0" data-ac="lt-tudo" data-v="${chave}">${L.tudo[chave] ? 'mostrar só os 8 primeiros' : 'ver os outros ' + (itens.length - 8)}</button>` : ''}</div>`;
  }
  function verHtml() {
    const d = L.d, l = d.lotes.find(x => x.id === d.aberto), its = d.itens, de = k => its.filter(i => sitItem(i) === k);
    const outros = d.lotes.filter(x => x.id !== d.aberto);
    const anteriores = outros.length ? `<div class="lt-s"><div class="linha"><h3>Outros lotes</h3><small class="num">${outros.length}</small></div>${outros.map(x => `<div class="lt-i"><span><b>${esc(quando(x.criado_em))}</b><small>pedido por ${esc(quem(x.autor))}</small></span>
        <span><small>${x.entregues} de ${x.temas} entregues${x.parados ? ' · ' + plural(x.parados, 'parou', 'pararam') : ''}${x.na_fila + x.gerando ? ' · ' + (x.na_fila + x.gerando) + ' por gerar' : ''} · ${reais(x.custo)}</small></span><span class="ac"><button class="botao sec mini" data-ac="lt-ver" data-v="${x.id}">Ver</button></span></div>`).join('')}</div>` : '';
    if (!l) return `<p class="suave">Nenhum lote em andamento.</p><div class="linha" style="justify-content:flex-start"><button class="botao" data-ac="lt-novo">Montar um lote</button></div>${anteriores}`;
    const ativo = l.situacao !== 'encerrado', falta = l.na_fila + l.gerando;
    return `<div class="linha" style="justify-content:flex-start;flex-wrap:wrap"><span class="chip ${l.situacao === 'andando' ? 'a' : l.situacao === 'pausado' ? 'l' : 'v'}">${l.situacao === 'andando' ? 'Gerando' : l.situacao === 'pausado' ? 'Pausado' : 'Terminado'}</span><small class="suave">pedido por ${esc(quem(l.autor))} em ${esc(quando(l.criado_em))}${l.encerrado_em ? ', terminou em ' + esc(quando(l.encerrado_em)) : ''}</small></div>
      <div class="meds"><div class="dest"><b class="num">${l.entregues} de ${l.temas}</b><span>${l.temas === 1 ? 'aula entregue' : 'aulas entregues'} para a revisão</span></div><div><b class="num">${l.gerando}</b><span>${l.situacao === 'pausado' ? (l.gerando === 1 ? 'começada, em pausa' : 'começadas, em pausa') : l.gerando === 1 ? 'sendo gerada agora' : 'sendo geradas agora'}</span></div><div><b class="num">${l.na_fila}</b><span>na fila</span></div><div class="${l.parados ? 'al' : ''}"><b class="num">${l.parados}</b><span>${l.parados === 1 ? 'parou e espera' : 'pararam e esperam'} uma pessoa</span></div></div>
      <p class="suave">${ativo ? 'Custo até aqui' : 'Custo do lote'}: ${reais(l.custo)}.${l.situacao === 'andando' ? ` Pode fechar o painel: o lote continua sozinho. ${falta === 1 ? 'Falta 1 tema' : 'Faltam ' + falta + ' temas'}, ${tempo(falta)}.` : l.situacao === 'pausado' ? ' Com o lote pausado, a plataforma termina o passo que estava fazendo e espera.' : ''}</p>
      ${L.erro ? `<p class="erro-f" role="alert">${esc(L.erro)}</p>` : ''}
      <div class="linha" style="justify-content:flex-start;flex-wrap:wrap">${l.situacao === 'andando' ? '<button class="botao sec mini" data-ac="lt-pausar">Pausar</button>' : l.situacao === 'pausado' ? '<button class="botao mini" data-ac="lt-retomar">Retomar</button>' : ''}${ativo ? '<button class="botao sec mini" data-ac="lt-cancelar">Cancelar o que falta</button>' : ''}<button class="botao sec mini" data-ac="lt-novo">Montar outro lote</button></div>
      ${secao('parou', 'Pararam e esperam você', de('parou'), 'A plataforma não escreve a aula quando falta algo que só uma pessoa resolve.')}
      ${secao('gerando', l.situacao === 'pausado' ? 'Começadas, em pausa' : 'Sendo geradas', de('gerando'))}
      ${secao('na_fila', 'Na fila', de('na_fila'))}
      ${secao('entregue', 'Entregues, na coluna Em preparo', de('entregue'), 'Cada aula espera a revisão de uma pessoa antes de ir para o aluno.')}
      ${secao('cancelado', 'Não foram geradas', de('cancelado'))}
      ${anteriores}`;
  }
  function lHtml() {
    const casca = corpo => `<div class="veu" data-ac="fecha"><div class="folha ge-fo lt-fo" role="dialog" aria-label="Gerar aulas em lote" style="width:min(100%,760px)${L.vista ? ';animation:none' : ''}">
      <div class="linha" style="align-items:flex-start"><div><small>Produção</small><h2>${L.modo === 'escolher' ? 'Gerar aulas em lote' : 'Lote de geração'}</h2></div><button class="botao sec mini" data-ac="fecha">Fechar</button></div>${corpo}</div></div>`;
    if (L.ocupado) return casca(`<p class="espera">${esc(L.ocupado)}</p>`);
    if (L.modo === 'escolher') return casca(L.temas ? escolherHtml() : `<p class="erro-f" role="alert">${esc(L.erro)}</p>`);
    return casca(L.d ? verHtml() : `<p class="erro-f" role="alert">${esc(L.erro)}</p><div class="linha" style="justify-content:flex-start"><button class="botao sec mini" data-ac="lt-abrir">Tentar de novo</button></div>`);
  }
  async function lFaz(texto, fn) {
    if (L.ocupado) return; L.ocupado = texto; L.erro = ''; lDesenha();
    try { await fn(); } catch (e) { L.erro = e.message; }
    L.ocupado = ''; lDesenha(); reinicia();
  }
  async function lEscolher() {
    L.modo = 'escolher'; L.marc = {}; L.abertas = {}; L.busca = ''; L.tudo = {};
    const r = await gapi('lote-temas', { mentoria: mentAlvo() });
    L.temas = r.temas; L.max = r.max;
    // Com poucas disciplinas, todas abrem; com muitas, a pessoa abre a que quiser.
    const ds = [...new Set(r.temas.map(t => t.disciplina))]; if (ds.length <= 3) ds.forEach(d => { L.abertas[d] = true; });
  }
  ACOES['lt-abrir'] = v => {
    if (!podeLote()) { torrada('Só o administrador e o pedagógico geram aula.'); return; }
    S.folha = { tipo: 'lote' }; L.vista = false; L.ver = v || null; L.modo = 'ver'; L.tudo = {};
    lFaz('Abrindo…', async () => {
      await lCarrega();
      // Sem lote andando, abre o último lote, se houver; sem nenhum, vai direto para a escolha dos temas.
      if (!L.d.aberto && L.d.lotes.length) { L.ver = L.d.lotes[0].id; await lCarrega(); } else if (!L.d.aberto) await lEscolher();
    });
  };
  ACOES['lt-novo'] = () => {
    if (!podeLote()) { torrada('Só o administrador e o pedagógico geram aula.'); return; }
    if (!lAberta()) { S.folha = { tipo: 'lote' }; L.vista = false; }
    lFaz('Buscando os temas sem aula…', async () => { if (!L.d) await lCarrega(); await lEscolher(); });
  };
  ACOES['lt-ver'] = v => { L.ver = v; L.tudo = {}; lFaz('Abrindo o lote…', lCarrega); };
  ACOES['lt-disc'] = v => { L.abertas[v] = !L.abertas[v]; lDesenha(); };
  ACOES['lt-tudo'] = v => { L.tudo[v] = !L.tudo[v]; lDesenha(); };
  const marca = (ts, sim) => { for (const t of ts) { if (sim && !L.marc[t.id] && marcados().length >= L.max) { torrada(`Um lote leva até ${L.max} temas. Os outros ficam para o próximo lote.`); break; } L.marc[t.id] = sim; } lDesenha(); };
  const daBusca = () => { const b = semAc(L.busca.trim()); return L.temas.filter(t => !b || semAc(t.nome).includes(b) || semAc(t.disciplina).includes(b)); };
  ACOES['lt-pedidos'] = () => marca(L.temas.filter(t => t.pedido), true);
  ACOES['lt-todos'] = () => marca(daBusca(), true);
  ACOES['lt-nenhum'] = () => { L.marc = {}; lDesenha(); };
  ACOES['lt-comecar'] = () => {
    const ids = L.temas.filter(t => L.marc[t.id]).map(t => t.id), n = ids.length; if (!n) return;
    if (!confirm(`Começar o lote com ${plural(n, 'tema', 'temas')}?\n\nCusto estimado: de ${reais(n)} a ${reais(n * 2)}. Tempo: ${tempo(n)}.\n\nA plataforma gera sozinha, mesmo com o painel fechado. Dá para pausar ou cancelar o que falta a qualquer momento.`)) return;
    lFaz('Começando o lote…', async () => {
      const r = await gapi('lote-criar', { assuntos: ids });
      L.modo = 'ver'; L.ver = null; L.tudo = {}; await lCarrega(); listas();
      torrada(r.fora ? `Lote começado com ${plural(r.temas, 'tema', 'temas')}. ${plural(r.fora, 'ficou de fora', 'ficaram de fora')}, porque já ${r.fora === 1 ? 'tem' : 'têm'} aula ou geração em andamento.` : `Lote começado com ${plural(r.temas, 'tema', 'temas')}.`);
    });
  };
  const doLote = (acao, texto, msg, dados) => lFaz(texto, async () => { await gapi(acao, Object.assign({ lote_id: L.d.aberto }, dados || {})); await lCarrega(); if (msg) torrada(msg); listas(); });
  ACOES['lt-pausar'] = () => doLote('lote-pausar', 'Pausando…', 'Lote pausado. A plataforma termina o passo que estava fazendo e espera.');
  ACOES['lt-retomar'] = () => doLote('lote-retomar', 'Retomando…', 'Lote retomado.');
  ACOES['lt-cancelar'] = () => { const l = L.d.lotes.find(x => x.id === L.d.aberto), n = l.na_fila + l.gerando; if (confirm(`Cancelar ${n === 1 ? 'o tema que falta' : 'os ' + n + ' temas que faltam'}? O que estiver sendo gerado é interrompido e descartado. As aulas já entregues ficam.`)) doLote('lote-cancelar', 'Cancelando o que falta…', 'O que faltava foi cancelado.'); };
  ACOES['lt-tirar'] = v => { const i = L.d.itens.find(x => x.id === v); if (!i || (i.situacao === 'gerando' && !confirm('Interromper a geração deste tema? O que já foi escrito é descartado.'))) return; doLote('lote-item', 'Tirando o tema do lote…', 'Tema tirado do lote.', { item_id: v, fazer: 'tirar' }); };
  ACOES['lt-repetir'] = v => doLote('lote-item', 'Pondo o tema de volta na fila…', 'O tema voltou para a fila do lote.', { item_id: v, fazer: 'repetir' });
  document.addEventListener('input', e => { const t = e.target; if (lAberta() && t && t.id === 'lt-busca') { L.busca = t.value; lDesenha(); } });
  document.addEventListener('change', e => {
    const t = e.target; if (!lAberta() || !t || !t.dataset || !L.temas) return;
    if (t.dataset.lt) marca([{ id: t.dataset.lt }], t.checked);
    else if (t.dataset.ld) { const b = daBusca().filter(x => x.disciplina === t.dataset.ld); marca(b, t.checked); }
  });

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
