// Painel das mentorias Elite, área Equipe: quem entra no painel e com quais dos seis perfis. Só o administrador vê.
// Usa as ferramentas de painel.js (api, esc, plural, torrada, render, S, CONFIG, LOCAL, AREAS, NO_AR, QUEM_VE, PERFIL, TELAS, AO_ENTRAR, ACOES, fechaFolha).
(function () {
  const E = { equipe: null, eu: null, erro: '', registro: [], convite: null, ocupado: false, perfisDe: null };
  const eapi = (acao, dados) => api(acao, dados, 'equipe');
  const ORDEM = ['administrador', 'pedagogico', 'revisor', 'marketing', 'comercial', 'atendimento'];
  const redesenha = () => { if (S.area === 'equipe') render(true); };
  const linkDo = t => (LOCAL ? CONFIG.publicado : location.origin + location.pathname) + '#convite=' + t;
  const ativos = p => p.perfis.filter(x => x.ativo).map(x => x.perfil);

  async function carrega() {
    try { const r = await eapi('equipe'); E.equipe = r.equipe; E.eu = r.eu; E.erro = ''; } catch (e) { E.erro = e.message; }
    eapi('registro').then(r => { E.registro = r.registro; redesenha(); }, () => {});
    redesenha();
  }

  function pessoa(p) {
    const at = ativos(p), desligada = !at.length;
    const estado = !p.tem_senha ? 'Ainda não criou a senha' : p.entrou_em ? 'Entrou pela última vez em ' + quando(p.entrou_em) : 'Senha criada, ainda não entrou';
    return `<div class="it"><span class="t">${esc(p.nome)}${p.id === E.eu ? ' <span class="chip a">você</span>' : ''}<small>${esc(p.email)}</small></span>
      <span><span class="linha" style="justify-content:flex-start">${desligada ? '<span class="chip e">acesso desligado</span>' : at.map(x => `<span class="chip p">${esc(PERFIL[x] || x)}</span>`).join('')}</span><small class="suave">${esc(estado)}</small></span>
      <span class="ac"><button class="botao sec mini" data-ac="eq-perfis" data-v="${p.id}">Perfis</button><button class="botao sec mini" data-ac="eq-link" data-v="${p.id}">Link novo</button>${desligada ? `<button class="botao sec mini" data-ac="eq-religar" data-v="${p.id}">Religar</button>` : (p.id === E.eu ? '' : `<button class="botao sec mini" data-ac="eq-desligar" data-v="${p.id}">Desligar</button>`)}</span></div>`;
  }
  function conviteHtml() {
    const c = E.convite; if (!c) return '';
    return `<div class="nota" style="border-left-color:var(--certo)"><b>Link de acesso de ${esc(c.nome)}.</b> Mande este link para a pessoa. Ele vale uma vez e por cerca de uma hora. Com ele, a própria pessoa cria a senha.
      <input class="busca" id="eq-url" readonly value="${esc(c.url)}" style="max-width:none;margin:8px 0;font-size:13px" aria-label="Link de acesso">
      <span class="linha" style="justify-content:flex-start"><button class="botao pet mini" data-ac="eq-copiar">Copiar o link</button>${navigator.share ? '<button class="botao sec mini" data-ac="eq-enviar">Enviar por outro aplicativo</button>' : ''}<button class="sair" data-ac="eq-fechar-link">fechar</button></span></div>`;
  }
  function registroHtml() {
    if (!E.registro.length) return '<p class="suave">Nenhuma ação nesta área ainda.</p>';
    const N = { 'dar acesso ao painel': 'Acesso dado', 'gerar link novo de acesso': 'Link novo de acesso', 'dar perfil': 'Perfil dado', 'tirar perfil': 'Perfil tirado', 'religar acesso ao painel': 'Acesso religado', 'desligar acesso ao painel': 'Acesso desligado' };
    return `<div class="reg">${E.registro.map(r => { const d = r.depois || {}; return `<div>${esc(N[r.acao] || r.acao)}: ${esc(d.nome)}${d.perfil ? ' (' + esc(PERFIL[d.perfil] || d.perfil) + ')' : ''}<small>${esc(quando(r.criado_em))} · ${esc(String(r.autor).replace('chave:', 'chave da equipe, '))}</small></div>`; }).join('')}</div>`;
  }

  TELAS.equipe = function () {
    const topo = `<div class="topo"><div><div class="rot">Equipe</div><h1>Quem pode o quê</h1><p>São seis perfis, e cada pessoa vê só as áreas do seu. O acesso é dado por um link de uso único, em que a própria pessoa cria a senha.</p></div></div>`;
    if (E.erro) return topo + `<section class="cartao"><h2>Não deu para carregar a equipe</h2><p>${esc(E.erro)}</p><div><button class="botao pet" data-ac="eq-recarregar">Tentar de novo</button></div></section>`;
    if (!E.equipe) return topo + '<p class="espera">Carregando a equipe…</p>';
    return topo + `
      <section class="cartao"><div class="linha"><h2>Pessoas com acesso</h2><b class="num">${plural(E.equipe.filter(p => ativos(p).length).length, 'pessoa', 'pessoas')}</b></div>
        ${conviteHtml()}<div>${E.equipe.map(pessoa).join('')}</div></section>
      <section class="cartao"><h2>Dar acesso a uma pessoa</h2>
        <form id="f-equipe" novalidate><div class="grade4"><label class="campo">Nome<input id="eq-nome" maxlength="120" autocomplete="off"></label><label class="campo">E-mail<input id="eq-email" type="email" maxlength="200" autocomplete="off" autocapitalize="none"></label><label class="campo">Perfil<select id="eq-perfil"><option value="">Escolha</option>${ORDEM.map(p => `<option value="${p}">${PERFIL[p]}</option>`).join('')}</select></label></div>
          <p class="erro-f" id="eq-erro" role="alert"></p>
          <div class="linha" style="margin-top:8px"><small class="suave">Nenhum e-mail é enviado. O link aparece aqui para você mandar à pessoa.</small><button class="botao" type="submit">Dar acesso</button></div></form></section>
      <section class="cartao"><h2>Perfis e áreas</h2><div style="overflow-x:auto"><table><thead><tr><th>Área</th>${ORDEM.map(p => `<th class="c">${PERFIL[p]}</th>`).join('')}</tr></thead><tbody>${AREAS.filter(a => NO_AR.includes(a[0])).map(a => `<tr><td><b>${a[1]}</b></td>${ORDEM.map(p => { const ve = !QUEM_VE[a[0]] || QUEM_VE[a[0]].includes(p); return `<td class="c ${ve ? 's' : ''}">${ve ? '✓' : ''}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>
        <small class="suave">Só aparecem as áreas que já estão no ar. O administrador vê todas. Marketing, comercial e atendimento ganham as suas áreas quando elas forem construídas.</small></section>
      <section class="cartao"><div class="linha"><h2>Últimas ações nesta área</h2><small class="suave">Acessos dados, perfis e links ficam registrados.</small></div>${registroHtml()}</section>`;
  };

  function folhaHtml() {
    const p = E.equipe.find(x => x.id === E.perfisDe); if (!p) return '';
    const at = ativos(p);
    return `<div class="veu" data-ac="fecha"><div class="folha" role="dialog" aria-label="Perfis da pessoa">
      <div class="linha"><h2>Perfis de ${esc(p.nome)}</h2><button class="botao sec mini" data-ac="fecha">Fechar</button></div>
      <p class="suave">Marque os perfis desta pessoa. A mudança vale na hora.</p>
      <div class="grupo-ass">${ORDEM.map(x => `<label class="marca"><input type="checkbox" data-mud="eq-marca" value="${x}" ${at.includes(x) ? 'checked' : ''}><span>${PERFIL[x]}</span></label>`).join('')}</div>
      <p class="erro-f" id="f-erro" role="alert"></p>
    </div></div>`;
  }
  function desenhaFolha() { document.getElementById('folha').innerHTML = E.perfisDe ? folhaHtml() : ''; }

  AO_ENTRAR.equipe = carrega;
  async function faz(acao, dados, msg) {
    if (E.ocupado) return null; E.ocupado = true; let r = null;
    try { r = await eapi(acao, dados); if (msg) torrada(msg); } catch (e) { torrada(e.message); }
    E.ocupado = false; await carrega(); if (E.perfisDe && S.folha) desenhaFolha(); return r;
  }
  function mostraLink(nome, token) { E.convite = { nome, url: linkDo(token) }; redesenha(); window.scrollTo(0, 0); }
  ACOES['eq-recarregar'] = () => { E.equipe = null; E.erro = ''; render(); carrega(); };
  ACOES['eq-perfis'] = v => { E.perfisDe = v; S.folha = { tipo: 'equipe' }; desenhaFolha(); };
  ACOES['eq-desligar'] = v => { const p = E.equipe.find(x => x.id === v); if (p && confirm(`Desligar o acesso de ${p.nome}? A pessoa deixa de entrar no painel na hora.`)) faz('acesso', { pessoa_id: v, ativo: false }, 'Acesso desligado.'); };
  ACOES['eq-religar'] = v => faz('acesso', { pessoa_id: v, ativo: true }, 'Acesso religado.');
  ACOES['eq-link'] = async v => {
    const p = E.equipe.find(x => x.id === v); if (!p || E.ocupado) return; E.ocupado = true;
    try { const r = await eapi('novo-link', { pessoa_id: v }); E.ocupado = false; mostraLink(p.nome, r.convite); carrega(); } catch (e) { E.ocupado = false; torrada(e.message); }
  };
  ACOES['eq-copiar'] = async () => {
    const c = document.getElementById('eq-url');
    try { await navigator.clipboard.writeText(c.value); torrada('Link copiado.'); } catch (e) { c.focus(); c.select(); torrada('Selecione e copie o link.'); }
  };
  ACOES['eq-enviar'] = () => { if (E.convite) navigator.share({ title: 'Acesso ao painel das mentorias Elite', text: 'Seu link de acesso ao painel. Vale uma vez e por cerca de uma hora.', url: E.convite.url }).catch(() => {}); };
  ACOES['eq-fechar-link'] = () => { E.convite = null; redesenha(); };
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset && t.dataset.mud === 'eq-marca' && E.perfisDe) {
      const id = E.perfisDe, ativo = t.checked, perfil = t.value;
      if (E.ocupado) { t.checked = !ativo; return; }
      E.ocupado = true;
      eapi('perfil', { pessoa_id: id, perfil, ativo }).then(() => { E.ocupado = false; torrada(ativo ? 'Perfil dado.' : 'Perfil tirado.'); return carrega(); }, err => { E.ocupado = false; t.checked = !ativo; const el = document.getElementById('f-erro'); if (el) el.textContent = err.message; });
    }
  });
  document.addEventListener('submit', async e => {
    if (e.target.id !== 'f-equipe') return; e.preventDefault(); if (E.ocupado) return;
    const nome = document.getElementById('eq-nome').value.trim(), email = document.getElementById('eq-email').value.trim(), perfil = document.getElementById('eq-perfil').value, erro = document.getElementById('eq-erro');
    if (!nome || !email || !perfil) { erro.textContent = 'Preencha o nome, o e-mail e o perfil.'; return; }
    E.ocupado = true; erro.textContent = '';
    try { const r = await eapi('convidar', { nome, email, perfil }); E.ocupado = false; torrada(r.ja_existia ? 'Essa pessoa já tinha login. O perfil foi dado e o link é novo.' : 'Acesso criado.'); mostraLink(nome, r.convite); carrega(); }
    catch (err) { E.ocupado = false; erro.textContent = err.message; }
  });
})();
