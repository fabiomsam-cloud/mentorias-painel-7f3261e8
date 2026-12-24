// Painel das mentorias Elite, criar mentoria: o assistente em cinco passos, do edital à publicação.
// A equipe envia o edital, confere e aprova. A plataforma lê o edital, divide em linhas e sugere, para cada assunto, os temas da grade da casa de que ele precisa.
// O edital não cria tema: aponta para a grade. Um assunto amplo aponta para vários temas.
// No painel geral, só dá o nome à mentoria nova. Dentro da mentoria, é a área Passos da criação.
// Carregado depois de geral.js. Usa as ferramentas de painel.js (api, esc, plural, torrada, render, eu, S, CONFIG, NA_CASA, CURTO, FORMATO, TELAS, AO_ENTRAR, ACOES, trocaMentoria, recarregaEd).
(function () {
  const C = { id: null, nova: false, e: null, erro: '', passo: 1, ocupado: '', prog: '', form: null, disc: null, grupos: {}, temas: null, carreiras: null, trocando: null, novo: null, colando: null, buscaT: '', todasD: false };
  const mapi = (acao, dados) => api(acao, dados || {}, 'mentorias');
  const PASSOS = ['Edital', 'Grade', 'Provas', 'Conteúdo', 'Publicar'];
  const CONF = { alta: ['confiança alta', 'v'], media: ['confiança média', 'l'], baixa: ['confiança baixa', 'e'] };
  const COBRE = { igual: 'O tema cobre o que o edital pede.', tema_maior: 'O tema cobre o que o edital pede e mais um pouco.', tema_menor: 'O tema cobre só uma parte do que o edital pede.' };
  const naTela = () => NA_CASA ? (S.area === 'mentorias' && C.nova) : S.area === 'criacao';
  const redesenha = () => { if (naTela()) render(true); };
  const comLogin = () => eu().modo === 'login';
  const adm = () => comLogin() && eu().perfis.includes('administrador');
  const reais = v => 'R$ ' + Number(v || 0).toFixed(2).replace('.', ',');
  const chaveDe = g => (g.cod_assunto == null ? '' : g.cod_assunto) + '|' + g.assunto;

  // ---------- Estado da criação
  function feitos(e) {
    const ds = e.disciplinas, n = e.numeros;
    const p1 = !!e.edital && ds.length > 0 && ds.every(d => d.leitura === 'pronta' && d.linhas > 0);
    const p2 = p1 && ds.every(d => d.casados === d.assuntos);
    return [p1, p2, !!n && n.provas_da_banca > 0, !!n && n.temas > 0 && n.prontos === n.temas, e.mentoria.situacao === 'publicada'];
  }
  async function carrega(manterPasso) {
    try {
      C.e = await mapi('estado', { mentoria_id: C.id }); C.erro = '';
      if (!manterPasso) { const f = feitos(C.e); C.passo = !f[0] ? 1 : !f[1] ? 2 : 5; }
      const l = C.e.leitura;
      if (!C.e.edital && l && l.situacao === 'lido' && !C.form) C.form = JSON.parse(JSON.stringify(Object.assign({}, l.dados, { disciplinas: l.dados.disciplinas.map((d, i) => ({ i, nome: d.nome, bloco: d.bloco, questoes: d.questoes, caracteres: d.caracteres })) })));
      if (C.e.edital && !C.disc && C.e.disciplinas.length) C.disc = (C.e.disciplinas.find(d => d.casados < d.assuntos) || C.e.disciplinas[0]).id;
    } catch (x) { C.erro = x.message; }
    redesenha();
    if (C.passo === 2 && C.disc) carregaGrupos(C.disc);
  }
  async function carregaGrupos(id, forca) {
    C.disc = id; C.trocando = null; C.novo = null; redesenha();
    if (C.grupos[id] && !forca) return;
    try { C.grupos[id] = (await mapi('grupos', { disciplina_id: id })).grupos; } catch (x) { torrada(x.message); }
    redesenha();
  }
  function fecha() { C.nova = false; render(); }

  // ---------- O texto do edital: PDF lido no próprio navegador, arquivo de texto ou texto colado
  function pdfjs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    return new Promise((ok, falha) => {
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
      s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'; ok(window.pdfjsLib); };
      s.onerror = () => falha(new Error('Não consegui carregar o leitor de PDF. Confira a internet ou cole o texto do edital.'));
      document.head.appendChild(s);
    });
  }
  async function textoDoArquivo(arq) {
    if (/\.txt$/i.test(arq.name) || arq.type === 'text/plain') return await arq.text();
    if (!/\.pdf$/i.test(arq.name) && arq.type !== 'application/pdf') throw new Error('Envie o edital em PDF ou em arquivo de texto.');
    if (arq.size > 40 * 1024 * 1024) throw new Error('O PDF passa de 40 MB. Envie só o edital de abertura.');
    const lib = await pdfjs(), doc = await lib.getDocument({ data: await arq.arrayBuffer() }).promise, partes = [];
    for (let p = 1; p <= doc.numPages; p++) {
      C.prog = `Lendo o PDF: página ${p} de ${doc.numPages}`; redesenha();
      const c = await (await doc.getPage(p)).getTextContent();
      partes.push(c.items.map(i => i.str + (i.hasEOL ? '\n' : ' ')).join(''));
    }
    const t = partes.join('\n');
    if (t.replace(/\s+/g, '').length < 2000) throw new Error('Este PDF não tem texto: é uma imagem escaneada. Cole o texto do edital no campo abaixo.');
    return t;
  }

  async function ocupa(rotulo, fn) {
    if (C.ocupado) return; C.ocupado = rotulo; C.prog = ''; redesenha();
    try { await fn(); } catch (x) { torrada(x.message); }
    C.ocupado = ''; C.prog = ''; redesenha();
  }
  // Roda uma lista de tarefas, tantas por vez, mostrando o andamento.
  async function emLote(itens, porVez, rotulo, fn) {
    let feitas = 0, erros = 0, i = 0;
    const um = async () => { while (i < itens.length) { const x = itens[i++]; try { await fn(x); } catch (e) { erros++; } feitas++; C.prog = `${rotulo}: ${feitas} de ${itens.length}`; redesenha(); } };
    C.prog = `${rotulo}: 0 de ${itens.length}`; redesenha();
    await Promise.all(Array.from({ length: Math.min(porVez, itens.length) }, um));
    return erros;
  }

  // ---------- Passo 0: nome e carreira
  function telaNova() {
    const cs = C.carreiras || [];
    return `<section class="cartao"><h2>Mentoria nova</h2>
      <p class="suave">Comece pelo nome. Órgão, cargo, banca e disciplinas vêm do edital, no passo seguinte.</p>
      <form data-form="cm-nova" novalidate>
        <label class="campo">Nome da mentoria<input id="cm-nome" maxlength="80" placeholder="Elite PC-MG Investigador" autocomplete="off"></label>
      <p class="suave" style="font-size:13.5px">Ao criar, o painel já abre dentro dela, nos passos da criação.</p>
        <div class="campo">Carreira<small class="suave" style="font-weight:500">Os blocos de aula direcionados a esta carreira aparecem para os alunos desta mentoria. Sem carreira, eles veem só os blocos gerais. Dá para mudar depois.</small>
          <div class="linha" style="justify-content:flex-start;flex-wrap:wrap;gap:8px 16px">${cs.length ? cs.map(c => `<label class="marca"><input type="checkbox" value="${c.id}"> ${esc(c.nome)}</label>`).join('') : '<small class="suave" style="font-weight:500">Nenhuma carreira criada ainda. Crie em Carreiras, na lista de mentorias.</small>'}</div></div>
        <p class="erro-f" id="cm-erro" role="alert"></p>
        ${comLogin() ? `<div class="linha" style="justify-content:flex-start"><button class="botao pet" type="submit" ${C.ocupado ? 'disabled' : ''}>Criar e ir para o edital</button></div>` : '<p class="nota"><b>Login.</b> Criar mentoria fica com o nome de quem criou, então só aparece para quem entra com o próprio login.</p>'}
      </form></section>`;
  }

  // ---------- Passo 1: edital
  function passoEdital() {
    const e = C.e, l = e.leitura;
    if (e.edital) return fichaPronta();
    if (l && l.situacao === 'lido' && C.form) return revisao();
    return `<section class="cartao"><h2>Envie o edital</h2>
      <p class="suave">A plataforma lê o edital de abertura: órgão, cargo, banca, formato da prova, disciplinas e o conteúdo programático de cada uma. Você confere antes de virar ficha.</p>
      ${C.ocupado ? `<p class="espera">${esc(C.prog || C.ocupado)}</p>` : `
      <label class="campo">Edital em PDF ou em texto<input id="cm-arq" type="file" accept=".pdf,.txt,application/pdf,text/plain"></label>
      <label class="campo">Ou cole o texto do edital<textarea id="cm-txt" rows="5" placeholder="Use este campo se o PDF for uma imagem escaneada."></textarea></label>
      <label class="campo">Cargo desta mentoria<input id="cm-cargo" maxlength="160" placeholder="Só se o edital tiver mais de um cargo"></label>
      <p class="erro-f" id="cm-erro" role="alert"></p>
      ${comLogin() ? '<div class="linha" style="justify-content:flex-start"><button class="botao pet" data-ac="cm-enviar">Enviar e ler o edital</button><small class="suave">A leitura leva cerca de um minuto.</small></div>' : '<p class="nota"><b>Login.</b> Enviar o edital fica com o nome de quem enviou, então só aparece para quem entra com o próprio login.</p>'}`}
      ${l && l.situacao === 'enviado' && !C.ocupado ? `<p class="nota"><b>Edital já enviado${l.arquivo ? ' (' + esc(l.arquivo) + ')' : ''}.</b> A leitura não terminou. <button class="botao sec mini" data-ac="cm-ler" data-v="${l.id}">Ler agora</button></p>` : ''}</section>`;
  }
  function revisao() {
    const f = C.form, v = k => esc(f[k] == null ? '' : f[k]);
    const campo = (k, rot, extra) => `<label class="campo">${rot}<input data-f="${k}" value="${v(k)}" ${extra || ''}></label>`;
    return `<section class="cartao"><div class="linha"><h2>Confira o que a plataforma leu</h2><small class="suave">${C.e.leitura.arquivo ? esc(C.e.leitura.arquivo) + ' · ' : ''}${Number(C.e.leitura.caracteres).toLocaleString('pt-BR')} caracteres</small></div>
      ${(f.avisos || []).length ? `<p class="nota"><b>A leitura pede atenção.</b> ${f.avisos.map(esc).join(' ')}</p>` : ''}
      <div class="grade4">${campo('orgao', 'Órgão', 'maxlength="160"')}${campo('cargo', 'Cargo', 'maxlength="160"')}${campo('banca', 'Banca', 'maxlength="80"')}${campo('ano', 'Ano do edital', 'type="number" min="1990" max="2100"')}
        <label class="campo">Formato das questões<select data-f="formato_questoes"><option value="">Escolha</option>${Object.keys(FORMATO).map(k => `<option value="${k}" ${f.formato_questoes === k ? 'selected' : ''}>${FORMATO[k]}</option>`).join('')}</select></label>
        ${f.formato_questoes === 'multipla_escolha' ? campo('alternativas', 'Alternativas por questão', 'type="number" min="2" max="6"') : ''}
        ${campo('escolaridade', 'Escolaridade', 'maxlength="200"')}${campo('data_prova', 'Data da prova', 'type="date"')}
        <label class="campo">A data é<select data-f="data_prova_tipo"><option value="">Sem data</option><option value="provavel" ${f.data_prova_tipo === 'provavel' ? 'selected' : ''}>Provável</option><option value="real" ${f.data_prova_tipo === 'real' ? 'selected' : ''}>Marcada</option></select></label></div>
      ${campo('regra_pontuacao', 'Pontuação', 'maxlength="300"')}
      <label class="marca"><input type="checkbox" data-f="tem_discursiva" ${f.tem_discursiva ? 'checked' : ''}> Tem prova discursiva</label>
      ${f.tem_discursiva ? campo('discursiva_descricao', 'Qual prova discursiva', 'maxlength="200"') : ''}
      <h3>Disciplinas da prova objetiva</h3>
      <p class="suave" style="font-size:13.5px">${(f.blocos || []).length ? 'A prova é dividida em: ' + f.blocos.map(b => esc(b.nome) + (b.itens != null ? ' (' + b.itens + ' questões)' : '')).join('; ') + '. ' : ''}Soma das questões por disciplina: <b class="num">${f.disciplinas.reduce((s, d) => s + (Number(d.questoes) || 0), 0)}</b>.</p>
      <div class="cm-ds">${f.disciplinas.map((d, k) => `<div><input data-fd="${k}.nome" value="${esc(d.nome)}" maxlength="160" aria-label="Nome da disciplina ${k + 1}">
        <select data-fd="${k}.bloco" aria-label="Bloco da disciplina ${k + 1}"><option value="">Sem bloco</option>${(f.blocos || []).map(b => `<option ${b.nome === d.bloco ? 'selected' : ''}>${esc(b.nome)}</option>`).join('')}</select>
        <input data-fd="${k}.questoes" type="number" min="0" max="500" value="${d.questoes == null ? '' : d.questoes}" placeholder="questões" aria-label="Questões da disciplina ${k + 1}">
        <small class="${d.caracteres ? 'suave' : 'am'}">${d.caracteres ? 'programa achado: ' + Number(d.caracteres).toLocaleString('pt-BR') + ' caracteres' : 'programa não achado: cole depois'}</small>
        <button class="sair" style="margin:0" data-ac="cm-tira-disc" data-v="${k}">tirar</button></div>`).join('')}</div>
      <p class="erro-f" id="cm-erro" role="alert"></p>
      <div class="linha"><button class="sair" style="margin:0" data-ac="cm-outro">enviar outro arquivo</button>${comLogin() ? `<button class="botao pet" data-ac="cm-ficha" ${C.ocupado ? 'disabled' : ''}>${C.ocupado ? esc(C.ocupado) : 'Está certo: criar a ficha'}</button>` : ''}</div></section>`;
  }
  function fichaPronta() {
    const e = C.e, ed = e.edital, ds = e.disciplinas, aLer = ds.filter(d => d.leitura !== 'pronta' && d.tem_programa), semProg = ds.filter(d => !d.tem_programa && !d.linhas);
    const linhas = ds.reduce((s, d) => s + d.linhas, 0), conf = ds.reduce((s, d) => s + d.conferidas, 0), custo = (e.leitura && e.leitura.uso || []).reduce((s, u) => s + (u.reais || 0), 0);
    return `<section class="cartao"><div class="linha"><h2>Ficha do edital</h2><span class="chip">${esc(ed.banca)} · ${esc(ed.ano)} · ${esc(FORMATO[ed.formato_questoes])}</span></div>
      <small class="suave">${esc(e.mentoria.orgao)} · ${esc(e.mentoria.cargo)}${custo ? ' · leitura pela IA até aqui: ' + reais(custo) : ''}</small>
      ${C.ocupado ? `<p class="espera">${esc(C.prog || C.ocupado)}</p>` : aLer.length ? `<p class="nota"><b>Falta dividir o programa em linhas.</b> ${plural(aLer.length, 'disciplina espera', 'disciplinas esperam')} a leitura. <button class="botao pet mini" data-ac="cm-ler-linhas">Ler as linhas</button></p>` : ''}
      ${ds.map(d => `<div class="it cm-d"><span class="t">${esc(d.disciplina)}<small>${d.linhas ? `${plural(d.linhas, 'linha', 'linhas')} · ${plural(d.assuntos, 'assunto', 'assuntos')}${d.questoes != null ? ' · ' + plural(d.questoes, 'questão na prova', 'questões na prova') : ''}` : d.tem_programa ? 'programa achado, linhas ainda não lidas' : 'programa não achado no edital'}</small>
          ${d.leitura_erro ? `<small class="am">${esc(d.leitura_erro)}</small>` : ''}${d.nao_literais ? `<small class="am">${plural(d.nao_literais, 'linha tem', 'linhas têm')} texto que não está igual ao do edital.</small>` : ''}</span>
        <span class="ac">${d.leitura === 'pronta' && d.linhas ? '<span class="chip v">lida</span>' : d.leitura === 'erro' ? '<span class="chip e">erro</span>' : '<span class="chip l">a ler</span>'}${!d.conferidas && !d.casados && comLogin() && !C.ocupado ? `<button class="sair" style="margin:0" data-ac="cm-colar" data-v="${d.id}">${d.tem_programa ? 'trocar o programa' : 'colar o programa'}</button>${d.tem_programa && d.linhas ? `<button class="sair" style="margin:0" data-ac="cm-reler" data-v="${d.id}">ler de novo</button>` : ''}` : ''}</span>
        ${C.colando === d.id ? `<div class="cm-cola"><label class="campo">Programa de ${esc(d.disciplina)}, copiado do edital<textarea id="cm-prog" rows="6" maxlength="40000"></textarea></label><div class="linha" style="justify-content:flex-start"><button class="botao pet mini" data-ac="cm-colar-ok" data-v="${d.id}">Salvar e ler as linhas</button><button class="botao sec mini" data-ac="cm-colar-nao">Cancelar</button></div></div>` : ''}</div>`).join('')}
      ${semProg.length && !C.ocupado ? `<p class="nota"><b>Programa não achado.</b> Em ${plural(semProg.length, 'disciplina', 'disciplinas')} a plataforma não localizou o conteúdo programático. Cole o trecho do edital em "colar o programa".</p>` : ''}
      ${linhas ? `<p class="nota"><b>Conferência das linhas.</b> ${conf} de ${linhas} linhas conferidas. O texto de cada linha vem do edital; a lei ligada e o tipo são propostas da IA. A conferência é feita na área Edital, com esta mentoria aberta. <button class="botao sec mini" data-ac="cm-ir" data-v="edital">Abrir a área Edital desta mentoria</button></p>` : ''}</section>`;
  }

  // ---------- Passo 2: cada assunto do edital aponta para os temas da grade
  const temaLinha = t => `<span class="cm-t"><b>${esc(CURTO[t.disciplina] || t.disciplina)} · ${esc(t.nome)}</b>${t.aula ? '<i class="chip v">aula no ar</i>' : t.video ? '<i class="chip">só vídeo</i>' : ''}</span>`;
  function escolhaHtml(g, d) {
    // A lista para marcar os temas à mão: primeiro a disciplina que corresponde à do edital; as outras, a pedido.
    const ts = C.temas || [], q = sem(C.buscaT.trim()), marcados = C.marc || new Set(), dz = d.disciplina_biblioteca;
    const ve = ts.filter(t => marcados.has(t.id) || (q ? sem(t.disciplina + ' ' + t.nome).includes(q) : (C.todasD || !dz || t.disciplina === dz)));
    const grupos = {}; ve.forEach(t => { (grupos[t.disciplina] = grupos[t.disciplina] || []).push(t); });
    const ordem = Object.keys(grupos).sort((a, b) => (b === dz) - (a === dz) || a.localeCompare(b));
    return `<span class="para"><input class="busca" id="cm-busca-t" type="search" placeholder="Procurar tema na grade" aria-label="Procurar tema na grade" value="${esc(C.buscaT)}" style="max-width:none">
      <span class="gr-cx" style="grid-template-columns:minmax(0,1fr);max-height:240px">${ordem.map(n => `<small class="au-r" style="margin-top:4px">${esc(n)}</small>${grupos[n].map(t => `<label><input type="checkbox" data-cmt="${t.id}" ${marcados.has(t.id) ? 'checked' : ''}> ${esc(t.nome)}${t.aula ? ' <small>(com aula)</small>' : ''}</label>`).join('')}`).join('') || '<small>Nenhum tema da grade com esse nome.</small>'}</span>
      ${dz && !C.todasD && !q ? '<button class="sair" style="margin:0" data-ac="cm-todas-d">ver os temas das outras disciplinas</button>' : ''}<small>${plural(marcados.size, 'tema marcado', 'temas marcados')}.</small></span>
      <span class="ac"><button class="botao pet mini" data-ac="cm-liga-sel" data-v="${esc(chaveDe(g))}" ${marcados.size ? '' : 'disabled'}>Ligar aos marcados</button><button class="botao sec mini" data-ac="cm-cancela">Cancelar</button></span>`;
  }
  function grupoHtml(g, d) {
    const k = chaveDe(g), s = g.sugestao, sub = g.subitens.length ? `<small>${esc(g.subitens.join('; ').slice(0, 260))}${g.subitens.join('; ').length > 260 ? '…' : ''}</small>` : '';
    const topo = `<span class="t">${g.cod_assunto ? esc(g.cod_assunto) + '. ' : ''}${esc(g.assunto)}${sub}${g.lei ? `<small>Lei ligada: ${esc(g.lei)}</small>` : ''}</span>`;
    const pode = comLogin() && !C.ocupado, faltas = (s && s.faltas) || [];
    const faltaHtml = faltas.map((f, n) => `<span class="cm-f"><b>A grade não tem tema para:</b> ${esc(f.nome)} <small>em ${esc(f.disciplina)}${f.cobre ? ' · ' + esc(f.cobre) : ''}</small>${pode ? `<button class="sair" style="margin:0" data-ac="cm-novo" data-v="${esc(k)}" data-n="${n}">criar este tema na grade e ligar</button>` : ''}</span>`).join('');
    let lado;
    if (g.temas.length) lado = `<span class="para">${g.temas.map(temaLinha).join('')}</span>
      <span class="ac"><span class="chip v">${g.temas.length === 1 ? 'ligado a 1 tema' : 'ligado a ' + g.temas.length + ' temas'}</span>${pode && C.e.mentoria.situacao !== 'publicada' ? `<button class="sair" style="margin:0" data-ac="cm-desfaz" data-v="${esc(k)}">desfazer</button>` : ''}</span>`;
    else if (C.trocando === k) lado = escolhaHtml(g, d);
    else if (C.novo && C.novo.k === k) { const f = faltas[C.novo.n] || {};
      lado = `<span class="para"><small>O tema entra na grade marcado para quem ensina a matéria conferir. A disciplina precisa ter grade aprovada.</small><label class="campo">Disciplina da grade<input id="cm-nd" maxlength="120" value="${esc(f.disciplina || d.disciplina_biblioteca || d.disciplina)}"></label><label class="campo">Nome do tema<input id="cm-nn" maxlength="160" value="${esc(f.nome || '')}"></label><label class="campo">O que ele cobre<input id="cm-nc" maxlength="400" value="${esc(f.cobre || '')}"></label></span>
      <span class="ac"><button class="botao pet mini" data-ac="cm-liga-novo" data-v="${esc(k)}">Criar na grade e ligar</button><button class="botao sec mini" data-ac="cm-cancela">Cancelar</button></span>`; }
    else if (s) lado = `<span class="para">${s.temas.map(temaLinha).join('') || '<small>A IA não achou tema da grade para este assunto.</small>'}${s.motivo ? `<small>${esc(s.motivo)}</small>` : ''}${faltaHtml}</span>
      <span class="ac"><span class="chip ${CONF[s.confianca][1]}">${CONF[s.confianca][0]}</span>${pode ? `${s.temas.length ? `<button class="botao pet mini" data-ac="cm-liga-sug" data-v="${esc(k)}">Confirmar${s.temas.length > 1 ? ' os ' + s.temas.length : ''}</button>` : ''}<button class="botao sec mini" data-ac="cm-troca" data-v="${esc(k)}">Escolher os temas</button>` : ''}</span>`;
    else lado = `<span class="para" style="background:var(--cinza-2)"><small>Sem sugestão ainda.</small></span><span class="ac">${pode ? `<button class="botao sec mini" data-ac="cm-troca" data-v="${esc(k)}">Escolher os temas</button>` : ''}</span>`;
    return `<div class="it cm-g">${topo}${lado}</div>`;
  }
  function passoBiblioteca() {
    const e = C.e, ds = e.disciplinas, n = e.numeros;
    if (!feitos(e)[0]) return '<section class="cartao"><p class="suave">Este passo abre quando a ficha do edital estiver com as linhas de todas as disciplinas.</p></section>';
    const tot = ds.reduce((s, d) => s + d.assuntos, 0), cas = ds.reduce((s, d) => s + d.casados, 0), sug = ds.reduce((s, d) => s + d.sugeridos, 0), semSug = tot - cas - sug;
    const d = ds.find(x => x.id === C.disc) || ds[0], gs = C.grupos[d.id];
    return `<section class="cartao"><div class="linha"><h2>Cada assunto do edital aponta para os temas da grade</h2><b class="num">${cas} de ${tot} ligados</b></div>
      <div class="trilho v"><b style="width:${tot ? Math.round(cas / tot * 100) : 0}%"></b></div>
      <p class="suave" style="font-size:13.5px">O tema é o que o aluno estuda: aula, cartões, perguntas e questões ficam presos a ele. Os temas são os da grade da casa, cortados no tamanho de uma aula. O edital não cria tema: cada assunto aponta para os temas de que precisa, e um assunto amplo aponta para vários. O que já estiver pronto na grade, esta mentoria aproveita.</p>
      ${n.temas_na_grade === 0 ? `<p class="nota ge-av"><b>A biblioteca ainda não tem grade aprovada.</b> Antes de ligar o edital, monte e aprove a grade das disciplinas dele na Biblioteca, no painel geral. <button class="botao sec mini" data-ac="cm-ir" data-v="biblioteca">Abrir a Biblioteca</button></p>` : ''}
      ${n.falta_na_grade ? `<p class="nota ge-av"><b>${n.falta_na_grade === 1 ? 'Em 1 assunto' : 'Em ' + n.falta_na_grade + ' assuntos'}, a grade não tem tema para tudo o que o edital pede.</b> Veja o aviso em cada assunto: ou falta montar a grade daquela disciplina, ou falta um tema nela.</p>` : ''}
      ${C.ocupado ? `<p class="espera">${esc(C.prog || C.ocupado)}</p>` : `<div class="linha" style="justify-content:flex-start;flex-wrap:wrap;gap:8px">
        ${semSug > 0 && n.temas_na_grade ? `<button class="botao pet mini" data-ac="cm-sugerir">Pedir à IA os temas de ${plural(semSug, 'assunto', 'assuntos')}</button>` : ''}
        ${comLogin() && n.altas_existe ? `<button class="botao mini" data-ac="cm-altas" data-v="existe">Confirmar ${plural(n.altas_existe, 'ligação', 'ligações')} de confiança alta</button>` : ''}
        ${sug && !semSug ? `<button class="sair" style="margin:0" data-ac="cm-sugerir">pedir as sugestões de novo</button>` : ''}</div>
`}
      ${!comLogin() ? '<p class="nota"><b>Login.</b> Ligar assunto a tema fica com o nome de quem ligou, então só aparece para quem entra com o próprio login.</p>' : ''}</section>
    <section class="cartao">
      <div class="filtros" role="group" aria-label="Disciplina">${ds.map(x => `<button data-ac="cm-disc" data-v="${x.id}" aria-pressed="${x.id === d.id}">${esc(CURTO[x.disciplina] || x.disciplina.replace(/^Noções de /, ''))} <i class="num ${x.casados === x.assuntos ? '' : 'falta'}">${x.casados}/${x.assuntos}</i></button>`).join('')}</div>
      <div class="linha"><span><b>${esc(d.disciplina)}</b>${d.disciplina_biblioteca ? ` <span class="suave">· na grade: ${esc(d.disciplina_biblioteca)}</span>` : ''}</span></div>
      ${gs ? gs.map(g => grupoHtml(g, d)).join('') : '<p class="espera">Carregando os assuntos…</p>'}</section>`;
  }

  // ---------- Passos 3, 4 e 5
  function passoProvas() {
    const e = C.e, n = e.numeros;
    if (!e.edital) return '<section class="cartao"><p class="suave">Este passo abre depois da ficha do edital.</p></section>';
    return `<section class="cartao"><h2>Provas da banca ${esc(e.edital.banca)}</h2>
      <div class="meds dois-m"><div class="${n.provas_da_banca ? 'dest' : 'al'}"><b class="num">${n.provas_da_banca}</b><span>${n.provas_da_banca === 1 ? 'prova conferida' : 'provas conferidas'} desta banca</span></div><div><b class="num">${n.provas_enviadas}</b><span>${n.provas_enviadas === 1 ? 'prova enviada' : 'provas enviadas'} desta banca</span></div></div>
      <p class="suave" style="font-size:13.5px">É das provas reais da banca que saem a frequência de cada tema, a ordem do plano do aluno e as questões no formato dela. Sem prova conferida, o plano segue a ordem do edital e o Raio-X fica vazio. O envio e a conferência são feitos na área Provas, do painel geral: a prova enviada serve a todas as mentorias da mesma banca.</p>
      <p class="nota"><b>Separação das questões.</b> Nesta versão a equipe envia o caderno e o gabarito, e a separação das questões por tema ainda entra pelo administrador. A separação automática pela plataforma é a próxima entrega.</p>
      <div><button class="botao sec mini" data-ac="cm-ir" data-v="provas">Abrir as Provas, no painel geral</button></div></section>`;
  }
  function passoConteudo() {
    const e = C.e, n = e.numeros;
    if (!e.edital || !n.temas) return '<section class="cartao"><p class="suave">Este passo abre quando os assuntos do edital estiverem ligados a temas da biblioteca.</p></section>';
    const semExp = n.temas - n.com_aula - n.so_video;
    return `<section class="cartao"><div class="linha"><h2>O que já está pronto e o que falta produzir</h2><b class="num">${n.prontos} de ${n.temas} temas prontos para o plano</b></div>
      <div class="trilho v"><b style="width:${Math.round(n.prontos / n.temas * 100)}%"></b></div>
      <div class="meds"><div class="dest"><b class="num">${n.de_outras}</b><span>${n.de_outras === 1 ? 'tema que outra mentoria também usa' : 'temas que outra mentoria também usa'}: o que for produzido vale para as duas</span></div><div><b class="num">${n.com_aula}</b><span>${n.com_aula === 1 ? 'tema com aula em blocos no ar' : 'temas com aula em blocos no ar'}</span></div><div><b class="num">${n.so_video}</b><span>${n.so_video === 1 ? 'tema só com videoaula' : 'temas só com videoaula'}</span></div><div class="${semExp ? 'al' : ''}"><b class="num">${semExp}</b><span>${semExp === 1 ? 'tema sem explicação nenhuma' : 'temas sem explicação nenhuma'}</span></div></div>
      <p class="suave" style="font-size:13.5px">Tema pronto para o plano é o que tem explicação (aula ou videoaula) e o pacote aprovado: perguntas, cartões e questões no formato desta banca (${esc(FORMATO[e.edital.formato_questoes]).toLowerCase()}). O pedido de aula e de pacote é feito na Produção, do painel geral: o que for produzido vale para todas as mentorias que usam o tema.</p>
      <div class="linha" style="justify-content:flex-start;flex-wrap:wrap;gap:8px"><button class="botao sec mini" data-ac="cm-ir" data-v="cobertura">Abrir a Cobertura desta mentoria</button><button class="botao sec mini" data-ac="cm-ir" data-v="producao">Produzir o que falta, no painel geral</button></div></section>`;
  }
  function passoPublicar() {
    const e = C.e, n = e.numeros, f = feitos(e), pub = e.mentoria.situacao === 'publicada';
    const ck = [[f[0], 'Ficha do edital com as linhas de todas as disciplinas'], [f[1], 'Todos os assuntos do edital ligados a um tema da biblioteca'], [!!n && n.prontos > 0, n ? `Temas prontos para o plano: ${n.prontos} de ${n.temas}` : 'Temas prontos para o plano'],
      [e.carreiras.length > 0, e.carreiras.length ? 'Carreira: ' + e.carreiras.map(c => c.nome).join(', ') : 'Sem carreira: o aluno vê só os blocos gerais (opcional)'], [!!n && n.provas_da_banca > 0, n && n.provas_da_banca ? plural(n.provas_da_banca, 'prova da banca conferida', 'provas da banca conferidas') : 'Nenhuma prova da banca conferida (opcional, mas o Raio-X fica vazio)'],
      [!!n && n.ofertas > 0, n && n.ofertas ? 'Oferta da Hubla ligada' : 'Nenhuma oferta da Hubla ligada (a matrícula é feita à mão, na área Alunos)']];
    const pode = f[0] && f[1] && n && n.prontos > 0;
    return `<section class="cartao"><div class="linha"><h2>${pub ? 'Mentoria publicada' : 'Publicar a mentoria'}</h2><span class="chip ${pub ? 'v' : 'l'}">${pub ? 'Publicada' : 'Em preparação'}</span></div>
      <div class="ck">${ck.map(x => `<div class="${x[0] ? 's' : ''}"><i>${x[0] ? '✓' : ''}</i>${esc(x[1])}</div>`).join('')}</div>
      <p class="suave" style="font-size:13.5px">Os três primeiros itens são obrigatórios. Publicar marca a mentoria como pronta para receber alunos; os temas que ainda não estão prontos entram no plano de cada aluno assim que ficarem.</p>
      ${C.ocupado ? `<p class="espera">${esc(C.ocupado)}</p>` : adm() ? `<div class="linha">${n && !n.matriculas && !pub ? '<button class="sair" style="margin:0" data-ac="cm-arquivar">arquivar esta mentoria</button>' : '<span></span>'}${pub ? '<button class="botao sec mini" data-ac="cm-despublicar">Voltar para preparação</button>' : `<button class="botao" data-ac="cm-publicar" ${pode ? '' : 'disabled'}>Publicar a mentoria</button>`}</div>`
        : '<p class="nota"><b>Publicação.</b> Só o administrador publica, entrando com o próprio login.</p>'}</section>`;
  }

  function telaAssistente() {
    const volta = C.nova ? '<button class="botao sec mini" data-ac="cm-fechar">← Todas as mentorias</button>' : '';
    if (C.nova) return `<div class="topo"><div><div class="rot">Criar mentoria</div><h1>Mentoria nova</h1><p>Cinco passos: edital, biblioteca, provas, conteúdo e publicação. Você pode parar e voltar: tudo fica salvo.</p></div>${volta}</div>` + telaNova();
    if (C.erro) return `<div class="topo"><div><div class="rot">Passos da criação</div><h1>Não deu para abrir</h1></div>${volta}</div><section class="cartao"><p>${esc(C.erro)}</p><div><button class="botao pet" data-ac="cm-recarregar">Tentar de novo</button></div></section>`;
    if (!C.e) return `<div class="topo"><div><div class="rot">Passos da criação</div><h1>Do edital à publicação</h1></div>${volta}</div><p class="espera">Carregando…</p>`;
    const e = C.e, f = feitos(e);
    const corpo = [passoEdital, passoBiblioteca, passoProvas, passoConteudo, passoPublicar][C.passo - 1]();
    return `<div class="topo"><div><div class="rot">Passos da criação</div><h1>Do edital à publicação</h1><p>Você pode parar e voltar: tudo fica salvo. A plataforma lê e sugere; nada vale sem a conferência de uma pessoa.</p></div></div>
      <div class="cm-passos" role="tablist" aria-label="Passos da criação">${PASSOS.map((p, k) => `<button role="tab" data-ac="cm-passo" data-v="${k + 1}" aria-pressed="${C.passo === k + 1}" class="${f[k] ? 'ok' : ''}"><i>${f[k] ? '✓' : k + 1}</i>${p}</button>`).join('')}</div>${corpo}`;
  }

  // No painel geral, a área Mentorias mostra a lista ou o formulário da mentoria nova. Dentro da mentoria, os passos são uma área do menu.
  if (NA_CASA) { const telaLista = TELAS.mentorias; TELAS.mentorias = () => C.nova ? telaAssistente() : telaLista(); }
  else { TELAS.criacao = telaAssistente; AO_ENTRAR.criacao = () => { C.id = S.ed.edital.mentoria_id; carrega(!!C.e); }; }

  // ---------- Ações
  const grupoDe = k => (C.grupos[C.disc] || []).find(g => chaveDe(g) === k);
  const discAtual = () => C.e.disciplinas.find(d => d.id === C.disc);
  async function depoisDeLigar() { delete C.grupos[C.disc]; C.trocando = null; C.novo = null; C.temas = null; await carrega(true); }
  async function liga(k, alvo) {
    const g = grupoDe(k); if (!g) return;
    await ocupa('Ligando…', async () => { const r = await mapi('casar', Object.assign({ disciplina_id: C.disc, cod_assunto: g.cod_assunto, assunto: g.assunto }, alvo)); torrada(r.novo ? 'Tema criado na grade e ligado ao assunto.' : r.temas === 1 ? 'Assunto ligado ao tema.' : 'Assunto ligado a ' + r.temas + ' temas.'); });
    await depoisDeLigar();
  }
  async function lerLinhas(ds) {
    const erros = await emLote(ds, 3, 'Lendo as linhas das disciplinas', d => mapi('disciplina-ler', { disciplina_id: d.id }));
    torrada(erros ? `${erros === 1 ? 'Uma disciplina não foi lida' : erros + ' disciplinas não foram lidas'}. Tente de novo.` : 'Linhas lidas. Confira os avisos de cada disciplina.');
  }
  async function precisaTemas() { if (!C.temas) { try { C.temas = (await mapi('temas')).temas; } catch (x) { torrada(x.message); C.temas = []; } } }

  ACOES['cm-nova'] = async () => { C.nova = true; C.id = null; C.e = null; render(); if (!C.carreiras) { try { C.carreiras = (await mapi('carreiras')).carreiras; } catch (x) { C.carreiras = []; } redesenha(); } };
  ACOES['cm-fechar'] = () => fecha();
  ACOES['cm-recarregar'] = () => { C.erro = ''; render(); carrega(); };
  ACOES['cm-passo'] = v => { C.passo = +v; C.trocando = null; C.novo = null; render(); if (C.passo === 2 && C.disc) carregaGrupos(C.disc); };
  ACOES['cm-disc'] = v => carregaGrupos(v);
  ACOES['cm-ir'] = v => DA_CASA.includes(v) ? paraCasa(v) : trocaMentoria(CONFIG.mentoria, v);
  ACOES['cm-enviar'] = () => {
    const arq = document.getElementById('cm-arq').files[0], colado = document.getElementById('cm-txt').value, cargo = document.getElementById('cm-cargo').value.trim(), erro = document.getElementById('cm-erro');
    if (!arq && colado.trim().length < 2000) { erro.textContent = 'Escolha o arquivo do edital ou cole o texto dele.'; return; }
    ocupa('Preparando o edital…', async () => {
      const texto = arq ? await textoDoArquivo(arq) : colado;
      C.prog = 'Enviando o edital…'; redesenha();
      const r = await mapi('edital-enviar', { mentoria_id: C.id, texto, arquivo: arq ? arq.name : 'texto colado', cargo });
      C.prog = 'A plataforma está lendo o edital. Leva cerca de um minuto.'; redesenha();
      await mapi('edital-ler', { leitura_id: r.leitura_id });
      C.form = null; await carrega(true);
    });
  };
  ACOES['cm-ler'] = v => ocupa('A plataforma está lendo o edital. Leva cerca de um minuto.', async () => { await mapi('edital-ler', { leitura_id: v }); C.form = null; await carrega(true); });
  ACOES['cm-outro'] = () => { if (confirm('Descartar esta leitura e enviar outro arquivo?')) { C.form = null; C.e.leitura = null; redesenha(); } };
  ACOES['cm-tira-disc'] = v => { C.form.disciplinas.splice(+v, 1); redesenha(); };
  ACOES['cm-ficha'] = () => ocupa('Criando a ficha…', async () => {
    const f = C.form, n = v => v === '' || v == null ? null : Number(v);
    try {
      await mapi('ficha-criar', { leitura_id: C.e.leitura.id, dados: Object.assign({}, f, { ano: n(f.ano), alternativas: n(f.alternativas), disciplinas: f.disciplinas.map(d => ({ i: d.i, nome: d.nome, bloco: d.bloco || null, questoes: n(d.questoes) })) }) });
    } catch (x) { C.ocupado = ''; redesenha(); const el = document.getElementById('cm-erro'); if (el) el.textContent = x.message; throw new Error(x.message); }
    C.form = null; await carrega(true);
    await lerLinhas(C.e.disciplinas.filter(d => d.tem_programa));
    await carrega(true);
    await recarregaEd(); // com a ficha criada, o resto do menu da mentoria abre
  });
  ACOES['cm-ler-linhas'] = () => ocupa('Lendo as linhas…', async () => { await lerLinhas(C.e.disciplinas.filter(d => d.leitura !== 'pronta' && d.tem_programa)); await carrega(true); });
  ACOES['cm-reler'] = v => { if (confirm('Ler de novo as linhas desta disciplina? As linhas atuais dela são trocadas.')) ocupa('Lendo as linhas…', async () => { await mapi('disciplina-ler', { disciplina_id: v }); await carrega(true); }); };
  ACOES['cm-colar'] = v => { C.colando = v; redesenha(); const c = document.getElementById('cm-prog'); if (c) c.focus(); };
  ACOES['cm-colar-nao'] = () => { C.colando = null; redesenha(); };
  ACOES['cm-colar-ok'] = v => { const p = document.getElementById('cm-prog').value; ocupa('Lendo as linhas…', async () => { await mapi('disciplina-programa', { disciplina_id: v, programa: p }); C.colando = null; await mapi('disciplina-ler', { disciplina_id: v }); await carrega(true); }); };
  ACOES['cm-sugerir'] = () => ocupa('Pedindo as sugestões…', async () => {
    // Uma disciplina por vez, na ordem do edital: assim o tema novo proposto para uma já aparece como opção para a seguinte.
    const ds = C.e.disciplinas.filter(d => d.casados < d.assuntos);
    const erros = await emLote(ds, 2, 'Procurando na grade os temas de cada assunto, disciplina por disciplina', d => mapi('casar-sugerir', { disciplina_id: d.id }));
    C.grupos = {}; await carrega(true);
    torrada(erros ? 'Algumas disciplinas ficaram sem sugestão. Peça de novo.' : 'Sugestões prontas. Confira e confirme.');
  });
  ACOES['cm-altas'] = () => { if (confirm('Confirmar todos os assuntos em que a sugestão é de confiança alta e a grade tem tema para tudo?')) ocupa('Confirmando…', async () => { const r = await mapi('casar-altas', { mentoria_id: C.id }); torrada(plural(r.feitos, 'assunto ligado', 'assuntos ligados') + '.'); C.grupos = {}; C.temas = null; await carrega(true); }); };
  ACOES['cm-liga-sug'] = v => { const g = grupoDe(v); if (g && g.sugestao) liga(v, {}); };
  ACOES['cm-troca'] = async v => { await precisaTemas(); const g = grupoDe(v); C.marc = new Set(((g && g.sugestao && g.sugestao.temas) || []).map(t => t.id)); C.buscaT = ''; C.todasD = false; C.trocando = v; C.novo = null; redesenha(); };
  ACOES['cm-todas-d'] = () => { C.todasD = true; redesenha(); };
  ACOES['cm-novo'] = (v, b) => { C.novo = { k: v, n: +(b.dataset.n || 0) }; C.trocando = null; redesenha(); const c = document.getElementById('cm-nn'); if (c) c.focus(); };
  ACOES['cm-cancela'] = () => { C.trocando = null; C.novo = null; redesenha(); };
  ACOES['cm-liga-sel'] = v => { if (C.marc && C.marc.size) liga(v, { temas: [...C.marc] }); };
  ACOES['cm-liga-novo'] = v => liga(v, { novo: { disciplina: document.getElementById('cm-nd').value, nome: document.getElementById('cm-nn').value, cobre: document.getElementById('cm-nc').value } });
  document.addEventListener('change', e => { const id = e.target.dataset && e.target.dataset.cmt; if (!id || !C.marc) return; if (e.target.checked) C.marc.add(id); else C.marc.delete(id); redesenha(); });
  document.addEventListener('input', e => { if (e.target.id !== 'cm-busca-t') return; C.buscaT = e.target.value; redesenha(); const i = document.getElementById('cm-busca-t'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } });
  ACOES['cm-desfaz'] = v => { const g = grupoDe(v); if (g && confirm('Desfazer a ligação deste assunto com a grade? Os temas continuam na biblioteca.')) ocupa('Desfazendo…', async () => { await mapi('descasar', { disciplina_id: C.disc, cod_assunto: g.cod_assunto, assunto: g.assunto }); }).then(depoisDeLigar); };
  ACOES['cm-publicar'] = () => { if (confirm('Publicar esta mentoria, com o seu nome? Ela fica pronta para receber alunos.')) ocupa('Publicando…', async () => { await mapi('publicar', { mentoria_id: C.id }); torrada('Mentoria publicada.'); await carrega(true); }); };
  ACOES['cm-despublicar'] = () => { if (confirm('Voltar esta mentoria para preparação? Os alunos que já estão nela continuam com acesso.')) ocupa('Salvando…', async () => { await mapi('despublicar', { mentoria_id: C.id }); await carrega(true); }); };
  ACOES['cm-arquivar'] = () => { if (confirm('Arquivar esta mentoria? Ela sai das listas do painel. Nada é apagado.')) ocupa('Arquivando…', async () => { await mapi('arquivar', { mentoria_id: C.id }); trocaMentoria(''); }); };

  document.addEventListener('submit', async e => {
    if (!e.target.dataset || e.target.dataset.form !== 'cm-nova') return;
    e.preventDefault(); if (C.ocupado) return;
    const nome = document.getElementById('cm-nome').value.trim(), erro = document.getElementById('cm-erro');
    if (nome.length < 3) { erro.textContent = 'Dê um nome à mentoria, com pelo menos 3 letras.'; return; }
    const carreiras = [...e.target.querySelectorAll('input[type=checkbox]:checked')].map(i => i.value);
    C.ocupado = 'Criando…';
    try { const r = await mapi('criar', { nome, carreiras }); C.ocupado = ''; trocaMentoria(r.slug, 'criacao'); }
    catch (x) { C.ocupado = ''; erro.textContent = x.message; }
  });
  // O formulário de conferência guarda o que a pessoa digita, para não se perder quando a tela é redesenhada.
  const guarda = e => {
    const t = e.target; if (!C.form || !t.dataset) return;
    const v = t.type === 'checkbox' ? t.checked : t.value;
    if (t.dataset.f) { C.form[t.dataset.f] = v; if (['formato_questoes', 'tem_discursiva'].includes(t.dataset.f)) redesenha(); }
    else if (t.dataset.fd) { const [k, campo] = t.dataset.fd.split('.'); if (C.form.disciplinas[+k]) C.form.disciplinas[+k][campo] = v; }
  };
  document.addEventListener('input', guarda);
  document.addEventListener('change', guarda);
})();
