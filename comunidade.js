// Painel das mentorias Elite, área Comunidade: o que moderar e o que anunciar.
// Usa as ferramentas de painel.js (api, esc, plural, quando, torrada, render, S, CONFIG, LOCAL, TELAS, AO_ENTRAR, ACOES, SELOS, eu).
(function () {
  const M = { d: null, erro: '', ocupado: false, encontro: null };
  // Só no computador de desenvolvimento: ?mentoria=slug abre outra mentoria, para os testes não tocarem na mentoria de verdade.
  const MENT = (LOCAL && new URLSearchParams(location.search).get('mentoria')) || CONFIG.mentoria;
  const capi = (acao, dados) => api(acao, Object.assign({ mentoria: MENT }, dados || {}), 'comunidade');
  const redesenha = () => { if (S.area === 'comunidade') render(true); };
  const comLogin = () => eu().modo === 'login';
  const organiza = () => eu().perfis.some(p => p === 'administrador' || p === 'pedagogico');
  const METRICA = { questoes: 'Questões resolvidas', assuntos: 'Assuntos concluídos', missoes: 'Missões do dia cumpridas' };
  const POST = { missao: 'Cartão do dia', grau: 'Cartão de grau novo', faixa: 'Cartão de faixa nova' };
  const dia = iso => new Date(iso).toLocaleString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

  async function carrega() {
    try { M.d = await capi('painel'); M.erro = ''; } catch (e) { M.erro = e.message; }
    redesenha(); render(true);
  }
  async function faz(acao, dados, msg) {
    if (M.ocupado) return false; M.ocupado = true; let ok = true;
    try { await capi(acao, dados); torrada(msg); await carrega(); } catch (e) { torrada(e.message); ok = false; }
    M.ocupado = false; return ok;
  }

  function denuncia(d) {
    const aberta = d.abertas > 0;
    const oque = d.alvo === 'comentario' ? 'Comentário' : POST[d.tipo_post] || 'Publicação';
    return `<div class="sub"><b>${oque} de ${esc(d.autor)}</b>${d.autor_bloqueado ? ' <span class="chip e">bloqueado</span>' : d.autor_silenciado ? ' <span class="chip l">silenciado</span>' : ''}
      <div class="it"><span class="para"><small>${d.alvo === 'comentario' ? 'O comentário' : 'A nota do cartão'}</small><br>${d.texto ? esc(d.texto) : '<span class="suave">Cartão sem nota escrita.</span>'}</span></div>
      <small class="suave">${plural(d.total, 'denúncia', 'denúncias')} · a primeira em ${esc(quando(d.primeira))}${d.motivos.length ? ' · motivo: ' + esc(d.motivos.join(' / ')) : ''}</small>
      <span class="linha" style="justify-content:flex-start;margin-top:6px;flex-wrap:wrap">
        ${aberta ? (comLogin() ? `<button class="botao pet mini" data-ac="cm-decide" data-v="${d.alvo},${d.alvo_id},ocultar">Ocultar</button><button class="botao sec mini" data-ac="cm-decide" data-v="${d.alvo},${d.alvo_id},manter">Manter</button>` : '<span class="chip l">esperando decisão</span>')
          : `<span class="chip ${d.decisao === 'ocultada' ? 'e' : 'v'}">${d.decisao === 'ocultada' ? 'Ocultada' : 'Mantida'}</span>${d.decidido_por ? `<small class="suave">por ${esc(d.decidido_por)}</small>` : ''}`}
        ${comLogin() ? (d.autor_silenciado ? `<button class="sair" data-ac="cm-membro" data-v="${d.autor_id},dar_voz">devolver a voz</button>` : `<button class="sair" data-ac="cm-membro" data-v="${d.autor_id},silenciar">silenciar o autor por 7 dias</button>`) : ''}
        ${comLogin() && organiza() ? (d.autor_bloqueado ? `<button class="sair" data-ac="cm-membro" data-v="${d.autor_id},desbloquear">desbloquear</button>` : `<button class="sair" data-ac="cm-membro" data-v="${d.autor_id},bloquear">bloquear na comunidade</button>`) : ''}</span></div>`;
  }
  function encontroForm() {
    const e = M.encontro;
    return `<form id="f-encontro" novalidate><div class="grade4">
        <label class="campo">Dia e hora<input id="en-quando" type="datetime-local" value="${esc(e.quando)}"></label>
        <label class="campo">Nome do encontro<input id="en-titulo" maxlength="120" value="${esc(e.titulo)}"></label>
        <label class="campo">Com quem<input id="en-com" maxlength="120" value="${esc(e.com_quem)}" placeholder="Com o professor Fábio"></label>
        <label class="campo">Link da sala<input id="en-link" maxlength="500" value="${esc(e.link)}" placeholder="https://"></label></div>
      <p class="erro-f" id="en-erro" role="alert"></p>
      <div class="linha" style="margin-top:8px;justify-content:flex-start"><button class="botao" type="submit">${e.id ? 'Salvar a mudança' : 'Marcar o encontro'}</button><button class="botao sec" type="button" data-ac="cm-en-desiste">Cancelar</button></div></form>`;
  }

  TELAS.comunidade = function () {
    const topo = `<div class="topo"><div><div class="rot">Comunidade</div><h1>O que moderar e o que anunciar</h1><p>Uma comunidade só, de todos os alunos. O post é o estudo feito: o cartão sai do plano quando o aluno cumpre a missão do dia, ganha um grau ou muda de faixa. A faixa aparece ao lado do nome de cada um.</p></div></div>`;
    if (M.erro) return topo + `<section class="cartao"><h2>Não deu para carregar a área</h2><p>${esc(M.erro)}</p><div><button class="botao pet" data-ac="cm-recarregar">Tentar de novo</button></div></section>`;
    const d = M.d; if (!d) return topo + '<p class="espera">Carregando a área…</p>';
    const n = d.numeros, ab = d.denuncias.filter(x => x.abertas > 0), dec = d.denuncias.filter(x => !x.abertas), ds = d.desafio;
    const fut = d.encontros.filter(e => e.futuro && !e.cancelado_em), pas = d.encontros.filter(e => !e.futuro && !e.cancelado_em), prox = fut[fut.length - 1];
    return topo + `
      <section class="cartao"><div class="meds"><div class="dest"><b class="num">${n.membros} de ${n.alunos}</b><span>alunos já entraram na comunidade</span></div><div><b class="num">${n.cartoes_semana}</b><span>${n.cartoes_semana === 1 ? 'cartão publicado' : 'cartões publicados'} nesta semana</span></div><div><b class="num">${n.comentarios_semana}</b><span>${n.comentarios_semana === 1 ? 'comentário' : 'comentários'} nesta semana</span></div><div class="${ab.length ? 'al' : ''}"><b class="num">${ab.length}</b><span>${ab.length === 1 ? 'denúncia esperando' : 'denúncias esperando'}</span></div></div>
        <div class="nota"><b>Como funciona.</b> Só aparece no feed quem entrou na comunidade e aceitou as regras. Link, telefone, rede social, venda e palavrão são barrados na hora de escrever. Não há mensagem privada, fórum de dúvida nem ranking por horas.</div></section>
      <section class="cartao"><div class="linha"><h2>Denúncias</h2><b class="num">${ab.length} esperando</b></div>
        ${ab.length ? ab.map(denuncia).join('') : '<p class="suave">Nenhuma denúncia esperando.</p>'}
        ${!comLogin() && ab.length ? '<p class="nota"><b>Decisão.</b> Ocultar e manter ficam com o nome de quem decidiu, então só aparecem para quem entra com o próprio login.</p>' : ''}
        ${dec.length ? `<details><summary>Já decididas (${dec.length})</summary>${dec.map(denuncia).join('')}</details>` : ''}</section>
      <section class="cartao"><div class="linha"><h2>Desafio da semana</h2><span class="chip ${ds ? 'v' : ''}">${ds ? 'No ar' : 'Sem desafio'}</span></div>
        ${ds ? `<p><b>${METRICA[ds.metrica]}:</b> a turma inteira soma ${ds.meta.toLocaleString('pt-BR')} até domingo.</p>
          <div class="it"><span class="t">Andamento<small>${ds.feito.toLocaleString('pt-BR')} de ${ds.meta.toLocaleString('pt-BR')}${ds.feito >= ds.meta ? ' · meta batida' : ''}</small></span></div>` : '<p class="suave">Nesta semana a turma não tem desafio.</p>'}
        <small class="suave">O desafio é coletivo e vale de segunda a domingo. O ranking individual fica só no simuladão.</small>
        ${organiza() && comLogin() ? `<form id="f-desafio" novalidate><div class="grade4"><label class="campo">O que a turma soma<select id="ds-metrica">${Object.keys(METRICA).map(k => `<option value="${k}" ${ds && ds.metrica === k ? 'selected' : ''}>${METRICA[k]}</option>`).join('')}</select></label><label class="campo">Meta da semana<input id="ds-meta" type="number" min="1" max="1000000" inputmode="numeric" value="${ds ? ds.meta : ''}"></label></div>
          <p class="erro-f" id="ds-erro" role="alert"></p><div class="linha" style="margin-top:8px;justify-content:flex-start"><button class="botao" type="submit">${ds ? 'Trocar o desafio' : 'Pôr o desafio no ar'}</button>${ds ? '<button class="botao sec" type="button" data-ac="cm-ds-tira">Tirar o desafio</button>' : ''}</div></form>`
          : organiza() ? '<p class="nota"><b>Desafio.</b> Para definir ou trocar, entre com o seu login.</p>' : ''}</section>
      <section class="cartao"><div class="linha"><h2>Encontro ao vivo do mês</h2><span class="chip ${prox ? 'v' : 'l'}">${prox ? 'Marcado' : 'A marcar'}</span></div>
        ${prox ? `<p><b>${esc(prox.titulo)}</b> · ${esc(dia(prox.quando))}${prox.com_quem ? ' · ' + esc(prox.com_quem) : ''}</p><small class="suave">${prox.link ? 'Sala: ' + esc(prox.link) : 'Ainda sem o link da sala. O aluno vê o encontro, e o botão de entrar aparece quando o link for salvo.'}</small>` : '<p class="suave">É no encontro que as faixas novas são anunciadas.</p>'}
        ${M.encontro ? encontroForm() : organiza() && comLogin() ? `<div class="linha" style="justify-content:flex-start">${prox ? `<button class="botao sec mini" data-ac="cm-en-abre" data-v="${prox.id}">Mudar</button><button class="sair" data-ac="cm-en-cancela" data-v="${prox.id}">cancelar o encontro</button>` : '<button class="botao" data-ac="cm-en-abre">Marcar o encontro</button>'}</div>` : organiza() ? '<p class="nota"><b>Encontro.</b> Para marcar ou mudar, entre com o seu login.</p>' : ''}
        <div class="it"><span class="t">Faixas novas para anunciar<small>${d.faixas_novas.length ? esc(d.faixas_novas.map(f => f.nome + ' chegou à ' + f.faixa).join(' · ')) : 'Nenhuma desde o último encontro.'}</small></span></div>
        <div class="it"><span class="t">Graus novos<small>${d.graus_novos.length ? plural(new Set(d.graus_novos.map(g => g.nome)).size, 'aluno subiu', 'alunos subiram') + ' de grau.' : 'Nenhum desde o último encontro.'}</small></span></div>
        ${pas.length ? `<small class="suave">Últimos encontros: ${esc(pas.map(e => dia(e.quando)).join(' · '))}</small>` : ''}</section>`;
  };

  AO_ENTRAR.comunidade = carrega;
  SELOS.comunidade = () => M.d ? M.d.denuncias.filter(x => x.abertas > 0).length : 0;
  ACOES['cm-recarregar'] = () => { M.d = null; M.erro = ''; render(); carrega(); };
  ACOES['cm-decide'] = v => { const [alvo, id, decisao] = v.split(','); faz('denuncia-decidir', { alvo, id, decisao }, decisao === 'ocultar' ? 'Ocultado. Os alunos não veem mais.' : 'Mantido no feed.'); };
  ACOES['cm-membro'] = v => {
    const [pessoa_id, oque] = v.split(',');
    const p = { silenciar: ['Silenciar esta pessoa por 7 dias? Ela continua vendo o feed e pode acender, mas não comenta nem escreve nota.', 'Silenciada por 7 dias.'], dar_voz: [null, 'A voz foi devolvida.'],
      bloquear: ['Bloquear esta pessoa na comunidade? Os cartões dela somem do feed e ela deixa de entrar. A mentoria dela continua normalmente.', 'Bloqueada na comunidade.'], desbloquear: [null, 'Desbloqueada.'] }[oque];
    if (p[0] && !confirm(p[0])) return;
    faz('membro', { pessoa_id, oque }, p[1]);
  };
  ACOES['cm-ds-tira'] = () => { if (confirm('Tirar o desafio desta semana?')) faz('desafio-tirar', {}, 'Desafio tirado.'); };
  ACOES['cm-en-abre'] = v => {
    const e = v && M.d.encontros.find(x => x.id === v);
    const local = iso => { const d = new Date(iso), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`; };
    M.encontro = e ? { id: e.id, quando: local(e.quando), titulo: e.titulo, com_quem: e.com_quem || '', link: e.link || '' } : { id: null, quando: '', titulo: 'Encontro ao vivo do mês', com_quem: '', link: '' };
    redesenha();
  };
  ACOES['cm-en-desiste'] = () => { M.encontro = null; redesenha(); };
  ACOES['cm-en-cancela'] = v => { if (confirm('Cancelar este encontro? Ele some do app dos alunos.')) faz('encontro-cancelar', { id: v }, 'Encontro cancelado.'); };
  document.addEventListener('submit', async e => {
    if (e.target.id === 'f-desafio') {
      e.preventDefault();
      const meta = Number(document.getElementById('ds-meta').value), metrica = document.getElementById('ds-metrica').value;
      if (!Number.isInteger(meta) || meta < 1) { document.getElementById('ds-erro').textContent = 'Informe a meta da semana, em número inteiro.'; return; }
      faz('desafio-salvar', { metrica, meta }, 'Desafio da semana no ar.');
    } else if (e.target.id === 'f-encontro') {
      e.preventDefault();
      const g = id => document.getElementById(id).value.trim(), en = M.encontro;
      Object.assign(en, { quando: g('en-quando'), titulo: g('en-titulo'), com_quem: g('en-com'), link: g('en-link') });
      if (!en.quando || !en.titulo) { document.getElementById('en-erro').textContent = 'Informe o dia, a hora e o nome do encontro.'; return; }
      // Vai o instante exato: a hora digitada vale no fuso de quem digitou, e cada aluno vê na hora dele.
      const inst = new Date(en.quando);
      if (isNaN(inst.getTime())) { document.getElementById('en-erro').textContent = 'Dia ou hora inválidos.'; return; }
      if (await faz('encontro-salvar', { id: en.id || undefined, quando: inst.toISOString(), titulo: en.titulo, com_quem: en.com_quem || null, link: en.link || null }, en.id ? 'Encontro atualizado.' : 'Encontro marcado.')) { M.encontro = null; redesenha(); }
    }
  });
})();
