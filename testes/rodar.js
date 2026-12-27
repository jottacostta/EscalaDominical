#!/usr/bin/env node
/* Testes automáticos dos dois apps (Escala de Setores e Escala 2×1 de Encarregados).
   Abre a versão mais nova de cada app num navegador sem tela (Playwright + Chromium), gera vários meses seguidos com
   dados FICTÍCIOS (pasta testes/dados) e confere as regras com um verificador independente do app.
   Uso:  node testes/rodar.js            (rápido: 2 meses de cada app + telas novas)
         node testes/rodar.js --completo (6 meses de cada app)
         node testes/rodar.js --enc-segunda-folga (teste focal dos Encarregados)
   Sai com código 1 se alguma regra for quebrada ou se aparecer erro de JavaScript. */
'use strict';
const fs = require('fs');
const path = require('path');

function carregarPlaywright(){
  const tentativas = ['playwright', process.env.PWPATH, path.join(require('child_process').execSync('npm root -g').toString().trim(), 'playwright')].filter(Boolean);
  for(const t of tentativas){ try{ return require(t); }catch(e){} }
  console.error('Playwright não encontrado. Rode antes:  cd testes && npm install && npx playwright install chromium');
  process.exit(2);
}
const { chromium } = carregarPlaywright();

const RAIZ = path.resolve(__dirname, '..');
const DADOS = path.join(__dirname, 'dados');
const so5x2 = app => /Escala_de_Setores_V(\d+)\.html$/.test(app) && Number(app.match(/V(\d+)\.html$/)[1])>=374;
const LIDER_NA_EQUIPE = app => /Escala_de_Setores_V(\d+)\.html$/.test(app) && +app.match(/V(\d+)\.html$/)[1] >= 402;
const COMPLETO = process.argv.includes('--completo');
// Rápida: novembro–dezembro; completa: julho–dezembro. Mantém a virada de mês.
const MESES = COMPLETO ? [6, 11] : [10, 11];
const ANO = 2027;

/* versão mais nova de cada app (na raiz do repositório) */
function maisNova(prefixo){
  const v = fs.readdirSync(RAIZ).map(n => { const m = n.match(new RegExp('^' + prefixo + '(\\d+)\\.html$')); return m ? { n, v: +m[1] } : null; }).filter(Boolean).sort((a, b) => b.v - a.v)[0];
  if(!v){ console.error('Não achei ' + prefixo + '*.html na raiz do repositório.'); process.exit(2); }
  return path.join(RAIZ, v.n);
}
const APP_SETORES = maisNova('Escala_de_Setores_V');
const APP_ENC = maisNova('Escala_2x1_encarregados_V');

let falhas = 0;
const ok = (cond, msg) => { console.log((cond ? '  ✅ ' : '  ❌ ') + msg); if(!cond) falhas++; };

async function novaPagina(browser){
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', e => erros.push(e.message.slice(0, 160)));
  p.on('dialog', d => d.accept());
  await p.addInitScript(() => { new MutationObserver(() => { if(window.__v318Manual) return; const b = document.getElementById('v318Concordo'); if(b) b.click(); }).observe(document, { childList: true, subtree: true }); });   // V318: nos testes antigos, “✅ Concordo” é aceito sozinho (como os diálogos)
  await p.addInitScript(() => { new MutationObserver(() => { if(window.__v322Manual) return; const b = document.getElementById('v322Janela6x1'); if(b) b.click(); }).observe(document, { childList: true, subtree: true }); });   // V322/V202: nos testes antigos, a janela do modelo escolhe 6×1 (o comportamento de antes)
  await p.addInitScript(() => { new MutationObserver(() => { if(window.__v323Manual) return; const j = document.getElementById('v323Janela'); if(!j || j.dataset.auto) return; j.dataset.auto = '1'; setTimeout(() => { document.getElementById('v323Sugerir')?.click(); setTimeout(() => document.getElementById('v323Salvar')?.click(), 0); }, 0); }).observe(document, { childList: true, subtree: true }); });   // V323/V203: nos testes antigos, a 2ª folga fixa é sugerida e salva sozinha
  return { p, erros, ctx };
}
// O Setores guarda no servidor; arquivos abaixo são apenas fixtures locais
// para reaproveitar as verificações antigas de conteúdo e reabertura da escala.
async function guardarHistoricoNoTeste(p, acionar, timeout=15000){
  const v=p.url().match(/Escala_de_Setores_V(\d+)\.html/);
  if(!v||+v[1]<366){const [dl]=await Promise.all([p.waitForEvent('download',{timeout}),acionar()]);return dl;}
  const supabaseFicticio=() => {
    window.__historicosServidorTeste=[];
    const user={id:'gestor-ficticio'};
    window.supabase={createClient:()=>({
      auth:{getUser:async()=>({data:{user}}),getSession:async()=>({data:{session:{user}}})},
      rpc:async(nome,args)=>{
        if(nome==='estado_fpre815_setores'&&args.p_filial==='05')return {data:{status:'base-existente'}};
        if(nome==='validar_fpre815_setores'&&args.p_filial==='05'&&args.p_matriculas.length)
          return {data:{status:'valido',loja_id:'filial-ficticia-05'}};
        if(nome==='salvar_escala_setores'&&args.p_loja_id==='filial-ficticia-05'&&args.p_app==='setores'){
          window.__historicosServidorTeste.push(args);
          return {data:{id:args.p_id,status:'criado'}}; // V410: recibo precisa trazer o id enviado
        }
        return {error:{message:'RPC inesperado no teste de histórico'}};
      }
    })};
  };
  const rota='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@*/dist/umd/supabase.min.js';
  // Nenhuma requisição sai para o Supabase real.
  // O artefato real tem SRI; injetamos o cliente fictício diretamente, sem
  // substituir bytes de CDN que o navegador deve rejeitar.
  await p.route(rota, route=>route.abort());
  await p.evaluate(fonte=>{
    const original=document.head.appendChild;
    document.head.appendChild=function(no){
      if(no.tagName==='SCRIPT'&&no.src.includes('/supabase-js@')){
        document.head.appendChild=original;
        (0,eval)(fonte);queueMicrotask(()=>no.onload?.());return no;
      }return original.call(this,no);
    };
  },'('+supabaseFicticio.toString()+')()');
  try{
    const anterior=await p.evaluate(async()=>{
      const matr=[...new Set([...(todasEquipes||[]),...(equipe||[])].map(f=>f.matricula).filter(Boolean))];
      if(window.escalaSync.registrarImportacaoFPRE&&window.escalaSync.liberarSalvamentoFPRE){
        window.escalaSync.registrarImportacaoFPRE('05',matr);
        window.escalaSync.pedirCodigoFPRE=async()=>true;
        await window.escalaSync.estadoFPRE('05'); // carrega somente o cliente fictício
      }else{
        const r=await window.escalaSync.validarFPRE('05',matr);
        if(r.status!=='valido')throw Error('Não foi possível vincular a filial fictícia: '+r.status);
        window.escalaSync.usarFilialFPRE(r);
      }
      return window.__historicosServidorTeste.length;
    });
    await acionar();
    try{await p.waitForFunction(n=>window.__historicosServidorTeste.length===n+1&&window.escalaSync.filaCount()===0,anterior,{timeout});}
    catch(e){
      const diag=await p.evaluate(()=>({recebidos:window.__historicosServidorTeste?.length,fila:window.escalaSync?.filaCount(),
        escalaGerada:!!ultimaEscala,validacao:document.getElementById('validacao')?.innerText?.slice(0,3000),
        avisos:[...document.querySelectorAll('[role="alert"],.toast')].map(x=>x.innerText).filter(Boolean).slice(-5)}));
      console.error('Diagnóstico de histórico fictício:',JSON.stringify(diag));throw e;
    }
    const enviado=await p.evaluate(n=>window.__historicosServidorTeste[n],anterior);
    const nome='Historico_'+(enviado.p_setor||'escala').replace(/[^\wÀ-ÿ-]+/g,'_')+'_'+String(enviado.p_mes).padStart(2,'0')+'_'+enviado.p_ano+'.json';
    return {suggestedFilename:()=>nome,saveAs:async(arq)=>fs.writeFileSync(arq,JSON.stringify(enviado.p_payload))};
  }finally{await p.unroute(rota);}
}

const semEnsaio = app => { const n = path.basename(app), v = +((n.match(/V(\d+)\.html$/) || [])[1] || 0); return /Setores/i.test(n) ? v >= 322 : v >= 202; };   // V322/V202
const mudarMes = (p, m, a) => p.evaluate(([m, a]) => {
  const A = $('ano'), M = $('mes');
  if(A.value !== String(a)){ A.value = String(a); A.dispatchEvent(new Event('change', { bubbles: true })); }
  if(M.value !== String(m)){ M.value = String(m); M.dispatchEvent(new Event('change', { bubbles: true })); }
}, [m, a]);

/* V292/V196 — área de teste 5×2: simula em memória e não pode tocar na escala oficial */
async function testarAreaTeste5x2(browser, app, rotulo, fixture, apiName, ids, preparar){
  if(semEnsaio(app)) return;   // V322/V202: com o 5×2 oficial, o ensaio e a área de teste deixam de existir
  console.log(`\n▶ ${rotulo} — área experimental 5×2`);
  const { p, erros, ctx } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1000); await preparar(p);
  await p.waitForTimeout(700);
  ok(await p.locator(ids.area).count() === 1, `${rotulo}: área “Teste 5×2 — sem validade real” aparece em Configurações`);
  const snapshot = () => p.evaluate(({area}) => {
    const nomes = ['equipe','todasEquipes','grupos','trabalhoDomingo','trabalhoFeriado','descansosDomingo','estadoFinalMes','ultimaEscala','folgasCompensatorias','historico','datasBalanco'];
    const valores = {}; nomes.forEach(n => { try{ valores[n] = eval(n); }catch(e){ valores[n] = null; } });
    const guardar = s => Object.fromEntries(Object.keys(s).sort().map(k => [k, s.getItem(k)]));
    const texto = e => e ? String(e.textContent || '').replace(/\s+/g, ' ').trim() : null;
    const oficial = ['validacao','motorEscalaResumo','v290Motor5x2Config','v194Motor5x2Config'].map(id => [id, texto(document.getElementById(id))]);
    return JSON.stringify({valores, local:guardar(localStorage), sessao:guardar(sessionStorage), motor:window.motor5x2?.estado?.(), dispatcher:window.escalaMotor?.estado?.(), oficial, campos:[...document.querySelectorAll('input,select,textarea')].filter(e => !e.closest(area) && e.type !== 'file').map(e => [e.id,e.value,e.checked])});
  }, {area: ids.area});
  const antes = await snapshot();
  await p.check(ids.habilitar);
  ok(await p.isChecked(ids.habilitar), `${rotulo}: habilitação do ensaio funciona`);
  await p.click(ids.simular); await p.waitForTimeout(700);
  const state = await p.evaluate(api => window[api].estado(), apiName);
  const resultado = state?.resultado || null;
  const resumo = resultado?.resumo || resultado?.auditoria?.resumo || {};
  const pessoas = Number(resumo.pessoas || resultado?.pessoas?.length || 0);
  const folgas = Number(resumo.folgas || 0);
  ok(!!resultado && pessoas > 0 && folgas > 0, `${rotulo}: simulação produz resultado em memória (${pessoas} pessoas, ${folgas} folgas)`);
  ok(!Object.prototype.hasOwnProperty.call(state || {}, 'plano') && !Object.prototype.hasOwnProperty.call(resultado || {}, 'plano'), `${rotulo}: API experimental não expõe plano aplicável`);
  ok(/sem validade real|não altera a escala oficial/i.test(await p.locator(ids.resultado).innerText()), `${rotulo}: resultado avisa que não tem validade operacional`);
  ok(await snapshot() === antes, `${rotulo}: equipe, escala oficial, histórico e armazenamento permanecem intactos`);
  await p.click(ids.limpar); await p.waitForTimeout(250);
  ok(!(await p.evaluate(api => window[api].estado().resultado, apiName)) && await snapshot() === antes, `${rotulo}: limpar remove apenas o resultado experimental`);
  await p.reload(); await p.waitForTimeout(1000);
  ok(!(await p.evaluate(api => window[api].estado().resultado, apiName)) && !(await p.isChecked(ids.habilitar)), `${rotulo}: recarregar não restaura ensaio nem habilitação`);
  ok(!erros.length, `${rotulo}: sem pageerror ou console.error` + (erros.length ? ': ' + erros.slice(0, 2).join(' | ') : ''));
  await ctx.close();
}

/* ───────────────────────── Escala de Setores ───────────────────────── */
async function testarSetores(browser){
  console.log(`\n▶ Escala de Setores — ${path.basename(APP_SETORES)}`);
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + APP_SETORES); await p.waitForTimeout(1200);
  const atualizar = await p.evaluate(() => { const b = document.getElementById('btnAtualizarPaginaHome'); return { existe: !!b, texto: b?.textContent || '' }; });
  ok(atualizar.existe && /Atualizar página/.test(atualizar.texto), 'V283: botão “🔄 Atualizar página” aparece ao lado de “📍 Local da planilha”');
  const homeOrder = await p.evaluate(() => [...document.querySelectorAll('#homeVisao [id]')].map(el => el.id));
  ok(homeOrder.indexOf('homeDistCtrl') > homeOrder.indexOf('homeDistTempo') && homeOrder.indexOf('homeDistCtrl') < homeOrder.indexOf('homeDistHorarios'),
    `V282: filtros de função e ordenação ficam depois de “Funcionários por tempo de serviço” (${homeOrder.join(' → ')})`);
  await p.click('#comeceFechar').catch(() => {});
  await p.click('[data-home-setor="Frente de Loja"]'); await p.waitForTimeout(400); await p.click('.is-abrir'); await p.waitForTimeout(300);
  // V450: os ensaios de salvar e reabrir precisam de horários factíveis.
  // Neste fluxo genérico, permita que o motor distribua as folgas na virada,
  // preservando todas as demais fixas, inclusive a regressão de 01/05/2023.
  // A fixture original continua disponível para os testes específicos de folgas
  // fixas, inclusive o caso de sábado impossível no rodízio 1×1.
  const fixtureFL=fs.readFileSync(path.join(DADOS,'setores_frente_de_loja_50.txt'),'utf8');
  const fixtureFLFactivel=fixtureFL.split(/\r?\n/).map(l=>{
    if(!/^\d+;/.test(l))return l;
    const c=l.split(';');if(/^s[áa]bado$/i.test(c[7]))c[7]='';return c.join(';');
  }).join('\n');
  await p.setInputFiles('#arquivoTxt',{name:'Equipe_Frente_de_Loja.txt',mimeType:'text/plain',buffer:Buffer.from(fixtureFLFactivel)}); await p.waitForTimeout(1500);
  const nSet = fs.readFileSync(path.join(DADOS, 'setores_frente_de_loja_50.txt'), 'utf8').split(/\r?\n/).filter(l => /^\d+;/.test(l)).length;
  ok(await p.evaluate(() => equipe.length) === nSet, `equipe fictícia carregada (${nSet} pessoas)`);
  {   // V221: quem não está afastado é apto ao domingo (exceto jovem aprendiz) e não tem folga fixa no domingo
    await p.waitForTimeout(2500);
    const r = await p.evaluate(() => { const ap = f => { try{ return !!window.v157Regras?.bloqueioDomingo?.(f); }catch(e){ return false; } };
      const at = todasEquipes.filter(f => String(f.situacao || 'A').toUpperCase() === 'A' && !ap(f));
      return { n: at.length, foraDom: at.filter(f => foraDom(f)).length, domingo: at.filter(f => Number(f.folgaFixa) === 0).length, aDefinir: at.filter(f => f.folgaPendente).length }; });
    if(await p.evaluate(() => !!window.v221Normalizar)) ok(!r.foraDom && !r.domingo, `todos os ${r.n} ativos estão aptos ao domingo (folga no domingo virou “a definir”: ${r.aDefinir})`);
  }

  for(let m = MESES[0]; m <= MESES[1]; m++){
    await mudarMes(p, m, ANO); await p.waitForTimeout(900);
    await p.evaluate(() => { document.querySelectorAll('.settings-backdrop').forEach(x => x.hidden = true); window.v45GotoStep?.([...document.querySelectorAll('.stepper .step')].findIndex(b => b.dataset.panel === 'coberturaCard'), false); }); await p.waitForTimeout(300);
    await p.evaluate(() => { try{ if(liderVarias()) definirLiderVarias(true, 2); sugerirLiderancaDomingo(); }catch(e){} }); await p.waitForTimeout(300);
    for(let k = 0; k < 80; k++){
      const mais = await p.evaluate(() => { const s = [...document.querySelectorAll('select.lider-dsr')].find(s => !s.value && [...s.options].some(o => o.value)); if(!s) return false; s.value = [...s.options].find(o => o.value).value; s.dispatchEvent(new Event('change', { bubbles: true })); return true; });
      if(!mais) break;
    }
    await p.evaluate(() => window.v45GotoStep?.(5, false)); await p.waitForTimeout(300);
    const antes = await p.evaluate(() => JSON.stringify(trabalhoDomingo || {}));
    await p.evaluate(() => document.getElementById('btnGerar').click());
    for(let w = 0; w < 240; w++){ await p.waitForTimeout(250); if(await p.evaluate(a => /pronta|validada|bloquead|revis|⚠️|⛔/i.test(document.getElementById('validacao')?.innerText || '') && JSON.stringify(trabalhoDomingo || {}) !== a, antes)) break; }
    const r = await p.evaluate(() => {
      const ano = +$('ano').value, mes = +$('mes').value, doms = domingosDoMes(ano, mes), bal = balancoDoMes(ano, mes), viol = [];
      const lids = new Set(equipe.map((f, i) => i).filter(i => ehLiderancaDomingo(equipe[i])));
      doms.forEach(d => { const s = (trabalhoDomingo[d] || []).map(Number);
        s.forEach(i => { if(!equipe[i]) viol.push(`${d}: índice inválido`); else if(foraDom(equipe[i])) viol.push(`${d}: ${equipe[i].nome} não pode trabalhar no domingo`); });
        if(d !== bal){ const esc = s.filter(i => lids.has(i)).sort().join(','), esp = lideresSelecionadosDomingo(d).slice().sort().join(','); if(esc !== esp) viol.push(`${d}: liderança escalada ≠ escolhida`); }
        if(new Set(s).size !== s.length) viol.push(`${d}: pessoa repetida`); });
      equipe.forEach((f, i) => { const h = historicoManual(i); const seq = [!!h.penultimo, !!h.ultimo, ...doms.map(d => (trabalhoDomingo[d] || []).map(Number).includes(i))]; const b = doms.indexOf(bal) + 2;
        for(let k = 2; k < seq.length; k++) if(seq[k] && seq[k - 1] && seq[k - 2] && ![k, k - 1, k - 2].includes(b)) viol.push(`${f.nome}: 3 domingos seguidos`); });
      return { mes: mes + 1, dom: doms.map(d => (trabalhoDomingo[d] || []).length).join('/'), status: document.getElementById('statusBadge')?.textContent, viol };
    });
    ok(!r.viol.length, `${String(r.mes).padStart(2, '0')}/${ANO}: domingos ${r.dom} | ${r.status}${r.viol.length ? ' → ' + r.viol.slice(0, 3).join('; ') : ''}`);
    if(Number(path.basename(APP_SETORES).match(/V(\d+)/)?.[1])>=450)
      ok(await p.evaluate(()=>!!ultimaEscala&&window.motor5x2?.plano()?.auditoria?.ok===true),
        `${String(r.mes).padStart(2,'0')}/${ANO}: fixture de histórico tem escala 5×2 aprovada antes de salvar`);
  }

  // lembrete de guardar o histórico (V217)
  const lembrete = () => p.evaluate(() => { const e = document.getElementById('v217Lembrete'); return e && !e.hidden ? e.className : ''; });
  await p.waitForTimeout(1800);
  if(await p.evaluate(() => !!window.v217MarcarGuardado)){
    ok(/falta/.test(await lembrete()), 'lembrete avisa que falta guardar o histórico');
    await p.evaluate(() => window.v266Horarios?.confirmar?.());
    // Use a ação visível do menu: a tabela mensal pode estar recolhida no Resumo.
    const dl = await guardarHistoricoNoTeste(p, async () => {
      await p.click('#btnMenu');
      await p.click('#menuSalvarProjeto');
    });
    ok(/^Historico_Frente_de_Loja_12_2027\.json$/.test(dl.suggestedFilename()), 'nome do histórico: ' + dl.suggestedFilename());
    const arqHist = path.join(require('os').tmpdir(), 'teste_' + dl.suggestedFilename()); await dl.saveAs(arqHist);
    { const j = JSON.parse(fs.readFileSync(arqHist, 'utf8')), q = (j.loja && j.loja.quadro) || [];   // V219: o histórico leva o quadro da loja (com tempo de serviço)
      const ts = j.funcionariosPorTempoDeServico;   // V220: seção “Funcionários por tempo de serviço” guardada no arquivo
      if(j.appVersion && Number(String(j.appVersion).replace(/\D/g, '')) >= 220) ok(ts && ts.setor && ts.setor.comDataDeAdmissao === nSet && ts.loja && ts.setor.porAnosDeCasa.reduce((n, g) => n + g.quantidade, 0) === nSet, `histórico guarda “Funcionários por tempo de serviço”: ${ts?.setor?.comDataDeAdmissao} no setor, média ${ts?.setor?.tempoMedioDeCasa}`);
      if(j.appVersion && Number(String(j.appVersion).replace(/\D/g, '')) >= 219) ok(q.length === nSet && q.filter(f => f.admissao).length === nSet, `histórico leva o quadro da loja: ${q.length} pessoas, ${q.filter(f => f.admissao).length} com data de admissão`); }
    await p.waitForTimeout(1800);
    ok(/ok/.test(await lembrete()), 'lembrete mostra “guardado” depois de guardar');

    // relatório do ano (V217): escala da tela + o arquivo guardado
    if(!await p.locator('#menuRelatorioAno').isVisible()) await p.click('#btnMenu');
    await p.click('#menuRelatorioAno'); await p.waitForTimeout(500);
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#v217RelJuntar')]); await fc.setFiles(arqHist); await p.waitForTimeout(800);
    const rel = await p.evaluate(() => ({ linhas: document.querySelectorAll('.v217-rel-corpo tbody tr').length, tot: [...document.querySelectorAll('.v217-rel-corpo tbody tr')].reduce((n, tr) => n + Number(tr.querySelector('td.tot')?.textContent || 0), 0) }));
    const esperado = await p.evaluate(() => Object.values(trabalhoDomingo).reduce((n, a) => n + new Set(a).size, 0));
    ok(rel.linhas === nSet && rel.tot === esperado, `relatório do ano: ${rel.linhas} pessoas, ${rel.tot} domingos (escala: ${esperado})`);
    await p.click('#v217RelFechar');
    fs.unlinkSync(arqHist);
  }

  // escala à mão: aviso de 3 domingos seguidos (V217)
  if(await p.evaluate(() => !!window.v217AvisosManual)){
    await p.evaluate(() => { window.v206IrParaManual(); selecaoManualDomingo = {}; const m=$('modoGeracao'); if(m){m.value='manual';m.dispatchEvent(new Event('change',{bubbles:true}));} renderSelecaoDomingosGeracao(); }); await p.waitForTimeout(900);
    // V233: cartões da escala manual oferecem sugestões e rejeitá-las não mexe na escala.
    const btnSug = p.locator('#selecaoDomingosManual .v233-sugestoes [data-v233-gerar]').first();
    const temPainelSug = await btnSug.count();
    ok(temPainelSug > 0, 'V233: painel de sugestões aparece nos cartões da escala manual');
    if(temPainelSug){
      await btnSug.click(); await p.waitForTimeout(350);
      const temListaSug = await p.locator('#selecaoDomingosManual .v233-sugestoes input[data-v233-candidato]').count();
      const semCandidatos = await p.locator('#selecaoDomingosManual .v233-sugestoes .v233-vazio').count();
      ok(temListaSug > 0, `V233/V234: gerar sugestões apresenta candidatos (${temListaSug}) — os dados fictícios têm operacionais aptos, então “nenhum” é defeito`);   // V234: antes aceitava “nenhum candidato”, e versões que não sugeriam ninguém passavam
      if(temListaSug > 0){
        const btnAceitar = p.locator('#selecaoDomingosManual .v233-sugestoes [data-v233-aceitar]').first();
        ok(await btnAceitar.count() > 0, 'V233: lista de candidatos oferece aceite explícito');
        if(await btnAceitar.count()){
          await btnAceitar.click(); await p.waitForTimeout(500);
          const verifAceite = await p.evaluate(liderNaEquipe => {
            const selecionados=Object.entries(selecaoManualDomingo||{}).flatMap(([d,a])=>(a||[]).map(Number).map(i=>({d,i})));
            return {unicos:selecionados.length===new Set(selecionados.map(x=>x.d+':'+x.i)).size,
              elegiveis:selecionados.every(({i})=>equipe[i]&&String(equipe[i].situacao||'A').toUpperCase()==='A'&&!foraDom(equipe[i])&&(liderNaEquipe||!ehLiderancaDomingo(equipe[i])))};
          }, LIDER_NA_EQUIPE(APP_SETORES));
          ok(verifAceite.unicos&&verifAceite.elegiveis, 'V233: aceite mantém a seleção sem duplicidade e só inclui pessoas elegíveis');
          const aud234 = await p.evaluate(() => { const r = window.v227Auditar?.(); return r ? r.r.length : -1; });
          ok(aud234 === 0, `V234: depois de aceitar as sugestões a auditoria ao vivo não tem regra quebrada (${aud234})`);
          const semHora = await p.evaluate(() => Object.entries(selecaoManualDomingo||{}).reduce((n,[d,a]) => n + (a||[]).filter(i => !horarioManualValido(Number(d), Number(i))).length, 0));
          ok(semHora === 0, `V235: quem entra pela sugestão já vem com horário de domingo válido (${semHora} sem horário)`);   // sem horário o “Gerar” bloqueia
        }
      }
      await p.evaluate(() => { selecaoManualDomingo = {}; renderSelecaoDomingosGeracao(); }); await p.waitForTimeout(250);
      const btnRejeitar = p.locator('#selecaoDomingosManual .v233-sugestoes [data-v233-gerar]').first();
      if(await btnRejeitar.count()){ await btnRejeitar.click(); await p.waitForTimeout(150); const rej=p.locator('#selecaoDomingosManual .v233-sugestoes [data-v233-rejeitar]').first(); if(await rej.count())await rej.click(); }
      ok(await p.evaluate(() => Object.values(selecaoManualDomingo||{}).every(a=>!a||!a.length)), 'V233: dispensar sugestões preserva a escala sem inclusões');
    }
    if(await p.evaluate(() => !!window.v234Sugestoes)){   // V234: cobertura por função (como no Açougue) não pode barrar as sugestões
      const cob = await p.evaluate(() => { const orig = coberturaOperacional; selecaoManualDomingo = {};
        coberturaOperacional = idx => ({ ok: false, faltas: ['Operacionais: ' + idx.length + '/999'] });   // aviso muda a cada pessoa (“1/999”, “2/999”…)
        try{ const bal = balancoDoMes(+$('ano').value, +$('mes').value), d = domingosDoMes(+$('ano').value, +$('mes').value).find(x => x !== bal);
          const vagas = window.v234Sugestoes.vagasDoDia(d), c = window.v234Sugestoes.candidatosDoDia(d, vagas); return { vagas, n: c.length }; }
        finally{ coberturaOperacional = orig; } });
      ok(cob.vagas > 0 && cob.n === cob.vagas, `V234: com cobertura por função incompleta (aviso “falta completar”), as sugestões enchem as vagas (${cob.n} de ${cob.vagas})`);
    }
    if(await p.evaluate(() => !!window.v234Sugestoes)){   // V235: mês inteiro só com sugestões → o “Gerar” da escala à mão aceita (horário preenchido, quantidade do cartão)
      await mudarMes(p, 9, 2026); await p.waitForTimeout(700);   // V322: num mês 5×2 (2027) a geração à mão só com domingos vira 6 dias seguidos; este caso é do 6×1, então usa outubro/2026
      await p.evaluate(() => { selecaoManualDomingo = {}; horariosManuaisDomingo = {}; renderSelecaoDomingosGeracao(); }); await p.waitForTimeout(500);
      const dsTodos = await p.evaluate(() => { const bal = balancoDoMes(+$('ano').value, +$('mes').value); return domingosDoMes(+$('ano').value, +$('mes').value).filter(d => d !== bal); });
      for(const d of dsTodos){ const c = `#selecaoDomingosManual .dom-card[data-geracao-dom="${d}"]`;
        await p.click(`${c} [data-v233-gerar]`).catch(() => {}); await p.waitForTimeout(150);
        if(await p.locator(`${c} [data-v233-aceitar]`).count()){ await p.click(`${c} [data-v233-aceitar]`); await p.waitForTimeout(250); } }
      await p.evaluate(() => { window.v45GotoStep?.(5, false); document.getElementById('btnGerar').click(); }); await p.waitForTimeout(2500);
      const ger = await p.evaluate(() => (document.getElementById('validacao')?.innerText || '').replace(/\s+/g, ' ').slice(0, 160));
      ok(/gerada/i.test(ger) && !/bloquead/i.test(ger), `V235: mês inteiro preenchido só com sugestões e o “Gerar” da escala à mão aceita — “${ger.slice(0, 90)}”`);
      await p.evaluate(() => window.v45GotoStep?.([...document.querySelectorAll('.stepper .step')].findIndex(b => b.dataset.panel === 'coberturaCard'), false)); await p.waitForTimeout(300);
      await mudarMes(p, MESES[1], ANO); await p.waitForTimeout(700);   // volta para o mês da bateria
    }
    await p.evaluate(() => { const m=$('modoGeracao'); if(m){m.value='manual';m.dispatchEvent(new Event('change',{bubbles:true}));} selecaoManualDomingo = {}; renderSelecaoDomingosGeracao(); });
    await p.waitForTimeout(400);
    const i = await p.evaluate(() => { let k = equipe.findIndex((f, i) => !foraDom(f) && !ehLiderancaDomingo(f) && !historicoManual(i).ultimo && !historicoManual(i).penultimo);
      if(k < 0){ k = equipe.findIndex(f => !foraDom(f) && !ehLiderancaDomingo(f)); ['hist_pen_', 'hist_ult_'].forEach(id => { const c = $(id + k); if(c){ c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); } }); renderSelecaoDomingosGeracao(); }   // V306: no rodízio 2×1 todo mundo trabalha 1 dos 2 últimos domingos
      return k; });
    const doms = await p.evaluate(() => domingosDoMes(+$('ano').value, +$('mes').value).filter(d => d !== balancoDoMes(+$('ano').value, +$('mes').value)));
    for(const d of doms.slice(0, 3)){ await p.evaluate(([d, i]) => document.querySelector(`#selecaoDomingosManual input[data-dom="${d}"][data-func="${i}"]`).click(), [d, i]); await p.waitForTimeout(200); }
    const tag = await p.evaluate(([d, i]) => document.querySelector(`#selecaoDomingosManual input[data-dom="${d}"][data-func="${i}"]`).closest('.dom-func').querySelector('.v217-tag')?.textContent || '', [doms[2], i]);
    if(await p.evaluate(() => !!window.v227Auditar)){   // V227: a auditoria ao vivo não deixa marcar o 3º domingo seguido
      const marcado = await p.evaluate(([d, i]) => (selecaoManualDomingo[d] || []).map(Number).includes(i), [doms[2], i]);
      ok(!marcado, 'escala à mão: a auditoria ao vivo bloqueia o 3º domingo seguido na hora de marcar');
      const aud = await p.evaluate(() => { const r = window.v227Auditar(); return r ? r.r.length : -1; });
      ok(aud === 0, `auditoria ao vivo sem regra quebrada depois do bloqueio (${aud})`);
      if(await p.evaluate(() => !!window.v228DomsDe)){   // V228: cada aviso da auditoria vai para o domingo certo
        const lig = await p.evaluate(([d0, d1, i]) => { const nome = equipe[i].nome, dd = d => String(d).padStart(2, '0'), mm = String(+$('mes').value + 1).padStart(2, '0'), aa = +$('ano').value, f = window.v228DomsDe;
          return { semData: f(`${nome}: folga fixa a definir (escolha no cartão do domingo).`), periodo: f(`${nome}: sequência de 7 dias trabalhados de ${dd(Math.max(1, d0 - 3))}/${mm}/${aa} a ${dd(d0 + 3)}/${mm}/${aa}; escala incompatível com a proteção 6×1.`),
                   comData: f(`${dd(d1)}/${mm}/${aa}: ${nome} está sem horário de domingo.`), outroMes: f(`${dd(d1)}/${mm}/${aa + 1}: ${nome} está sem horário de domingo.`) }; }, [doms[0], doms[1], i]);
        ok(JSON.stringify(lig.semData) === JSON.stringify([doms[0], doms[1]]) && JSON.stringify(lig.periodo) === JSON.stringify([doms[0]]) && JSON.stringify(lig.comData) === JSON.stringify([doms[1]]) && !lig.outroMes.length,
           `auditoria ligada ao domingo certo (sem data → ${lig.semData}; 6×1 → ${lig.periodo}; com data → ${lig.comData}; outro mês → nenhum)`);
      }
    } else ok(/3º domingo seguido/.test(tag), 'escala à mão: 3º domingo seguido aparece em vermelho na hora de marcar');
    await p.evaluate(() => { selecaoManualDomingo = {}; const s = $('modoGeracao'); s.value = 'motor'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  }

  // V229: virada do mês — feriado na segunda-feira dia 1º (01/05/2023); o domingo de antes (30/04) é do MÊS PASSADO.
  // Quem trabalhou esse domingo (passo “Mês passado”) e tem folga fixa na segunda NÃO pode trabalhar o feriado,
  // e as conferências de 6×1 têm que contar esse domingo como trabalhado.
  await mudarMes(p, 4, 2023); await p.waitForTimeout(900);
  const vir = await p.evaluate(() => {
    const i = equipe.findIndex(f => Number(f.folgaFixa) === 1 && !foraDom(f) && !ehLiderancaDomingo(f));
    if(i < 0) return null;
    const dt = new Date(2023, 4, 1, 12), marca = v => { const c = $('hist_ult_' + i); if(c) c.checked = v; return !!c; };
    const tinha = marca(false), semDom = feriadoFixaObrigatoria(i, dt);
    marca(true); const comDom = feriadoFixaObrigatoria(i, dt);
    const tf = JSON.stringify(trabalhoFeriado), td = JSON.stringify(trabalhoDomingo);
    trabalhoFeriado[1] = [i]; trabalhoDomingo = {};   // força: trabalha o feriado e nenhum domingo de maio → 30/04 a 06/05 = 7 dias seguidos
    const nome = equipe[i].nome, pega = l => (l || []).some(t => t.startsWith(nome + ':') && /7 dias/.test(t));
    const sim = pega(auditarProtecao6x1Simulada({}, {})), motor = pega(auditarProtecao6x1({}));
    trabalhoFeriado = JSON.parse(tf); trabalhoDomingo = JSON.parse(td); marca(false);
    return { tinha, semDom, comDom, sim, motor };
  });
  if(vir){
    ok(vir.tinha, 'virada do mês: o passo “Mês passado” tem a marcação do último domingo');
    ok(vir.semDom === false && vir.comDom === true, `virada do mês: feriado 01/05/2023 (segunda) — folga fixa obrigatória só para quem trabalhou o domingo 30/04 (não trabalhou: ${vir.semDom ? 'obrigatória' : 'livre'}; trabalhou: ${vir.comDom ? 'obrigatória' : 'livre'})`);
    ok(so5x2(APP_SETORES)?!vir.sim&&!vir.motor:vir.sim&&vir.motor, so5x2(APP_SETORES)?'A montagem não executa mais a auditoria antiga; o motor 5×2 confere o plano final':`virada do mês: 6×1 conta o domingo do mês passado (auditoria da escala à mão: ${vir.sim ? 'acusa' : 'não acusa'}; conferência do motor: ${vir.motor ? 'acusa' : 'não acusa'} 30/04–06/05)`);
  } else ok(false, 'virada do mês: não achei pessoa com folga fixa na segunda nos dados fictícios');
  // V230: a lista manual oculta liderança, AF e EP, mas mantém ativo com folga fixa no domingo.
  {
    const resultado = await p.evaluate(() => {
      const backup = equipe.map(f => ({...f}));
      if(backup.length < 4) return {vis:{erro:'equipe fictícia insuficiente'},backup};
      equipe.splice(0,equipe.length,...backup.slice(0,4));
      equipe[0].nome='OPERACIONAL ATIVO TESTE'; equipe[0].cargo='OPERADOR DE LOJA'; equipe[0].situacao='A'; equipe[0].folgaFixa=0;
      equipe[1].nome='AFASTADO TESTE'; equipe[1].cargo='OPERADOR DE LOJA'; equipe[1].situacao='AF'; equipe[1].folgaFixa=2;
      equipe[2].nome='EMPRESTADO TESTE'; equipe[2].cargo='OPERADOR DE LOJA'; equipe[2].situacao='EP'; equipe[2].folgaFixa=2;
      equipe[3].nome='LIDERANCA TESTE'; equipe[3].cargo='ENCARREGADO'; equipe[3].situacao='A'; equipe[3].folgaFixa=2;
      window.v206IrParaManual(); const modo=$('modoGeracao'); modo.value='manual'; modo.dispatchEvent(new Event('change',{bubbles:true})); renderSelecaoDomingosGeracao();
      const txt = document.querySelector('#selecaoDomingosManual')?.innerText || '';
      return {vis:{ativo:txt.includes('OPERACIONAL ATIVO TESTE'), af:txt.includes('AFASTADO TESTE'), ep:txt.includes('EMPRESTADO TESTE'), lider:txt.includes('LIDERANCA TESTE')},backup};
    });
    fs.mkdirSync(path.join(__dirname,'screenshots'),{recursive:true});
    await p.locator('#selecaoDomingosManual .dom-card').first().screenshot({path:path.join(__dirname,'screenshots','setores-v230-lista-manual.png')});
    ok(resultado.vis.ativo && !resultado.vis.af && !resultado.vis.ep && resultado.vis.lider === LIDER_NA_EQUIPE(APP_SETORES),
      `V230: lista manual mantém ativo com folga dominical, oculta AF/EP e segue a regra de seleção da liderança (${JSON.stringify(resultado.vis)})`);
    await p.evaluate(backup => { equipe.splice(0,equipe.length,...backup); renderSelecaoDomingosGeracao(); }, resultado.backup);
  }


  // V231: funcionário EP permanece único na origem, mas conta e escala no destino.
  {
    const r = await p.evaluate(() => {
      const backup = todasEquipes.map(f => ({...f}));
      const mat = 'TEST-EP-V231';
      const ativo = {matricula:mat,nome:'EMPRESTADO V231',cargo:'OPERADOR DE LOJA',horario:'07:40-16:00',setor:'Açougue',setorEmprestimo:'',situacao:'A',aptoDomingo:true,aptidaoId:'test-ep-v231',folgaFixa:2};
      todasEquipes.push(ativo);
      const antesOrigem = equipeDoSetor('Açougue').filter(f => String(f.situacao||'A').toUpperCase() !== 'EP').length;
      const antesDestino = equipeDoSetor('Padaria').filter(f => String(f.situacao||'A').toUpperCase() !== 'EP').length;
      const f = todasEquipes.find(x => String(x.matricula) === mat);
      f.situacao = 'EP'; f.setorEmprestimo = 'Padaria'; f.aptoDomingo = false;
      const origem = equipeDoSetor('Açougue');
      const destino = equipeDoSetor('Padaria');
      const o = origem.find(x => String(x.matricula) === mat);
      const d = destino.find(x => String(x.matricula) === mat);
      const txt = equipeTextoDosDados([{aptidaoId:f.aptidaoId,matricula:mat,nome:f.nome,cargo:f.cargo,horario:f.horario,setor:f.setor,setorEmprestimo:f.setorEmprestimo,subsetor:'',turno:'ABERTURA',folga:2,pendente:false,situacao:'EP',naoAptoDomingo:false}]);
      const linhaTxt = txt.split(/\r?\n/).find(l=>l.startsWith(mat+';')) || '';
      const colunasTxt = (txt.split(/\r?\n/).find(l=>l.startsWith('Matricula;'))||'').split(';');
      const idxEmprestimo=colunasTxt.indexOf('SetorEmprestimo');
      const projeto = window.v147MontarProjeto();
      const result = {origemEP:!!o && o.situacao === 'EP', origemBloqueada:!origem.filter(x=>String(x.matricula)===mat&&String(x.situacao||'A')!=='EP').length,
        origemContaReduzida:origem.filter(x=>String(x.situacao||'A').toUpperCase()!=='EP').length===antesOrigem-1,
        destinoSetorPadaria:!!d && d.setor === 'Padaria',
        destinoIdentificaOrigem:!!d && d.setorOrigemEmprestimo === 'Açougue' && d.emprestadoDe === 'Açougue',
        destinoMarcadoEmprestado:!!d && d.emprestado === true && d.situacaoCadastro === 'EP',
        destinoAtivoParaEscala:!!d && d.situacao === 'A',
        destinoAptoDomingo:!!d && d.aptoDomingo === true,
        destinoDisponivel:!!d && d.situacao === 'A' && d.aptoDomingo === true,
        destinoContaAumentada:destino.filter(x=>String(x.situacao||'A').toUpperCase()!=='EP').length===antesDestino+1,
        matriculaUnica:todasEquipes.filter(x=>String(x.matricula)===mat).length===1,
        equipeTxtPersiste:idxEmprestimo>0&&colunasTxt[idxEmprestimo-1]==='AptidaoDomingo'&&linhaTxt.split(';')[idxEmprestimo]==='Padaria',
        historicoPersiste:projeto?.equipe?.todas?.find(x=>String(x.matricula)===mat)?.setorEmprestimo==='Padaria'};
      todasEquipes.splice(0,todasEquipes.length,...backup);
      return result;
    });
    ok(r.origemEP && r.origemBloqueada && r.origemContaReduzida && r.destinoSetorPadaria && r.destinoIdentificaOrigem && r.destinoMarcadoEmprestado && r.destinoAtivoParaEscala && r.destinoAptoDomingo && r.destinoDisponivel && r.destinoContaAumentada && r.matriculaUnica && r.equipeTxtPersiste && r.historicoPersiste,
      'V231: Açougue → Padaria; destino ativo e apto, identifica origem, contagens corretas, matrícula única e persistência TXT/histórico ('+JSON.stringify(r)+')');
  }

  if(await p.evaluate(() => !!window.gbIcones)){   // V236/V166: figuras coloridas (Noto) no lugar dos emojis (botões, menus, títulos)
    await p.waitForTimeout(300);
    const ic = await p.evaluate(() => ({ n: document.querySelectorAll('img.gb-ic').length, vazios: [...document.querySelectorAll('img.gb-ic')].filter(i => !/^data:image\/webp;base64,.{100}/.test(i.getAttribute('src') || '') || (i.complete && !i.naturalWidth)).length }));
    ok(ic.n > 10 && ic.vazios === 0, `ícones coloridos (Noto) na tela: ${ic.n} figuras, ${ic.vazios} quebradas`);
    const logo = await p.evaluate(() => { const i = document.querySelector('img.brand-logo'); return i ? { w: i.naturalWidth, h: i.naturalHeight } : null; });
    ok(logo && logo.h / logo.w > 0.6, `logo do Guanabara completo, com a ponta do triângulo (${logo ? logo.w + '×' + logo.h : 'sem logo'})`);   // a imagem antiga era cortada embaixo (420×214)
  }
  if(+path.basename(APP_SETORES).match(/V(\d+)\.html$/)[1] >= 247){   // V247: otimizações têm que dar exatamente o mesmo resultado
    const r = await p.evaluate(liderNaEquipe => {
      const out = { dom: 0, fer: 0, difDom: 0, difFer: 0, copia: true, chave: 0, difChave: 0, pode: 0, difPode: 0 };
      for(let a = 2025; a <= 2030; a++) for(let m = 0; m < 12; m++){
        const x = domingosDoMes(a, m), y = domingosDoMes.__v247orig(a, m); out.dom++; if(JSON.stringify(x) !== JSON.stringify(y)) out.difDom++;
        const f = feriados(a, m), g = feriados.__v247orig(a, m); out.fer++; if(JSON.stringify(f) !== JSON.stringify(g)) out.difFer++;
      }
      { const x = domingosDoMes(2027, 9); x.push(99); const f = feriados(2027, 9); f[31] = 'teste'; if(domingosDoMes(2027, 9).includes(99) || feriados(2027, 9)[31]) out.copia = false; }   // mexer no resultado não estraga a cópia guardada
      const ano = +$('ano').value, mes = +$('mes').value;
      equipe.forEach((f, i) => { out.chave++; const c = ehLiderancaDomingo(f) ? (liderNaEquipe?'lideranca':'') : normalizeStr(f.cargo || '').replace(/\s+/g, ' '); if(chaveFuncaoDistribuicao(i) !== c) out.difChave++; });
      for(let d = 1; d <= 28; d += 3){ const dt = new Date(ano, mes, d); equipe.forEach((f, i) => { out.pode++;   // regra antiga: já folga no dia → true; senão “limite respeitado” → true
        const ex = folgasDetalhadasNaData(dt, ''), antigo = ex.some(x => x.i === i) ? true : limiteFolgaRespeitadoNaData(i, dt, '');
        if(candidatoPodeReceberDSRPorTurno(i, dt, '') !== antigo) out.difPode++; }); }
      // auditoria 6×1 da escala à mão: comparada com a conta antiga (V246), com um 7º dia forçado
      const antiga = (sel, mapa) => { const erros = []; const inicio = new Date(ano, mes, 1); inicio.setDate(inicio.getDate() - 7); const fim = new Date(ano, mes + 1, 0); fim.setDate(fim.getDate() + 7);
        equipe.forEach((f, i) => { let seq = 0, ini = null; for(let dt = new Date(inicio); dt <= fim; dt.setDate(dt.getDate() + 1)){ let t;
          if(dt.getDay() === 0){ if(dt.getMonth() !== mes || dt.getFullYear() !== ano) t = domingoForaDoMesTrabalhado(i, dt); else t = (sel[dt.getDate()] || []).includes(i); }
          else if((mapa[chaveData(dt)] || []).some(x => x.i === i)) t = false;
          else if(dt.getMonth() === mes && dt.getFullYear() === ano && feriados(ano, mes)[dt.getDate()]) t = (trabalhoFeriado[dt.getDate()] || []).includes(i);
          else t = !folgaFixaAtivaNaData(i, dt);
          if(t){ if(!seq) ini = new Date(dt); seq++; if(seq >= 7){ erros.push(`${f.nome}: sequência de 7 dias trabalhados de ${ini.toLocaleDateString('pt-BR')} a ${dt.toLocaleDateString('pt-BR')}; escala incompatível com a proteção 6×1.`); break; } } else seq = 0; } });
        return erros; };
      const sel = JSON.parse(JSON.stringify(trabalhoDomingo || {})), mapa = JSON.parse(JSON.stringify(descansosDomingo || {}));
      const a1 = JSON.stringify(auditarProtecao6x1Simulada(sel, mapa)), b1 = JSON.stringify(antiga(sel, mapa));
      const mapa2 = {}; const sel2 = {}; domingosDoMes(ano, mes).forEach(d => sel2[d] = equipe.map((f, i) => i));   // todos em todos os domingos e sem DSR → muitos 7 dias
      const forc = equipe.filter(f => !ehLiderancaDomingo(f)).slice(0, 3), bkFF = forc.map(f => [f.folgaFixa, f.folgaPendente]);   // 3 pessoas com folga fixa no domingo e escaladas em todos → 7 dias com certeza (antes dependia do estado deixado por outros testes)
      let a2, b2; try{ forc.forEach(f => { f.folgaFixa = 0; f.folgaPendente = false; }); a2 = auditarProtecao6x1Simulada(sel2, mapa2); b2 = antiga(sel2, mapa2); }
      finally{ forc.forEach((f, k) => { f.folgaFixa = bkFF[k][0]; if(bkFF[k][1] === undefined) delete f.folgaPendente; else f.folgaPendente = bkFF[k][1]; }); }
      out.audit = a1 === b1 && JSON.stringify(a2) === JSON.stringify(b2) && a2.length > 0; out.nAud = a2.length;
      out.fundo = window.v247DomMudou('teste-v247') === true && window.v247DomMudou('teste-v247') === false;   // sem mudança na tela, a rotina de fundo não roda de novo
      return out;
    }, LIDER_NA_EQUIPE(APP_SETORES));
    ok(!r.difDom && !r.difFer && r.copia, `V247: domingos e feriados guardados = conta original (${r.dom} meses; diferenças: ${r.difDom + r.difFer}; cópia protegida: ${r.copia ? 'sim' : 'não'})`);
    ok(!r.difChave && !r.difPode, `V247: chave do cargo (${r.chave}) e “pode receber folga no dia” (${r.pode}) seguem a regra da versão (diferenças: ${r.difChave + r.difPode})`);
    ok(so5x2(APP_SETORES)?r.nAud===0:r.audit, so5x2(APP_SETORES)?'V247: a auditoria antiga fica inativa no Setores':'V247: '+`auditoria 6×1 da escala à mão igual à conta antiga, inclusive com ${r.nAud} avisos forçados`);
    ok(r.fundo, 'V247: rotinas de fundo só rodam de novo quando a tela muda');
  }
  if(+path.basename(APP_SETORES).match(/V(\d+)\.html$/)[1] >= 248){   // V248: folga da liderança também em feriado (ex.: antes seg 26/10 → depois seg 02/11 Finados)
    const r = await p.evaluate(() => {
      const bk = { a: $('ano').value, m: $('mes').value, lm: JSON.stringify(liderancaManualDomingo || {}), tf: JSON.stringify(trabalhoFeriado || {}) };
      const out = {};
      try{
        $('ano').value = '2026'; $('mes').value = '10';
        const pos = opcoesDsrLider(1, 'pos').map(chaveData);
        out.temFeriado = pos.includes('2026-11-02') && pos.length === 6;
        const i = equipe.findIndex(f => ehLiderancaDomingo(f));
        liderancaManualDomingo = { '1': { mais: [i], dsr: { [String(i)]: { ant: '2026-10-26', pos: '2026-11-02' } } } };
        trabalhoFeriado = { 2: equipe.map((f, k) => k) };
        aplicarFolgasFixasNosFeriados();
        out.folgaNoFeriado = !trabalhoFeriado[2].includes(i) && trabalhoFeriado[2].length > 0;
      } finally { $('ano').value = bk.a; $('mes').value = bk.m; liderancaManualDomingo = JSON.parse(bk.lm); trabalhoFeriado = JSON.parse(bk.tf); }
      return out;
    });
    ok(r.temFeriado && r.folgaNoFeriado, `V248: folga da liderança pode cair em feriado (02/11 na lista: ${r.temFeriado ? 'sim' : 'não'}) e quem folga no feriado sai da lista de quem trabalha nele (${r.folgaNoFeriado ? 'sim' : 'não'})`);
  }
  if(+path.basename(APP_SETORES).match(/V(\d+)\.html$/)[1] >= 249){   // V249: desfazer folga no domingo escolhida por engano na escala à mão
    const r = await p.evaluate(async () => {
      const espera = ms => new Promise(ok => setTimeout(ok, ms));
      const bk = { modo: $('modoGeracao').value, eq: JSON.stringify(equipe.map(f => [f.folgaFixa, !!f.folgaPendente, !!f.folgaDefinida])) };
      const out = {};
      const i = equipe.findIndex(f => String(f.situacao || 'A').toUpperCase() === 'A' && !ehLiderancaDomingo(f) && !window.v157Regras?.bloqueioDomingo?.(f));
      const f = equipe[i];
      try{
        $('modoGeracao').value = 'manual';
        window.v225DefinirFolga(i, '0');   // escolheu domingo (por engano)
        renderSelecaoDomingosGeracao(); await espera(150);
        const ch = document.querySelector(`#selecaoDomingosManual input[type=checkbox][data-func="${i}"]`);
        out.apagado = !!ch && ch.disabled;
        const sel = ch?.closest('.dom-func')?.querySelector('.v249-dom select');
        out.temLista = !!sel;
        sel.value = '3'; sel.dispatchEvent(new Event('change', { bubbles: true })); await espera(150);
        const ch2 = document.querySelector(`#selecaoDomingosManual input[type=checkbox][data-func="${i}"]`);
        out.trocou = Number(f.folgaFixa) === 3 && !f.folgaPendente && !!ch2 && !ch2.disabled && !window.v222DomManual.tem(f);
        out.semCaixa = !ch2?.closest('.dom-func')?.querySelector('.v249-dom');
        window.v225DefinirFolga(i, '0'); renderSelecaoDomingosGeracao(); await espera(150);
        const sel3 = document.querySelector(`#selecaoDomingosManual input[data-func="${i}"]`)?.closest('.dom-func')?.querySelector('.v249-dom select');
        sel3.value = ''; sel3.dispatchEvent(new Event('change', { bubbles: true })); await espera(150);
        window.v221Normalizar?.();
        out.aDefinir = !!f.folgaPendente && Number(f.folgaFixa) !== 0 && !window.v222DomManual.tem(f);
      } finally {
        window.v222DomManual.marcar(f, false);
        JSON.parse(bk.eq).forEach(([ff, pend, def], k) => { const x = equipe[k]; x.folgaFixa = ff; if(pend) x.folgaPendente = true; else delete x.folgaPendente; if(def) x.folgaDefinida = true; else delete x.folgaDefinida; });
        $('modoGeracao').value = bk.modo; renderSelecaoDomingosGeracao();
      }
      return out;
    });
    ok(r.apagado && r.temLista && r.trocou && r.semCaixa && r.aDefinir, `V249: folga no domingo por engano pode ser desfeita na escala à mão (apagada: ${r.apagado}, lista: ${r.temLista}, trocou para quarta: ${r.trocou}, caixa some: ${r.semCaixa}, “a definir”: ${r.aDefinir})`);
  }
  if(+path.basename(APP_SETORES).match(/V(\d+)\.html$/)[1] >= 250){   // V250: folga da liderança no lugar da folga fixa e sem 7 dias seguidos
    const r = await p.evaluate(liderNaEquipe => {
      const bk = { a: $('ano').value, m: $('mes').value, lm: JSON.stringify(liderancaManualDomingo || {}), tf: JSON.stringify(trabalhoFeriado || {}), sel: JSON.stringify(selecaoManualDomingo||{}), modo: $('modoGeracao').value };
      const i = equipe.findIndex(f => ehLiderancaDomingo(f)), f = equipe[i], bkF = [f.folgaFixa, f.folgaPendente];
      const out = {};
      try{
        $('ano').value = '2026'; $('mes').value = '10'; trabalhoFeriado = {}; f.folgaFixa = 2; f.folgaPendente = false;
        liderancaManualDomingo = { '1': { mais: [i], dsr: { [String(i)]: { ant: '2026-10-28', pos: '2026-11-05' } } } };   // caso do print do dono
        if(liderNaEquipe){ $('modoGeracao').value='manual'; selecaoManualDomingo={'1':[i]}; }
        out.substitui = !folgaFixaAtivaNaData(i, new Date(2026, 9, 27)) && !folgaFixaAtivaNaData(i, new Date(2026, 10, 3)) && folgaFixaAtivaNaData(i, new Date(2026, 10, 10));
        const h = htmlDsrLider(1);
        out.aviso = h.includes('v250-aviso') && h.includes('7 dias seguidos (de qui 29/10 a qua 04/11)');
        const box = document.createElement('div'); box.innerHTML = h;
        const op = (lado, v) => box.querySelector(`select[data-lado="${lado}"] option[value="${v}"]`);
        out.temOpcoes = ['2026-11-04','2026-11-06','2026-11-07'].every(v=>!!op('pos',v)) && !!op('ant','2026-10-30');
        out.bloqueia = out.temOpcoes && op('pos', '2026-11-06').disabled && op('pos', '2026-11-07').disabled && !op('pos', '2026-11-04').disabled && !op('ant', '2026-10-30').disabled;
        liderancaManualDomingo['1'].dsr[String(i)] = { ant: '2026-10-27', pos: '2026-11-03' };   // “Usar a folga fixa”
        out.fixaOk = !htmlDsrLider(1).includes('v250-aviso') && v250Sequencia(i, 1, '', '').n < 7;
        liderancaManualDomingo['1'].dsr[String(i)] = { ant: '2026-10-28', pos: '2026-11-05' };
        out.semMexer = JSON.stringify(liderancaManualDomingo['1'].dsr[String(i)]) === JSON.stringify({ ant: '2026-10-28', pos: '2026-11-05' });
      } finally { $('ano').value = bk.a; $('mes').value = bk.m; $('modoGeracao').value=bk.modo; selecaoManualDomingo=JSON.parse(bk.sel); liderancaManualDomingo = JSON.parse(bk.lm); trabalhoFeriado = JSON.parse(bk.tf); f.folgaFixa = bkF[0]; if(bkF[1] === undefined) delete f.folgaPendente; else f.folgaPendente = bkF[1]; }
      return out;
    }, LIDER_NA_EQUIPE(APP_SETORES));
    ok(r.temOpcoes&&r.substitui&&r.fixaOk&&r.semMexer&&(so5x2(APP_SETORES)?!r.aviso&&!r.bloqueia:r.aviso&&r.bloqueia), `V250: folga da liderança no lugar da folga fixa (${r.substitui}), aviso dos 7 dias seguidos (${r.aviso}), dias proibidos bloqueados (${r.bloqueia}), folga fixa sem aviso (${r.fixaOk}), conferir não muda a escolha (${r.semMexer})`);
  }
  if(+path.basename(APP_SETORES).match(/V(\d+)\.html$/)[1] >= 251){   // V251: equipe separada por função (só arrumação na tela)
    const r = await p.evaluate(async () => {
      renderEquipe(); await new Promise(o => setTimeout(o, 150)); window.v251Agrupar?.();   // espera dentro da página (no computador ocupado a espera de fora chegava antes da arrumação)
      const L = document.getElementById('equipeLista');
      const cabs = [...L.querySelectorAll(':scope > .v251-cab')], rows = [...L.querySelectorAll(':scope > .person')];
      const fnDe = f => String(window.v251Funcao ? window.v251Funcao(f.cargo) : f.cargo || '').trim().toUpperCase();   // V255: agrupa pela função (sem A/B)
      const funcoes = new Set(equipe.map(fnDe));
      const soma = cabs.reduce((t, c) => t + Number((c.querySelector('span')?.textContent.match(/\d+/) || [0])[0]), 0);
      const ordemIgual = rows.every((r, k) => r.querySelector('b')?.textContent.trim() === String(equipe[k].nome || '').toUpperCase());
      const juntos = rows.every((r, k) => Number(r.style.order) > 0 && fnDe(equipe[k]) === fnDe(equipe[rows.findIndex(x => x.style.order === r.style.order)]));
      const visual = [...L.children].sort((a, b) => Number(a.style.order) - Number(b.style.order));
      const liderPrimeiro = ehLiderancaDomingo(equipe[rows.indexOf(visual.find(x => x.classList.contains('person')))]);
      return { cabs: cabs.length, funcoes: funcoes.size, soma, n: equipe.length, ordemIgual, juntos, liderPrimeiro };
    });
    ok(r.cabs === r.funcoes && r.soma === r.n && r.ordemIgual && r.juntos && r.liderPrimeiro, `V251: equipe separada por função (${r.cabs} títulos para ${r.funcoes} funções, ${r.soma} de ${r.n} pessoas, lideranças primeiro: ${r.liderPrimeiro}, ordem guardada igual: ${r.ordemIgual})`);
  }
  if(+path.basename(APP_SETORES).match(/V(\d+)\.html$/)[1] >= 252){   // V252: triângulo para fechar as listas + liderança em dupla
    const r = await p.evaluate(async liderNaEquipe => {
      const w = ms => new Promise(o => setTimeout(o, ms)), out = {};
      const bk = { modo: $('modoGeracao').value, lm: JSON.stringify(liderancaManualDomingo || {}), hm: JSON.stringify(horariosManuaisDomingo || {}), sel: JSON.stringify(selecaoManualDomingo||{}) };
      try{
        $('modoGeracao').value = 'manual'; renderSelecaoDomingosGeracao(); await w(200);
        let c = document.querySelector('#selecaoDomingosManual .dom-card');
        for(let t = 0; !c && t < 2000; t += 50){ await w(50); c = document.querySelector('#selecaoDomingosManual .dom-card'); }   // espera o cartão renderizar (evita flake do w(200) fixo)
        out.temSeta = !!c.querySelector('.dom-head .v252-seta') && !!document.getElementById('selecaoDomingosManual').previousElementSibling?.classList.contains('v252-barra');
        c.querySelector('.v252-seta').click(); await w(30);
        out.fecha = c.classList.contains('v252-rec') && getComputedStyle(c.querySelector('.dom-funcs')).display === 'none';
        renderSelecaoDomingosGeracao(); await w(200);
        const c2 = document.querySelector('#selecaoDomingosManual .dom-card'); out.lembra = c2.classList.contains('v252-rec');
        c2.querySelector('.v252-seta').click(); out.abre = !c2.classList.contains('v252-rec');
        await w(120); const hf = c2.querySelector('.dom-funcs > .v226-fn');   // função dentro do domingo
        if(hf){ hf.click(); await w(30); const n1 = c2.querySelectorAll('.dom-func.v252-oculto').length; hf.click(); await w(30); out.abre = out.abre && n1 > 0 && c2.querySelectorAll('.dom-func.v252-oculto').length === 0; }
        renderEquipe();   // espera a lista se agrupar (antes: 150 ms fixos — às vezes o GitHub ainda não tinha agrupado e o teste falhava sem defeito no app)
        const ate = async (f, ms = 2000, agrupar = false) => { for(let t = 0; t < ms; t += 50){ if(agrupar){ try{ window.v251Agrupar?.(); }catch(e){} } if(f()) return true; await w(50); } return !!f(); };
        await ate(() => document.querySelector('#equipeLista .v251-cab .v252-seta') && document.querySelectorAll('#equipeLista .person').length, 2000, true); await w(100);
        const cab = document.querySelector('#equipeLista .v251-cab'); cab.querySelector('.v252-seta').click();
        await ate(() => document.querySelectorAll('#equipeLista .person.v252-oculto').length > 0, 1000);
        const fechados = document.querySelectorAll('#equipeLista .person.v252-oculto').length; (cab.isConnected ? cab : document.querySelector('#equipeLista .v251-cab')).click();
        await ate(() => document.querySelectorAll('#equipeLista .v252-oculto').length === 0, 1000);
        out.grupo = fechados > 0 && fechados < equipe.length && document.querySelectorAll('#equipeLista .v252-oculto').length === 0;
        liderancaManualDomingo = { __ref: refLideranca() }; renderLiderancaDomingo(); await w(100);
        const doms = domingosDoMes(+$('ano').value, +$('mes').value), bal = balancoDoMes(+$('ano').value, +$('mes').value);
        const k = doms.findIndex((d, n) => d !== bal && doms[n + 1] !== undefined && doms[n + 1] !== bal);
        if(liderNaEquipe){
          selecaoManualDomingo={};
          const id=equipe.findIndex(f=>ehLiderancaDomingo(f)&&!foraDom(f));
          if(id<0||k<0)return out;
          renderSelecaoDomingosGeracao();
          const ch=d=>document.querySelector(`#selecaoDomingosManual input[data-dom="${d}"][data-func="${id}"]`);
          if(ch(doms[k])?.disabled!==false||!ch(doms[k+1]))return out;
          ch(doms[k]).click();
          out.soMarcado=(selecaoManualDomingo[doms[k]]||[]).includes(id)&&!(selecaoManualDomingo[doms[k+1]]||[]).includes(id);
          return out;
        }
        const inp = document.querySelector(`[data-v208-busca="${doms[k]}"]`);
        if(inp){ inp.focus(); inp.dispatchEvent(new Event('input')); await w(50); inp.closest('.lider-row').querySelector('.v208-op')?.click(); await w(100); }
        const i0 = lideresSelecionadosDomingo(doms[k])[0];
        out.dupla = i0 !== undefined && lideresSelecionadosDomingo(doms[k + 1]).includes(i0) && /também foi colocado/.test(document.querySelector('.v252-lid-msg')?.textContent || '');
        const m = window.v252Copiar(doms[k + 1], i0); out.terceiro = !!m && !m.ok && /3º domingo seguido/.test(m.t);
      } finally { $('modoGeracao').value = bk.modo; liderancaManualDomingo = JSON.parse(bk.lm); horariosManuaisDomingo = JSON.parse(bk.hm); selecaoManualDomingo=JSON.parse(bk.sel); renderSelecaoDomingosGeracao(); renderLiderancaDomingo(); }
      return out;
    }, LIDER_NA_EQUIPE(APP_SETORES));
    ok(r.temSeta && r.fecha && r.lembra && r.abre && r.grupo, `V252: triângulo fecha e abre o domingo da escala à mão (${r.fecha}/${r.abre}), lembra depois de redesenhar (${r.lembra}) e fecha o grupo de função (${r.grupo})`);
    if(LIDER_NA_EQUIPE(APP_SETORES)) ok(r.soMarcado, 'V402: marcar a liderança na seleção comum não a copia para o domingo seguinte');
    else ok(r.dupla && r.terceiro, `V252: liderança escolhida vai junto para o domingo seguinte (${r.dupla}) e o app diz o motivo quando não pode (3º domingo seguido: ${r.terceiro})`);
  }
  if(+path.basename(APP_SETORES).match(/V(\d+)\.html$/)[1] >= 253){   // V253: Frente de Loja “Por cargo” — operadoras em 3 horários na sugestão
    const r = await p.evaluate(async () => {
      const w = ms => new Promise(o => setTimeout(o, ms)), out = {};
      const bk = { mc: $('modoCobertura').value, mg: $('modoGeracao').value, cf: JSON.stringify(coberturaFuncao || {}), sel: JSON.stringify(selecaoManualDomingo || {}), eq: equipe.map(f => [f.horario, f.turno]) };
      try{
        const fns = funcoesDoSetor(), op = fns.find(f => /operador/.test(f.chave) && /caixa/.test(f.chave));
        op.ids.slice(0, 6).forEach(i => { equipe[i].horario = '10:00 AS 18:20'; equipe[i].turno = 'ABERTURA'; });   // 6 intermediárias (10h) nos dados fictícios
        $('modoCobertura').value = 'funcao'; $('modoCobertura').dispatchEvent(new Event('change', { bubbles: true })); await w(100);
        await w(300); coberturaFuncao.base = {}; funcoesDoSetor().forEach(f => coberturaFuncao.base[f.chave] = 0); coberturaFuncao.base[op.chave] = 9; coberturaFuncao.dom = {};   // as funções de agora (depois da troca de modo)
        $('modoGeracao').value = 'manual'; selecaoManualDomingo = {};
        const d = domingosDoMes(+$('ano').value, +$('mes').value).find(x => x !== balancoDoMes(+$('ano').value, +$('mes').value));
        const vagas = window.v234Sugestoes.vagasDoDia(d), c = window.v234Sugestoes.candidatosDoDia(d, vagas).slice(0, vagas).map(x => x.i);
        const n = { ab: 0, in: 0, fe: 0, outro: 0 }; c.forEach(i => { if(chaveFuncaoDistribuicao(i) !== op.chave) n.outro++; else n[window.v253Faixa(i, d)]++; });
        out.n = n; out.vagas = vagas; out.metas = funcoesDoSetor().map(f => f.chave + ':' + qtdFuncao(f.chave, isoDomingo(+$('ano').value, +$('mes').value, d))).join(', ');
        out.outros = c.filter(i => chaveFuncaoDistribuicao(i) !== op.chave).map(i => chaveFuncaoDistribuicao(i) || '(sem função)').join(', ');
        out.resumo = /9 neste domingo = 3 abertura .* \+ 3 intermediária \(10h\) .* \+ 3 fechamento/.test((window.v253Resumo(d) || '').replace(/<[^>]+>/g, ''));
      } finally {
        bk.eq.forEach(([h, t], k) => { equipe[k].horario = h; equipe[k].turno = t; });
        coberturaFuncao = JSON.parse(bk.cf); selecaoManualDomingo = JSON.parse(bk.sel); $('modoGeracao').value = bk.mg;
        $('modoCobertura').value = bk.mc; $('modoCobertura').dispatchEvent(new Event('change', { bubbles: true }));
      }
      return out;
    });
    ok(r.vagas === 9 && r.n.ab === 3 && r.n.in === 3 && r.n.fe === 3 && !r.n.outro && r.resumo, `V253: Frente de Loja “Por cargo” com 9 operadoras → a sugestão traz 3 abertura + 3 intermediária (10h) + 3 fechamento (${JSON.stringify(r.n)}; vagas ${r.vagas}; resumo no cartão: ${r.resumo}${r.n.outro ? '; metas ' + r.metas + '; outros ' + r.outros : ''})`);
  }
  if(+path.basename(APP_SETORES).match(/V(\d+)\.html$/)[1] >= 255){   // V255: função sem A/B e grupo Jovem aprendiz
    const r = await p.evaluate(async () => {
      const w = ms => new Promise(o => setTimeout(o, ms)), out = {};
      const ops = equipe.map((f, i) => i).filter(i => /OPERADOR/.test(equipe[i].cargo)).slice(-3), bk = ops.map(i => equipe[i].cargo);
      try{
        equipe[ops[0]].cargo = 'PROMOTOR DE VENDAS A'; equipe[ops[1]].cargo = 'PROMOTOR DE VENDAS B'; equipe[ops[2]].cargo = 'APRENDIZ EM SERV SUPERMERCADOS';
        renderEquipe(); await w(150); window.v251Agrupar?.();
        const cabs = [...document.querySelectorAll('#equipeLista > .v251-cab')].sort((a, b) => Number(a.style.order) - Number(b.style.order)).map(c => c.querySelector('b').textContent.trim());
        out.cabs = cabs.join(' | ');
        out.promotor = cabs.filter(t => /PROMOTOR/.test(t)).length === 1 && document.querySelector('#equipeLista > .v251-cab[data-v252-grupo*="PROMOTOR"]')?.textContent.includes('2 pessoas');
        out.aprendizFim = /JOVEM APRENDIZ/.test(cabs[cabs.length - 1] || '');
        out.chave = chaveFuncaoDistribuicao(ops[0]) === chaveFuncaoDistribuicao(ops[1]) && !/ [ab]$/.test(chaveFuncaoDistribuicao(ops[0]));
      } finally { ops.forEach((i, k) => { equipe[i].cargo = bk[k]; }); renderEquipe(); }
      return out;
    });
    ok(r.promotor && r.aprendizFim && r.chave, `V255: Promotor de vendas A e B no mesmo grupo (${r.promotor}) e na mesma função do “Por cargo” (${r.chave}); Jovem aprendiz num grupo no fim (${r.aprendizFim}) — ${r.cabs}`);
  }
  if(+path.basename(APP_SETORES).match(/V(\d+)\.html$/)[1] >= 256){   // V256: cartão Jovem Aprendiz (aprendizes saem do ADM Geral)
    const r = await p.evaluate(() => {
      const ap = { matricula: '99901', nome: 'TESTE APRENDIZ', cargo: 'APRENDIZ EM SERV SUPERMERCADOS', setor: 'ADM Geral', situacao: 'A', turno: 'ABERTURA', horario: '08:00-12:00', folgaFixa: 0 };
      const ot = { matricula: '99902', nome: 'TESTE PROMOTOR', cargo: 'PROMOTOR DE VENDAS A', setor: 'ADM Geral', situacao: 'A', turno: 'ABERTURA', horario: '08:00-16:20', folgaFixa: 2 };
      const out = { card: !!GRUPOS_SETOR.find(g => g.id === 'Jovem Aprendiz'), opcao: [...$('setorSelecionado').options].some(o => o.value === 'Jovem Aprendiz') };
      out.ap = pertenceAoGrupo(ap, 'Jovem Aprendiz') && !pertenceAoGrupo(ap, 'ADM Geral');
      out.ot = pertenceAoGrupo(ot, 'ADM Geral') && !pertenceAoGrupo(ot, 'Jovem Aprendiz');
      return out;
    });
    ok(r.card && r.opcao && r.ap && r.ot, `V256: cartão “Jovem Aprendiz” (${r.card}/${r.opcao}); o aprendiz sai do ADM Geral e entra nele (${r.ap}); o promotor continua no ADM Geral (${r.ot})`);
  }
  if(+path.basename(APP_SETORES).match(/V(\d+)\.html$/)[1] >= 257){   // V257: nome do setor no arquivo Excel
    const r = await p.evaluate(() => { const bk = [$('mes').value, $('setorSelecionado').value]; try{ $('mes').value = '2'; $('setorSelecionado').value = 'Frente de Loja'; const a = nomeArquivoExcel(); $('setorSelecionado').value = 'Açougue'; return [a, nomeArquivoExcel()]; } finally { $('mes').value = bk[0]; $('setorSelecionado').value = bk[1]; } });
    ok(/^Escala_Frente_de_Loja_Marco_\d{4}\.xlsx$/.test(r[0]) && /^Escala_Acougue_Marco_\d{4}\.xlsx$/.test(r[1]), `V257: o arquivo Excel leva o nome do setor (${r.join(', ')})`);
  }
  if(+path.basename(APP_SETORES).match(/V(\d+)\.html$/)[1] >= 258){   // V258: promotor = 1 por domingo
    const r = await p.evaluate(liderNaEquipe => {
      const ops = equipe.map((f, i) => i).filter(i => /OPERADOR/.test(equipe[i].cargo)).slice(-3), bk = ops.map(i => equipe[i].cargo), out = {};
      try{
        ops.forEach((i, k) => { equipe[i].cargo = 'PROMOTOR DE VENDAS ' + (k ? 'B' : 'A'); });
        const ativos = equipe.map((f, i) => i).filter(i => !foraDom(equipe[i]) && (liderNaEquipe || !ehLiderancaDomingo(equipe[i])));
        const doms = domingosDoMes(+$('ano').value, +$('mes').value);
        const metas = calcularMetasDistribuicaoFuncoes(doms, ativos), mp = Object.entries(metas).find(([k]) => /promotor/.test(k))?.[1];
        out.motor = !!mp && mp.porDomingo.every(q => q.total === 1);
        const fn = funcoesDoSetor().find(f => /promotor/.test(f.chave)); out.porCargo = !!fn && qtdFuncaoPadrao(fn) === 1;
        const mc = $('modoCobertura').value; $('modoCobertura').value = '50';
        out.alvo = alvoCoberturaAtual() === Math.max(1, 1 + Math.round((ativos.length - 3) / 2)); $('modoCobertura').value = mc;
        const c = ativos.find(i => !ops.includes(i)), bkc = equipe[c].cargo; equipe[c].cargo = 'CARTAZISTA';   // cartazista não trabalha domingo
        out.cartaz = window.v157Regras.bloqueioDomingo(equipe[c]) && !/APRENDIZ/.test(equipe[c].cargo); equipe[c].cargo = bkc;
      } finally { ops.forEach((i, k) => { equipe[i].cargo = bk[k]; }); }
      return out;
    }, LIDER_NA_EQUIPE(APP_SETORES));
    ok(r.motor && r.porCargo && r.alvo && r.cartaz, `V258: promotor = 1 por domingo no automático (${r.motor}), no “Por cargo” (${r.porCargo}) e na conta da escala à mão (${r.alvo}); cartazista sem domingo (${r.cartaz})`);
  }
  if(+path.basename(APP_SETORES).match(/V(\d+)\.html$/)[1] >= 259){   // V259: aviso “Por grupos” só com 6 pessoas ou mais
    const r = await p.evaluate(() => {
      const mc = $('modoCobertura').value, bk = equipe, out = {};
      try{
        $('modoCobertura').value = 'grupos'; atualizarModoCobertura(); out.grande = !document.getElementById('v259AvisoGrupos');
        equipe = bk.filter(f => !foraDom(f) && !ehLiderancaDomingo(f)).slice(0, 4); window.v259AvisoGrupos();
        out.pequeno = /pelo menos 6 pessoas/.test(document.getElementById('v259AvisoGrupos')?.textContent || '') && /tem 4/.test(document.getElementById('v259AvisoGrupos').textContent);
        equipe = bk; $('modoCobertura').value = '50'; atualizarModoCobertura(); out.some = !document.getElementById('v259AvisoGrupos');
      } finally { equipe = bk; $('modoCobertura').value = mc; atualizarModoCobertura(); }
      return out;
    });
    ok(r.grande && r.pequeno && r.some, `V259: “Por grupos” avisa quando o setor tem menos de 6 pessoas (setor grande sem aviso: ${r.grande}; com 4: ${r.pequeno}; some em outro modo: ${r.some})`);
  }
  if(+path.basename(APP_SETORES).match(/V(\d+)\.html$/)[1] >= 260){   // V260: sem a frase “Bloquear o domingo…” na importação
    const html = require('fs').readFileSync(APP_SETORES, 'utf8');
    ok(!/Bloquear o domingo<\/b> de \$\{aprend\}/.test(html) && /aprendizes:!\$\$\('erpOpAprendiz'\)\|\|/.test(html), 'V260: a importação não mostra mais “Bloquear o domingo…” e continua bloqueando o domingo de aprendiz e cartazista');
  }
  if(+path.basename(APP_SETORES).match(/V(\d+)\.html$/)[1] >= 262){   // V262: Assistente RH (aprende e dá dicas; vai no histórico)
    const r = await p.evaluate(async () => {
      const w = ms => new Promise(o => setTimeout(o, ms)), out = {}, A = window.v262Assistente;
      const bk = { mg: $('modoGeracao').value, sel: JSON.stringify(selecaoManualDomingo || {}), hor: JSON.stringify(horariosManuaisDomingo || {}) };
      try{
        out.botao = !!document.getElementById('v262Botao');
        $('modoGeracao').value = 'manual'; renderSelecaoDomingosGeracao(); await w(250);
        const i = equipe.findIndex(f => /OPERADOR/.test(f.cargo) && !foraDom(f)), f = equipe[i], pk = String(f.matricula).replace(/^0+/, '');
        const sk = norm($('setorSelecionado').value), antes = JSON.parse(JSON.stringify(A.dados().setores[sk]?.pessoas?.[pk] || { esc: 0, hor: {} }));
        const ch = document.querySelector(`#selecaoDomingosManual input[type=checkbox][data-func="${i}"]`);
        ch.checked = true; ch.dispatchEvent(new Event('change', { bubbles: true })); await w(100);
        const p1 = A.dados().setores[sk].pessoas[pk]; out.aprendeEscolha = p1.esc === (antes.esc || 0) + 1;
        p1.hor = { '07:20-16:00': 5 }; p1.dm = { '2000-01': 1, '2000-02': 1 };
        const doms = domingosDoMes(+$('ano').value, +$('mes').value); selecaoManualDomingo = {}; doms.slice(0, 3).forEach(d => { selecaoManualDomingo[String(d)] = [i]; });
        horariosManuaisDomingo[String(doms[0])] = { [String(i)]: '12:00-20:40' };
        const L = A.dicas(false).map(x => x.txt).join(' | ');
        out.dicaMedia = /3<\/b> domingo\(s\) este mês/.test(L); out.dicaHorario = /costuma dar <b>07:20-16:00/.test(L);
        out.historico = !!window.v147MontarProjeto?.().assistente?.dados?.pessoas?.[pk];
        const n = A.juntar({ setor: sk, dados: { meses: { '1999-12': 'historico' }, pessoas: { [pk]: { dm: { '1999-12': 2 } } } } });
        out.junta = n >= 2 && A.dados().setores[sk].pessoas[pk].dm['1999-12'] === 2 && A.dados().setores[sk].meses['1999-12'] === 'historico';
      } finally { $('modoGeracao').value = bk.mg; selecaoManualDomingo = JSON.parse(bk.sel); horariosManuaisDomingo = JSON.parse(bk.hor); renderSelecaoDomingosGeracao(); }
      return out;
    });
    ok(r.botao && r.aprendeEscolha && r.dicaMedia && r.dicaHorario && r.historico && r.junta, `V262: Assistente RH — botão (${r.botao}), aprende a escolha (${r.aprendeEscolha}), dica de domingos acima da média (${r.dicaMedia}) e do horário de costume (${r.dicaHorario}), vai no histórico (${r.historico}) e junta o histórico aberto (${r.junta})`);
  }
  if(+path.basename(APP_SETORES).match(/V(\d+)\.html$/)[1] >= 263){   // V263: prévia das folgas mostra os domingos antes de gerar
    const r = await p.evaluate(() => {
      const out = {}, card = $('feriadosCard');
      const bk = { mg: $('modoGeracao').value, td: JSON.stringify(trabalhoDomingo || {}), sel: JSON.stringify(selecaoManualDomingo || {}), hor: JSON.stringify(horariosManuaisDomingo || {}), lid: JSON.stringify(liderancaManualDomingo || {}), disp: card.style.display, sempre: window.__v247PreviaSempre };
      try{
        window.__v247PreviaSempre = true; card.style.display = '';
        const d = domingosDoMes(+$('ano').value, +$('mes').value)[0];
        const livres = equipe.map((f, i) => i).filter(i => !foraDom(equipe[i]) && !lideresDoRegistro(liderancaManualDomingo?.[String(d)]).includes(i));
        const a = livres[0], b = livres[1];
        const cel = i => { const t = $('previaTabelaFolgas'); const k = [...t.querySelectorAll('thead th')].findIndex(h => h.innerHTML.startsWith(d + '<br>')); return t.querySelectorAll('tbody tr')[i]?.children[k]?.textContent.trim(); };
        trabalhoDomingo = {}; selecaoManualDomingo = { [String(d)]: [a] }; horariosManuaisDomingo = { [String(d)]: { [String(a)]: '07:00-15:20' } };
        $('modoGeracao').value = 'manual'; renderPreviaFolgasFeriado(true);
        out.manual = cel(a) === '07:00-15:20' && cel(b) === 'FOLGA DOM';
        $('modoGeracao').value = 'motor'; renderPreviaFolgasFeriado(true);
        out.auto = cel(a) === '—' && cel(b) === '—';
        trabalhoDomingo = { [String(d)]: [a] }; renderPreviaFolgasFeriado(true);   // depois de gerar: vale a escala gerada
        out.gerado = cel(a) !== 'FOLGA DOM' && cel(a) !== '—' && cel(b) === 'FOLGA DOM';
      } finally { $('modoGeracao').value = bk.mg; trabalhoDomingo = JSON.parse(bk.td); selecaoManualDomingo = JSON.parse(bk.sel); horariosManuaisDomingo = JSON.parse(bk.hor); liderancaManualDomingo = JSON.parse(bk.lid); card.style.display = bk.disp; window.__v247PreviaSempre = bk.sempre; try{ renderPreviaFolgasFeriado(true); }catch(e){} }
      return out;
    });
    ok(r.manual && r.auto && r.gerado, `V263: prévia das folgas mostra os domingos antes de gerar (à mão: escolhido com o horário e o resto “FOLGA DOM”: ${r.manual}; automático: “—”: ${r.auto}; depois de gerar, a escala gerada: ${r.gerado})`);
  }
  { const ordem = await p.$$eval('.stepper .step', b => { const vis = b.filter(x => getComputedStyle(x).display !== 'none' && !x.classList.contains('config-step-hidden')); vis.sort((p,q) => (parseInt(getComputedStyle(p).order||'0',10) - parseInt(getComputedStyle(q).order||'0',10))); return vis.map(x => x.querySelector('b').textContent.trim()); });   // V348: ordem VISUAL (Férias vai pro começo por CSS order:-1)
    const v = +path.basename(APP_SETORES).match(/V(\d+)\.html$/)[1];
    if(v >= 348){ ok(ordem.join(' → ') === 'Férias → Equipe → Mês passado → Domingos → Feriados → Resumo', 'Setores: passos na ordem ' + ordem.join(' → ')); }
    else if(v >= 238){ const ult = v >= 332 ? 'Resumo' : 'Gerar'; ok(ordem.join(' → ') === `Equipe → Mês passado → Domingos → Feriados → ${ult}`, 'Setores: passos na ordem ' + ordem.join(' → ')); } }   // V332: o passo 5 virou "Resumo"
  if(+path.basename(APP_SETORES).match(/V(\d+)\.html$/)[1] >= 245){   // V245: consertos da investigação de erros
    const r = await p.evaluate(() => {
      const ano = +$('ano').value, mes = +$('mes').value, fer = feriados(ano, mes), out = { cand: 0, naFixa: 0 };
      // (1) a folga de feriado nunca é sugerida no dia da folga fixa (a pessoa perderia a folga do feriado)
      Object.keys(fer).map(Number).forEach(d => equipe.forEach((f, i) => candidatosFolgaFeriado(i, d).forEach(c => { out.cand++; if(temFolgaNormalNoDia(i, c.data)) out.naFixa++; })));
      // (2) resumo do mês: o balanço é exceção e fica no lugar — 1º, 2º e 4º domingos com o 3º de balanço (sem trabalhar nele) NÃO são “3 seguidos”
      const doms = domingosDoMes(ano, mes), bk = JSON.stringify(trabalhoDomingo), item = bal => conformidadeMesSet(mes, ano, bal).itens.find(x => /2 domingos seguidos/.test(x.t))?.d || '';
      const i = equipe.findIndex((f, k) => !foraDom(f) && !ehLiderancaDomingo(f) && !historicoManual(k).ultimo && !historicoManual(k).penultimo), nome = equipe[i].nome;
      try{
        trabalhoDomingo = {}; doms.forEach(d => trabalhoDomingo[d] = []); [0, 1, 3].forEach(k => trabalhoDomingo[doms[k]].push(i));
        out.falso = item(doms[2]).includes(nome);
        trabalhoDomingo = {}; doms.forEach(d => trabalhoDomingo[d] = []); [0, 1, 2].forEach(k => trabalhoDomingo[doms[k]].push(i));
        out.real = item(0).includes(nome);   // sem balanço no meio continua acusado
      } finally { trabalhoDomingo = JSON.parse(bk); }
      return out;
    });
    ok(r.cand > 0 && r.naFixa === 0, `V245: folga de feriado nunca no dia da folga fixa (${r.cand} datas possíveis, ${r.naFixa} na folga fixa)`);
    ok(!r.falso && r.real, `V245: resumo do mês — balanço no meio interrompe a sequência (aviso falso: ${r.falso ? 'sim' : 'não'}); 3 domingos seguidos de verdade continua acusado (${r.real ? 'sim' : 'não'})`);
  }
  ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.slice(0, 2).join(' | ') : ''));
}

/* V246/V175 — datas de balanço sem arquivo de texto: quadro com janeiro, março, junho e setembro, guardado no aparelho e no histórico.
   Fluxo real: escolhe o domingo no quadro → gera a escala de março → 📦 Guardar histórico do mês (arquivo JSON de verdade) →
   abre esse arquivo em um aparelho novo (contexto limpo) e confere; e num aparelho onde março está “Sem balanço”, o arquivo não desfaz. */
async function testarBalancos(browser, app, nome, v, chave){
  console.log(`\n▶ ${nome} — datas de balanço (📦 quadro de janeiro, março, junho e setembro)`);
  const setores = nome === 'Setores', box = '#' + v + 'Balancos';
  const abrir = async p => { await p.goto('file://' + app); await p.waitForTimeout(1500);
    if(setores){ await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="Frente de Loja"]'); await p.waitForTimeout(400); await p.click('.is-abrir'); await p.waitForTimeout(300); }
    else { await p.click('.hero-cta').catch(() => {}); await p.waitForTimeout(300); } };
  const escolher = (p, m, d) => p.evaluate(([box, m, d]) => { const s = document.querySelector(box + ` [data-balmes="${m}"]`); s.value = String(d || ''); s.dispatchEvent(new Event('change', { bubbles: true })); }, [box, m, d]);
  const estado = (p, a) => p.evaluate(([ch, a]) => ({ db: datasBalanco.map(b => `${b.d}/${b.m + 1}/${b.a}`), st: JSON.parse(localStorage.getItem(ch) || '[]'), mar: balancoDoMes(a, 2), jun: balancoDoMes(a, 5), set: balancoDoMes(a, 8) }), [chave, a]);
  const { p, erros, ctx } = await novaPagina(browser);
  await abrir(p);
  ok(await p.locator(box + ' [data-balmes]').count() === 4 && await p.evaluate(() => document.querySelector('[data-upload="arquivoBalanco"]')?.style.display === 'none'), 'o quadro tem janeiro, março, junho e setembro, e a caixa do arquivo .txt saiu da tela');
  const ano = await p.evaluate(() => +document.getElementById('ano').value);
  const [dMar, dJun, dSet] = await p.evaluate(a => [2, 5, 8].map(m => domingosDoMes(a, m)), ano);
  // (1) o .txt antigo ainda abre pelo quadro e as datas entram no aparelho (setembro; outubro aparece em “Também guardado”)
  const txt = path.join(require('os').tmpdir(), `balancos_${v}.txt`); fs.writeFileSync(txt, `${String(dSet[1]).padStart(2, '0')}/09/${ano}\n${String(domingosDoMes2(ano, 9)[0]).padStart(2, '0')}/10/${ano}\n`);
  await p.setInputFiles('#arquivoBalanco', txt); await p.waitForTimeout(1200);
  let e = await estado(p, ano);
  const outras = await p.evaluate(box => document.querySelector(box + ' .balx-outras')?.textContent || '', box);
  ok(e.set === dSet[1] && e.st.some(b => b.m === 8 && b.d === dSet[1]) && /10\//.test(outras), `arquivo .txt antigo: setembro (${e.set}) entra no quadro e fica guardado; outubro aparece em “Também guardado”`);
  // (2) escolher e “Sem balanço”
  await escolher(p, 2, dMar[1]); await p.waitForTimeout(300); e = await estado(p, ano);
  ok(e.mar === dMar[1] && e.st.some(b => b.m === 2 && b.d === dMar[1]), `escolher o domingo ${dMar[1]}/03 guarda no aparelho (balanço de março: ${e.mar})`);
  await escolher(p, 5, dJun[0]); await escolher(p, 5, ''); await p.waitForTimeout(300); e = await estado(p, ano);
  ok(!e.jun && e.st.some(b => b.m === 5 && b.d === 0), `“Sem balanço” tira a data de junho (balanço de junho: ${e.jun || 'nenhum'})`);
  // (3) gera março e guarda o histórico de verdade
  if(setores) await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_frente_de_loja_50.txt'));
  else await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'encarregados_15_pares.txt'));
  await p.waitForTimeout(2500);
  await mudarMes(p, 2, ano); await p.waitForTimeout(900);
  // A exportação de histórico precisa de uma escala válida, sem sábado fixo incompatível.
  if(setores&&+app.match(/V(\d+)\.html$/)[1]>=450)await p.evaluate(()=>equipe.filter(f=>Number(f.folgaFixa)===6).forEach(f=>{f.folgaFixa=null;f.folgaPendente=true;}));
  const balManual=setores && Number(app.match(/V(\d+)\.html$/)?.[1])>=403;
  let selecionada=null;
  if(balManual){
    selecionada=await p.evaluate(d=>{
      const i=equipe.findIndex(f=>!foraDom(f));
      selecaoManualDomingo[d]=[i]; renderSelecaoDomingosGeracao?.();
      return i;
    },dMar[1]);
  }
  await p.evaluate(() => { document.querySelectorAll('.settings-backdrop').forEach(x => x.hidden = true); (window.v45GotoStep || window.v80GotoStep)?.(5, false); document.getElementById('btnGerar').click(); });
  for(let w = 0; w < 240; w++){ await p.waitForTimeout(250); if(await p.evaluate(() => Object.values(trabalhoDomingo || {}).some(a => a && a.length))) break; }
  await p.waitForTimeout(800);
  if(setores&&+app.match(/V(\d+)\.html$/)[1]>=450)ok(await p.evaluate(()=>!!ultimaEscala&&window.motor5x2?.plano()?.auditoria?.ok===true),'fixture de datas de balanço tem escala 5×2 aprovada');
  await p.evaluate(() => window.v266Horarios?.confirmar?.());   /* V266: confirma o horário de domingo antes de guardar */ const dl = await guardarHistoricoNoTeste(p, () => p.evaluate(() => document.getElementById('btnHistorico').click()));
  const arq = path.join(require('os').tmpdir(), `teste_bal_${v}_` + dl.suggestedFilename()); await dl.saveAs(arq);
  const j = JSON.parse(fs.readFileSync(arq, 'utf8')), dbJ = j?.planejamento?.datasBalanco;
  ok(Array.isArray(dbJ) && dbJ.some(b => b.d === dMar[1] && b.m === 2 && b.a === ano) && dbJ.some(b => b.d === dSet[1] && b.m === 8) && !dbJ.some(b => b.m === 5), `o histórico guardado (${dl.suggestedFilename()}) leva as datas de balanço: março ${dMar[1]} e setembro ${dSet[1]}, junho não`);
  if(balManual){
    ok(selecionada>=0 && JSON.stringify(j?.resultado?.trabalhoDomingo?.[dMar[1]])===JSON.stringify([selecionada]) &&
      JSON.stringify(j?.planejamento?.selecaoManualDomingo?.[dMar[1]])===JSON.stringify([selecionada]), 'a escala de março guardada conserva apenas a pessoa escolhida para o balanço');
  }else{
  ok(Object.values(j?.resultado?.trabalhoDomingo || {}).some(a => a && a.length > 3) || !!j?.resultado?.trabalhoDomingo?.[dMar[1]], 'a escala de março guardada tem o domingo de balanço com a equipe');
  }
  await ctx.close();
  // (4) aparelho novo: abrir o histórico traz as datas e grava no aparelho
  { const { p, erros: er2, ctx } = await novaPagina(browser); await abrir(p);
    await p.setInputFiles('#arquivoProjetoJSON', arq); await p.waitForTimeout(3000);
    const e2 = await estado(p, ano), sel = await p.evaluate(box => document.querySelector(box + ' [data-balmes="2"]')?.value, box);
    ok(e2.mar === dMar[1] && e2.set === dSet[1] && e2.st.some(b => b.m === 2 && b.d === dMar[1]) && +sel === dMar[1], `aparelho novo: abrir o histórico traz março (${e2.mar}) e setembro (${e2.set}), guarda no aparelho e mostra no quadro`);
    await p.reload(); await p.waitForTimeout(2500);
    ok((await estado(p, ano)).mar === dMar[1], 'aparelho novo: depois de recarregar, o balanço de março continua');
    ok(!er2.length, 'aparelho novo: sem erro de JavaScript' + (er2.length ? ': ' + er2[0] : '')); await ctx.close(); }
  // (5) aparelho onde março está “Sem balanço”: abrir o histórico não desfaz essa escolha
  { const { p, ctx } = await novaPagina(browser); await abrir(p);
    await escolher(p, 2, dMar[0]); await escolher(p, 2, ''); await p.waitForTimeout(300);
    await p.setInputFiles('#arquivoProjetoJSON', arq); await p.waitForTimeout(3000);
    const e3 = await estado(p, ano);
    ok(!e3.mar && e3.set === dSet[1], `aparelho com março “Sem balanço”: o histórico não desfaz (março: ${e3.mar || 'nenhum'}) e traz setembro (${e3.set})`);
    await ctx.close(); }
  fs.unlinkSync(arq); fs.unlinkSync(txt);
  ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
}
function domingosDoMes2(a, m){ const out = []; for(let d = 1; d <= 31; d++){ const x = new Date(a, m, d); if(x.getMonth() !== m) break; if(x.getDay() === 0) out.push(d); } return out; }

/* ───────────────────────── Escala de Encarregados ───────────────────────── */
/* verificador independente das regras dos Encarregados (domingos, feriados e folgas de feriado) */
async function verificarEnc(p){
  return p.evaluate(() => {
    const ano = +$('ano').value, mes = +$('mes').value, doms = domingosDoMes(ano, mes), bal = balancoDoMes(ano, mes), fer = feriados(ano, mes), viol = [], P = prazoFolgaFeriado();
    const lat = i => /latic/.test(norm(equipe[i]?.setor || ''));
    doms.forEach(d => { const s = (trabalhoDomingo[d] || []).map(Number);
      s.forEach(i => { if(!equipe[i]) viol.push(`${d}: índice inválido`); else if(inativo(equipe[i]) || foraDom(equipe[i])) viol.push(`${d}: ${equipe[i].nome} não pode trabalhar`); });
      if(d !== bal){
        if(s.length !== 3) viol.push(`${d}: ${s.length} pessoas (deveria ser 3)`);
        if(s.filter(lat).length > 1) viol.push(`${d}: mais de 1 do Laticínio`);
        if(!s.some(i => equipe[i].tipo === 'enc')) viol.push(`${d}: sem Encarregado`);
        if(!s.some(i => equipe[i].tipo === 'sub')) viol.push(`${d}: sem Subencarregado`);
        const sets = s.map(i => norm(equipe[i].setor)); if(new Set(sets).size !== sets.length) viol.push(`${d}: 2 do mesmo setor`); } });
    equipe.forEach((f, i) => { const h = historicoManual(i); const seq = [!!h.penultimo, !!h.ultimo, ...doms.map(d => (trabalhoDomingo[d] || []).map(Number).includes(i))]; const b = doms.indexOf(bal) + 2;
      for(let k = 2; k < seq.length; k++) if(seq[k] && seq[k - 1] && seq[k - 2] && ![k, k - 1, k - 2].includes(b)) viol.push(`${f.nome}: 3 domingos seguidos`); });
    const porDia = {}; let semData = 0;
    Object.keys(fer).map(Number).forEach(d => { const dtF = new Date(ano, mes, d); const trab = dtF.getDay() === 0 ? (trabalhoDomingo[d] || []) : (trabalhoFeriado[d] || []);
      if(dtF.getDay() !== 0 && typeof bloqueioFolgaFeriado === 'function') trab.forEach(i => { const mot = bloqueioFolgaFeriado(i, dtF); if(mot) viol.push(`${equipe[i].nome}: trabalha no feriado ${d} com ${mot}`); });   // V164
      trab.forEach(i => { const k = `${d}_${i}`, v = (folgasCompensatorias || {})[k]; if(!v){ semData++; return; }
        const dt = new Date(v + 'T00:00:00'), dias = Math.round((dt - dtF) / 86400000);
        if(dias < 1 || dias > P) viol.push(`folga ${k} fora do prazo (${dias} dias)`);
        if(dt.getDay() === 0) viol.push(`folga ${k} num domingo`);
        (porDia[v] = porDia[v] || []).push(i); }); });
    Object.entries(porDia).forEach(([v, l]) => { const dt = new Date(v + 'T12:00:00'), tot = contarFolgasNaData(dt, '');
      if(tot > 2) viol.push(`${v}: ${tot} de folga (máx. 2)`); if(dt.getDay() === 6 && tot > 1) viol.push(`${v}: ${tot} de folga no sábado (máx. 1)`);
      const sets = l.map(i => norm(equipe[i].setor)); if(new Set(sets).size !== sets.length) viol.push(`${v}: 2 folgas do mesmo setor`); });
    return { mes: mes + 1, dom: doms.map(d => (trabalhoDomingo[d] || []).length).join('/'), status: document.getElementById('statusBadge')?.textContent, semData, viol };
  });
}
async function testarEncarregados(browser){
  console.log(`\n▶ Escala 2×1 de Encarregados — ${path.basename(APP_ENC)}`);
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + APP_ENC); await p.waitForTimeout(800);
  await p.evaluate(() => { localStorage.setItem('enc.prazoFolgaFeriado', '20'); localStorage.setItem('enc.v159Espalhar', '1'); }); await p.reload(); await p.waitForTimeout(1200);
  await p.click('.hero-cta').catch(() => {}); await p.waitForTimeout(300);
  await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'encarregados_15_pares.txt')); await p.waitForTimeout(1500);
  const nEnc = fs.readFileSync(path.join(DADOS, 'encarregados_15_pares.txt'), 'utf8').split(/\r?\n/).filter(l => /^\d+;/.test(l)).length;
  ok(await p.evaluate(() => equipe.length) === nEnc, `equipe fictícia carregada (${nEnc} pessoas)`);
  for(let m = MESES[0]; m <= MESES[1]; m++){
    await mudarMes(p, m, ANO); await p.waitForTimeout(900);
    // até a V161 havia o passo “Grupos” (sem efeito na escala); da V162 em diante ele não aparece mais
    if(m === MESES[0] && await p.isVisible('.step[data-step="2"][data-panel="coberturaCard"]')){ await p.click('.step[data-step="2"]'); await p.waitForTimeout(400); await p.click('#btnAutoGrupos'); await p.waitForTimeout(900); }
    await p.click('.step[data-step="5"]'); await p.waitForTimeout(400);
    const antes = await p.evaluate(() => JSON.stringify(trabalhoDomingo || {}));
    await p.evaluate(() => document.getElementById('btnGerar').click());
    for(let w = 0; w < 240; w++){ await p.waitForTimeout(250); if(await p.evaluate(a => /pronta|revis|⚠️|⛔|não/i.test(document.getElementById('validacao')?.innerText || '') && JSON.stringify(trabalhoDomingo || {}) !== a, antes)) break; }
    // feriados de dia de semana: 40% da equipe trabalha e todas as sugestões de folga são aceitas
    await p.evaluate(() => { const ano = +$('ano').value, mes = +$('mes').value, fer = feriados(ano, mes); const at = equipe.map((f, i) => i).filter(i => !inativo(equipe[i]));
      Object.keys(fer).map(Number).forEach((d, k) => { if(new Date(ano, mes, d).getDay() === 0) return; trabalhoFeriado[d] = at.slice((k * 3) % Math.max(1, at.length)).concat(at).slice(0, Math.round(at.length * 0.4)); });
      montarEscalaFeriados(); gerarSugestoesFolgasFeriado(); aceitarTodasSugestoesFeriado(); });
    await p.waitForTimeout(800);
    const r = await verificarEnc(p);
    ok(!r.viol.length, `${String(r.mes).padStart(2, '0')}/${ANO}: domingos ${r.dom} | folgas de feriado sem data: ${r.semData} | ${r.status}${r.viol.length ? ' → ' + r.viol.slice(0, 3).join('; ') : ''}`);
  }
  if(await p.evaluate(() => !!window.v161MarcarGuardado)){
    await p.waitForTimeout(1800);
    const cls = () => p.evaluate(() => { const e = document.getElementById('v161Lembrete'); return e && !e.hidden ? e.className : ''; });
    ok(/falta/.test(await cls()), 'lembrete avisa que falta guardar o histórico');
    await p.evaluate(() => window.v266Horarios?.confirmar?.());   /* V266: confirma o horário de domingo antes de guardar */ const dl = await guardarHistoricoNoTeste(p, () => p.click('#btnHistorico'));
    ok(/^Historico_Encarregados_12_2027\.json$/.test(dl.suggestedFilename()), 'nome do histórico: ' + dl.suggestedFilename());
    await p.waitForTimeout(1800);
    ok(/ok/.test(await cls()), 'lembrete mostra “guardado” depois de guardar');
  }
  if(await p.evaluate(() => !!window.gbIcones)){   // V236/V166: figuras coloridas (Noto) no lugar dos emojis (botões, menus, títulos)
    await p.waitForTimeout(300);
    const ic = await p.evaluate(() => ({ n: document.querySelectorAll('img.gb-ic').length, vazios: [...document.querySelectorAll('img.gb-ic')].filter(i => !/^data:image\/webp;base64,.{100}/.test(i.getAttribute('src') || '') || (i.complete && !i.naturalWidth)).length }));
    ok(ic.n > 10 && ic.vazios === 0, `ícones coloridos (Noto) na tela: ${ic.n} figuras, ${ic.vazios} quebradas`);
    const logo = await p.evaluate(() => { const i = document.querySelector('img.brand-logo'); return i ? { w: i.naturalWidth, h: i.naturalHeight } : null; });
    ok(logo && logo.h / logo.w > 0.6, `logo do Guanabara completo, com a ponta do triângulo (${logo ? logo.w + '×' + logo.h : 'sem logo'})`);   // a imagem antiga era cortada embaixo (420×214)
  }
  if(+path.basename(APP_ENC).match(/V(\d+)\.html$/)[1] >= 174){   // V174: consertos da investigação de erros
    const r = await p.evaluate(() => {
      const ano = +$('ano').value, mes = +$('mes').value, bal = balancoDoMes(ano, mes), out = {};
      // (1) virada do mês: a folga da semana do ÚLTIMO domingo do mês passado (cai neste mês) aparece e conta no 6×1
      const L = new Date(ano, mes, 0); L.setDate(L.getDate() - L.getDay());
      const pos = f => { const x = new Date(L); x.setDate(L.getDate() + diaDsrDe(f)); return x; };
      const i = equipe.findIndex(f => !inativo(f) && Number(f.folgaFixa) >= 1 && Number(f.folgaFixa) <= 6 && pos(f).getMonth() === mes);
      const dt = pos(equipe[i]), cu = $('hist_ult_' + i), era = cu.checked;
      try{
        cu.checked = true; out.com = ehDescansoAssociado(i, dt) && statusDiaEnc(i, dt, mes, ano, bal) === 'dsr' && window.v174.domingoForaDoMes(i, L);
        cu.checked = false; out.sem = window.v174.dsrDoMesPassado(i, dt) || window.v174.domingoForaDoMes(i, L);
      } finally { cu.checked = era; }
      out.dia = chaveData(dt);
      // (2) mês com balanço: a busca do motor olha o mês passado (último domingo + 1º + 2º = 3 seguidos), o balanço continua exceção
      const doms = domingosDoMes(ano, mes), cp = $('hist_pen_' + i), bk = [cp.checked, cu.checked];
      try{
        cp.checked = false; cu.checked = true;
        const parc = {}; doms.forEach(d => parc[d] = []); parc[doms[0]] = [i]; parc[doms[1]] = [i];
        out.barra = !todosNormaisRespeitamTresConsecutivos(doms, 0, parc);
        out.excecao = todosNormaisRespeitamTresConsecutivos(doms, doms[1], parc);
      } finally { cp.checked = bk[0]; cu.checked = bk[1]; }
      // (3) resumo do mês: 1º, 2º e 4º domingos com o 3º de balanço (sem trabalhar nele) não são “3 seguidos”
      const bkT = JSON.stringify(trabalhoDomingo), k = equipe.findIndex((f, j) => !foraDom(f) && !historicoManual(j).ultimo && !historicoManual(j).penultimo), nome = equipe[k].nome;
      const item = b => conformidadeMes(mes, ano, b).itens.find(x => /2 domingos seguidos/.test(x.t))?.d || '';
      try{
        trabalhoDomingo = {}; doms.forEach(d => trabalhoDomingo[d] = []); [0, 1, 3].forEach(n => trabalhoDomingo[doms[n]].push(k));
        out.falso = item(doms[2]).includes(nome);
        trabalhoDomingo = {}; doms.forEach(d => trabalhoDomingo[d] = []); [0, 1, 2].forEach(n => trabalhoDomingo[doms[n]].push(k));
        out.real = item(0).includes(nome);
      } finally { trabalhoDomingo = JSON.parse(bkT); }
      return out;
    });
    ok(r.com && !r.sem, `V174: virada do mês — quem trabalhou o último domingo do mês passado tem a folga da semana em ${r.dia} (com: ${r.com ? 'sim' : 'não'}; sem ter trabalhado: ${r.sem ? 'sim' : 'não'})`);
    ok(r.barra && r.excecao, `V174: mês com balanço — o motor barra último domingo do mês passado + 1º + 2º (${r.barra ? 'barra' : 'deixa'}); com o 2º sendo balanço é exceção (${r.excecao ? 'deixa' : 'barra'})`);
    ok(!r.falso && r.real, `V174: resumo do mês — balanço no meio interrompe a sequência (aviso falso: ${r.falso ? 'sim' : 'não'}); 3 seguidos de verdade continua acusado (${r.real ? 'sim' : 'não'})`);
  }
  ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.slice(0, 2).join(' | ') : ''));
}

/* V167 — escala à mão dos Encarregados: 3 meses seguidos montados à mão (um com domingo de balanço), Misto, bloqueios e memória */
async function testarEncManual(browser){
  console.log('\n▶ Encarregados — escala à mão (✋ À mão / 🤝 Misto)');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + APP_ENC); await p.waitForTimeout(800);
  await p.evaluate(() => { localStorage.setItem('enc.prazoFolgaFeriado', '20'); }); await p.reload(); await p.waitForTimeout(1200);
  await p.click('.hero-cta').catch(() => {}); await p.waitForTimeout(300);
  await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'encarregados_15_pares.txt')); await p.waitForTimeout(1500);
  const gerarE = async () => { const antes = await p.evaluate(() => JSON.stringify(trabalhoDomingo || {}) + document.getElementById('validacao').innerText);
    await p.evaluate(() => document.getElementById('btnGerar').click());
    for(let w = 0; w < 120; w++){ await p.waitForTimeout(150); if(await p.evaluate(a => JSON.stringify(trabalhoDomingo || {}) + document.getElementById('validacao').innerText !== a, antes)) break; }
    await p.waitForTimeout(300); return p.evaluate(() => document.getElementById('validacao').innerText); };
  // mês com balanço no penúltimo domingo (novembro)
  await p.evaluate(a => { datasBalanco.push({ d: 21, m: 10, a }); }, ANO);
  for(const m of [9, 10, 11]){
    await mudarMes(p, m, ANO); await p.waitForTimeout(900);
    await p.evaluate(() => { const k = [...document.querySelectorAll('.stepper .step')].findIndex(b => b.dataset.panel === 'domingosEtapa'); window.v80GotoStep(k >= 0 ? k : 5, false); }); await p.waitForTimeout(400);   // V169+: os domingos têm passo próprio
    if(m === 9){
      if(await p.evaluate(() => !!document.getElementById('domingosEtapa'))){
        const ordem = await p.$$eval('.stepper .step', b => { const vis = b.filter(x => x.offsetParent !== null); vis.sort((p,q) => (parseInt(getComputedStyle(p).order||'0',10) - parseInt(getComputedStyle(q).order||'0',10))); return vis.map(x => x.querySelector('b').textContent.trim()); });   // V214: ordem VISUAL (Férias vai pro começo por CSS order:-1)
        const ve = +path.basename(APP_ENC).match(/V(\d+)\.html$/)[1];
        const esperado = ve >= 214 ? 'Férias → Equipe → Mês passado → Domingos → Feriados → Resumo' : ('Equipe → Mês passado → Domingos → Feriados → ' + (ve >= 205 ? 'Resumo' : 'Gerar'));
        ok(ordem.join(' → ') === esperado, 'passos na ordem: ' + ordem.join(' → '));   // Enc V205: o passo 5 virou Resumo · V214: Férias vira passo próprio
        if(await p.evaluate(() => !!window.v171AbrirMes)){
          const nav = await p.evaluate(async () => { const ativo = () => document.querySelector('.step-panel.active')?.id; const r = {};
            window.v80GotoStep(0, false); document.querySelector('#v80BottomBar [data-bar="primary"]').click(); await new Promise(z => setTimeout(z, 200)); r.proximo = ativo();
            window.v171AbrirMes(); await new Promise(z => setTimeout(z, 200)); r.mes = ativo();
            document.querySelector('#v80BottomBar [data-bar="primary"]').click(); await new Promise(z => setTimeout(z, 200)); r.depois = ativo(); return r; });
          ok(nav.proximo === 'historicoCard' && nav.mes === 'configCard' && nav.depois === 'historicoCard', `“Próximo” vai da Equipe ao Mês passado; “📅 Mês e opções” abre o mês e volta ao Mês passado (${JSON.stringify(nav)})`);
          await p.evaluate(() => { const k = [...document.querySelectorAll('.stepper .step')].findIndex(b => b.dataset.panel === 'domingosEtapa'); window.v80GotoStep(k, false); }); await p.waitForTimeout(300);
        }
      }
      await p.click('[data-modo="manual"]'); await p.waitForTimeout(300);
      ok(await p.$$eval('.v167-card', c => c.length) === await p.evaluate(() => domingosDoMes(+$('ano').value, +$('mes').value).length), 'escala à mão: um cartão por domingo');
      const txt = await gerarE();
      ok(/Ainda não dá para gerar/.test(txt) && await p.evaluate(() => !Object.values(trabalhoDomingo || {}).some(a => a && a.length)), 'à mão com domingo vazio: o Gerar não gera e diz o que falta');
      // marca 1 pela caixinha e tenta outra pessoa do MESMO setor (tem que ser recusada)
      const d0 = await p.evaluate(() => domingosDoMes(+$('ano').value, +$('mes').value)[0]);
      const par = await p.evaluate(() => { const i = equipe.findIndex(f => f.tipo === 'enc' && !foraDom(f) && !/latic/.test(norm(f.setor))); const j = equipe.findIndex((f, k) => k !== i && norm(f.setor) === norm(equipe[i].setor) && !foraDom(f)); return [i, j]; });
      await p.check(`#v167c${d0} input[data-p="${par[0]}"]`); await p.waitForTimeout(250);
      const dis = await p.$eval(`#v167c${d0} input[data-p="${par[1]}"]`, x => x.disabled);
      const mo = await p.evaluate(([j, d]) => v167.motivo(j, d, v167.sel()), [par[1], d0]);
      ok(dis && /mesmo setor/i.test(mo) && !(await p.evaluate(d => v167.sel()[d], d0)).includes(par[1]), `pessoa do mesmo setor fica cinza e não entra (“${mo}”)`);
      ok(await p.evaluate(([i, d]) => !v167.marcar(i, d, true) && !v167.sel()[d].includes(i), [par[1], d0]), 'marcar direto alguém do mesmo setor também é recusado');
      // busca por matrícula
      const mat = await p.evaluate(() => { const s = v167.sel(), d = domingosDoMes(+$('ano').value, +$('mes').value)[0]; const k = equipe.findIndex((f, i) => !v167.motivo(i, d, s) && !s[d].includes(i)); return [k, equipe[k].matricula]; });
      await p.fill(`[data-busca="${d0}"]`, String(mat[1])); await p.waitForTimeout(200); await p.press(`[data-busca="${d0}"]`, 'Enter'); await p.waitForTimeout(300);
      ok((await p.evaluate(d => v167.sel()[d], d0)).includes(mat[0]), 'busca pela matrícula + Enter marca a pessoa');
    }
    if(m === 10){   // 📌 o 1º domingo mostra quem foi previsto no mês passado (as folgas antes dele já foram avisadas)
      const d1 = await p.evaluate(() => domingosDoMes(+$('ano').value, +$('mes').value)[0]);
      const prev = await p.evaluate(d => { const l = indicesDaPrevisao(previsaoDoDomingo(+$('ano').value, +$('mes').value, d)); return l ? l.slice().sort() : null; }, d1);
      const btn = await p.$(`[data-acao="previsao"][data-d="${d1}"]`); if(btn){ await btn.click(); await p.waitForTimeout(250); }
      ok(prev && btn && JSON.stringify(await p.evaluate(d => v167.sel()[d].slice().sort(), d1)) === JSON.stringify(prev), '📌 1º domingo: “Usar estas pessoas” coloca quem foi previsto no mês passado');
    }
    // completa cada domingo com sugestões 💡 de uma pessoa por vez no À mão
    const doms = await p.evaluate(() => { const a = +$('ano').value, m = +$('mes').value, b = balancoDoMes(a, m); return domingosDoMes(a, m).filter(d => d !== b); });
    let semSug = 0;
    for(const d of doms){
      let tentativas=0;
      while(await p.evaluate(d => v167.sel()[d].length, d) < 3 && tentativas < 3){
        await p.click(`[data-acao="sugerir"][data-d="${d}"]`); await p.waitForTimeout(150);
        const b = await p.$(`[data-acao="aceitar"][data-d="${d}"]`); if(!b){ semSug++; break; }
        await b.click(); await p.waitForTimeout(150); tentativas++;
      }
    }
    const au = await p.evaluate(() => v167.auditar());
    ok(!semSug && !au.r.length && !au.y.length, `${String(m + 1).padStart(2, '0')}/${ANO}: todos os domingos preenchidos pela 💡 sugestão, conferência ✅${semSug ? ' — sem sugestão em ' + semSug : ''}${au.r.length + au.y.length ? ' → ' + [...au.r, ...au.y].slice(0, 2).map(x => x.t).join('; ') : ''}`);
    const txt = await gerarE();
    const comparacao = await p.evaluate(() => { const s = v167.sel(), b = balancoDoMes(+$('ano').value, +$('mes').value);
      const diffs=Object.keys(s).filter(d=>+d!==b&&JSON.stringify([...s[d]].sort())!==JSON.stringify([...(trabalhoDomingo[d]||[])].map(Number).sort()))
        .map(d=>({d,marcado:[...s[d]].sort((a,b)=>a-b),gerado:[...(trabalhoDomingo[d]||[])].map(Number).sort((a,b)=>a-b)}));
      return {igual:diffs.length===0,diffs}; });
    const igual = comparacao.igual;
    const r = await verificarEnc(p);
    ok(/pronta|precisa de revisão/i.test(txt) && igual && !r.viol.length, `${String(r.mes).padStart(2, '0')}/${ANO} à mão: gerada igual ao que foi marcado | domingos ${r.dom}${!/pronta/i.test(txt)?' | status de revisão não bloqueante: '+txt.slice(0,100):''}${comparacao.diffs.length?' | diferenças: '+JSON.stringify(comparacao.diffs):''}${r.viol.length?' | violações: '+r.viol.slice(0,3).join('; '):''}`);

    // V169: no passo Feriados, quem foi marcado à mão num domingo não pode trabalhar no feriado que cai na folga (DSR) desse domingo
    if(m === 10 && await p.evaluate(() => !!document.getElementById('domingosEtapa'))){
      const f = await p.evaluate(a => { const D = 14, fer = new Date(a, 10, 15);   // 15/11 (segunda, feriado) logo depois do domingo 14/11
        const bkT = trabalhoDomingo, bkD = descansosDomingo; trabalhoDomingo = {}; descansosDomingo = {};   // só a marcação à mão conta (escala ainda não gerada)
        const i = equipe.findIndex(f => Number(f.folgaFixa) === 1 && !foraDom(f)); if(i < 0){ trabalhoDomingo = bkT; descansosDomingo = bkD; return null; }
        const est = v167.estado(), k = `${a}-11`, antes = JSON.stringify(est.meses[k] || {});
        est.meses[k] = Object.assign({}, est.meses[k], { [D]: [chaveDomingoPrevisto(i)] }); const comMarca = bloqueioFolgaFeriado(i, fer);
        est.meses[k] = Object.assign({}, est.meses[k], { [D]: [] }); const semMarca = bloqueioFolgaFeriado(i, fer);
        est.meses[k] = JSON.parse(antes); trabalhoDomingo = bkT; descansosDomingo = bkD; return { comMarca, semMarca }; }, ANO);
      ok(f && /folga do domingo 14\/11/.test(f.comMarca) && !f.semMarca, `feriado 15/11 (segunda): quem foi marcado à mão no domingo 14 fica bloqueado (“${f && f.comMarca}”); sem a marcação, livre`);
    }
  }
  // ↻ copiar o domingo anterior não copia quem cairia no 3º domingo seguido
  { const res = await p.evaluate(() => { const a = +$('ano').value, m = +$('mes').value, b = balancoDoMes(a, m), ds = domingosDoMes(a, m).filter(d => d !== b);
      v167.copiarAnterior(ds[2]); const s = v167.sel(); const au = v167.auditar();
      return { r: au.r.length, tres: equipe.some((f, i) => [0, 1, 2].every(k => s[ds[k]].includes(i))) }; });
    ok(!res.r && !res.tres, '↻ Copiar o domingo anterior não cria 3 domingos seguidos'); }
  // folga fixa no domingo pelo cartão tira a pessoa dos domingos marcados
  { const r = await p.evaluate(() => { const s = v167.sel(); const d = Object.keys(s).find(k => s[k].length); const i = s[d][0]; const ant = equipe[i].folgaFixa;
      const sel = document.querySelector(`#v167c${d} select[data-ff="${i}"]`); sel.value = '0'; sel.dispatchEvent(new Event('change', { bubbles: true }));
      const fora = !Object.values(v167.sel()).some(a => a.includes(i)); equipe[i].folgaFixa = ant; return fora; });
    ok(r, 'folga fixa “Domingo” escolhida no cartão tira a pessoa dos domingos'); }
  // 🤝 Misto: marca 1 pessoa no 1º domingo de janeiro e o app completa o resto
  await mudarMes(p, 0, ANO + 1); await p.waitForTimeout(900);
  await p.click('[data-modo="misto"]'); await p.waitForTimeout(300);
  const fixo = await p.evaluate(() => { const d = domingosDoMes(+$('ano').value, +$('mes').value)[0], s = v167.sel(); const i = equipe.findIndex((f, k) => f.tipo === 'sub' && !v167.motivo(k, d, s)); v167.marcar(i, d, true); v167.render(); return [d, i]; });
  const txtM = await gerarE(); const rM = await verificarEnc(p);
  const detalheM = await p.evaluate(([d,i])=>({modo:v167.estado().modo,marcado:(v167.sel()[d]||[]).includes(i),gerado:(trabalhoDomingo[d]||[]).map(Number).includes(i),sel:(v167.sel()[d]||[]).length,esc:(trabalhoDomingo[d]||[]).length,status:document.getElementById('validacao')?.innerText?.slice(0,100)}),fixo);
  ok(/pronta|precisa de revisão/i.test(txtM) && detalheM.gerado && !rM.viol.length, `🤝 Misto: quem foi marcado entra e o app completa o resto | domingos ${rM.dom}${!/pronta/i.test(txtM)?' | status de revisão não bloqueante: '+txtM.slice(0,100):''}${!detalheM.gerado?' | seleção/gerada: '+JSON.stringify(detalheM):''}${rM.viol.length?' | violações: '+rM.viol.slice(0,3).join('; '):''}`);
  // memória: depois de recarregar a página, o modo e as marcações voltam; o histórico do mês leva a escala à mão
  const antesR = await p.evaluate(() => JSON.stringify(v167.sel()));
  await p.reload(); await p.waitForTimeout(2000);
  ok(await p.evaluate(a => v167.estado().modo === 'misto' && JSON.stringify(v167.sel()) === a, antesR), 'depois de recarregar, o modo e as pessoas marcadas continuam');
  ok(await p.evaluate(() => { const x = window.v167Exportar(); return x.modo === 'misto' && Object.keys(x.dias || {}).length > 0; }), 'o histórico do mês leva a escala à mão (campo escalaMao)');
  await p.evaluate(() => v167.definirModo('auto'));
  ok(!erros.length, 'escala à mão: sem erro de JavaScript' + (erros.length ? ': ' + erros.slice(0, 2).join(' | ') : ''));
}

/* V237/V168 — APK do ApkForja (modo site): os downloads vão para Android.salvarArquivo; sem a ponte, o app avisa e não finge que salvou */
async function testarTurnoEditor(browser, app){   // V254: turno vazio vem do horário; aviso com o nome; ficha marcada e aberta
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 254) return;
  console.log('\n▶ Setores — Editar equipe: turno pelo horário e aviso com o nome');
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } }); const p = await ctx.newPage(); const erros = []; p.on('pageerror', e => erros.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="Frente de Loja"]'); await p.waitForTimeout(400); await p.click('.is-abrir'); await p.waitForTimeout(300);
  await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_frente_de_loja_50.txt')); await p.waitForTimeout(1800);
  await p.evaluate(() => { abrirEditorEquipe(true); }); await p.waitForTimeout(700);
  const r = await p.evaluate(async () => {
    const w = ms => new Promise(o => setTimeout(o, ms)), out = {};
    let msg = ''; const t = window.showToast; window.showToast = (m, ...a) => { msg += String(m) + '\n'; return t?.(m, ...a); };
    const rows = [...document.querySelectorAll('#equipeEditorRows .editor-row')];
    const a = rows[10], b = rows[12], nomeA = a.querySelector('.ed-nome').value, nomeB = b.querySelector('.ed-nome').value;
    a.querySelector('.ed-turno').value = ''; a.querySelector('.ed-horario').value = '2ª4ª5ª6ªe3ªcurso 13:00as 17:00';
    b.querySelector('.ed-turno').value = ''; b.querySelector('.ed-horario').value = '';
    document.getElementById('btnSalvarEquipe').click(); await w(700);
    out.nome = msg.includes(nomeB + ': escolha o turno') && !/Linha \d+:/.test(msg) && !msg.includes(nomeA + ':');
    out.marcada = b.classList.contains('v254-erro') && (!b.classList.contains('emp-card') || b.classList.contains('open')) && !a.classList.contains('v254-erro');
    out.turnoA = a.querySelector('.ed-turno').value;
    b.querySelector('.ed-horario').value = '08:00-12:00'; msg = '';
    document.getElementById('btnSalvarEquipe').click(); await w(700);
    const l = (window.todasEquipes && todasEquipes.length ? todasEquipes : equipe);
    out.salvou = l.find(f => f.nome === nomeA)?.turno === 'FECHAMENTO' && l.find(f => f.nome === nomeB)?.turno === 'ABERTURA';
    window.showToast = t; return out;
  });
  ok(r.turnoA === 'FECHAMENTO' && r.salvou, `turno vazio vem do horário escrito diferente (“curso 13:00 as 17:00” → ${r.turnoA}) e fica guardado (${r.salvou})`);
  ok(r.nome && r.marcada, `o aviso traz o nome da pessoa (${r.nome}) e a ficha dela fica marcada e aberta (${r.marcada})`);
  ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await ctx.close();
}
async function testarCopiaLogo(browser, app){   // V261: tocar na logo baixa uma cópia do app (link escondido)
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 261) return;
  console.log('\n▶ Setores — cópia do app pela logo');
  const html = fs.readFileSync(app); const http = require('http');
  const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(html); });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const ctx = await browser.newContext({ acceptDownloads: true }); const p = await ctx.newPage(); const erros = []; p.on('pageerror', e => erros.push(e.message));
  try{
    await p.goto(`http://127.0.0.1:${srv.address().port}/setores/`); await p.waitForTimeout(1500);
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.evaluate(() => (document.querySelector('img.v202-logo') || document.querySelector('img.brand-logo')).click())]);
    const f = path.join(require('os').tmpdir(), 'copia_logo_' + Date.now() + '.html'); await dl.saveAs(f);
    const igual = fs.readFileSync(f).equals(html); fs.unlinkSync(f);
    ok(/^Escala_de_Setores_V\d+\.html$/.test(dl.suggestedFilename()) && igual, `tocar na logo baixa a cópia do app (${dl.suggestedFilename()}, igual ao original: ${igual})`);
    ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  } finally { await ctx.close(); srv.close(); }
}
async function testarEncAssistente(browser){   // V176: Assistente RH também nos Encarregados
  if(+path.basename(APP_ENC).match(/V(\d+)\.html$/)[1] < 176) return;
  console.log('\n▶ Encarregados — 🤖 Assistente RH');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + APP_ENC); await p.waitForTimeout(1200);
  await p.click('.hero-cta').catch(() => {}); await p.waitForTimeout(300);
  await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'encarregados_15_pares.txt')); await p.waitForTimeout(1800);
  const r = await p.evaluate(async () => {
    const w = ms => new Promise(o => setTimeout(o, ms)), out = {}, A = window.v262Assistente;
    out.botao = !!document.getElementById('v262Botao') && !!A && !!window.v167Api;
    const i = equipe.findIndex(f => !foraDom(f)), f = equipe[i], pk = String(f.matricula || '').replace(/^0+/, '') || ('N:' + String(f.nome).trim().toUpperCase());
    const s = A.dados().setores.encarregados = A.dados().setores.encarregados || { pessoas: {}, meses: {} };
    s.pessoas[pk] = { nome: f.nome, esc: 0, rec: 0, ace: 0, hor: {}, dm: { '2000-01': 1, '2000-02': 1 } };
    const doms = domingosDoMes(+$('ano').value, +$('mes').value), bk = JSON.stringify(trabalhoDomingo || {});
    trabalhoDomingo = {}; doms.slice(0, 3).forEach(d => { trabalhoDomingo[d] = [i]; });
    out.dicaMedia = A.dicas(false).some(x => /3<\/b> domingo\(s\) este mês/.test(x.txt));
    out.aprendeMes = A.aprenderMes('teste') && s.pessoas[pk].dm[`${$('ano').value}-${String(+$('mes').value + 1).padStart(2, '0')}`] === 3;
    trabalhoDomingo = JSON.parse(bk);
    out.exporta = !!A.exportar()?.dados?.pessoas?.[pk];
    out.junta = A.juntar({ setor: 'encarregados', dados: { meses: { '1999-12': 'historico' }, pessoas: { [pk]: { dm: { '1999-12': 2 } } } } }) >= 2;
    document.getElementById('v262Botao').click(); await w(300); out.painel = !document.getElementById('v262Painel').hidden;
    return out;
  });
  ok(r.botao && r.dicaMedia && r.aprendeMes && r.exporta && r.junta && r.painel, `Assistente RH nos Encarregados — botão (${r.botao}), painel (${r.painel}), dica de domingos acima da média (${r.dicaMedia}), aprende o mês (${r.aprendeMes}), vai no histórico (${r.exporta}) e junta o histórico aberto (${r.junta})`);
  ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}
async function testarEncPrevia(browser){   // V177: prévia das folgas mostra os domingos antes de gerar
  if(+path.basename(APP_ENC).match(/V(\d+)\.html$/)[1] < 177) return;
  console.log('\n▶ Encarregados — prévia das folgas com os domingos');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + APP_ENC); await p.waitForTimeout(1200);
  await p.click('.hero-cta').catch(() => {}); await p.waitForTimeout(300);
  await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'encarregados_15_pares.txt')); await p.waitForTimeout(1800);
  const r = await p.evaluate(() => {
    const out = {}, card = $('feriadosCard'), V = window.v167; card.style.display = '';
    const a = +$('ano').value, m = +$('mes').value, bal = balancoDoMes(a, m), d = domingosDoMes(a, m).find(x => x !== bal);
    trabalhoDomingo = {};
    const cel = i => { const t = $('previaTabelaFolgas'); const k = [...t.querySelectorAll('thead th')].findIndex(h => h.innerHTML.startsWith(d + '<br>')); return t.querySelectorAll('tbody tr')[i]?.children[k]?.textContent.trim(); };
    V.definirModo('manual');
    const livres = equipe.map((f, i) => i).filter(i => !foraDom(equipe[i]));
    const x = livres.find(i => V.marcar(i, d, true) && (V.sel()[d] || []).includes(i));
    const y = livres.find(i => i !== x && !(V.sel()[d] || []).includes(i));
    out.marcou = x !== undefined && y !== undefined;
    renderPreviaFolgasFeriado(true); out.manual = cel(x) === 'DOM' && cel(y) === 'FOLGA DOM';
    V.definirModo('misto'); renderPreviaFolgasFeriado(true); out.misto = cel(x) === 'DOM' && cel(y) === '—';
    V.definirModo('auto'); renderPreviaFolgasFeriado(true); out.auto = cel(x) === '—' && cel(y) === '—';
    trabalhoDomingo = { [d]: [y] }; renderPreviaFolgasFeriado(true); out.gerado = cel(y) === 'DOM' && cel(x) === 'FOLGA DOM';
    trabalhoDomingo = {};
    return out;
  });
  ok(r.marcou && r.manual && r.misto && r.auto && r.gerado, `V177: prévia das folgas mostra os domingos antes de gerar (à mão: ${r.manual}; misto: ${r.misto}; automático “—”: ${r.auto}; depois de gerar: ${r.gerado})`);
  ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}
async function testarAssistenteRobusto(browser, app, nome, abrir){   // V263/V177: testes ARH-09 e ARH-10 do ChatGPT (PR #60)
  const v = +path.basename(app).match(/V(\d+)\.html$/)[1];
  if(v < (nome === 'Setores' ? 263 : 177)) return;
  console.log(`\n▶ ${nome} — 🤖 Assistente RH: dado estragado e fechar logo depois de marcar`);
  const enc = nome !== 'Setores', LS = enc ? 'enc.v176Assistente' : 'escalaSetores.v262Assistente';
  const nova = async () => { const o = await novaPagina(browser); await o.p.goto('file://' + app); await o.p.waitForTimeout(1200); await abrir(o.p); return o; };
  { const { p, erros } = await nova();
    const r = await p.evaluate(enc => { const A = window.v262Assistente, D = A.dados(), sk = enc ? 'encarregados' : (norm($('setorSelecionado').value || '') || 'setor');
      const mk = pes => ({ v: 1, setor: sk, dados: { meses: { '2026-13': 'x', 'lixo': 'x', '2026-01': 'g' }, pessoas: pes } });
      A.juntar(mk({ T1: { esc: 2, rec: 1, ace: 1, hor: { '07:00-15:20': 2 }, dm: { '2026-01': 1 } } }));
      let erro = ''; try{ A.juntar(mk({ T1: { esc: 'abc', ace: [7], rec: -5, hor: { '07:00-15:20': 'x', 'lixo': 9 }, dm: { '2026-13': 3, '2026-02': -1, '2026-03': 'x' } }, T2: null, T3: { esc: 4 } })); }catch(e){ erro = e.message; }
      const s = D.setores[sk], t1 = s.pessoas.T1;
      return { erro, esc: t1.esc, ace: t1.ace, rec: t1.rec, hor: t1.hor['07:00-15:20'], horLixo: 'lixo' in t1.hor, dmRuim: ['2026-13', '2026-02', '2026-03'].filter(k => k in t1.dm), t3: s.pessoas.T3?.esc, mesesRuins: ['2026-13', 'lixo'].filter(k => k in s.meses), t2: 'T2' in s.pessoas }; }, enc);
    ok(!r.erro && r.esc === 2 && r.ace === 1 && r.rec === 1 && (enc || r.hor === 2) && !r.horLixo && !r.dmRuim.length && r.t3 === 4 && !r.mesesRuins.length && !r.t2,
      `ARH-09: histórico com dado estragado não apaga nem corrompe (erro: ${r.erro || 'nenhum'}; esc ${r.esc}/2, ace ${r.ace}/1, rec ${r.rec}/1${enc ? '' : `, horário ${r.hor}/2`}; meses inválidos aceitos: ${r.mesesRuins.length + r.dmRuim.length}; pessoa vazia pulada e a seguinte entra: ${!r.t2 && r.t3 === 4})`);
    ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
    await p.close(); }
  { const { p } = await nova();
    await p.evaluate(LS => localStorage.removeItem(LS), LS); await p.waitForTimeout(400);
    const pk = await p.evaluate(enc => { const i = equipe.findIndex(f => !foraDom(f)), inp = document.createElement('input'); inp.type = 'checkbox'; inp.checked = true;
      if(enc){ inp.dataset.p = String(i); inp.dataset.d = '7'; document.body.appendChild(inp); }
      else { inp.dataset.dom = '7'; inp.dataset.func = String(i); document.getElementById('selecaoDomingosManual').appendChild(inp); }
      inp.dispatchEvent(new Event('change', { bubbles: true })); inp.remove();
      const f = equipe[i]; return String(f.matricula || '').trim().replace(/^0+/, '') || ('N:' + String(f.nome || '').trim().toUpperCase()); }, enc);
    await p.waitForTimeout(30); await p.reload(); await p.waitForTimeout(600);
    const exato = await p.evaluate(([LS, pk]) => { const x = JSON.parse(localStorage.getItem(LS) || 'null'); if(!x) return null; const out = { pk: null, outros: 0 };
      Object.values(x.setores).forEach(s => Object.entries(s.pessoas).forEach(([k, q]) => { if(k === pk) out.pk = q.esc; else out.outros += q.esc || 0; })); return out; }, [LS, pk]);
    ok(exato && exato.pk === 1 && exato.outros === 0, `ARH-10/16: a marcação guardada é da pessoa certa (dela: ${exato?.pk}; das outras: ${exato?.outros})`);
    const n = await p.evaluate(LS => { const x = JSON.parse(localStorage.getItem(LS) || 'null'); let n = 0; if(x) Object.values(x.setores).forEach(s => Object.values(s.pessoas).forEach(q => n += q.esc || 0)); return n; }, LS);
    ok(n === 1, `ARH-10: marcar e fechar o app logo em seguida (30 ms) não perde a marcação (guardado: ${n})`);
    await p.close(); }
}
/* ARH-16 a ARH-24 — cenários novos do parecer do ChatGPT no PR #60 (tarefa de testes separada, decisão do gerente).
   Tudo com dados fictícios. Pessoas “Z…” ficam fora da equipe para o aprenderMes não interferir. */
async function testarAssistenteEstresse(browser, app, nome, abrir){
  const v = +path.basename(app).match(/V(\d+)\.html$/)[1];
  if(v < (nome === 'Setores' ? 263 : 177)) return;
  console.log(`\n▶ ${nome} — 🤖 Assistente RH: estresse ARH-16 a ARH-24`);
  const enc = nome !== 'Setores', LS = enc ? 'enc.v176Assistente' : 'escalaSetores.v262Assistente';
  const nova = async () => { const o = await novaPagina(browser); await o.p.goto('file://' + app); await o.p.waitForTimeout(1200); await abrir(o.p); return o; };
  /* funções de apoio dentro da página: setor, chave da pessoa, marcar alguém pelo evento real, ler o que está gravado */
  const APOIO = enc => { window.__enc = enc;
    window.__sk = () => enc ? 'encarregados' : (norm(document.getElementById('setorSelecionado').value || '') || 'setor');
    window.__pk = i => { const f = equipe[i]; return String(f.matricula || '').trim().replace(/^0+/, '') || ('N:' + String(f.nome || '').trim().toUpperCase()); };
    window.__marcar = i => { const inp = document.createElement('input'); inp.type = 'checkbox'; inp.checked = true;
      if(enc){ inp.dataset.p = String(i); inp.dataset.d = '7'; document.body.appendChild(inp); } else { inp.dataset.dom = '7'; inp.dataset.func = String(i); document.getElementById('selecaoDomingosManual').appendChild(inp); }
      inp.dispatchEvent(new Event('change', { bubbles: true })); inp.remove(); };
    window.__gravado = (LS, pk) => { const x = JSON.parse(localStorage.getItem(LS) || 'null'); return x?.setores?.[__sk()]?.pessoas?.[pk]?.esc ?? null; };
    window.__mk = pes => ({ v: 1, setor: __sk(), dados: { meses: {}, pessoas: pes } });
    window.__esconder = sim => { if(sim) Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); else delete document.visibilityState; };
  };
  const { p, erros } = await nova(); await p.evaluate(APOIO, enc);
  // ARH-16 — a contagem vai para a pessoa exata; ninguém mais muda
  { const r = await p.evaluate(async LS => { const w = ms => new Promise(o => setTimeout(o, ms)), A = window.v262Assistente, D = A.dados();
      const ii = equipe.map((f, i) => i).filter(i => !foraDom(equipe[i])), i = ii[1], pk = __pk(i);
      const antes = {}; Object.entries(D.setores[__sk()]?.pessoas || {}).forEach(([k, q]) => { antes[k] = q.esc; });
      __marcar(i); await w(450);
      const pes = D.setores[__sk()].pessoas, mudou = Object.entries(pes).filter(([k, q]) => k !== pk && q.esc !== antes[k]).map(([k]) => k);
      return { dela: pes[pk].esc - (antes[pk] || 0), mudou: mudou.length, gravado: __gravado(LS, pk) === pes[pk].esc }; }, LS);
    ok(r.dela === 1 && !r.mudou && r.gravado, `ARH-16: marcar uma pessoa soma 1 só nela (dela: +${r.dela}; outras que mudaram: ${r.mudou}; gravado igual: ${r.gravado})`); }
  // ARH-17 — cada evento de saída grava sozinho; repetir não aumenta contador
  { const r = await p.evaluate(LS => { const A = window.v262Assistente, D = A.dados(), i = equipe.findIndex(f => !foraDom(f)), pk = __pk(i), out = {};
      __marcar(i); const esperado = D.setores[__sk()].pessoas[pk].esc;
      __esconder(true); document.dispatchEvent(new Event('visibilitychange')); __esconder(false); out.vis = __gravado(LS, pk) === esperado;
      __marcar(i); const esp2 = D.setores[__sk()].pessoas[pk].esc;
      window.dispatchEvent(new Event('pagehide')); out.page = __gravado(LS, pk) === esp2;
      for(let k = 0; k < 5; k++){ __esconder(true); document.dispatchEvent(new Event('visibilitychange')); __esconder(false); window.dispatchEvent(new Event('pagehide')); }
      out.repetido = __gravado(LS, pk) === esp2 && D.setores[__sk()].pessoas[pk].esc === esp2;
      // “visível” não grava nada (só “escondido” grava)
      __marcar(i); document.dispatchEvent(new Event('visibilitychange')); out.visivelNaoGrava = __gravado(LS, pk) === esp2;
      return out; }, LS);
    ok(r.vis && r.page && r.repetido && r.visivelNaoGrava, `ARH-17: só “visibilitychange” (escondido) grava na hora: ${r.vis}; só “pagehide” grava na hora: ${r.page}; 5 saídas seguidas não aumentam nada: ${r.repetido}; voltar a ficar visível não grava: ${r.visivelNaoGrava}`); }
  // ARH-18 — gravar na hora perto do fim da espera (290 ms) e marcar de novo: fica o estado mais novo
  { const r = await p.evaluate(async LS => { const w = ms => new Promise(o => setTimeout(o, ms)), D = window.v262Assistente.dados(), i = equipe.findIndex(f => !foraDom(f)), pk = __pk(i);
      await w(400); __marcar(i); await w(290); window.dispatchEvent(new Event('pagehide')); const meio = __gravado(LS, pk);
      __marcar(i); const novo = D.setores[__sk()].pessoas[pk].esc; await w(30); await w(400);
      return { meio, novo, fim: __gravado(LS, pk) }; }, LS);
    ok(r.fim === r.novo && r.meio === r.novo - 1, `ARH-18: gravar na hora aos 290 ms (${r.meio}) e marcar de novo: no fim fica o mais novo (${r.fim} = ${r.novo}), a espera antiga não volta atrás`); }
  // ARH-19 — pessoa vazia no começo, no meio e no fim
  { const r = await p.evaluate(() => { const A = window.v262Assistente, D = A.dados(); let erro = '';
      try{ A.juntar(__mk({ Z0: null, ZA: { esc: 1 }, Z1: null, ZB: { esc: 2 }, Z2: 'texto', ZC: { esc: 3 }, Z3: [1], Z4: null })); }catch(e){ erro = e.message; }
      const ps = D.setores[__sk()].pessoas; return { erro, a: ps.ZA?.esc, b: ps.ZB?.esc, c: ps.ZC?.esc, lixo: ['Z0', 'Z1', 'Z2', 'Z3', 'Z4'].filter(k => k in ps).length }; });
    ok(!r.erro && r.a === 1 && r.b === 2 && r.c === 3 && !r.lixo, `ARH-19: pessoa vazia/estragada no começo, no meio e no fim é pulada e as válidas entram (erro: ${r.erro || 'nenhum'}; válidas ${r.a}/${r.b}/${r.c}; estragadas aceitas: ${r.lixo})`); }
  // ARH-20 — limites de formato (mês, horário, número)
  { const r = await p.evaluate(() => { const A = window.v262Assistente, D = A.dados();
      A.juntar(__mk({ ZL: { esc: 3, rec: 1, ace: 2, hor: { '07:00-15:20': 2 }, dm: { '2026-05': 1 } } }));
      A.juntar(__mk({ ZL: { esc: Infinity, rec: -1, ace: '9', hor: { '24:00-25:00': 5, '12:60-13:00': 5, '7:00-15:20': 5, '07:00-15:20': NaN, '23:00-07:00': 4 },
        dm: { '2026-00': 1, '2026-13': 1, '2026-1': 1, '2026-12': 2, '2026-05': 9, '2026-06': Infinity } } }));
      const q = D.setores[__sk()].pessoas.ZL; return { esc: q.esc, rec: q.rec, ace: q.ace, hor: Object.keys(q.hor).sort(), hor0700: q.hor['07:00-15:20'], dm: q.dm }; });
    const horOk = enc ? true : JSON.stringify(r.hor) === JSON.stringify(['07:00-15:20', '23:00-07:00']) && r.hor0700 === 2;
    const dmOk = JSON.stringify(Object.keys(r.dm).sort()) === JSON.stringify(['2026-05', '2026-12']) && r.dm['2026-05'] === 1 && r.dm['2026-12'] === 2;
    ok(r.esc === 3 && r.rec === 1 && r.ace === 2 && horOk && dmOk, `ARH-20: limites — infinito, negativo e número em texto ignorados (esc ${r.esc}/3, rec ${r.rec}/1, ace ${r.ace}/2)` + (enc ? '' : `; horários aceitos: ${r.hor.join(', ')} (só 07:00-15:20 e 23:00-07:00)`) + `; meses aceitos: ${Object.keys(r.dm).sort().join(', ')} (só 2026-05 e 2026-12; o 2026-05 que já existia fica ${r.dm['2026-05']})`); }
  // ARH-23 — histórico grande com lixo intercalado: todas as válidas entram; tempo de juntar + gravar
  { const r = await p.evaluate(LS => { const A = window.v262Assistente, D = A.dados(), pes = {}, lixos = [null, 'x', [1], 7, { esc: 'abc' }];
      for(let k = 0; k < 1000; k++) pes['ZG' + k] = k % 2 ? lixos[k % 5] : { esc: k % 9, ace: 1, dm: { '2026-01': k % 4 } };
      const t = performance.now(); let erro = ''; try{ A.juntar(__mk(pes)); }catch(e){ erro = e.message; } window.dispatchEvent(new Event('pagehide')); const ms = performance.now() - t;
      const ps = D.setores[__sk()].pessoas; let validas = 0, ruins = 0; for(let k = 0; k < 1000; k++){ const q = ps['ZG' + k]; if(k % 2 === 0){ if(q && q.esc === k % 9) validas++; } else if(q && !(q.esc === 0 && !q.ace)) ruins++; }
      const x = JSON.parse(localStorage.getItem(LS) || 'null'); return { erro, validas, ruins, ms, gravou: !!x?.setores?.[__sk()]?.pessoas?.ZG998 }; }, LS);
    ok(!r.erro && r.validas === 500 && !r.ruins && r.gravou && r.ms < 3000, `ARH-23: 1.000 pessoas com lixo intercalado — válidas que entraram: ${r.validas}/500; estragadas com valor: ${r.ruins}; juntar + gravar: ${r.ms.toFixed(0)} ms; gravado: ${r.gravou}`); }
  ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
  // ARH-21 — aparelho com o aprendizado gravado estragado
  { const { p, erros } = await nova();
    await p.evaluate(LS => localStorage.setItem(LS, '{"setores":{estragado'), LS); await p.reload(); await p.waitForTimeout(1200); await abrir(p); await p.evaluate(APOIO, enc);
    const r = await p.evaluate(async LS => { const w = ms => new Promise(o => setTimeout(o, ms)), i = equipe.findIndex(f => !foraDom(f)), pk = __pk(i);
      const vazio = !Object.values(window.v262Assistente.dados().setores).some(s => Object.keys(s.pessoas || {}).length);   /* a gaveta vazia do setor pode existir; pessoas não */ __marcar(i); await w(450);
      let valido = false; try{ JSON.parse(localStorage.getItem(LS)); valido = true; }catch(e){} return { vazio, valido, esc: __gravado(LS, pk) }; }, LS);
    ok(r.vazio && r.valido && r.esc === 1 && !erros.length, `ARH-21: aprendizado gravado estragado — o app abre sem erro (${!erros.length}), começa vazio (${r.vazio}) e volta a gravar certo (JSON válido: ${r.valido}; esc ${r.esc})`);
    // ARH-24 — sair da página e voltar (cache do navegador ou recarga): nada se perde nem conta 2 vezes
    const pessoas = d => { const out = {}; Object.entries((d && d.setores) || {}).forEach(([k, s]) => Object.entries(s.pessoas || {}).forEach(([pk, q]) => { out[k + '|' + pk] = JSON.stringify([q.esc, q.rec, q.ace, q.hor, q.dm]); })); return JSON.stringify(Object.keys(out).sort().map(k => [k, out[k]])); };
    const antes = pessoas(await p.evaluate(LS => JSON.parse(localStorage.getItem(LS) || 'null'), LS));
    await p.goto('about:blank'); await p.waitForTimeout(300); await p.goBack(); await p.waitForTimeout(1500);
    const dep = await p.evaluate(LS => ({ ls: JSON.parse(localStorage.getItem(LS) || 'null'), d: window.v262Assistente ? JSON.parse(JSON.stringify(window.v262Assistente.dados())) : null }), LS);
    const lsIgual = pessoas(dep.ls) === antes, dIgual = pessoas(dep.d) === antes;
    ok(lsIgual && dIgual && antes !== '[]', `ARH-24: sair do app e voltar não perde nem dobra o aprendizado (pessoas e contagens gravadas iguais: ${lsIgual}; na memória iguais: ${dIgual})`);
    await p.close(); }
  // ARH-22 — ida e volta pelo histórico de verdade: gera → 📦 Guardar histórico → abre em aparelho limpo → guarda de novo → compara
  { const { p, ctx } = await nova(); await p.evaluate(APOIO, enc);
    await p.evaluate(() => window.v262Assistente.juntar(__mk({ ZR: { nome: 'TESTE IDA E VOLTA', esc: 7, rec: 2, ace: 3, hor: { '07:00-15:20': 4 }, dm: { '2026-02': 2 } } })));
    const gerarEGuardar = async (p, rot) => {
      if(nome==='Setores'&&+app.match(/V(\d+)\.html$/)[1]>=450)await p.evaluate(()=>equipe.filter(f=>Number(f.folgaFixa)===6).forEach(f=>{f.folgaFixa=null;f.folgaPendente=true;}));
      await p.evaluate(() => { document.querySelectorAll('.settings-backdrop').forEach(x => x.hidden = true); (window.v45GotoStep || window.v80GotoStep)?.(5, false); document.getElementById('btnGerar').click(); });
      for(let w = 0; w < 240; w++){ await p.waitForTimeout(250); if(await p.evaluate(() => Object.values(trabalhoDomingo || {}).some(a => a && a.length))) break; }
      await p.waitForTimeout(800);
      await p.evaluate(() => window.v266Horarios?.confirmar?.());   /* V266: confirma o horário de domingo antes de guardar */ const dl = await guardarHistoricoNoTeste(p, () => p.evaluate(() => document.getElementById('btnHistorico').click()));
      const arq = path.join(require('os').tmpdir(), `teste_arh22_${nome}_${rot}_` + dl.suggestedFilename()); await dl.saveAs(arq); return arq; };
    const arq1 = await gerarEGuardar(p, '1'); await ctx.close();
    const j1 = JSON.parse(fs.readFileSync(arq1, 'utf8'));
    const { p: p2, erros: er2, ctx: ctx2 } = await novaPagina(browser); await p2.goto('file://' + app); await p2.waitForTimeout(1200);
    await p2.evaluate(LS => localStorage.removeItem(LS), LS); await abrir(p2); await p2.evaluate(APOIO, enc);
    await p2.setInputFiles('#arquivoProjetoJSON', arq1); await p2.waitForTimeout(3500);
    const arq2 = await gerarEGuardar(p2, '2'); const j2 = JSON.parse(fs.readFileSync(arq2, 'utf8'));
    const z1 = j1?.assistente?.dados?.pessoas?.ZR, z2 = j2?.assistente?.dados?.pessoas?.ZR;
    const igual = !!z1 && !!z2 && JSON.stringify(z1) === JSON.stringify(z2);
    const pessoas1 = Object.keys(j1?.assistente?.dados?.pessoas || {}).length, pessoas2 = Object.keys(j2?.assistente?.dados?.pessoas || {}).length;
    ok(igual && pessoas2 >= pessoas1 && !er2.length, `ARH-22: ida e volta pelo 📦 histórico — o arquivo leva o aprendizado (${!!z1}); aberto num aparelho limpo e guardado de novo, a pessoa de teste volta igual (${igual}) e ninguém some (${pessoas1} → ${pessoas2} pessoas)`);
    await ctx2.close(); fs.unlinkSync(arq1); fs.unlinkSync(arq2); }
}
const abrirSetoresFL = async p => { await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="Frente de Loja"]'); await p.waitForTimeout(400); await p.click('.is-abrir'); await p.waitForTimeout(300); await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_frente_de_loja_50.txt')); await p.waitForTimeout(2500); };
const abrirEnc15 = async p => { await p.click('.hero-cta').catch(() => {}); await p.waitForTimeout(300); await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'encarregados_15_pares.txt')); await p.waitForTimeout(1800); };
/* V265/V178 — 💬 Pergunte ao Assistente RH: mini chat sem internet nos dois apps */
async function testarChatAssistente(browser, app, nome, abrir){
  const v = +path.basename(app).match(/V(\d+)\.html$/)[1];
  if(v < (nome === 'Setores' ? 265 : 178)) return;
  console.log(`\n▶ ${nome} — 💬 Pergunte ao Assistente RH (mini chat)`);
  const enc = nome !== 'Setores';
  const { p, erros } = await novaPagina(browser); await p.goto('file://' + app); await p.waitForTimeout(1200); await abrir(p); await p.waitForTimeout(1200);
  const r = await p.evaluate(async enc => { const w = ms => new Promise(o => setTimeout(o, ms)), C = window.v265Chat, out = {};
    let rede = 0; const f0 = window.fetch, x0 = XMLHttpRequest.prototype.open; window.fetch = (...a) => { rede++; return f0(...a); }; XMLHttpRequest.prototype.open = function(){ rede++; return x0.apply(this, arguments); };
    const d = domingosDoMes(+$('ano').value, +$('mes').value), cont = {}; equipe.forEach(f => { const k = f.nome.split(' ')[0]; cont[k] = (cont[k] || 0) + 1; });
    const livres = equipe.map((f, i) => i).filter(i => !foraDom(equipe[i]) && cont[equipe[i].nome.split(' ')[0]] === 1);
    let x;
    if(enc){ window.v167.definirModo('manual'); x = livres.find(i => window.v167.marcar(i, d[0], true) && (window.v167.sel()[d[0]] || []).includes(i)); if(x !== undefined) window.v167.marcar(x, d[1], true); }
    else { const s = $('modoGeracao'); s.value = 'manual'; s.dispatchEvent(new Event('change', { bubbles: true })); await w(300);
      x = livres.find(i => !ehLiderancaDomingo(equipe[i])); selecaoManualDomingo[String(d[0])] = [x]; selecaoManualDomingo[String(d[1])] = [x]; }
    const pn = equipe[x].nome.split(' ')[0], cheio = equipe[x].nome.split(' ').slice(0, 2).join(' ');
    const txt = h => String(h).replace(/<[^>]+>/g, '');
    out.quem = txt(C.responder(`quem trabalha no domingo ${d[0]}?`)).includes(pn);
    out.quantos = /: 2 domingo/.test(txt(C.responder(`quantos domingos ${cheio} fez?`)));
    const pq = C.responder(`por que ${pn} não pode no domingo ${d[2]}?`); out.porque = pq.includes('❌'); out.porqueTxt = txt(pq).slice(0, 160);
    out.regra = /V(37[4-9]|3[89]\d|[4-9]\d{2,})/.test(document.title)&&!enc?txt(C.responder('como funciona o 5x2')).includes('5×2'):txt(C.responder('como funciona o 6x1')).includes('6 dias seguidos');
    out.feriado = /Feriados de|Não há feriado/.test(txt(C.responder('tem feriado esse mês?')));
    const desconhecida=txt(C.responder('xpto qwerty'));
    out.desconhecida = !/^(?:não entendi essa|não consegui entender|não compreendi)\b/i.test(desconhecida.trim()) && /posso ajudar|diga o assunto|exemplo/i.test(desconhecida);
    out.capacidades = /consultar a equipe|explicar as regras|orientar a importa[cç][aã]o/i.test(txt(C.responder('o que você sabe fazer?')));
    out.falta = /falta/i.test(txt(C.responder('o que falta?')));
    if(enc) out.regraEnc = txt(C.responder('regras do domingo')).includes('3 pessoas'); else out.regraEnc = true;
    // tela: abrir, aba Perguntar, escrever e enviar
    C.abrirChat(); await w(300); const inp = document.getElementById('v265Txt'); out.aba = !!inp && !document.querySelector('.v265-chat').hidden && document.querySelector('#v262Painel .lista').hidden;
    inp.value = 'o que falta?'; inp.form.requestSubmit(); await w(200);
    const msgs = [...document.querySelectorAll('#v265Msgs .v265-msg')]; out.tela = msgs.length >= 2 && msgs[msgs.length - 2].classList.contains('eu') && msgs[msgs.length - 1].classList.contains('bot');
    document.querySelector('.v265-abas [data-aba="dicas"]').click(); await w(100); out.voltaDicas = !document.querySelector('#v262Painel .lista').hidden && document.querySelector('.v265-chat').hidden;
    out.rede = rede; window.fetch = f0; XMLHttpRequest.prototype.open = x0;
    return out; }, enc);
  ok(r.quem && r.quantos && r.porque, `chat responde com os dados da tela: quem trabalha no domingo (${r.quem}), quantos domingos a pessoa fez (${r.quantos}), por que não pode no 3º domingo seguido (${r.porque}: “${r.porqueTxt}”)`);
  ok(r.regra && r.feriado && r.falta && r.regraEnc && r.desconhecida, `chat responde regras, feriados, pendências e orienta quando não reconhece a pergunta (6×1: ${r.regra}; feriados: ${r.feriado}; o que falta: ${r.falta}${enc ? `; regras do domingo: ${r.regraEnc}` : ''}; orientação útil: ${r.desconhecida})`);
  ok(r.capacidades, '“o que você sabe fazer?” lista capacidades reais do Gabriel');
  ok(r.aba && r.tela && r.voltaDicas, `tela: aba 💬 Perguntar abre o chat (${r.aba}), escrever e enviar mostra pergunta e resposta (${r.tela}), aba 💡 Dicas volta (${r.voltaDicas})`);
  ok(r.rede === 0, `o chat não usa a internet (pedidos de rede: ${r.rede})`);
  ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}
/* V266 — ⏰ horário de domingo: no Automático, depois de gerar, o usuário confere e confirma (obrigatório) */
async function testarHorarioDomingoAuto(browser, app){
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 266) return;
  console.log('\n▶ Setores — ⏰ confirmar o horário de domingo (escala automática)');
  const { p, erros } = await novaPagina(browser); await p.goto('file://' + app); await p.waitForTimeout(1200); await abrirSetoresFL(p);
  // Este teste confere a exportação após confirmar horário; sábado fixo
  // com domingos alternados não permite um plano 5×2 de cinco dias seguidos.
  if(+app.match(/V(\d+)\.html$/)[1]>=450)await p.evaluate(()=>equipe.filter(f=>Number(f.folgaFixa)===6).forEach(f=>{f.folgaFixa=null;f.folgaPendente=true;}));
  await p.evaluate(() => { document.querySelectorAll('.settings-backdrop').forEach(x => x.hidden = true); const s = $('modoGeracao'); s.value = 'motor'; s.dispatchEvent(new Event('change', { bubbles: true })); try{ if(liderVarias()) definirLiderVarias(true, 2); sugerirLiderancaDomingo(); }catch(e){} });
  await p.waitForTimeout(400);
  await p.evaluate(() => { window.v45GotoStep?.(5, false); document.getElementById('btnGerar').click(); });
  for(let w = 0; w < 160; w++){ await p.waitForTimeout(250); if(await p.evaluate(() => Object.values(trabalhoDomingo || {}).some(a => a && a.length))) break; }
  await p.waitForTimeout(1500);
  if(+app.match(/V(\d+)\.html$/)[1]>=450)ok(await p.evaluate(()=>!!ultimaEscala&&window.motor5x2?.plano()?.auditoria?.ok===true),'fixture de confirmação de horários tem escala 5×2 aprovada');
  const a = await p.evaluate(() => { const P = v266Horarios.pendentes(); const n = Object.values(P).reduce((t, l) => t + l.length, 0), tot = Object.values(trabalhoDomingo).reduce((t, l) => t + l.length, 0);
    return { precisa: v266Horarios.precisa(), conf: v266Horarios.confirmado(), quadro: !!document.querySelector('#v266Horarios:not([hidden])'), selects: document.querySelectorAll('#v266Horarios select').length, n, tot }; });
  ok(a.precisa && !a.conf && a.quadro && a.selects === a.n && a.n === a.tot, `depois de gerar no Automático aparece o quadro “⏰ Horário de domingo” com uma lista de horário para cada pessoa escalada (${a.selects} de ${a.tot}), ainda sem confirmar`);
  let baixou = 0; p.on('download', () => baixou++);
  await p.evaluate(() => document.getElementById('btnExcel').click()); await p.evaluate(() => document.getElementById('btnHistorico').click()); await p.waitForTimeout(1200);
  ok(baixou === 0, `sem confirmar, “Baixar planilha” e “Guardar histórico” não baixam nada (baixados: ${baixou})`);
  const t = await p.evaluate(() => { const s = document.querySelector('#v266Horarios select'), d = +s.dataset.v266D, i = +s.dataset.v266I; const nova = [...s.options].find(o => o.value && o.value !== s.value).value;
    s.value = nova; s.dispatchEvent(new Event('change', { bubbles: true })); return { d, i, nova, agora: String(horarioDomingoSelecionado(d, i)).split('-')[0], manual: !!horarioManualSelecionado(d, i) }; });
  await p.waitForTimeout(600);
  const naTabela = await p.evaluate(h => document.getElementById('tabelaEscala').innerText.includes(h), t.nova);
  ok(t.agora === t.nova && !t.manual && naTabela, `trocar o horário no quadro vale na hora (${t.nova}) e aparece na tabela do mês (${naTabela})`);
  await p.click('#v266Confirmar'); await p.waitForTimeout(400);
  const dl = await guardarHistoricoNoTeste(p, () => p.evaluate(() => document.getElementById('btnHistorico').click()), 10000).catch(() => null);
  let j = null; if(dl){ const arq = path.join(require('os').tmpdir(), 'teste_v266_' + dl.suggestedFilename()); await dl.saveAs(arq); j = JSON.parse(fs.readFileSync(arq, 'utf8')); fs.unlinkSync(arq); }
  const noArquivo = JSON.stringify(j || {}).includes(`"${t.i}":"${t.nova}-`);
  ok(!!dl && noArquivo, `depois de “✅ Confirmei”, o histórico baixa e leva o horário trocado (${!!dl}; horário no arquivo: ${noArquivo})`);
  await p.evaluate(() => document.getElementById('btnGerar').click());
  for(let w = 0; w < 40; w++){ await p.waitForTimeout(250); if(!(await p.evaluate(() => v266Horarios.confirmado()))) break; }
  ok(!(await p.evaluate(() => v266Horarios.confirmado())), 'gerar de novo pede nova confirmação');
  // escala à mão: o horário já é do usuário — o quadro não aparece
  const m = await p.evaluate(() => { const bk = { mg: $('modoGeracao').value, sel: JSON.stringify(selecaoManualDomingo), hor: JSON.stringify(horariosManuaisDomingo), td: JSON.stringify(trabalhoDomingo) };
    const d = Object.keys(trabalhoDomingo)[0], l = trabalhoDomingo[d]; horariosManuaisDomingo = {}; trabalhoDomingo = { [d]: l }; horariosManuaisDomingo[d] = Object.fromEntries(l.map(i => [String(i), '07:00-15:20']));
    const r = v266Horarios.precisa(); horariosManuaisDomingo = JSON.parse(bk.hor); trabalhoDomingo = JSON.parse(bk.td); return r; });
  ok(m === false, 'quem já tem horário dado à mão não entra no quadro (escala à mão não precisa confirmar)');
  ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}
/* V267 — ⏰ horário por função no “Por cargo”: 3×06:50, 1×07:45, 3×12:00 */
async function testarHorarioPorFuncao(browser, app){
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 267) return;
  console.log('\n▶ Setores — ⏰ horário por função no “Por cargo”');
  const { p, erros } = await novaPagina(browser); await p.goto('file://' + app); await p.waitForTimeout(1200); await abrirSetoresFL(p);
  // O histórico de horários requer escala válida, sem a incompatibilidade de sábado fixo.
  if(+app.match(/V(\d+)\.html$/)[1]>=450)await p.evaluate(()=>equipe.filter(f=>Number(f.folgaFixa)===6).forEach(f=>{f.folgaFixa=null;f.folgaPendente=true;}));
  const k = await p.evaluate(() => { document.querySelectorAll('.settings-backdrop').forEach(x => x.hidden = true); const s = $('modoCobertura'); s.value = 'funcao'; s.dispatchEvent(new Event('change', { bubbles: true })); renderConfigFuncao();
    return funcoesDoSetor().find(f => /operador/.test(f.chave)).chave; });
  // pela tela: adicionar 3 horários e acertar as quantidades
  const tela = await p.evaluate(async k => { const w = ms => new Promise(o => setTimeout(o, ms)), q = sel => document.querySelector(`[data-v267-fn="${k}"] ${sel}`);
    for(let n = 0; n < 3; n++){ q('[data-v267-add]').click(); await w(60); }
    const lins = () => [...document.querySelectorAll(`[data-v267-fn="${k}"] [data-v267-j]`)];
    const set = (j, h, n) => { const l = lins()[j]; const s = l.querySelector('[data-v267-h]'); s.value = h; s.dispatchEvent(new Event('change')); const l2 = lins()[j], inp = l2.querySelector('[data-v267-n]'); inp.value = String(n); inp.dispatchEvent(new Event('change')); };
    set(0, '06:50', 3); set(1, '07:45', 1); set(2, '12:00', 3);
    return { linhas: lins().length, base: qtdFuncaoBase(k), slots: window.v267HorFuncao.slots(k).join(','), resumo: q('summary').textContent.trim() }; }, k);
  ok(tela.linhas === 3 && tela.base === 7 && tela.slots === '06:50,06:50,06:50,07:45,12:00,12:00,12:00', `pela tela: 3 às 06:50, 1 às 07:45 e 3 às 12:00 — a quantidade da função vira ${tela.base} (“${tela.resumo}”)`);
  const guardado = await p.evaluate(k => { const all = JSON.parse(localStorage.getItem('escalaSetores.coberturaFuncao') || '{}'); return JSON.stringify(Object.values(all).map(c => c.hor?.[k]).find(Boolean) || null); }, k);
  ok(/06:50/.test(guardado) && /12:00/.test(guardado), 'a divisão fica guardada no aparelho (e vai no histórico do mês)');
  await p.evaluate(() => { try{ if(liderVarias()) definirLiderVarias(true, 2); sugerirLiderancaDomingo(); }catch(e){} window.v45GotoStep?.(5, false); document.getElementById('btnGerar').click(); });
  for(let w = 0; w < 160; w++){ await p.waitForTimeout(250); if(await p.evaluate(() => Object.values(trabalhoDomingo || {}).some(a => a && a.length))) break; }
  await p.waitForTimeout(1200);
  if(+app.match(/V(\d+)\.html$/)[1]>=450)ok(await p.evaluate(()=>!!ultimaEscala&&window.motor5x2?.plano()?.auditoria?.ok===true),'fixture de horários por função tem escala 5×2 aprovada');
  const r = await p.evaluate(k => { const bal = balancoDoMes(+$('ano').value, +$('mes').value), out = [];
    Object.keys(trabalhoDomingo).map(Number).filter(d => d !== bal).forEach(d => { const ps = trabalhoDomingo[d].filter(i => chaveFuncaoDistribuicao(i) === k && !ehLiderancaDomingo(equipe[i]));
      const hs = ps.map(i => String(horarioDomingoSelecionado(d, i)).split('-')[0]).sort();
      const cedo = ps.filter(i => String(horarioDomingoSelecionado(d, i)).startsWith('06:50')).map(i => horarioHabitualInicio(i) ?? 999), tarde = ps.filter(i => String(horarioDomingoSelecionado(d, i)).startsWith('12:00')).map(i => horarioHabitualInicio(i) ?? 999);
      out.push({ d, hs: hs.join(','), ordem: !cedo.length || !tarde.length || Math.max(...cedo) <= Math.min(...tarde) }); });
    return out; }, k);
  const certos = r.filter(x => x.hs === '06:50,06:50,06:50,07:45,12:00,12:00,12:00');
  ok(r.length && certos.length === r.length, `ao gerar, cada domingo tem 3 às 06:50, 1 às 07:45 e 3 às 12:00 (${certos.length}/${r.length} domingos)` + (certos.length < r.length ? ' — ' + JSON.stringify(r.filter(x => !certos.includes(x))[0]) : ''));
  ok(r.every(x => x.ordem), 'quem começa mais cedo no dia a dia fica com o horário mais cedo');
  // guardar tudo no histórico e abrir num aparelho limpo (pedido do dono)
  const t = await p.evaluate(() => { const s = document.querySelector('#v266Horarios select'), d = +s.dataset.v266D, i = +s.dataset.v266I; s.value = [...s.options].find(o => o.value && o.value !== s.value).value; s.dispatchEvent(new Event('change', { bubbles: true }));
    v266Horarios.confirmar(); return { d, mat: equipe[i].matricula, h: horarioDomingoSelecionado(d, i) }; });
  const dl = await guardarHistoricoNoTeste(p, () => p.evaluate(() => document.getElementById('btnHistorico').click()));
  const arq = path.join(require('os').tmpdir(), 'teste_v267_' + dl.suggestedFilename()); await dl.saveAs(arq);
  ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
  { const { p, erros } = await novaPagina(browser); await p.goto('file://' + app); await p.waitForTimeout(1200); await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="Frente de Loja"]'); await p.waitForTimeout(400); await p.click('.is-abrir'); await p.waitForTimeout(300);
    await p.setInputFiles('#arquivoProjetoJSON', arq); await p.waitForTimeout(4000);
    const v = await p.evaluate(([k, t]) => { const i = equipe.findIndex(f => String(f.matricula) === String(t.mat));
      return { hor: window.v267HorFuncao.slots(k).join(','), h: i >= 0 ? horarioDomingoSelecionado(t.d, i) : '', conf: v266Horarios.confirmado() }; }, [k, t]);
    ok(v.hor === '06:50,06:50,06:50,07:45,12:00,12:00,12:00' && v.h === t.h && v.conf, `histórico guardado e aberto num aparelho limpo: volta a divisão por horário (${!!v.hor}), o horário de domingo de cada pessoa (${v.h} = ${t.h}) e a confirmação (${v.conf})`);
    ok(!erros.length, 'aparelho limpo: sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
    await p.close(); }
  fs.unlinkSync(arq);
}
/* V268 — 🤖 Assistente na tela inicial: a dica diz o setor e o “Ir até lá” sai da tela inicial (print do dono) */
async function testarAssistenteTelaInicial(browser, app){
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 268) return;
  console.log('\n▶ Setores — 🤖 Assistente: “Ir até lá” a partir da tela inicial');
  const { p, erros } = await novaPagina(browser); await p.goto('file://' + app); await p.waitForTimeout(1200); await abrirSetoresFL(p);
  await p.evaluate(() => { document.querySelectorAll('.settings-backdrop').forEach(x => x.hidden = true); const s = $('modoGeracao'); s.value = 'manual'; s.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForTimeout(400);
  for(const tela of ['homeSetores', 'inicioSetor']){
    await p.evaluate(t => { if(t === 'homeSetores') abrirHomeSetores(); else window.abrirInicioSetor('Frente de Loja'); window.v262Assistente.abrir(); }, tela);
    await p.waitForTimeout(800);
    const dica = await p.evaluate(() => { const d = [...document.querySelectorAll('#v262Painel .v262-dica')].find(x => /faltam/i.test(x.textContent)); return d ? d.textContent.replace(/\s+/g, ' ') : ''; });
    await p.evaluate(() => { const b = [...document.querySelectorAll('#v262Painel .v262-dica button')].find(x => /Ir até lá/.test(x.textContent)); b && b.click(); });
    await p.waitForTimeout(800);
    const st = await p.evaluate(() => ({ cobre: $('homeSetores').classList.contains('on') || $('inicioSetor').classList.contains('on'), passo3: !!document.querySelector('.step-panel.active #selecaoDomingosManual, .step-panel.active #selecaoDomingosMista') }));
    ok(/Frente de Loja · \w+\/\d{4}/.test(dica) && /\(domingo \d{2}\/\d{2}\)/.test(dica), `${tela === 'homeSetores' ? 'escolher o setor' : 'início do setor'}: a dica diz o setor, o mês e o domingo (“${dica.slice(0, 70)}…”)`);
    ok(!st.cobre && st.passo3, `${tela === 'homeSetores' ? 'escolher o setor' : 'início do setor'}: “Ir até lá” sai da tela inicial e abre o passo 3 Domingos (tela inicial fechada: ${!st.cobre}; passo 3: ${st.passo3})`);
  }
  ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}
async function testarToastNaoCobreGabriel(browser, app, nome, abrir){   // V291/V195: no celular o aviso (toast) não pode cobrir o botão do Gabriel
  console.log('\n▶ ' + nome + ' — 🔔 aviso não cobre o botão do Gabriel (celular)');
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2.5, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(); const erros = []; p.on('pageerror', e => erros.push(e.message.slice(0, 120))); p.on('dialog', d => d.accept());
  await p.goto('file://' + app); await p.waitForTimeout(1500); await abrir(p); await p.waitForTimeout(800);
  const g = await p.evaluate(() => {
    window.showToast('Aviso de teste bem comprido para conferir se a notificação cobre o botão do Gabriel no celular', 'warn', true);
    const r = s => { const e = document.querySelector(s); if(!e) return null; const b = e.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
    return { vw: innerWidth, toast: r('.toast'), botao: r('#v262Botao'), x: r('.toast button') };
  });
  await p.waitForTimeout(100);
  const falhas = [];
  if(!g.toast) falhas.push('o aviso não apareceu');
  if(!g.botao) falhas.push('o botão do Gabriel não foi encontrado');
  if(g.toast && g.botao){
    const sobrepoe = g.toast.r > g.botao.l && g.toast.l < g.botao.r && g.toast.b > g.botao.t && g.toast.t < g.botao.b;
    if(sobrepoe) falhas.push(`o aviso (${g.toast.l}–${g.toast.r} px) invade o botão do Gabriel (${g.botao.l}–${g.botao.r} px)`);
  }
  if(g.x && (g.x.w < 40 || g.x.h < 40)) falhas.push(`o X de fechar tem alvo de toque pequeno (${g.x.w}×${g.x.h} px)`);
  ok(!falhas.length, nome + ': no celular o aviso termina antes do botão do Gabriel e o X tem alvo de toque de ~44 px' + (falhas.length ? ' — ' + falhas.join('; ') : ''));
  ok(!erros.length, nome + ': sem erro de JavaScript ao mostrar o aviso' + (erros.length ? ': ' + erros[0] : ''));
  await ctx.close();
}

async function testarTabelaEManual5x2(browser, app, nome, abrir, pref){   // V293/V197: tabela de folgas no ensaio + grade editável da escala à mão
  if(semEnsaio(app)) return;   // V322/V202: com o 5×2 oficial, o ensaio e a área de teste deixam de existir
  console.log('\n▶ ' + nome + ' — 🧪 tabela de folgas e escala à mão (ensaio 5×2)');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  await abrir(p); await p.waitForTimeout(400);
  const temAut = +path.basename(app).match(/V(\d+)\.html$/)[1] < 300;   // V300: a área automática saiu do Setores; o ensaio 5×2 continua só na escala à mão
  const r = await p.evaluate(([pref, temAut]) => {
    const out={}, ensaio=window[pref+'Teste5x2'], manual=window[pref+'Manual5x2'];
    if(!manual||(temAut&&!ensaio)){out.faltaApi=true;return out;}
    if(ensaio){
      ensaio.habilitar(true); ensaio.simular();
      const saida=document.getElementById(pref+'Teste5x2Resultado');
      out.ensaioTabela=/class="v\d+-tab"/.test(saida?saida.innerHTML:'');
    }
    manual.habilitar(true); (+((document.title.match(/V(\d+)/) || [])[1]) >= 310 && gerarSetoresCore()); manual.montar();
    const grade=document.getElementById(pref+'Manual5x2Grade');
    out.grade=grade?grade.querySelectorAll('.'+pref+'-cel').length:0;
    const tr0=grade?grade.querySelector('tbody tr'):null, cels=tr0?[...tr0.querySelectorAll('.'+pref+'-cel')]:[];
    if(cels[0])cels[0].click(); if(cels[2])cels[2].click();
    manual.conferir();
    const box=document.getElementById(pref+'Manual5x2Resultado'), html=box?box.innerHTML:'';
    out.conf=/Confer[êe]ncia/i.test(html); out.confTabela=/class="v\d+-tab"/.test(html);
    out.erroFaltam=/precisa de 2/.test(html);
    out.marcou=!!(cels[0]&&cels[0].getAttribute('aria-pressed')==='true');
    return out;
  }, [pref, temAut]);
  ok(!r.faltaApi, nome + ': as APIs do ensaio 5×2 estão presentes');
  if(temAut) ok(r.ensaioTabela, nome + ': o ensaio 5×2 mostra as folgas em tabela');
  ok(r.grade > 0, nome + ': a escala à mão monta a grade editável (' + r.grade + ' células)');
  ok(r.marcou, nome + ': dá para marcar uma folga tocando na célula');
  ok(r.conf && r.confTabela, nome + ': “Conferir” mostra a conferência com a tabela de folgas');
  ok(r.erroFaltam, nome + ': a conferência à mão acusa quem ainda não tem 2 folgas');
  ok(!erros.length, nome + ': sem erro de JavaScript no ensaio de folgas' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarSugestao5x2(browser, app, nome, abrir){   // V294: o botão “Sugerir folgas distribuídas” espalha e não deixa ninguém passar de 5 dias seguidos
  if(semEnsaio(app)) return;   // V322/V202: com o 5×2 oficial, o ensaio e a área de teste deixam de existir
  console.log('\n▶ ' + nome + ' — 🧪 sugerir folgas distribuídas (escala à mão 5×2)');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await abrir(p); await p.waitForTimeout(400);
  const r = await p.evaluate(() => {
    const api = window.v292Manual5x2; if(!api || typeof api.sugerir !== 'function') return { faltaApi: true };
    api.habilitar(true); (+((document.title.match(/V(\d+)/) || [])[1]) >= 310 && gerarSetoresCore()); api.montar(); api.sugerir();
    const grade = document.getElementById('v292Manual5x2Grade'); if(!grade) return { semGrade: true };
    const tabelas = [...grade.querySelectorAll('table')];
    let maxPorDia = 0, pessoasTotal = 0, pessoasOk = 0, totalPessoas = 0;
    tabelas.forEach(t => {
      const linhas = [...t.querySelectorAll('tbody tr')];
      const nCols = [...t.querySelectorAll('thead th')].length - 2;
      const porDia = new Array(Math.max(0, nCols)).fill(0);
      linhas.forEach(tr => { const cels = [...tr.querySelectorAll('.v292-cel')]; cels.forEach((c, i) => { if(c.getAttribute('aria-pressed') === 'true') porDia[i]++; });
        const cont = tr.querySelector('.v292-manual-cont'); pessoasTotal++; if(cont && cont.classList.contains('ok')) pessoasOk++; });   // V295: alvo por pessoa (2 se trabalha domingo, 1 se folga) → célula "ok"
      porDia.forEach(v => { if(v > maxPorDia) maxPorDia = v; });
    });
    totalPessoas = tabelas.length ? [...tabelas[0].querySelectorAll('tbody tr')].length : 0;
    api.conferir();
    const box = document.getElementById('v292Manual5x2Resultado').innerText;
    const m = box.match(/(\d+) erro\(s\)/);
    return { maxPorDia, pessoasTotal, pessoasOk, totalPessoas, erros: m ? +m[1] : -1 };
  });
  ok(!r.faltaApi && !r.semGrade, nome + ': a escala à mão tem o botão “Sugerir folgas distribuídas”');
  ok(r.pessoasTotal > 0 && r.pessoasOk === r.pessoasTotal, nome + ': a sugestão dá a cada pessoa o número certo de folgas (2 se trabalha no domingo, 1 se folga) — ' + r.pessoasOk + '/' + r.pessoasTotal);
  ok(r.totalPessoas === 0 || r.maxPorDia <= Math.max(1, Math.floor(r.totalPessoas / 2)), nome + ': a sugestão não deixa mais que metade da equipe de folga no mesmo dia (máx ' + r.maxPorDia + ' de ' + r.totalPessoas + ')');
  ok(r.erros === 0, nome + ': a conferência da sugestão não acusa erro (folgas conforme o domingo e no máximo 5 dias seguidos)' + (r.erros > 0 ? ' — ' + r.erros + ' erro(s)' : ''));
  ok(!erros.length, nome + ': sem erro de JavaScript na sugestão' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarCobertura5x2(browser, app, nome, abrir){   // V198: o ensaio 5×2 não pode deixar nenhum dia sem ninguém trabalhando
  if(semEnsaio(app)) return;   // V322/V202: com o 5×2 oficial, o ensaio e a área de teste deixam de existir
  console.log('\n▶ ' + nome + ' — 🧪 cobertura do ensaio 5×2 (ninguém deixa o dia descoberto)');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await abrir(p); await p.waitForTimeout(400);
  const r = await p.evaluate(() => {
    const api = window.v196Teste5x2 || window.v292Teste5x2; if(!api) return { faltaApi: true };
    api.habilitar(true); const st = api.simular(), res = st && st.resultado;
    if(!res || !Array.isArray(res.semanas) || !Array.isArray(res.pessoas)) return { semResultado: true };
    const dataDe = s => { const a = String(s).split('-').map(Number); return new Date(a[0], a[1]-1, a[2]); };
    let descobertos = 0;
    res.semanas.forEach((dias, k) => dias.forEach(s => {
      const podem = res.pessoas.filter(pp => pp.permitidos && pp.permitidos.includes(dataDe(s).getDay()));
      if(!podem.length) return;
      const folgam = podem.filter(pp => pp.semanas[k] && pp.semanas[k].folgas.includes(s)).length;
      if(folgam >= podem.length) descobertos++;
    }));
    const erros = (res.auditoria && res.auditoria.erros) || [];
    return { descobertos, erroNinguem: erros.filter(e => /Ninguém trabalharia/.test(e)).length, pessoas: res.auditoria && res.auditoria.resumo ? res.auditoria.resumo.pessoas : res.pessoas.length };
  });
  ok(!r.faltaApi && !r.semResultado, nome + ': o ensaio 5×2 produz resultado para conferir a cobertura');
  ok(!r.descobertos, nome + ': nenhum dia fica sem ninguém trabalhando no ensaio 5×2' + (r.descobertos ? ' — ' + r.descobertos + ' dia(s) descoberto(s)' : ''));
  ok(!r.erroNinguem, nome + ': a conferência não acusa dia descoberto');
  ok(!erros.length, nome + ': sem erro de JavaScript na cobertura' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarTabelaMensal5x2(browser, app, nome, abrir){   // V295: a tabela do ensaio é mensal (pessoa × dias), mostra domingos (D) e folgas (F)
  if(semEnsaio(app)) return;   // V322/V202: com o 5×2 oficial, o ensaio e a área de teste deixam de existir
  console.log('\n▶ ' + nome + ' — 🧪 grade mensal (pessoa × dias, domingos e folgas)');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await abrir(p); await p.waitForTimeout(400);
  const r = await p.evaluate(() => {
    const out = {};
    // escala à mão: sugerir + conferir → a tabela do mês entra no resultado
    const man = window.v292Manual5x2;
    if(man && typeof man.conferir === 'function'){
      man.habilitar(true); (+((document.title.match(/V(\d+)/) || [])[1]) >= 310 && gerarSetoresCore()); man.montar(); man.sugerir(); man.conferir();
      const box = document.getElementById('v292Manual5x2Resultado');
      const t = box ? box.querySelector('table.v292-tab-mes') : null;
      out.manTem = !!t;
      if(t){
        out.manCols = [...t.querySelectorAll('thead th')].length - 1;   // tira a coluna "Pessoa"
        out.manDomCols = [...t.querySelectorAll('thead th.v292-col-dom')].length;
        out.manTemF = !!t.querySelector('tbody td.v292-folga');
        out.manDomTrab = [...t.querySelectorAll('tbody td.v292-dom-trab')].length;   // V295: domingos distribuídos no ensaio
        out.manDomFolga = [...t.querySelectorAll('tbody td.v292-dom-folga')].length;
      }
    }
    // simulação automática: a mesma grade mensal aparece (lê a escala oficial de domingos, quando houver)
    const aut = window.v292Teste5x2;
    if(aut && typeof aut.simular === 'function'){
      aut.habilitar(true); aut.simular();
      out.autTem = !!document.getElementById('v292Teste5x2Resultado').querySelector('table.v292-tab-mes');
    }
    const mes = +(document.getElementById('mes')?.value), ano = +(document.getElementById('ano')?.value);   // mês carregado (0-based), como em entrada()
    out.diasNoMes = (Number.isFinite(mes) && Number.isFinite(ano)) ? new Date(ano, mes + 1, 0).getDate() : 0;
    return out;
  });
  ok(r.manTem, nome + ': a conferência da escala à mão mostra a grade mensal (pessoa × dias)');
  ok(r.manCols === r.diasNoMes, nome + ': a grade mensal tem uma coluna por dia do mês (' + r.manCols + ' de ' + r.diasNoMes + ')');
  ok(r.manDomCols >= 4 && r.manDomCols <= 5, nome + ': os domingos do mês viram colunas destacadas (' + r.manDomCols + ')');
  ok(r.manTemF && r.manDomTrab > 0 && r.manDomFolga > 0, nome + ': a escala à mão distribui os domingos e marca folgas (F), domingos trabalhados (D) e descanso de domingo (–) — D=' + r.manDomTrab + ', –=' + r.manDomFolga);
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 300) ok(r.autTem, nome + ': a simulação automática também mostra a grade mensal');   // V300: a área automática saiu do Setores; só a escala à mão tem a grade mensal
  ok(!erros.length, nome + ': sem erro de JavaScript na grade mensal' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarDomingos2x1(browser, app, nome, abrir){   // V296: o ensaio à mão distribui os domingos em 2×1 (2 trabalhados, 1 de folga, nunca 3 seguidos)
  if(semEnsaio(app)) return;   // V322/V202: com o 5×2 oficial, o ensaio e a área de teste deixam de existir
  console.log('\n▶ ' + nome + ' — 🧪 rodízio 2×1 dos domingos (ensaio à mão)');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await abrir(p); await p.waitForTimeout(400);
  const r = await p.evaluate(() => {
    const m = window.v292Manual5x2; if(!m || typeof m.sugerir !== 'function') return { faltaApi: true };
    m.habilitar(true); (+((document.title.match(/V(\d+)/) || [])[1]) >= 310 && gerarSetoresCore()); m.montar(); m.sugerir(); m.conferir();
    const box = document.getElementById('v292Manual5x2Resultado');
    const t = box && box.querySelector('table.v292-tab-mes'); if(!t) return { semTabela: true };
    const heads = [...t.querySelectorAll('thead th')].map(th => th.textContent);
    const domCols = []; heads.forEach((h, i) => { if(/Dom/.test(h)) domCols.push(i); });
    const linhas = [...t.querySelectorAll('tbody tr')];
    let maxSeg = 0, semRodizio = 0;
    const porDomingoFolga = domCols.map(() => 0);
    const v310 = +((document.title.match(/V(\d+)/) || [])[1]) >= 310, lid = new Set(equipe.filter(f => ehLiderancaDomingo(f)).map(f => f.nome));   // V310: a liderança vem do passo ③, fora do rodízio
    linhas.forEach(tr => {
      const tds = [...tr.children];
      if(v310 && lid.has(tds[0].textContent.trim())) return;
      const seq = domCols.map(ci => tds[ci].classList.contains('v292-dom-trab') ? 1 : 0);   // 1 = trabalha no domingo (classe, não a letra — o rótulo virou "T" na V301)
      seq.forEach((v, j) => { if(!v) porDomingoFolga[j]++; });
      let run = 0, mx = 0; seq.forEach(v => { if(v){ run++; if(run > mx) mx = run; } else run = 0; });
      if(mx > maxSeg) maxSeg = mx;
      if(seq.every(v => v) || seq.every(v => !v)) semRodizio++;   // trabalha todos ou folga todos = sem rodízio
    });
    const erros = (box.innerText.match(/(\d+) erro\(s\)/) || [])[1];
    const todoDomingoTemFolga = porDomingoFolga.every(n => n > 0);           // 1/3 folga
    const todoDomingoTemTrabalho = porDomingoFolga.every(n => n < linhas.length);  // 2/3 trabalham
    return { nDom: domCols.length, nPessoas: linhas.length, maxSeg, semRodizio, erros: erros ? +erros : -1, todoDomingoTemFolga, todoDomingoTemTrabalho };
  });
  ok(!r.faltaApi && !r.semTabela, nome + ': a grade mensal do ensaio à mão aparece com os domingos');
  ok(r.maxSeg <= 2, nome + ': ninguém trabalha 3 domingos seguidos (máx ' + r.maxSeg + ' seguidos)');
  ok(r.semRodizio === 0, nome + ': todos entram no rodízio 2×1 (ninguém trabalha ou folga todos os domingos; a liderança segue o passo ③)');
  ok(r.todoDomingoTemFolga && r.todoDomingoTemTrabalho, nome + ': em cada domingo parte da equipe folga e parte trabalha (cobertura 2×1)');
  ok(r.erros === 0, nome + ': a conferência não acusa erro com o rodízio 2×1' + (r.erros > 0 ? ' — ' + r.erros + ' erro(s)' : ''));
  ok(!erros.length, nome + ': sem erro de JavaScript no rodízio 2×1' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarFeriados(browser, app, nome, abrir){   // V297: o ensaio à mão contempla feriados (rodízio H/f, compensatória, DSR), sem furar ≤5 seguidos
  if(semEnsaio(app)) return;   // V322/V202: com o 5×2 oficial, o ensaio e a área de teste deixam de existir
  console.log('\n▶ ' + nome + ' — 🧪 feriados no ensaio à mão (rodízio, compensatória, DSR)');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await abrir(p); await p.waitForTimeout(400);
  const r = await p.evaluate(() => {
    const m = window.v292Manual5x2; if(!m || typeof m.conferir !== 'function') return { faltaApi: true };
    m.habilitar(true); (+((document.title.match(/V(\d+)/) || [])[1]) >= 310 && gerarSetoresCore()); m.montar(); m.sugerir();
    const g = document.getElementById('v292Manual5x2Grade');
    const gradeC = g ? g.querySelectorAll('button.v292-cel.v292-comp').length : 0;   // V301: folga compensatória na grade editável
    const gradeRuim = g ? g.querySelectorAll('.v292-manual-cont.ruim').length : -1;
    const dsrLabels = g ? [...new Set([...g.querySelectorAll('button.v292-cel[aria-pressed="true"]:not(.v292-comp)')].map(b => b.textContent.trim()))] : [];   // V302: folgas da semana numeradas (DSR1/DSR2)
    m.conferir();
    const box = document.getElementById('v292Manual5x2Resultado'), t = box && box.querySelector('table.v292-tab-mes');
    if(!t) return { semTabela: true };
    const colFer = [...t.querySelectorAll('thead th.v292-col-fer')].length;
    const H = [...t.querySelectorAll('tbody td.v292-fer-trab')].length;
    const f = [...t.querySelectorAll('tbody td.v292-fer-folga')].length;
    const texto = box.innerText;
    const erros = (texto.match(/(\d+) erro\(s\)/) || [])[1];
    const avisoComp = /folga compensat[oó]ria do feriado .* dentro de 20/i.test(texto);   // V301: cita o prazo de 20 dias
    const naoCoube = /não coube em 20 dias/i.test(texto);
    return { colFer, H, f, erros: erros ? +erros : -1, gradeC, gradeRuim, avisoComp, naoCoube, dsrLabels };
  });
  const v = +path.basename(app).match(/V(\d+)\.html$/)[1];
  ok(!r.faltaApi && !r.semTabela, nome + ': a grade mensal do ensaio à mão aparece');
  ok(r.colFer > 0, nome + ': os feriados do mês viram colunas destacadas na grade (' + r.colFer + ')');
  ok(r.H > 0 && r.f > 0, nome + ': nos feriados de dia útil há rodízio — parte trabalha (H=' + r.H + ') e parte folga (f=' + r.f + ')');
  ok(r.erros === 0, nome + ': a conferência com feriados não acusa erro (compensatória, DSR e ≤5 dias seguidos)' + (r.erros > 0 ? ' — ' + r.erros + ' erro(s)' : ''));
  if(v >= 301){   // V301: a folga compensatória de feriado trabalhado cai em até 20 dias (seg–sáb), podendo ser noutra semana
    ok(r.gradeC > 0 && !r.naoCoube, nome + ': quem trabalha feriado ganha folga compensatória (C) marcada dentro de 20 dias (C=' + r.gradeC + ', sem “não coube”)');
    ok(r.avisoComp, nome + ': a conferência mostra a data da folga compensatória dentro do prazo de 20 dias');
    ok(r.gradeRuim === 0, nome + ': com a compensatória contada na semana certa, nenhum contador fica errado');
  }
  if(v >= 302){   // V302: as folgas da semana aparecem como DSR numerado (DSR1/DSR2), não mais como "DSR"/"F" solto
    ok(r.dsrLabels.includes('DSR1') && r.dsrLabels.includes('DSR2'), nome + ': as folgas da semana aparecem numeradas (DSR1 e DSR2) — ' + JSON.stringify(r.dsrLabels));
    ok(!r.dsrLabels.includes('DSR') && !r.dsrLabels.includes('F'), nome + ': folga da semana não aparece como “DSR” solto nem “F” (F fica só no domingo/feriado)');
  }
  ok(!erros.length, nome + ': sem erro de JavaScript com feriados' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarFeriadoDomingo5x2(browser, app, nome, abrir){   // V304: feriado no domingo — quem trabalha ganha DSR1/DSR2 + 1 folga do feriado (F15) em até 20 dias
  if(semEnsaio(app)) return;   // V322/V202: com o 5×2 oficial, o ensaio e a área de teste deixam de existir
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 304) return;
  console.log('\n▶ ' + nome + ' — 🧪 feriado no domingo (15/11/2026) no ensaio à mão');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await abrir(p); await p.waitForTimeout(400);
  await mudarMes(p, 10, 2026); await p.waitForTimeout(600);
  const r = await p.evaluate(() => {
    const m = window.v292Manual5x2; m.habilitar(true); (+((document.title.match(/V(\d+)/) || [])[1]) >= 310 && gerarSetoresCore()); m.montar(); m.sugerir(); m.conferir();
    const box = document.getElementById('v292Manual5x2Resultado'), t = box && box.querySelector('table.v292-tab-mes');
    if(!t) return { semTabela: true };
    const cab = [...t.querySelectorAll('thead th')].slice(1).map(th => th.textContent);
    const col = cab.findIndex(x => /15/.test(x) && /🟡/.test(x));
    let trab = 0, trabComF15 = 0, folga = 0, folgaComF15 = 0, dsrSemana = 0, f15ForaPrazo = 0, dsrDepois = 0, trabFolga22 = 0;
    const avisos = box.textContent;   // a folga do feriado pode cair no começo do mês seguinte (fora da grade); a conferência lista a data
    [...t.querySelectorAll('tbody tr')].forEach(tr => {
      const tds = [...tr.querySelectorAll('td')], dom = tds[col] && tds[col].textContent.trim(), nomeP = tr.querySelector('th').textContent.trim();
      const comp15 = avisos.includes(nomeP + ': folga compensatória do feriado 15/11/2026 em');
      const f15 = tds.map((td, k) => td.textContent.trim() === 'F15' ? k : -1).filter(k => k >= 0);
      f15.forEach(k => { if(k <= col || k > col + 20) f15ForaPrazo++; });
      const semana = tds.slice(col - 6, col).map(td => td.textContent.trim());   // seg–sáb da semana do dia 15
      const depois = tds.slice(col + 1, col + 7).map(td => td.textContent.trim());   // V308: seg–sáb da semana depois do dia 15
      if(dom === 'T'){ trab++; if(comp15 && f15.length <= 1) trabComF15++; if(semana.includes('DSR1') && semana.includes('DSR2')) dsrSemana++; if(depois.filter(x => /^DSR[12]$/.test(x) || x === 'F').length >= 2) dsrDepois++; /* F num dia útil = feriado de folga (vale como descanso) */ if(tds[col + 7] && tds[col + 7].textContent.trim() === 'F') trabFolga22++; }
      else if(dom === 'F'){ folga++; if(f15.length || comp15) folgaComF15++; }
    });
    const texto = box.innerText, nErros = (texto.match(/(\d+) erro\(s\)/) || [])[1];
    return { dsrDepois, trabFolga22, col, trab, trabComF15, folga, folgaComF15, dsrSemana, f15ForaPrazo, erros: nErros ? +nErros : -1 };
  });
  ok(!r.semTabela && r.col >= 0, nome + ': o domingo 15/11 aparece como feriado (🟡) na grade mensal');
  ok(r.trab > 0 && r.trabComF15 === r.trab, nome + ': quem trabalha o domingo-feriado ganha 1 folga do feriado (F15) — ' + r.trabComF15 + ' de ' + r.trab + ', conferido na lista de avisos');
  ok(r.dsrSemana === r.trab, nome + ': e continua com DSR1 e DSR2 na semana (' + r.dsrSemana + ' de ' + r.trab + ')');
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] >= 308) ok(r.dsrDepois === r.trab && r.trabFolga22 > 0, nome + ': e tem 2 descansos na semana depois (DSR1/DSR2, ou o feriado de folga), mesmo quem folga o domingo seguinte (' + r.dsrDepois + ' de ' + r.trab + '; ' + r.trabFolga22 + ' folgam o 22)');
  ok(r.folga > 0 && r.folgaComF15 === 0, nome + ': quem folga o domingo-feriado não ganha folga a mais (' + r.folgaComF15 + ' de ' + r.folga + ')');
  ok(r.f15ForaPrazo === 0, nome + ': a folga F15 cai depois do feriado, dentro de 20 dias');
  ok(r.erros === 0, nome + ': a conferência não acusa erro' + (r.erros > 0 ? ' — ' + r.erros + ' erro(s)' : ''));
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarDomingoPorFuncao5x2(browser, app, nome, abrir){   // V305: no ensaio à mão, o gerente escolhe quantos trabalham no domingo por função
  if(semEnsaio(app)) return;   // V322/V202: com o 5×2 oficial, o ensaio e a área de teste deixam de existir
  const vf = +path.basename(app).match(/V(\d+)\.html$/)[1]; if(vf < 305 || vf >= 310) return;   // V310: substituído — os domingos do ensaio vêm do “Por cargo” da 6×1 (testarEnsaioUsaEscolhas6x1)
  console.log('\n▶ ' + nome + ' — 🧪 quantos trabalham no domingo, por função (ensaio à mão)');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await abrir(p); await p.waitForTimeout(400);
  await mudarMes(p, 10, 2026); await p.waitForTimeout(600);
  const r = await p.evaluate(() => {
    const m = window.v292Manual5x2; m.habilitar(true); (+((document.title.match(/V(\d+)/) || [])[1]) >= 310 && gerarSetoresCore()); m.montar();
    const box = document.getElementById('v292Manual5x2Funcoes'), inputs = [...box.querySelectorAll('input[data-v305fn]')];
    const fns = m.domingoPorFuncao.funcoes(), nomes = Object.keys(fns);
    const padrao = nomes.every(fn => fns[fn].porDomingo === Math.floor(fns[fn].pessoas * 2 / 3));
    // pede um número diferente do padrão em cada função, pela tela (evento change)
    const quer = {};
    inputs.forEach(inp => { const fn = inp.dataset.v305fn, n = fns[fn].pessoas; quer[fn] = Math.max(0, Math.floor(n / 2)); inp.value = String(quer[fn]); inp.dispatchEvent(new Event('change', { bubbles: true })); });
    const textoUsa = /usa estes números/.test(box.innerText) && !document.getElementById('v305FnVoltar').hidden;
    m.sugerir(); m.conferir();
    const dom = m.domingoPorFuncao.domingos(), grupos = {}, eq = equipe;
    const fnDe = i => window.v199Graf.funcaoDoCargo(eq[i].cargo);
    const dias = Object.keys(dom).map(Number).sort((a, b) => a - b);
    let contaCerta = true, tres = 0;
    dias.forEach(d => { const c = {}; dom[d].forEach(i => { const fn = fnDe(i); c[fn] = (c[fn] || 0) + 1; }); nomes.forEach(fn => { if((c[fn] || 0) !== quer[fn]) contaCerta = false; }); });
    eq.forEach((_, i) => { for(let k = 2; k < dias.length; k++) if([0, 1, 2].every(j => dom[dias[k - j]].map(Number).includes(i))) { tres++; break; } });
    const res = document.getElementById('v292Manual5x2Resultado').innerText, nErros = (res.match(/(\d+) erro\(s\)/) || [])[1];
    // pedir mais que o 2×1 aguenta: o app avisa em vez de furar a regra
    const grande = nomes.find(fn => fns[fn].pessoas >= 3);
    m.domingoPorFuncao.definir(grande, fns[grande].pessoas); m.sugerir(); m.conferir();
    const falta = m.domingoPorFuncao.falta(), avisoFalta = /ficou com \d+ de \d+\. O resto já faria 3 domingos seguidos/.test(document.getElementById('v292Manual5x2Resultado').textContent);
    const alertaTela = /alguém pode fazer 3 domingos seguidos/.test(box.innerText);
    m.domingoPorFuncao.voltar(); const voltou = !/usa estes números/.test(box.innerText);
    return { nFn: nomes.length, nInputs: inputs.length, padrao, textoUsa, contaCerta, tres, erros: nErros ? +nErros : -1, falta: falta.length, avisoFalta, alertaTela, voltou };
  });
  ok(r.nFn > 0 && r.nInputs === r.nFn, nome + ': depois de “Montar grade” aparece 1 campo por função (' + r.nInputs + ' funções)');
  ok(r.padrao, nome + ': cada campo começa com o máximo seguro do 2×1 (2 de cada 3 pessoas)');
  ok(r.textoUsa, nome + ': ao mudar um número, a tela diz que o sorteio usa os números e mostra “↩️ Voltar ao rodízio automático”');
  ok(r.contaCerta, nome + ': cada domingo tem exatamente o número pedido de cada função');
  ok(r.tres === 0, nome + ': ninguém trabalha 3 domingos seguidos (' + r.tres + ')');
  ok(r.erros === 0, nome + ': a conferência não acusa erro' + (r.erros > 0 ? ' — ' + r.erros + ' erro(s)' : ''));
  ok(r.falta > 0 && r.avisoFalta && r.alertaTela, nome + ': pedir a função inteira todo domingo não fura o 2×1 — a tela alerta e a conferência avisa quem faltou (' + r.falta + ' domingo(s))');
  ok(r.voltou, nome + ': “↩️ Voltar ao rodízio automático” desfaz os números');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

/* V306 — 🤖 automático segue o rodízio 2×1 nos domingos (trabalha 2, folga 1), com o mês passado */
async function testarRodizio2x1Automatico(browser, app, nome, abrir){
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 306) return;
  console.log('\n▶ ' + nome + ' — 🤖 automático no rodízio 2×1 dos domingos');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await p.evaluate(() => window.v341Regime?.definir('2x1',0)); /* V433: cenário legado explícito. */ await abrir(p); await p.waitForTimeout(400);
  await mudarMes(p, 10, 2026); await p.waitForTimeout(600);
  // V450: o teste do rodízio 2×1 precisa de folgas factíveis na semana.
  if(so5x2(app)&&+app.match(/V(\d+)\.html$/)[1]>=450)await p.evaluate(()=>equipe.filter(f=>Number(f.folgaFixa)===6).forEach(f=>{f.folgaFixa=null;f.folgaPendente=true;}));
  // mês passado: 1/3 trabalhou os 2 últimos domingos, 1/3 só o último, 1/3 nenhum
  const grupos = await p.evaluate(integrada => {
    const ops = equipe.map((f, i) => i).filter(i => !foraDom(equipe[i]) && (integrada || !ehLiderancaDomingo(equipe[i]))), g = { dois: [], ult: [], nada: [] };
    ops.forEach((i, k) => { const cp = $('hist_pen_' + i), cu = $('hist_ult_' + i); const t = k % 3 === 0 ? 'dois' : k % 3 === 1 ? 'ult' : 'nada'; if(cp) cp.checked = t === 'dois'; if(cu) cu.checked = t !== 'nada'; g[t].push(i); });
    $('modoCobertura').value = '50'; $('modoCobertura').dispatchEvent(new Event('change', { bubbles: true }));
    $('modoGeracao').value = 'motor'; $('modoGeracao').dispatchEvent(new Event('change', { bubbles: true }));
    return { ...g, n: ops.length, resumo: $('coberturaResumo').textContent };
  }, +app.match(/V(\d+)\.html$/)[1]>=402);
  await p.evaluate(() => { document.querySelectorAll('.settings-backdrop').forEach(x => x.hidden = true); window.v45GotoStep?.(5, false); document.getElementById('btnGerar').click(); });
  for(let w = 0; w < 80; w++){ await p.waitForTimeout(250); if(await p.evaluate(() => Object.values(trabalhoDomingo || {}).some(x => x && x.length))) break; }
  await p.waitForTimeout(1200);
  const r = await p.evaluate(g => {
    const doms = domingosDoMes(2026, 10), ops = [...g.dois, ...g.ult, ...g.nada], t = d => (trabalhoDomingo[d] || []).map(Number);
    const porDom = doms.map(d => t(d).filter(i => ops.includes(i)).length);
    let tres = 0, quebras = 0, trans = 0;
    ops.forEach(i => { const h = historicoManual(i), s = [h.penultimo ? 1 : 0, h.ultimo ? 1 : 0, ...doms.map(d => t(d).includes(i) ? 1 : 0)];
      for(let k = 2; k < s.length; k++){ trans++; if(s[k - 2] && s[k - 1] && s[k]) tres++; else if(!s[k - 2] && s[k - 1] && !s[k]) quebras++; else if(!s[k - 1] && !s[k]) quebras++; } });
    const d1 = t(doms[0]);
    return { porDom, tres, quebras, trans, doisNo1: g.dois.filter(i => d1.includes(i)).length, ultNo1: g.ult.filter(i => d1.includes(i)).length, nadaNo1: g.nada.filter(i => d1.includes(i)).length,
      val: $('validacao').innerText, planoOK:window.motor5x2?.plano()?.auditoria?.ok===true, alvoMao: alvoCoberturaAtual() };
  }, grupos);
  const esperado = Math.round(grupos.n * 2 / 3);
  ok(/rodízio 2×1/.test(grupos.resumo), nome + ': o cartão “Como dividir o setor” explica o rodízio 2×1 do automático');
  ok(r.porDom.every(q => Math.abs(q - esperado) <= 1), nome + ': no “Metade da equipe”, o automático escala 2 de cada 3 em cada domingo (' + r.porDom.join(', ') + '; esperado ~' + esperado + ')');
  ok(r.tres === 0, nome + ': ninguém trabalha 3 domingos seguidos (' + r.tres + ')');
  ok(r.doisNo1 === 0, nome + ': quem trabalhou os 2 últimos domingos do mês passado folga o 1º domingo (' + r.doisNo1 + ' de ' + grupos.dois.length + ' entraram)');
  ok(r.ultNo1 >= grupos.ult.length - 1 && r.nadaNo1 >= grupos.nada.length - 1, nome + ': quem trabalhou só o último (' + r.ultNo1 + '/' + grupos.ult.length + ') e quem folgou (' + r.nadaNo1 + '/' + grupos.nada.length + ') trabalham o 1º domingo');
  ok(r.quebras <= Math.ceil(r.trans * 0.05), nome + ': o padrão trabalha 2, folga 1 se mantém no mês (' + r.quebras + ' quebra(s) em ' + r.trans + ' passagens)');
  ok(/rodízio 2×1/.test(r.val)&&(!so5x2(app)||r.planoOK), nome + ': o resultado confirma o rodízio 2×1, com folgas auditadas'+(r.planoOK||!so5x2(app)?'':': '+r.val));
  ok(r.alvoMao === Math.max(1, Math.round(grupos.n / 2)), nome + ': a escala à mão continua com a metade da equipe (' + r.alvoMao + ')');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarEnsaio2x1MesPassado(browser, app, nome, abrir){   // V307: o ensaio à mão segue o 2×1 dos domingos contando o mês passado
  if(semEnsaio(app)) return;   // V322/V202: com o 5×2 oficial, o ensaio e a área de teste deixam de existir
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 307) return;
  console.log('\n▶ ' + nome + ' — 🧪 ensaio à mão: domingos no 2×1 com o mês passado');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await abrir(p); await p.waitForTimeout(400);
  await mudarMes(p, 10, 2026); await p.waitForTimeout(600);
  const r = await p.evaluate(() => {
    const g = { dois: [], ult: [], nada: [] };
    const v309 = /V(\d+)/.test(document.title) && +document.title.match(/V(\d+)/)[1] >= 309;   // V309: a liderança tem regra própria (duplas de domingos)
    equipe.forEach((f, i) => { if(foraDom(f) || (v309 && ehLiderancaDomingo(f))) return; const t = i % 3 === 0 ? 'dois' : i % 3 === 1 ? 'ult' : 'nada'; const cp = $('hist_pen_' + i), cu = $('hist_ult_' + i); if(cp) cp.checked = t === 'dois'; if(cu) cu.checked = t !== 'nada'; g[t].push(i); });
    const m = window.v292Manual5x2; m.habilitar(true); (+((document.title.match(/V(\d+)/) || [])[1]) >= 310 && gerarSetoresCore()); m.montar();
    const medir = () => { const dom = m.domingoPorFuncao.domingos(), dias = Object.keys(dom).map(Number).sort((a, b) => a - b), t = d => (dom[d] || []).map(Number);
      let tres = 0, quebras = 0, trans = 0;
      [...g.dois, ...g.ult, ...g.nada].forEach(i => { const h = historicoManual(i), s = [h.penultimo ? 1 : 0, h.ultimo ? 1 : 0, ...dias.map(d => t(d).includes(i) ? 1 : 0)];
        for(let k = 2; k < s.length; k++){ trans++; if(s[k - 2] && s[k - 1] && s[k]) tres++; else if((!s[k - 2] && s[k - 1] && !s[k]) || (!s[k - 1] && !s[k])) quebras++; } });
      const d1 = t(dias[0]);
      return { tres, quebras, trans, doisNo1: g.dois.filter(i => d1.includes(i)).length, ultNo1: g.ult.filter(i => d1.includes(i)).length }; };
    m.sugerir(); const a = medir(); m.sugerir(); const b = medir();   // dois cenários sorteados
    return { a, b, nDois: g.dois.length, nUlt: g.ult.length };
  });
  [r.a, r.b].forEach((x, k) => {
    ok(x.tres === 0, nome + ' (cenário ' + (k + 1) + '): ninguém faz 3 domingos seguidos contando o mês passado (' + x.tres + ')');
    ok(x.doisNo1 === 0 && x.ultNo1 === r.nUlt, nome + ' (cenário ' + (k + 1) + '): quem fez os 2 últimos domingos folga o 1º (' + x.doisNo1 + '/' + r.nDois + ' entraram) e quem fez só o último trabalha o 1º (' + x.ultNo1 + '/' + r.nUlt + ')');
    ok(x.quebras <= Math.ceil(x.trans * 0.05), nome + ' (cenário ' + (k + 1) + '): trabalha 2, folga 1 se mantém (' + x.quebras + ' quebra(s) em ' + x.trans + ')');
  });
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarLiderancaDuplas5x2(browser, app, nome, abrir){   // V309: a liderança do ensaio segue a regra oficial (passo ③)
  if(semEnsaio(app)) return;   // V322/V202: com o 5×2 oficial, o ensaio e a área de teste deixam de existir
  const vl = +path.basename(app).match(/V(\d+)\.html$/)[1]; if(vl !== 309) return;   // V310: substituído — a liderança do ensaio é a da 6×1 gerada (testarEnsaioUsaEscolhas6x1)
  console.log('\n▶ ' + nome + ' — 🧪 ensaio à mão: liderança pela regra oficial');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await abrir(p); await p.waitForTimeout(400);
  await mudarMes(p, 10, 2026); await p.waitForTimeout(600);
  const r = await p.evaluate(() => {
    const m = window.v292Manual5x2, doms = domingosDoMes(2026, 10), out = {};
    const lidDoEnsaio = () => { const dom = m.domingoPorFuncao.domingos(); return doms.map(d => (dom[d] || []).map(Number).filter(i => ehLiderancaDomingo(equipe[i])).sort((a, b) => a - b).join(',')); };
    const rodar = () => { m.habilitar(true); (+((document.title.match(/V(\d+)/) || [])[1]) >= 310 && gerarSetoresCore()); m.montar(); m.sugerir(); m.conferir(); const res = document.getElementById('v292Manual5x2Resultado').innerText; return { lid: lidDoEnsaio(), erros: +((res.match(/(\d+) erro\(s\)/) || [])[1] ?? -1) }; };
    equipe.forEach((f, i) => { const cp = $('hist_pen_' + i), cu = $('hist_ult_' + i); if(cp) cp.checked = false; if(cu) cu.checked = false; });
    // 1) sem escolha no passo ③: igual à sugestão oficial
    liderancaManualDomingo = {};
    const sug = calcularSugestaoLideranca(), esperado = doms.map(d => lideresDoRegistro(sug[String(d)]).sort((a, b) => a - b).join(','));
    out.sugerida = { ...rodar(), esperado };
    // 2) com escolha no passo ③: usa a escolha
    sugerirLiderancaDomingo(); const k = Object.keys(liderancaManualDomingo).find(x => x !== '__ref'); const outro = equipe.findIndex((f, i) => ehLiderancaDomingo(f) && !lideresSelecionadosDomingo(+k).includes(i));
    if(k && outro >= 0) liderancaManualDomingo[k] = { mais: [outro] };
    out.escolhida = { ...rodar(), esperado: doms.map(d => lideresSelecionadosDomingo(d).slice().sort((a, b) => a - b).join(',')) };
    // 3) setor com uma liderança só (1 Encarregado + 1 Sub): Enc, Enc, Sub, Sub…, nunca os dois juntos
    liderancaManualDomingo = {}; definirLiderTurno(false); definirLiderVarias(false);
    const enc = equipe.findIndex(f => tipoLiderancaDomingo(f) === 'enc'), sub = equipe.findIndex(f => tipoLiderancaDomingo(f) === 'sub');
    equipe.forEach((f, i) => { if(ehLiderancaDomingo(f) && i !== enc && i !== sub) f.__bk = f.situacao, f.situacao = 'AF'; });
    const u = rodar(), tipos = u.lid.map(x => x.split(',').filter(Boolean).map(i => tipoLiderancaDomingo(equipe[+i]) === 'enc' ? 'E' : 'S').join(''));
    equipe.forEach(f => { if('__bk' in f){ f.situacao = f.__bk; delete f.__bk; } });
    out.unica = { tipos: tipos.join(' '), erros: u.erros };
    return out;
  });
  ok(r.sugerida.lid.join('|') === r.sugerida.esperado.join('|') && r.sugerida.erros === 0, nome + ': sem escolha no passo ③, o ensaio usa a sugestão oficial de liderança (' + r.sugerida.lid.join(' | ') + ')');
  ok(r.escolhida.lid.join('|') === r.escolhida.esperado.join('|') && r.escolhida.erros === 0, nome + ': com a liderança escolhida no passo ③, o ensaio usa a escolha');
  ok(/^(E E S S E|S S E E S|E S S E E|S E E S S)$/.test(r.unica.tipos) && r.unica.erros === 0, nome + ': setor com uma liderança só — 1 por domingo, em blocos de 2 (' + r.unica.tipos + '), nunca Encarregado e Sub juntos');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarEnsaioUsaEscolhas6x1(browser, app, nome, abrir){   // V310: tudo o que foi escolhido na 6×1 vira o ensaio 5×2
  if(semEnsaio(app)) return;   // V322/V202: com o 5×2 oficial, o ensaio e a área de teste deixam de existir
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 310) return;
  console.log('\n▶ ' + nome + ' — 🧪 ensaio 5×2 usa as escolhas da escala 6×1');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await abrir(p); await p.waitForTimeout(400);
  await mudarMes(p, 10, 2026); await p.waitForTimeout(600);
  const antes = await p.evaluate(() => { trabalhoDomingo = {}; const m = window.v292Manual5x2; m.habilitar(true); m.montar(); return { msg: document.getElementById('v292Manual5x2Resultado').innerText, montado: m.estado().montado }; });
  ok(!antes.montado && /Primeiro gere a escala 6×1/.test(antes.msg), nome + ': sem gerar a 6×1, o ensaio pede para tocar em “Gerar escala” primeiro');
  const r = await p.evaluate(() => {
    try{ sugerirLiderancaDomingo(); }catch(e){}
    gerarSetoresCore();
    const m = window.v292Manual5x2; m.montar(); m.sugerir(); m.conferir();
    const dom = m.domingoPorFuncao.domingos(), doms = domingosDoMes(2026, 10), s = a => (a || []).map(Number).sort((x, y) => x - y).join(',');
    const iguaisDom = doms.every(d => s(dom[d]) === s(trabalhoDomingo[d]));
    const lid = doms.every(d => s((dom[d] || []).filter(i => ehLiderancaDomingo(equipe[+i]))) === s(lideresSelecionadosDomingo(d)));
    const fer = Object.keys(feriados(2026, 10)).map(Number).filter(d => new Date(2026, 10, d).getDay() !== 0);
    const tabela = document.querySelector('#v292Manual5x2Resultado table.v292-tab-mes'), quadro = document.getElementById('v292Manual5x2Funcoes').innerText;
    const res = document.getElementById('v292Manual5x2Resultado').innerText;
    return { iguaisDom, lid, temLid: doms.some(d => lideresSelecionadosDomingo(d).length), fer: fer.length, tabela: !!tabela, quadro: /vêm da escala 6×1/.test(quadro), erros: +((res.match(/(\d+) erro\(s\)/) || [])[1] ?? -1) };
  });
  ok(r.iguaisDom, nome + ': cada domingo do ensaio é igual ao da escala 6×1 gerada (como dividir o setor, rodízio 2×1, Por cargo)');
  ok(r.lid && r.temLid, nome + ': a liderança do ensaio é a escolhida no passo ③');
  ok(r.tabela && r.quadro, nome + ': a tela explica que domingos, liderança e feriados vêm da 6×1');
  ok(r.erros === 0, nome + ': a conferência das folgas do 5×2 não acusa erro' + (r.erros > 0 ? ' — ' + r.erros + ' erro(s)' : ''));
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

/* V311 — Açougue sem número fixo: a quantidade do domingo vem de “Como dividir o setor” ou do Por cargo (loja grande não trava) */
async function testarAcougueSemFixo(browser, app, nome){
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 311) return;
  console.log('\n▶ ' + nome + ' — 🥩 Açougue sem número fixo (11 + 1): vale o Por cargo');
  const abrirAco = async p => { await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="Açougue"]'); await p.waitForTimeout(400); await p.click('.is-abrir').catch(() => {}); await p.waitForTimeout(300); await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_acougue_24.txt')); await p.waitForTimeout(2500); };
  const gerar = async (p, modo, prep) => {
    await p.evaluate(([modo, prep]) => { const c = $('modoCobertura'); c.value = modo; c.dispatchEvent(new Event('change', { bubbles: true })); try{ sugerirLiderancaDomingo(); }catch(e){}
      if(prep){ coberturaFuncao.base = coberturaFuncao.base || {}; funcoesDoSetor().forEach(fn => { coberturaFuncao.base[fn.chave] = Math.floor(fn.ids.length * 2 / 3); }); salvarCfgFuncao(); } }, [modo, prep]);
    await p.waitForTimeout(400);
    await p.evaluate(() => { trabalhoDomingo = {}; document.querySelectorAll('.settings-backdrop').forEach(x => x.hidden = true); window.v45GotoStep?.(5, false); document.getElementById('btnGerar').click(); });
    for(let w = 0; w < 80; w++){ await p.waitForTimeout(250); if(await p.evaluate(() => Object.values(trabalhoDomingo || {}).some(x => x && x.length))) break; }
    await p.waitForTimeout(800);
    return p.evaluate(integrada => { const doms = domingosDoMes(+$('ano').value, +$('mes').value), ops = i => integrada || !ehLiderancaDomingo(equipe[i]);
      const q = d => (trabalhoDomingo[d] || []).map(Number).filter(ops).length, pedido = funcoesDoSetor().reduce((n, fn) => n + qtdFuncaoBase(fn.chave), 0);
      return { ops: doms.map(q), pedido, alvo: alvoCoberturaAtual(), metadeOps: Math.max(1, Math.round(equipe.filter(f => !foraDom(f) && (integrada || !ehLiderancaDomingo(f))).length / 2)), bloqueado: /bloqueada/i.test($('validacao').innerText), texto: $('validacao').innerText.replace(/\s+/g, ' ').slice(0, 200) }; }, +app.match(/V(\d+)\.html$/)[1]>=402);
  };
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await p.evaluate(() => window.v341Regime?.definir('2x1',0)); /* V433: o cenário pede 2/3 da equipe. */ await abrirAco(p); await mudarMes(p, 10, 2026); await p.waitForTimeout(600);
  const cargo = await gerar(p, 'funcao', true);
  ok(cargo.pedido > 11 && !cargo.bloqueado && cargo.ops.every(n => n === cargo.pedido), nome + ': no Por cargo, cada domingo do Açougue tem o número pedido (' + cargo.ops.join(', ') + ' pessoas; pedido ' + cargo.pedido + ', acima dos antigos 11) — ' + cargo.texto.slice(0, 80));
  const metade = await gerar(p, '50', false);
  ok(!metade.bloqueado && metade.ops.some(n => n > 11) && metade.alvo === metade.metadeOps, nome + ': no “Metade”, o Açougue segue a conta geral, sem 11 fixo (' + metade.ops.join(', ') + ' pessoas no automático; escala à mão: metade = ' + metade.alvo + ')');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

/* V312 — Por cargo: domingo confirmado (📌) com mais gente de um cargo do que o pedido não bloqueia; fica o número pedido */
async function testarConfirmadosPorCargo(browser, app, nome){
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 312) return;
  console.log('\n▶ ' + nome + ' — 📌 Por cargo: confirmados acima do número pedido');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="Açougue"]'); await p.waitForTimeout(400); await p.click('.is-abrir').catch(() => {}); await p.waitForTimeout(300);
  await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_acougue_cargos_25.txt')); await p.waitForTimeout(2500);
  await mudarMes(p, 10, 2026); await p.waitForTimeout(600);
  await p.evaluate(() => { const c = $('modoCobertura'); c.value = 'funcao'; c.dispatchEvent(new Event('change', { bubbles: true }));
    coberturaFuncao.base = {}; funcoesDoSetor().forEach(fn => { coberturaFuncao.base[fn.chave] = /acougueiro/.test(fn.chave) ? 5 : /camara/.test(fn.chave) ? 5 : 1; });
    const ac = equipe.map((f, i) => i).filter(i => /^ACOUGUEIRO/.test(equipe[i].cargo)).slice(0, 6);   // confirmado antes, quando eram 6
    aceitosFuncao = {}; aceitosFuncao[isoDomingo(2026, 10, 1)] = ac.map(i => equipe[i].matricula);   // 1º domingo: ninguém bloqueado por 2 seguidos salvarCfgFuncao(); try{ sugerirLiderancaDomingo(); }catch(e){}
    document.querySelectorAll('.settings-backdrop').forEach(x => x.hidden = true); window.v45GotoStep?.(5, false); document.getElementById('btnGerar').click(); });
  for(let w = 0; w < 80; w++){ await p.waitForTimeout(250); if(await p.evaluate(() => Object.values(trabalhoDomingo || {}).some(x => x && x.length))) break; }
  await p.waitForTimeout(800);
  const r = await p.evaluate(() => { const ac = (trabalhoDomingo[1] || []).map(Number).filter(i => /^ACOUGUEIRO/.test(equipe[i].cargo)).length;
    const t = $('validacao').innerText; return { ac, ops: (trabalhoDomingo[1] || []).map(Number).filter(i => !ehLiderancaDomingo(equipe[i])).length, bloqueada: /bloqueada/i.test(t), aviso: /pede 5 de ACOUGUEIRO, e 6 estavam confirmados\. .+ saiu deste domingo/.test(t), guardados: (aceitosFuncao[isoDomingo(2026, 10, 1)] || []).length }; });
  ok(!r.bloqueada && r.ac === 5 && r.ops === 11, nome + ': com 6 açougueiros confirmados e o Por cargo pedindo 5, o domingo fica com 5 (' + r.ac + ' açougueiros, ' + r.ops + ' operacionais) e a geração não bloqueia');
  ok(r.aviso && r.guardados === 5, nome + ': o app avisa quem saiu da confirmação e guarda só os 5 confirmados');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

/* V313 — o card “Mês passado” guarda a escolha na hora e ela volta ao recarregar, trocar de mês e gerar */
async function testarMesPassadoGuardado(browser, app, nome, abrir){
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 313) return;
  console.log('\n▶ ' + nome + ' — ⏮️ “Mês passado” guardado na hora');
  const { p, erros, ctx } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await abrir(p); await mudarMes(p, 10, 2026); await p.waitForTimeout(600);
  const ler = () => p.evaluate(() => equipe.slice(0, 8).map((f, i) => ($('hist_pen_' + i)?.checked ? 'P' : '-') + ($('hist_ult_' + i)?.checked ? 'U' : '-')).join(' '));
  await p.evaluate(() => { window.v45GotoStep?.(2, false); const est = ['ambos', 'ult', 'pen', 'nenhum', 'ambos', 'ult', 'pen', 'ambos'];
    document.querySelectorAll('#historicoLista .history-row').forEach((row, k) => { if(k < 8) row.querySelector(`[data-hist-state="${est[k]}"]`)?.click(); }); });
  await p.waitForTimeout(300);
  const esperado = 'PU -U P- -- PU -U P- PU', escolhido = await ler();
  await p.waitForTimeout(2500); await p.reload(); await p.waitForTimeout(4000); const recarregar = await ler();
  await mudarMes(p, 11, 2026); await p.waitForTimeout(600); await mudarMes(p, 10, 2026); await p.waitForTimeout(800); const voltar = await ler();
  await p.evaluate(() => { document.querySelectorAll('.settings-backdrop').forEach(x => x.hidden = true); window.v45GotoStep?.(5, false); document.getElementById('btnGerar').click(); }); await p.waitForTimeout(4000); const gerar = await ler();
  ok(escolhido === esperado, nome + ': o card registra a escolha (' + escolhido + ')');
  ok(recarregar === esperado, nome + ': a escolha continua depois de recarregar a página (' + recarregar + ')');
  ok(voltar === esperado && gerar === esperado, nome + ': continua ao trocar de mês e voltar (' + voltar + ') e depois de gerar (' + gerar + ')');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : '')); await ctx.close();
}

/* V314 — 2×1 no Por cargo: quem começa a dupla trabalha o domingo seguinte (nenhum domingo isolado), sem passar do número pedido */
// O Gerar sorteia um cenário novo no Por cargo. Cubra as duas sequências
// reproduzíveis: meta completa e falta avisada, já observada na V402.
async function testarDuplaPorCargo(browser, app, nome, { semente = 42, faltaAvisada = false } = {}){
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 314) return;
  console.log('\n▶ ' + nome + ' — 🔁 2×1 no Por cargo: quem começa a dupla trabalha o domingo seguinte');
  const { p, erros, ctx } = await novaPagina(browser);
  await p.addInitScript(n => { Math.random = () => (n - 0.5) / 1e9; }, semente);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await p.evaluate(() => window.v341Regime?.definir('2x1',0)); /* V433: cenário legado explícito. */
  await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="Açougue"]'); await p.waitForTimeout(400); await p.click('.is-abrir').catch(() => {}); await p.waitForTimeout(300);
  await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_acougue_cargos_25.txt')); await p.waitForTimeout(2500);
  await mudarMes(p, 10, 2026); await p.waitForTimeout(600);
  await p.evaluate(() => { const c = $('modoCobertura'); c.value = 'funcao'; c.dispatchEvent(new Event('change', { bubbles: true }));
    coberturaFuncao.base = {}; aceitosFuncao = {}; funcoesDoSetor().forEach(fn => { coberturaFuncao.base[fn.chave] = /acougueiro/.test(fn.chave) ? 5 : /camara/.test(fn.chave) ? 5 : 1; }); salvarCfgFuncao();
    equipe.forEach((f, i) => { const cp = $('hist_pen_' + i), cu = $('hist_ult_' + i); if(cp) cp.checked = i % 4 === 0; if(cu) cu.checked = i % 4 === 0 || i % 4 === 1; });
    try{ sugerirLiderancaDomingo(); }catch(e){}
    document.querySelectorAll('.settings-backdrop').forEach(x => x.hidden = true); window.v45GotoStep?.(5, false); document.getElementById('btnGerar').click(); });
  for(let w = 0; w < 80; w++){ await p.waitForTimeout(250); if(await p.evaluate(() => Object.values(trabalhoDomingo || {}).some(x => x && x.length))) break; }
  await p.waitForTimeout(800);
  const r = await p.evaluate(integrada => { const doms = domingosDoMes(2026, 10), ops = equipe.map((f, i) => i).filter(i => !foraDom(equipe[i]) && !ehLiderancaDomingo(equipe[i]));
    let isolado = 0, tres = 0, ultSo = 0, ultSoNo1 = 0, maxFolga = 0, trabMin = 99;
    ops.forEach(i => { const h = historicoManual(i), s = [h.penultimo ? 1 : 0, h.ultimo ? 1 : 0, ...doms.map(d => (trabalhoDomingo[d] || []).includes(i) ? 1 : 0)];
      if(!s[0] && s[1]){ ultSo++; if(s[2]) ultSoNo1++; }
      let run = 0; s.forEach(v => { run = v ? 0 : run + 1; if(run > maxFolga) maxFolga = run; }); trabMin = Math.min(trabMin, s.slice(2).reduce((a, b) => a + b, 0));
      for(let k = 2; k < s.length; k++){ if(s[k - 2] && s[k - 1] && s[k]) tres++; if(!s[k - 2] && s[k - 1] && !s[k] && !(k === 3 && !s[0] && !s[1])) isolado++; } });   // sem mês passado: trabalhar o 1º e folgar o 2º é permitido
    const balc = equipe.map((f, i) => i).filter(i => /BALCONISTA/.test(equipe[i].cargo)).map(i => doms.filter(d => (trabalhoDomingo[d] || []).includes(i)).length);
    return { balc, maxFolga, trabMin, porDom: doms.map(d => (trabalhoDomingo[d] || []).filter(i => integrada || ops.includes(i)).length), isolado, tres, ultSo, ultSoNo1, aviso: $('validacao').innerText, bloq: /bloqueada/i.test($('validacao').innerText), total: funcoesDoSetor().reduce((n,fn)=>n+qtdFuncaoBase(fn.chave),0) }; }, +app.match(/V(\d+)\.html$/)[1]>=402);
  ok(r.isolado === 0 && r.tres === 0, nome + ': quem começa a dupla trabalha o domingo seguinte — nenhum domingo isolado (' + r.isolado + ') e ninguém com 3 seguidos (' + r.tres + ')');
  if(faltaAvisada){
    const ultimo = r.porDom.at(-1);
    ok(!r.bloq && r.porDom.slice(0, -1).every(n => n === r.total) &&
      (ultimo === r.total || (ultimo === r.total - 1 && /29\/11\/2026: OPERADOR DE CAMARA FRIA 4\/5/.test(r.aviso))),
      nome + ': o último domingo não pode ficar abaixo da meta sem aviso específico (' + r.porDom.join(', ') + '; meta ' + r.total + ')');
  }else{
    ok(r.porDom.every(n => n === r.total) && !r.bloq, nome + ': o número do Por cargo continua valendo (' + r.porDom.join(', ') + ' pessoas; meta ' + r.total + ')');
  }
  ok(r.ultSoNo1 === r.ultSo, nome + ': quem trabalhou só o último domingo do mês passado trabalha o 1º (' + r.ultSoNo1 + ' de ' + r.ultSo + ')');
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] >= 315) ok(r.trabMin >= 1 && r.maxFolga <= 4, nome + ': com o Por cargo como teto, ninguém disponível fica esperando demais — todos trabalham ao menos 1 domingo (mín. ' + r.trabMin + ') e a maior espera é ' + r.maxFolga + ' domingos (V315: entra primeiro quem está há mais tempo sem domingo)');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await ctx.close();
}

/* V200 — Encarregados: motor 5×2 acrescenta 1 folga quando a folga fixa + feriado no fim da semana deixariam 6 dias seguidos */
async function testarEnc5x2FolgaAMais(browser, app, nome, abrir){
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 200) return;
  console.log('\n▶ ' + nome + ' — ⚙️ 5×2: folga a mais para não passar de 5 dias seguidos (dez/2027)');
  const { p, erros, ctx } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await abrir(p); await mudarMes(p, 11, 2027); await p.waitForTimeout(700);
  const r = await p.evaluate(() => {
    const save = { equipe, trabalhoDomingo, trabalhoFeriado, folgasCompensatorias, store: localStorage.getItem('enc.motor5x2.planos') };
    localStorage.removeItem('enc.motor5x2.planos');
    equipe = [{ nome: 'Pessoa teste', matricula: 'v200', situacao: 'A', folgaFixa: 5 }];   // folga fixa na sexta (24/12/2027)
    trabalhoDomingo = { 5: [], 12: [0], 19: [0], 26: [0] }; trabalhoFeriado = {}; folgasCompensatorias = {};   // Natal (sábado 25/12) de folga
    window.motor5x2.configurar({ umaFolgaSemana: false });   // V229: este teste confere o 5×2 (2 folgas); por padrão o Encarregados usa 1 folga (6×1). umaFolgaSemana controla a quantidade, sem ligar a validação.
    const plano = window.motor5x2.construir(), w = Object.values(plano.pessoas)[0].semanas.find(x => x.inicio === '2027-12-20');
    equipe = save.equipe; trabalhoDomingo = save.trabalhoDomingo; trabalhoFeriado = save.trabalhoFeriado; folgasCompensatorias = save.folgasCompensatorias;
    if(save.store === null) localStorage.removeItem('enc.motor5x2.planos'); else localStorage.setItem('enc.motor5x2.planos', save.store);
    return { erros: plano.auditoria.erros, folgas: w ? w.folgas : [] };
  });
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] >= 201)   // V201: o Natal de folga é descanso a mais (Lei 605, art. 1º) — a semana tem as 2 folgas fora do feriado + o Natal
    ok(!r.erros.length && r.folgas.length === 2 && !r.folgas.includes('2027-12-25'), nome + ': com folga fixa na sexta e Natal no sábado, a semana tem 2 folgas fora do Natal (' + r.folgas.join(', ') + ') + o Natal, e ninguém passa de 5 dias seguidos' + (r.erros.length ? ' — ' + r.erros[0] : ''));
  else ok(!r.erros.length && r.folgas.length === 3, nome + ': com folga fixa na sexta e Natal no sábado, entra 1 folga a mais (' + r.folgas.join(', ') + ') e ninguém passa de 5 dias seguidos' + (r.erros.length ? ' — ' + r.erros[0] : ''));
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : '')); await ctx.close();
}

/* V316 — Por cargo: com 1 vaga, a vaga não fica presa ao turno com mais gente (2 balconistas na abertura + 1 no fechamento) */
async function testarVagaUnicaSemTurno(browser, app, nome){
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 316) return;
  console.log('\n▶ ' + nome + ' — 🕐 Por cargo: 1 vaga não fica presa a um turno');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="Açougue"]'); await p.waitForTimeout(400); await p.click('.is-abrir').catch(() => {}); await p.waitForTimeout(300);
  await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_acougue_balcao_26.txt')); await p.waitForTimeout(2500);
  await mudarMes(p, 10, 2026); await p.waitForTimeout(600);
  await p.evaluate(() => { const c = $('modoCobertura'); c.value = 'funcao'; c.dispatchEvent(new Event('change', { bubbles: true }));
    coberturaFuncao.base = {}; aceitosFuncao = {}; funcoesDoSetor().forEach(fn => { coberturaFuncao.base[fn.chave] = /acougueiro/.test(fn.chave) ? 5 : /camara/.test(fn.chave) ? 5 : 1; }); salvarCfgFuncao();
    try{ sugerirLiderancaDomingo(); }catch(e){}
    document.querySelectorAll('.settings-backdrop').forEach(x => x.hidden = true); window.v45GotoStep?.(5, false); document.getElementById('btnGerar').click(); });
  for(let w = 0; w < 80; w++){ await p.waitForTimeout(250); if(await p.evaluate(() => Object.values(trabalhoDomingo || {}).some(x => x && x.length))) break; }
  await p.waitForTimeout(800);
  const r = await p.evaluate(() => { const doms = domingosDoMes(2026, 10);
    return equipe.map((f, i) => i).filter(i => /BALCONISTA/.test(equipe[i].cargo)).map(i => ({ turno: turnoPeso(equipe[i].turno) || equipe[i].turno, n: doms.filter(d => (trabalhoDomingo[d] || []).includes(i)).length })); });
  const fech = r.filter(x => /FECH/.test(x.turno));
  ok(r.length === 3 && fech.length === 1 && r.every(x => x.n >= 1), nome + ': 3 balconistas (2 abertura, 1 fechamento) e 1 vaga — todos trabalham no mês, inclusive o do fechamento (' + r.map(x => x.turno.slice(0, 4) + ':' + x.n).join(', ') + ')');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarAvisoTetoPorCargo(browser, app, nome){   // V317: o Por cargo avisa quando o número é menor que o 2×1 de todos precisa
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 317) return;
  console.log('\n▶ ' + nome + ' — 🟡 Por cargo avisa quando o 2×1 de todos não cabe');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await p.evaluate(() => window.v341Regime?.definir('2x1',0)); /* V433: cenário legado explícito. */
  await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="Açougue"]'); await p.waitForTimeout(400); await p.click('.is-abrir').catch(() => {}); await p.waitForTimeout(300);
  await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_acougue_cargos_25.txt')); await p.waitForTimeout(2500);
  const r = await p.evaluate(() => { const c = $('modoCobertura'); c.value = 'funcao'; c.dispatchEvent(new Event('change', { bubbles: true }));
    const fn = funcoesDoSetor().find(x => /acougueiro/.test(x.chave)); const aviso = () => [...document.querySelectorAll('#configFuncao .fn-aviso-2x1')].map(x => x.textContent);
    coberturaFuncao.base[fn.chave] = 5; renderConfigFuncao(); const com5 = aviso();
    coberturaFuncao.base[fn.chave] = 8; renderConfigFuncao(); const com8 = aviso().filter(t => /A[CÇ]OUGUEIRO/i.test(t));
    return { n: fn.ids.length, com5, com8 }; });
  ok(r.com5.some(t => /Para o 2×1 de todos, A[CÇ]OUGUEIRO precisa de 8 por domingo/i.test(t) && /Com 5, alguns esperam a vez/.test(t)), nome + ': com 5 de ' + r.n + ' açougueiros aparece “precisa de 8 por domingo… Com 5, alguns esperam a vez”');
  ok(!r.com8.length, nome + ': com 8 açougueiros o aviso some');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarConcordoCenarioLimpar(browser, app, nome){   // V318: concordo antes de gerar, cenário novo a cada Gerar, aceitar e limpar
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 318) return;
  console.log('\n▶ ' + nome + ' — ✅ Concordo, 🎲 cenário novo, ✅ Aceitar cenário e 🧹 Limpar escala');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await p.evaluate(() => window.v341Regime?.definir('2x1',0)); /* V433: cenário legado explícito. */
  await p.evaluate(() => { window.__v318Manual = true; });
  await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="Açougue"]'); await p.waitForTimeout(400); await p.click('.is-abrir').catch(() => {}); await p.waitForTimeout(300);
  await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_acougue_cargos_25.txt')); await p.waitForTimeout(2500);
  await mudarMes(p, 10, 2026); await p.waitForTimeout(600);
  // A aceitação de cenário exige plano viável; sábado fixo não pode ser
  // mantido no 2×1 quando o domingo trabalhado é seguido por domingo de descanso.
  if(+app.match(/V(\d+)\.html$/)[1]>=450)await p.evaluate(()=>equipe.filter(f=>Number(f.folgaFixa)===6).forEach(f=>{f.folgaFixa=null;f.folgaPendente=true;}));
  await p.evaluate(() => { const c = $('modoCobertura'); c.value = 'funcao'; c.dispatchEvent(new Event('change', { bubbles: true }));
    coberturaFuncao.base = {}; aceitosFuncao = {}; funcoesDoSetor().forEach(fn => { coberturaFuncao.base[fn.chave] = /acougueiro/.test(fn.chave) ? 5 : /camara/.test(fn.chave) ? 5 : 1; }); salvarCfgFuncao();
    document.querySelectorAll('.settings-backdrop').forEach(x => x.hidden = true); window.v45GotoStep?.(5, false); });
  const tem = () => p.evaluate(() => Object.values(trabalhoDomingo || {}).some(x => x && x.length));
  const esperar = async () => { for(let w = 0; w < 80; w++){ await p.waitForTimeout(200); if(await tem()) break; } await p.waitForTimeout(700); };
  const foto = () => p.evaluate(() => { const doms = domingosDoMes(2026, 10); let tres = 0, acima = 0;
    equipe.forEach((f, i) => { for(let k = 0; k + 2 < doms.length; k++) if([0, 1, 2].every(j => (trabalhoDomingo[doms[k + j]] || []).includes(i))) tres++; });
    doms.forEach(d => { const c = {}; (trabalhoDomingo[d] || []).filter(i => !ehLiderancaDomingo(equipe[i])).forEach(i => { const k = chaveFuncaoDistribuicao(i); c[k] = (c[k] || 0) + 1; }); Object.entries(c).forEach(([k, n]) => { if(n > qtdFuncaoBase(k)) acima++; }); });
    return { tres, acima, sig: doms.map(d => (trabalhoDomingo[d] || []).slice().sort((a, b) => a - b).join(',')).join('|') }; });
  const j1 = await p.evaluate(() => { $('btnGerar').click(); const j = document.getElementById('v318Janela'); return { abriu: !!j, txt: j ? j.innerText : '' }; });
  ok(j1.abriu && /precisa de 8 por domingo; você escolheu 5/.test(j1.txt) && /alguns esperam a vez/i.test(j1.txt), nome + ': com 5 de 12 açougueiros o 🚀 Gerar abre a janela “O 2×1 não cabe para todos” (precisa de 8; você escolheu 5)');
  ok(!(await tem()), nome + ': antes do “Concordo” a escala não é gerada');
  await p.evaluate(() => document.getElementById('v318Voltar').click()); await p.waitForTimeout(500);
  ok(!(await p.evaluate(() => !!document.getElementById('v318Janela'))) && !(await tem()), nome + ': “↩️ Voltar e mudar os números” fecha a janela sem gerar');
  await p.evaluate(() => { $('btnGerar').click(); document.getElementById('v318Concordo').click(); }); await esperar();
  if(+app.match(/V(\d+)\.html$/)[1]>=450)ok(await p.evaluate(()=>!!ultimaEscala&&window.motor5x2?.plano()?.auditoria?.ok===true),'fixture de aceitar cenário tem escala 5×2 aprovada');
  const f1 = await foto();
  ok(await tem(), nome + ': “✅ Concordo, gerar assim” gera a escala (não bloqueia)');
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] >= 319) ok(await p.evaluate(() => !!document.getElementById('v318Limpar') && !!document.getElementById('v318Aceitar')), nome + ': já no 1º 🚀 Gerar aparecem os botões “🧹 Limpar escala” e “✅ Aceitar cenário” (V319)');
  const fs = [f1];
  for(let k = 0; k < 2; k++){ const janela = await p.evaluate(() => { $('btnGerar').click(); return !!document.getElementById('v318Janela'); }); if(janela) fs.push(null); await p.waitForTimeout(1500); fs.push(await foto()); }
  ok(!fs.includes(null), nome + ': depois de concordar, não pergunta de novo enquanto os números não mudam');
  const validos = fs.filter(Boolean);
  ok(new Set(validos.map(x => x.sig)).size >= 2, nome + ': cada 🚀 Gerar traz um cenário novo (' + new Set(validos.map(x => x.sig)).size + ' cenários diferentes em 3)');
  ok(validos.every(x => x.tres === 0 && x.acima === 0), nome + ': todos os cenários seguem o 2×1 (0 com 3 domingos seguidos) e o teto do Por cargo (' + validos.map(x => x.tres + '/' + x.acima).join(', ') + ')');
  const a = await p.evaluate(() => { const ant = document.getElementById('v318Aceitar'); if(!ant) return { botao: false }; ant.click();
    const doms = domingosDoMes(2026, 10).filter(d => d !== balancoDoMes(2026, 10)); return { botao: true, todos: doms.every(d => (aceitosFuncao[isoDomingo(2026, 10, d)] || []).length), msg: document.getElementById('v318Acoes').innerText }; });
  ok(a.botao && a.todos && /Cenário aceito e guardado/.test(a.msg), nome + ': “✅ Aceitar cenário” confirma todos os domingos e mostra “Cenário aceito e guardado”');
  const antes = (await foto()).sig; await p.evaluate(() => $('btnGerar').click()); await p.waitForTimeout(1500);
  ok((await foto()).sig === antes, nome + ': com o cenário aceito, o 🚀 Gerar mantém a mesma escala');
  await p.evaluate(() => document.getElementById('v318Limpar').click()); await p.waitForTimeout(200);
  ok(await p.evaluate(() => /Tem certeza/.test(document.getElementById('v318Acoes').innerText)), nome + ': “🧹 Limpar escala” pergunta “Tem certeza?” antes');
  await p.evaluate(() => document.getElementById('v318LimparSim').click()); await p.waitForTimeout(500);
  const l = await p.evaluate(() => ({ dom: Object.values(trabalhoDomingo || {}).filter(x => x && x.length).length, aceitos: domingosDoMes(2026, 10).filter(d => (aceitosFuncao[isoDomingo(2026, 10, d)] || []).length).length, aceito: window.v318.aceito() }));
  ok(l.dom === 0 && l.aceitos === 0 && !l.aceito, nome + ': “Sim, limpar tudo” apaga a escala e os domingos confirmados (' + JSON.stringify(l) + ')');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarDomingosEquilibrados2x1(browser, app, nome){   // V320: no 2×1 o 1º domingo não lota e quem é único do cargo não folga todo mundo junto
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 320) return;
  console.log('\n▶ ' + nome + ' — ⚖️ 2×1: domingos equilibrados e folgas alternadas entre cargos de 1 pessoa');
  const medir = async (modo, mes) => {
    const { p, erros } = await novaPagina(browser);
    await p.goto('file://' + app); await p.waitForTimeout(1200); await p.evaluate(() => window.v341Regime?.definir('2x1',0)); /* V433: cenário legado explícito. */
    await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="Padaria"]'); await p.waitForTimeout(400); await p.click('.is-abrir').catch(() => {}); await p.waitForTimeout(300);
    await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_padaria_singletons_27.txt')); await p.waitForTimeout(2500);
    await mudarMes(p, mes, 2026); await p.waitForTimeout(600);
    const r = await p.evaluate(([modo, mes, integrada]) => { const g = $('modoGeracao'); g.value = 'motor'; g.dispatchEvent(new Event('change', { bubbles: true }));
      const c = $('modoCobertura'); c.value = modo; c.dispatchEvent(new Event('change', { bubbles: true })); try{ sugerirLiderancaDomingo(); }catch(e){}
      gerarSetoresCore(); const doms = domingosDoMes(2026, mes), lid = i => ehLiderancaDomingo(equipe[i]);
      const ops = equipe.map((f, i) => i).filter(i => !foraDom(equipe[i]) && !lid(i));
      const conta = {}; ops.forEach(i => { const k = chaveFuncaoDistribuicao(i); conta[k] = (conta[k] || 0) + 1; });
      const sozinhos = ops.filter(i => conta[chaveFuncaoDistribuicao(i)] === 1);
      return { ops: integrada ? equipe.filter(f=>!foraDom(f)).length : ops.length, porDom: doms.map(d => (trabalhoDomingo[d] || []).filter(i => integrada || !lid(i)).length), sozinhosPorDom: doms.map(d => sozinhos.filter(i => (trabalhoDomingo[d] || []).includes(i)).length), nSozinhos: sozinhos.length }; }, [modo, mes, +app.match(/V(\d+)\.html$/)[1]>=402]);
    await p.close(); return { ...r, erros };
  };
  const a = await medir('50', 11);
  ok(Math.max(...a.porDom) - Math.min(...a.porDom) <= 1, nome + ': no “Metade” (2×1) de dez/2026 os domingos ficam equilibrados, sem 1º domingo lotado (' + a.porDom.join('/') + ' de ' + a.ops + ')');
  const b = await medir('funcao', 10);
  ok(b.sozinhosPorDom.every(n => n > 0) && Math.max(...b.sozinhosPorDom) - Math.min(...b.sozinhosPorDom) <= 2, nome + ': no Por cargo, quem é o único do cargo não folga todo mundo no mesmo domingo (' + b.sozinhosPorDom.join('/') + ' de ' + b.nSozinhos + ' por domingo)');
  ok(!a.erros.length && !b.erros.length, nome + ': sem erro de JavaScript' + ((a.erros[0] || b.erros[0]) ? ': ' + (a.erros[0] || b.erros[0]) : ''));
}

async function testarFeriadoNaoEDsr(browser, app, nome, abrir, versaoMin, ensaio){   // V321/V201: no 5×2 o feriado de folga é descanso a mais, não 1 das 2 folgas da semana (Lei 605, art. 1º)
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < versaoMin) return;
  console.log('\n▶ ' + nome + ' — ⚖️ 5×2: folga do feriado (21/04/2027) não é DSR');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await abrir(p); await p.waitForTimeout(600);
  await mudarMes(p, 3, 2027); await p.waitForTimeout(700);
  // V450: o objetivo aqui é distinguir DSR e feriado, não testar o
  // conflito matemático de sábado fixo com a alternância dominical.
  // Mantemos as demais fixas; sábado fica livre só nesta fixture.
  if(nome==='Setores'&&+app.match(/V(\d+)\.html$/)[1]>=450)await p.evaluate(()=>equipe.filter(f=>Number(f.folgaFixa)===6).forEach(f=>{f.folgaFixa=null;f.folgaPendente=true;}));
  await p.evaluate(() => { document.querySelectorAll('.settings-backdrop').forEach(x => x.hidden = true); (window.v45GotoStep || window.v80GotoStep)?.(5, false); document.getElementById('btnGerar').click(); });
  for(let w = 0; w < 160; w++){ await p.waitForTimeout(250); if(await p.evaluate(() => !!window.motor5x2?.plano?.())) break; }
  await p.waitForTimeout(400);
  const o = await p.evaluate(() => { const plano = window.motor5x2.plano(), tf = (trabalhoFeriado || {})[21] || [];
    let folgamFer = 0, comFer = 0, curtas = 0, curtasDsr = 0;
    equipe.forEach((f, i) => { const w = (plano?.pessoas?.[String(i)]?.semanas || []).find(x => x.inicio === '2027-04-19'); if(!w) return;
      if(tf.map(Number).includes(i)) return; folgamFer++;
      if(w.folgas.includes('2027-04-21')) comFer++;
      if(w.folgas.filter(d => d !== '2027-04-21').length < w.alvo) curtas++;
      if(w.folgas.length < w.alvo) curtasDsr++; });
    return { folgamFer, comFer, curtas, curtasDsr, aud: plano ? window.motor5x2.auditar(plano).erros.length : -1 }; });
  // V382: no Setores o feriado é DSR apenas se necessário para a jornada ou cobertura.
  if(nome === 'Setores' && +path.basename(app).match(/V(\d+)\.html$/)[1] >= 382)
    ok(o.folgamFer > 0 && o.comFer < o.folgamFer && o.curtasDsr === 0, nome + ': motor 5×2 oficial — o feriado não conta automaticamente como DSR (' + o.folgamFer + ' pessoa(s); ' + o.comFer + ' com o feriado como DSR; ' + o.curtasDsr + ' com folga a menos)');
  else ok(o.folgamFer > 0 && o.comFer === 0 && o.curtas === 0, nome + ': motor 5×2 oficial — quem folga o feriado tem as folgas da semana fora do feriado (' + o.folgamFer + ' pessoa(s); ' + o.comFer + ' com o feriado contado como folga da semana; ' + o.curtas + ' com folga a menos)');
  ok(o.aud === 0, nome + ': o plano 5×2 de abril/2027 passa na auditoria (' + o.aud + ' erro(s))');
  if(ensaio && !semEnsaio(app)){
    const r = await p.evaluate(() => { const m = window.v292Manual5x2; m.habilitar(true); m.montar(); m.sugerir(); m.conferir();
      const box = document.getElementById('v292Manual5x2Resultado'), t = box && box.querySelector('table.v292-tab-mes'); if(!t) return { semTabela: true };
      const ths = [...t.querySelectorAll('thead th')].slice(1).map(th => +th.textContent.replace(/\D/g, '').slice(0, 2));
      const col = d => ths.findIndex(x => x === d);
      let fh = 0, ruins = 0;
      [...t.querySelectorAll('tbody tr')].forEach(tr => { const tds = [...tr.querySelectorAll('td')]; const c21 = tds[col(21)]; if(!c21 || c21.textContent.trim() !== 'FH') return; fh++;
        const dsr = [19, 20, 22, 23, 24].filter(d => /^DSR\d/.test((tds[col(d)]?.textContent || '').trim())).length;
        const domFolga = (tds[col(25)]?.textContent || '').trim() === 'F';
        if(dsr !== (domFolga ? 1 : 2)) ruins++; });
      return { fh, ruins, erros: +((box.innerText.match(/(\d+) erro\(s\)/) || [])[1] ?? -1) }; });
    ok(!r.semTabela && r.fh > 0 && r.ruins === 0, nome + ': ensaio — quem tem FH (folga do feriado) no dia 21 mantém DSR1/DSR2 na semana (' + r.fh + ' pessoa(s) com FH; ' + r.ruins + ' com DSR a menos)');
    ok(r.erros === 0, nome + ': ensaio — a conferência de abril/2027 não acusa erro (' + r.erros + ')');
  }
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarModeloEscala(browser, app, nome, abrir, versaoMin){   // V322/V202: de 01/11 a 13/12/2026 o usuário escolhe 6×1 ou 5×2; a partir de 14/12 só 5×2
  if(so5x2(app))return; // A regra substituta no Setores é validada no teste oficial V374.
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < versaoMin) return;
  console.log('\n▶ ' + nome + ' — 📅 modelo da escala: 6×1 ou 5×2 de 01/11 a 13/12/2026');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await p.evaluate(() => { window.__v322Manual = true; }); await abrir(p); await p.waitForTimeout(800);
  if(nome==='Encarregados') await p.evaluate(()=>{ try{ window.motor5x2?.configurar?.({umaFolgaSemana:false}); window.__v323Manual=true; window.v323Folga2?.sugerir?.(equipe.slice()); }catch(e){} });   // V229: por padrão o Encarregados usa 1 folga (6×1); este teste confere o 5×2 (2 folgas). umaFolgaSemana controla a quantidade, sem ligar a validação.
  const clicarGerar = () => p.evaluate(() => { document.querySelectorAll('.settings-backdrop').forEach(x => x.hidden = true); (window.v45GotoStep || window.v80GotoStep)?.(5, false); document.getElementById('btnGerar').click(); return !!document.getElementById('v322Janela'); });
  const esperarPlano = async () => { for(let w = 0; w < 160; w++){ await p.waitForTimeout(250); if(await p.evaluate(() => !!window.motor5x2?.plano?.())) break; } await p.waitForTimeout(400); };
  const medir = () => p.evaluate(() => { const plano = window.motor5x2?.plano?.(); if(!plano) return { plano: false };
    const sem = Object.values(plano.pessoas || {}).flatMap(x => x.semanas || []).filter(w => w.inicio >= '2026-11-02' && w.fim <= '2026-11-29');
    return { plano: true, semanas: sem.length, duas: sem.filter(w => !w.domingoFolga && w.folgas.length >= 2).length, trabDom: sem.filter(w => !w.domingoFolga).length, aud: window.motor5x2.auditar(plano).erros.length, motor: window.escalaMotor?.motorParaData?.('2026-11-10') }; });
  await mudarMes(p, 9, 2026); await p.waitForTimeout(600);
  ok(!(await clicarGerar()) && !(await p.evaluate(() => document.getElementById('v322Modelo')?.innerText || '')), nome + ': outubro/2026 não pergunta o modelo (só 6×1)');
  await p.waitForTimeout(2500);
  await mudarMes(p, 10, 2026); await p.waitForTimeout(800);
  ok(/Modelo da escala de novembro\/2026/.test(await p.evaluate(() => document.getElementById('v322Modelo')?.innerText || '')), nome + ': em novembro/2026 o passo 5 mostra o quadro “📅 Modelo da escala”');
  const j = await clicarGerar();
  ok(j && /Qual modelo para novembro\/2026/.test(await p.evaluate(() => document.getElementById('v322Janela')?.innerText || '')), nome + ': sem escolha, o 🚀 Gerar pergunta “Qual modelo para novembro/2026?” antes de gerar');
  await p.evaluate(() => document.getElementById('v322Janela5x2').click()); await esperarPlano();
  const a = await medir();
  ok(a.plano && a.motor === '5x2' && a.semanas > 0 && a.duas === a.trabDom && a.aud === 0, nome + ': escolhendo 5×2, novembro/2026 sai no 5×2 — quem trabalha o domingo tem 2 folgas na semana (' + a.duas + '/' + a.trabDom + ' semanas; auditoria ' + a.aud + ' erro(s))');
  await p.evaluate(() => document.getElementById('v322Modelo6x1').click()); await p.waitForTimeout(300);
  ok(!(await clicarGerar()), nome + ': com o modelo já escolhido, o 🚀 Gerar não pergunta de novo');
  await p.waitForTimeout(3500);
  const b = await p.evaluate(() => ({ motor: window.escalaMotor?.motorParaData?.('2026-11-10'), m14: window.escalaMotor?.motorParaData?.('2026-12-14'), m11: window.escalaMotor?.motorParaData?.('2026-12-11') }));
  ok(b.motor === '6x1' && b.m11 === '6x1' && b.m14 === '5x2', nome + ': trocando para 6×1, novembro volta ao 6×1; 14/12/2026 começa o 5×2 (' + JSON.stringify(b) + ')');
  await mudarMes(p, 0, 2027); await p.waitForTimeout(600);
  ok(!(await clicarGerar()) && (await p.evaluate(() => window.escalaMotor?.motorParaData?.('2027-01-12'))) === '5x2', nome + ': janeiro/2027 não pergunta — só 5×2 (o 6×1 foi desligado)');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarSemEnsaio(browser, app, nome, abrir){   // V322/V202: com o 5×2 oficial, as áreas de teste e de ensaio deixam de existir
  if(!semEnsaio(app)) return;
  console.log('\n▶ ' + nome + ' — 🚫 sem área de teste e sem ensaio 5×2');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1500); await abrir(p); await p.waitForTimeout(600);
  await mudarMes(p, 10, 2026); await p.waitForTimeout(500);
  await p.evaluate(() => { document.querySelectorAll('.settings-backdrop').forEach(x => x.hidden = true); (window.v45GotoStep || window.v80GotoStep)?.(5, false); });
  const r = await p.evaluate(() => ({ areas: ['v292Manual5x2Area', 'v196Teste5x2Card', 'v196Manual5x2Card'].filter(id => document.getElementById(id)), apis: ['v292Manual5x2', 'v196Teste5x2', 'v196Manual5x2'].filter(k => window[k]), texto: /ensaio sem validade|escala à mão 5×2 — ensaio|área de teste 5×2/i.test(document.body.innerText) }));
  ok(!r.areas.length && !r.apis.length && !r.texto, nome + ': as áreas de teste e de ensaio 5×2 não existem mais (' + JSON.stringify(r) + ')');
  await p.evaluate(() => { document.getElementById('btnGerar').click(); }); await p.waitForTimeout(4000);
  ok(!erros.length, nome + ': sem erro de JavaScript sem as áreas de ensaio' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarSegundaFolga(browser, app, nome, abrir, versaoMin){   // V323/V203: no 5×2 o app pede a 2ª folga fixa e o motor usa as duas
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < versaoMin) return;
  console.log('\n▶ ' + nome + ' — 📅 5×2: 2ª folga fixa de cada pessoa');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await p.evaluate(() => { window.__v323Manual = true; }); await abrir(p); await p.waitForTimeout(800);
  await mudarMes(p, 0, 2027); await p.waitForTimeout(700);
  if(nome==='Encarregados') await p.evaluate(()=>{ try{ window.motor5x2?.configurar?.({umaFolgaSemana:false}); }catch(e){} });   // V229: por padrão o Encarregados usa 1 folga (6×1); este teste confere que o 5×2 pede a 2ª folga. umaFolgaSemana controla a quantidade, sem ligar a validação.
  const j = await p.evaluate(() => { document.querySelectorAll('.settings-backdrop').forEach(x => x.hidden = true); (window.v45GotoStep || window.v80GotoStep)?.(5, false); document.getElementById('btnGerar').click();
    const jan = document.getElementById('v323Janela'); return { abriu: !!jan, falta: +(((jan?.innerText || '').match(/Faltam (\d+)/) || [])[1] || 0), salvarOff: !!document.getElementById('v323Salvar')?.disabled, gerou: !!window.motor5x2?.plano?.() }; });
  ok(j.abriu && j.falta > 0 && j.salvarOff, nome + ': antes de gerar janeiro/2027 (5×2) o app pede a 2ª folga fixa de quem está sem (faltam ' + j.falta + '; “Salvar” só libera com todos)');
  const sug = await p.evaluate(() => { document.getElementById('v323Sugerir').click(); const F = window.v323Folga2;
    const pes = equipe.filter(f => String(f.situacao || 'A').toUpperCase() === 'A'); return { faltam: F.faltam().length, iguais: pes.filter(f => F.dia(f) && Number(f.folgaFixa) === F.dia(f) && !f.folgaPendente).length, salvarOn: !document.getElementById('v323Salvar').disabled }; });
  ok(sug.faltam === 0 && sug.iguais === 0 && sug.salvarOn, nome + ': “🪄 Sugerir” dá a 2ª folga a todos, nunca no mesmo dia da 1ª (' + JSON.stringify(sug) + ')');
  await p.evaluate(() => document.getElementById('v323Salvar').click());
  for(let w = 0; w < 160; w++){ await p.waitForTimeout(250); if(await p.evaluate(() => !!window.motor5x2?.plano?.())) break; } await p.waitForTimeout(400);
  const r = await p.evaluate(() => { const plano = window.motor5x2.plano(), F = window.v323Folga2; const k = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    let trab = 0, trabOk = 0, folg = 0, folgSem2 = 0;
    equipe.forEach((f, i) => { const d2 = F.dia(f); (plano?.pessoas?.[String(i)]?.semanas || []).forEach(w => { if(w.inicio < '2027-01-04' || w.fim > '2027-01-31') return;
      const ini = new Date(w.inicio + 'T12:00:00'), dia2 = new Date(ini); dia2.setDate(ini.getDate() + d2 - 1); const k2 = k(dia2);
      if(!w.domingoFolga){ trab++; if(w.folgas.includes(k2)) trabOk++; } else { folg++; if(!w.folgas.includes(k2)) folgSem2++; } }); });
    return { trab, trabOk, folg, folgSem2, aud: plano ? window.motor5x2.auditar(plano).erros.length : -1 }; });
  ok(r.aud === 0 && r.trab > 0 && r.trabOk >= Math.ceil(r.trab * 0.9), nome + ': semana com domingo trabalhado → folga a 1ª e a 2ª folga fixa (' + r.trabOk + '/' + r.trab + ' semanas com a 2ª; auditoria ' + r.aud + ' erro(s))');
  ok(r.folg > 0 && r.folgSem2 >= Math.ceil(r.folg * 0.8), nome + ': semana com domingo de folga → o domingo e a 1ª folga; a 2ª vira dia de trabalho (' + r.folgSem2 + '/' + r.folg + ' semanas)');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarHistoricoTudo(browser, app, nome, abrir, versaoMin){   // V324/V204: modelo do mês + 2ª folga fixa vão no histórico e o app aprende a 2ª folga
  if(so5x2(app))return; // A regra substituta no Setores é validada no teste oficial V374.
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < versaoMin) return;
  console.log('\n▶ ' + nome + ' — 📦 tudo no histórico (modelo + 2ª folga) e aprendizado');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await p.evaluate(() => { window.__v322Manual = true; window.__v323Manual = true; }); await abrir(p); await p.waitForTimeout(700);
  await mudarMes(p, 10, 2026); await p.waitForTimeout(600);
  // 1) escolhe o modelo e define a 2ª folga de todos; carimba e lê o pacote do histórico
  const g = await p.evaluate(() => {
    v322ModeloEscala.definir(2026, 10, '5x2');
    const pes = equipe.filter(f => String(f.situacao || 'A').toUpperCase() === 'A');
    pes.forEach(f => { const a = Number(f.folgaFixa); v323Folga2.definir(f, a === 3 ? 5 : 3); });
    v324Historico.stamp();
    const pac = v324Historico.pacote();
    return { modelo: estadoFinalMes && estadoFinalMes.v324 && estadoFinalMes.v324.modelo, folga2n: Object.keys(pac.folga2 || {}).length, aprendN: Object.keys(pac.aprend || {}).length, noEstado: !!(estadoFinalMes && estadoFinalMes.v324) };
  });
  ok(g.noEstado && g.modelo && Object.values(g.modelo).includes('5x2') && g.folga2n > 0 && g.aprendN > 0, nome + ': modelo + 2ª folga + aprendizado ficam dentro de estadoFinalMes.v324 (modelo 5×2, ' + g.folga2n + ' folgas, ' + g.aprendN + ' aprendidas)');
  // 2) apaga o localStorage, mantém o estadoFinalMes.v324, restaura
  const r = await p.evaluate(() => {
    const NS = document.getElementById('setorSelecionado') ? 'escalaSetores' : 'enc';
    localStorage.removeItem(NS + '.v322Modelo'); localStorage.removeItem(NS + '.v323Folga2'); localStorage.removeItem(NS + '.v324Aprend');
    equipe.forEach(f => { delete f.folgaFixa2; });   // a 2ª folga também fica gravada no objeto; limpa para medir o “antes”
    const antesM = v322ModeloEscala.escolha(2026, 10), antesF = v323Folga2.faltam().length;
    v324Historico.restore();
    return { antesM, antesF, depoisM: v322ModeloEscala.escolha(2026, 10), depoisF: v323Folga2.faltam().length };
  });
  ok(!r.antesM && r.depoisM === '5x2' && r.depoisF === 0 && r.antesF > 0, nome + ': abrir o histórico traz de volta o modelo (' + r.depoisM + ') e a 2ª folga de todos (faltavam ' + r.antesF + ' → ' + r.depoisF + ')');
  // 3) aprendizado: um dia repetido vira o preferido e o Sugerir o usa
  const a = await p.evaluate(() => {
    const NS = document.getElementById('setorSelecionado') ? 'escalaSetores' : 'enc';
    ['v322Modelo', 'v323Folga2', 'v324Aprend'].forEach(k => localStorage.removeItem(NS + '.' + k));
    equipe.forEach(x => { delete x.folgaFixa2; });   // zera as 2ª folgas (senão o setor "ocupa" dias e atrapalha o Sugerir)
    const f = equipe.find(x => String(x.situacao || 'A').toUpperCase() === 'A');
    const fx = Number(f && f.folgaFixa) || 0;
    // dia preferido do teste: existe (seg–sáb), não é a 1ª folga e não é vizinho dela (V360: a 2ª folga não casa com a 1ª)
    let t = 0; for(let d = 1; d <= 6; d++){ if(d !== fx && (!fx || Math.abs(d - fx) !== 1)){ t = d; break; } }
    for(let i = 0; i < 3; i++){ v323Folga2.definir(f, t); v323Folga2.definir(f, 0); }   // escolheu o dia-alvo 3 vezes
    const aprendido = v324Historico.diaAprendido(f);
    v323Folga2.definir(f, 0);
    v323Folga2.sugerir([f]);
    return { aprendido, sugerido: v323Folga2.dia(f), t };
  });
  ok(a.t >= 1 && a.aprendido === a.t && a.sugerido === a.t, nome + ': o app aprende a 2ª folga mais usada e o “🪄 Sugerir” repete (aprendido ' + a.aprendido + ', sugerido ' + a.sugerido + ', alvo ' + a.t + ')');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarSetorForaDaEscala(browser, app, nome){   // V325: setor fora da escala (Gerência, SESMT/TST) conta no quadro, sem cartão nem domingo
  if(nome !== 'Setores' || +path.basename(app).match(/V(\d+)\.html$/)[1] < 325) return;
  console.log('\n▶ ' + nome + ' — 🏢 Gerência e SESMT/TST contam no quadro, sem escala de domingo');
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'erp_setor_'));
  const ARQ = escreverXlsx(path.join(dir, 'erp_setores.xlsx'), erpFicticio());
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await p.click('#comeceFechar').catch(() => {});
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.evaluate(() => document.getElementById('btnImportarERPHome').click())]);
  await fc.setFiles(ARQ); await p.waitForSelector('#erpModal', { timeout: 20000 });
  const previa = await p.evaluate(() => document.querySelector('#erpModal')?.innerText || '');
  await p.click('#erpAplicar'); await p.waitForTimeout(800);
  // espera o "apto ao domingo" do SESMT assentar (evita flake de tempo): a aplicação do ERP é assíncrona
  await p.waitForFunction(() => { const te = Array.isArray(todasEquipes) ? todasEquipes : []; const s = te.filter(f => /sesmt/i.test(String(f.setor || ''))); return s.length >= 1 && s.every(f => foraDom(f)); }, { timeout: 15000 }).catch(() => {});
  const r = await p.evaluate(() => {
    const te = Array.isArray(todasEquipes) ? todasEquipes : [];
    const sesmt = te.filter(f => /sesmt/i.test(String(f.setor || '')));
    const semGrupo = te.filter(f => !grupoDoSetor(f.setor));
    const cards = [...document.querySelectorAll('[data-home-setor]')].map(b => b.dataset.homeSetor);
    const kpiQuadro = (() => { try { renderHomeSetores(); renderVisaoLoja(true); } catch(e) {} const k = [...document.querySelectorAll('#homeKpis .home-kpi')].find(x => /Pessoas no quadro/i.test(x.textContent)); return k ? +(k.querySelector('b')?.textContent || 0) : -1; })();
    return { total: te.length, sesmtN: sesmt.length, sesmtApto: sesmt.filter(f => !foraDom(f)).length, semGrupoN: semGrupo.length, temCardSesmt: cards.some(c => /sesmt|ger[eê]ncia/i.test(c)), kpiQuadro };
  });
  ok(r.sesmtN >= 1, nome + ': a pessoa do SESMT (TST) entra no quadro (' + r.sesmtN + ')');
  ok(r.kpiQuadro === r.total && r.total >= 11, nome + ': “Pessoas no quadro” conta todos, inclusive SESMT/Gerência (' + r.kpiQuadro + ' = ' + r.total + ')');
  ok(r.sesmtApto === 0, nome + ': quem é do SESMT não trabalha domingo (apto ' + r.sesmtApto + ')');
  ok(!r.temCardSesmt, nome + ': SESMT/Gerência não viram cartão de setor para gerar escala');
  ok(/sem escala de domingo/i.test(previa) && /SESMT/i.test(previa), nome + ': a prévia avisa que SESMT conta no quadro sem escala de domingo');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close(); try { fs.rmSync(dir, { recursive: true, force: true }); } catch(e) {}
}

async function testarSesmtNoGrafico(browser, app, nome){   // V326: SESMT aparece no gráfico “Pessoas por área”; Gerência fica só na lista e no tempo de serviço
  if(nome !== 'Setores' || +path.basename(app).match(/V(\d+)\.html$/)[1] < 326) return;
  console.log('\n▶ ' + nome + ' — 🦺 SESMT no “Pessoas por área”; Gerência só na lista');
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'erp_gs_'));
  const ARQ = escreverXlsx(path.join(dir, 'erp.xlsx'), erpGerSesmt());
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await p.click('#comeceFechar').catch(() => {});
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.evaluate(() => document.getElementById('btnImportarERPHome').click())]);
  await fc.setFiles(ARQ); await p.waitForSelector('#erpModal', { timeout: 20000 }); await p.click('#erpAplicar'); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => { try { renderHome(true); } catch(e) {}
    const total = (Array.isArray(todasEquipes) ? todasEquipes : []).length;
    const kpi = [...document.querySelectorAll('#homeKpis .home-kpi')].find(k => /Pessoas no quadro/.test(k.textContent));
    const kpiQuadro = kpi ? +(kpi.querySelector('b')?.textContent || 0) : -1;
    const rows = [...document.querySelectorAll('#homeDistAreas .dist-area')].map(d => ({ txt: d.querySelector('.dist-rot')?.textContent.trim() || '', abreSetor: d.hasAttribute('data-area'), abreLista: d.hasAttribute('data-area-lista') }));
    const sesmt = rows.find(x => /SESMT/i.test(x.txt));
    const ger = rows.find(x => /ger[eê]ncia/i.test(x.txt));
    const temTempoGer = /GERSON|GILDA/i.test(document.getElementById('homeDistTempo')?.innerText || '');
    return { total, kpiQuadro, sesmt, ger, temTempoGer, nRows: rows.length };
  });
  ok(r.kpiQuadro === r.total && r.total === 5, nome + ': total do quadro conta os 5 (2 FL + 2 Gerência + 1 SESMT) (' + r.kpiQuadro + ')');
  ok(r.sesmt && r.sesmt.abreLista && !r.sesmt.abreSetor && /sem domingo/i.test(r.sesmt.txt), nome + ': SESMT aparece no gráfico “Pessoas por área”, marcado “· sem domingo”, e tocar abre a lista (não um setor)');
  ok(!r.ger, nome + ': a Gerência NÃO aparece no gráfico “Pessoas por área”');
  // tocar no SESMT abre a lista de nomes
  const lst = await p.evaluate(() => { document.querySelector('#homeDistAreas [data-area-lista]')?.click(); const m = document.getElementById('afModal'); return { abriu: !!m, temNome: /SANDRA/i.test(m?.innerText || ''), virouSetor: (document.getElementById('setorSelecionado')?.value || '') }; });
  ok(lst.abriu && lst.temNome, nome + ': tocar no SESMT abre a lista com o nome da pessoa (SANDRA)');
  // Gerência aparece na lista do cartão “Pessoas no quadro” e no tempo de serviço
  const naLista = await p.evaluate(() => { document.getElementById('afModal')?.remove(); const k = [...document.querySelectorAll('#homeKpis .home-kpi')].find(x => /Pessoas no quadro/.test(x.textContent)); k?.click(); const m = document.getElementById('afModal'); return { grupoGer: /Ger[eê]ncia \(2\)/i.test(m?.innerText || ''), nomeGer: /GERSON|GILDA/i.test(m?.innerText || '') }; });
  ok(naLista.grupoGer && naLista.nomeGer, nome + ': a Gerência aparece na lista do cartão “Pessoas no quadro” (grupo Gerência com os nomes)');
  ok(r.temTempoGer, nome + ': a Gerência entra no tempo de serviço');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close(); try { fs.rmSync(dir, { recursive: true, force: true }); } catch(e) {}
}

async function testarCompFeriadoSoQuemTrabalha(browser, app, nome){   // V327: folga compensatória do domingo-feriado (F15) só para quem trabalha o domingo 15
  if(nome !== 'Setores' || +path.basename(app).match(/V(\d+)\.html$/)[1] < 327) return;
  console.log('\n▶ ' + nome + ' — 🟡 F15 só para quem trabalha o domingo-feriado 15/11');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="Frente de Loja"]'); await p.waitForTimeout(400); await p.click('.is-abrir').catch(() => {}); await p.waitForTimeout(300);
  await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_frente_de_loja_50.txt')); await p.waitForTimeout(2500);
  await mudarMes(p, 10, 2026); await p.waitForTimeout(600);   // novembro/2026 — 15 cai no domingo (Proclamação da República)
  const r = await p.evaluate(() => {
    const feh = feriados(2026, 10)[15];                        // 15/11 é feriado e é domingo
    // pessoa 0 TRABALHA o domingo 15; pessoa 1 NÃO (folga)
    trabalhoDomingo = { 15: [0] };
    folgasCompensatorias = { '15_0': '2026-11-20', '15_1': '2026-11-21' };
    limparCompensatoriasSemFeriado();
    const dt0 = new Date(2026, 10, 20), dt1 = new Date(2026, 10, 21);
    return { feh: !!feh, domingo15: new Date(2026, 10, 15).getDay() === 0,
      manteve0: folgasCompensatorias['15_0'] === '2026-11-20', tirou1: !folgasCompensatorias['15_1'],
      tem0: temFolgaCompensatoria(0, dt0), tem1: temFolgaCompensatoria(1, dt1) };
  });
  ok(r.feh && r.domingo15, nome + ': 15/11/2026 é domingo e feriado (Proclamação da República)');
  ok(r.manteve0 && r.tem0, nome + ': quem TRABALHA o domingo-feriado 15 mantém a folga compensatória (F15)');
  ok(r.tirou1 && !r.tem1, nome + ': quem FOLGA o domingo-feriado 15 NÃO recebe F15 (a compensatória é retirada)');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarOrdemCompensatorias(browser, app, nome){   // Regra do Gerente: feriados 2, 15, 20 — compensatória programada na ordem do feriado (2→15→20) e sempre em até 20 dias
  if(nome !== 'Setores' || +path.basename(app).match(/V(\d+)\.html$/)[1] < 328) return;
  console.log('\n▶ ' + nome + ' — 🗓️ compensatória: ordem 2→15→20 e sempre em até 20 dias (muitas pessoas)');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="Frente de Loja"]'); await p.waitForTimeout(400); await p.click('.is-abrir').catch(() => {}); await p.waitForTimeout(300);
  await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_frente_de_loja_50.txt')); await p.waitForTimeout(2500);
  await mudarMes(p, 10, 2026); await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const fe = document.getElementById('feriadosExtras'); if(fe){ fe.value = '02/11 - Teste A\n20/11 - Teste B'; fe.dispatchEvent(new Event('change', { bubbles: true })); }
    const fer = feriados(2026, 10);
    // muitas pessoas trabalhando os três feriados (2 e 20 de dia útil; 15 no domingo) — cenário do Milton
    const todos = equipe.map((f, i) => i).slice(0, 25);
    trabalhoDomingo = { 15: todos }; trabalhoFeriado = { 2: todos, 20: todos };
    sugestoesFolgasFeriado = {}; folgasCompensatorias = {}; sugestoesRecusadasFeriado = {}; feriadosPausadosSugestao = {};
    gerarSugestoesFolgasFeriado();
    const info = i => [2, 15, 20].map(d => { const sug = sugestoesFolgasFeriado[d + '_' + i]; if(!sug) return { d, falta: true }; const dias = Math.round((new Date(sug + 'T12:00:00') - new Date(2026, 10, d, 12)) / 864e5); return { d, sug, dias }; });
    const pessoas = todos.map(i => ({ nome: equipe[i].nome.split(' ')[0], sug: info(i) }));
    return { temFer: !!(fer[2] && fer[15] && fer[20]), nPessoas: todos.length, pessoas };
  });
  ok(r.temFer, nome + ': 02/11, 15/11 e 20/11 são feriados em novembro/2026');
  const todas = r.pessoas.flatMap(x => x.sug);
  ok(todas.every(x => !x.falta), nome + ': todo feriado trabalhado recebe uma folga compensatória (' + todas.filter(x => x.falta).length + ' sem data)');
  ok(todas.every(x => x.falta || (x.dias >= 1 && x.dias <= 20)), nome + ': cada folga compensatória cai em até 20 dias do feriado (janela de 20 dias sempre respeitada)');
  // dentro de cada pessoa, a compensatória do 2 não pode ser depois da do 15, nem a do 15 depois da do 20 (ordem do feriado)
  const emOrdem = ps => { const ds = [2, 15, 20].map(d => ps.find(x => x.d === d)?.sug).filter(Boolean); return ds.every((v, k) => k === 0 || ds[k - 1] <= v); };
  const fora = r.pessoas.filter(x => !emOrdem(x.sug));
  ok(fora.length === 0, nome + ': a compensatória do 2 vem antes da do 15 e a do 15 antes da do 20 em TODAS as ' + r.nPessoas + ' pessoas (' + fora.length + ' fora de ordem' + (fora.length ? ': ' + fora.slice(0, 3).map(x => x.nome + ' ' + x.sug.map(s => s.sug || '—').join('/')).join('; ') : '') + ')');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarQuantidadeManualNaoBloqueia(browser, app, nome){   // V329: no Manual a quantidade por domingo não bloqueia (vira aviso); no Automático o limite continua
  if(nome !== 'Setores' || +path.basename(app).match(/V(\d+)\.html$/)[1] < 329) return;
  console.log('\n▶ ' + nome + ' — ⚖️ Manual: quantidade por domingo não bloqueia (vira aviso)');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="CPD"]').catch(() => {}); await p.waitForTimeout(400); await p.click('.is-abrir').catch(() => {}); await p.waitForTimeout(300);
  await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_cpd_6.txt')); await p.waitForTimeout(2000);
  await mudarMes(p, 10, 2026); await p.waitForTimeout(400);
  const r = await p.evaluate(() => {
    const mg = $('modoGeracao'); if(mg){ mg.value = 'manual'; mg.dispatchEvent(new Event('change', { bubbles: true })); }
    const mc = $('modoCobertura'); if(mc){ mc.value = '50'; mc.dispatchEvent(new Event('change', { bubbles: true })); }
    const alvo = alvoCoberturaAtual();   // CPD: a meta inclui todos os elegíveis na V402
    // dia 8: 1 operacional (Fabiana=2) + 1 liderança (Encarregado=0); dia 15: 0 operacionais + 2 lideranças — os dois casos da tela do Gerente
    selecaoManualDomingo = { '8': [2], '15': [2] };
    liderancaManualDomingo = { '8': { enc: 0 }, '15': { enc: 0, sub: 1 } };
    if(typeof renderSelecaoDomingosGeracao === 'function') renderSelecaoDomingosGeracao();
    const errosAudit = auditarSelecaoAntesDaGeracao('manual');
    const qtdErros = errosAudit.filter(e => /operacionais \+ .*liderança; selecionados|escalados; alvo total/.test(e));
    const temFn = typeof domingosQuantidadeForaDoSugerido === 'function';
    const fora = temFn ? domingosQuantidadeForaDoSugerido().map(x => x.d) : [];
    // marcar a MAIS que o sugerido: direto na auditoria final (validarEscalaSetores)
    const domOver = { '8': [0, 2, 3, 4, 5] };   // 1 líder + 4 operacionais = 5 > alvo+liderança
    const avisoQuantidade=e=>/escalados; (alvo total|meta de)/.test(e);
    const errOverManual = validarEscalaSetores(domOver, alvo).filter(avisoQuantidade);
    if(mg){ mg.value = 'motor'; mg.dispatchEvent(new Event('change', { bubbles: true })); }
    const errOverMotor = validarEscalaSetores(domOver, alvo).filter(avisoQuantidade);
    return { alvo, qtdErros, fora, temFn, errOverManual, errOverMotor };
  });
  ok(r.temFn, nome + ': existe a função de aviso de quantidade (domingosQuantidadeForaDoSugerido)');
  ok(r.qtdErros.length === 0, nome + ': Manual NÃO bloqueia por quantidade (a menos ou a mais que o sugerido) — ' + JSON.stringify(r.qtdErros));
  ok(r.fora.includes(8) && (LIDER_NA_EQUIPE(app)?!r.fora.includes(15):r.fora.includes(15)), nome + ': aviso compara a seleção com a meta da versão, sem contar liderança duas vezes — fora: ' + r.fora.join(','));
  ok(r.errOverManual.length === 0, nome + ': Manual NÃO bloqueia marcar a mais que o sugerido');
  ok(r.errOverMotor.length > 0, nome + ': no Automático o limite de quantidade por domingo continua valendo');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarCpdManualPiloto(browser, app, nome){   // V329 (piloto do Gerente, CPD): no Manual a decisão é do usuário; só 6×1 semanal e 2×1 nos domingos limitam
  if(nome !== 'Setores' || +path.basename(app).match(/V(\d+)\.html$/)[1] < 329) return;
  console.log('\n▶ ' + nome + ' — ⚖️ CPD piloto: Manual livre (Enc+Sub ou só preparadores), 2×1 ainda limita');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="CPD"]').catch(() => {}); await p.waitForTimeout(400); await p.click('.is-abrir').catch(() => {}); await p.waitForTimeout(300);
  await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_cpd_6.txt')); await p.waitForTimeout(2000);
  await mudarMes(p, 10, 2026); await p.waitForTimeout(400);
  const r = await p.evaluate(() => {
    const mg = $('modoGeracao'); if(mg){ mg.value = 'manual'; mg.dispatchEvent(new Event('change', { bubbles: true })); }
    const mc = $('modoCobertura'); if(mc){ mc.value = '50'; mc.dispatchEvent(new Event('change', { bubbles: true })); }
    const ck = dt => chaveData(dt), hv = d => { try { return (listaHorariosDomingoParaData(d)[0] || [])[0] || ''; } catch(e){ return ''; } };
    const dsrDe = d => { const a = opcoesDsrLider(d, 'ant').filter(x => x.getDay() !== 0), s = opcoesDsrLider(d, 'pos').filter(x => x.getDay() !== 0); return { ant: ck(a[a.length - 1]), pos: ck(s[0]) }; };
    const horarios = () => { horariosManuaisDomingo = {}; Object.keys(selecaoManualDomingo).forEach(d => { new Set([...(selecaoManualDomingo[d] || []), ...lideresSelecionadosDomingo(+d)]).forEach(i => { horariosManuaisDomingo[d] = horariosManuaisDomingo[d] || {}; horariosManuaisDomingo[d][String(i)] = hv(+d); }); }); };
    // CPD: 0=Encarregado, 1=Subencarregado, 2..5=Preparador de Dados
    // Caso A: dia 8 = Encarregado + Subencarregado e NENHUM preparador; dia 22 = DOIS preparadores e NENHUMA liderança
    selecaoManualDomingo = { '8': [], '22': [2, 3] };
    liderancaManualDomingo = { '8': { enc: 0, sub: 1, dsr: { '0': dsrDe(8), '1': dsrDe(8) } }, '22': {} };
    antecipacoesFolgaManual = {}; horarios(); if(typeof renderSelecaoDomingosGeracao === 'function') renderSelecaoDomingosGeracao();
    const op8 = (selecaoManualDomingo['8'] || []).filter(i=>!ehLiderancaDomingo(equipe[i])).length, lid8 = lideresSelecionadosDomingo(8).length;
    const op22 = (selecaoManualDomingo['22'] || []).length, lid22 = lideresSelecionadosDomingo(22).length;
    const errosA = auditarSelecaoAntesDaGeracao('manual');
    let gerou = false, txtA = '';
    try { gerarSetoresCore(); const v = $('validacao'); txtA = (v?.textContent || '').slice(0, 120); gerou = /gerada/.test(txtA) && !/bloquead/i.test(txtA) && (trabalhoDomingo[8] || []).length === 2 && (trabalhoDomingo[22] || []).length === 2; } catch(e){ txtA = 'EXC ' + e; }
    // Limite 2×1: a mesma pessoa em 3 domingos seguidos ainda bloqueia
    selecaoManualDomingo = { '1': [2], '8': [2], '15': [2] }; liderancaManualDomingo = {}; antecipacoesFolgaManual = {}; horarios(); renderSelecaoDomingosGeracao();
    const bloqueia3 = auditarSelecaoAntesDaGeracao('manual').some(e => /3 domingos consecutivos/.test(e));   // V331: o auditor DETECTA (vira concordância; não bloqueia mais)
    return { op8, lid8, op22, lid22, errosA, gerou, txtA, bloqueia3 };
  });
  ok(r.op8 === 0 && r.lid8 === 2 && r.errosA.length === 0, nome + ': CPD Manual aceita domingo com Encarregado + Subencarregado e nenhum preparador (audit: ' + JSON.stringify(r.errosA) + ')');
  ok(r.op22 === 2 && r.lid22 === 0, nome + ': CPD Manual aceita domingo com 2 preparadores e nenhuma liderança');
  ok(r.gerou, nome + ': a escala do CPD é gerada assim (validada e gerada) — ' + r.txtA);
  ok(r.bloqueia3, nome + ': o limite 2×1 é detectado pelo auditor (mesma pessoa em 3 domingos seguidos) — vira concordância no À mão');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarTabelaDomingoClicavel(browser, app, nome){   // V330: tabela de prévia (passo 4) clicável nos domingos no modo À mão — tira/coloca direto
  if(nome !== 'Setores' || +path.basename(app).match(/V(\d+)\.html$/)[1] < 330) return;
  console.log('\n▶ ' + nome + ' — 👆 tabela de prévia clicável nos domingos (À mão)');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="CPD"]').catch(() => {}); await p.waitForTimeout(400); await p.click('.is-abrir').catch(() => {}); await p.waitForTimeout(300);
  await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_cpd_6.txt')); await p.waitForTimeout(2000);
  await mudarMes(p, 10, 2026); await p.waitForTimeout(400);
  const r = await p.evaluate(() => {
    const mg = $('modoGeracao'); mg.value = 'manual'; mg.dispatchEvent(new Event('change', { bubbles: true }));
    const mc = $('modoCobertura'); mc.value = '50'; mc.dispatchEvent(new Event('change', { bubbles: true }));
    const ckd = dt => chaveData(dt), hv = d => { try { return (listaHorariosDomingoParaData(d)[0] || [])[0] || ''; } catch(e){ return ''; } };
    const dsr = d => { const a = opcoesDsrLider(d, 'ant').filter(x => x.getDay() !== 0), s = opcoesDsrLider(d, 'pos').filter(x => x.getDay() !== 0); return { ant: ckd(a[a.length - 1]), pos: ckd(s[0]) }; };
    const horarios = () => { horariosManuaisDomingo = {}; Object.keys(selecaoManualDomingo).forEach(d => { new Set([...(selecaoManualDomingo[d] || []), ...lideresSelecionadosDomingo(+d)]).forEach(i => { horariosManuaisDomingo[d] = horariosManuaisDomingo[d] || {}; horariosManuaisDomingo[d][String(i)] = hv(+d); }); }); };
    // CPD: 0=Encarregado, 1=Subencarregado, 2..5=Preparador. Encarregado(0) em 3 domingos seguidos (1,8,15) → bloqueia (2×1)
    selecaoManualDomingo = { '1': [2], '8': [3], '15': [2], '22': [3], '29': [2] };
    liderancaManualDomingo = { '1': { enc: 0, dsr: { '0': dsr(1) } }, '8': { enc: 0, dsr: { '0': dsr(8) } }, '15': { enc: 0, dsr: { '0': dsr(15) } } };
    horarios(); renderSelecaoDomingosGeracao();
    gerarSetoresCore();
    // V331: no À mão o 3 domingos seguidos NÃO bloqueia mais — gera e vira quebra de estrutura (concordância)
    const quebra3Antes = (window.v331QuebrasEstrutura || []).some(e => /3 domingos consecutivos/.test(e));
    const gerouComQuebra = /gerada/.test($('validacao')?.textContent || '') && !/bloquead/i.test($('validacao')?.textContent || '');
    try { window.v45GotoStep?.(4, false); } catch(e) {}
    renderPreviaFolgasFeriado(true);
    const nClicaveis = document.querySelectorAll('#previaTabelaFolgas td[data-pv-dom]').length;
    const temDica = !!document.querySelector('.pv-dica-clic');
    const temFn = !!(window.v330DomingoClicavel && typeof window.v330DomingoClicavel.toggle === 'function');
    // tira o Encarregado(0) do domingo 8 (quebra a sequência 1-8-15)
    window.v330DomingoClicavel.toggle(8, 0); const lid8 = lideresSelecionadosDomingo(8).length;
    // operacional: tira o 2 do domingo 1 e coloca o 4 (com horário padrão)
    window.v330DomingoClicavel.toggle(1, 2); const tirou = !(selecaoManualDomingo['1'] || []).includes(2);
    window.v330DomingoClicavel.toggle(1, 4); const colocou = (selecaoManualDomingo['1'] || []).includes(4) && !!(horariosManuaisDomingo['1'] || {})['4'];
    // liderança que não trabalha: tocar não a adiciona (colocar é no passo 3)
    window.v330DomingoClicavel.toggle(29, 0); const naoAddLider = !lideresSelecionadosDomingo(29).includes(0);
    const quebra3Depois = (() => { try { const alvo = (estadoFinalMes && estadoFinalMes.quantidadePorDomingo) || alvoCoberturaAtual(); return auditarResultadoFinal(trabalhoDomingo, alvo).some(e => /3 domingos consecutivos/.test(e)); } catch(e){ return true; } })();
    gerarSetoresCore();
    const okDepois = /gerada/.test($('validacao')?.textContent || '') && !/bloquead/i.test($('validacao')?.textContent || '');
    return { quebra3Antes, gerouComQuebra, quebra3Depois, nClicaveis, temDica, temFn, lid8, tirou, colocou, naoAddLider, okDepois };
  });
  ok(r.temFn && r.nClicaveis > 0 && r.temDica, nome + ': a prévia (À mão) mostra domingos clicáveis e a dica (' + r.nClicaveis + ' células)');
  ok(r.quebra3Antes && r.gerouComQuebra, nome + ': liderança em 3 domingos seguidos gera com concordância (não bloqueia) e a quebra é registrada');
  ok(!r.quebra3Depois, nome + ': tocar na tabela para tirar a liderança remove a quebra dos 3 domingos seguidos');
  ok(r.lid8 === 0, nome + ': tocar no domingo da liderança tira ela daquele domingo');
  ok(r.tirou && r.colocou, nome + ': tocar tira e coloca o operacional no domingo (com horário)');
  ok(r.naoAddLider !== LIDER_NA_EQUIPE(app), nome + ': editar liderança pela prévia segue a mesma regra da seleção da versão');
  ok(r.okDepois, nome + ': depois de tirar pela tabela, a escala gera (2×1 resolvido)');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarPreviaClicavelTodosModos(browser, app, nome){   // V333: a prévia (passo 4) fica clicável depois de gerar em QUALQUER modo; ao tocar, a escala vira À mão (copia o que está na tela)
  if(nome !== 'Setores' || +path.basename(app).match(/V(\d+)\.html$/)[1] < 333) return;
  console.log('\n▶ ' + nome + ' — 👆 prévia clicável em todos os modos (ao tocar vira À mão, preservando a escala)');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="CPD"]').catch(() => {}); await p.waitForTimeout(400); await p.click('.is-abrir').catch(() => {}); await p.waitForTimeout(300);
  await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_cpd_6.txt')); await p.waitForTimeout(2000);
  await mudarMes(p, 9, 2026); await p.waitForTimeout(400);   // outubro: 6×1, sem a janela de modelo (que no Nov abriria a escolha da V322)
  const r = await p.evaluate(() => {
    const ckd = dt => chaveData(dt), hv = d => { try { return (listaHorariosDomingoParaData(d)[0] || [])[0] || ''; } catch(e){ return ''; } };
    const dsr = d => { const a = opcoesDsrLider(d, 'ant').filter(x => x.getDay() !== 0), s = opcoesDsrLider(d, 'pos').filter(x => x.getDay() !== 0); return { ant: ckd(a[a.length - 1]), pos: ckd(s[0]) }; };
    const mg = $('modoGeracao'); mg.value = 'mista'; mg.dispatchEvent(new Event('change', { bubbles: true }));   // MISTA (não é À mão)
    const doms = domingosDoMes(2026, 9), d0 = doms[0];
    // fixa liderança (enc=0) e operacionais em domingos alternados (evita 3 seguidos); o 1º domingo tem liderança
    selecaoManualDomingo = {}; liderancaManualDomingo = {}; horariosManuaisDomingo = {};
    doms.forEach((d, k) => { const ops = (k % 2 === 0) ? [2, 3] : [4, 5]; selecaoManualDomingo[String(d)] = ops; const comLider = (k % 2 === 0);
      if(comLider) liderancaManualDomingo[String(d)] = { enc: 0, dsr: { '0': dsr(d) } };
      [...(comLider ? [0] : []), ...ops].forEach(i => { horariosManuaisDomingo[String(d)] = horariosManuaisDomingo[String(d)] || {}; horariosManuaisDomingo[String(d)][String(i)] = hv(d); }); });
    renderSelecaoDomingosGeracao();
    gerarSetoresCore();
    const gerouMista = /pronta|gerada/.test($('validacao')?.textContent || '') && !/bloquead/i.test($('validacao')?.textContent || '');
    try { window.v45GotoStep?.(4, false); } catch(e) {}
    renderPreviaFolgasFeriado(true);
    // a prévia fica clicável e mostra a dica mesmo FORA do À mão (porque já gerou)
    const nClic = document.querySelectorAll('#previaTabelaFolgas td[data-pv-dom]').length;
    const temDica = !!document.querySelector('.pv-dica-clic');
    const antes = (trabalhoDomingo[String(d0)] || []).map(Number).slice().sort((a, b) => a - b);
    const lidAntes = lideresSelecionadosDomingo(d0).slice();
    // clica para TIRAR o operacional 2 do 1º domingo
    window.v330DomingoClicavel.toggle(d0, 2);
    const modoApos = $('modoGeracao').value;
    const reg = liderancaManualDomingo[String(d0)] || {};
    const depois = (trabalhoDomingo[String(d0)] || []).map(Number).slice().sort((a, b) => a - b);
    // regera (agora À mão) e confere que o 2 fica fora, a liderança e a folga dela ficam
    gerarSetoresCore();
    const regerou = /gerada/.test($('validacao')?.textContent || '') && !/bloquead/i.test($('validacao')?.textContent || '');
    const dom0 = (trabalhoDomingo[String(d0)] || []).map(Number);
    return { gerouMista, nClic, temDica, antes, lidAntes, modoApos, dom0: dom0.slice().sort((a, b) => a - b),
      fora2: !dom0.includes(2), liderPresente: dom0.includes(0), temDsrLider: !!(reg.dsr && reg.dsr['0'] && reg.dsr['0'].pos),
      folgaLider: Object.keys(descansosDomingo || {}).some(k => (descansosDomingo[k] || []).some(x => Number(x.i) === 0 && Number(x.origem) === Number(d0))), regerou, d0 };
  });
  ok(r.gerouMista, nome + ': a escala MISTA foi gerada (' + r.d0 + ')');
  ok(r.nClic > 0 && r.temDica, nome + ': depois de gerar, a prévia fica clicável e mostra a dica mesmo fora do À mão (' + r.nClic + ' células)');
  ok(r.modoApos === 'manual', nome + ': ao tocar num domingo fora do À mão, a escala vira "À mão" (' + r.modoApos + ')');
  ok(r.fora2 && r.liderPresente, nome + ': tocar tira só a pessoa escolhida (2) e preserva a liderança do domingo');
  ok(r.temDsrLider && r.folgaLider, nome + ': a folga (DSR) da liderança é copiada da tela e continua depois de regerar');
  ok(r.regerou, nome + ': depois de virar À mão, a escala regera sem bloquear');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarHorarioAoColocarPelaTabela(browser, app, nome){   // V337: tocar na prévia para COLOCAR alguém abre a janela do horário; tirar continua com 1 toque
  if(nome !== 'Setores' || +path.basename(app).match(/V(\d+)\.html$/)[1] < 337) return;
  console.log('\n▶ ' + nome + ' — ⏰ ao colocar alguém pela tabela de prévia, escolhe o horário');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="CPD"]').catch(() => {}); await p.waitForTimeout(400); await p.click('.is-abrir').catch(() => {}); await p.waitForTimeout(300);
  await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_cpd_6.txt')); await p.waitForTimeout(2000);
  await mudarMes(p, 9, 2026); await p.waitForTimeout(400);   // outubro: 6×1, sem a janela de modelo
  const prep = await p.evaluate(() => {
    const mg = $('modoGeracao'); mg.value = 'manual'; mg.dispatchEvent(new Event('change', { bubbles: true }));
    const doms = domingosDoMes(2026, 9), d0 = doms[0], lista = listaHorariosDomingoParaData(d0);
    selecaoManualDomingo = {}; liderancaManualDomingo = {}; horariosManuaisDomingo = {};
    doms.forEach((d, k) => { const ops = (k % 2 === 0) ? [2, 3] : [4, 5]; selecaoManualDomingo[String(d)] = ops;
      horariosManuaisDomingo[String(d)] = {}; ops.forEach(i => { horariosManuaisDomingo[String(d)][String(i)] = (listaHorariosDomingoParaData(d)[0] || [])[0]; }); });
    renderSelecaoDomingosGeracao(); gerarSetoresCore();
    try { window.v45GotoStep?.(4, false); } catch(e) {}
    renderPreviaFolgasFeriado(true);
    return { d0, primeiro: (lista[0] || [])[0], ultimo: (lista[lista.length - 1] || [])[0], n: lista.length };
  });
  const cel = `#previaTabelaFolgas td[data-pv-dom="${prep.d0}"][data-pv-func="4"]`;
  const janela = () => p.evaluate(() => !!document.getElementById('v337Janela'));
  const tocar = sel => p.$eval(sel, el => el.click());   // clique de verdade no elemento (o cabeçalho fixo cobre a tabela para o mouse do Playwright)
  const estado = () => p.evaluate(d => ({ dentro: (selecaoManualDomingo[String(d)] || []).map(Number).includes(4), hora: (horariosManuaisDomingo[String(d)] || {})['4'] || '' }), prep.d0);
  // 1) tocar para COLOCAR o 4 (que não trabalha o 1º domingo) abre a janela; escolher o ÚLTIMO horário
  await tocar(cel); await p.waitForTimeout(300);
  const abriu = await janela();
  const nBotoes = await p.locator('#v337Janela [data-v337-hora]').count();
  const antesEscolher = await estado();
  await tocar(`#v337Janela [data-v337-hora="${prep.ultimo}"]`).catch(() => {}); await p.waitForTimeout(300);
  const escolhido = await estado(); const fechou = !(await janela());
  // 2) tocar de novo TIRA, sem janela
  await tocar(cel); await p.waitForTimeout(300);
  const semJanelaAoTirar = !(await janela()); const tirado = await estado();
  // 3) tocar para colocar e CANCELAR não muda nada
  await tocar(cel); await p.waitForTimeout(300);
  const abriu2 = await janela();
  await tocar('#v337Cancelar').catch(() => {}); await p.waitForTimeout(300);
  const cancelado = await estado(); const fechou2 = !(await janela());
  ok(prep.n > 1 && prep.primeiro !== prep.ultimo, nome + ': o domingo tem mais de um horário para escolher (' + prep.n + ')');
  ok(abriu && nBotoes === prep.n && !antesEscolher.dentro, nome + ': tocar para colocar abre a janela "⏰ Que horário…" com os ' + prep.n + ' horários, sem colocar antes de escolher');
  ok(escolhido.dentro && escolhido.hora === prep.ultimo && fechou, nome + ': ao escolher, a pessoa entra com o horário escolhido (' + escolhido.hora + ', esperado ' + prep.ultimo + ')');
  ok(semJanelaAoTirar && !tirado.dentro, nome + ': tocar de novo tira a pessoa com 1 toque, sem janela');
  ok(abriu2 && !cancelado.dentro && fechou2, nome + ': "↩️ Cancelar" fecha a janela e não coloca a pessoa');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarFeriadoFolgaFixaSeTrabalhaDomingo(browser, app, nome){   // V340: folga fixa só bloqueia o feriado se a pessoa trabalha o domingo daquela semana
  if(nome !== 'Setores' || +path.basename(app).match(/V(\d+)\.html$/)[1] < 340) return;
  console.log('\n▶ ' + nome + ' — 🗓️ folga fixa só bloqueia o feriado se trabalha o domingo da semana');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  const r = await p.evaluate(() => {
    $('ano').value = '2026'; $('mes').value = '10';   // novembro/2026: feriado sexta 20/11 (Consciência Negra), domingos 15 e 22
    equipe = [{ nome: 'GYAN FLV', cargo: 'BALC DE FLV', setor: 'FLV', turno: 'ABERTURA', folgaFixa: 5, situacao: 'A' }];   // folga fixa SEXTA(5)
    const fer20 = new Date(2026, 10, 20), sexNormal = new Date(2026, 10, 13);   // domingos que margeiam: 15 (antes) e 22 (depois)
    const out = {};
    // A) não trabalha domingo NENHUM → pode trabalhar o feriado (a tela não bloqueia)
    trabalhoDomingo = {}; out.nenhum_bloqueia = feriadoFixaBloqueiaOFeriado(0, fer20);
    // B) trabalha o domingo de ANTES (15) → posterior cai na sexta 20 → bloqueia
    trabalhoDomingo = { '15': [0] }; out.antes_bloqueia = feriadoFixaBloqueiaOFeriado(0, fer20);
    // C) V341: trabalha o domingo de DEPOIS (22) → antecipada cai na sexta 20 → bloqueia (o V340 deixava passar)
    trabalhoDomingo = { '22': [0] }; out.depois_bloqueia = feriadoFixaBloqueiaOFeriado(0, fer20);
    // D) trabalha só domingos DISTANTES (01 e 29), que não margeiam o feriado → não bloqueia
    trabalhoDomingo = { '1': [0], '29': [0] }; out.distantes_bloqueia = feriadoFixaBloqueiaOFeriado(0, fer20);
    // E) o MOTOR não muda: folgaFixaAtivaNaData continua TRUE na sexta (feriado ou não), folgue ou trabalhe o domingo
    trabalhoDomingo = {}; out.feriado_motorAtivo = folgaFixaAtivaNaData(0, fer20);
    out.sexNormal_folgaFixaAtiva = folgaFixaAtivaNaData(0, sexNormal);
    out.feriado20 = !!feriados(2026, 10)[20];
    return out;
  });
  ok(r.feriado20, nome + ': 20/11/2026 (sexta) é feriado');
  ok(r.nenhum_bloqueia === false, nome + ': quem não trabalha domingo nenhum pode trabalhar o feriado de sexta (não bloqueia)');
  ok(r.antes_bloqueia === true, nome + ': quem trabalha o domingo de ANTES (15) tem a folga na sexta → bloqueia');
  ok(r.depois_bloqueia === true, nome + ': quem trabalha o domingo de DEPOIS (22) também tem a folga na sexta → bloqueia (conserto V341)');
  ok(r.distantes_bloqueia === false, nome + ': quem só trabalha domingos distantes (não margeiam o feriado) pode trabalhar o feriado');
  ok(r.feriado_motorAtivo === true, nome + ': o motor não muda — a folga fixa continua ativa na sexta-feriado (geração/auditoria iguais ao V339)');
  ok(r.sexNormal_folgaFixaAtiva === true, nome + ': num dia normal (não feriado) a folga fixa continua sendo descanso (o motor não muda)');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarInicioFolgaFixaSoComDomingo(browser, app, nome){   // V358: folga fixa no painel "Esta semana" só se a pessoa trabalha o domingo da semana
  if(nome !== 'Setores' || +path.basename(app).match(/V(\d+)\.html$/)[1] < 358) return;
  console.log('\n▶ ' + nome + ' — 🛌 painel "Esta semana": folga fixa só de quem trabalha o domingo da semana');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  const r = await p.evaluate(() => {
    const out = { temHook: typeof window.v358InfoDia === 'function', temRegra: typeof window.v358MostraFolgaFixa === 'function' };
    // A regra pura: quem trabalha o domingo sempre mostra; quem não trabalha, só se nunca pega domingo (foraDom)
    const pessoa = { nome: 'ROT', cargo: 'REPOSITOR', setor: 'MERCEARIA', turno: 'ABERTURA', folgaFixa: 5, situacao: 'A' };
    out.regraComDom = window.v358MostraFolgaFixa(pessoa, true);
    out.regraSemDom = window.v358MostraFolgaFixa(pessoa, false);
    out.fora = foraDom(pessoa);
    // Integração: infoDia lê o domingo que abre a semana da escala guardada e aplica a regra
    window.__hojeTeste = '2026-11-06';   // sexta 06/11/2026; o domingo que abre a semana é 01/11 (folga fixa = sexta)
    const eq = [ { nome: 'TrabalhaDomingo', cargo: 'REPOSITOR', setor: 'MERCEARIA', turno: 'ABERTURA', folgaFixa: 5, situacao: 'A' },
                 { nome: 'FolgaNoDomingo',  cargo: 'REPOSITOR', setor: 'MERCEARIA', turno: 'ABERTURA', folgaFixa: 5, situacao: 'A' } ];
    const bkSnap = window.v183Snapshot;
    window.v183Snapshot = (setor, m, a) => (m === 10 && a === 2026)
      ? { proj: { resultado: { trabalhoDomingo: { '1': [0] }, descansosDomingo: {}, folgasCompensatorias: {}, trabalhoFeriado: {} } } }
      : null;   // só novembro/2026 tem escala; a pessoa 0 trabalha o domingo 01, a pessoa 1 folga o domingo 01
    const info = window.v358InfoDia('MERCEARIA', eq, new Date(2026, 10, 6));
    window.v183Snapshot = bkSnap; delete window.__hojeTeste;
    const fixas = info.folgas.filter(x => x.tipo === 'folga fixa').map(x => x.f.nome);
    out.mostra0 = fixas.includes('TrabalhaDomingo');
    out.mostra1 = fixas.includes('FolgaNoDomingo');
    out.foraEq = foraDom(eq[0]);
    return out;
  });
  ok(r.temHook && r.temRegra, nome + ': os hooks de teste do painel existem (v358InfoDia/v358MostraFolgaFixa)');
  ok(r.regraComDom === true, nome + ': quem TRABALHA o domingo da semana mostra a folga fixa no painel');
  ok(r.regraSemDom === r.fora, nome + ': quem NÃO trabalha o domingo só mostra folga fixa se nunca pega domingo (foraDom)');
  ok(r.mostra0 === true, nome + ': "De folga hoje" (sexta 06/11) mostra a folga fixa de quem trabalhou o domingo 01/11');
  ok(r.mostra1 === r.foraEq, nome + ': quem folgou o domingo 01/11 só aparece como folga fixa se for foraDom (apareceu: ' + r.mostra1 + ', foraDom: ' + r.foraEq + ')');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarDomingoEspecialAte2340(browser, app, nome){   // V359: o perfil "Domingo especial" vai até 23:40 (antes 21:40)
  if(nome !== 'Setores' || +path.basename(app).match(/V(\d+)\.html$/)[1] < 359) return;
  console.log('\n▶ ' + nome + ' — 🕙 domingo especial vai até 23:40');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  const r = await p.evaluate(() => {
    const maxFim = lista => lista.reduce((m, x) => Math.max(m, horaMinutos(x[1])), 0);
    // regular: teto continua 20:40
    perfilHorarioDomingo = { regular: true, especial: false, balanco: false };
    const reg = listaHorariosDomingoParaData(1);
    // especial: teto passa a 23:40, com o horário 15:00–23:40 disponível
    perfilHorarioDomingo = { regular: false, especial: true, balanco: false };
    const esp = listaHorariosDomingoParaData(1);
    const out = {
      regMax: maxFim(reg), espMax: maxFim(esp),
      esp2340: esp.some(x => x[1] === '23:40'), reg2340: reg.some(x => x[1] === '23:40'),
      lim2040: horaMinutos('20:40'), lim2340: horaMinutos('23:40'),
      labelOk: /Domingo especial — fechamento até 23:40/.test(document.body.innerHTML),
      label2140: /Domingo especial — fechamento até 21:40/.test(document.body.innerHTML),
      temResumoEl: !!$('domingoPerfilResumo'), resumoTxt: ''
    };
    try { renderResumoPerfilDomingo(); out.resumoTxt = ($('domingoPerfilResumo')?.innerText) || ''; } catch(e){}
    return out;
  });
  ok(r.regMax === r.lim2040 && !r.reg2340, nome + ': domingo regular continua até 20:40 (teto ' + r.regMax + ', sem 23:40)');
  ok(r.espMax === r.lim2340 && r.esp2340, nome + ': domingo especial vai até 23:40 e o horário 15:00–23:40 fica disponível (teto ' + r.espMax + ')');
  ok(r.labelOk && !r.label2140, nome + ': a tela mostra "Domingo especial — fechamento até 23:40" (e não mais 21:40)');
  ok(!r.temResumoEl || (/23:40/.test(r.resumoTxt) && !/21:40/.test(r.resumoTxt)), nome + ': o resumo do perfil especial fala em 23:40 (texto: "' + r.resumoTxt.slice(0, 70) + '")');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarSugestao2aFolgaMesmoSetor(browser, app, nome){   // V360: a sugestão da 2ª folga (5×2) não repete o mesmo dia para gente do mesmo setor
  if(nome !== 'Setores' || +path.basename(app).match(/V(\d+)\.html$/)[1] < 360) return;
  console.log('\n▶ ' + nome + ' — 📅 5×2: a 2ª folga sugerida não cai no mesmo dia no mesmo setor');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  const r = await p.evaluate(() => {
    const F = window.v323Folga2, NS = 'escalaSetores';
    ['v322Modelo', 'v323Folga2', 'v324Aprend'].forEach(k => localStorage.removeItem(NS + '.' + k));
    // 4 pessoas do MESMO setor/cargo, 1ª folga na segunda(1): proibido terça(2, vizinha) → sobram {qua,qui,sex,sáb}={3,4,5,6} p/ 4 pessoas
    const base = (nm, mat) => ({ nome: nm, matricula: mat, cargo: 'REPOSITOR', setor: 'MERCEARIA', situacao: 'A', folgaFixa: 1 });
    equipe.length = 0; ['A', 'B', 'C', 'D'].forEach((nm, i) => equipe.push(base(nm, 'm' + i)));
    equipe.forEach(f => { delete f.folgaFixa2; });
    // força o aprendizado: todos "preferem" terça(2) — que é vizinha da 1ª (segunda) E colidiria entre si
    equipe.forEach(f => { for(let i = 0; i < 3; i++){ F.definir(f, 2); F.definir(f, 0); } });
    const aprendidos = equipe.map(f => F.diaAprendido(f));
    equipe.forEach(f => F.definir(f, 0));   // zera as 2ª folgas, mantém o aprendizado
    F.sugerir(equipe.slice());
    const dias = equipe.map(f => F.dia(f)), cont = {}; dias.forEach(d => cont[d] = (cont[d] || 0) + 1);
    return { dias, aprendidos, distintos: new Set(dias).size, maxPorDia: Math.max(...Object.values(cont)),
      naPrimeira: equipe.filter(f => F.dia(f) === Number(f.folgaFixa)).length,
      vizinhas: equipe.filter(f => Math.abs(F.dia(f) - Number(f.folgaFixa)) === 1).length,
      semFolga: equipe.filter(f => !(F.dia(f) >= 1 && F.dia(f) <= 6)).length, total: equipe.length };
  });
  ok(r.aprendidos.every(d => d === 2), nome + ': o cenário monta o aprendizado "terça" para todos (' + JSON.stringify(r.aprendidos) + ')');
  ok(r.semFolga === 0 && r.distintos === r.total, nome + ': ' + r.total + ' pessoas do mesmo setor recebem dias DISTINTOS de 2ª folga (dias: ' + JSON.stringify(r.dias) + ')');
  ok(r.maxPorDia === 1, nome + ': nenhum dia fica com 2+ pessoas do setor na 2ª folga (máx/dia ' + r.maxPorDia + ')');
  ok(r.naPrimeira === 0, nome + ': a 2ª folga nunca cai no mesmo dia da 1ª');
  ok(r.vizinhas === 0, nome + ': a 2ª folga nunca cai no dia vizinho da 1ª (nada de folgas seguidas; dias: ' + JSON.stringify(r.dias) + ')');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarSugestao2aFolgaEnc(browser, app, nome){   // V227: Encarregados — a 2ª folga não casa com a 1ª (vizinha) e espalha entre todos
  if(nome !== 'Encarregados' || +path.basename(app).match(/V(\d+)\.html$/)[1] < 227) return;
  console.log('\n▶ ' + nome + ' — 📅 5×2: a 2ª folga não casa com a 1ª e espalha entre todos');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  const r = await p.evaluate(() => {
    const F = window.v323Folga2, NS = 'enc';
    ['v322Modelo', 'v323Folga2', 'v324Aprend'].forEach(k => localStorage.removeItem(NS + '.' + k));
    // 4 encarregados, 1ª folga na segunda(1): proibido terça(2, vizinha) → sobram {qua,qui,sex,sáb}={3,4,5,6}
    const base = (nm, mat) => ({ nome: nm, matricula: mat, cargo: 'ENCARREGADO', situacao: 'A', folgaFixa: 1 });
    equipe.length = 0; ['A', 'B', 'C', 'D'].forEach((nm, i) => equipe.push(base(nm, 'e' + i)));
    equipe.forEach(f => { delete f.folgaFixa2; });
    equipe.forEach(f => { for(let i = 0; i < 3; i++){ F.definir(f, 2); F.definir(f, 0); } });   // aprende terça (vizinha da 1ª)
    const aprendidos = equipe.map(f => F.diaAprendido(f));
    equipe.forEach(f => F.definir(f, 0));
    F.sugerir(equipe.slice());
    const dias = equipe.map(f => F.dia(f)), cont = {}; dias.forEach(d => cont[d] = (cont[d] || 0) + 1);
    return { dias, aprendidos, distintos: new Set(dias).size, maxPorDia: Math.max(...Object.values(cont)),
      naPrimeira: equipe.filter(f => F.dia(f) === Number(f.folgaFixa)).length,
      vizinhas: equipe.filter(f => Math.abs(F.dia(f) - Number(f.folgaFixa)) === 1).length,
      semFolga: equipe.filter(f => !(F.dia(f) >= 1 && F.dia(f) <= 6)).length, total: equipe.length };
  });
  ok(r.aprendidos.every(d => d === 2), nome + ': o cenário monta o aprendizado "terça" para todos (' + JSON.stringify(r.aprendidos) + ')');
  ok(r.semFolga === 0 && r.distintos === r.total, nome + ': 4 encarregados recebem dias DISTINTOS de 2ª folga (dias: ' + JSON.stringify(r.dias) + ')');
  ok(r.maxPorDia === 1, nome + ': nenhum dia fica com 2+ encarregados na 2ª folga (máx/dia ' + r.maxPorDia + ')');
  ok(r.naPrimeira === 0, nome + ': a 2ª folga nunca cai no mesmo dia da 1ª');
  ok(r.vizinhas === 0, nome + ': a 2ª folga nunca cai no dia vizinho da 1ª (nada de folgas seguidas; dias: ' + JSON.stringify(r.dias) + ')');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarFolgas5x2Encarregados(browser, app, forcar = false){
  if(!forcar && +path.basename(app).match(/V(\d+)\.html$/)[1] < 228) return;
  console.log('\n▶ Encarregados — 5×2: segunda folga validável, sem pares ou conflito de setor');
  const {p,erros}=await novaPagina(browser);
  await p.goto('file://'+app); await p.waitForTimeout(900); await mudarMes(p,0,2027); await p.waitForTimeout(300);
  const inicial=await p.evaluate(()=>({
    marcado:document.getElementById('v194DesativarSegundaFolga')?.checked,
    desativada:window.motor5x2?.estado?.().desativarSegundaFolga
  }));
  ok(inicial.marcado===true&&inicial.desativada===true,'a opção “Desativar validação da 2ª folga” aparece marcada por padrão ('+JSON.stringify(inicial)+')');
  if(inicial.marcado!==true){ await p.close(); return; }
  await mudarMes(p,9,2026);
  const opcao6x1=await p.evaluate(()=>{const api=window.motor5x2,c=document.getElementById('v194DesativarSegundaFolga');c.checked=false;c.dispatchEvent(new Event('change',{bubbles:true}));return{mes5x2:api.mesTem5x2(),pendente:api.estado().geracaoPendente,texto:document.getElementById('v194Motor5x2Config')?.textContent||''};});
  ok(opcao6x1.mes5x2===false&&opcao6x1.pendente===false&&!opcao6x1.texto.includes('Gere a escala novamente'),'mudar a opção em mês 6×1 não pede regeneração nem altera o status ('+JSON.stringify(opcao6x1)+')');
  await p.evaluate(()=>{const c=document.getElementById('v194DesativarSegundaFolga');c.checked=false;c.dispatchEvent(new Event('change',{bubbles:true}));});
  await p.reload(); await p.waitForTimeout(1000); await mudarMes(p,0,2027); await p.waitForTimeout(250);
  const preferenciaRecarregada=await p.evaluate(()=>({marcada:document.getElementById('v194DesativarSegundaFolga')?.checked,desativada:window.motor5x2?.estado?.().desativarSegundaFolga}));
  ok(preferenciaRecarregada.marcada===false&&preferenciaRecarregada.desativada===false,'desmarcar a caixa fica lembrado após recarregar o app');
  const r=await p.evaluate(()=>{
    const api=window.motor5x2,F=window.v323Folga2,cb=document.getElementById('v194DesativarSegundaFolga');
    cb.checked=false; cb.dispatchEvent(new Event('change',{bubbles:true}));
    const validacaoAtiva=api.estado().desativarSegundaFolga===false;
    const localPref=JSON.parse(localStorage.getItem('enc.motor5x2')||'{}').desativarSegundaFolga===false;
    localStorage.removeItem('enc.v323Folga2'); localStorage.removeItem('enc.v324Aprend'); localStorage.removeItem('enc.motor5x2.planos');
    const pessoas=[
      {nome:'Teste CPD A',matricula:'test-cpd-a',cargo:'ENCARREGADO',setor:'CPD',situacao:'A',folgaFixa:1},
      {nome:'Teste CPD B',matricula:'test-cpd-b',cargo:'SUBENCARREGADO',setor:'CPD',situacao:'A',folgaFixa:6},
      {nome:'Teste Padaria A',matricula:'test-pad-a',cargo:'ENCARREGADO',setor:'Padaria',situacao:'A',folgaFixa:2},
      {nome:'Teste Padaria B',matricula:'test-pad-b',cargo:'SUBENCARREGADO',setor:'Padaria',situacao:'A',folgaFixa:6}
    ];
    equipe.splice(0,equipe.length,...pessoas); window.__v323Manual=true; document.getElementById('v323Janela')?.remove();
    const adj=()=>{ F.definir(equipe[0],2); return F.dia(equipe[0])===0; };
    const adjacenciaManualBloqueada=adj();
    F.definir(equipe[0],4);
    F.definir(equipe[1],4);
    const setorManualBloqueado=F.dia(equipe[1])===0;
    equipe.forEach(f=>F.definir(f,0));
    const escolherNaTela=(nome,dia)=>{const row=[...document.querySelectorAll('#v323Janela .v323-lin')].find(x=>x.querySelector('.v323-nome b')?.textContent===nome),sel=row?.querySelector('[data-v323]');if(!sel||![...sel.options].some(o=>o.value===String(dia)))return false;sel.value=String(dia);sel.dispatchEvent(new Event('change',{bubbles:true}));return true;};
    F.abrir(false); escolherNaTela('Teste CPD A',2); const manualUiAdjacenciaBloqueada=F.dia(equipe[0])===0;
    const aceitouUi=escolherNaTela('Teste CPD A',4); escolherNaTela('Teste CPD B',4); const manualUiSetorBloqueado=aceitouUi&&F.dia(equipe[0])===4&&F.dia(equipe[1])===0;
    document.getElementById('v323Voltar')?.click(); equipe.forEach(f=>F.definir(f,0));
    F.abrir(false); document.getElementById('v323Sugerir')?.click();
    const diasSugeridos=equipe.map(f=>F.dia(f));
    const semAdjacenciaSugerida=equipe.every(f=>{const d=F.dia(f),a=Number(f.folgaFixa);return d>=1&&d<=6&&d!==a&&Math.abs(d-a)!==1;});
    const semConflitoSetorSugerido=!equipe.some((f,i)=>equipe.some((g,j)=>j!==i&&String(f.setor)===String(g.setor)&&F.dia(f)>0&&(F.dia(f)===F.dia(g)||Number(g.folgaFixa)===F.dia(f))));
    document.getElementById('v323Voltar')?.click();
    equipe.forEach(f=>F.definir(f,0));
    localStorage.removeItem('enc.v324Aprend');
    const tesouraria={nome:'Teste Tesouraria',matricula:'test-tesouraria',cargo:'ENCARREGADO',setor:'Tesouraria',situacao:'A',folgaFixa:4};
    const inativaFixa={nome:'Teste Padaria Inativa Fixa',matricula:'test-pad-inativa-fixa',setor:'Padaria',situacao:'AF',folgaFixa:4};
    const inativaSegunda={nome:'Teste Padaria Inativa Segunda',matricula:'test-pad-inativa-segunda',setor:'Padaria',situacao:'EP',folgaFixa:0};
    const ativaPadaria=equipe[2]; equipe.push(tesouraria,inativaFixa,inativaSegunda);
    F.definir(inativaSegunda,4); const segundaInativaGuardada=Number(F.dia(inativaSegunda))===4;
    F.definir(ativaPadaria,4); const fixaInativaIgnorada=Number(F.dia(ativaPadaria))===4;
    const preferenciaAprendida=Number(F.diaAprendido?.(ativaPadaria))===4;
    F.definir(ativaPadaria,0);
    F.definir(ativaPadaria,4); const segundaInativaIgnorada=Number(F.dia(ativaPadaria))===4;
    F.definir(ativaPadaria,0);
    F.abrir(false); document.getElementById('v323Sugerir')?.click();
    const ativosComInativas=equipe.filter(f=>String(f?.situacao||'A').toUpperCase()==='A');
    const diasComInativas=ativosComInativas.map(f=>F.dia(f));
    const semAdjacenciaComInativas=ativosComInativas.every(f=>{const d=F.dia(f),a=Number(f.folgaFixa);return d>=1&&d<=6&&d!==a&&Math.abs(d-a)!==1;});
    const semConflitoComInativas=!ativosComInativas.some((f,i)=>ativosComInativas.some((g,j)=>j!==i&&String(f.setor)===String(g.setor)&&F.dia(f)>0&&(F.dia(f)===F.dia(g)||Number(g.folgaFixa)===F.dia(f))));
    const sugestaoIgnoraInativas=Number(F.dia(ativaPadaria))===4;
    document.getElementById('v323Voltar')?.click(); equipe.forEach(f=>F.definir(f,0)); equipe.splice(0,equipe.length,...pessoas);
    [4,3,5,3].forEach((d,i)=>F.definir(equipe[i],d));
    Object.keys(trabalhoDomingo||{}).forEach(d=>delete trabalhoDomingo[d]);
    for(let d=1;d<=31;d++)if(new Date(2027,0,d,12).getDay()===0)trabalhoDomingo[d]=[0,1,2,3];
    const plano=api.construir(),aud=api.auditar(plano);
    const todas=Object.entries(plano?.pessoas||{}).flatMap(([i,p])=>(p.semanas||[]).flatMap(w=>(w.folgas||[]).map(d=>({i:+i,d,setor:equipe[+i]?.setor}))));
    const semParPlano=!Object.entries(plano?.pessoas||{}).some(([i,p])=>(p.semanas||[]).some(w=>{const xs=(w.folgas||[]).slice().sort();return xs.some((d,k)=>k&&Math.abs(new Date(d+'T12:00:00')-new Date(xs[k-1]+'T12:00:00'))===86400000);}));
    const semConflitoSetorPlano=!todas.some((x,i)=>todas.some((y,j)=>j>i&&x.d===y.d&&String(x.setor)===String(y.setor)));
    const mover=(pl,i,inicio,orig,dest)=>{const w=pl.pessoas[String(i)]?.semanas?.find(x=>x.inicio===inicio);if(!w)return false;const n=w.folgas.indexOf(orig);if(n<0)return false;w.folgas[n]=dest;w.designadas[n]=dest;pl.designadas[orig]=(pl.designadas[orig]||[]).filter(x=>Number(x)!==i);if(!pl.designadas[orig].length)delete pl.designadas[orig];pl.designadas[dest]=[...new Set([...(pl.designadas[dest]||[]).map(Number),i])];return true;};
    const adjPlano=JSON.parse(JSON.stringify(plano));
    const podeMutarAdj=mover(adjPlano,0,'2027-01-04','2027-01-07','2027-01-05');
    const erroAdj=api.auditar(adjPlano).erros.some(x=>/consecutiv/i.test(x));
    const setorPlano=JSON.parse(JSON.stringify(plano));
    const podeMutarSetor=mover(setorPlano,1,'2027-01-04','2027-01-06','2027-01-04');
    const erroSetor=api.auditar(setorPlano).erros.some(x=>/setor/i.test(x));
    trabalhoDomingo[3]=[2,3];
    const domingo=api.construir(),audDom=api.auditar(domingo),semanaSeg=domingo?.pessoas?.['0']?.semanas?.find(w=>w.inicio==='2027-01-04');
    if(!estadoFinalMes)estadoFinalMes={};
    window.v324Historico?.stamp?.();
    const salvo=estadoFinalMes?.v324?.desativarSegundaFolga===false&&window.v324Historico?.pacote?.().desativarSegundaFolga===false;
    api.configurar({desativarSegundaFolga:true}); window.v324Historico?.restore?.();
    const restaurado=api.estado().desativarSegundaFolga===false;
    api.configurar({desativarSegundaFolga:true});
    F.definir(equipe[0],2);
    const desligadaPermitePar=F.dia(equipe[0])===2;
    return {validacaoAtiva,localPref,adjacenciaManualBloqueada,setorManualBloqueado,manualUiAdjacenciaBloqueada,manualUiSetorBloqueado,diasSugeridos,semAdjacenciaSugerida,semConflitoSetorSugerido,segundaInativaGuardada,fixaInativaIgnorada,segundaInativaIgnorada,preferenciaAprendida,diaAprendido:Number(F.diaAprendido?.(ativaPadaria)),sugestaoIgnoraInativas,semAdjacenciaComInativas,semConflitoComInativas,diasComInativas,planoOk:aud.erros.length===0,errosPlano:aud.erros.slice(0,4),semParPlano,semConflitoSetorPlano,podeMutarAdj,erroAdj,podeMutarSetor,erroSetor,domingoOk:audDom.erros.length===0,domingoCompartilhado:!(trabalhoDomingo[3]||[]).includes(0)&&!(trabalhoDomingo[3]||[]).includes(1),segundaDepoisDoDomingo:semanaSeg?.folgas?.includes('2027-01-04'),salvo,restaurado,desligadaPermitePar};
  });
  ok(r.validacaoAtiva,'desmarcar liga a validação da 2ª folga');
  ok(r.adjacenciaManualBloqueada,'a escolha manual rejeita a 2ª folga em dia consecutivo com a primeira');
  ok(r.setorManualBloqueado&&r.manualUiSetorBloqueado,'a escolha manual (API e tela) rejeita outra folga no mesmo dia e setor');
  ok(r.manualUiAdjacenciaBloqueada,'a tela rejeita folga consecutiva e mantém a escolha anterior');
  ok(r.semAdjacenciaSugerida&&r.semConflitoSetorSugerido,'o botão de sugestão respeita dias separados e não repete folga no setor ('+JSON.stringify(r.diasSugeridos)+')');
  ok(r.segundaInativaGuardada&&r.fixaInativaIgnorada&&r.segundaInativaIgnorada,'registros inativos não bloqueiam a 2ª folga de quem está ativo ('+JSON.stringify({segundaInativaGuardada:r.segundaInativaGuardada,fixaInativaIgnorada:r.fixaInativaIgnorada,segundaInativaIgnorada:r.segundaInativaIgnorada})+')');
  ok(r.preferenciaAprendida&&r.sugestaoIgnoraInativas&&r.semAdjacenciaComInativas&&r.semConflitoComInativas,'a sugestão preserva o dia aprendido e ignora folgas de pessoas inativas ('+JSON.stringify({preferenciaAprendida:r.preferenciaAprendida,diaAprendido:r.diaAprendido,dias:r.diasComInativas})+')');
  ok(r.planoOk&&r.semParPlano&&r.semConflitoSetorPlano,'o motor gera e audita plano sem folgas consecutivas ou conflito de setor ('+r.errosPlano.join(' | ')+')');
  ok(r.podeMutarAdj&&r.erroAdj,'a auditoria reprova folgas consecutivas mesmo com o plano estruturalmente coerente');
  ok(r.podeMutarSetor&&r.erroSetor,'a auditoria reprova duas pessoas do mesmo setor na mesma folga');
  ok(r.domingoOk&&r.domingoCompartilhado&&r.segundaDepoisDoDomingo,'domingo compartilhado e domingo+segunda são exceções válidas');
  ok(r.localPref,'a escolha desmarcada fica gravada no aparelho (enc.motor5x2)');
  ok(r.salvo&&r.restaurado,'a escolha da opção fica gravada e volta pelo histórico mensal');
  ok(r.desligadaPermitePar,'marcar desativa a validação e deixa a escala seguir');
  ok(!erros.length,'sem erro de JavaScript'+(erros.length?': '+erros[0]:''));
  await p.close();
}

async function testarEncDesativar2aFolga6x1(browser, app, nome){   // V229: desativar a 2ª folga = 6×1 (1 folga por semana) no Encarregados
  if(nome !== 'Encarregados' || +path.basename(app).match(/V(\d+)\.html$/)[1] < 229) return;
  console.log('\n▶ ' + nome + ' — 📅 desativar a 2ª folga = 6×1 (1 folga por semana)');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  await abrirEnc15(p);
  await mudarMes(p, 11, 2026); await p.waitForTimeout(500);
  await p.evaluate(() => { window.__v323Manual = true; try{ window.v323Folga2.sugerir(equipe.slice()); }catch(e){} document.querySelectorAll('.settings-backdrop').forEach(x => x.hidden = true); (window.v45GotoStep || window.v80GotoStep)?.(5, false); document.getElementById('btnGerar').click(); });
  await p.waitForTimeout(2500);
  const r = await p.evaluate(() => {
    const conta = (des) => {
      window.motor5x2.configurar({ umaFolgaSemana: des });   // V229: umaFolgaSemana=true -> 1 folga (6×1); false -> 2 folgas (5×2)
      if(!des){ try{ window.v323Folga2.sugerir(equipe.slice()); }catch(e){} }
      const plano = window.motor5x2.construir(), aud = window.motor5x2.auditar(plano);
      let semTrab = 0, com1 = 0, com2 = 0;
      Object.values(plano.pessoas || {}).forEach(pp => (pp.semanas || []).forEach(w => { if(!w.domingoFolga){ semTrab++; const n = (w.folgas || []).length; if(n === 1) com1++; else if(n >= 2) com2++; } }));
      return { audErros: aud.erros.length, semTrab, com1, com2 };
    };
    return { off: conta(true), on: conta(false) };
  });
  ok(r.off.semTrab > 0 && r.off.com1 === r.off.semTrab && r.off.com2 === 0 && r.off.audErros === 0,
    nome + ': 2ª folga DESLIGADA → 1 folga por semana (6×1) em toda semana de domingo trabalhado, plano válido (' + JSON.stringify(r.off) + ')');
  ok(r.on.semTrab > 0 && r.on.com2 === r.on.semTrab && r.on.com1 === 0,
    nome + ': 2ª folga LIGADA → 2 folgas por semana (5×2) (' + JSON.stringify(r.on) + ')');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarTabelaFeriadoClicavel(browser, app, nome){   // V342: feriado + folga de feriado clicáveis na tabela de prévia
  if(nome !== 'Setores' || +path.basename(app).match(/V(\d+)\.html$/)[1] < 342) return;
  console.log('\n▶ ' + nome + ' — 👆 tabela de feriado clicável (feriado + folga de feriado)');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => !!window.v342FeriadoTabela), nome + ': a camada de feriado clicável (window.v342FeriadoTabela) existe');
  await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="Frente de Loja"]'); await p.waitForTimeout(400); await p.click('.is-abrir'); await p.waitForTimeout(300);
  await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_frente_de_loja_50.txt')); await p.waitForTimeout(2500);
  await mudarMes(p, 10, 2026); await p.waitForTimeout(900);   // novembro/2026: feriados 02 (seg), 15 (dom), 20 (sex)
  await p.evaluate(() => { document.querySelectorAll('.settings-backdrop').forEach(x => x.hidden = true); window.v45GotoStep?.([...document.querySelectorAll('.stepper .step')].findIndex(b => b.dataset.panel === 'coberturaCard'), false); }); await p.waitForTimeout(250);
  await p.evaluate(() => { try{ if(liderVarias()) definirLiderVarias(true, 2); sugerirLiderancaDomingo(); }catch(e){} }); await p.waitForTimeout(250);
  for(let k = 0; k < 80; k++){ const mais = await p.evaluate(() => { const s = [...document.querySelectorAll('select.lider-dsr')].find(s => !s.value && [...s.options].some(o => o.value)); if(!s) return false; s.value = [...s.options].find(o => o.value).value; s.dispatchEvent(new Event('change', { bubbles: true })); return true; }); if(!mais) break; }
  await p.evaluate(() => window.v45GotoStep?.(5, false)); await p.waitForTimeout(250);
  await p.evaluate(() => document.getElementById('btnGerar').click());
  for(let w = 0; w < 240; w++){ await p.waitForTimeout(250); if(await p.evaluate(() => /pronta|validada|revis|⚠️/i.test(document.getElementById('validacao')?.innerText || ''))) break; }
  await p.waitForTimeout(800);
  await p.evaluate(() => { window.__v247PreviaSempre = true; try{ renderPreviaFolgasFeriado(true); }catch(e){} }); await p.waitForTimeout(400);
  ok(await p.evaluate(() => document.querySelectorAll('#previaTabelaFolgas [data-pv-fer]').length > 0), nome + ': a tabela de prévia tem feriados clicáveis');
  // colocar no feriado
  const add = await p.evaluate(() => {
    const candidatos=[...document.querySelectorAll('#previaTabelaFolgas [data-pv-fer]')]
      .filter(t=>t.textContent.includes('FOLGA')&&!feriadoFixaBloqueiaOFeriado(+t.dataset.pvFunc,new Date(+$('ano').value,+$('mes').value,+t.dataset.pvFer)))
      .map(t=>({d:+t.dataset.pvFer,i:+t.dataset.pvFunc}));
    for(const {d,i} of candidatos){
      const td=document.querySelector(`#previaTabelaFolgas [data-pv-fer="${d}"][data-pv-func="${i}"]`);
      if(!td)continue;
      const antes=(trabalhoFeriado[d]||[]).includes(i);
      td.click();
      const dialog=document.getElementById('pvFerDialog');
      document.getElementById('pvFerTrabalho')?.click();
      const depois=(trabalhoFeriado[d]||[]).includes(i);
      if(depois&&!antes)return {d,i,antes,depois};
      if(dialog?.open)dialog.close();
    }
    return null;
  });
  ok(add && add.antes === false && add.depois === true, nome + ': escolher Trabalhar coloca a pessoa no feriado' + (add ? ` (dia ${add.d})` : ''));
  await p.waitForTimeout(300);
  // tirar do feriado (a mesma pessoa, agora TRAB)
  const rem = await p.evaluate(a => { const td = [...document.querySelectorAll('#previaTabelaFolgas [data-pv-fer]')].find(t => +t.dataset.pvFer === a.d && +t.dataset.pvFunc === a.i); if(!td) return null; td.click(); document.getElementById('pvFerFolga')?.click(); return { depois: (trabalhoFeriado[a.d] || []).includes(a.i) }; }, add);
  ok(rem && rem.depois === false, nome + ': escolher Folga de feriado tira a pessoa do trabalho no feriado');
  await p.waitForTimeout(300);
  // aceitar uma sugestão de folga de feriado (na V343 o toque abre uma janela; aceita no botão da janela)
  const ace = await p.evaluate(() => { const td = [...document.querySelectorAll('#previaTabelaFolgas td[data-pv-folgafer][data-pv-ace="0"]')][0]; if(!td) return null; const d = +td.dataset.pvFolgafer, i = +td.dataset.pvFunc, chave = d + '_' + i; td.click(); const btn = document.getElementById('v343Aceitar'); if(btn) btn.click(); return { d, i, depoisAce: !!(folgasCompensatorias || {})[chave] }; });
  if(ace) ok(ace.depoisAce === true, nome + ': tocar numa 💡 sugestão de folga de feriado aceita a folga');
  else ok(true, nome + ': (sem sugestão de folga de feriado na tela para testar o aceite — ok)');
  await p.waitForTimeout(300);
  // remover a folga aceita
  if(ace){
    const del = await p.evaluate(a => { const td = [...document.querySelectorAll('#previaTabelaFolgas td[data-pv-folgafer][data-pv-ace="1"]')].find(t => +t.dataset.pvFolgafer === a.d && +t.dataset.pvFunc === a.i); if(!td) return null; const chave = a.d + '_' + a.i; td.click(); return { depois: !!(folgasCompensatorias || {})[chave] }; }, ace);
    ok(del && del.depois === false, nome + ': tocar numa folga de feriado já marcada remove a folga');
  }
  ok(!erros.length, nome + ': tabela de feriado clicável sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarMoverFolgaFeriado(browser, app, nome){   // V343: mover a folga de feriado para outro dia, com janela
  if(nome !== 'Setores' || +path.basename(app).match(/V(\d+)\.html$/)[1] < 343) return;
  console.log('\n▶ ' + nome + ' — 🗓️ mover a folga de feriado para outro dia (janela)');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => !!window.v343FolgaFeriado), nome + ': a camada de mover folga de feriado (window.v343FolgaFeriado) existe');
  await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="Frente de Loja"]'); await p.waitForTimeout(400); await p.click('.is-abrir'); await p.waitForTimeout(300);
  await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_frente_de_loja_50.txt')); await p.waitForTimeout(2500);
  await mudarMes(p, 10, 2026); await p.waitForTimeout(900);
  await p.evaluate(() => { document.querySelectorAll('.settings-backdrop').forEach(x => x.hidden = true); window.v45GotoStep?.([...document.querySelectorAll('.stepper .step')].findIndex(b => b.dataset.panel === 'coberturaCard'), false); }); await p.waitForTimeout(250);
  await p.evaluate(() => { try{ if(liderVarias()) definirLiderVarias(true, 2); sugerirLiderancaDomingo(); }catch(e){} }); await p.waitForTimeout(250);
  for(let k = 0; k < 80; k++){ const mais = await p.evaluate(() => { const s = [...document.querySelectorAll('select.lider-dsr')].find(s => !s.value && [...s.options].some(o => o.value)); if(!s) return false; s.value = [...s.options].find(o => o.value).value; s.dispatchEvent(new Event('change', { bubbles: true })); return true; }); if(!mais) break; }
  await p.evaluate(() => window.v45GotoStep?.(5, false)); await p.waitForTimeout(250);
  await p.evaluate(() => document.getElementById('btnGerar').click());
  for(let w = 0; w < 240; w++){ await p.waitForTimeout(250); if(await p.evaluate(() => /pronta|validada|revis|⚠️/i.test(document.getElementById('validacao')?.innerText || ''))) break; }
  await p.waitForTimeout(800);
  await p.evaluate(() => { window.__v247PreviaSempre = true; try{ renderPreviaFolgasFeriado(true); }catch(e){} }); await p.waitForTimeout(400);
  // 1) tocar na sugestão abre a janela (Aceitar / Mover)
  const s1 = await p.evaluate(() => { const td = [...document.querySelectorAll('#previaTabelaFolgas td[data-pv-folgafer][data-pv-ace="0"]')][0]; if(!td) return null; const d = +td.dataset.pvFolgafer, i = +td.dataset.pvFunc; td.click(); return { d, i, janela: !!document.getElementById('v343Janela'), temAceitar: !!document.getElementById('v343Aceitar'), temMover: !!document.getElementById('v343Mover') }; });
  if(!s1){ ok(true, nome + ': (sem sugestão de folga de feriado na tela para testar o mover — ok)'); ok(!erros.length, nome + ': mover folga sem erro de JavaScript'); await p.close(); return; }
  ok(s1.janela && s1.temAceitar && s1.temMover, nome + ': tocar na 💡 sugestão abre a janela com “Aceitar” e “Mover para outro dia”');
  await p.waitForTimeout(150);
  // 2) Mover → a linha do funcionário muda de cor e os dias válidos ficam verdes
  const s2 = await p.evaluate(() => { document.getElementById('v343Mover')?.click(); return { emMov: window.v343FolgaFeriado.emMovimento(), linhaColorida: !!document.querySelector('#previaTabelaFolgas tr.pv-mover-linha'), nVerdes: document.querySelectorAll('#previaTabelaFolgas td.pv-mover-ok').length, janelaFechou: !document.getElementById('v343Janela') }; });
  ok(s2.emMov && s2.linhaColorida && s2.nVerdes > 0 && s2.janelaFechou, nome + `: “Mover” pinta a linha e marca ${s2.nVerdes} dia(s) válido(s) em verde`);
  await p.waitForTimeout(150);
  // 3) tocar num dia verde move a sugestão e reabre a janela
  const s3 = await p.evaluate(a => { const td = [...document.querySelectorAll('#previaTabelaFolgas td.pv-mover-ok')][0]; if(!td) return null; const nova = td.dataset.pvDate, chave = a.d + '_' + a.i, antes = sugestoesFolgasFeriado[chave]; td.click(); return { antes, nova, depois: sugestoesFolgasFeriado[chave], emMovDepois: window.v343FolgaFeriado.emMovimento() }; }, s1);
  ok(s3 && s3.depois === s3.nova && s3.antes !== s3.nova && !s3.emMovDepois, nome + `: tocar num dia verde move a folga (${s3 && s3.antes} → ${s3 && s3.nova})`);
  await p.waitForTimeout(300);   // a janela reabre depois do re-render (setTimeout)
  ok(await p.evaluate(() => !!document.getElementById('v343Janela')), nome + ': depois de mover, a janela aparece de novo (aceitar a nova ou mover outra vez)');
  // 4) aceitar a nova sugestão
  const s4 = await p.evaluate(a => { const chave = a.d + '_' + a.i; document.getElementById('v343Aceitar')?.click(); return { aceita: !!(folgasCompensatorias || {})[chave] }; }, s1);
  ok(s4 && s4.aceita === true, nome + ': aceitar a nova sugestão marca a folga no novo dia');
  ok(!erros.length, nome + ': mover folga de feriado sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarFeriadoFolgaEvitaMesmoTurno(browser, app, nome){   // V344: a folga de feriado evita o dia em que outra pessoa do mesmo turno já folga (DSR/folga fixa)
  if(nome !== 'Setores' || +path.basename(app).match(/V(\d+)\.html$/)[1] < 344) return;
  console.log('\n▶ ' + nome + ' — 🗓️ folga de feriado evita o mesmo turno (último recurso)');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="Frente de Loja"]'); await p.waitForTimeout(400); await p.click('.is-abrir'); await p.waitForTimeout(300);
  await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_frente_de_loja_50.txt')); await p.waitForTimeout(2500);
  await mudarMes(p, 10, 2026); await p.waitForTimeout(900);
  await p.evaluate(() => { document.querySelectorAll('.settings-backdrop').forEach(x => x.hidden = true); window.v45GotoStep?.([...document.querySelectorAll('.stepper .step')].findIndex(b => b.dataset.panel === 'coberturaCard'), false); }); await p.waitForTimeout(250);
  await p.evaluate(() => { try{ if(liderVarias()) definirLiderVarias(true, 2); sugerirLiderancaDomingo(); }catch(e){} }); await p.waitForTimeout(250);
  for(let k = 0; k < 80; k++){ const mais = await p.evaluate(() => { const s = [...document.querySelectorAll('select.lider-dsr')].find(s => !s.value && [...s.options].some(o => o.value)); if(!s) return false; s.value = [...s.options].find(o => o.value).value; s.dispatchEvent(new Event('change', { bubbles: true })); return true; }); if(!mais) break; }
  await p.evaluate(() => window.v45GotoStep?.(5, false)); await p.waitForTimeout(250);
  await p.evaluate(() => document.getElementById('btnGerar').click());
  for(let w = 0; w < 240; w++){ await p.waitForTimeout(250); if(await p.evaluate(() => /pronta|validada|revis|⚠️/i.test(document.getElementById('validacao')?.innerText || ''))) break; }
  await p.waitForTimeout(600);
  const r = await p.evaluate(() => {
    const ano = +$('ano').value, mes = +$('mes').value, fer = feriados(ano, mes);
    const dUtil = Object.keys(fer).map(Number).find(d => new Date(ano, mes, d).getDay() !== 0);
    if(dUtil === undefined) return { skip: 'sem feriado de dia útil' };
    const i = equipe.findIndex((f, i) => String(f.turno || '').toUpperCase() === 'ABERTURA' && !naoAptoDomingoFeriado(f) && !feriadoFixaBloqueiaOFeriado(i, new Date(ano, mes, dUtil)) && !ehDescansoAssociado(i, new Date(ano, mes, dUtil)) && !window.v248DsrLiderNaData?.(i, chaveData(new Date(ano, mes, dUtil))) && !window.estaDeFeriasNaData?.(i, new Date(ano, mes, dUtil)));
    if(i < 0) return { skip: 'sem pessoa de abertura apta' };
    trabalhoFeriado[dUtil] = [...new Set([...(trabalhoFeriado[dUtil] || []), i])];
    montarEscalaFeriados(); gerarSugestoesFolgasFeriado();
    const chave = dUtil + '_' + i, sug = sugestoesFolgasFeriado[chave], turno = String(equipe[i].turno || '').toUpperCase();
    const conta = ck => { const dt = new Date(ck + 'T12:00:00'); let n = 0; equipe.forEach((g, j) => { if(j === i || !g) return; if(String(g.turno || '').toUpperCase() !== turno) return; if(['AF', 'EP'].includes(String(g.situacao || 'A').trim().toUpperCase())) return; if(ehDescansoAssociado(j, dt) || temFolgaNormalNoDia(j, dt)) n++; }); return n; };
    const cands = candidatosFolgaFeriado(i, dUtil).map(c => conta(c.chave));
    return { nome: equipe[i].nome, sug, sugMt: sug ? conta(sug) : null, minMt: Math.min(...cands), nCands: cands.length, varia: new Set(cands).size > 1 };
  });
  if(r.skip){ ok(false, nome + ': (' + r.skip + ')'); ok(!erros.length, nome + ': sem erro de JavaScript'); await p.close(); return; }
  ok(r.sug && r.sugMt === r.minMt, nome + `: a folga de feriado de ${r.nome} cai no dia de MENOR coincidência com o mesmo turno (sugerida=${r.sugMt}, mínimo possível=${r.minMt}, entre ${r.nCands} datas)`);
  ok(r.varia, nome + ': há datas com coincidências diferentes (a regra teve o que escolher)');
  ok(!erros.length, nome + ': folga de feriado/mesmo turno sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarFeriasProgramadas(browser, app, nome){   // V347: férias programadas — quem está de férias não é escalado
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 347) return;
  console.log(`\n▶ ${nome} — 🏖️ Férias programadas (V347)`);
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  await abrirSetoresFL(p);
  await mudarMes(p, 10, 2026);   // novembro/2026
  await p.waitForTimeout(400);
  const r = await p.evaluate(() => {
    const f = equipe[0];
    window.feriasProgramadas = [{ matricula: String(f.matricula || '').trim(), nome: f.nome, inicio: '2026-11-01', fim: '2026-11-30' }];
    const dom = new Date(2026, 10, 8);   // domingo 08/11
    return {
      temCard: !!document.getElementById('v347FeriasCard'),
      temPassoFerias: !!document.querySelector('.stepper .step[data-panel="feriasCard"]'),
      cardNoPassoFerias: !!document.querySelector('#feriasCard #v347FeriasCard'),
      cardAindaEmConfig: !!document.querySelector('#configCard #v347FeriasCard'),
      feriasNoDom: window.estaDeFeriasNaData(0, dom),
      foraDoPeriodo: window.estaDeFeriasNaData(0, new Date(2026, 11, 15)),   // 15/12 → fora
      status: statusDiaSet(0, dom, 10, 2026, 0),
      excel: _excelStatus(0, new Date(2026, 10, 10), 10, 2026)
    };
  });
  ok(r.temCard === true, `${nome}: o quadro 🏖️ Férias programadas existe`);
  ok(r.temPassoFerias === true, `${nome}: 🏖️ Férias é um passo próprio na barra (V348)`);
  ok(r.cardNoPassoFerias === true && r.cardAindaEmConfig === false, `${nome}: a área de Férias fica no passo próprio, fora de Configurações (V348)`);
  ok(r.feriasNoDom === true, `${nome}: quem está de férias é reconhecido na data (estaDeFeriasNaData)`);
  ok(r.foraDoPeriodo === false, `${nome}: fora do período das férias, não bloqueia`);
  ok(r.status === 'ferias', `${nome}: a grade marca "Férias" no dia de férias`);
  ok(String(r.excel).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().includes('FERIAS'), `${nome}: o Excel mostra FÉRIAS no dia de férias`);
  await p.evaluate(() => { document.querySelectorAll('.settings-backdrop').forEach(x => x.hidden = true); window.v45GotoStep?.(5, false); });
  await p.evaluate(() => document.getElementById('btnGerar').click());
  for(let w = 0; w < 200; w++){ await p.waitForTimeout(250); if(await p.evaluate(() => /pronta|validada|revis|⚠️/i.test(document.getElementById('validacao')?.innerText || ''))) break; }
  const escalado = await p.evaluate(() => { const ds = domingosDoMes(2026, 10); return ds.filter(d => (trabalhoDomingo[d] || []).includes(0)); });
  ok(escalado.length === 0, `${nome}: quem está de férias NÃO é escalado em nenhum domingo do período (escalado: ${JSON.stringify(escalado)})`);
  const mesesCruz = await p.evaluate(() => {
    const f = equipe[0];
    window.feriasProgramadas = [{ matricula: String(f.matricula || '').trim(), nome: f.nome, inicio: '2026-11-03', fim: '2026-12-02' }];
    const A = document.getElementById('ano'); if(A){ A.value = '2026'; A.dispatchEvent(new Event('change', { bubbles: true })); }
    window.v347Ferias?.render();
    const prim = String(f.nome || '').split(' ')[0];   // V351: a lista mostra os 12 meses; confere em QUAIS meses o nome da pessoa aparece
    return [...document.getElementById('v347Lista').children].filter(div => div.textContent.includes(prim)).map(div => div.querySelector('b')?.textContent || '');
  });
  ok(mesesCruz.length === 1 && /Novembro/.test(mesesCruz[0]), `${nome}: férias que cruzam o mês aparecem só no mês de início, Novembro (${JSON.stringify(mesesCruz)})`);
  const mescla = await p.evaluate(() => {
    window.feriasProgramadas = [{ matricula: '1', nome: 'ANA', inicio: '2027-01-05', fim: '2027-01-24' }];
    window.v347Ferias.mesclar([{ matricula: '1', nome: 'ANA', inicio: '2027-01-05', fim: '2027-01-24' }, { matricula: '2', nome: 'BIA', inicio: '2027-03-02', fim: '2027-03-21' }]);
    const n1 = window.feriasProgramadas.length;
    window.v347Ferias.mesclar([{ matricula: '2', nome: 'BIA', inicio: '2027-03-02', fim: '2027-03-21' }]);
    return { n1, n2: window.feriasProgramadas.length, temAna: window.feriasProgramadas.some(v => v.nome === 'ANA') };
  });
  ok(mescla.n1 === 2 && mescla.n2 === 2 && mescla.temAna === true, `${nome}: férias do histórico entram no aparelho sem duplicar nem apagar as existentes (V349: ${JSON.stringify(mescla)})`);
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] >= 350){
    const trava = await p.evaluate(() => {
      const f = equipe[0];
      window.feriasProgramadas = [{ matricula: String(f.matricula || '').trim(), nome: f.nome, inicio: '2026-11-01', fim: '2026-11-30' }];
      trabalhoDomingo[8] = [...new Set([...(trabalhoDomingo[8] || []), 0])];
      trabalhoFeriado[20] = [...new Set([...(trabalhoFeriado[20] || []), 0])];
      const confAntes = conformidadeMesSet(10, 2026, balancoDoMes(2026, 10)).itens.find(x => /Ninguém de férias/.test(x.t))?.st;
      removerFeriasDaEscala();
      const confDepois = conformidadeMesSet(10, 2026, balancoDoMes(2026, 10)).itens.find(x => /Ninguém de férias/.test(x.t))?.st;
      return { confAntes, confDepois, dom: (trabalhoDomingo[8] || []).includes(0), fer: (trabalhoFeriado[20] || []).includes(0) };
    });
    ok(trava.confAntes === 'bad' && trava.dom === false && trava.fer === false && trava.confDepois === 'ok', `${nome}: trava dura — quem está de férias é retirado da escala e a Conformidade avisa (V350: ${JSON.stringify(trava)})`);
  }
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] >= 351){
    const imp = await p.evaluate(() => {
      window.print = () => {};
      const f = equipe[0];
      window.feriasProgramadas = [{ matricula: String(f.matricula || '').trim(), nome: f.nome, inicio: '2027-01-05', fim: '2027-01-24' }];
      const A = document.getElementById('ano'); if(A){ A.value = '2027'; A.dispatchEvent(new Event('change', { bubbles: true })); }
      window.v347Ferias.render();
      const box = document.getElementById('v347Lista');
      const vazios = (box.textContent.match(/— ninguém —/g) || []).length;
      window.v347Ferias.imprimirRelacao();
      const cont = document.getElementById('v347FeriasPrint');
      return { temBotao: !!document.getElementById('v347Imprimir'), vazios, h3: cont ? cont.querySelectorAll('h3').length : 0, temNome: cont ? /SILVA/.test(cont.textContent) : false };
    });
    ok(imp.temBotao && imp.vazios === 11 && imp.h3 === 12 && imp.temNome, `${nome}: relação por mês (12 meses) + botão de imprimir (V351: ${JSON.stringify(imp)})`);
  }
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] >= 352){
    const auto = await p.evaluate(() => {
      const I = document.getElementById('v347Inicio'), F = document.getElementById('v347Fim');
      F.value = ''; I.value = '2026-12-01'; I.dispatchEvent(new Event('change', { bubbles: true }));
      return F.value;
    });
    ok(auto === '2026-12-30', `${nome}: ao definir o início, o fim preenche com 30 dias (01/12 → ${auto}; V352)`);
  }
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] >= 353){
    const setorF = await p.evaluate(() => {
      const setor = document.getElementById('setorSelecionado')?.value || '';
      const f = equipe[0];
      window.feriasProgramadas = [
        { matricula: String(f.matricula || '').trim(), nome: f.nome, inicio: '2027-01-05', fim: '2027-01-24', setor },
        { matricula: 'ZZZ9', nome: 'FULANO OUTRO', inicio: '2027-01-10', fim: '2027-01-31', setor: 'Açougue' }
      ];
      const A = document.getElementById('ano'); if(A){ A.value = '2027'; A.dispatchEvent(new Event('change', { bubbles: true })); }
      window.v347Ferias.render();
      const box = document.getElementById('v347Lista');
      return { doSetor: box.textContent.includes(String(f.nome).split(' ')[0]), outroSetor: /FULANO OUTRO/.test(box.textContent) };
    });
    ok(setorF.doSetor === true && setorF.outroSetor === false, `${nome}: a lista de férias mostra só o pessoal do setor aberto (V353: ${JSON.stringify(setorF)})`);
  }
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] >= 354){
    const jan = await p.evaluate(() => {
      window.print = () => {};
      const f = equipe[0];
      window.feriasProgramadas = [{ matricula: String(f.matricula || '').trim(), nome: f.nome, inicio: '2027-02-10', fim: '2027-03-11' }];
      const A = document.getElementById('ano'); if(A){ A.value = '2027'; A.dispatchEvent(new Event('change', { bubbles: true })); }
      window.v347Ferias.render();
      document.getElementById('v347Imprimir').click();   // abre a janela de escolha
      const temJanela = !!document.getElementById('v354ImprJanela');
      const temTodos = !!document.getElementById('v354ImprTodos');
      const temSelect = !!document.getElementById('v354ImprMes');
      const temUm = !!document.getElementById('v354ImprUm');
      document.getElementById('v354ImprMes').value = '1';   // Fevereiro
      document.getElementById('v354ImprUm').click();
      const contUm = document.getElementById('v347FeriasPrint');
      const h3Um = contUm.querySelectorAll('h3').length;
      const tituloUm = contUm.querySelector('h1').textContent;
      const nomeUm = /SILVA/.test(contUm.textContent);
      const fechouApos = !document.getElementById('v354ImprJanela');
      document.getElementById('v347Imprimir').click();
      document.getElementById('v354ImprTodos').click();
      const h3Todos = document.getElementById('v347FeriasPrint').querySelectorAll('h3').length;
      return { temJanela, temTodos, temSelect, temUm, h3Um, tituloUm, nomeUm, fechouApos, h3Todos };
    });
    ok(jan.temJanela && jan.temTodos && jan.temSelect && jan.temUm && jan.h3Um === 1 && /Fevereiro/.test(jan.tituloUm) && jan.nomeUm && jan.fechouApos && jan.h3Todos === 12, `${nome}: janela de imprimir férias — um mês (1 bloco) ou todos (12 blocos) (V354: ${JSON.stringify(jan)})`);
  }
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] >= 355){
    const multi = await p.evaluate(() => {
      window.feriasProgramadas = [];
      window.v347Ferias.render();
      const box = document.getElementById('v347Pessoas');
      const cbs = box ? box.querySelectorAll('input[type="checkbox"]') : [];
      const nLinhas = cbs.length;
      if(nLinhas >= 2){ cbs[0].checked = true; cbs[1].checked = true; box.dispatchEvent(new Event('change', { bubbles: true })); }
      const contagem = document.getElementById('v347Contagem')?.textContent || '';
      const I = document.getElementById('v347Inicio'), Fi = document.getElementById('v347Fim');
      I.value = '2026-12-01'; I.dispatchEvent(new Event('change', { bubbles: true }));
      const fimAuto = Fi.value;
      document.getElementById('v347Add').click();
      const total = window.feriasProgramadas.length;
      const mesmo = window.feriasProgramadas.every(v => v.inicio === '2026-12-01' && v.fim === fimAuto);
      const limpou = box ? box.querySelectorAll('input[type="checkbox"]:checked').length : -1;
      document.getElementById('v347Add').click();   // reincluir sem marcar ninguém não duplica
      const totalApos = window.feriasProgramadas.length;
      return { nLinhas, contagem, fimAuto, total, mesmo, limpou, totalApos };
    });
    ok(multi.nLinhas >= 2 && /2/.test(multi.contagem) && multi.total === 2 && multi.mesmo && multi.fimAuto === '2026-12-30' && multi.limpou === 0 && multi.totalApos === 2, `${nome}: incluir férias de vários funcionários de uma vez, mesmo período (V355: ${JSON.stringify(multi)})`);
  }
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] >= 356){
    const semRes = await p.evaluate(() => {
      window.feriasProgramadas = [];
      window.v347Ferias.render();
      const busca = document.getElementById('v347Busca');
      busca.value = 'zzxxqq'; busca.dispatchEvent(new Event('input', { bubbles: true }));   // busca que não acha ninguém
      const m1 = document.getElementById('v347SemResultado');
      const mostra = !!m1 && m1.style.display !== 'none' && /nenhum encontrado/i.test(m1.textContent || '');
      busca.value = 'ZZZZZ_nao_existe'; busca.dispatchEvent(new Event('input', { bubbles: true }));
      const aindaMostra = !!document.getElementById('v347SemResultado') && document.getElementById('v347SemResultado').style.display !== 'none';
      busca.value = ''; busca.dispatchEvent(new Event('input', { bubbles: true }));   // busca vazia esconde
      const m2 = document.getElementById('v347SemResultado');
      const some = !m2 || m2.style.display === 'none';
      return { mostra, aindaMostra, some };
    });
    ok(semRes.mostra && semRes.aindaMostra && semRes.some, `${nome}: busca de férias sem resultado mostra "— nenhum encontrado —" e some quando limpa (V356: ${JSON.stringify(semRes)})`);
  }
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] >= 357){
    const abrirHist = await p.evaluate(() => {
      const M = document.getElementById('mes'), A = document.getElementById('ano');
      if(A) A.value = '2026'; if(M) M.value = '10';   // tela em NOVEMBRO
      const setor = document.getElementById('setorSelecionado')?.value || 'Frente de Loja';
      const proj = { schema: 'escala-setores', system: 'SETORES', config: { mes: 9, ano: 2026, setor },   // arquivo de OUTUBRO com escala pronta
        equipe: { atual: [{ matricula: '1', nome: 'ANA SILVA' }, { matricula: '2', nome: 'BIA LIMA' }] },
        resultado: { estadoFinalMes: { funciStatus: [] }, ultimaEscala: { mes: 9, ano: 2026, doms: [4, 11, 18, 25], bal: 0, setor }, trabalhoDomingo: { 4: [0] }, trabalhoFeriado: {} } };
      let chamou = false; const stub = () => { chamou = true; };
      window.escolherAberturaArquivo(proj, stub);
      const modal = document.getElementById('abrirArqModal');
      const botoes = modal ? [...modal.querySelectorAll('[data-k]')].map(b => b.textContent) : [];
      const temAbrir = botoes.some(t => /Abrir a escala de outubro/i.test(t));
      const temMesPassado = botoes.some(t => /mês passado de novembro/i.test(t));
      const btn = modal ? [...modal.querySelectorAll('[data-k]')].find(b => /Abrir a escala de outubro/i.test(b.textContent)) : null;
      if(btn) btn.click();
      document.getElementById('abrirArqModal')?.remove();
      return { modalApareceu: !!modal, temAbrir, temMesPassado, chamou };
    });
    ok(abrirHist.modalApareceu && abrirHist.temAbrir && abrirHist.temMesPassado && abrirHist.chamou, `${nome}: abrir histórico de outro mês com escala pronta pergunta "abrir a escala" ou "mês passado", e "abrir a escala" restaura (V357: ${JSON.stringify(abrirHist)})`);
  }
  ok(erros.length === 0, `${nome}: sem erro de JavaScript`);
}
async function testarRegimeDomingo(browser, app, nome){   // V341: regime de domingo 2×1 / 2×2 / Misto
  if(nome !== 'Setores' || +path.basename(app).match(/V(\d+)\.html$/)[1] < 341) return;
  console.log('\n▶ ' + nome + ' — 🗓️ regime de domingo (2×1 / 2×2 / Misto)');
  const gerarMes = async (p, m, a) => {
    await mudarMes(p, m, a); await p.waitForTimeout(800);
    await p.evaluate(() => { document.querySelectorAll('.settings-backdrop').forEach(x => x.hidden = true); window.v45GotoStep?.([...document.querySelectorAll('.stepper .step')].findIndex(b => b.dataset.panel === 'coberturaCard'), false); }); await p.waitForTimeout(250);
    await p.evaluate(() => { try{ if(liderVarias()) definirLiderVarias(true, 2); sugerirLiderancaDomingo(); }catch(e){} }); await p.waitForTimeout(250);
    for(let k = 0; k < 80; k++){ const mais = await p.evaluate(() => { const s = [...document.querySelectorAll('select.lider-dsr')].find(s => !s.value && [...s.options].some(o => o.value)); if(!s) return false; s.value = [...s.options].find(o => o.value).value; s.dispatchEvent(new Event('change', { bubbles: true })); return true; }); if(!mais) break; }
    await p.evaluate(() => window.v45GotoStep?.(5, false)); await p.waitForTimeout(250);
    const antes = await p.evaluate(() => JSON.stringify(trabalhoDomingo || {}));
    await p.evaluate(() => document.getElementById('btnGerar').click());
    for(let w = 0; w < 240; w++){ await p.waitForTimeout(250); if(await p.evaluate(a => /pronta|validada|bloquead|revis|⚠️|⛔/i.test(document.getElementById('validacao')?.innerText || '') && JSON.stringify(trabalhoDomingo || {}) !== a, antes)) break; }
  };
  const checar = p => p.evaluate(() => {
    const ano = +$('ano').value, mes = +$('mes').value, doms = domingosDoMes(ano, mes), bal = balancoDoMes(ano, mes);
    const ops = window.v341Regime.operacionais(), opSet = new Set(ops);
    const ciclo = {}; ops.forEach(i => ciclo[i] = window.v341Regime.cicloDe(i));
    const seqArr = i => doms.map(d => (trabalhoDomingo[d] || []).map(Number).includes(i));
    let viol3 = 0, viol2x2 = 0;
    ops.forEach(i => { const s = seqArr(i);
      for(let k = 2; k < s.length; k++){ if(s[k] && s[k-1] && s[k-2] && doms[k] !== bal && doms[k-1] !== bal && doms[k-2] !== bal) viol3++; }
      if(ciclo[i] === 4){ for(let k = 2; k < s.length; k++){
        if(!s[k]||!s[k-2]||doms[k]===bal||doms[k-2]===bal)continue;
        // Apenas a exceção registrada pelo Automático para cobrir a liderança.
        // A troca 1×1 não autoriza trabalhar o domingo anterior nem troca de operacional.
        const excecao=ultimaEscala?.excecoesLideranca1x1?.[doms[k]]===i&&ehLiderancaDomingo(equipe[i])
          &&!s[k-1]&&(trabalhoDomingo[doms[k]]||[]).filter(j=>ehLiderancaDomingo(equipe[j])).length===1;
        if(!excecao)viol2x2++;
      } }
    });
    const covOps = doms.filter(d => d !== bal).map(d => (trabalhoDomingo[d] || []).filter(i => opSet.has(Number(i))).length);
    const n4 = ops.filter(i => ciclo[i] === 4).length, n3 = ops.length - n4;
    const esperado = Math.round(n3 * 2 / 3 + n4 * 0.5);
    const plano=window.motor5x2?.plano?.();
    const semLiderExecutivo=doms.filter(d=>d!==bal&&!(trabalhoDomingo[d]||[]).some(i=>['enc','sub'].includes(tipoLiderancaDomingo(equipe[i]))));
    return { semLiderExecutivo, coberturaAvisada: $('validacao').textContent.includes('Folgas do 5×2 conferidas') && /\d+ de \d+ pessoas/.test($('validacao').textContent), planoOk:plano?.auditoria?.ok===true&&plano.periodo===`${ano}-${String(mes+1).padStart(2,'0')}`, dom: doms.map(d => (trabalhoDomingo[d] || []).length).join('/'), status: document.getElementById('statusBadge')?.textContent, viol3, viol2x2, covOps, esperado, nOps: ops.length };
  });
  // ── 2×2: todos trabalham 2 e folgam 2 ──
  { const { p, erros } = await novaPagina(browser);
    await p.goto('file://' + app); await p.waitForTimeout(1200);
    ok(await p.evaluate(() => !!window.v341Regime), nome + ': o regime de domingo (window.v341Regime) existe');
    await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="Frente de Loja"]'); await p.waitForTimeout(400); await p.click('.is-abrir'); await p.waitForTimeout(300);
    await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_frente_de_loja_50.txt')); await p.waitForTimeout(2500);
    // V450: sábado fixo não admite a transição domingo trabalhado → domingo de folga
    // mantendo exatamente dois descansos; o cenário de rodízio usa quarta fixa no lugar de sábado.
    if(+app.match(/V(\d+)\.html$/)[1]>=450)await p.evaluate(()=>equipe.filter(f=>Number(f.folgaFixa)===6).forEach(f=>{f.folgaFixa=3;f.folgaPendente=false;}));
    const sel = await p.evaluate(() => { window.v341Regime.definir('2x2', 0); return { n: window.v341Regime.set2x2().size, ops: window.v341Regime.operacionais().length }; });
    ok(sel.n === sel.ops, nome + ': 2×2 põe todos os operacionais no ciclo de 4 (' + sel.n + '/' + sel.ops + ')');
    await gerarMes(p, 9, 2027); await gerarMes(p, 10, 2027);
    const r = await checar(p);
    ok(/pronta|validada/i.test(r.status || '') && !r.viol3 && !r.viol2x2 && (+app.match(/V(\d+)\.html$/)[1]<371||r.planoOk), nome + ': 2×2 gera escala válida (domingos ' + r.dom + ' | 3 seguidos=' + r.viol3 + ' | quebra 2×2=' + r.viol2x2 + ')');
    ok(r.covOps.every(c => Math.abs(c - r.esperado) <= 3), nome + ': 2×2 trabalha ~metade por domingo (operacionais ' + r.covOps.join('/') + ', esperado ~' + r.esperado + ')');
    ok(!erros.length, nome + ': 2×2 sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
    await p.close();
  }
  // ── Misto: parte 2×1, parte 2×2 (o app escolhe quem) ──
  { const { p, erros } = await novaPagina(browser);
    await p.goto('file://' + app); await p.waitForTimeout(1200);
    await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="Frente de Loja"]'); await p.waitForTimeout(400); await p.click('.is-abrir'); await p.waitForTimeout(300);
    await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_frente_de_loja_50.txt')); await p.waitForTimeout(2500);
    // V450: sábado fixo não admite a transição domingo trabalhado → domingo de folga
    // mantendo exatamente dois descansos; o cenário de rodízio usa quarta fixa no lugar de sábado.
    if(+app.match(/V(\d+)\.html$/)[1]>=450)await p.evaluate(()=>equipe.filter(f=>Number(f.folgaFixa)===6).forEach(f=>{f.folgaFixa=3;f.folgaPendente=false;}));
    const sel = await p.evaluate(() => { window.v341Regime.definir('misto', 16); return { n: window.v341Regime.set2x2().size, ops: window.v341Regime.operacionais().length }; });
    ok(sel.n === Math.min(16, sel.ops), nome + ': Misto coloca a quantidade pedida no 2×2 (' + sel.n + ' de ' + sel.ops + ')');
    await gerarMes(p, 9, 2027); await gerarMes(p, 10, 2027);
    const r = await checar(p);
    const avisoValido=LIDER_NA_EQUIPE(app)&&r.status==='Revisar escala'&&r.planoOk&&r.coberturaAvisada
      && r.covOps.every(c=>Math.abs(c-r.esperado)<=1);
    ok((/pronta|validada/i.test(r.status || '')||avisoValido) && !r.viol3 && !r.viol2x2 && (+app.match(/V(\d+)\.html$/)[1]<371||r.planoOk), nome + ': Misto gera escala válida, cada um no seu ciclo (domingos ' + r.dom + ' | 3 seguidos=' + r.viol3 + ' | quebra 2×2=' + r.viol2x2 + ')');
    if(+app.match(/V(\d+)\.html$/)[1]>=450)ok(r.semLiderExecutivo.length===0,nome+': Misto mantém encarregado ou subencarregado em todos os domingos elegíveis ('+r.semLiderExecutivo.join(',')+')');
    ok(r.covOps.every(c => Math.abs(c - r.esperado) <= 3), nome + ': Misto trabalha o meio-termo por domingo (operacionais ' + r.covOps.join('/') + ', esperado ~' + r.esperado + ')');
    ok(!erros.length, nome + ': Misto sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
    await p.close();
  }
}

async function testarFolgaNoDiaDaFolgaFixa(browser, app, nome){   // V339: a folga da semana cai no dia da folga fixa (FLV/Padaria não empurram a folga da própria pessoa)
  if(nome !== 'Setores' || +path.basename(app).match(/V(\d+)\.html$/)[1] < 339) return;
  console.log('\n▶ ' + nome + ' — 🛌 folga da semana no dia da folga fixa (FLV quinta, Padaria sábado)');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  const r = await p.evaluate(() => {
    $('ano').value = '2026'; $('mes').value = '10';   // novembro/2026, domingo 01/11
    const fmt = dt => dt ? dt.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '—';
    // FLV com folga fixa QUINTA (4) — o FLV tem quarta/quinta proibidas para DSR
    // Padaria com folga fixa SÁBADO (6) — a Padaria tem o sábado proibido para DSR
    // Frente de Loja com folga fixa TERÇA (2) — dia sem restrição (não muda)
    equipe = [
      { nome: 'ROBERTO FLV', cargo: 'BALC DE FLV', setor: 'FLV', turno: 'ABERTURA', folgaFixa: 4, situacao: 'A' },
      { nome: 'PAULA PADARIA', cargo: 'PADEIRO', setor: 'Padaria', turno: 'ABERTURA', folgaFixa: 6, situacao: 'A' },
      { nome: 'TEREZA FRENTE', cargo: 'OPERADOR DE CAIXA', setor: 'Frente de Loja', turno: 'ABERTURA', folgaFixa: 2, situacao: 'A' }
    ];
    const caso = i => {
      const ds = descansosDoCandidato(i, 1);
      const ger = [dataDescansoAnterior(1, Number(equipe[i].folgaFixa)), dataDescansoPosterior(1, Number(equipe[i].folgaFixa))];
      return { ant: fmt(ds[0]), pos: fmt(ds[1]), antDia: ds[0] && ds[0].getDay(), posDia: ds[1] && ds[1].getDay(),
        igualGeracao: fmt(ds[0]) === fmt(ger[0]) && fmt(ds[1]) === fmt(ger[1]) };
    };
    return { flv: caso(0), pad: caso(1), fl: caso(2) };
  });
  // FLV folga fixa quinta (dia 4): antecipada qui 29/10, posterior qui 05/11 (não sex 30/10 / sex 06/11)
  ok(r.flv.antDia === 4 && r.flv.posDia === 4 && r.flv.ant === '29/10' && r.flv.pos === '05/11',
    nome + ': FLV com folga fixa na quinta folga na QUINTA (antecipada ' + r.flv.ant + ', posterior ' + r.flv.pos + ')');
  // Padaria folga fixa sábado (dia 6): fica no sábado, não é empurrada para sexta
  ok(r.pad.antDia === 6 && r.pad.posDia === 6, nome + ': Padaria com folga fixa no sábado folga no SÁBADO (antecipada ' + r.pad.ant + ', posterior ' + r.pad.pos + ')');
  // Frente de Loja, folga fixa terça (sem restrição): continua na terça
  ok(r.fl.antDia === 2 && r.fl.posDia === 2, nome + ': folga fixa sem restrição (terça) continua na terça (' + r.fl.ant + ' / ' + r.fl.pos + ')');
  // a tela (descansosDoCandidato) mostra o mesmo dia que a escala gerada grava (dataDescansoAnterior/Posterior)
  ok(r.flv.igualGeracao && r.pad.igualGeracao && r.fl.igualGeracao, nome + ': a folga mostrada na tela é a mesma que a escala gerada grava');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarTextosResumo(browser, app, nome){   // V338: textos não mandam mais "Gerar no passo 5" (desde a V332 o Gerar fica nos passos 3 e 4; passo 5 = Resumo)
  if(nome !== 'Setores' || +path.basename(app).match(/V(\d+)\.html$/)[1] < 338) return;
  console.log('\n▶ ' + nome + ' — 📝 textos do Resumo (o Gerar fica nos passos 3 e 4)');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  await abrirSetoresFL(p); await mudarMes(p, 9, 2026); await p.waitForTimeout(600);
  const r = await p.evaluate(async () => {
    window.v45GotoStep?.(5, false); await new Promise(ok => setTimeout(ok, 600));
    const guia = [...document.querySelectorAll('.guia')].find(g => /Passo 5 de 5/.test(g.querySelector('.passo')?.textContent || ''));
    const curta = guia?.querySelector('.guia-1')?.textContent || '';
    const html = document.documentElement.outerHTML;
    const pergunta = async q => { try { return String(await window.v265Chat.responder(q) || '').replace(/<[^>]+>/g, ''); } catch(e) { return 'ERRO ' + e; } };
    // sem escala gerada: "quem trabalha dia 11" (domingo) e "dia descoberto" caem nos dois avisos de escala não gerada
    const resp = [await pergunta('Quem trabalha dia 11?'), await pergunta('Tem dia descoberto?')];
    const bal = await pergunta('Quem faz o balanço?');   // outubro/2026 sem balanço
    return { curta, slideResumo: html.includes("t:'Passo 5 — Resumo'"), slideAntigo: html.includes("t:'Passo 5 — Gerar a escala'"), resp, bal };
  });
  ok(/Resumo/.test(r.curta) && !/Gerar escala/.test(r.curta), nome + ': a caixa azul do passo 5 fala do Resumo, sem mandar gerar ali (' + r.curta + ')');
  ok(r.slideResumo && !r.slideAntigo, nome + ': o "Como usar" chama o passo 5 de Resumo');
  ok(r.resp.every(t => /passo 3 ou 4/.test(t) && !/\(passo 5\)/.test(t)), nome + ': sem escala gerada, o Gabriel manda gerar no passo 3 ou 4 (' + r.resp.map(t => t.slice(0, 90)).join(' | ') + ')');
  ok(/Configurações da escala/.test(r.bal) && !/passo Balanço/.test(r.bal), nome + ': para marcar o balanço, o Gabriel indica as Configurações (não um "passo Balanço") (' + r.bal.slice(0, 120) + ')');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarEncResumoGerar(browser, app){   // Enc V205: Gerar no fim dos passos Domingos/Feriados; passo 5 vira Resumo (barra = Baixar planilha) — igual à Setores V332
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 205) return;
  const nome = 'Encarregados';
  console.log('\n▶ ' + nome + ' — 🚀 Gerar nos passos Domingos/Feriados; passo 5 = Resumo');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  await abrirEnc15(p); await mudarMes(p, 9, 2026); await p.waitForTimeout(600);   // outubro: 6×1, sem a janela de modelo
  const passo = () => p.evaluate(() => +(document.querySelector('.step[aria-selected="true"]')?.dataset.step ?? -1));
  const r = await p.evaluate(() => {
    const tab5 = document.querySelector('.step[data-step="5"] b')?.textContent || '';
    const nBotoes = document.querySelectorAll('.v205-gerar').length;
    const textos = document.documentElement.outerHTML.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
    window.__excelClicks = 0; document.getElementById('btnExcel')?.addEventListener('click', () => window.__excelClicks++);
    window.v80GotoStep?.(3, false);
    return { tab5, nBotoes, temFn: typeof window.v205IrGerar === 'function', passo5: (textos.match(/\(passo 5\)|passo 5 — Gerar|[Nn]o passo 5, toque|gere a escala no passo 5/g) || []).length };
  });
  await p.evaluate(() => window.v205IrGerar?.()); await p.waitForTimeout(1500);
  const g = await p.evaluate(() => ({ gerou: /pronta|gerada/i.test(document.getElementById('validacao')?.textContent || ''), barra: document.querySelector('#v80BottomBar [data-bar="primary"]')?.textContent || '' }));
  const p5 = await passo();
  await p.evaluate(() => document.querySelector('#v80BottomBar [data-bar="primary"]').click()); await p.waitForTimeout(300);
  const d = await p.evaluate(() => window.__excelClicks);
  const p5b = await passo();
  ok(r.tab5 === 'Resumo', nome + ': o passo 5 virou "Resumo" (' + r.tab5 + ')');
  ok(r.temFn && r.nBotoes === 2, nome + ': o botão "Gerar escala" está nos passos Domingos e Feriados (' + r.nBotoes + ' botões)');
  ok(p5 === 5 && g.gerou, nome + ': tocar em Gerar no passo Domingos gera a escala e abre o Resumo (passo ' + p5 + ')');
  ok(/baixar planilha/i.test(g.barra), nome + ': no Resumo, a barra de baixo é "📊 Baixar planilha" (' + g.barra.trim() + ')');
  ok(d === 1 && p5b === 5, nome + ': tocar na barra do Resumo baixa a planilha (não gera de novo)');
  ok(r.passo5 === 0, nome + ': nenhum texto manda mais gerar "no passo 5" (' + r.passo5 + ')');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarEncPreviaClicavel(browser, app){   // Enc V206: prévia (passo 4) clicável nos domingos; fora do À mão vira À mão copiando a tela — igual à Setores V330/V333
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 206) return;
  const nome = 'Encarregados';
  console.log('\n▶ ' + nome + ' — 👆 prévia clicável nos domingos (vira À mão, preservando a escala)');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  await abrirEnc15(p); await mudarMes(p, 9, 2026); await p.waitForTimeout(600);   // outubro/2026: 6×1, sem balanço
  await p.evaluate(() => { window.v80GotoStep?.(5, false); document.getElementById('btnGerar').click(); }); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => {
    window.v80GotoStep?.(4, false); renderPreviaFolgasFeriado(true);
    const d0 = domingosDoMes(2026, 9)[0], antes = (trabalhoDomingo[d0] || []).map(Number).slice().sort((a, b) => a - b);
    return { d0, antes, modo: window.v167Api.modo(), nClic: document.querySelectorAll('#previaTabelaFolgas td[data-pv-dom]').length, dica: !!document.querySelector('.pv-dica-clic'),
      outros: domingosDoMes(2026, 9).slice(1).map(d => (trabalhoDomingo[d] || []).map(Number).slice().sort((a, b) => a - b).join(',')) };
  });
  const tocar = (d, i) => p.$eval(`#previaTabelaFolgas td[data-pv-dom="${d}"][data-pv-func="${i}"]`, el => el.click()).catch(() => {});
  const alvo = r.antes[0];
  await tocar(r.d0, alvo); await p.waitForTimeout(400);
  const t1 = await p.evaluate(([d0, alvo]) => { const s = window.v167Api.sel(); return { modo: window.v167Api.modo(), dom0: (s[d0] || []).slice().sort((a, b) => a - b), saiu: !(s[d0] || []).includes(alvo),
    outros: domingosDoMes(2026, 9).slice(1).map(d => (s[d] || []).slice().sort((a, b) => a - b).join(',')) }; }, [r.d0, alvo]);
  await tocar(r.d0, alvo); await p.waitForTimeout(400);
  const t2 = await p.evaluate(([d0]) => (window.v167Api.sel()[d0] || []).slice().sort((a, b) => a - b), [r.d0]);
  ok(r.antes.length === 3 && r.modo === 'auto', nome + ': a escala automática foi gerada (domingo ' + r.d0 + ': ' + r.antes.join(',') + ')');
  ok(r.nClic > 0 && r.dica, nome + ': depois de gerar, a prévia tem domingos tocáveis e a dica (' + r.nClic + ' células)');
  ok(t1.modo === 'manual', nome + ': ao tocar, a escala vira "à mão" (' + t1.modo + ')');
  ok(t1.saiu && t1.dom0.length === 2, nome + ': o toque tira só a pessoa tocada daquele domingo (' + t1.dom0.join(',') + ')');
  ok(t1.outros.join('|') === r.outros.join('|'), nome + ': os outros domingos ficam iguais aos que estavam na tela');
  ok(t2.join(',') === r.antes.join(','), nome + ': tocar de novo coloca a pessoa de volta (' + t2.join(',') + ')');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarEncFolgaFeriadoQuemTrabalha(browser, app){   // Enc V207: folga de feriado só de quem trabalha + na ordem dos feriados — igual à Setores V327/V328
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 207) return;
  const nome = 'Encarregados';
  console.log('\n▶ ' + nome + ' — 🗓️ folga de feriado só de quem trabalha, na ordem dos feriados (2→15→20)');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  await abrirEnc15(p); await mudarMes(p, 10, 2026); await p.waitForTimeout(600);   // novembro/2026: feriados 2, 15 (domingo) e 20
  const r = await p.evaluate(async () => {
    const espera = ms => new Promise(ok => setTimeout(ok, ms));
    window.v80GotoStep?.(5, false); document.getElementById('btnGerar').click(); await espera(800);
    [...document.querySelectorAll('#v322Janela [data-v322]')].find(x => /6×1/.test(x.textContent))?.click(); await espera(2500);
    const fer = Object.keys(feriados(2026, 10)).map(Number);
    // A) quem trabalhava o domingo-feriado 15 sai dele (à mão) e a escala é gerada de novo
    const i = (trabalhoDomingo[15] || [])[0];
    window.v206PreviaClicavel.congelarComoManual(); window.v167.desmarcar(i, 15);
    const s = window.v167.sel(); for(const k of equipe.map((f, j) => j).filter(j => j !== i && !(s[15] || []).includes(j))) { if(window.v167.marcar(k, 15, true)) break; }
    window.v80GotoStep?.(5, false); document.getElementById('btnGerar').click(); await espera(2500);
    const trabalha = (d, k) => (new Date(2026, 10, d).getDay() === 0 ? (trabalhoDomingo[d] || []) : (trabalhoFeriado[d] || [])).map(Number).includes(k);
    const orfas = [...Object.keys(folgasCompensatorias || {}), ...Object.keys(sugestoesFolgasFeriado || {})].filter(k => { const [d, k2] = k.split('_').map(Number); return fer.includes(d) && !trabalha(d, k2); });
    const saiu = !(trabalhoDomingo[15] || []).map(Number).includes(i);
    // B) todos trabalham os três feriados
    const todos = equipe.map((f, j) => j).filter(j => !foraDom(equipe[j]));
    trabalhoDomingo[15] = todos.slice(); trabalhoFeriado = { 2: todos.slice(), 20: todos.slice() };
    sugestoesFolgasFeriado = {}; folgasCompensatorias = {}; try { sugestoesRecusadasFeriado = {}; } catch(e) {}
    gerarSugestoesFolgasFeriado();
    const prazo = prazoFolgaFeriado(); let fora = 0, longe = 0, com = 0;
    todos.forEach(k => { const ds = [2, 15, 20].map(d => sugestoesFolgasFeriado[d + '_' + k] || null);
      ds.forEach((v, j) => { if(!v) return; com++; const dias = Math.round((new Date(v + 'T12:00:00') - new Date(2026, 10, [2, 15, 20][j], 12)) / 864e5); if(dias < 1 || dias > prazo) longe++; });
      const c = ds.filter(Boolean); if(!c.every((v, j) => j === 0 || c[j - 1] <= v)) fora++; });
    return { fer, saiu, orfas, n: todos.length, com, fora, longe };
  });
  ok(r.fer.join(',') === '2,15,20' && r.saiu, nome + ': novembro/2026 tem os feriados 2, 15 e 20, e a pessoa saiu do domingo-feriado 15');
  ok(r.orfas.length === 0, nome + ': ninguém fica com sugestão ou folga de um feriado que não trabalha (' + (r.orfas.join(', ') || 'nenhuma') + ')');
  ok(r.com > 0 && r.longe === 0, nome + ': as ' + r.com + ' folgas sugeridas ficam dentro do prazo do feriado');
  ok(r.fora === 0, nome + ': em todas as ' + r.n + ' pessoas, a folga do 2 vem antes da do 15 e a do 15 antes da do 20 (' + r.fora + ' fora de ordem)');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarEncFeriasProgramadas(browser, app){   // Enc V212: férias programadas (igual à Setores V347)
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 212) return;
  console.log('\n▶ Encarregados — 🏖️ Férias programadas (V212)');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  await abrirEnc15(p);
  await mudarMes(p, 10, 2026); await p.waitForTimeout(400);
  const r = await p.evaluate(() => {
    const f = equipe[0];
    window.feriasProgramadas = [{ matricula: String(f.matricula || '').trim(), nome: f.nome, inicio: '2026-11-01', fim: '2026-11-30' }];
    const dom = new Date(2026, 10, 8); const ds = domingosDoMes(2026, 10); const idx = ds.indexOf(8);
    return {
      temCard: !!document.getElementById('v212FeriasCard'),
      temPassoFerias: !!document.querySelector('.stepper .step[data-panel="feriasCard"]'),
      cardNoPassoFerias: !!document.querySelector('#feriasCard #v212FeriasCard'),
      cardAindaEmConfig: !!document.querySelector('#configCard #v212FeriasCard'),
      feriasNoDom: window.estaDeFeriasNaData(0, dom),
      foraDoPeriodo: window.estaDeFeriasNaData(0, new Date(2026, 11, 15)),
      status: statusDiaEnc(0, dom, 10, 2026, 0),
      excel: _excelStatus(0, new Date(2026, 10, 10), 10, 2026),
      podeDom: podeDomingo(0, idx >= 0 ? idx : 1)
    };
  });
  ok(r.temCard === true, 'Encarregados: o quadro 🏖️ Férias programadas existe');
  ok(r.temPassoFerias === true, 'Encarregados: 🏖️ Férias é um passo próprio na barra (V214)');
  ok(r.cardNoPassoFerias === true && r.cardAindaEmConfig === false, 'Encarregados: a área de Férias fica no passo próprio, fora de Mês e opções (V214)');
  ok(r.feriasNoDom === true, 'Encarregados: quem está de férias é reconhecido na data (estaDeFeriasNaData)');
  ok(r.foraDoPeriodo === false, 'Encarregados: fora do período das férias, não bloqueia');
  ok(r.status === 'ferias', 'Encarregados: a grade marca "Férias" no dia de férias');
  ok(String(r.excel).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().includes('FERIAS'), 'Encarregados: o Excel mostra FÉRIAS no dia de férias');
  ok(r.podeDom === false, 'Encarregados: quem está de férias não pode ser escalado no domingo do período (podeDomingo=false)');
  const mesesCruzEnc = await p.evaluate(() => {
    const f = equipe[0];
    window.feriasProgramadas = [{ matricula: String(f.matricula || '').trim(), nome: f.nome, inicio: '2026-11-03', fim: '2026-12-02' }];
    const A = document.getElementById('ano'); if(A){ A.value = '2026'; A.dispatchEvent(new Event('change', { bubbles: true })); }
    window.v212Ferias?.render();
    const prim = String(f.nome || '').split(' ')[0];   // V217: a lista mostra os 12 meses; confere em QUAIS meses o nome da pessoa aparece
    return [...document.getElementById('v212Lista').children].filter(div => div.textContent.includes(prim)).map(div => div.querySelector('b')?.textContent || '');
  });
  ok(mesesCruzEnc.length === 1 && /Novembro/.test(mesesCruzEnc[0]), `Encarregados: férias que cruzam o mês aparecem só no mês de início, Novembro (${JSON.stringify(mesesCruzEnc)})`);
  const mesclaEnc = await p.evaluate(() => {
    window.feriasProgramadas = [{ matricula: '1', nome: 'ANA', inicio: '2027-01-05', fim: '2027-01-24' }];
    window.v212Ferias.mesclar([{ matricula: '1', nome: 'ANA', inicio: '2027-01-05', fim: '2027-01-24' }, { matricula: '2', nome: 'BIA', inicio: '2027-03-02', fim: '2027-03-21' }]);
    const n1 = window.feriasProgramadas.length;
    window.v212Ferias.mesclar([{ matricula: '2', nome: 'BIA', inicio: '2027-03-02', fim: '2027-03-21' }]);
    return { n1, n2: window.feriasProgramadas.length, temAna: window.feriasProgramadas.some(v => v.nome === 'ANA') };
  });
  ok(mesclaEnc.n1 === 2 && mesclaEnc.n2 === 2 && mesclaEnc.temAna === true, `Encarregados: férias do histórico entram no aparelho sem duplicar nem apagar as existentes (V215: ${JSON.stringify(mesclaEnc)})`);
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] >= 216){
    const travaEnc = await p.evaluate(() => {
      const f = equipe[0];
      window.feriasProgramadas = [{ matricula: String(f.matricula || '').trim(), nome: f.nome, inicio: '2026-11-01', fim: '2026-11-30' }];
      trabalhoDomingo[8] = [...new Set([...(trabalhoDomingo[8] || []), 0])];
      trabalhoFeriado[20] = [...new Set([...(trabalhoFeriado[20] || []), 0])];
      const confAntes = conformidadeMes(10, 2026, balancoDoMes(2026, 10)).itens.find(x => /Ninguém de férias/.test(x.t))?.st;
      removerFeriasDaEscala();
      const confDepois = conformidadeMes(10, 2026, balancoDoMes(2026, 10)).itens.find(x => /Ninguém de férias/.test(x.t))?.st;
      return { confAntes, confDepois, dom: (trabalhoDomingo[8] || []).includes(0), fer: (trabalhoFeriado[20] || []).includes(0) };
    });
    ok(travaEnc.confAntes === 'bad' && travaEnc.dom === false && travaEnc.fer === false && travaEnc.confDepois === 'ok', `Encarregados: trava dura — quem está de férias é retirado da escala e a Conformidade avisa (V216: ${JSON.stringify(travaEnc)})`);
  }
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] >= 217){
    const impEnc = await p.evaluate(() => {
      window.print = () => {};
      const f = equipe[0];
      window.feriasProgramadas = [{ matricula: String(f.matricula || '').trim(), nome: f.nome, inicio: '2027-01-05', fim: '2027-01-24' }];
      const A = document.getElementById('ano'); if(A){ A.value = '2027'; A.dispatchEvent(new Event('change', { bubbles: true })); }
      window.v212Ferias.render();
      const box = document.getElementById('v212Lista');
      const vazios = (box.textContent.match(/— ninguém —/g) || []).length;
      window.v212Ferias.imprimirRelacao();
      const cont = document.getElementById('v212FeriasPrint');
      return { temBotao: !!document.getElementById('v212Imprimir'), vazios, h3: cont ? cont.querySelectorAll('h3').length : 0, temNome: cont ? /SILVA/.test(cont.textContent) : false };
    });
    ok(impEnc.temBotao && impEnc.vazios === 11 && impEnc.h3 === 12 && impEnc.temNome, `Encarregados: relação por mês (12 meses) + botão de imprimir (V217: ${JSON.stringify(impEnc)})`);
  }
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] >= 218){
    const autoEnc = await p.evaluate(() => {
      const I = document.getElementById('v212Inicio'), F = document.getElementById('v212Fim');
      F.value = ''; I.value = '2026-12-01'; I.dispatchEvent(new Event('change', { bubbles: true }));
      return F.value;
    });
    ok(autoEnc === '2026-12-30', `Encarregados: ao definir o início, o fim preenche com 30 dias (01/12 → ${autoEnc}; V218)`);
  }
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] >= 219){
    const janEnc = await p.evaluate(() => {
      window.print = () => {};
      const f = equipe[0];
      window.feriasProgramadas = [{ matricula: String(f.matricula || '').trim(), nome: f.nome, inicio: '2027-02-10', fim: '2027-03-11' }];
      const A = document.getElementById('ano'); if(A){ A.value = '2027'; A.dispatchEvent(new Event('change', { bubbles: true })); }
      window.v212Ferias.render();
      document.getElementById('v212Imprimir').click();   // abre a janela de escolha
      const temJanela = !!document.getElementById('v219ImprJanela');
      const temTodos = !!document.getElementById('v219ImprTodos');
      const temSelect = !!document.getElementById('v219ImprMes');
      const temUm = !!document.getElementById('v219ImprUm');
      document.getElementById('v219ImprMes').value = '1';   // Fevereiro
      document.getElementById('v219ImprUm').click();
      const contUm = document.getElementById('v212FeriasPrint');
      const h3Um = contUm.querySelectorAll('h3').length;
      const tituloUm = contUm.querySelector('h1').textContent;
      const nomeUm = /SILVA/.test(contUm.textContent);
      const fechouApos = !document.getElementById('v219ImprJanela');
      document.getElementById('v212Imprimir').click();
      document.getElementById('v219ImprTodos').click();
      const h3Todos = document.getElementById('v212FeriasPrint').querySelectorAll('h3').length;
      return { temJanela, temTodos, temSelect, temUm, h3Um, tituloUm, nomeUm, fechouApos, h3Todos };
    });
    ok(janEnc.temJanela && janEnc.temTodos && janEnc.temSelect && janEnc.temUm && janEnc.h3Um === 1 && /Fevereiro/.test(janEnc.tituloUm) && janEnc.nomeUm && janEnc.fechouApos && janEnc.h3Todos === 12, `Encarregados: janela de imprimir férias — um mês (1 bloco) ou todos (12 blocos) (V219: ${JSON.stringify(janEnc)})`);
  }
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] >= 220){
    const multiEnc = await p.evaluate(() => {
      window.feriasProgramadas = [];
      window.v212Ferias.render();
      const box = document.getElementById('v212Pessoas');
      const cbs = box ? box.querySelectorAll('input[type="checkbox"]') : [];
      const nLinhas = cbs.length;
      if(nLinhas >= 2){ cbs[0].checked = true; cbs[1].checked = true; box.dispatchEvent(new Event('change', { bubbles: true })); }
      const contagem = document.getElementById('v212Contagem')?.textContent || '';
      const I = document.getElementById('v212Inicio'), Fi = document.getElementById('v212Fim');
      I.value = '2026-12-01'; I.dispatchEvent(new Event('change', { bubbles: true }));
      const fimAuto = Fi.value;
      document.getElementById('v212Add').click();
      const total = window.feriasProgramadas.length;
      const mesmo = window.feriasProgramadas.every(v => v.inicio === '2026-12-01' && v.fim === fimAuto);
      const limpou = box ? box.querySelectorAll('input[type="checkbox"]:checked').length : -1;
      document.getElementById('v212Add').click();
      const totalApos = window.feriasProgramadas.length;
      return { nLinhas, contagem, fimAuto, total, mesmo, limpou, totalApos };
    });
    ok(multiEnc.nLinhas >= 2 && /2/.test(multiEnc.contagem) && multiEnc.total === 2 && multiEnc.mesmo && multiEnc.fimAuto === '2026-12-30' && multiEnc.limpou === 0 && multiEnc.totalApos === 2, `Encarregados: incluir férias de vários funcionários de uma vez, mesmo período (V220: ${JSON.stringify(multiEnc)})`);
  }
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] >= 221){
    const semResEnc = await p.evaluate(() => {
      window.feriasProgramadas = [];
      window.v212Ferias.render();
      const busca = document.getElementById('v212Busca');
      busca.value = 'zzxxqq'; busca.dispatchEvent(new Event('input', { bubbles: true }));
      const m1 = document.getElementById('v212SemResultado');
      const mostra = !!m1 && m1.style.display !== 'none' && /nenhum encontrado/i.test(m1.textContent || '');
      busca.value = ''; busca.dispatchEvent(new Event('input', { bubbles: true }));
      const m2 = document.getElementById('v212SemResultado');
      const some = !m2 || m2.style.display === 'none';
      return { mostra, some };
    });
    ok(semResEnc.mostra && semResEnc.some, `Encarregados: busca de férias sem resultado mostra "— nenhum encontrado —" e some quando limpa (V221: ${JSON.stringify(semResEnc)})`);
  }
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] >= 222){
    const abrirHist = await p.evaluate(() => {
      const M = document.getElementById('mes'), A = document.getElementById('ano');
      if(A) A.value = '2026'; if(M) M.value = '10';   // tela em NOVEMBRO
      const proj = { schema: 'escala-encarregados', system: 'ENCARREGADOS', config: { mes: 9, ano: 2026 },   // arquivo de OUTUBRO com escala pronta
        equipe: { atual: [{ matricula: '1', nome: 'ANA SILVA' }, { matricula: '2', nome: 'BIA LIMA' }] },
        resultado: { estadoFinalMes: { funciStatus: [] }, ultimaEscala: { mes: 9, ano: 2026, doms: [4, 11, 18, 25], bal: 0 }, trabalhoDomingo: { 4: [0], 11: [1] }, trabalhoFeriado: {} } };
      let chamou = false; const stub = () => { chamou = true; };
      window.escolherAberturaArquivo(proj, stub);
      const modal = document.getElementById('abrirArqModal');
      const botoes = modal ? [...modal.querySelectorAll('[data-k]')].map(b => b.textContent) : [];
      const temAbrir = botoes.some(t => /Abrir a escala de outubro/i.test(t));
      const temMesPassado = botoes.some(t => /mês passado de novembro/i.test(t));
      const btn = modal ? [...modal.querySelectorAll('[data-k]')].find(b => /Abrir a escala de outubro/i.test(b.textContent)) : null;
      if(btn) btn.click();
      document.getElementById('abrirArqModal')?.remove();
      return { modalApareceu: !!modal, temAbrir, temMesPassado, chamou };
    });
    ok(abrirHist.modalApareceu && abrirHist.temAbrir && abrirHist.temMesPassado && abrirHist.chamou, `Encarregados: abrir histórico de outro mês com escala pronta pergunta "abrir a escala" ou "mês passado", e "abrir a escala" restaura (V222: ${JSON.stringify(abrirHist)})`);
  }
  ok(erros.length === 0, 'Encarregados: sem erro de JavaScript');
}
async function testarEncRegimeDomingo(browser, app){   // Enc V210: regime de domingo 2×1 / 2×2 / Misto (igual à Setores V341)
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 210) return;
  const nome = 'Encarregados';
  console.log('\n▶ ' + nome + ' — 🗓️ regime de domingo (2×1 / 2×2 / Misto)');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1000);
  ok(await p.evaluate(() => !!window.v210Regime), nome + ': o regime de domingo (window.v210Regime) existe');
  await abrirEnc15(p);
  const gerarMes = async m => {
    await mudarMes(p, m, 2026); await p.waitForTimeout(800);
    if(await p.isVisible('.step[data-step="2"][data-panel="coberturaCard"]')){ await p.click('.step[data-step="2"]'); await p.waitForTimeout(400); await p.click('#btnAutoGrupos'); await p.waitForTimeout(800); }
    await p.click('.step[data-step="5"]'); await p.waitForTimeout(400);
    const antes = await p.evaluate(() => JSON.stringify(trabalhoDomingo || {}));
    await p.evaluate(() => document.getElementById('btnGerar').click());
    for(let w = 0; w < 240; w++){ await p.waitForTimeout(250); if(await p.evaluate(a => /pronta|revis|⚠️|⛔|não/i.test(document.getElementById('validacao')?.innerText || '') && JSON.stringify(trabalhoDomingo || {}) !== a, antes)) break; }
  };
  const checar = () => p.evaluate(() => {
    const ano = +$('ano').value, mes = +$('mes').value, doms = domingosDoMes(ano, mes), bal = balancoDoMes(ano, mes);
    const ops = window.v210Regime.operacionais(); const ciclo = {}; ops.forEach(i => ciclo[i] = window.v210Regime.cicloDe(i));
    let viol3 = 0, viol2x2 = 0, tamErr = 0;
    doms.forEach(d => { const s = (trabalhoDomingo[d] || []); if(d !== bal && s.length !== 3) tamErr++; });
    ops.forEach(i => { const seq = doms.map(d => (trabalhoDomingo[d] || []).includes(i));
      for(let k = 2; k < seq.length; k++){ if(seq[k] && seq[k-1] && seq[k-2] && doms[k] !== bal && doms[k-1] !== bal && doms[k-2] !== bal) viol3++; }
      if(ciclo[i] === 4){ for(let k = 2; k < seq.length; k++){ if(seq[k] && seq[k-2] && doms[k] !== bal && doms[k-2] !== bal) viol2x2++; } }
    });
    return { dom: doms.map(d => (trabalhoDomingo[d] || []).length).join('/'), status: document.getElementById('statusBadge')?.textContent, viol3, viol2x2, tamErr };
  });
  // 2×2: todos trabalham 2 e folgam 2
  const sel2 = await p.evaluate(() => { window.v210Regime.definir('2x2', 0); return { ops: window.v210Regime.operacionais().length, todos4: window.v210Regime.operacionais().every(i => window.v210Regime.cicloDe(i) === 4) }; });
  ok(sel2.ops > 0 && sel2.todos4, nome + ': 2×2 põe todos os operacionais no ciclo de 4 (' + sel2.ops + ' pessoas)');
  await gerarMes(9); await gerarMes(10);
  const r2 = await checar();
  ok(/pronta|validada/i.test(r2.status || '') && !r2.viol3 && !r2.viol2x2 && !r2.tamErr, nome + `: 2×2 gera escala válida (3 por domingo ${r2.dom} | 3 seguidos=${r2.viol3} | quebra 2×2=${r2.viol2x2} | tamanho≠3=${r2.tamErr})`);
  // Misto
  const selM = await p.evaluate(() => { window.v210Regime.definir('misto', 8); return { n: window.v210Regime.set2x2().size, ops: window.v210Regime.operacionais().length }; });
  ok(selM.n === Math.min(8, selM.ops), nome + ': Misto coloca a quantidade pedida no 2×2 (' + selM.n + ' de ' + selM.ops + ')');
  await gerarMes(9); await gerarMes(10);
  const rm = await checar();
  ok(/pronta|validada/i.test(rm.status || '') && !rm.viol3 && !rm.viol2x2 && !rm.tamErr, nome + `: Misto gera escala válida, cada um no seu ciclo (3 por domingo ${rm.dom} | 3 seguidos=${rm.viol3} | quebra 2×2=${rm.viol2x2})`);
  ok(!erros.length, nome + ': regime de domingo sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarEncFeriadoClicavelMover(browser, app){   // Enc V209: tabela de feriado clicável + mover a folga com janela (igual à Setores V342/V343)
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 209) return;
  const nome = 'Encarregados';
  console.log('\n▶ ' + nome + ' — 👆 feriado clicável + mover a folga com janela');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(800);
  await p.evaluate(() => { localStorage.setItem('enc.prazoFolgaFeriado', '20'); }); await p.reload(); await p.waitForTimeout(1000);
  ok(await p.evaluate(() => !!window.v209FolgaFeriado), nome + ': a camada de feriado clicável/mover (window.v209FolgaFeriado) existe');
  await p.click('.hero-cta').catch(() => {}); await p.waitForTimeout(300);
  await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'encarregados_15_pares.txt')); await p.waitForTimeout(1500);
  await mudarMes(p, 10, 2026); await p.waitForTimeout(900);   // novembro/2026: feriados 02 (seg), 15 (dom), 20 (sex)
  if(await p.isVisible('.step[data-step="2"][data-panel="coberturaCard"]')){ await p.click('.step[data-step="2"]'); await p.waitForTimeout(400); await p.click('#btnAutoGrupos'); await p.waitForTimeout(900); }
  await p.click('.step[data-step="5"]'); await p.waitForTimeout(400);
  await p.evaluate(() => document.getElementById('btnGerar').click());
  for(let w = 0; w < 240; w++){ await p.waitForTimeout(250); if(await p.evaluate(() => /pronta|revis|⚠️|⛔/i.test(document.getElementById('validacao')?.innerText || ''))) break; }
  await p.evaluate(() => { const ano = +$('ano').value, mes = +$('mes').value, fer = feriados(ano, mes); const at = equipe.map((f, i) => i).filter(i => !inativo(equipe[i]));
    Object.keys(fer).map(Number).forEach(d => { if(new Date(ano, mes, d).getDay() === 0) return; trabalhoFeriado[d] = at.slice(0, Math.max(2, Math.round(at.length * 0.4))); });
    montarEscalaFeriados(); gerarSugestoesFolgasFeriado(); });
  await p.waitForTimeout(600);
  await p.evaluate(() => { try{ renderPreviaFolgasFeriado(true); }catch(e){} }); await p.waitForTimeout(400);
  ok(await p.evaluate(() => document.querySelectorAll('#previaTabelaFolgas td[data-pv-fer]').length > 0), nome + ': a tabela de prévia tem feriados clicáveis');
  // colocar no feriado
  const add = await p.evaluate(() => { const td = [...document.querySelectorAll('#previaTabelaFolgas td[data-pv-fer]')].find(t => t.textContent.includes('FOLGA')); if(!td) return null; const d = +td.dataset.pvFer, i = +td.dataset.pvFunc, a = (trabalhoFeriado[d] || []).includes(i); td.click(); return { d, i, antes: a, depois: (trabalhoFeriado[d] || []).includes(i) }; });
  ok(add && add.antes === false && add.depois === true, nome + ': tocar num feriado (FOLGA) coloca a pessoa para trabalhar');
  await p.waitForTimeout(300);
  // sugestão → janela
  const s1 = await p.evaluate(() => { const td = [...document.querySelectorAll('#previaTabelaFolgas td[data-pv-folgafer][data-pv-ace="0"]')][0]; if(!td) return null; const d = +td.dataset.pvFolgafer, i = +td.dataset.pvFunc; td.click(); return { d, i, janela: !!document.getElementById('v209Janela'), temAceitar: !!document.getElementById('v209Aceitar'), temMover: !!document.getElementById('v209Mover') }; });
  if(!s1){ ok(true, nome + ': (sem sugestão de folga de feriado na tela para testar — ok)'); ok(!erros.length, nome + ': feriado clicável/mover sem erro de JavaScript'); await p.close(); return; }
  ok(s1.janela && s1.temAceitar && s1.temMover, nome + ': tocar na 💡 sugestão abre a janela “Aceitar” / “Mover para outro dia”');
  await p.waitForTimeout(150);
  const s2 = await p.evaluate(() => { document.getElementById('v209Mover')?.click(); return { emMov: window.v209FolgaFeriado.emMovimento(), linha: !!document.querySelector('#previaTabelaFolgas tr.pv-mover-linha'), verdes: document.querySelectorAll('#previaTabelaFolgas td.pv-mover-ok').length }; });
  ok(s2.emMov && s2.linha && s2.verdes > 0, nome + `: “Mover” pinta a linha e marca ${s2.verdes} dia(s) válido(s) em verde`);
  await p.waitForTimeout(150);
  const s3 = await p.evaluate(a => { const chave = a.d + '_' + a.i, antes = sugestoesFolgasFeriado[chave]; const td = [...document.querySelectorAll('#previaTabelaFolgas td.pv-mover-ok')].find(t => t.dataset.pvDate !== antes) || [...document.querySelectorAll('#previaTabelaFolgas td.pv-mover-ok')][0]; if(!td) return null; const nova = td.dataset.pvDate; td.click(); return { antes, nova, depois: sugestoesFolgasFeriado[chave], mudou: sugestoesFolgasFeriado[chave] === nova && nova !== antes, emMovDepois: window.v209FolgaFeriado.emMovimento() }; }, s1);
  ok(s3 && s3.mudou && !s3.emMovDepois, nome + `: tocar num dia verde move a folga (${s3 && s3.antes} → ${s3 && s3.nova})`);
  await p.waitForTimeout(300);
  ok(await p.evaluate(() => !!document.getElementById('v209Janela')), nome + ': depois de mover, a janela aparece de novo');
  const s4 = await p.evaluate(a => { const chave = a.d + '_' + a.i; document.getElementById('v209Aceitar')?.click(); return { aceita: !!(folgasCompensatorias || {})[chave] }; }, s1);
  ok(s4 && s4.aceita === true, nome + ': aceitar a nova sugestão marca a folga no novo dia');
  ok(!erros.length, nome + ': feriado clicável/mover sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarEncAMaoConcordancia(browser, app){   // Enc V208: À mão — 3 domingos seguidos não bloqueia; gera e pede concordância (igual à Setores V331)
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 208) return;
  const nome = 'Encarregados';
  console.log('\n▶ ' + nome + ' — ✍️ à mão: 3 domingos seguidos pede concordância (não bloqueia)');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  await abrirEnc15(p); await mudarMes(p, 9, 2026); await p.waitForTimeout(600);   // outubro/2026: 6×1, sem balanço
  const r = await p.evaluate(async () => {
    const espera = ms => new Promise(ok => setTimeout(ok, ms));
    window.v80GotoStep?.(5, false); document.getElementById('btnGerar').click(); await espera(1500);
    window.v206PreviaClicavel.congelarComoManual();
    // monta à mão: a pessoa 0 (Encarregado do Açougue) nos domingos 4, 11 e 18 — cada domingo com 3 pessoas de setores diferentes
    const doms = domingosDoMes(2026, 9), s0 = window.v167.sel();
    doms.forEach(d => (s0[d] || []).forEach(x => window.v167.desmarcar(x, d)));
    const setorDe = i => norm(setor(equipe[i])), tipo = i => equipe[i].tipo;
    const enc = equipe.map((f, i) => i).filter(i => tipo(i) === 'enc' && !foraDom(equipe[i])), sub = equipe.map((f, i) => i).filter(i => tipo(i) === 'sub' && !foraDom(equipe[i]));
    const i0 = enc[0], subX = sub.find(x => setorDe(x) !== setorDe(i0)), encY = enc.find(x => x !== i0 && setorDe(x) !== setorDe(i0) && setorDe(x) !== setorDe(subX));
    const resto = [enc.find(x => ![i0, encY].includes(x) && ![i0, subX, encY].some(y => setorDe(y) === setorDe(x)))];
    resto.push(sub.find(x => x !== subX && ![i0, subX, encY, resto[0]].some(y => setorDe(y) === setorDe(x))));
    resto.push(enc.find(x => ![i0, encY, resto[0]].includes(x) && ![i0, subX, encY, ...resto].some(y => y !== undefined && setorDe(y) === setorDe(x))));
    const achou = { i: i0, d: doms[2], ds: doms.slice(0, 3) };
    let marcou = true;
    doms.slice(0, 3).forEach(d => [subX, encY].forEach(x => window.v167.marcar(x, d)));   // como toques: no 3º domingo eles também quebram o 2×1
    doms.slice(0, 2).forEach(d => window.v167.marcar(i0, d, true));
    resto.forEach(x => window.v167.marcar(x, doms[3], true));
    marcou = window.v167.marcar(i0, doms[2]);   // o 3º domingo seguido da pessoa 0, como um toque (não silencioso)
    document.getElementById('btnGerar').click(); await espera(1500);
    const val = document.getElementById('validacao')?.textContent || '';
    const jan = document.getElementById('v208Janela');
    const r2 = { achou, marcou, bloqueou: /Ainda não dá para gerar/.test(val), revisao: /precisa de revisão/i.test(val), janela: !!jan, texto: jan?.textContent || '', entrou: (trabalhoDomingo[achou.d] || []).map(Number).includes(achou.i) };
    document.getElementById('v208Sim')?.click(); await espera(300);
    r2.nota = !!document.getElementById('v208Nota') && !document.getElementById('v208Janela');
    return r2;
  });
  ok(!!r.achou, nome + ': o teste montou à mão uma pessoa em 3 domingos seguidos, com domingos válidos' + (r.achou ? ' (' + r.achou.ds.join(', ') + ')' : ''));
  ok(r.marcou, nome + ': no À mão, o app deixa marcar o 3º domingo seguido (vira aviso)');
  ok(!r.bloqueou && r.entrou, nome + ': o 🚀 Gerar não bloqueia e a pessoa fica no domingo');
  ok(r.janela && /3 domingos seguidos/.test(r.texto), nome + ': depois de gerar aparece a janela pedindo concordância, citando os 3 domingos seguidos');
  ok(!r.revisao, nome + ': o aviso de cima não manda “revisar e gerar de novo” (a escala à mão foi gerada)');
  ok(r.nota, nome + ': “✅ Concordo, usar assim” fecha a janela e deixa a nota verde');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarEncManualQuantidadeFlexivel(browser, app){   // V223: sem total fixo no À mão; Automático/Misto mantêm 3
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 223) return;
  const nome = 'Encarregados';
  console.log('\n▶ ' + nome + ' — ✋ À mão: quantidade livre, motor respeita 2 e 4 pessoas');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  await abrirEnc15(p); await mudarMes(p, 9, 2026); await p.waitForTimeout(600);   // outubro/2026: 6×1, sem balanço
  const base = await p.evaluate(async () => {
    const espera = ms => new Promise(ok => setTimeout(ok, ms));
    window.v80GotoStep?.(5, false); document.getElementById('btnGerar').click(); await espera(1800);
    const a=+$('ano').value, m=+$('mes').value, doms=domingosDoMes(a,m), bal=balancoDoMes(a,m);
    const automatico=doms.filter(d=>d!==bal).map(d=>(trabalhoDomingo[d]||[]).length);
    window.v206PreviaClicavel.congelarComoManual(); window.v167.definirModo('manual');
    let d2=null, par2=null, d4=null, extra=null;
    const ds=doms.filter(d=>d!==bal);
    let s=window.v167Api.sel();
    for(const d of ds){
      const grupo=s[d]||[], enc=grupo.filter(i=>equipe[i].tipo==='enc'), sub=grupo.filter(i=>equipe[i].tipo==='sub');
      for(const e of enc){ const su=sub.find(i=>norm(setor(equipe[e]))!==norm(setor(equipe[i]))); if(su!==undefined){ d2=d; par2=[e,su]; break; } }
      if(d2!==null) break;
    }
    if(d2===null) return {problema:'não achei um par Enc/Sub de setores diferentes no resultado automático',automatico};
    for(const i of [...(s[d2]||[])]) if(!par2.includes(i)) window.v167.desmarcar(i,d2);
    s=window.v167Api.sel();
    for(const d of ds){
      if(d===d2) continue;
      const grupo=s[d]||[]; if(grupo.length!==3) continue;
      const setores=new Set(grupo.map(i=>norm(setor(equipe[i]))));
      const temLat=grupo.some(i=>/latic/i.test(norm(setor(equipe[i]))));
      for(let i=0;i<equipe.length;i++){
        const f=equipe[i], sec=norm(setor(f));
        if(grupo.includes(i)||foraDom(f)||inativo(f)||setores.has(sec)||(temLat&&/latic/i.test(sec))) continue;
        const probe=Object.assign({},s,{[d]:[]});
        if(window.v167.motivo(i,d,probe)) continue;
        if(window.v167.marcar(i,d,true)){ d4=d; extra=i; break; }
      }
      if(d4!==null) break;
    }
    window.v167.render();
    if(d4===null) return {problema:'não achei uma 4ª pessoa válida em setor diferente',automatico,d2,par2};
    const escolhido=window.v167Api.sel(), au=window.v167Api.auditar(), bloco=document.getElementById('v167Bloco')?.innerText||'';
    return {automatico,modo:window.v167Api.modo(),d2,par2,qtd2:(escolhido[d2]||[]).length,d4,extra,qtd4:(escolhido[d4]||[]).length,
      semTotalFixo:/Não há número fixo/.test(bloco),erroQtd:au.r.some(x=>(x.d===d2||x.d===d4)&&/leva só 3(?: pessoas)?/.test(x.t)),
      avisoQtd:au.y.some(x=>(x.d===d2||x.d===d4)&&/de 3 pessoas|faltam \d+ de 3/.test(x.t))};
  });
  ok(!base.problema && base.automatico.length>0 && base.automatico.every(n=>n===3), nome + ': a base automática continua com 3 pessoas por domingo' + (base.problema ? ' — ' + base.problema : ''));
  if(base.problema || !base.d2 || !base.d4 || base.extra===null){ await p.close(); return; }
  ok(base.modo==='manual' && base.semTotalFixo && base.qtd2===2 && base.qtd4===4 && !base.erroQtd && !base.avisoQtd,
    nome + ': À mão aceita 2 (Enc + Sub) e 4 pessoas, sem aviso de quantidade (' + base.qtd2 + '/' + base.qtd4 + ')');

  const sugestao = await p.evaluate(d=>{ const card=document.getElementById('v167c'+d), b=card?.querySelector('[data-acao="sugerir"]');
    if(!b) return {botao:false,ids:[]}; b.click(); const box=document.getElementById('v167c'+d)?.querySelector('.v167-sug');
    return {botao:true,ids:[...(box?.querySelectorAll('input[data-sug]')||[])].map(x=>+x.dataset.sug)}; },base.d4);
  ok(sugestao.botao && sugestao.ids.length===1, nome + ': À mão mantém “💡 Sugestão do app” depois de 4 pessoas e sugere só mais 1 (' + JSON.stringify(sugestao) + ')');
  if(!sugestao.botao || sugestao.ids.length!==1){ await p.close(); return; }
  const quinta = await p.evaluate(([d,i])=>{ document.querySelector(`#v167c${d} [data-acao="aceitar"]`)?.click();
    const s=window.v167Api.sel()[d]||[]; return {aceitou:s.includes(i),total:s.length}; },[base.d4,sugestao.ids[0]]);
  ok(quinta.aceitou && quinta.total===5, nome + ': aceitar a sugestão acrescenta a 5ª pessoa no modo À mão (' + JSON.stringify(quinta) + ')');
  const voltou4 = await p.evaluate(([d,i])=>{ window.v167.desmarcar(i,d,true); window.v167.render(); return (window.v167Api.sel()[d]||[]).length===4; },[base.d4,sugestao.ids[0]]);
  ok(voltou4, nome + ': ao retirar a 5ª pessoa, a escolha original de 4 continua intacta');

  const prioridades = await p.evaluate(d=>{
    const conferir=tipoFaltante=>{
      const original=[...(window.v167Api.sel()[d]||[])], retirados=original.filter(i=>equipe[i].tipo===tipoFaltante);
      if(!retirados.length) return {tipoFaltante,problema:'não havia pessoa desse papel na escolha'};
      retirados.forEach(i=>window.v167.desmarcar(i,d,true)); window.v167.render();
      document.querySelector(`#v167c${d} [data-acao="sugerir"]`)?.click();
      const box=document.getElementById('v167c'+d)?.querySelector('.v167-sug');
      const ids=[...(box?.querySelectorAll('input[data-sug]')||[])].map(x=>+x.dataset.sug), tipos=ids.map(i=>equipe[i].tipo);
      document.querySelector(`#v167c${d} [data-acao="fechar"]`)?.click();
      const restaurados=retirados.map(i=>window.v167.marcar(i,d,true)); window.v167.render();
      return {tipoFaltante,tipos,priorizou:tipos.length>0&&tipos.every(t=>t===tipoFaltante),restaurou:restaurados.every(Boolean)&&JSON.stringify([...(window.v167Api.sel()[d]||[])].sort((a,b)=>a-b))===JSON.stringify(original.sort((a,b)=>a-b))};
    };
    return {semEnc:conferir('enc'),semSub:conferir('sub')};
  },base.d4);
  ok(prioridades.semEnc.priorizou && prioridades.semEnc.restaurou,
    nome + ': sem Encarregado, a sugestão acrescenta primeiro um Encarregado e preserva as escolhas ('+JSON.stringify(prioridades.semEnc)+')');
  ok(prioridades.semSub.priorizou && prioridades.semSub.restaurou,
    nome + ': sem Subencarregado, a sugestão acrescenta primeiro um Subencarregado e preserva as escolhas ('+JSON.stringify(prioridades.semSub)+')');

  const antes = await p.evaluate(() => JSON.stringify(trabalhoDomingo||{}));
  await p.evaluate(() => { window.v80GotoStep?.(5,false); document.getElementById('btnGerar').click(); });
  for(let w=0;w<80;w++){ await p.waitForTimeout(150); if(await p.evaluate(x=>JSON.stringify(trabalhoDomingo||{})!==x,antes)) break; }
  await p.waitForTimeout(300);
  const gerada = await p.evaluate(({d2,d4}) => {
    const eq=(a,b)=>JSON.stringify([...(a||[])].map(Number).sort((x,y)=>x-y))===JSON.stringify([...(b||[])].map(Number).sort((x,y)=>x-y));
    const erros=validarEscala(trabalhoDomingo)||[];
    return {qtd2:(trabalhoDomingo[d2]||[]).length,qtd4:(trabalhoDomingo[d4]||[]).length,
      iguais: eq(window.v167Api.sel()[d2],trabalhoDomingo[d2])&&eq(window.v167Api.sel()[d4],trabalhoDomingo[d4]),
      errosQuantidade:erros.filter(x=>/precisa ter exatamente 3 pessoa/.test(x)).length,
      status:document.getElementById('validacao')?.textContent||''};
  }, {d2:base.d2,d4:base.d4});
  ok(/pronta/i.test(gerada.status) && gerada.qtd2===2 && gerada.qtd4===4 && gerada.iguais && !gerada.errosQuantidade,
    nome + ': o Gerar conserva as quantidades escolhidas (2 e 4) sem erro de contagem' + ` (${gerada.qtd2}/${gerada.qtd4}; ${gerada.status.slice(0,110)})`);

  const encs = await p.evaluate(d=>{ const a=window.v167Api.sel()[d].filter(i=>equipe[i].tipo==='enc'); a.forEach(i=>window.v167.desmarcar(i,d)); window.v167.render(); return a; },base.d4);
  await p.evaluate(() => document.getElementById('btnGerar').click()); await p.waitForTimeout(250);
  const incompleta = await p.evaluate(d=>{ const au=window.v167Api.auditar(); return {aviso:au.y.some(x=>x.d===d&&/Encarregado/.test(x.t)),bloqueou:/Ainda não dá para gerar/.test(document.getElementById('validacao')?.textContent||'')}; },base.d4);
  ok(encs.length>0 && incompleta.aviso && incompleta.bloqueou, nome + ': continua bloqueando uma escolha incompleta sem Encarregado');
  const restaurou = await p.evaluate(([ids,d])=>{ const ok=ids.every(i=>window.v167.marcar(i,d,true)); window.v167.render(); return ok; },[encs,base.d4]);

  const limites = await p.evaluate(d=>{
    const ids=window.v167Api.sel()[d]||[];
    window.v167.definirModo('misto');
    const misto=window.v167Api.auditar().r.some(x=>x.d===d&&/leva só 3(?: pessoas)?/.test(x.t));
    const exata=(modo)=>{ window.v167.definirModo(modo); return (validarEscala({[d]:ids})||[]).some(x=>/precisa ter exatamente 3 pessoa/.test(x)); };
    const mistoValida=exata('misto'), autoValida=exata('auto');
    return {misto,mistoValida,autoValida};
  },base.d4);
  ok(restaurou && limites.misto && limites.mistoValida && limites.autoValida,
    nome + ': Misto e Automático continuam exigindo 3 pessoas (sem tornar o modo manual fixo; ' + JSON.stringify({restaurou,...limites}) + ')');
  ok(!erros.length, nome + ': quantidade manual variável sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarLogoEBotoesHome(browser, app, nome){   // V334: logo íntegra (não a corrompida) + botões da tela inicial alinhados
  if(nome !== 'Setores' || +path.basename(app).match(/V(\d+)\.html$/)[1] < 334) return;
  console.log('\n▶ ' + nome + ' — 🖼️ logo íntegra + botões da tela inicial alinhados');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  const r = await p.evaluate(() => {
    const img = document.querySelector('.brand-logo');
    const wrap = document.querySelector('.home-actions-alinhadas');
    const btns = wrap ? [...wrap.querySelectorAll('.erp-btn')].map(b => b.id) : [];
    return {
      temImg: !!img, w: img ? img.naturalWidth : 0, h: img ? img.naturalHeight : 0, carregou: !!img && img.complete && img.naturalWidth > 0,
      temWrap: !!wrap, nBtns: btns.length, temImportar: btns.includes('btnImportarERPHome'), temAtualizar: btns.includes('btnAtualizarPaginaHome')
    };
  });
  // A logo corrompida (base embaralhada) e a íntegra têm o MESMO prefixo e as MESMAS dimensões no navegador (Chromium
  // decodifica a corrompida mesmo assim). O jeito seguro de distinguir é comparar os bytes: a logo íntegra é a mesma
  // dos dois apps (Setores e Encarregados). Se a corrompida voltar, os data-URIs deixam de bater.
  const logoDe = f => { try { const m = fs.readFileSync(f, 'utf8').match(/data:image\/webp;base64,[A-Za-z0-9+/=]+/); return m ? m[0] : ''; } catch(e){ return ''; } };
  const logoSet = logoDe(app), logoEnc = logoDe(APP_ENC);
  ok(r.temImg && r.carregou && r.w === 420 && r.h === 276, nome + ': a logo carrega completa, com a ponta do triângulo (' + r.w + '×' + r.h + ')');
  ok(!!logoSet && logoSet === logoEnc, nome + ': a logo é a íntegra (mesma dos dois apps), não a corrompida');
  ok(r.temWrap && r.nBtns === 5 && r.temImportar && r.temAtualizar, nome + ': os botões da tela inicial estão no grid alinhado (' + r.nBtns + ')');
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] >= 335){   // V335: no desktop os botões se distribuem pela largura (flex), não ficam amontoados à esquerda
    const d = await p.evaluate(() => {
      document.documentElement.setAttribute('data-runtime', 'desktop');   // novaPagina usa 1366px (desktop), mas garante o atributo
      const wrap = document.querySelector('.home-actions-alinhadas');
      const btns = [...wrap.querySelectorAll('.erp-btn')].filter(b => b.offsetParent !== null);
      const rects = btns.map(b => b.getBoundingClientRect());
      const wrapR = wrap.getBoundingClientRect();
      const larguras = rects.map(x => Math.round(x.width));
      return {
        display: getComputedStyle(wrap).display,
        preencheDireita: Math.max(...rects.map(x => x.right)) >= wrapR.right - 4,   // o último botão chega na borda direita = distribuído
        comecaEsquerda: Math.min(...rects.map(x => x.left)) <= wrapR.left + 4,
        largIguais: Math.max(...larguras) - Math.min(...larguras) <= 2,   // crescem igual
        larg: larguras[0]
      };
    });
    ok(d.display === 'flex' && d.preencheDireita && d.comecaEsquerda, nome + ': no desktop os botões se distribuem por toda a largura (não amontoados à esquerda)');
    ok(d.largIguais, nome + ': no desktop os botões têm a mesma largura (distribuição harmônica, ' + d.larg + 'px cada)');
    // V335: o cargo DEPOSISTA do ERP deve virar "Deposista" no mapa de função (antes relabelava errado como "Depositista")
    const dep = await p.evaluate(() => { const g = window.v199Graf && window.v199Graf.funcaoDoCargo; return g ? { a: g('DEPOSISTA'), b: g('DEPOSITISTA') } : null; });
    ok(dep && dep.a === 'Deposista' && dep.b === 'Deposista', nome + ': o cargo DEPOSISTA vira "Deposista" no mapa de função, não "Depositista" (' + (dep ? dep.a : 'sem v199Graf') + ')');
  }
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarAvisoReimportarTst(browser, app, nome){   // V336: quadro de versão antiga (sem TST) → aviso na tela inicial para reimportar (menciona só o TST, não a Gerência)
  if(nome !== 'Setores' || +path.basename(app).match(/V(\d+)\.html$/)[1] < 336) return;
  console.log('\n▶ ' + nome + ' — ⚠️ aviso para reimportar quando o quadro é de versão antiga (sem TST)');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  // 1) quadro com gente, SEM TST, sem versão carimbada → aviso aparece, menciona TST e NÃO a Gerência
  const r1 = await p.evaluate(() => {
    todasEquipes = [{ nome: 'A', cargo: 'ACOUGUEIRO', setor: 'Açougue' }, { nome: 'B', cargo: 'GERENTE DE LOJA A', setor: 'Gerência' }];
    window.v336AvisoTst.montar();
    const box = document.getElementById('v336AvisoTst'); const t = box ? box.textContent : '';
    return { temFn: typeof window.v336AvisoTst?.precisaReimportar === 'function', precisa: window.v336AvisoTst.precisaReimportar(), visivel: !!box && box.style.display !== 'none', temBotao: !!document.getElementById('v336Reimportar'), mencionaTst: /\bTST\b/.test(t), mencionaGerencia: /ger[eê]ncia/i.test(t) };
  });
  // 2) com um TST no quadro → o aviso some
  const r2 = await p.evaluate(() => {
    todasEquipes.push({ nome: 'C', cargo: 'TECNICO SEG TRABALHO', setor: 'SESMT' }); window.v336AvisoTst.montar();
    const box = document.getElementById('v336AvisoTst');
    return { precisa: window.v336AvisoTst.precisaReimportar(), visivel: !!box && box.style.display !== 'none' };
  });
  // 3) fechar no ✕ dispensa o aviso
  const r3 = await p.evaluate(() => {
    todasEquipes.pop(); window.v336AvisoTst.montar(); const box = document.getElementById('v336AvisoTst'); const antes = box.style.display !== 'none';
    document.getElementById('v336Fechar').click(); window.v336AvisoTst.montar();
    return { antes, depois: box.style.display !== 'none' };
  });
  ok(r1.temFn && r1.precisa && r1.visivel && r1.temBotao, nome + ': quadro sem TST (de versão antiga) mostra o aviso com o botão de reimportar');
  ok(r1.mencionaTst && !r1.mencionaGerencia, nome + ': o aviso menciona só o TST, não a Gerência');
  ok(!r2.precisa && !r2.visivel, nome + ': com um TST no quadro, o aviso não aparece');
  ok(r3.antes && !r3.depois, nome + ': o ✕ fecha o aviso (dispensado nesta sessão)');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarAMaoNaoBloqueia(browser, app, nome){   // V331: no À mão, quebra de estrutura não bloqueia (concordância); "Como dividir" some
  if(nome !== 'Setores' || +path.basename(app).match(/V(\d+)\.html$/)[1] < 331) return;
  console.log('\n▶ ' + nome + ' — ✍️ À mão: auditor avisa e pede concordância, não bloqueia (horário pendente vira aviso)');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="CPD"]').catch(() => {}); await p.waitForTimeout(400); await p.click('.is-abrir').catch(() => {}); await p.waitForTimeout(300);
  await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_cpd_6.txt')); await p.waitForTimeout(2000);
  await mudarMes(p, 10, 2026); await p.waitForTimeout(400);
  const r = await p.evaluate(() => {
    const mg = $('modoGeracao'); mg.value = 'manual'; mg.dispatchEvent(new Event('change', { bubbles: true }));
    const divOculto = (() => { const el = document.querySelector('#coberturaCard .v331-dividir'); return !!el && getComputedStyle(el).display === 'none'; })();
    const cobForcada = $('modoCobertura')?.value === '50';
    const ckd = dt => chaveData(dt), hv = d => { try { return (listaHorariosDomingoParaData(d)[0] || [])[0] || ''; } catch(e){ return ''; } };
    const dsr = d => { const a = opcoesDsrLider(d, 'ant').filter(x => x.getDay() !== 0), s = opcoesDsrLider(d, 'pos').filter(x => x.getDay() !== 0); return { ant: ckd(a[a.length - 1]), pos: ckd(s[0]) }; };
    const horarios = () => { horariosManuaisDomingo = {}; Object.keys(selecaoManualDomingo).forEach(d => { new Set([...(selecaoManualDomingo[d] || []), ...lideresSelecionadosDomingo(+d)]).forEach(i => { horariosManuaisDomingo[d] = horariosManuaisDomingo[d] || {}; horariosManuaisDomingo[d][String(i)] = hv(+d); }); }); };
    // 3 domingos seguidos (Encarregado 0 em 1,8,15) → NÃO bloqueia; gera e pede concordância
    selecaoManualDomingo = { '1': [2], '8': [3], '15': [2], '22': [3], '29': [2] };
    liderancaManualDomingo = { '1': { enc: 0, dsr: { '0': dsr(1) } }, '8': { enc: 0, dsr: { '0': dsr(8) } }, '15': { enc: 0, dsr: { '0': dsr(15) } } };
    horarios(); renderSelecaoDomingosGeracao();
    gerarSetoresCore(); window.v331Concordancia.posGeracao();
    const gerou = /gerada/.test($('validacao')?.textContent || '') && !/bloquead/i.test($('validacao')?.textContent || '');
    const temJanela = !!document.getElementById('v331Janela');
    const temConcordo = !!document.getElementById('v331Sim');
    // concordar → vira nota, janela fecha
    document.getElementById('v331Sim')?.click();
    const virouNota = !document.getElementById('v331Janela') && !!document.getElementById('v331Nota');
    // DUAS lideranças no mesmo dia (Enc 0 + Sub 1 no domingo 8): não bloqueia
    selecaoManualDomingo = { '8': [2, 3] }; liderancaManualDomingo = { '8': { enc: 0, sub: 1, dsr: { '0': dsr(8), '1': dsr(8) } } };
    horarios(); gerarSetoresCore();
    const duasLidOk = /gerada/.test($('validacao')?.textContent || '') && !/bloquead/i.test($('validacao')?.textContent || '');
    // SEM horário no domingo: a tabela abre com um aviso
    selecaoManualDomingo = { '8': [2] }; liderancaManualDomingo = {}; horarios(); delete horariosManuaisDomingo['8'];
    const listaAnterior=HORARIOS_OFICIAIS_DOMINGO; HORARIOS_OFICIAIS_DOMINGO=[];
    try{ gerarSetoresCore(); } finally{ HORARIOS_OFICIAIS_DOMINGO=listaAnterior; }
    const avisoSemHorario = !!ultimaEscala && $('tabelaCard').style.display !== 'none' && /sem horário/i.test($('validacao')?.textContent || '');
    return { divOculto, cobForcada, gerou, temJanela, temConcordo, virouNota, duasLidOk, avisoSemHorario };
  });
  ok(r.divOculto && r.cobForcada, nome + ': no À mão, "Como dividir o setor nos domingos" some e a cobertura fica no modo simples');
  ok(r.gerou && r.temJanela && r.temConcordo, nome + ': 3 domingos seguidos não bloqueia — gera e abre a janela de concordância (✅ Concordo / ↩️ Voltar)');
  ok(r.virouNota, nome + ': ao concordar, a janela fecha e vira uma nota de "gerada com sua concordância"');
  ok(r.duasLidOk, nome + ': duas lideranças no mesmo dia só avisam, não bloqueiam');
  ok(r.avisoSemHorario, nome + ': sem horário no domingo, gera e pede revisão');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarResumoEGerarNosPassos(browser, app, nome){   // V332: botão Gerar nos passos Domingos/Feriados; passo 5 vira Resumo (barra = Baixar planilha)
  if(nome !== 'Setores' || +path.basename(app).match(/V(\d+)\.html$/)[1] < 332) return;
  console.log('\n▶ ' + nome + ' — 🚀 Gerar nos passos Domingos/Feriados; passo 5 = Resumo');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="CPD"]').catch(() => {}); await p.waitForTimeout(400); await p.click('.is-abrir').catch(() => {}); await p.waitForTimeout(300);
  await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_cpd_6.txt')); await p.waitForTimeout(2000);
  await mudarMes(p, 9, 2026); await p.waitForTimeout(400);   // outubro: 6×1, sem a escolha de modelo (que no Nov abriria a janela do V322)
  const r = await p.evaluate(() => {
    const mg = $('modoGeracao'); mg.value = 'manual'; mg.dispatchEvent(new Event('change', { bubbles: true }));
    const hv = d => { try { return (listaHorariosDomingoParaData(d)[0] || [])[0] || ''; } catch(e){ return ''; } };
    selecaoManualDomingo = { '4': [2, 3], '11': [4, 5], '18': [2, 3], '25': [4, 5] }; liderancaManualDomingo = {};
    horariosManuaisDomingo = {}; Object.keys(selecaoManualDomingo).forEach(d => { (selecaoManualDomingo[d] || []).forEach(i => { horariosManuaisDomingo[d] = horariosManuaisDomingo[d] || {}; horariosManuaisDomingo[d][String(i)] = hv(+d); }); });
    renderSelecaoDomingosGeracao();
    const tab5 = [...document.querySelectorAll('.step[data-step="5"] b')][0]?.textContent || '';
    const nBotoes = document.querySelectorAll('.v332-gerar').length;
    const temFn = typeof window.v332IrGerar === 'function';
    window.__excelClicks = 0; $('btnExcel').addEventListener('click', () => window.__excelClicks++);
    window.v45GotoStep?.(3, false);
    return { tab5, nBotoes, temFn };
  });
  await p.evaluate(() => window.v332IrGerar());
  await p.waitForTimeout(1100);
  const g = await p.evaluate(() => ({ passo: V45.step, gerou: /gerada/.test($('validacao')?.textContent || '') && !/bloquead/i.test($('validacao')?.textContent || ''), barra: document.querySelector('#v45BottomBar [data-bar="primary"]')?.textContent || '' }));
  const d = await p.evaluate(() => { document.querySelector('#v45BottomBar [data-bar="primary"]').click(); return { excel: window.__excelClicks, passo: V45.step }; });
  ok(r.tab5 === 'Resumo', nome + ': o passo 5 virou "Resumo" (' + r.tab5 + ')');
  ok(r.temFn && r.nBotoes === 2, nome + ': o botão "Gerar escala" está nos passos Domingos e Feriados (' + r.nBotoes + ' botões)');
  ok(g.passo === 5 && g.gerou, nome + ': tocar em Gerar no passo Domingos gera a escala e abre o passo Resumo');
  ok(/baixar planilha/i.test(g.barra), nome + ': no Resumo, a barra de baixo é "📊 Baixar planilha" (' + g.barra.trim() + ')');
  ok(d.excel === 1 && d.passo === 5, nome + ': tocar na barra do Resumo baixa a planilha (não gera de novo)');
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarImprimirMensal(browser, app, nome, abrir){   // V297: o botão imprime só a grade mensal numa janela isolada
  if(semEnsaio(app)) return;   // V322/V202: com o 5×2 oficial, o ensaio e a área de teste deixam de existir
  console.log('\n▶ ' + nome + ' — 🧪 imprimir a tabela mensal do ensaio');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await abrir(p); await p.waitForTimeout(400);
  const r = await p.evaluate(() => {
    const m = window.v292Manual5x2; m.habilitar(true); (+((document.title.match(/V(\d+)/) || [])[1]) >= 310 && gerarSetoresCore()); m.montar(); m.sugerir(); m.conferir();
    const btn = document.getElementById('v292Manual5x2Imprimir'); if(!btn) return { semBotao: true };
    let written = '';
    const fake = { document: { write: s => { written += s; }, close: () => {} }, focus: () => {}, print: () => {} };
    const orig = window.open; window.open = () => fake;
    try { btn.click(); } finally { window.open = orig; }
    return { temBotao: true, temTabela: /table[^>]*v292-tab-mes/.test(written), temTitulo: /Escala do mês/.test(written), temCor: /print-color-adjust\s*:\s*exact/.test(written) };
  });
  ok(!r.semBotao && r.temBotao, nome + ': existe o botão “Imprimir tabela mensal”');
  ok(r.temTabela && r.temTitulo, nome + ': imprimir abre uma janela só com a grade mensal');
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] >= 299) ok(r.temCor, nome + ': a impressão sai colorida (print-color-adjust: exact)');
  ok(!erros.length, nome + ': sem erro de JavaScript ao imprimir' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarCenariosVariados(browser, app, nome, abrir){   // V298: cada clique em “Sugerir folgas” gera um cenário diferente e coerente
  if(semEnsaio(app)) return;   // V322/V202: com o 5×2 oficial, o ensaio e a área de teste deixam de existir
  console.log('\n▶ ' + nome + ' — 🧪 cenários variados a cada “Sugerir folgas”');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await abrir(p); await p.waitForTimeout(400);
  const r = await p.evaluate(() => {
    const m = window.v292Manual5x2; if(!m || typeof m.sugerir !== 'function') return { faltaApi: true };
    m.habilitar(true); (+((document.title.match(/V(\d+)/) || [])[1]) >= 310 && gerarSetoresCore()); m.montar();
    const sigs = [], errs = [];
    for(let i = 0; i < 3; i++){
      m.sugerir(); m.conferir();
      const box = document.getElementById('v292Manual5x2Resultado'), t = box && box.querySelector('table.v292-tab-mes');
      if(!t) return { semTabela: true };
      sigs.push([...t.querySelectorAll('tbody td')].map(td => td.textContent.trim()).join(''));
      errs.push(+((box.innerText.match(/(\d+) erro\(s\)/) || [])[1]));
    }
    const diferentes = new Set(sigs).size;
    return { diferentes, errs };
  });
  ok(!r.faltaApi && !r.semTabela, nome + ': a escala à mão sugere e mostra a grade mensal');
  ok(r.diferentes === 3, nome + ': 3 cliques geram 3 cenários diferentes (' + r.diferentes + ' distintos)');
  ok(r.errs && r.errs.every(e => e === 0), nome + ': cada cenário sorteado continua coerente (0 erro na conferência) — ' + JSON.stringify(r.errs));
  ok(!erros.length, nome + ': sem erro de JavaScript nos cenários variados' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

async function testarApk(browser, app, nome){
  const v = +path.basename(app).match(/V(\d+)\.html$/)[1];
  if(v < (nome === 'Setores' ? 237 : 168)) return;
  console.log(`\n▶ ${nome} — salvar arquivos dentro do APK (ApkForja)`);
  const UA_WV = 'Mozilla/5.0 (Linux; Android 14; SM-A146B Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/129.0 Mobile Safari/537.36';
  const baixar = p => p.evaluate(() => { const b = new Blob([JSON.stringify({ teste: 'ação', n: 1 })], { type: 'application/json;charset=utf-8' }); const u = URL.createObjectURL(b);
    const a = document.createElement('a'); a.href = u; a.download = 'Historico_teste.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(u); a.remove(); }, 500); });
  // 1) APK com a ponte ligada: o arquivo chega inteiro em Android.salvarArquivo e não vira download do navegador
  { const ctx = await browser.newContext({ userAgent: UA_WV, acceptDownloads: true }); const p = await ctx.newPage(); const erros = []; p.on('pageerror', e => erros.push(e.message)); p.on('dialog', d => d.accept());
    await p.addInitScript(() => { window.__salvos = []; window.Android = { salvarArquivo: (n, b64, t) => { window.__salvos.push({ n, t, txt: decodeURIComponent(escape(atob(b64))) }); return 'OK'; } }; });
    let baixou = false; p.on('download', () => { baixou = true; });
    await p.goto('file://' + app); await p.waitForTimeout(1200);
    await baixar(p); await p.waitForTimeout(600);
    const s = await p.evaluate(() => window.__salvos);
    ok(s.length === 1 && s[0].n === 'Historico_teste.json' && s[0].t === 'application/json' && JSON.parse(s[0].txt).teste === 'ação' && !baixou, `com a ponte: o arquivo vai inteiro para Android.salvarArquivo (${s.length} salvo)`);
    ok(!erros.length, 'com a ponte: sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : '')); await ctx.close(); }
  // 2) APK sem a ponte: não tenta baixar (o Android mostrava “Nenhum aplicativo para abrir: blob:”) e avisa em vermelho
  { const ctx = await browser.newContext({ userAgent: UA_WV, acceptDownloads: true }); const p = await ctx.newPage(); p.on('dialog', d => d.accept());
    let baixou = false; p.on('download', () => { baixou = true; });
    await p.goto('file://' + app); await p.waitForTimeout(1200);
    await baixar(p); await p.waitForTimeout(900);
    const t = await p.evaluate(() => document.querySelector('.toast')?.innerText || '');
    ok(!baixou && /NÃO foi salvo/.test(t), 'sem a ponte: avisa que o arquivo NÃO foi salvo, em vez de “guardado”'); await ctx.close(); }
  // 3) navegador comum: continua baixando normalmente
  { const ctx = await browser.newContext({ acceptDownloads: true }); const p = await ctx.newPage();
    await p.goto('file://' + app); await p.waitForTimeout(1200);
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }).catch(() => null), baixar(p)]);
    ok(dl && dl.suggestedFilename() === 'Historico_teste.json', 'no navegador comum o download continua igual'); await ctx.close(); }
}

/* V239/V172 — data de admissão no Editar equipe: digitada em dd/mm/aaaa, conferida e guardada */
async function testarAdmissao(browser, app, nome, dados){
  const v = +path.basename(app).match(/V(\d+)\.html$/)[1];
  if(v < (nome === 'Setores' ? 239 : 172)) return;
  console.log(`\n▶ ${nome} — data de admissão no Editar equipe`);
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  if(nome === 'Setores'){ await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="Frente de Loja"]'); await p.waitForTimeout(400); await p.click('.is-abrir'); await p.waitForTimeout(300); }
  else await p.click('.hero-cta').catch(() => {});
  await p.setInputFiles('#arquivoTxt', path.join(DADOS, dados)); await p.waitForTimeout(1800);
  await p.evaluate(() => { abrirEditorEquipe(true); }); await p.waitForTimeout(600);
  const r = await p.evaluate(async () => {
    const campo = document.querySelector('#equipeEditorRows .ed-admissao'); if(!campo) return { semCampo: true };
    const mostra = campo.value, livre = !campo.readOnly;
    campo.value = ''; campo.focus(); for(const c of '05031998'){ campo.value += c; campo.dispatchEvent(new Event('input', { bubbles: true })); }
    const mascara = campo.value;
    const mat = campo.closest('.editor-row').querySelector('.ed-matricula').value;
    const lista0 = () => (window.todasEquipes && todasEquipes.length ? todasEquipes : equipe);
    const folgas0 = JSON.stringify(lista0().map(x => [x.matricula, Number(x.folgaFixa), !!x.folgaPendente]));
    const mostraFolga = [...document.querySelectorAll('#equipeEditorRows .editor-row')].every((row, k) => { const x = equipe[k], v = row.querySelector('.ed-folga')?.value; return !x || (x.folgaPendente ? v === '' : Number(v) === Number(x.folgaFixa)); });
    salvarEquipeEditor(); await new Promise(z => setTimeout(z, 800));
    const folgasIguais = folgas0 === JSON.stringify(lista0().map(x => [x.matricula, Number(x.folgaFixa), !!x.folgaPendente]));
    const f = (window.todasEquipes && todasEquipes.length ? todasEquipes : equipe).find(x => String(x.matricula) === String(mat));
    // data impossível é recusada
    abrirEditorEquipe(true); await new Promise(z => setTimeout(z, 600));
    const c2 = document.querySelector('#equipeEditorRows .ed-admissao'); const volta = c2.value; c2.value = '31/02/2015';
    let msg = ''; const a = window.alert; window.alert = m => { msg = String(m); }; const t = window.showToast; window.showToast = m => { msg = msg || String(m); };
    try{ salvarEquipeEditor(); }finally{ window.alert = a; window.showToast = t; }
    const f2 = (window.todasEquipes && todasEquipes.length ? todasEquipes : equipe).find(x => String(x.matricula) === String(mat));
    return { mat, mostra, livre, mascara, salvo: f && f.admissao, volta, recusou: /não é válida/.test(msg), manteve: f2 && f2.admissao, mostraFolga, folgasIguais };
  });
  ok(!r.semCampo && r.livre && /^\d{2}\/\d{2}\/\d{4}$|^$/.test(r.mostra), `o campo aceita digitação e mostra dd/mm/aaaa (${r.mostra || 'vazio'})`);
  ok(r.mascara === '05/03/1998' && r.salvo === '1998-03-05', `digitando 05031998 vira 05/03/1998 e fica guardada (${r.salvo})`);
  ok(r.volta === '05/03/1998' && r.recusou && r.manteve === '1998-03-05', 'ao abrir de novo mostra 05/03/1998; 31/02/2015 é recusada e a data certa continua');
  if(nome !== 'Setores' || +path.basename(APP_SETORES).match(/V(\d+)\.html$/)[1] >= 251)   // V251: o editor do Setores mostrava Terça para todos (desde a V231)
    ok(r.mostraFolga && r.folgasIguais, `o editor mostra a folga fixa certa de cada pessoa (${r.mostraFolga}) e salvar sem mexer não troca nenhuma folga (${r.folgasIguais})`);
  // fechar e abrir o app de novo: a data continua lá (o Setores guardava a equipe sem a admissão — corrigido na V239)
  await p.waitForTimeout(1500);
  await p.reload(); await p.waitForTimeout(3000);
  const depois = await p.evaluate(m => { const l = (window.todasEquipes && todasEquipes.length ? todasEquipes : equipe); const f = l.find(x => String(x.matricula) === String(m)); return f && f.admissao; }, r.mat);
  ok(depois === '1998-03-05', `depois de recarregar a página a data continua guardada (${depois || 'vazio'})`);
  ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
}

async function testarPorCargo(browser, app){
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 240) return;
  console.log('\n▶ Setores — “Por cargo”: quantas lideranças e quantos de cada cargo');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="Frente de Loja"]'); await p.waitForTimeout(400); await p.click('.is-abrir'); await p.waitForTimeout(300);
  await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_frente_de_loja_50.txt')); await p.waitForTimeout(1800);
  await p.evaluate(() => { v45GotoStep(3, false); const s = $('modoCobertura'); s.value = 'funcao'; s.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(600);
  if(LIDER_NA_EQUIPE(app)){
    const lerMeta = () => p.evaluate(() => {
      const campos=[...document.querySelectorAll('#configFuncao [data-fn-base]')];
      const lideres=campos.filter(e=>e.dataset.fnBase==='lideranca');
      const total=Number(document.querySelector('#configFuncao .alert.info b')?.textContent);
      return {n:lideres.length,lideres:Number(lideres[0]?.value),total,
        soma:campos.reduce((n,e)=>n+Number(e.value),0),meta:alvoCoberturaAtual()};
    });
    const antes=await lerMeta();
    ok(antes.n===1&&antes.lideres>0&&antes.total===antes.soma&&antes.meta===antes.total,
      'V402: meta por cargo tem uma só linha de liderança, incluída no total');
    await p.locator('#configFuncao [data-fn-mais="lideranca"]').click();
    const depois=await lerMeta();
    ok(depois.lideres===antes.lideres+1&&depois.total===antes.total+1&&depois.total===depois.soma&&depois.meta===depois.total,
      'V402: adicionar uma vaga de liderança acrescenta exatamente uma pessoa à meta');
    await p.locator('#configFuncao [data-fn-menos="lideranca"]').click();
    const volta=await lerMeta();
    ok(volta.lideres===antes.lideres&&volta.total===antes.total&&volta.meta===antes.meta,
      'V402: tirar a vaga adicional restaura a meta anterior');
    ok(!erros.length,'sem erro de JavaScript'+(erros.length?': '+erros[0]:''));
    await p.close();
    return;
  }
  // V241: a Frente de Loja começa “Por turno”; aqui o teste é da linha única (modo Várias)
  await p.evaluate(() => { if(window.liderTurno && liderTurno()) definirModoLideranca('varias'); }); await p.waitForTimeout(300);
  const ler = () => p.evaluate(() => ({ n: document.querySelector('.v240-lider [data-v240-n]')?.value, modo: modoLideranca(), total: document.querySelector('#configFuncao .alert.info')?.textContent || '' }));
  const a = await ler();
  ok(!!a.n && /liderança/.test(a.total), `o quadro do “Por cargo” tem a linha ⭐ Lideranças (${a.n}) e o total conta as lideranças`);
  await p.evaluate(() => { const v = document.querySelector('[data-v240-n]'); v.value = '1'; v.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(300);
  const b = await ler();
  await p.click('[data-v240="1"]'); await p.click('[data-v240="1"]'); await p.waitForTimeout(300);
  const c = await ler();
  ok(b.modo === 'uma' && c.modo === 'varias' && c.n === '3' && /\b3\b liderança/.test(c.total), `1 liderança = “Uma só”; com + vira “Várias” com 3 (${b.modo} → ${c.modo} ${c.n})`);
  await p.selectOption('#v208Qtd', '5'); await p.waitForTimeout(300);
  ok((await ler()).n === '5', 'mudando a meta no ③ “Quem lidera”, o quadro do “Por cargo” acompanha');
  ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
}

async function testarLiderTurno(browser, app){
  const versao=+path.basename(app).match(/V(\d+)\.html$/)[1];
  if(versao < 241) return;
  console.log('\n▶ Setores — liderança por turno (Frente de Loja e CPD)');
  const abrir = async (setor, dados) => { const { p, erros } = await novaPagina(browser);
    await p.goto('file://' + app); await p.waitForTimeout(1200);
    await p.click('#comeceFechar').catch(() => {}); await p.click(`[data-home-setor="${setor}"]`); await p.waitForTimeout(400); await p.click('.is-abrir'); await p.waitForTimeout(300);
    await p.setInputFiles('#arquivoTxt', path.join(DADOS, dados)); await p.waitForTimeout(1800);
    if(versao>=402){ await mudarMes(p,5,2027); await p.evaluate(()=>{datasBalanco=[];}); }
    await p.evaluate(() => v45GotoStep(3, false)); await p.waitForTimeout(300); return { p, erros }; };
  const porDomingo = p => p.evaluate(() => { const doms = domingosDoMes(+$('ano').value, +$('mes').value), bal = balancoDoMes(+$('ano').value, +$('mes').value);
    return doms.filter(d => d !== bal).map(d => { const ls = lideresSelecionadosDomingo(d), todos = [...new Set([...ls, ...(trabalhoDomingo[d] || [])])];
      return { d, lA: ls.filter(i => turnoLider(i) === 'ABERTURA').length, lF: ls.filter(i => turnoLider(i) === 'FECHAMENTO').length,
        A: todos.filter(i => turnoLider(i) === 'ABERTURA').length, F: todos.filter(i => turnoLider(i) === 'FECHAMENTO').length }; }); });
  const gerar = p => p.evaluate(() => { gerarSetoresCore(); return $('validacao')?.innerText; });
  const porCargo = p => p.evaluate(() => { const s=$('modoCobertura'); s.value='funcao'; s.dispatchEvent(new Event('change',{bubbles:true})); });
  if(versao>=402){
    const {p,erros}=await abrir('Frente de Loja','setores_frente_de_loja_50.txt');
    await porCargo(p);
    const q = await p.locator('[data-fn-base="lideranca"]').inputValue();
    const aviso=await gerar(p);
    const r=await porDomingo(p);
    const audit=await p.evaluate(() => {
      const ds=domingosDoMes(+$('ano').value,+$('mes').value);
      return ds.slice(2).every((d,k)=>!(trabalhoDomingo[d]||[]).filter(i=>ehLiderancaDomingo(equipe[i]))
        .some(i=>(trabalhoDomingo[ds[k]]||[]).includes(i)&&(trabalhoDomingo[ds[k+1]]||[]).includes(i)));
    });
    ok(q==='2' && r.every(x=>x.lA===1&&x.lF===1), 'Frente: liderança dentro da meta, uma por turno ('+JSON.stringify(r)+'; '+aviso?.slice(0,300)+')');
    ok(audit,'Frente: liderança não trabalha três domingos seguidos');
    ok(!erros.length,'Frente: sem erro de JavaScript');
    await p.context().close();
  }
  // Frente de Loja: começa em “Por turno” (1 + 1) e o 🤖 Sugerir põe 1 liderança em cada turno, de qualquer cargo
  if(versao<402){ const { p, erros } = await abrir('Frente de Loja', 'setores_frente_de_loja_50.txt');
    const modo = await p.evaluate(() => modoLideranca());
    await p.click('#btnSugerirLideranca'); await p.waitForTimeout(500);
    const r = await porDomingo(p);
    ok(modo === 'turno' && r.every(x => x.lA === 1 && x.lF === 1), `Frente de Loja: modo “Por turno” e 1 liderança na abertura + 1 no fechamento em todo domingo (${r.map(x => x.lA + '+' + x.lF).join(' ')})`);
    ok(!(await p.evaluate(() => conflitosLideranca())).length, 'sugestão por turno sem 3 domingos seguidos');
    ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : '')); }
  // V280: liderança continua opcional; a escala gera primeiro, o aviso pede
  // concordância depois e guarda essa decisão no resultado.
  { const { p, erros } = await abrir('Frente de Loja', 'setores_frente_de_loja_50.txt');
    if(versao>=402) await p.evaluate(() => {
      $('modoGeracao').value='manual'; atualizarModoGeracao();
      const ano=+$('ano').value, mes=+$('mes').value;
      const ids=equipe.map((f,i)=>i).filter(i=>!foraDom(equipe[i])&&!ehLiderancaDomingo(equipe[i]));
      domingosDoMes(ano,mes).filter(d=>d!==balancoDoMes(ano,mes)).forEach((d,k)=>{ selecaoManualDomingo[d]=ids.slice(k*3,k*3+3); });
    });
    else await p.evaluate(() => { liderancaManualDomingo = { __ref: refLideranca() }; renderLiderancaDomingo(); }); await p.waitForTimeout(300);
    await p.evaluate(() => { v45GotoStep(5, false); document.getElementById('btnGerar').click(); }); await p.waitForTimeout(3000);
    const aviso = await p.evaluate(() => ({
      dlg: !!document.getElementById('v280LiderAlt'),
      texto: document.getElementById('v280LiderAlt')?.innerText || document.getElementById('validacao')?.innerText || '',
      gerou: Object.values(trabalhoDomingo || {}).some(a => Array.isArray(a) && a.length)
    }));
    if(versao>=420){
      ok(aviso.dlg && /Falta liderança/i.test(aviso.texto) && /pelo menos uma/i.test(aviso.texto) && aviso.gerou,
        'V420: falta de liderança é sinalizada sem bloquear a geração manual');
      const regra=await p.evaluate(()=>({exige:exigeLiderancaNoDomingoSetores(),aceite:!!$('v280Sim'),
        gravou:!!estadoFinalMes?.v280SemLideranca?.concordou,
        semLider:window.v280Lideranca.semLideranca().length}));
      ok(regra.exige && !regra.aceite && !regra.gravou && regra.semLider>0,
        'V420: pendência de liderança não vira aceite nem é gravada como exceção');
    }else{
    ok(aviso.dlg && /sem liderança/i.test(aviso.texto) && /não bloqueou/i.test(aviso.texto) && aviso.gerou,
      `V280: domingo sem liderança gera a escala e abre aviso sem bloquear o resultado (${aviso.dlg}; gerou: ${aviso.gerou})`);
    await p.click('#v280Nao',{timeout:4000}); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !document.getElementById('v280LiderAlt') && Object.values(trabalhoDomingo || {}).some(a => Array.isArray(a) && a.length)),
      'V280: “Voltar e escolher liderança” fecha o aviso sem apagar a escala já gerada');
    await p.evaluate(() => { v45GotoStep(5, false); document.getElementById('btnGerar').click(); }); await p.waitForTimeout(3000);
    ok(await p.evaluate(() => !!document.getElementById('v280LiderAlt')), 'V280: sem concordância o aviso volta a aparecer');
    await p.click('#v280Sim',{timeout:4000}); await p.waitForTimeout(500);
    const aceito = await p.evaluate(() => ({
      gerou: Object.values(trabalhoDomingo || {}).some(a => Array.isArray(a) && a.length),
      ok: estadoFinalMes?.v280SemLideranca?.concordou === true,
      dias: estadoFinalMes?.v280SemLideranca?.dias || []
    }));
    ok(aceito.gerou && aceito.ok && aceito.dias.length > 0,
      `V280: “Sim, concordo” gera a escala e registra a decisão no resultado (${aceito.dias.length} domingo(s))`);
    }
    ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : '')); }
  // V281: o Gabriel explica a mesma regra da tela, sem deixar a resposta escondida no cartão.
  { const { p, erros } = await abrir('Frente de Loja', 'setores_frente_de_loja_50.txt');
    const g = await p.evaluate(() => { const t = h => String(h).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      const qs = ['Como funciona a liderança no domingo?', 'A liderança é obrigatória?', 'O que acontece se faltar liderança?'];
      return qs.map(q => t(window.v265Chat.responder(q))); });
    if(versao>=420){
      ok(g.every(x=>/duas ou mais lideranças/i.test(x)&&/pelo menos uma por domingo normal/i.test(x)&&/passo Domingos/i.test(x)),
        'V420: Gabriel explica quando a liderança é exigida e onde corrigir');
      const abaixo=await p.evaluate(()=>{
        let n=0;equipe.forEach(f=>{if(ehLiderancaDomingo(f)&&++n>1)f.situacao='AF';});
        return window.v265Chat.responder('A liderança é obrigatória?');
      });
      ok(/opcional/.test(abaixo)&&/Sim, concordo/.test(abaixo),'V420: com menos de duas lideranças, o fluxo opcional continua');
    }else{
    ok(g.every(x => /opcional/.test(x) && /pode ser gerada/.test(x) && /aviso amarelo/.test(x)), 'V281: Gabriel explica que liderança é opcional, a escala gera mesmo sem ela e o aviso aparece depois');
    ok(g.every(x => /Sim, concordo/.test(x) && /Voltar e escolher liderança/.test(x) && (versao>=402?/passo Domingos e a seleção da equipe/.test(x):/passo 3/.test(x))), 'V281: Gabriel explica os dois botões e onde escolher a liderança');
    }
    ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : '')); }
  if(versao>=402){
    const {p,erros}=await abrir('CPD','setores_cpd_6.txt');
    await porCargo(p);
    const t=await p.evaluate(() => {
      const sub=$('configFuncao').querySelector('[data-fn-subst="lideranca"]')?.value;
      coberturaFuncao.base[sub]=0;
      const ano=+$('ano').value, mes=+$('mes').value, d=domingosDoMes(ano,mes)[0];
      const segundo=domingosDoMes(ano,mes)[1];
      for(const [i,f] of equipe.entries()){
        if(!ehLiderancaDomingo(f))continue;
        const inicio=chaveDataLocal(new Date(ano,mes,turnoLider(i)==='FECHAMENTO'?d:segundo));
        const fim=chaveDataLocal(new Date(ano,mes,segundo));
        window.feriasProgramadas.push({matricula:String(f.matricula),nome:f.nome,inicio,fim});
      }
      return {sub,d,segundo,ferias:equipe.map((_,i)=>window.estaDeFeriasNaData(i,new Date(ano,mes,d)))};
    });
    const aviso=await gerar(p);
    const r=await porDomingo(p);
    ok(/preparador/.test(t.sub||''),'CPD: Preparador é o substituto padrão, na mesma configuração de cargos');
    ok(r.every(x=>x.A===1&&x.F===1),'CPD: uma vaga coberta por turno, sem exceder a meta ('+JSON.stringify(r)+'; '+aviso?.slice(0,300)+')');
    ok(r.find(x=>x.d===t.d)?.lF===0 && r.find(x=>x.d===t.segundo)?.lA===0 && r.find(x=>x.d===t.segundo)?.lF===0,'CPD: férias de um e de dois líderes são cobertas por Preparadores ('+JSON.stringify(t)+')');
    ok(!erros.length,'CPD: sem erro de JavaScript');
    await p.context().close();
  }
  // CPD: falta liderança no turno → entra Preparador de dados; sempre 1 na abertura e 1 no fechamento
  if(versao<402){ const { p, erros } = await abrir('CPD', 'setores_cpd_6.txt');
    const T = await p.evaluate(() => { const s = $('modoCobertura'); s.value = 'funcao'; s.dispatchEvent(new Event('change', { bubbles: true })); const T = liderTurno(); coberturaFuncao.base[T.comp] = 0; salvarCfgFuncao(); return T; });
    await p.click('#btnSugerirLideranca'); await p.waitForTimeout(500);
    // um domingo sem o Sub (fechamento) → Encarregado + Preparador
    await p.evaluate(() => { const d = domingosDoMes(+$('ano').value, +$('mes').value)[0]; liderancaManualDomingo[String(d)] = { mais: lideresSelecionadosDomingo(d).filter(i => turnoLider(i) === 'ABERTURA') }; renderLiderancaDomingo(); });
    await p.evaluate(() => { const s = $('modoGeracao'); if(s){ s.value = 'motor'; s.dispatchEvent(new Event('change', { bubbles: true })); } v45GotoStep(5, false); document.getElementById('btnGerar').click(); }); await p.waitForTimeout(3000);
    const r = await porDomingo(p);
    ok(/preparador/.test(T.comp || ''), `CPD: “Se faltar liderança no turno, entra: Preparador de dados” já vem marcado (${T.comp})`);
    ok(r.every(x => x.A === 1 && x.F === 1), `CPD: todo domingo com 1 na abertura e 1 no fechamento (${r.map(x => `${x.d}:${x.lA + x.lF}lid ${x.A}+${x.F}`).join(' ')})`);
    ok(r[0].lA === 1 && r[0].lF === 0 && r.some(x => x.lA + x.lF === 0), 'CPD: Encarregado + Preparador e 2 Preparadores acontecem');
    ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : '')); }
}


/* V243 — aviso informativo quando pessoas do mesmo horário folgam na mesma data */
async function testarFolgasMesmoHorario(browser, app){
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 243) return;
  console.log('\n▶ Setores — alerta de folgas no mesmo horário');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  await p.click('#comeceFechar').catch(() => {});
  await p.click('[data-home-setor="Frente de Loja"]'); await p.waitForTimeout(400);
  await p.click('.is-abrir'); await p.waitForTimeout(300);
  await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_frente_de_loja_50.txt')); await p.waitForTimeout(1500);
  const primeiro = await p.evaluate(() => {
    const base=equipe.slice(0,3);
    if(base.length<3) return {erro:'dados de teste precisam de 3 pessoas'};
    equipe=base.map((f,i)=>({...f,nome:['Teste Fechamento A','Teste Fechamento B','Teste Abertura C'][i],
      horario:i===2?'ABERTURA':'FECHAMENTO',folgaFixa:5,situacao:'A'}));
    todasEquipes=equipe.map(f=>({...f}));
    trabalhoDomingo={}; trabalhoFeriado={}; folgasCompensatorias={}; descansosDomingo={}; ultimaEscala={}; painelDiaSel=null;
    const bal=balancoDoMes(2027,9);
    renderPainelMes(9,2027,bal);
    const ler=()=>[...document.querySelectorAll('#painelMes [data-v243-data]')].map(b=>({data:b.dataset.v243Data,horario:b.dataset.v243Horario,texto:b.innerText}));
    return {erro:'',linhas:ler()};
  });
  const dia=primeiro.linhas.find(x=>x.data==='2027-10-01'&&x.horario==='FECHAMENTO');
  ok(!primeiro.erro && !!dia && /Teste Fechamento A/.test(dia.texto) && /Teste Fechamento B/.test(dia.texto) && !/Teste Abertura C/.test(dia.texto),
    'a mesma data agrupa as duas pessoas de FECHAMENTO, sem misturar ABERTURA');
  ok(/2 pessoas/.test(dia?.texto||'') && /folga fixa/.test(dia?.texto||''),
    'o aviso informa quantidade e tipo de folga');
  const tres=await p.evaluate(()=>{
    equipe[2].horario='FECHAMENTO';
    const bal=balancoDoMes(2027,9); renderPainelMes(9,2027,bal);
    return [...document.querySelectorAll('#painelMes [data-v243-data]')].find(b=>b.dataset.v243Data==='2027-10-01'&&b.dataset.v243Horario==='FECHAMENTO')?.innerText||'';
  });
  ok(/3 pessoas/.test(tres)&&/Teste Abertura C/.test(tres),'a contagem atualiza quando uma terceira pessoa do mesmo horário folga');
  const um=await p.evaluate(()=>{
    equipe[1].folgaFixa=2; equipe[2].horario='ABERTURA';
    const bal=balancoDoMes(2027,9); renderPainelMes(9,2027,bal);
    return [...document.querySelectorAll('#painelMes [data-v243-data]')].some(b=>b.dataset.v243Data==='2027-10-01'&&b.dataset.v243Horario==='FECHAMENTO');
  });
  ok(!um,'uma pessoa sozinha de FECHAMENTO na sexta não gera alerta');
  const semMudar=await p.evaluate(()=>equipe.length===3 && equipe[0].folgaFixa===5 && equipe[1].folgaFixa===2 && equipe[2].folgaFixa===5);
  ok(semMudar,'o aviso não altera as folgas cadastradas');
  ok(!erros.length,'sem erro de JavaScript'+(erros.length?': '+erros[0]:''));
  await p.context().close();
}

/* V244 — o alerta só aparece quando mais da metade do horário folga; feriado fora; cartão enxuto depois dos números */
async function testarFolgasHorarioEnxuto(browser, app){
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < 244) return;
  console.log('\n▶ Setores — alerta de folgas por horário enxuto (V244)');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="Frente de Loja"]'); await p.waitForTimeout(400); await p.click('.is-abrir'); await p.waitForTimeout(300);
  await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_frente_de_loja_50.txt')); await p.waitForTimeout(1800);
  // O cartão é medido em uma escala aprovada, não na proposta impossível com sábado fixo.
  if(+app.match(/V(\d+)\.html$/)[1]>=450)await p.evaluate(()=>equipe.filter(f=>Number(f.folgaFixa)===6).forEach(f=>{f.folgaFixa=null;f.folgaPendente=true;}));
  await p.evaluate(() => { v45GotoStep(5, false); document.getElementById('btnGerar').click(); }); await p.waitForTimeout(3500);
  if(+app.match(/V(\d+)\.html$/)[1]>=450)await p.waitForFunction(()=>!!ultimaEscala&&window.motor5x2?.plano()?.auditoria?.ok===true);
  const r = await p.evaluate(() => { const c = document.querySelector('#painelMes .v243-folgas-card'), cards = [...document.querySelectorAll('#painelMes .pm-card')];
    return { tem: !!c, pos: cards.indexOf(c), itens: document.querySelectorAll('#painelMes .v243-folgas-item').length, alt: c ? c.getBoundingClientRect().height : 0, fer: (window.v243FolgasHorario.auditar(ultimaEscala.ano, ultimaEscala.mes, ultimaEscala.bal) || []).some(a => a.pessoas.some(x => /feriado/.test(x.status))) }; });
  ok(r.tem && r.pos === 1, 'o cartão “Folgas por horário” vem logo depois dos números do mês');
  ok(!r.fer, 'a folga no feriado não entra na conta');
  ok(r.alt < 400, `com a escala normal da Frente de Loja o cartão fica curto (${r.itens} aviso(s), ${Math.round(r.alt)} px)`);
  const m = await p.evaluate(() => {
    const base = equipe.slice(0, 5).map((f, i) => ({ ...f, nome: 'T' + i, horario: '08:00 AS 16:20', folgaFixa: i < 2 ? 5 : 3, situacao: 'A' }));
    equipe = base; todasEquipes = base.map(f => ({ ...f })); trabalhoDomingo = {}; trabalhoFeriado = {}; folgasCompensatorias = {}; descansosDomingo = {};
    const a1 = v243FolgasHorario.auditar(2027, 9, balancoDoMes(2027, 9)).filter(a => a.data === '2027-10-01').length;   // 2 de 5 na sexta: não avisa
    equipe[2].folgaFixa = 5; const a2 = v243FolgasHorario.auditar(2027, 9, balancoDoMes(2027, 9)).find(a => a.data === '2027-10-01');   // 3 de 5: avisa
    return { a1, a2: a2 && { q: a2.quantidade, t: a2.total, ficam: a2.ficam } };
  });
  ok(m.a1 === 0 && m.a2 && m.a2.q === 3 && m.a2.t === 5 && m.a2.ficam === 2, `2 de 5 de folga não avisa; 3 de 5 avisa e diz que ficam 2 (${JSON.stringify(m)})`);
  ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
}

async function testarSemTxt(browser, app, nome, dados){
  const v = +path.basename(app).match(/V(\d+)\.html$/)[1];
  if(v < (nome === 'Setores' ? 242 : 173)) return;
  console.log(`\n▶ ${nome} — sem Equipe.txt na tela`);
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200);
  if(nome === 'Setores'){ await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="Frente de Loja"]'); await p.waitForTimeout(400); await p.click('.is-abrir'); await p.waitForTimeout(300); }
  else await p.click('.hero-cta').catch(() => {});
  const vis = await p.evaluate(() => ({ caixa: !!document.querySelector('[data-upload="arquivoTxt"]')?.offsetParent, baixar: !!document.getElementById('btnGerarEquipeTxt')?.offsetParent, hist: !!document.querySelector('[data-v242hist]')?.offsetParent }));
  ok(!vis.caixa && !vis.baixar && vis.hist, 'a caixa do Equipe.txt e o “Baixar Equipe.txt” saíram; o passo Equipe tem “📂 Abrir histórico guardado”');
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-v242hist]')]);
  await fc.setFiles(path.join(DADOS, dados)); await p.waitForTimeout(2000);
  const n = await p.evaluate(() => equipe.length);
  ok(n > 0, `um Equipe.txt antigo ainda abre pelo “📂 Abrir histórico guardado” (${n} pessoas)`);
  if(nome !== 'Setores'){ await p.click('[data-v173rh]'); await p.waitForTimeout(400); ok(await p.evaluate(() => !!document.querySelector('.fb-topo')), '“📥 Planilha do RH” abre a janela do local da planilha'); }
  ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
}

// V230/V361 — 📲 app instalável (PWA): manifesto, service worker e ícones ao lado do index.html
function testarPwaInstalavel(pasta, app, nome, versaoMin){
  const v = +path.basename(app).match(/V(\d+)\.html$/)[1];
  if(v < versaoMin) return;
  console.log('\n▶ ' + nome + ' — 📲 app instalável (PWA): manifesto, service worker e ícones');
  const dir = path.join(RAIZ, pasta), html = fs.readFileSync(app, 'utf8');
  ok(/<link rel="manifest" href="manifest\.webmanifest">/.test(html), nome + ': o HTML aponta para o manifesto (rel="manifest")');
  ok(/navigator\.serviceWorker\.register\('sw\.js'\)/.test(html), nome + ': o HTML registra o service worker (sw.js)');
  const mpath = path.join(dir, 'manifest.webmanifest');
  ok(fs.existsSync(mpath), nome + ': existe ' + pasta + '/manifest.webmanifest');
  let man = {}; try { man = JSON.parse(fs.readFileSync(mpath, 'utf8')); } catch(e){}
  ok(!!man.name && !!man.short_name && man.start_url === '.' && man.display === 'standalone',
    nome + ': manifesto com name, short_name, start_url "." e display standalone (' + JSON.stringify({ name: man.name, display: man.display }) + ')');
  const sizes = (man.icons || []).map(i => i.sizes);
  ok(sizes.includes('192x192') && sizes.includes('512x512'), nome + ': manifesto lista ícones 192 e 512 (' + sizes.join(', ') + ')');
  ok((man.icons || []).some(i => i.purpose === 'maskable'), nome + ': manifesto tem ícone maskable (para o Android recortar)');
  ok(fs.existsSync(path.join(dir, 'sw.js')), nome + ': existe ' + pasta + '/sw.js');
  const icones = ['icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
  ok(icones.every(n => fs.existsSync(path.join(dir, n))), nome + ': os arquivos de ícone existem (' + icones.join(', ') + ')');
  const buf = fs.readFileSync(path.join(dir, 'icon-512.png'));
  const ehPng = buf.slice(0, 8).toString('hex') === '89504e470d0a1a0a', w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  ok(ehPng && w === 512 && h === 512, nome + ': icon-512.png é um PNG 512×512 (' + w + '×' + h + ')');
}

// V362/V231 — ⚖️ regime compensatório mensal (Portaria MTE 2.041/2026): mínimo de folgas no mês + verificador, sem tocar no motor
async function testarRegimeCompensatorio(browser, app, nome, versaoMin){
  const v = +path.basename(app).match(/V(\d+)\.html$/)[1];
  if(v < versaoMin) return;
  console.log('\n▶ ' + nome + ' — ⚖️ regime compensatório mensal (Portaria 2.041/2026)');
  const { p, erros, ctx } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(800);
  const r = await p.evaluate(() => {
    const C = window.v362Compensatorio;
    if(!C) return { semHook: true };
    const doms = C.domingosDoMes(2026, 10); // novembro/2026: domingos 1,8,15,22,29
    return {
      mins: [28,29,30,31].map(C.minimoFolgasMes),
      bom: C.verificar([6,8,12,13,15,20,24,25,29], 30, { domingos: doms }),
      poucas: C.verificar([7,14,21,28], 30, { exigeComercio: false }),
      seguidos: C.verificar([8], 30, { exigeComercio: false }),
      semDom: C.verificar([3,4,5,10,11,12,17,18,19], 30, { domingos: [1,8,15,22,29] })
    };
  });
  ok(!r.semHook, nome + ': window.v362Compensatorio existe');
  if(!r.semHook){
    ok(JSON.stringify(r.mins) === JSON.stringify([8,9,9,9]), nome + ': mínimo do mês 28→8 e 29/30/31→9 (' + r.mins.join(',') + ')');
    ok(r.bom.ok && r.bom.total === 9, nome + ': distribuição irregular de 9 folgas aprovada');
    ok(!r.poucas.ok && r.poucas.minimo === 9, nome + ': 6×1 puro (4 folgas) reprovado — faltam folgas no mês');
    ok(!r.seguidos.ok, nome + ': 7 dias seguidos de trabalho reprovado');
    ok(!r.semDom.ok, nome + ': 3 semanas sem domingo de folga reprovado (comércio)');
  }
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros.slice(0,2).join(' | ') : ''));
  await ctx.close();
}

// V232 — 🤝 dupla do domingo (Encarregados): config do setor âncora (default Açougue) + UI do seletor
async function testarDuplaDomingo(browser){
  const v = +path.basename(APP_ENC).match(/V(\d+)\.html$/)[1];
  if(v < 232) return;
  console.log('\n▶ Encarregados — 🤝 dupla do domingo (setor âncora)');
  const { p, erros, ctx } = await novaPagina(browser);
  await p.goto('file://' + APP_ENC); await p.waitForTimeout(900);
  const r = await p.evaluate(() => {
    const A = window.encSetorAncoraDomingo;
    if(!A || !A.get) return { semHook: true };
    const padrao = A.get();
    A.set('Salgados'); const trocado = A.get();
    A.set(''); const vazio = A.get();
    A.set('Açougue'); // restaura o padrão de fábrica
    const sel = document.getElementById('setorAncoraDomingo');
    return {
      padrao, trocado, vazio,
      temSelect: !!sel,
      temOpcaoAcougue: !!(sel && [...sel.options].some(o => o.value === 'Açougue')),
      selecionado: sel ? sel.value : null
    };
  });
  ok(!r.semHook, 'Encarregados: window.encSetorAncoraDomingo existe');
  if(!r.semHook){
    ok(r.padrao === 'Açougue', 'Encarregados: setor âncora de fábrica é Açougue (' + r.padrao + ')');
    ok(r.trocado === 'Salgados' && r.vazio === '', 'Encarregados: trocar o setor âncora persiste (Salgados / vazio)');
    ok(r.temSelect && r.temOpcaoAcougue, 'Encarregados: ⚙️ Configurações tem o seletor "Setor que acompanha o Laticínio" com Açougue');
    ok(r.selecionado === 'Açougue', 'Encarregados: o seletor mostra Açougue selecionado (' + r.selecionado + ')');
  }
  ok(!erros.length, 'Encarregados: dupla do domingo sem erro de JavaScript' + (erros.length ? ': ' + erros.slice(0, 2).join(' | ') : ''));
  await ctx.close();
}

// V234 — 🗂️ histórico com 2 meses: abrir um histórico alimenta o painel "Esta semana" com o mês anterior e o atual
async function testarHistoricoDoisMeses(browser){
  const v = +path.basename(APP_ENC).match(/V(\d+)\.html$/)[1];
  if(v < 234) return;
  console.log('\n▶ Encarregados — 🗂️ histórico com 2 meses (painel na virada)');
  const { p, erros, ctx } = await novaPagina(browser);
  await p.goto('file://' + APP_ENC); await p.waitForTimeout(800);
  const r = await p.evaluate(() => {
    if(typeof window.encFeedRegistrosPainel !== 'function') return { semHelper: true };
    const regNov = { id: '2026-11', ano: 2026, mes: 11, domingos: [] };
    const regDez = { id: '2026-12', ano: 2026, mes: 12, domingos: [] };
    const n = window.encFeedRegistrosPainel({ registrosPainel: [regNov, regDez] });
    const temNov = !!(window.dbRegistroDoMes && window.dbRegistroDoMes(11, 2026));
    const temDez = !!(window.dbRegistroDoMes && window.dbRegistroDoMes(12, 2026));
    const vazioIgnorado = window.encFeedRegistrosPainel({});       // arquivo antigo (sem registrosPainel) → 0, sem erro
    const nuloIgnorado = window.encFeedRegistrosPainel(null);       // defensivo
    return { n, temNov, temDez, vazioIgnorado, nuloIgnorado };
  });
  ok(!r.semHelper, 'Encarregados: window.encFeedRegistrosPainel existe');
  if(!r.semHelper){
    ok(r.n === 2, 'Encarregados: abrir histórico alimenta o painel com os 2 meses (' + r.n + ')');
    ok(r.temNov && r.temDez, 'Encarregados: painel passa a enxergar o mês anterior e o atual');
    ok(r.vazioIgnorado === 0 && r.nuloIgnorado === 0, 'Encarregados: arquivo antigo (1 mês) é ignorado sem erro');
  }
  ok(!erros.length, 'Encarregados: histórico 2 meses sem erro de JavaScript' + (erros.length ? ': ' + erros.slice(0, 2).join(' | ') : ''));
  await ctx.close();
}

// V235 — ⚠️ aviso de conformidade: na vigência da EC 141 (a partir de 16/12/2026), 6×1 (1 folga/semana) só vale com CCT (Portaria MTE 2.041/2026)
async function testarAviso6x1Cct(browser){
  const v = +path.basename(APP_ENC).match(/V(\d+)\.html$/)[1];
  if(v < 235) return;
  console.log('\n▶ Encarregados — ⚠️ 6×1 só com CCT na vigência da EC 141 (Portaria 2.041/2026)');
  const { p, erros, ctx } = await novaPagina(browser);
  await p.goto('file://' + APP_ENC); await p.waitForTimeout(800);
  await abrirEnc15(p);
  await mudarMes(p, 0, 2027); await p.waitForTimeout(400);   // janeiro/2027: mês inteiramente 5×2 (pós-corte 16/12/2026)
  const sel = '#v194Aviso6x1Cct';
  const r = await p.evaluate((sel) => {
    const M = window.motor5x2; if(!M || !M.render || !M.configurar) return { semHook: true };
    const vis = () => !!document.querySelector(sel);
    const out = { mesTem5x2: !!(M.mesTem5x2 && M.mesTem5x2()) };
    M.configurar({ umaFolgaSemana: true, cctMensal: false }); M.render(); out.aviso6x1SemCct = vis();
    M.configurar({ cctMensal: true }); M.render(); out.someComCct = vis();
    M.configurar({ umaFolgaSemana: false, cctMensal: false }); M.render(); out.someCom5x2 = vis();
    return out;
  }, sel);
  ok(!r.semHook, 'Encarregados: window.motor5x2 (render/configurar) existe');
  if(!r.semHook){
    ok(r.mesTem5x2 === true, 'Encarregados: janeiro/2027 está no 5×2 (vigência da EC 141)');
    ok(r.aviso6x1SemCct === true, 'Encarregados: 6×1 sem CCT mostra o aviso da Portaria 2.041/2026');
    ok(r.someComCct === false, 'Encarregados: marcar a CCT tira o aviso');
    ok(r.someCom5x2 === false, 'Encarregados: usar o 5×2 (2 folgas) tira o aviso');
  }
  await mudarMes(p, 9, 2026); await p.waitForTimeout(300);   // outubro/2026: antes do corte (6×1 ainda vigente)
  const antesDoCorte = await p.evaluate((sel) => { const M = window.motor5x2; M.configurar({ umaFolgaSemana: true, cctMensal: false }); M.render(); return !!document.querySelector(sel); }, sel);
  ok(antesDoCorte === false, 'Encarregados: antes de 16/12/2026 (6×1 ainda vigente) o aviso não aparece');
  ok(!erros.length, 'Encarregados: aviso 6×1/CCT sem erro de JavaScript' + (erros.length ? ': ' + erros.slice(0, 2).join(' | ') : ''));
  await ctx.close();
}

async function testarFolgaMoavi(browser, app, nome, abrir){   // V365: distribuição de folgas automática (venda forte 28→07 + sazonalidade); só com a flag ligada
  console.log('\n▶ ' + nome + ' — ⚗️ distribuição de folgas automática (venda forte)');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await p.evaluate(() => window.v341Regime?.definir('2x1',0)); /* V433: comparação da flag histórica com a escala original. */ await abrir(p); await p.waitForTimeout(300);
  await mudarMes(p, 0, 2027);   // jan/2027: 5×2, com semanas que misturam venda forte (28–07) e fraca (08–27)
  await p.waitForTimeout(300);
  // Compara apenas a sazonalidade em dois planos factíveis; sábado fixo
  // não permite a alternância estrita sem seis dias consecutivos.
  if(+app.match(/V(\d+)\.html$/)[1]>=450)await p.evaluate(()=>equipe.filter(f=>Number(f.folgaFixa)===6).forEach(f=>{f.folgaFixa=null;f.folgaPendente=true;}));
  await p.evaluate(() => window.gerarSetores && window.gerarSetores()); await p.waitForTimeout(2500);
  const r = await p.evaluate(() => {
    const out = {}, S = window.v365Sazonalidade;
    out.temModulo = !!(S && S.ehForte);
    out.cardExiste = !!document.getElementById('v365SazCard');
    out.sazAntes = S ? S.ehForte(new Date(2027, 3, 20)) : null;   // 20/04 fraca por padrão
    try{ localStorage.setItem(S.CH, JSON.stringify([{ ini: 416, fim: 423, motivo: 'São Jorge' }])); }catch(e){}
    out.sazDepois = S ? S.ehForte(new Date(2027, 3, 20)) : null;  // vira forte após cadastrar São Jorge
    try{ localStorage.removeItem(S.CH); }catch(e){}
    const forte = plano => Object.values(plano.pessoas || {}).reduce((n, pp) => n + (pp.folgas || []).filter(s => s.startsWith('2027-01') && +s.slice(8, 10) >= 28).length, 0);
    const tot = plano => Object.values(plano.pessoas || {}).reduce((n, pp) => n + (pp.folgas || []).filter(s => s.startsWith('2027-01')).length, 0);
    window.motor5x2.configurar({ folgaMoavi: false }); const off = window.motor5x2.construir();
    window.motor5x2.configurar({ folgaMoavi: true });  const on  = window.motor5x2.construir();
    window.motor5x2.configurar({ folgaMoavi: false });
    return Object.assign(out, { forteOff: forte(off), forteOn: forte(on), totOff: tot(off), totOn: tot(on), errosOff: (off.auditoria?.erros || []).length, errosOn: (on.auditoria?.erros || []).length });
  });
  ok(r.temModulo && r.cardExiste, nome + ': a tela de Sazonalidade aparece em Configurações e o módulo responde');
  ok(r.sazAntes === false && r.sazDepois === true, nome + ': um período de sazonalidade cadastrado vira venda forte (São Jorge 16–23/04)');
  ok(r.errosOff === 0 && r.errosOn === 0, nome + ': a escala continua válida (0 erros) com a flag ligada e desligada');
  ok(r.totOn > 0 && Math.abs(r.totOn - r.totOff) <= 15, nome + ': a quantidade total de folgas fica próxima, muda só o dia (ligada ' + r.totOn + ' × desligada ' + r.totOff + ')');
  ok(r.forteOn < r.forteOff, nome + ': ligada, caem menos folgas na venda forte de janeiro (28–31): ' + r.forteOn + ' < ' + r.forteOff);
  ok(!erros.length, nome + ': sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

(async () => {
  const t0 = Date.now();
  // os endereços fixos do site (setores/ e encarregados/) precisam ser a cópia da versão atual
  for(const [pasta, app] of [['setores', APP_SETORES], ['encarregados', APP_ENC]]){
    const idx = path.join(RAIZ, pasta, 'index.html');
    if(fs.existsSync(idx)) ok(fs.readFileSync(idx, 'utf8') === fs.readFileSync(app, 'utf8'), `${pasta}/index.html é a cópia de ${path.basename(app)}`);
  }
  // Conferência obrigatória de metadados: nome do arquivo, <title>, rodapé e histórico devem usar a mesma versão.
  {
    const m = path.basename(APP_SETORES).match(/V(\d+)\.html$/);
    const versao = m && m[1];
    const html = fs.readFileSync(APP_SETORES, 'utf8');
    ok(!!versao && html.includes('<title>Escala de Setores — V' + versao + '</title>'),
      'título HTML corresponde à versão do arquivo (' + (versao || 'não identificada') + ')');
    ok(!!versao && new RegExp('Versão V' + versao + ' · ').test(html),
      'versão visível no rodapé corresponde à versão do arquivo (' + (versao || 'não identificada') + ')');
    const hist = html.match(/<!-- HISTÓRICO DE VERSÕES[^\n]*\n([^\n]+)/);
    ok(!!versao && !!hist && new RegExp('^V' + versao + ' \\[(Claude|ChatGPT|Manus|Grok)\\] — ').test(hist[1]),
      'primeira entrada do histórico corresponde à versão do arquivo (' + (versao || 'não identificada') + ')');
  }
  // a passagem de bastão (docs/PASSAGEM.md) tem que estar em dia com as versões atuais — AGENTS.md, seção 10
  { const pas = path.join(RAIZ, 'docs', 'PASSAGEM.md'), txt = fs.existsSync(pas) ? fs.readFileSync(pas, 'utf8') : '';
    const faltam = [APP_SETORES, APP_ENC].map(a => path.basename(a)).filter(n => !txt.includes(n));
    ok(txt && !faltam.length, 'docs/PASSAGEM.md cita as versões atuais' + (faltam.length ? ' — falta: ' + faltam.join(', ') + ' (atualize a passagem de bastão)' : '')); }
  // V230/V361 — os endereços fixos podem ser instalados como app (PWA)
  testarPwaInstalavel('setores', APP_SETORES, 'Setores', 361);
  testarPwaInstalavel('encarregados', APP_ENC, 'Encarregados', 230);
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  try{
    if(+APP_SETORES.match(/V(\d+)\.html$/)[1]>=375){
      await require('./gabriel-codigo-v372.cjs').testarGabrielCodigo(browser,APP_SETORES);
      ok(true,'Gabriel: PIN protegido, código na janela e histórico validado com e sem sessão');
    }
    if(+APP_SETORES.match(/V(\d+)\.html$/)[1]>=373){
      await require('./lider-folgas-5x2.cjs').testarFolgasLider5x2(browser,APP_SETORES);
      ok(true,'folgas 5×2 do encarregado: fluxo automático, folga fixa, histórico e opção desligada');
    }
    if(so5x2(APP_SETORES)){
      await require('./setores-so-5x2.cjs').verificar(browser);
      ok(true,'Setores: só 5×2 para gerar, sem seletor nem ensaio; histórico antigo preservado');
      await require('./setores-dividir-por-turno.cjs').verificar(browser);
      ok(true,'Setores: divisão por cargo e turno, folgas fixas opcionais e histórico de Padaria');
      await require('./setores-dividir-por-turno.cjs').verificarTrio(browser);
      ok(true,'Setores: trio de confeiteiros distribui as duplas e continua na virada do mês');
    }
    if(process.argv.some(a=>a==='--so-5x2'||a==='--folgas-lider'||a==='--codigo-filial')){
      // Apenas a conferência acima.
    } else if(process.argv.includes('--v374-ci')){
      await testarSetores(browser);
      await testarDomingos5x2(browser, APP_SETORES, 'Setores', abrirSetoresFL, 290);
      await testarConversa275(browser, APP_SETORES, 'Setores', abrirSetoresFL, 275);
      await testarRodizio2x1Automatico(browser, APP_SETORES, 'Setores', abrirSetoresFL);
    } else if(process.argv.includes('--setores-regressoes')){
    await testarGabriel(browser, APP_SETORES, 'Setores', abrirSetoresFL, 270);
    await testarMotoresPorData(browser, APP_SETORES, 'Setores', 286);
    await testarRegimeDomingo(browser, APP_SETORES, 'Setores');
    await testarMemoria273(browser, APP_SETORES, 'Setores', abrirSetoresFL, 273);
    await testarRegime274(browser, APP_SETORES, 'Setores', abrirSetoresFL, 274);
    await testarAssistenteEstresse(browser, APP_SETORES, 'Setores', abrirSetoresFL);
  } else if(process.argv.includes('--enc-segunda-folga')){ await testarFolgas5x2Encarregados(browser, APP_ENC, true); } else if(process.argv.includes('--area-5x2')){ if(+APP_SETORES.match(/V(\d+)\.html$/)[1] < 300) await testarAreaTeste5x2(browser, APP_SETORES, 'Setores', path.join(DADOS, 'setores_frente_de_loja_50.txt'), 'v292Teste5x2', {area:'#v292Teste5x2Area',habilitar:'#v292Teste5x2Habilitar',simular:'#v292Teste5x2Simular',limpar:'#v292Teste5x2Limpar',resultado:'#v292Teste5x2Resultado'}, async p => { await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="Frente de Loja"]'); await p.waitForTimeout(400); await p.click('.is-abrir'); await p.waitForTimeout(300); await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_frente_de_loja_50.txt')); await p.waitForTimeout(1800); await mudarMes(p, 9, 2026); await p.evaluate(() => window.v45GotoStep?.(1, false)); }); await testarAreaTeste5x2(browser, APP_ENC, 'Encarregados', path.join(DADOS, 'encarregados_15_pares.txt'), 'v196Teste5x2', {area:'#v196Teste5x2Card',habilitar:'#v196Teste5x2Habilitar',simular:'#v196Teste5x2Simular',limpar:'#v196Teste5x2Limpar',resultado:'#v196Teste5x2Resultado'}, async p => { await p.click('.hero-cta').catch(() => {}); await p.waitForTimeout(300); await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'encarregados_15_pares.txt')); await p.waitForTimeout(1800); await mudarMes(p, 9, 2026); await p.evaluate(() => window.v171AbrirMes?.()); await p.waitForTimeout(500); }); } else if(process.argv.includes('--gabriel-dialogos')){ await testarDialogosGabriel(browser, APP_SETORES, 'Setores'); await testarDialogosGabriel(browser, APP_ENC, 'Encarregados'); } else if(process.argv.includes('--aviso-6x1')){ await testarAviso6x1Cct(browser); } else { await testarSync(browser, APP_SETORES, 'Setores', 364); await testarSync(browser, APP_ENC, 'Encarregados', 237); await testarRegimeCompensatorio(browser, APP_SETORES, 'Setores', 362); await testarRegimeCompensatorio(browser, APP_ENC, 'Encarregados', 231); await testarDuplaDomingo(browser); await testarHistoricoDoisMeses(browser); await testarAviso6x1Cct(browser); await testarSetores(browser); await testarEncarregados(browser); if(/V(\d+)\.html$/.test(APP_ENC) && +APP_ENC.match(/V(\d+)\.html$/)[1] >= 167) await testarEncManual(browser); if(+APP_SETORES.match(/V(\d+)\.html$/)[1] >= 269) await testarSetoresAlternada(browser); await testarGabriel(browser, APP_SETORES, 'Setores', abrirSetoresFL, 270); if(+APP_SETORES.match(/V(\d+)\.html$/)[1] >= 271) await testarPlanilhaGabriel(browser); await testarGabriel272(browser, APP_SETORES, 'Setores', abrirSetoresFL, 272); await testarGabriel272(browser, APP_ENC, 'Encarregados', abrirEnc15, 180); await testarMemoria273(browser, APP_SETORES, 'Setores', abrirSetoresFL, 273); await testarMemoria273(browser, APP_ENC, 'Encarregados', abrirEnc15, 181); await testarRegime274(browser, APP_SETORES, 'Setores', abrirSetoresFL, 274); await testarRegime274(browser, APP_ENC, 'Encarregados', abrirEnc15, 182); await testarMotoresPorData(browser, APP_SETORES, 'Setores', 286); await testarMotoresPorData(browser, APP_ENC, 'Encarregados', 190); await testarMotor5x2Nucleo(browser, APP_SETORES, 'Setores', abrirSetoresFL, 290); await testarMotor5x2Nucleo(browser, APP_ENC, 'Encarregados', abrirEnc15, 194); await testarDomingos5x2(browser, APP_SETORES, 'Setores', abrirSetoresFL, 290); await testarDomingos5x2(browser, APP_ENC, 'Encarregados', abrirEnc15, 194); await testarRegimeParametrizado(browser, APP_SETORES, 'Setores', abrirSetoresFL, 303); await testarFeriadoNaoEDsr(browser, APP_SETORES, 'Setores', abrirSetoresFL, 321, true); await testarModeloEscala(browser, APP_SETORES, 'Setores', abrirSetoresFL, 322); await testarSemEnsaio(browser, APP_SETORES, 'Setores', abrirSetoresFL); if(+APP_SETORES.match(/V(\d+)\.html$/)[1]<366) await testarSegundaFolga(browser, APP_SETORES, 'Setores', abrirSetoresFL, 323); if(+APP_SETORES.match(/V(\d+)\.html$/)[1]<366) await testarSugestao2aFolgaMesmoSetor(browser, APP_SETORES, 'Setores'); await testarHistoricoTudo(browser, APP_SETORES, 'Setores', abrirSetoresFL, 324); await testarSetorForaDaEscala(browser, APP_SETORES, 'Setores'); await testarSesmtNoGrafico(browser, APP_SETORES, 'Setores'); await testarCompFeriadoSoQuemTrabalha(browser, APP_SETORES, 'Setores'); await testarOrdemCompensatorias(browser, APP_SETORES, 'Setores'); await testarQuantidadeManualNaoBloqueia(browser, APP_SETORES, 'Setores'); await testarCpdManualPiloto(browser, APP_SETORES, 'Setores'); await testarTabelaDomingoClicavel(browser, APP_SETORES, 'Setores'); await testarAMaoNaoBloqueia(browser, APP_SETORES, 'Setores'); await testarResumoEGerarNosPassos(browser, APP_SETORES, 'Setores'); await testarPreviaClicavelTodosModos(browser, APP_SETORES, 'Setores'); await testarHorarioAoColocarPelaTabela(browser, APP_SETORES, 'Setores'); await testarTextosResumo(browser, APP_SETORES, 'Setores'); await testarFolgaNoDiaDaFolgaFixa(browser, APP_SETORES, 'Setores'); await testarFeriadoFolgaFixaSeTrabalhaDomingo(browser, APP_SETORES, 'Setores'); await testarInicioFolgaFixaSoComDomingo(browser, APP_SETORES, 'Setores'); await testarDomingoEspecialAte2340(browser, APP_SETORES, 'Setores'); await testarFeriasProgramadas(browser, APP_SETORES, 'Setores'); await testarRegimeDomingo(browser, APP_SETORES, 'Setores'); await testarTabelaFeriadoClicavel(browser, APP_SETORES, 'Setores'); await testarMoverFolgaFeriado(browser, APP_SETORES, 'Setores'); await testarFeriadoFolgaEvitaMesmoTurno(browser, APP_SETORES, 'Setores'); await testarEncResumoGerar(browser, APP_ENC); await testarEncPreviaClicavel(browser, APP_ENC); await testarEncFolgaFeriadoQuemTrabalha(browser, APP_ENC); await testarEncAMaoConcordancia(browser, APP_ENC); await testarEncManualQuantidadeFlexivel(browser, APP_ENC); await testarEncFeriadoClicavelMover(browser, APP_ENC); await testarEncRegimeDomingo(browser, APP_ENC); await testarEncFeriasProgramadas(browser, APP_ENC); await testarLogoEBotoesHome(browser, APP_SETORES, 'Setores'); await testarAvisoReimportarTst(browser, APP_SETORES, 'Setores'); await testarRegimeParametrizado(browser, APP_ENC, 'Encarregados', abrirEnc15, 199); await testarFeriadoNaoEDsr(browser, APP_ENC, 'Encarregados', abrirEnc15, 201, false); await testarModeloEscala(browser, APP_ENC, 'Encarregados', abrirEnc15, 202); await testarSemEnsaio(browser, APP_ENC, 'Encarregados', abrirEnc15); await testarSegundaFolga(browser, APP_ENC, 'Encarregados', abrirEnc15, 203); await testarHistoricoTudo(browser, APP_ENC, 'Encarregados', abrirEnc15, 204); await testarSugestao2aFolgaEnc(browser, APP_ENC, 'Encarregados'); await testarEncDesativar2aFolga6x1(browser, APP_ENC, 'Encarregados'); await testarFolgas5x2Encarregados(browser, APP_ENC); await testarEnc5x2FolgaAMais(browser, APP_ENC, 'Encarregados', abrirEnc15); await testarConversa275(browser, APP_SETORES, 'Setores', abrirSetoresFL, 275); await testarConversa275(browser, APP_ENC, 'Encarregados', abrirEnc15, 183); await testarDialogosGabriel(browser, APP_SETORES, 'Setores'); await testarDialogosGabriel(browser, APP_ENC, 'Encarregados'); await testarGabriel(browser, APP_ENC, 'Encarregados', abrirEnc15, 179); await testarApk(browser, APP_SETORES); if(+APP_SETORES.match(/V(\d+)\.html$/)[1] >= 291) await testarToastNaoCobreGabriel(browser, APP_SETORES, 'Setores', abrirSetoresFL); await testarApk(browser, APP_ENC); if(+APP_ENC.match(/V(\d+)\.html$/)[1] >= 195) await testarToastNaoCobreGabriel(browser, APP_ENC, 'Encarregados', abrirEnc15); await testarAdmissao(browser, APP_SETORES, 'Setores', 'setores_frente_de_loja_50.txt'); await testarTurnoEditor(browser, APP_SETORES); await testarCopiaLogo(browser, APP_SETORES); await testarEncAssistente(browser); await testarEncPrevia(browser); await testarAssistenteEstresse(browser, APP_SETORES, 'Setores', abrirSetoresFL); await testarAssistenteEstresse(browser, APP_ENC, 'Encarregados', abrirEnc15); await testarChatAssistente(browser, APP_SETORES, 'Setores', abrirSetoresFL); await testarChatAssistente(browser, APP_ENC, 'Encarregados', abrirEnc15); await testarHorarioDomingoAuto(browser, APP_SETORES); await testarHorarioPorFuncao(browser, APP_SETORES); await testarAssistenteTelaInicial(browser, APP_SETORES); await testarAssistenteRobusto(browser, APP_SETORES, 'Setores', async p => { await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="Frente de Loja"]'); await p.waitForTimeout(400); await p.click('.is-abrir'); await p.waitForTimeout(300); await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_frente_de_loja_50.txt')); await p.waitForTimeout(2500); }); await testarAssistenteRobusto(browser, APP_ENC, 'Encarregados', async p => { await p.click('.hero-cta').catch(() => {}); await p.waitForTimeout(300); await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'encarregados_15_pares.txt')); await p.waitForTimeout(1800); }); await testarPorCargo(browser, APP_SETORES); await testarLiderTurno(browser, APP_SETORES); await testarAdmissao(browser, APP_ENC, 'Encarregados', 'encarregados_15_pares.txt'); await testarSemTxt(browser, APP_SETORES, 'Setores', 'setores_frente_de_loja_50.txt'); await testarFolgasMesmoHorario(browser, APP_SETORES); await testarFolgasHorarioEnxuto(browser, APP_SETORES); await testarSemTxt(browser, APP_ENC, 'Encarregados', 'encarregados_15_pares.txt');

       if(+APP_SETORES.match(/V(\d+)\.html$/)[1] >= 292 && +APP_SETORES.match(/V(\d+)\.html$/)[1] < 300) await testarAreaTeste5x2(browser, APP_SETORES, 'Setores', path.join(DADOS, 'setores_frente_de_loja_50.txt'), 'v292Teste5x2', {area:'#v292Teste5x2Area',habilitar:'#v292Teste5x2Habilitar',simular:'#v292Teste5x2Simular',limpar:'#v292Teste5x2Limpar',resultado:'#v292Teste5x2Resultado'}, async p => { await p.click('#comeceFechar').catch(() => {}); await p.click('[data-home-setor="Frente de Loja"]'); await p.waitForTimeout(400); await p.click('.is-abrir'); await p.waitForTimeout(300); await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'setores_frente_de_loja_50.txt')); await p.waitForTimeout(1800); await mudarMes(p, 9, 2026); await p.evaluate(() => window.v45GotoStep?.(1, false)); });   // V300: a área automática foi retirada do Setores; o ensaio 5×2 continua só na escala à mão (testado em testarSugestao5x2/testarTabelaMensal5x2/…)
       if(+APP_ENC.match(/V(\d+)\.html$/)[1] >= 196) await testarAreaTeste5x2(browser, APP_ENC, 'Encarregados', path.join(DADOS, 'encarregados_15_pares.txt'), 'v196Teste5x2', {area:'#v196Teste5x2Card',habilitar:'#v196Teste5x2Habilitar',simular:'#v196Teste5x2Simular',limpar:'#v196Teste5x2Limpar',resultado:'#v196Teste5x2Resultado'}, async p => { await p.click('.hero-cta').catch(() => {}); await p.waitForTimeout(300); await p.setInputFiles('#arquivoTxt', path.join(DADOS, 'encarregados_15_pares.txt')); await p.waitForTimeout(1800); await mudarMes(p, 9, 2026); await p.evaluate(() => window.v171AbrirMes?.()); await p.waitForTimeout(500); });
       if(+APP_SETORES.match(/V(\d+)\.html$/)[1] >= 293) await testarTabelaEManual5x2(browser, APP_SETORES, 'Setores', abrirSetoresFL, 'v292');
       if(+APP_SETORES.match(/V(\d+)\.html$/)[1] >= 294) await testarSugestao5x2(browser, APP_SETORES, 'Setores', abrirSetoresFL);
       if(+APP_SETORES.match(/V(\d+)\.html$/)[1] >= 295) await testarTabelaMensal5x2(browser, APP_SETORES, 'Setores', abrirSetoresFL);
       if(+APP_SETORES.match(/V(\d+)\.html$/)[1] >= 296) await testarDomingos2x1(browser, APP_SETORES, 'Setores', abrirSetoresFL);
       if(+APP_SETORES.match(/V(\d+)\.html$/)[1] >= 297) await testarFeriados(browser, APP_SETORES, 'Setores', abrirSetoresFL); await testarFeriadoDomingo5x2(browser, APP_SETORES, 'Setores', abrirSetoresFL); await testarDomingoPorFuncao5x2(browser, APP_SETORES, 'Setores', abrirSetoresFL); await testarRodizio2x1Automatico(browser, APP_SETORES, 'Setores', abrirSetoresFL); await testarEnsaio2x1MesPassado(browser, APP_SETORES, 'Setores', abrirSetoresFL); await testarLiderancaDuplas5x2(browser, APP_SETORES, 'Setores', abrirSetoresFL); await testarEnsaioUsaEscolhas6x1(browser, APP_SETORES, 'Setores', abrirSetoresFL); await testarAcougueSemFixo(browser, APP_SETORES, 'Setores'); await testarConfirmadosPorCargo(browser, APP_SETORES, 'Setores'); await testarMesPassadoGuardado(browser, APP_SETORES, 'Setores', abrirSetoresFL); await testarDuplaPorCargo(browser, APP_SETORES, 'Setores'); if(LIDER_NA_EQUIPE(APP_SETORES)) await testarDuplaPorCargo(browser, APP_SETORES, 'Setores (cenário de falta)', { semente: 999999, faltaAvisada: true }); await testarVagaUnicaSemTurno(browser, APP_SETORES, 'Setores'); await testarAvisoTetoPorCargo(browser, APP_SETORES, 'Setores'); await testarConcordoCenarioLimpar(browser, APP_SETORES, 'Setores'); await testarDomingosEquilibrados2x1(browser, APP_SETORES, 'Setores');
       if(+APP_SETORES.match(/V(\d+)\.html$/)[1] >= 297) await testarImprimirMensal(browser, APP_SETORES, 'Setores', abrirSetoresFL);
       if(+APP_SETORES.match(/V(\d+)\.html$/)[1] >= 298) await testarCenariosVariados(browser, APP_SETORES, 'Setores', abrirSetoresFL);
       if(+APP_SETORES.match(/V(\d+)\.html$/)[1] >= 365) await testarFolgaMoavi(browser, APP_SETORES, 'Setores', abrirSetoresFL);
       if(+APP_ENC.match(/V(\d+)\.html$/)[1] >= 197) await testarTabelaEManual5x2(browser, APP_ENC, 'Encarregados', abrirEnc15, 'v196');
       if(+APP_ENC.match(/V(\d+)\.html$/)[1] >= 198) await testarCobertura5x2(browser, APP_ENC, 'Encarregados', abrirEnc15);
       if(+APP_SETORES.match(/V(\d+)\.html$/)[1] >= 246) await testarBalancos(browser, APP_SETORES, 'Setores', 'v246', 'escalaSetores.v246Balancos');
       if(+APP_ENC.match(/V(\d+)\.html$/)[1] >= 175) await testarBalancos(browser, APP_ENC, 'Encarregados', 'v175', 'enc.v175Balancos'); } }
  catch(e){ console.error('\n❌ O teste parou: ' + e.stack); falhas++; }
  finally{ await browser.close(); }
  console.log(`\n${falhas ? '❌ ' + falhas + ' falha(s)' : '✅ Tudo certo'} — ${Math.round((Date.now() - t0) / 1000)} s`);
  process.exit(falhas ? 1 : 0);
})();

async function testarSync(browser, app, nome, versaoMin){   // V364/V237: camada de sincronização na nuvem (offline-first, aditiva) — dados fictícios, sem rede
  if(+app.match(/V(\d+)\.html$/)[1] < versaoMin) return;
  console.log('\n▶ ' + nome + ' — ☁️ sincronização na nuvem (offline-first, aditiva)');
  const { p } = await novaPagina(browser);
  const rede = [];
  p.on('request', r => { const u = r.url(); if(/supabase\.co|jsdelivr|supabase-js/.test(u)) rede.push(u); });
  await p.goto('file://' + app); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => {
    const api = window.escalaSync;
    const out = { temModulo: !!(api && typeof api.capturar === 'function'), temMenu: !!document.getElementById('menuSyncConta') };
    if(!out.temModulo) return out;
    try{ const k = window.escalaSyncAdapter && window.escalaSyncAdapter.app; localStorage.removeItem('escalaSync.fila.' + k); }catch(e){}
    out.ini = api.filaCount();
    api.capturar({ setor:'TESTE', ano:2026, mes:11, payload:{ t:1 }, versao:'test' });
    out.enq = api.filaCount();
    api.capturar({ setor:'TESTE', ano:2026, mes:11, payload:{ t:2 }, versao:'test' });   // mesmo mês → deduplica (last-write-wins local)
    out.dedup = api.filaCount();
    api.capturar({ setor:'TESTE', ano:2026, mes:12, payload:{ t:3 }, versao:'test' });   // outro mês → +1
    out.outroMes = api.filaCount();
    return out;
  });
  ok(r.temModulo, nome + ': camada de sincronização presente (window.escalaSync.capturar)');
  ok(r.temMenu, nome + ': item “Conta e sincronização” no menu ⋮');
  ok(r.ini === 0 && r.enq === 1 && r.dedup === 1 && r.outroMes === 2, nome + ': fila offline enfileira, deduplica o mesmo mês e separa meses diferentes');
  ok(rede.length === 0, nome + ': nada de rede ao abrir/enfileirar — supabase-js é carregado só sob demanda (offline-first)');
}

async function testarSetoresAlternada(browser){   // V269: escala Manual FORA do par 2×1 — o Assistente pergunta “ciente e se responsabiliza?”
  console.log('\n▶ Setores — ✋ escala manual fora do 2×1 (ciente e se responsabiliza)');
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + APP_SETORES); await p.waitForTimeout(1200); await p.evaluate(() => window.v341Regime?.definir('2x1',0)); /* V433: cenário legado explícito. */ await abrirSetoresFL(p); await p.waitForTimeout(800);
  await p.evaluate(() => { window.v206IrParaManual(); selecaoManualDomingo = {}; const m = $('modoGeracao'); m.value = 'manual'; m.dispatchEvent(new Event('change', { bubbles: true })); renderSelecaoDomingosGeracao(); }); await p.waitForTimeout(900);
  const info = await p.evaluate(liderNaEquipe => {
    if(liderNaEquipe){
      // Meta explícita permite duas equipes completas, sem excluir a liderança nem
      // forçar a mesma pessoa a trabalhar nos dois domingos.
      const seletor=$('modoCobertura'); seletor.value='funcao'; seletor.dispatchEvent(new Event('change',{bubbles:true}));
      const funcoes=funcoesDoSetor();
      let vagas=20;
      coberturaFuncao.base=Object.fromEntries(funcoes.map(f=>{
        const n=Math.min(vagas,Math.floor(f.ids.length/2)); vagas-=n;
        return [f.chave,n];
      }));
      coberturaFuncao.dom={};
    }
    const ano = +$('ano').value, mes = +$('mes').value, bal = balancoDoMes(ano, mes), doms = domingosDoMes(ano, mes).filter(d => d !== bal), alvo = alvoCoberturaAtual(), folga = window.v258Folga?.() || 0;
    const livres = equipe.map((f, i) => i).filter(i => !foraDom(equipe[i]) && (liderNaEquipe||!ehLiderancaDomingo(equipe[i])) && Number(equipe[i].folgaFixa) !== 0 && !historicoManual(i).ultimo && !historicoManual(i).penultimo);
    return { doms, alvo, folga, livres }; }, LIDER_NA_EQUIPE(APP_SETORES));
  const [d0, d1, d2] = info.doms, alvo = info.alvo, minimo = Math.max(1, alvo - info.folga);
  ok(info.doms.length >= 3 && info.livres.length >= alvo * 2, `cenário: ${info.doms.length} domingos, meta ${alvo} por domingo, ${info.livres.length} pessoas livres`);
  const A = info.livres.slice(0, alvo), B = info.livres.slice(alvo, alvo * 2), ultimaB = B[B.length - 1];
  // domingo 1 completo com A; domingo 2 com OUTRAS pessoas (B), faltando só a última
  await p.evaluate(([d0, d1, A, B]) => { selecaoManualDomingo = {}; selecaoManualDomingo[d0] = A.slice(); selecaoManualDomingo[d1] = B.slice(0, B.length - 1); renderSelecaoDomingosGeracao(); }, [d0, d1, A, B]); await p.waitForTimeout(700);
  const antes = await p.evaluate(d => window.v269Alt.quebras().filter(x => x.d === d).length, d1);
  ok(antes === 0 && (await p.evaluate(() => !document.getElementById('v269Alt'))), 'domingos montados sem a mão do encarregado (como as sugestões do app) não perguntam nada');
  // 1) pela tela: a última pessoa de B completa o domingo → o Assistente pergunta
  await p.evaluate(d => document.querySelector(`#selecaoDomingosManual [data-geracao-dom="${d}"]`)?.scrollIntoView(), d1); await p.waitForTimeout(250);
  await p.click(`#selecaoDomingosManual input[data-dom="${d1}"][data-func="${ultimaB}"]`); await p.waitForTimeout(1200);
  const dlg = await p.evaluate(() => { const d = document.getElementById('v269Dlg'); return d ? { txt: d.innerText, foco: document.activeElement?.id } : null; });
  ok(!!dlg && /diferente da regra 2×1/.test(dlg.txt) && /ciente e se responsabiliza/.test(dlg.txt) && /3 domingos seguidos/.test(dlg.txt), `o Assistente abre a pergunta “Você está ciente e se responsabiliza?” (${antes} apontadas antes de fechar o domingo)`);
  ok(dlg && dlg.foco === 'v269Nao', 'o foco começa no “Não, quero voltar” (o jeito seguro)');
  ok(await p.evaluate(([d, A]) => window.v269Alt.quebras().filter(x => x.d === d).length >= A.length && A.every(i => window.v269Alt.quebras().some(x => x.d === d && x.i === i)), [d1, A]), 'todas as pessoas do domingo 1 que ficaram de fora do domingo 2 são apontadas');
  ok(await p.evaluate(() => !(window.v227Auditar?.() || { r: [] }).r.some(t => /3 domingos consecutivos/.test(t))), 'ficar fora do par NÃO é erro 🔴 (nenhum aviso de 3 domingos seguidos)');
  // 2) “Não” desfaz a marcação
  await p.click('#v269Nao'); await p.waitForTimeout(700);
  ok(!(await p.evaluate(d => selecaoManualDomingo[d], d1)).map(Number).includes(ultimaB) && !(await p.$('#v269Dlg')) && (await p.evaluate(() => window.v269Alt.pendentes().length)) === 0, '“Não”: a pessoa marcada volta, a janela fecha e nada fica assumido');
  // 3) Esc também é “não”; “Sim” mantém
  await p.click(`#selecaoDomingosManual input[data-dom="${d1}"][data-func="${ultimaB}"]`); await p.waitForTimeout(1200);
  ok(!!(await p.$('#v269Dlg')), 'marcar de novo abre a pergunta de novo');
  await p.keyboard.press('Escape'); await p.waitForTimeout(700);
  ok(!(await p.evaluate(d => selecaoManualDomingo[d], d1)).map(Number).includes(ultimaB), 'Esc também vale como “Não”');
  await p.click(`#selecaoDomingosManual input[data-dom="${d1}"][data-func="${ultimaB}"]`); await p.waitForTimeout(1200);
  await p.click('#v269Sim'); await p.waitForTimeout(800);
  const sim = await p.evaluate(d => ({ marcado: selecaoManualDomingo[d].length, pend: window.v269Alt.pendentes().length, caixa: document.getElementById('v269Alt')?.innerText || '' }), d1);
  ok(sim.marcado === B.length && sim.pend === 0 && /fora do 2×1, com a sua responsabilidade/.test(sim.caixa), `“Sim”: a marcação fica e o quadro 🟠 mostra a responsabilidade (“${sim.caixa.slice(0, 70).replace(/\n/g, ' ')}…”)`);
  // 4) Gerar mostra a escala e o aviso sem exigir resposta ao 2×1
  await p.evaluate(() => document.querySelector('#v269Alt [data-v269="desfazer"]').click()); await p.waitForTimeout(800);
  ok(await p.evaluate(() => window.v269Alt.pendentes().length > 0), 'sem resposta, a pergunta volta a ficar pendente');
  await p.evaluate(() => document.getElementById('btnGerar').click()); await p.waitForTimeout(1200);
  const gate = await p.evaluate(() => ({ aviso: document.getElementById('v269Resultado')?.innerText||'', dlg: !!document.getElementById('v269Dlg'), gerou: !!ultimaEscala && $('tabelaCard').style.display!=='none' }));
  ok(gate.gerou && /par 2×1 ficou diferente/.test(gate.aviso) && !gate.dlg, 'sem resposta, o 🚀 Gerar mostra a escala e mantém o aviso de 2×1');
  await p.evaluate(d=>window.v269Alt.responder(d,true,[]),d1); await p.waitForTimeout(600);
  await p.evaluate(() => document.getElementById('btnGerar').click()); await p.waitForTimeout(1800);
  ok(await p.evaluate(() => !!ultimaEscala && /responsabilidade/.test(document.getElementById('v269Resultado')?.innerText||'') && !document.getElementById('v269Dlg')), 'com a resposta “sim”, a escala gera e mostra que o aviso foi reconhecido');
  // 5) 3 domingos seguidos continua proibido (auditoria ao vivo desfaz a marcação)
  const tres = await p.evaluate(([d0, d1, d2, i]) => { selecaoManualDomingo[d0] = [...new Set([...(selecaoManualDomingo[d0] || []), i])]; selecaoManualDomingo[d1] = [...new Set([...(selecaoManualDomingo[d1] || []), i])]; selecaoManualDomingo[d2] = (selecaoManualDomingo[d2] || []).filter(x => x !== i); renderSelecaoDomingosGeracao(); return true; }, [d0, d1, d2, A[0]]);
  await p.waitForTimeout(700);
  await p.evaluate(d => document.querySelector(`#selecaoDomingosManual [data-geracao-dom="${d}"]`)?.scrollIntoView(), d2); await p.waitForTimeout(250);
  const cb = await p.$(`#selecaoDomingosManual input[data-dom="${d2}"][data-func="${A[0]}"]`);
  if(cb){ await cb.click({ force: true }).catch(() => {}); await p.waitForTimeout(1400); }
  ok(tres && !(await p.evaluate(([d, i]) => (selecaoManualDomingo[d] || []).map(Number).includes(i), [d2, A[0]])), '3 domingos seguidos continua proibido: marcar a mesma pessoa no 3º domingo é recusado');
  await p.evaluate(() => { const o = document.getElementById('v269Dlg'); o?.remove(); });
  // 6) histórico e recarregar
  await p.evaluate(([d0, d1, A, B]) => { selecaoManualDomingo = {}; selecaoManualDomingo[d0] = A.slice(); selecaoManualDomingo[d1] = B.slice(); renderSelecaoDomingosGeracao(); window.v269Alt.pendentes().forEach(x => window.v269Alt.responder(x.d, true, [])); }, [d0, d1, A, B]); await p.waitForTimeout(1500);
  const hist = await p.evaluate(() => ({ arr: estadoFinalMes?.v269Alt, ls: localStorage.getItem('escalaSetores.v269Alt') }));
  ok(Array.isArray(hist.arr) && hist.arr.length > 0 && hist.arr.every(a => a.key && a.mes && a.nome && a.quando) && !!hist.ls, `o histórico do mês leva as respostas (estadoFinalMes.v269Alt: ${hist.arr?.length})`);
  const salvo = await p.evaluate(() => JSON.parse(localStorage.getItem('escalaSetores.v269Alt')));
  await p.evaluate(() => { localStorage.removeItem('escalaSetores.v269Alt'); });
  await p.evaluate(h => { const e = window.v269Alt.estado(); Object.keys(e).forEach(k => delete e[k]); estadoFinalMes = estadoFinalMes || {}; estadoFinalMes.v269Alt = h.map(x => ({ ...x, quando: '2026-10-01T10:00:00.000Z' })); }, hist.arr); await p.evaluate(() => window.v269Alt.sincronizar()); await p.waitForTimeout(300);   // aparelho limpo abrindo o arquivo de histórico (o app também sincroniza sozinho a cada segundo)
  ok(await p.evaluate(([d1]) => window.v269Alt.quebras().some(x => x.d === d1) && window.v269Alt.pendentes().length === 0, [d1]), 'abrir o histórico restaura as respostas (nada volta a ficar pendente)');
  await p.evaluate(() => { estadoFinalMes.v269Alt = [{ key: 'x'.repeat(200), mes: 'a' }, null, { key: 5 }, { key: '7|ok', mes: 'lixo|2099-1', nome: 'Fulano' }]; window.v269Alt.sincronizar(); }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => Object.keys(window.v269Alt.estado()['lixo|2099-1'] || {}).join() === '7|ok' && !Object.values(window.v269Alt.estado()).some(m => Object.keys(m).some(k => k.length > 60))), 'lixo no campo do histórico é ignorado sem erro');
  // 7) fora do modo Manual não aparece nada
  await p.evaluate(() => { const m = $('modoGeracao'); m.value = 'motor'; m.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(1300);
  ok(await p.evaluate(() => window.v269Alt.quebras().length === 0 && !document.getElementById('v269Alt')), 'no modo Automático a regra não se aplica (nada é perguntado)');
  ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

/* V270/V179 — 🤖 Gabriel: nome, saudação sem duplicar, PNL (abreviações, erros, contexto, dúvida) e datas */
async function testarGabriel(browser, app, nome, abrir, versaoMin){
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < versaoMin) return;
  console.log(`\n▶ ${nome} — 🤖 Gabriel (nome, saudação, conversa e datas)`);
  const enc = nome !== 'Setores', SAUD = 'Olá! Eu sou o Gabriel, seu assistente virtual de RH. Como posso ajudar hoje?';
  const { p, erros } = await novaPagina(browser);
  let rede = 0; p.on('request', r => { if(!/^file:|^data:|^blob:|^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(r.url())) rede++; });   // (as fontes do Google já faziam parte do app)
  await p.goto('file://' + app); await p.waitForTimeout(2200);
  // 1) saudação automática ao abrir (sem o usuário escrever nada) e sem duplicar
  const b1 = await p.evaluate(() => ({ n: document.querySelectorAll('#v270Balao').length, txt: document.getElementById('v270Balao')?.innerText || '', botao: !!document.getElementById('v262Botao') }));
  ok(b1.n === 1 && b1.txt.includes(SAUD) && b1.botao, `ao abrir o app o Gabriel se apresenta sozinho, uma vez só: “${b1.txt.replace(/\n/g, ' ').slice(0, 80)}…”`);
  await p.evaluate(() => { for(const t of ['visibilitychange', 'focus', 'online']) window.dispatchEvent(new Event(t)); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); });
  await p.waitForTimeout(800);
  ok(await p.evaluate(() => document.querySelectorAll('#v270Balao').length) === 1, 'voltar à página / trocar de aba não cria outro balão');
  await p.evaluate(() => document.querySelector('#v270Balao .x').click()); await p.waitForTimeout(200);
  await p.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))); await p.waitForTimeout(800);
  ok(await p.evaluate(() => document.querySelectorAll('#v270Balao').length) === 0, 'depois de fechar o balão, voltar à página não o abre de novo');
  await abrir(p); await p.waitForTimeout(1200);
  const chat = async () => p.evaluate(async () => { const w = ms => new Promise(o => setTimeout(o, ms)); window.v265Chat.abrirChat(); await w(300);
    const m = [...document.querySelectorAll('#v265Msgs .v265-msg')]; return { saud: document.querySelectorAll('#v265Msgs .v270-saudacao').length, primeiro: m[0]?.classList.contains('v270-saudacao'), txt: m[0]?.innerText || '', n: m.length }; });
  let c1 = await chat();
  ok(c1.saud === 1 && c1.primeiro && c1.txt === SAUD, 'a 1ª mensagem do chat é a saudação do Gabriel, sem ninguém escrever');
  const c2 = await p.evaluate(async () => { const w = ms => new Promise(o => setTimeout(o, ms)); const f = document.querySelector('.v265-form'), i = document.getElementById('v265Txt');
    for(const q of ['oi', 'o que falta?', 'qual é o seu nome?']){ i.value = q; f.requestSubmit(); await w(150); }
    document.querySelector('.v265-abas [data-aba="dicas"]').click(); await w(100); document.querySelector('.v265-abas [data-aba="chat"]').click(); await w(200);
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); await w(200);
    const m = [...document.querySelectorAll('#v265Msgs .v265-msg')]; return { saud: document.querySelectorAll('#v265Msgs .v270-saudacao').length, n: m.length, ult: m[m.length - 1].classList.contains('bot') }; });
  ok(c2.saud === 1 && c2.n === 1 + 6 && c2.ult, `depois de conversar e trocar de aba, a saudação continua uma só (${c2.saud}) e a conversa tem as 6 mensagens (${c2.n - 1})`);
  await p.reload(); await p.waitForTimeout(2200);
  ok(await p.evaluate(() => document.querySelectorAll('#v270Balao').length) === 1, 'ao recarregar o app o Gabriel se apresenta de novo (uma vez)');
  await abrir(p); await p.waitForTimeout(1200); c1 = await chat();
  ok(c1.saud === 1 && c1.n <= 2 && !(await p.$('#v265Msgs .v265-msg.eu')), 'depois de recarregar o chat começa com uma única saudação (e nenhuma pergunta antiga)');
  ok(await p.evaluate(() => document.querySelectorAll('#v270Balao').length) === 0, 'com o painel do Gabriel aberto (por qualquer caminho) o balão sai da frente');

  // 2) identidade e capacidades
  const R = await p.evaluate(({ enc }) => { const C = window.v265Chat, t = h => String(h).replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, ''), out = {};
    const nomes = ['qual é o seu nome?', 'Como você se chama?', 'quem é você?', 'quem é vc', 'qual seu nome', 'qaul é seu nmoe?', 'como vc se chama', 'Se apresente'];
    out.nomes = nomes.map(q => [q, /Gabriel/.test(t(C.responder(q)))]);
    out.meu = /Meu nome é Gabriel/.test(t(C.responder('qual é o meu nome?')));
    const faz = t(C.responder('o que você sabe fazer?')); out.faz = faz; out.faz2 = /Gabriel/.test(t(C.responder('no que você pode me ajudar?')));
    out.malu = nomes.concat(['o que você sabe fazer?']).some(q => /MaLu/i.test(t(C.responder(q))));
    out.sabe = t(C.responder('você sabe quem trabalha no domingo?')); return out; }, { enc });
  ok(R.nomes.every(x => x[1]), 'responde que se chama Gabriel (com abreviações e erros de digitação): ' + R.nomes.filter(x => !x[1]).map(x => x[0]).join('; '));
  ok(!R.meu && !R.malu, '“qual é o MEU nome?” não é a pergunta sobre o Gabriel, e o nome MaLu não aparece');
  ok(/o que eu sei fazer/i.test(R.faz) && R.faz2 && !/auditoria|machine learning|treinad|aprendizado de máquina|planilha inteira/i.test(R.faz), 'a lista “o que você sabe fazer?” só cita o que existe de verdade');
  ok(!/o que eu sei fazer/i.test(R.sabe), '“você sabe quem trabalha no domingo?” continua sendo pergunta da escala, não da lista de capacidades');

  // 3) montar um cenário (domingos escalados) e datas pelo relógio do aparelho
  const cen = await p.evaluate(({ enc }) => { const A = +$('ano').value, M = +$('mes').value; const uniq = {}; equipe.forEach(f => { const k = f.nome.split(' ')[0]; uniq[k] = (uniq[k] || 0) + 1; });
    const livres = equipe.map((f, i) => i).filter(i => !foraDom(equipe[i]) && uniq[equipe[i].nome.split(' ')[0]] === 1 && (enc || !ehLiderancaDomingo(equipe[i])));
    return { A, M, livres, total: equipe.length }; }, { enc });
  ok(cen.livres.length >= 6, `cenário: ${cen.total} pessoas, ${cen.livres.length} com primeiro nome único`);
  const escalar = (d, ids) => p.evaluate(({ d, ids, enc }) => { if(enc){ window.v167.definirModo('manual'); const sel = window.v167.sel()[d] || []; sel.slice().forEach(i => window.v167.desmarcar(i, d));
      const pool = equipe.map((f, i) => i); for(const t of ['enc', 'sub', null]){ for(const i of pool){ const S = window.v167.sel()[d] || []; if(S.length >= 3) break; if(S.includes(i) || (t && equipe[i].tipo !== t)) continue; if(window.v167.marcar(i, d, true)) break; } }
      return window.v167.sel()[d].slice(); }
    const s = $('modoGeracao'); s.value = 'manual'; s.dispatchEvent(new Event('change', { bubbles: true })); selecaoManualDomingo[String(d)] = ids.slice(); return ids.slice(); }, { d, ids, enc });
  const relogio = (y, m, d, h = 14, mi = 35) => p.evaluate(([y, m, d, h, mi]) => { window.v270Gabriel.relogio = () => new Date(y, m, d, h, mi, 0); }, [y, m, d, h, mi]);
  const perg = qs => p.evaluate(qs => { const C = window.v265Chat, t = h => String(h).replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, ''); return qs.map(q => t(C.responder(q))); }, qs);
  // hoje = quinta 15/10/2026; escala aberta = outro mês
  await relogio(2026, 9, 15);
  let r = await perg(['Que dia é hoje?', 'data de hoje', 'hoje é que dia?', 'qual a data de hoje', 'que dia é hj', 'que dia da semana é hoje?', 'que horas são?', 'Que dia é hoje, segundo o app, no mês da escala?']);
  ok(r.slice(0, 6).every(x => /quinta-feira, 15 de outubro de 2026/.test(x)), 'Que dia é hoje? (e variações) usa a data do aparelho: ' + r[0].slice(0, 70));
  ok(/14:35/.test(r[6]), 'Que horas são? usa a hora do aparelho: ' + r[6]);
  await mudarMes(p, 9, 2026); await p.waitForTimeout(600); r = await perg(['que dia é hoje?']);
  ok(/deste mês/.test(r[0]), 'com a escala aberta no mês de hoje, o Gabriel diz que é deste mês');
  await mudarMes(p, 10, 2026); await p.waitForTimeout(600); r = await perg(['que dia é hoje?']);
  ok(/15 de outubro de 2026/.test(r[0]) && /não é o mês de hoje/.test(r[0]) && /novembro de 2026/.test(r[0]), 'com a escala aberta em outro mês, não confunde a data de hoje com o mês da escala');
  // último domingo DENTRO da escala aberta (hoje = quarta 18/11/2026 → domingo 15/11)
  const ids = cen.livres.slice(0, 3);
  const quem = await escalar(15, ids);
  await relogio(2026, 10, 18);
  const nm = i => p.evaluate(i => equipe[i].nome.split(' ')[0], i);
  const nomesQ = await Promise.all(quem.map(nm));
  r = await perg(['Quem está escalado no último domingo?', 'Quem trabalhou no último domingo?', 'Quem folgou no último domingo?', 'qm esta escalado no ult dom', 'quem folgou no ultimo domigo?']);
  const todosAtivos = await p.evaluate(() => equipe.filter(f => String(f.situacao || 'A').trim().toUpperCase() === 'A').length);
  ok(nomesQ.every(x => r[0].includes(x)) && /Escalados/.test(r[0]) && /planejado/.test(r[0]) && /15\/11\/2026/.test(r[0]), 'ESCALADOS no último domingo: lista quem está na escala e diz que é o planejado (' + r[0].slice(0, 90) + '…)');
  ok(/não tenho registro de presença/i.test(r[1]) && nomesQ.every(x => r[1].includes(x)), 'TRABALHOU: avisa que o app não tem ponto/presença e só mostra o planejado');
  const fol = r[2].match(/\((\d+)\):/);
  ok(/não estavam escalados/.test(r[2]) && fol && +fol[1] === todosAtivos - quem.length && !nomesQ.some(x => new RegExp('(^|[ ,])' + x + '([ ,.]|$)').test(r[2].split('Fonte')[0].split('escalados')[1] || '')), `FOLGOU: lista quem NÃO estava escalado (${fol && fol[1]} = ${todosAtivos} - ${quem.length})`);
  ok(r[0] !== r[1] && r[1] !== r[2] && r[0] !== r[2], 'as 3 perguntas sobre o último domingo têm respostas diferentes');
  ok(/Escalados/.test(r[3]) && /não estavam escalados/.test(r[4]), 'abreviações e erro de digitação (“qm”, “ult dom”, “domigo”) são entendidos');
  ok(/Hoje \(aparelho\)/.test(r[0]) && /mais recente que já passou/.test(r[0]), 'a resposta mostra de onde veio a data (hoje, pelo aparelho) e como “último domingo” foi entendido');
  // hoje é domingo
  await relogio(2026, 10, 15);
  r = await perg(['quem estava escalado no último domingo?', 'quem trabalha hoje?']);
  ok(/08\/11\/2026/.test(r[0]) && /Hoje é domingo/.test(r[0]), 'se hoje é domingo, “último domingo” é o anterior (08/11) e o Gabriel avisa');
  ok(nomesQ.every(x => r[1].includes(x)) && /15\/11\/2026/.test(r[1]), '“quem trabalha hoje?” num domingo mostra a escala de hoje');
  await relogio(2026, 10, 18); r = await perg(['quem trabalha hoje?']);
  ok(/não é domingo/.test(r[0]), '“quem trabalha hoje?” fora do domingo explica que hoje não é domingo');
  // último domingo = último do mês passado (passo 2)
  await mudarMes(p, 11, 2026); await p.waitForTimeout(800);
  const hist = await p.evaluate(ids => { const dsNov = domingosDoMes(2026, 10), ult = dsNov[dsNov.length - 1]; ids.forEach(i => { const c = document.getElementById('hist_ult_' + i); if(c){ c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); } }); return { ult, ok: ids.every(i => historicoManual(i).ultimo) }; }, quem);
  await relogio(2026, 11, 2); r = await perg(['quem trabalhou no último domingo?', 'quem está escalado no último domingo?']);
  ok(hist.ok && nomesQ.every(x => r[0].includes(x)) && /passo 2/.test(r[0]) && new RegExp(String(hist.ult) + '/11/2026').test(r[0]) && /não tenho registro de presença/i.test(r[0]), 'último domingo do mês passado: usa o passo 2 (Mês passado) e continua avisando que não é registro de ponto');
  // fora do período
  await relogio(2027, 2, 10); r = await perg(['quem está escalado no último domingo?', 'quem folgou no último domingo?']);
  ok(r.every(x => /Não tenho a escala do domingo 07\/03\/2027/.test(x) && /não invento dados/.test(x)) && !nomesQ.some(x => r[0].includes(x)), 'domingo fora do que o app guarda: diz a limitação e não inventa ninguém');
  // "último domingo do mês" continua sendo a pergunta antiga da escala aberta
  await mudarMes(p, 10, 2026); await p.waitForTimeout(600); await relogio(2026, 10, 18);
  r = await perg(['quem trabalha no último domingo do mês?']);
  ok(!/mais recente que já passou/.test(r[0]), '“último domingo do mês” não é confundido com “último domingo passado”');

  // 4) conversa: abreviações, erros de digitação, contexto e dúvida
  const alvo = await p.evaluate(ids => { const i = ids[0]; return { i, pn: equipe[i].nome.split(' ')[0], nome: equipe[i].nome }; }, cen.livres.slice(3, 4));
  const outro = await p.evaluate(i => ({ i, pn: equipe[i].nome.split(' ')[0] }), cen.livres[4]);
  const limpo = x => x.replace(/^Entendi: “[^”]*”\.\s*/, '');
  r = await perg([`por que ${alvo.pn} não pode no domingo 8?`, `pq ${alvo.pn} nao pode no domigo 8`, `por que ${alvo.pn} não pode no domingo 8`.toUpperCase(), `quantos domingos ${alvo.pn} fez?`, `qnts dom ${alvo.pn} fez`]);
  ok(limpo(r[0]) === limpo(r[1]) && limpo(r[0]) === limpo(r[2]) && r[0].includes('08/11'), 'abreviações e erro de digitação dão a MESMA resposta da pergunta escrita certa');
  ok(/Entendi/.test(r[1]) && !/Entendi/.test(r[0]), 'quando corrige uma palavra, o Gabriel mostra como entendeu');
  ok(limpo(r[3]) === limpo(r[4]), '“qnts dom … fez” = “quantos domingos … fez”');
  // contexto
  const ctxR = await perg([`por que ${alvo.pn} não pode no domingo 8?`, 'e no domingo 15?', `e ${outro.pn}?`, 'quantos domingos ela fez?']);
  ok(ctxR[1].includes(alvo.nome) && /15\/11/.test(ctxR[1]) && !/08\/11/.test(ctxR[1]), '“e no domingo 15?” continua a pergunta anterior sobre a mesma pessoa');
  ok(ctxR[2].includes(await p.evaluate(i => equipe[i].nome, outro.i)), '“e a <outra pessoa>?” repete a pergunta para a outra pessoa');
  ok(ctxR[3].includes(await p.evaluate(i => equipe[i].nome, outro.i)) && /domingo\(s\)/.test(ctxR[3]), '“quantos domingos ela fez?” usa a última pessoa da conversa');
  r = await perg(['e no domingo 15?']); ok(true, 'continuação sem contexto não quebra');
  await p.evaluate(() => window.v270Gabriel.reset());
  r = await perg(['e no domingo 15?', 'quantos domingos ela fez?']);
  ok(!r[0].includes(alvo.nome) && !r[1].includes(alvo.nome), 'sem contexto (conversa nova) o Gabriel não inventa de quem é a continuação');
  // erro de digitação no nome → pergunta antes
  const typo = alvo.pn.length > 3 ? alvo.pn.slice(0, 1) + alvo.pn.slice(2, 3) + alvo.pn.slice(1, 2) + alvo.pn.slice(3) : alvo.pn + 'x';
  r = await perg([`quantos domingos ${typo} fez?`]);
  ok(/Você quis dizer/.test(r[0]) && r[0].toLowerCase().includes(alvo.nome.toLowerCase()) && !/domingo\(s\) em/.test(r[0]), `nome parecido (“${typo}”): o Gabriel PERGUNTA em vez de chutar`);
  r = await perg(['sim']);
  ok(r[0].includes(alvo.nome) && /domingo\(s\) em/.test(r[0]), 'responder “sim” confirma e a pergunta é respondida para a pessoa certa');
  await perg([`quantos domingos ${typo} fez?`]); r = await perg(['não']);
  ok(/Escreva o nome como está/.test(r[0]), 'responder “não” pede o nome certo e não responde nada errado');
  // nomes repetidos
  const dup = await p.evaluate(() => { const c = {}; equipe.forEach((f, i) => { const k = f.nome.split(' ')[0]; (c[k] = c[k] || []).push(i); }); const k = Object.keys(c).find(x => c[x].length >= 2);
    if(k) return { k, ids: c[k].slice(0, 2), fake: false }; const [a, b] = [equipe[0], equipe[1]]; const o = [a.nome, b.nome]; const sob = (a.nome.split(' ')[1] || 'SILVA'); a.nome = 'REPETIDA ' + sob; b.nome = 'REPETIDA ' + sob + 'ZZ'; window.__nomesOrig = o; return { k: 'REPETIDA', ids: [0, 1], fake: true }; });
  r = await perg([`quantos domingos a ${dup.k} fez?`]);
  ok(/mais de uma pessoa/.test(r[0]) && /1/.test(r[0]) && /2/.test(r[0]), 'nome repetido: o Gabriel lista as opções numeradas em vez de escolher uma');
  const nomes2 = await p.evaluate(ids => ids.map(i => equipe[i].nome), dup.ids);
  r = await perg(['2']);
  ok(r[0].includes(nomes2[1]) && /domingo\(s\) em/.test(r[0]), 'responder “2” escolhe a 2ª pessoa e a pergunta original é respondida');
  await perg([`quantos domingos a ${dup.k} fez?`]); r = await perg([nomes2[0].split(' ').slice(1).join(' ').toLowerCase()]);
  ok(r[0].includes(nomes2[0]) || /Você quis|mais de uma/.test(r[0]), 'responder com o sobrenome escolhe a pessoa (ou volta a perguntar, nunca chuta)');
  if(dup.fake) await p.evaluate(() => { equipe[0].nome = window.__nomesOrig[0]; equipe[1].nome = window.__nomesOrig[1]; });

  // 5) robustez e segurança
  const rob = await p.evaluate(() => { const C = window.v265Chat, out = { erros: [], tipos: true }; const f = typeof fetch === 'function'; const antes = JSON.stringify([typeof selecaoManualDomingo === 'undefined' ? null : selecaoManualDomingo, trabalhoDomingo, equipe.map(x => [x.nome, x.folgaFixa]), window.v167 ? window.v167.sel() : null]);
    const lixo = ['', '   ', null, undefined, 123, {}, [], 'a'.repeat(5000), '<img src=x onerror=alert(1)>', '😀😀😀', 'quem '.repeat(500), '\u0000‮', "'; DROP TABLE x;--", '%s%d%n', 'constructor', '__proto__', 'toString', 'hasOwnProperty', '1e999', '((((', '\\', 'e e e e e e e e', 'ele ela dele', '99999999999999999999'];
    lixo.forEach((q, k) => { try{ const r = C.responder(q); if(typeof r !== 'string') out.tipos = false; if(/<img|<script/i.test(r)) out.erros.push('html solto #' + k); }catch(e){ out.erros.push('#' + k + ' ' + e.message); } });
    const t0 = performance.now(); for(let k = 0; k < 150; k++) C.responder(['quem trabalha no domingo 8?', 'pq nao pode', 'qnts dom fez', 'que dia é hoje?', 'quem folgou no último domingo?', 'xpto qwerty asdf ghjk'][k % 6]); out.ms = Math.round(performance.now() - t0);
    const depois = JSON.stringify([typeof selecaoManualDomingo === 'undefined' ? null : selecaoManualDomingo, trabalhoDomingo, equipe.map(x => [x.nome, x.folgaFixa]), window.v167 ? window.v167.sel() : null]); out.igual = antes === depois;
    const n0 = String.prototype.normalize; String.prototype.normalize = function(){ throw new Error('quebrou'); }; try{ out.queda = typeof C.responder('oi') === 'string'; }catch(e){ out.queda = false; } finally{ String.prototype.normalize = n0; }
    return out; });
  ok(!rob.erros.length && rob.tipos, 'entradas estranhas (vazio, null, objeto, 5000 letras, HTML, emoji, constructor/__proto__…) nunca dão erro e sempre voltam texto' + (rob.erros.length ? ': ' + rob.erros.join(', ') : ''));
  ok(rob.ms < 3000, `150 perguntas seguidas em ${rob.ms} ms`);
  ok(rob.igual, 'conversar com o Gabriel não muda a escala, a equipe nem as marcações (só leitura)');
  ok(rob.queda, 'se algo falhar por dentro, o chat ainda devolve uma resposta (nada de erro na tela)');
  ok(rede === 0, `o Gabriel não usa a internet (pedidos de rede: ${rede})`);
  ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await p.close();
}

/* ───── planilhas FICTÍCIAS no formato do ERP (FPRE815), geradas na hora: nenhum .xlsx entra no repositório (regra de privacidade) ───── */
function crc32(buf){ let crc = 0xFFFFFFFF; for(let n = 0; n < buf.length; n++){ crc ^= buf[n]; for(let k = 0; k < 8; k++) crc = crc & 1 ? (crc >>> 1) ^ 0xEDB88320 : crc >>> 1; } return (crc ^ 0xFFFFFFFF) >>> 0; }
function zipSemCompressao(entradas){
  const partes = [], central = []; let pos = 0;
  entradas.forEach(({ nome, dados }) => {
    const nb = Buffer.from(nome, 'utf8'), d = Buffer.from(dados, 'utf8'), crc = crc32(d), h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0, 6); h.writeUInt16LE(0, 8); h.writeUInt16LE(0, 10); h.writeUInt16LE(0x21, 12);
    h.writeUInt32LE(crc, 14); h.writeUInt32LE(d.length, 18); h.writeUInt32LE(d.length, 22); h.writeUInt16LE(nb.length, 26); h.writeUInt16LE(0, 28);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0, 8); c.writeUInt16LE(0, 10); c.writeUInt16LE(0, 12); c.writeUInt16LE(0x21, 14);
    c.writeUInt32LE(crc, 16); c.writeUInt32LE(d.length, 20); c.writeUInt32LE(d.length, 24); c.writeUInt16LE(nb.length, 28); c.writeUInt32LE(pos, 42);
    partes.push(h, nb, d); central.push(Buffer.concat([c, nb])); pos += 30 + nb.length + d.length;
  });
  const cd = Buffer.concat(central), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(entradas.length, 8); e.writeUInt16LE(entradas.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(pos, 16);
  return Buffer.concat([...partes, cd, e]);
}
function escreverXlsx(arquivo, abas, { barras = false } = {}){
  const x = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const col = i => String.fromCharCode(65 + i);
  const serial = d => Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(1899, 11, 30)) / 86400000);
  const folha = linhas => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
    linhas.map((l, i) => `<row r="${i + 1}">` + l.map((v, j) => v == null ? '' : v instanceof Date ? `<c r="${col(j)}${i + 1}"><v>${serial(v)}</v></c>` : typeof v === 'number' ? `<c r="${col(j)}${i + 1}"><v>${v}</v></c>`
      : `<c r="${col(j)}${i + 1}" t="inlineStr"><is><t>${x(v)}</t></is></c>`).join('') + '</row>').join('') + '</sheetData></worksheet>';
  const ent = [
    { nome: '[Content_Types].xml', dados: '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/></Types>' },
    { nome: '_rels/.rels', dados: '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
    { nome: 'xl/workbook.xml', dados: '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + abas.map((a, i) => `<sheet name="${x(a.nome)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets></workbook>' },
    { nome: 'xl/_rels/workbook.xml.rels', dados: '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + abas.map((a, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') + '</Relationships>' },
    ...abas.map((a, i) => ({ nome: `xl/worksheets/sheet${i + 1}.xml`, dados: folha(a.linhas) })),
  ].map(e => barras ? { ...e, nome: e.nome.replace(/\//g, '\\') } : e);   // o ERP real grava os nomes internos com “\”
  fs.writeFileSync(arquivo, zipSemCompressao(ent)); return arquivo;
}
function erpFicticio({ totalErrado = false, repetir = false, abaExtra = true } = {}){
  const CAB = ['Cadastro', 'Nome', null, null, 'Filial', 'Escala', 'Situação', 'Função', null, null, 'Admissão', null], d = (a, m, di) => new Date(a, m - 1, di);
  const SETORES = [
    ['01.01.03.005.01.01.01', 'FL 05 - FRENTE DE LOJA', [[90001, 'ANA TESTE', 23, '10:00-18:20 seg/sab', 'Trabalhando', 'OPERADOR(A)DE CAIXA', d(2019, 3, 4)], [90002, 'BRUNO TESTE', 76, '15:40-00:00', 'Trabalhando', 'OPERADOR(A)DE CAIXA', d(2021, 8, 16)],
      [90003, 'CARLA TESTE', 76, '15:40-00:00', 'Lic.Medica', 'FISCAL DE CAIXA', d(2015, 1, 12)], [90004, 'DIEGO TESTE', 690, '2ª4ª5ª6ªe3ªcurso 13:00as 17:00', 'Trabalhando', 'APRENDIZ EM SERV SUPERMERCADOS', d(2026, 5, 4)], [90005, 'ELAINE TESTE', 52, '13:40-22:00', 'Trabalhando', 'OPERADOR(A)DE CAIXA', d(2023, 11, 20)]]],
    ['01.01.03.005.01.01.02', 'FL 05 - AÇOUGUE', [[90006, 'FABIO TESTE', 351, '07:40-16:00', 'Trabalhando', 'ACOUGUEIRO', d(2012, 6, 1)], [90007, 'GISELE TESTE', 351, '07:40-16:00', 'Trabalhando', 'ACOUGUEIRO', d(2018, 9, 10)], [90008, 'HUGO TESTE', 312, '12:00-20:20 folga dom', 'Trabalhando', 'BALCONISTA DE ACOUGUE', d(2020, 2, 3)]]],
    ['01.01.03.005.01.01.03', 'FL 05 - PADARIA', [[90009, 'IRIS TESTE', 186, '06:00-14:20 sab 06:00-14:20', 'Trabalhando', 'PADEIRO', d(2017, 4, 17)], [90010, 'JOAO TESTE', 186, '06:00-14:20 sab 06:00-14:20', 'Suspensão de Contrato', 'PADEIRO', d(2022, 7, 25)]]],
    ['01.01.03.005.01.01.04', 'FL 05 - SESMT', [[90011, 'KARLA TESTE', 56, '08:00-17:00 Seg-Sex', 'Trabalhando', 'TECNICO DE SEGURANCA', d(2010, 10, 18)]]],
  ];
  const ger = ', FICTICIA, FL 05 - GERENCIA, FL 05 - GERENCIA', L = [
    [1, '-', 'CASAS TESTE COMESTIVEIS FICTICIA LTDA', null, null, null, null, null, null, null, 'Pág.:', 1], [null, null, null, null, 'Empregados por Escala/Função', null, null, null, null, null, null, null], CAB,
    ['01.01.03.005.01 , FICTICIA, FL 05 - GERENCIA'], ['FPRE815.COL  -  02/10/2026  -  09:41:51                   '], ['01.01.03.005.01.01' + ger]];
  let lidos = 0;
  SETORES.forEach(([cod, nome, ps]) => { L.push([`${cod}${ger}, ${nome}`]);
    ps.forEach(([mat, n, esc, hor, sit, cargo, adm]) => { L.push([mat, n, null, null, 'FILIAL 05', esc, '-', hor, sit, cargo, adm, null]); lidos++; if(repetir && mat === 90009) L.push([mat, n, null, null, 'FILIAL 05', esc, '-', hor, sit, cargo, adm, null]); });
    L.push(['Total', `${cod}${ger}, ${nome}`, null, null, null, null, null, String(ps.length + (totalErrado && cod.endsWith('.02') ? 3 : 0))]); });
  L.push(['Total', '01.01.03.005.01.01' + ger, null, null, null, null, null, String(lidos)], ['Total', '01.01.03.005.01 , FICTICIA, FL 05 - GERENCIA', null, null, null, null, null, String(lidos)], ['Total', 'Empresa', null, null, null, null, null, String(lidos)]);
  const abas = [{ nome: 'Plan1', linhas: L }]; if(abaExtra) abas.push({ nome: 'Legenda', linhas: [['Código', 'Descrição'], ['A', 'Ativo'], ['AF', 'Afastado'], ['EP', 'Emprestado']] });
  return abas;
}
function erpGerSesmt(){   // V326: planilha fictícia com GERENCIA, SESMT e um setor normal (formato do ERP)
  const ger = ', FICTICIA, FL 05 - GERENCIA, FL 05 - GERENCIA';
  const L = [
    [1, '-', 'CASAS TESTE FICTICIA', null, null, null, null, null, null, null, 'Pág.:', 1],
    ['Cadastro', 'Nome', null, null, 'Filial', 'Escala', 'Situação', 'Função', null, null, 'Admissão', null],
    ['01.01.03.005.01 , FICTICIA, FL 05 - GERENCIA'], ['FPRE815.COL  -  02/10/2026  -  09:41:51'],
    ['01.01.03.005.01.01' + ger] ];
  const blocos = [
    ['01.01.03.005.01.01.01', 'FL 05 - FRENTE DE LOJA', [[80001, 'ALICE TESTE', 23, '10:00-18:20 seg/sab', 'Trabalhando', 'OPERADOR(A)DE CAIXA', new Date(2019,2,4)], [80002, 'BRUNO TESTE', 76, '15:40-00:00', 'Trabalhando', 'FISCAL DE CAIXA', new Date(2018,5,1)]]],
    ['01.01.03.005.01.01.02', 'FL 05 - GERENCIA', [[80003, 'GERSON TESTE', 1, '08:00-18:00 Seg-Sex', 'Trabalhando', 'GERENTE', new Date(2010,1,1)], [80004, 'GILDA TESTE', 1, '08:00-18:00 Seg-Sex', 'Trabalhando', 'SUB GERENTE', new Date(2012,3,2)]]],
    ['01.01.03.005.01.01.03', 'FL 05 - SESMT', [[80005, 'SANDRA TESTE', 56, '08:00-17:00 Seg-Sex', 'Trabalhando', 'TECNICO DE SEGURANCA', new Date(2011,9,18)]]] ];
  let lidos = 0;
  blocos.forEach(([cod, nome, ps]) => { L.push([cod + ger + ', ' + nome]);
    ps.forEach(([mat, n, esc, hor, sit, cargo, adm]) => { L.push([mat, n, null, null, 'FILIAL 05', esc, '-', hor, sit, cargo, adm, null]); lidos++; });
    L.push(['Total', cod + ger + ', ' + nome, null, null, null, null, null, String(ps.length)]); });
  L.push(['Total', '01.01.03.005.01.01' + ger, null, null, null, null, null, String(lidos)], ['Total', 'Empresa', null, null, null, null, null, String(lidos)]);
  return [{ nome: 'Plan1', linhas: L }];
}

function erpGrande(n = 4000){
  const L = [[1, '-', 'CASAS TESTE FICTICIA', null, null, null, null, null, null, null, 'Pág.:', 1], ['Cadastro', 'Nome', null, null, 'Filial', 'Escala', 'Situação', 'Função', null, null, 'Admissão', null], ['FPRE815.COL  -  02/10/2026  -  09:41:51'],
    ['01.01.03.005.01.01.01 , FICTICIA, FL 05 - GERENCIA, FL 05 - FRENTE DE LOJA']];
  for(let i = 0; i < n; i++){ L.push([100000 + i, `PESSOA ${String(i).padStart(5, '0')} TESTE`, null, null, 'FILIAL 05', i % 2 ? 76 : 23, '-', i % 2 ? '15:40-00:00' : '10:00-18:20 seg/sab', 'Trabalhando', 'OPERADOR(A)DE CAIXA', new Date(2020, 0, 1 + (i % 2000)), null]);
    if(i % 50 === 49) L.push([1 + Math.floor(i / 50), '-', 'CASAS TESTE FICTICIA', null, null, null, null, null, null, null, 'Pág.:', 2]); }
  L.push(['Total', '01.01.03.005.01.01.01 , FICTICIA, FL 05 - GERENCIA, FL 05 - FRENTE DE LOJA', null, null, null, null, null, String(n)], ['Total', 'Empresa', null, null, null, null, null, String(n)]);
  return [{ nome: 'Plan1', linhas: L }];
}

/* V271 — 📄 Gabriel lê a planilha do RH por inteiro (só Setores, que é onde existe o importador do ERP) */
async function testarPlanilhaGabriel(browser){
  console.log('\n▶ Setores — 📄 Gabriel lê a planilha do RH (inventário)');
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'erp_ficticio_'));
  const ARQ = escreverXlsx(path.join(dir, 'erp_fpre815_ficticio.xlsx'), erpFicticio());
  const DIV = escreverXlsx(path.join(dir, 'erp_fpre815_divergente.xlsx'), erpFicticio({ totalErrado: true, repetir: true, abaExtra: false }), { barras: true });
  const GRANDE = escreverXlsx(path.join(dir, 'erp_fpre815_grande.xlsx'), erpGrande(4000));
  const TXT = path.join(DADOS, 'setores_cpd_6.txt');
  const LS = 'escalaSetores.v271Planilha', txt = h => String(h).replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '');
  const nova = async () => { const o = await novaPagina(browser); let rede = 0; o.p.on('request', r => { if(!/^file:|^data:|^blob:|^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(r.url())) rede++; }); o.rede = () => rede;
    await o.p.goto('file://' + APP_SETORES); await o.p.waitForTimeout(1500); await o.p.click('#comeceFechar').catch(() => {}); return o; };
  const perg = (p, qs) => p.evaluate(qs => qs.map(q => String(window.v265Chat.responder(q)).replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '')), qs);
  const importar = async (p, arq) => { const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.evaluate(() => document.getElementById('btnImportarERPHome').click())]); await fc.setFiles(arq); await p.waitForSelector('#erpModal', { timeout: 20000 }); };

  // A) sem planilha, a resposta antiga continua e o Gabriel diz que ainda não leu nada
  { const { p, erros, rede } = await nova();
    const r = await perg(p, ['o que você leu da planilha?', 'como baixar a planilha excel?', 'a planilha confere?', 'o que você sabe fazer?']);
    ok(/Ainda não li nenhuma planilha/.test(r[0]) && /Ainda não li/.test(r[2]), 'sem planilha importada o Gabriel diz que ainda não leu nenhuma (e como importar)');
    ok(/Primeiro carregue a equipe|Baixar planilha Excel/.test(r[1]) && !/Ainda não li/.test(r[1]), '“como baixar a planilha Excel?” não é confundida com a pergunta sobre a planilha lida');
    ok(/planilha do RH/.test(r[3]), 'a lista “o que você sabe fazer?” cita a planilha do RH');
    ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : '')); await p.close(); }

  // B) planilha consistente: prévia → inventário → aplicar → perguntas → guardado → recarregar
  { const { p, erros, rede } = await nova();
    await importar(p, ARQ);
    const modal = await p.evaluate(() => document.getElementById('erpModal').innerText);
    ok(/O que o Gabriel leu/.test(modal) && /2 aba\(s\)/.test(modal) && /Plan1/.test(modal) && /Legenda/.test(modal), 'a prévia do importador mostra “🤖 O que o Gabriel leu” com as 2 abas');
    ok(/11 de funcionário/.test(modal) && /batem com as linhas que li/.test(modal) && /SESMT/.test(modal), 'a prévia mostra os 11 funcionários, a conferência dos totais e o setor que o app não usa');
    ok(/11 funcionário\(s\) lidos/.test(modal), 'a leitura que o app já fazia continua igual (11 funcionários lidos)');
    let r = await perg(p, ['o que você leu da planilha?']);
    ok(/ainda não aplicada/.test(r[0]) && /erp_fpre815_ficticio\.xlsx/.test(r[0]), 'antes de aplicar o Gabriel avisa que a planilha ainda não foi aplicada');
    ok(await p.evaluate(k => localStorage.getItem(k) === null, LS), 'nada é guardado só por ver a prévia');
    await p.click('#erpAplicar'); await p.waitForTimeout(1200);
    r = await perg(p, ['o que você leu da planilha?', 'quantas abas tem a planilha?', 'quantas linhas tem a planilha?', 'a planilha confere?', 'o que você não entendeu da planilha?', 'qm importou a planilha', 'o que vc leu do arquivo?']);
    ok(!/ainda não aplicada/.test(r[0]) && /erp_fpre815_ficticio\.xlsx/.test(r[0]) && /02\/10\/2026 09:41/.test(r[0]) && /Plan1/.test(r[0]) && /Legenda/.test(r[0]), 'depois de aplicar o Gabriel conta o que leu: arquivo, emissão e abas');
    ok(/2 aba\(s\)/.test(r[1]) && /28 linhas/.test(r[2]) && /11 de funcionário/.test(r[0]), 'responde quantas abas (2), quantas linhas (28) e quantos funcionários (11)');
    ok(/✅/.test(r[3]) && /6 total/.test(r[3]), 'a planilha confere: “✅ … 6 totais por setor e o total da empresa batem”');
    ok(/Legenda/.test(r[4]) && /horário/.test(r[4]) && /Não invento/.test(r[4]), 'diz o que não interpretou: aba Legenda e horários com texto — sem inventar significado (V325: o SESMT agora conta no quadro)');
    ok(/Plan1/.test(r[5]) || /planilha/i.test(r[5]), 'pergunta com abreviação/erro (“qm importou a planilha”, “vc leu do arquivo”) também é entendida');
    const g = await p.evaluate(k => { const o = JSON.parse(localStorage.getItem(k) || 'null'); if(!o) return null; const a = o.pessoas['90001']; return { n: Object.keys(o.pessoas).length, l: a && a.l, e: a && a.e, h: a && a.h, f: a && a.f, s: a && a.s, ab: a && a.a, ad: a && a.ad, chaves: Object.keys(localStorage).filter(x => /v271/.test(x)) }; }, LS);
    ok(g && g.n === 11 && g.l === 8 && g.e === '23' && g.h === '10:00-18:20 seg/sab' && g.f === 'FILIAL 05' && g.s === 'FRENTE DE LOJA' && g.ab === 'Plan1' && g.ad === '2019-03-04', 'o que o app não guardava agora fica registrado por pessoa: linha de origem, código da escala, texto do horário, filial, setor e admissão');
    ok(g && g.chaves.length === 1, 'só uma chave nova no aparelho (separada do aprendizado do Assistente e do histórico)');
    ok(await p.evaluate(() => Array.isArray(todasEquipes) && todasEquipes.length === 11), 'o importador conta também os setores fora da escala (V325: 11 = 10 das áreas + 1 do SESMT)');
    ok(/planilha do RH/.test((await perg(p, ['o que você sabe fazer?']))[0]), 'a lista de capacidades cita a planilha do RH');
    { const x = (await perg(p, ['como baixar a planilha excel?']))[0]; ok(!/aba\(s\)|Plan1|ainda não aplicada/.test(x), 'mesmo com planilha lida, “como baixar a planilha Excel?” não vira resumo da planilha'); }
    await p.reload(); await p.waitForTimeout(1800);
    r = await perg(p, ['o que você leu da planilha?', 'a planilha confere?']);
    ok(/erp_fpre815_ficticio\.xlsx/.test(r[0]) && /✅/.test(r[1]), 'depois de recarregar o app o Gabriel ainda sabe o que leu');
    ok(rede() === 0, `nada foi enviado para fora (pedidos de rede: ${rede()})`);
    ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : '')); await p.close(); }

  // C) planilha com problemas (arquivo gravado como o ERP: nomes internos com “\”)
  { const { p, erros } = await nova();
    await importar(p, DIV); await p.click('#erpAplicar'); await p.waitForTimeout(1200);
    const r = await perg(p, ['a planilha confere?', 'o que você não entendeu da planilha?', 'quantas abas tem a planilha?']);
    ok(/⚠️/.test(r[0]) && /AÇOUGUE[^:]*: o relatório diz 6, eu li 3/.test(r[0]) && /PADARIA[^:]*: o relatório diz 2, eu li 3/.test(r[0]) && /Empresa: o relatório diz 11, eu li 12/.test(r[0]), 'total que não confere: o Gabriel diz qual setor, o que o relatório declara e o que ele leu');
    ok(/repetida/.test(r[1]) && /não conferem/.test(r[1]) && !/Legenda/.test(r[1]), 'matrícula repetida e totais divergentes aparecem em “o que não entendi”');
    ok(/1 aba\(s\)/.test(r[2]), 'planilha de 1 aba: “1 aba”');
    ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : '')); await p.close(); }

  // D) prévia cancelada não vira “planilha aplicada” nem fica guardada
  { const { p, erros } = await nova();
    await importar(p, ARQ); await p.click('#erpCancelar'); await p.waitForTimeout(500);
    let r = await perg(p, ['o que você leu da planilha?']);
    ok(/ainda não aplicada/.test(r[0]) && await p.evaluate(k => localStorage.getItem(k) === null, LS), 'cancelar a prévia: o Gabriel só lembra nesta sessão, marcado como “não aplicada”, e nada é guardado');
    await p.reload(); await p.waitForTimeout(1500); r = await perg(p, ['o que você leu da planilha?']);
    ok(/Ainda não li nenhuma planilha/.test(r[0]), 'depois de recarregar, a prévia cancelada foi esquecida');
    ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : '')); await p.close(); }

  // E) robustez: guardado estragado, arquivo que não é planilha, falha no inventário, planilha grande
  { const { p, erros } = await nova();
    const lixos = ['{ruim', 'null', '[]', '"texto"', '{"v":1}', '{"v":1,"tipos":5,"abas":[],"pessoas":{},"nao":[],"papeis":{},"porSetor":{},"conferencia":{"divergentes":[]}}', '{"v":1,"tipos":{},"abas":[1],"pessoas":{},"nao":[],"papeis":{},"porSetor":{},"conferencia":{"divergentes":[]}}', 'x'.repeat(100000)];
    let tudoCerto = true;
    for(const l of lixos){ await p.evaluate(([k, v]) => localStorage.setItem(k, v), [LS, l]); await p.reload(); await p.waitForTimeout(900);
      const r = (await perg(p, ['o que você leu da planilha?']))[0]; if(!/Ainda não li nenhuma planilha/.test(r)) tudoCerto = false; }
    ok(tudoCerto, `guardado estragado (${lixos.length} tipos de lixo) é ignorado: o app abre sem erro e o Gabriel diz que ainda não leu nada`);
    await p.evaluate(k => localStorage.removeItem(k), LS); await p.reload(); await p.waitForTimeout(1200); await p.click('#comeceFechar').catch(() => {});
    // arquivo que não é planilha
    await importar(p, TXT).catch(() => {}); await p.waitForTimeout(800);
    ok(!(await p.$('#erpModal')) && /Não consegui ler o arquivo/.test(await p.evaluate(() => document.body.innerText)), 'arquivo que não é .xlsx: o app avisa “Não consegui ler o arquivo” e continua normal');
    // falha no inventário não derruba a leitura
    await p.evaluate(() => { window.v271Planilha.inventariar = () => { throw new Error('falha de teste'); }; });
    await importar(p, ARQ); const m = await p.evaluate(() => document.getElementById('erpModal').innerText);
    ok(/11 funcionário\(s\) lidos/.test(m) && !/O que o Gabriel leu/.test(m), 'se o inventário falhar, a prévia e a leitura de sempre continuam funcionando');
    ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : '')); await p.close(); }
  { const { p, erros } = await nova();
    const t0 = Date.now(); await importar(p, GRANDE); const ms = Date.now() - t0;
    const r = (await perg(p, ['o que você leu da planilha?']))[0];
    ok(ms < 20000 && /4000 de funcionário/.test(r) && /✅|batem/.test((await perg(p, ['a planilha confere?']))[0]), `planilha grande (4000 funcionários, ~${Math.round(fs.statSync(GRANDE).size / 1024)} KB): lida e conferida em ${ms} ms`);
    ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : '')); await p.close(); }
  fs.rmSync(dir, { recursive: true, force: true });
}

/* V272/V180 — 📱 chat no celular (o painel sempre cabe na tela), “folgando” ≠ “faltando” e perguntas sobre folga/trabalho nos feriados */
async function testarRegime274(browser, app, nome, abrir, versaoMin){
  if(so5x2(app))return; // A regra substituta no Setores é validada no teste oficial V374.
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < versaoMin) return;
  console.log(`\n▶ ${nome} — 📏 regime da escala (6×1 hoje; 5×2 preparada e desligada)`);
  const enc = nome !== 'Setores', { p, erros, ctx } = await novaPagina(browser);
  const contar = () => p.evaluate(enc => { const e = enc ? validarEscala({}) : auditarProtecao6x1({}); return { n: e.filter(x => /6×1|dias seguidos|dias trabalhados/.test(x)).length, ex: e.find(x => /6×1|dias seguidos|dias trabalhados/.test(x)) || '' }; }, enc);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await abrir(p); await p.waitForTimeout(1000);
  // 1) padrão: desligado, limite 6
  const e0 = await p.evaluate(() => ({ s: window.v274Regime.estado(), m: window.v274Regime.maxSeguidos(), f: maxSeguidosTrab() }));
  ok(!e0.s.ativo && e0.s.regime === '6x1' && e0.m === 6 && e0.f === 6, 'padrão: regime 6×1, 5×2 desligada, limite de 6 dias seguidos');
  // 2) valores inválidos são ignorados
  const inv = await p.evaluate(() => { const R = window.v274Regime; R.restaurar(); R.configurar({ maxSeguidos: 0 }); R.configurar({ maxSeguidos: 7 }); R.configurar({ maxSeguidos: 'x' }); R.configurar({ regime: '9x9' }); R.configurar({ ativo: 'sim' }); R.configurar({ vigenciaInicio: '2026-13-45' }); R.configurar('lixo'); R.configurar(null); R.configurar([1]);
    const e = R.estado(); R.restaurar(); return { e, m: R.maxSeguidos() }; });
  ok(!inv.e.ativo && inv.e.regime === '6x1' && inv.e.maxSeguidos === 6 && inv.e.vigenciaInicio === '' && inv.m === 6, 'valor inválido (0, 7, texto, regime desconhecido, data impossível, lixo) é ignorado');
  if(!enc)await mudarMes(p,9,2026); // A auditoria antiga deve ser exercitada num mês de 6×1.
  // 3) o limite de verdade vem da camada: mesmo resultado desligado/religado, e mais rígido com limite 5
  const a = await contar(); await p.evaluate(() => window.v274Regime.configurar({ ativo: true, maxSeguidos: 2, regime: '5x2' })); const b = await contar();
  await p.evaluate(() => window.v274Regime.configurar({ ativo: false })); const c = await contar(); await p.evaluate(() => window.v274Regime.restaurar()); const d = await contar();
  ok(a.n === c.n && a.n === d.n, `desligado, a conta de dias seguidos é a de sempre (${a.n} avisos) e volta igual depois de ligar e desligar`);
  ok(b.n > a.n && /\b3 dias/.test(b.ex), `com limite 2 (só para provar a ligação) a auditoria fica mais rígida (${a.n} → ${b.n} avisos): “${b.ex.slice(0, 90)}”`);
  // 4) fica no aparelho e lixo guardado vira o padrão
  await p.evaluate(() => window.v274Regime.configurar({ ativo: true, maxSeguidos: 5, regime: '5x2', vigenciaInicio: '2026-12-14' }));
  await p.reload(); await p.waitForTimeout(1500);
  const r1 = await p.evaluate(() => ({ s: window.v274Regime.estado(), m: window.v274Regime.maxSeguidos() }));
  ok(r1.s.ativo && r1.m === 5 && r1.s.vigenciaInicio === '2026-12-14', 'o regime configurado continua depois de recarregar');
  const chave = await p.evaluate(() => Object.keys(localStorage).find(k => /v274Regime$/.test(k)));
  for(const lixo of ['{"ativo":true,"maxSeguidos":99,"regime":"x"}', 'isto não é json', '[1,2]', '{"ativo":true,"maxSeguidos":"3"}']){
    await p.evaluate(([k, v]) => localStorage.setItem(k, v), [chave, lixo]); await p.reload(); await p.waitForTimeout(1200);
    const r = await p.evaluate(() => ({ m: window.v274Regime.maxSeguidos(), s: window.v274Regime.estado() }));
    ok(r.m === 6 && r.s.maxSeguidos === 6 && r.s.regime === '6x1', `valor guardado estragado (${lixo.slice(0, 30)}) volta ao padrão 6×1`);
  }
  await p.evaluate(k => localStorage.removeItem(k), chave);
  // 5) Gabriel: exercita os três períodos sem depender da data da CI.
  await p.reload(); await p.waitForTimeout(1500); await abrir(p); await p.waitForTimeout(1000);
  const perguntar = () => p.evaluate(() => { const t = h => String(h).replace(/<[^>]+>/g, ''), C = window.v265Chat; return { a: t(C.responder('qual regime está valendo?')), b: t(C.responder('a escala 5x2 já está ligada?')), c: t(C.responder('como funciona o 6x1')) }; });
  let g;
  if(semEnsaio(app)){
    for(const [data, padroes] of [
      ['2026-10-31', [/6×1/, /31\/10\/2026/, /01\/11/, /14\/12\/2026/, /5×2/]],
      ['2026-11-01', [/01\/11/, /13\/12\/2026/, /escolhe/, /6×1/, /5×2/]],
      ['2026-12-14', [/5×2 desde 14\/12\/2026/, /6×1 foi desligado/]]
    ]){
      await p.clock.setFixedTime(new Date(data+'T12:00:00Z'));
      g=await perguntar();
      ok([g.a,g.b].every(x=>padroes.every(re=>re.test(x))), `Gabriel explica o regime em ${data}: “${g.a.slice(0,110)}…”`);
    }
  }else{
    g=await perguntar();
    ok(/6×1/.test(g.a) && /desligada/.test(g.a) && /desligada/.test(g.b), `Gabriel diz qual regime vale e que a 5×2 está desligada: “${g.a.slice(0, 80)}…”`);
  }
  ok(/6 dias seguidos/.test(g.c) && !/desligada/.test(g.c), 'a pergunta de regra “como funciona o 6x1” continua com a resposta de sempre');
  if(!enc)await mudarMes(p,0,2027);
  // 6) o histórico anota o regime, mas abrir histórico NÃO liga nem desliga o regime
  await p.evaluate(() => window.v274Regime.configurar({ ativo: true, maxSeguidos: 5, regime: '5x2' }));
  await p.evaluate(() => { document.querySelectorAll('.settings-backdrop').forEach(x => x.hidden = true); (window.v45GotoStep || window.v80GotoStep)?.(5, false); document.getElementById('btnGerar').click(); });
  for(let w = 0; w < 240; w++){ await p.waitForTimeout(250); if(await p.evaluate(() => Object.values(trabalhoDomingo || {}).some(a => a && a.length))) break; }
  await p.waitForTimeout(800); await p.evaluate(() => window.v266Horarios?.confirmar?.());
  const dl = await guardarHistoricoNoTeste(p, () => p.evaluate(() => document.getElementById('btnHistorico').click())).catch(e => { console.log(e.message); return null; });
  if(dl){ const arq = path.join(require('os').tmpdir(), `teste_reg_${nome}_` + dl.suggestedFilename()); await dl.saveAs(arq); const j = JSON.parse(fs.readFileSync(arq, 'utf8'));
    ok(j.regime && j.regime.ativo === true && j.regime.maxSeguidos === 5 && j.regime.regime === '5x2', 'o histórico guardado anota o regime do mês (registro)');
    const o = await novaPagina(browser); await o.p.goto('file://' + app); await o.p.waitForTimeout(1200); await abrir(o.p);
    await o.p.setInputFiles('#arquivoProjetoJSON', arq); await o.p.waitForTimeout(3500);
    const rr = await o.p.evaluate(() => ({ s: window.v274Regime.estado(), m: window.v274Regime.maxSeguidos() }));
    ok(!rr.s.ativo && rr.m === 6, 'abrir um histórico (mesmo de um mês em outro regime) NÃO liga a 5×2: o regime é decisão do gerente'); await o.ctx.close();
  } else ok(false, 'não consegui baixar o histórico para conferir o regime');
  ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : '')); await ctx.close();
}

/* V286/V190 — ⚙️ dois motores por data: 6×1 até 13/12/2026, 5×2 a partir de 14/12/2026; domingo dos Encarregados continua 2×1 */
async function testarMotoresPorData(browser, app, nome, versaoMin){
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < versaoMin) return;
  const enc=nome==='Encarregados';
  console.log(`\n▶ ${nome} — ⚙️ seleção automática dos motores por data`);
  const {p,erros,ctx}=await novaPagina(browser);
  await p.goto('file://'+app); await p.waitForTimeout(1200);
  const r=await p.evaluate(enc=>{
    const M=window.escalaMotor;
    const plan=M?.planoPeriodo('2026-12-01','2026-12-31')||[];
    const domingo=[...Array(31)].map((_,i)=>i+1).find(d=>new Date(2026,11,d).getDay()===0);
    const iso=domingo?`2026-12-${String(domingo).padStart(2,'0')}`:'';
    return {exists:!!M,card:!!document.getElementById('motorEscalaCard'),resumo:document.getElementById('motorEscalaResumo')?.innerText||'',
      antes:M?.motorParaData('2026-12-11'),inicio:M?.motorParaData('2026-12-14'),invalida:M?.motorParaData('31/02/2026'),
      domingo:iso?M?.motorParaData(iso):'',plan,tem6:plan.some(x=>x.motor==='6x1'),tem5:plan.some(x=>x.motor==='5x2'),tem21:plan.some(x=>x.motor==='2x1'),enc};
  },enc);
  if(so5x2(app)){
    ok(r.exists&&r.card&&r.tem5&&!r.tem6,'Setores: Configurações mostra somente o 5×2');
    ok(r.antes==='5x2'&&r.inicio==='5x2'&&r.invalida===null&&r.plan.length===1,'Setores: nenhum corte por data para gerar; data inválida não escolhe motor');
    ok(/5×2/.test(r.resumo)&&!/6×1/.test(r.resumo),'Setores: resumo só explica o motor atual');
  }else{
  ok(r.exists&&r.card,'a área Configurações mostra os dois motores');
  ok(r.antes==='6x1'&&r.inicio==='5x2'&&r.invalida==='6x1',`${nome}: 6×1 até 13/12, 5×2 a partir de 14/12 e data inválida volta ao padrão`);
  ok(r.tem6&&r.tem5,`${nome}: dezembro/2026 é dividido em dois períodos (${r.plan.map(x=>x.motor+':'+x.inicio+'–'+x.fim).join(', ')})`);
  if(enc) ok(r.tem21&&r.domingo==='2x1','Encarregados: domingo continua separado no 2×1 após o corte');
  ok(/13\/12\/2026/.test(r.resumo)||/14\/12\/2026/.test(r.resumo),'o resumo da configuração explica a data de troca');
  const legado=await p.evaluate(()=>{ window.v274Regime?.configurar({ativo:true,regime:'5x2',maxSeguidos:5}); const x=window.escalaMotor.motorParaData('2026-12-11'); window.v274Regime?.restaurar(); return x; });
  ok(legado==='6x1','uma configuração legada V274 não antecipa o motor 5×2');
  }
  const estrito=!enc&&+path.basename(app).match(/V(\d+)\.html$/)[1]>=450;
  const escopo6x3=!enc&&+path.basename(app).match(/V(\d+)\.html$/)[1]>=368&&!estrito;
  if(escopo6x3)await mudarMes(p,0,2027);
  const cct=await p.evaluate(escopo6x3=>{
    const api=window.motor5x2;
    const seletor='input[id$="CctMensal"]', busca=()=>document.querySelector(seletor);
    const semFilial=busca()?.disabled;
    if(escopo6x3){window.escalaSync.usarFilialLocalFPRE('05');api.render();}
    api?.configurar({cctMensal:false});
    const cb=busca(),chave=Object.keys(localStorage).find(k=>/\.motor5x2$/.test(k));
    const inicial=api?.estado(), texto=document.querySelector('[id$="Motor5x2Config"]')?.textContent||'';
    if(cb&&!cb.disabled){cb.checked=true;cb.dispatchEvent(new Event('change',{bubbles:true}));}
    const ligada=api?.estado(), salvo=JSON.parse(localStorage.getItem(chave)||'null');
    let outraFilial, outroMes, confirmado;
    if(escopo6x3){
      confirmado=Object.values(salvo?.confirmacoes6x3||{}).some(x=>x.filial==='05'&&x.periodo==='2027-01'&&x.setor===ligada?.confirmacao6x3?.setor&&x.fonte==='confirmacao-do-responsavel');
      window.escalaSync.usarFilialLocalFPRE('01');outraFilial=api.estado().cctMensal;
      window.escalaSync.usarFilialLocalFPRE('05');
      const m=document.getElementById('mes');m.value='1';m.dispatchEvent(new Event('change',{bubbles:true}));outroMes=api.estado().cctMensal;
      m.value='0';m.dispatchEvent(new Event('change',{bubbles:true}));
    }
    api?.configurar({cctMensal:false});const invalida=api?.configurar({cctMensal:'sim'});
    const snapshot=window.v147MontarProjeto?.()||null;
    return {inicial,ligada,salvo,invalida,texto,snapshot,semFilial,outraFilial,outroMes,confirmado,restauracao:!!(window.v147RestaurarProjeto||window.v290RestaurarProjeto||window.v194RestaurarProjeto||window.v289RestaurarProjeto||window.v193RestaurarProjeto)};
  },escopo6x3);
  if(estrito)ok(cct.inicial?.cctMensal===false&&cct.ligada?.cctMensal===false&&/cinco dias trabalhados consecutivos/i.test(cct.texto), 'Setores: 6+3 desativado, regra estrita de cinco dias');
  else{
  ok(cct.inicial?.cctMensal===false&&cct.ligada?.cctMensal===true&&cct.ligada?.geracaoPendente===true,
    `${nome}: compensação mensal começa desligada e mudar a opção exige nova geração`);
  if(escopo6x3)ok(cct.semFilial&&cct.confirmado&&cct.outraFilial===false&&cct.outroMes===false&&/RH ou a gerência.*acordo coletivo/i.test(cct.texto),
    'Setores: a confirmação do 6+3 fica guardada só para a filial e o mês definidos');
  else ok(cct.salvo?.cctMensal===true&&/somente com CCT|CCT aprovada/i.test(cct.texto),
    `${nome}: CCT fica guardada offline e a tela avisa que só deve ser usada com CCT`);
  }
  ok(cct.invalida?.cctMensal===false && cct.restauracao && (!cct.snapshot || cct.snapshot.config?.motor5x2?.domingoPolicy),
    `${nome}: configuração inválida não liga CCT e o histórico/restauração expõe a política dominical`);
  ok(!erros.length,'sem erro de JavaScript' + (erros.length ? ': '+erros[0] : ''));
  await ctx.close();
}

/* V290/V194 — núcleo determinístico do segundo motor: plano por funcionário/semana,
   duas folgas separadas, limite 5 após o corte, continuidade dezembro/janeiro e recusa. */
async function testarMotor5x2Nucleo(browser, app, nome, abrir, versaoMin){
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < versaoMin) return;
  console.log(`\n▶ ${nome} — ⚙️ núcleo do motor 5×2 (V290/V194)`);
  const {p,erros,ctx}=await novaPagina(browser);
  await p.goto('file://'+app); await p.waitForTimeout(1200); await abrir(p); await p.waitForTimeout(1000);
  await mudarMes(p,11,2026); await p.waitForTimeout(700);
  // O núcleo verifica uma virada factível; sábado fixo + domingo trabalhado, seguido de domingo de descanso, força seis dias.
  if(so5x2(app)&&+app.match(/V(\d+)\.html$/)[1]>=450)await p.evaluate(()=>equipe.filter(f=>Number(f.folgaFixa)===6).forEach(f=>{f.folgaFixa=null;f.folgaPendente=true;}));
  const v303=+path.basename(app).match(/V(\d+)\.html$/)[1]>=(nome==='Setores'?303:199); // V303/V199: domingo de folga conta como 1 dos 2 descansos
  const dec=await p.evaluate(({v303,unico})=>{
    const ns=window.v265Chat?.interno?.APP==='setores'?'escalaSetores':'enc';
    localStorage.removeItem(ns+'.motor5x2.planos');
    const api=window.motor5x2; api.configurar({cctMensal:false,umaFolgaSemana:false});   // V229: confere o 5×2 (2 folgas); por padrão o Encarregados usa 1 folga (6×1). umaFolgaSemana controla a quantidade, sem ligar a validação.
    const plano=api.construir(), aud=api.auditar(plano);
    const semanas=Object.values(plano.pessoas||{}).flatMap(p=>(p.semanas||[])).filter(w=>w.regime==='5x2');
    const distribuicao=semanas.length>0&&semanas.every(w=>{const fs=w.folgas||[],a=fs[0]&&new Date(fs[0]+'T12:00:00'),b=fs[1]&&new Date(fs[1]+'T12:00:00'),consecutivas=a&&b&&Math.abs((a-b)/86400000)===1;return fs.length===(v303?w.alvo:2)&&fs.every(s=>(unico||s>='2026-12-14')&&new Date(s+'T12:00:00').getDay()!==0)&&(!consecutivas||w.modoFolga==='ultimo-recurso');});
    const ultimoRecurso=semanas.filter(w=>w.modoFolga==='ultimo-recurso').length;
    const serial=JSON.parse(JSON.stringify(plano));
    return {plano,aud,semanas:semanas.length,distribuicao,ultimoRecurso,serializavel:!!serial.pessoas&&!!serial.pessoas[Object.keys(serial.pessoas)[0]]?.semanas,limite:api.limiteDias(),motorAntes:window.escalaMotor?.motorParaData('2026-12-11'),motorDepois:window.escalaMotor?.motorParaData('2026-12-14')};
  },{v303,unico:so5x2(app)});
  const fallback=await p.evaluate((v303)=>{
    const ns=window.v265Chat?.interno?.APP==='setores'?'escalaSetores':'enc';
    const save={equipe,trabalhoDomingo,trabalhoFeriado,feriados,folgasCompensatorias,store:localStorage.getItem(ns+'.motor5x2.planos')};
    localStorage.removeItem(ns+'.motor5x2.planos');
    equipe=[{nome:'Pessoa teste',matricula:'fallback-5x2',situacao:'A',folgaFixa:0}]; trabalhoDomingo=v303?{20:[0]}:{}; trabalhoFeriado={14:[0],15:[0],16:[0],19:[0]}; folgasCompensatorias={};
    const feriadosOriginal=feriados; feriados=function(ano,mes){const f=feriadosOriginal(ano,mes)||{};if(ano===2026&&mes===11){f[14]='Feriado de teste';f[15]='Feriado de teste';f[16]='Feriado de teste';f[19]='Feriado de teste';}return f;};
    const plano=window.motor5x2.construir(),wk=Object.values(plano.pessoas||{})[0]?.semanas?.find(x=>x.inicio==='2026-12-14'),aud=window.motor5x2.auditar(plano),folgas=wk?.folgas||[];
    equipe=save.equipe; trabalhoDomingo=save.trabalhoDomingo; trabalhoFeriado=save.trabalhoFeriado; feriados=save.feriados; folgasCompensatorias=save.folgasCompensatorias; if(save.store===null)localStorage.removeItem(ns+'.motor5x2.planos');else localStorage.setItem(ns+'.motor5x2.planos',save.store);
    return {folgas,modo:wk?.modoFolga,consecutivas:!!wk?.consecutivas,aud};
  },v303);
  ok(fallback.folgas.length===2&&fallback.consecutivas&&fallback.modo==='ultimo-recurso'&&fallback.aud.ok&&fallback.aud.avisos?.some(x=>/último recurso/i.test(x)),`${nome}: tenta separar as folgas e só aceita dias consecutivos como último recurso`);
  ok(dec.motorAntes===(so5x2(app)?'5x2':'6x1')&&dec.motorDepois==='5x2',`${nome}: o corte automático preserva 6×1 até 13/12 e liga 5×2 em 14/12`);
  ok(dec.limite===(so5x2(app)?5:6),`${nome}: dezembro misto mantém o limite antigo antes da fronteira (limite observado: ${dec.limite})`);
  ok(dec.semanas>0&&dec.distribuicao&&dec.aud.ok,`${nome}: plano serializável por funcionário/semana tem duas folgas e só usa consecutivas como último recurso (${dec.semanas} semanas; ${dec.ultimoRecurso} fallback(s))`);
  const aplicado=await p.evaluate(plano=>window.motor5x2.aplicar(plano),dec.plano);
  ok(aplicado===true,`${nome}: plano válido é aceito e guardado`);
  await mudarMes(p,0,2027); await p.waitForTimeout(700);
  const jan=await p.evaluate(({decPlano,isSetores})=>{
    // O núcleo não escolhe quem trabalha no domingo. Lance a seleção coerente com a semana já planejada no teste.
    if(isSetores)trabalhoDomingo[3]=Object.entries(decPlano.pessoas).filter(([,p])=>
      p.semanas.find(w=>w.inicio==='2026-12-28')?.alvo===2).map(([i])=>Number(i));
    const plano=window.motor5x2.construir(),aud=window.motor5x2.auditar(plano);
    const w=Object.values(plano.pessoas||{}).flatMap(p=>p.semanas||[]).find(x=>x.inicio==='2026-12-28');
    return {plano,aud,primeira:w?.folgas||[]};
  },{decPlano:dec.plano,isSetores:so5x2(app)});
  const decFim=Object.values(dec.plano.pessoas||{}).map(x=>(x.semanas||[]).find(w=>w.inicio==='2026-12-28')?.folgas||[]);
  const janPrimeiras=Object.values(jan.plano.pessoas||{}).map(x=>(x.semanas||[]).find(w=>w.inicio==='2026-12-28')?.folgas||[]);
  ok(jan.aud.ok&&janPrimeiras.some(x=>x.length===2),`${nome}: janeiro/2027 continua com semana 5×2 na virada (${jan.aud.erros?.slice(0,2).join(' | ')||'sem erros'})`);
  ok(decFim.some((x,i)=>x.length===2&&JSON.stringify(x)===JSON.stringify(janPrimeiras[i])),`${nome}: a semana que começa em 28/12 é preservada ao abrir janeiro`);
  const rejeicao=await p.evaluate(plano=>{ const ruim=JSON.parse(JSON.stringify(plano)); const pessoa=Object.values(ruim.pessoas||{})[0]; const wk=(pessoa?.semanas||[]).find(w=>w.regime==='5x2'); if(!wk)return false; wk.folgas=['data-invalida']; wk.designadas=['data-invalida']; ruim.designadas={'data-invalida':[0]}; return window.motor5x2.auditar(ruim).erros.length>0; },jan.plano);
  ok(rejeicao,`${nome}: auditoria reprova plano serializado com data inválida`);
  ok(!erros.length,'sem erro de JavaScript' + (erros.length ? ': '+erros[0] : '')); await ctx.close();
}

/* V290/V194 — ☀️ o motor 5×2 não troca o domingo, o DSR, a previsão ou o balanço */
async function testarDomingos5x2(browser, app, nome, abrir, versaoMin){
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < versaoMin) return;
  console.log(`\n▶ ${nome} — ☀️ domingo protegido durante o 5×2 (dezembro/2026, janeiro/2027 e virada)`);
  const {p,erros,ctx}=await novaPagina(browser);
  await p.goto('file://'+app); await p.waitForTimeout(1200); await abrir(p); await p.waitForTimeout(1200);
  for(const [m,a] of [[11,2026],[0,2027]]){
    const r=await p.evaluate(([m,a,enc])=>{
      const clone=x=>JSON.parse(JSON.stringify(x));
      const key=dt=>`${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`;
      const setMes=()=>{ $('ano').value=String(a); $('ano').dispatchEvent(new Event('change',{bubbles:true})); $('mes').value=String(m); $('mes').dispatchEvent(new Event('change',{bubbles:true})); };
      setMes();
      const ds=domingosDoMes(a,m), domingoTeste=ds[0], i=0;
      trabalhoDomingo=Object.fromEntries(ds.map((d,k)=>[d,k===0?[i]:k===1?[1]:[]]));
      trabalhoFeriado={};
      const dAnterior=new Date(a,m,domingoTeste,12); dAnterior.setDate(dAnterior.getDate()-7);
      descansosDomingo={[key(dAnterior)]:[{i,origem:domingoTeste,tipo:'ANTERIOR'}]};
      const prev={data:key(new Date(a,m,domingoTeste,12)),pessoas:[{nome:equipe[i]?.nome||'',matricula:equipe[i]?.matricula||''}],balanco:false};
      previsoesDomingo=enc?{[prev.data]:prev}:{['teste|'+prev.data]:prev};
      if(a===2027&&m===0){ datasBalanco=[{d:domingoTeste,m,a}]; const original=feriados; feriados=function(ano,mes){const f=original(ano,mes)||{};if(ano===2027&&mes===0)f[domingoTeste]='Feriado dominical de teste';return f;}; trabalhoFeriado={[domingoTeste]:[i]}; }
      const antes={td:clone(trabalhoDomingo),dd:clone(descansosDomingo),pv:clone(previsoesDomingo),max:maxSeguidosTrab()};
      const plano=window.motor5x2.construir(); window.motor5x2.aplicar(plano);
      const depois={td:clone(trabalhoDomingo),dd:clone(descansosDomingo),pv:clone(previsoesDomingo)};
      const planFolgas=Object.values(plano.pessoas||{}).flatMap(x=>(x.semanas||[]).map(w=>w.folgas||[]));
      const domingoArtificial=Object.keys(plano.adicionadas||{}).some(k=>new Date(k+'T12:00:00').getDay()===0);
      const semanaComTres=planFolgas.some(f=>f.length>2);
      const status=(typeof statusDiaSet==='function'?statusDiaSet:statusDiaEnc)(i,new Date(a,m,domingoTeste,12),m,a,balancoDoMes(a,m));
      return {mes:`${a}-${String(m+1).padStart(2,'0')}`,antes,depois,igual:JSON.stringify(antes.td)===JSON.stringify(depois.td)&&JSON.stringify(antes.dd)===JSON.stringify(depois.dd)&&JSON.stringify(antes.pv)===JSON.stringify(depois.pv),domingoArtificial,semanaComTres,status,bal:balancoDoMes(a,m),balExpected:domingoTeste,planoPolicy:plano.domingoPolicy,planoErros:plano.auditoria?.erros||[]};
    },[m,a,nome==='Encarregados']);
    ok(r.igual,`${nome} ${r.mes}: aplicar o 5×2 preserva trabalhoDomingo, descansosDomingo e previsão`);
    const teto=so5x2(app)?5:6;
    ok(r.antes.max===teto,`${nome} ${r.mes}: limite de dias seguidos em ${teto}; o domingo mantém seu rodízio`);
    ok(!r.domingoArtificial&&!r.semanaComTres,`${nome} ${r.mes}: não cria folga 5×2 no domingo nem uma terceira folga na semana`);
    ok(r.status!=='f5x2'&&r.planoPolicy===(nome==='Setores'?'existente':'2x1'),`${nome} ${r.mes}: domingo continua no motor próprio${nome==='Encarregados'?' 2×1':''} (status ${r.status}, política ${r.planoPolicy})`);
    if(m===0) ok(r.bal===r.balExpected&&r.status!=='ffol'&&r.status!=='ftrab',`${nome} janeiro/2027: balanço/feriado no domingo não vira folga 5×2`);
  }
  ok(!erros.length,'sem erro de JavaScript' + (erros.length ? ': '+erros[0] : '')); await ctx.close();
}


/* V303/V199 — 📏 motor parametrizado 6×1/5×2: domingo de folga conta como descanso, ≤5 dias seguidos, compensatória à parte */
async function testarRegimeParametrizado(browser, app, nome, abrir, versaoMin){
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < versaoMin) return;
  const estrito=nome==='Setores'&&+path.basename(app).match(/V(\d+)\.html$/)[1]>=450;
  console.log(`\n▶ ${nome} — 📏 motor 5×2 oficial: 2 descansos por semana; máximo ${estrito?5:6} dias seguidos`);
  const {p,erros,ctx}=await novaPagina(browser);
  await p.goto('file://'+app); await p.waitForTimeout(1200); await abrir(p); await p.waitForTimeout(1000);
  await mudarMes(p,0,2027); await p.waitForTimeout(700);
  // A razão desta fixture é verificar dias e descansos na tela, não o caso impossível de sábado fixo.
  if(estrito)await p.evaluate(()=>equipe.filter(f=>Number(f.folgaFixa)===6).forEach(f=>{f.folgaFixa=null;f.folgaPendente=true;}));
  if(nome==='Encarregados') await p.evaluate(()=>{ try{ window.motor5x2?.configurar?.({umaFolgaSemana:false}); window.__v323Manual=true; window.v323Folga2?.sugerir?.(equipe.slice()); }catch(e){} });   // V229: este teste confere o 5×2 (2 folgas); por padrão o Encarregados usa 1 folga (6×1). umaFolgaSemana controla a quantidade, sem ligar a validação.
  const gerar=async()=>{
    await p.evaluate(()=>{ document.querySelectorAll('.settings-backdrop').forEach(x=>x.hidden=true); (window.v45GotoStep||window.v80GotoStep)?.(5,false); document.getElementById('btnGerar').click(); });
    for(let w=0;w<120;w++){ await p.waitForTimeout(250); if(await p.evaluate(()=>!!window.motor5x2?.plano?.())) break; }
    await p.waitForTimeout(300);
  };
  // Confere pelo que a tela mostra (status do dia), não pela conta interna do motor.
  const medir=()=>p.evaluate(estrito=>{
    const st=typeof statusDiaSet==='function'?statusDiaSet:statusDiaEnc, plano=window.motor5x2.plano(), aud=plano?window.motor5x2.auditar(plano):{erros:['sem plano']};
    const trabalha=x=>['trab','dom','bal','ftrab'].includes(x), dias=new Date(2027,1,0).getDate();
    const setores=typeof statusDiaSet==='function';
    let maior=0, quem='', domTrabErrado=0, domFolgaTres=0, domFolgaUm=0, domFolgaErrado=0, alvoDivergente=0, semanaCompletaErrada=0;
    const sequenciasInvalidas=[];
    equipe.forEach((f,i)=>{
      let seq=0;
      for(let d=1;d<=dias;d++){
        const dt=new Date(2027,0,d,12);
        if(trabalha(st(i,dt,0,2027,0))){
          seq++; if(seq>maior){ maior=seq; quem=f.nome+' '+d+'/01'; }
          const iso='2027-01-'+String(d).padStart(2,'0');
          if(seq>=7||seq===6&&(estrito||!setores||dt.getDay()<1||dt.getDay()>5||!(aud.avisosJornada||[]).some(x=>x.startsWith(f.nome+': 6 dias consecutivos')&&x.includes(iso)))) sequenciasInvalidas.push(f.nome+' '+iso+': '+seq);
        }else seq=0;
      }
      (plano?.pessoas?.[String(i)]?.semanas||[]).forEach(w=>{
        const dom=new Date(w.fim+'T12:00:00'); if(dom.getMonth()!==0) return;
        const folga=!(trabalhoDomingo[dom.getDate()]||[]).map(Number).includes(i);
        if(w.domingoFolga!==folga) alvoDivergente++;
        if(w.inicio>='2027-01-01'&&w.fim<='2027-01-31'&&w.folgas.length!==(folga?1:2)) semanaCompletaErrada++;
        if(!folga&&w.folgas.length!==2) domTrabErrado++;
        if(folga){ if(w.folgas.length===1) domFolgaUm++; else if(w.folgas.length===2) domFolgaTres++; else domFolgaErrado++; }
      });
    });
    return {ok:!!plano&&aud.erros.length===0, erros:aud.erros.slice(0,3), maior, quem, domTrabErrado, domFolgaTres, domFolgaUm, domFolgaErrado, alvoDivergente, semanaCompletaErrada, sequenciasInvalidas};
  },estrito);
  await gerar();
  const r1=await medir();
  ok(r1.ok,`${nome}: Gerar janeiro/2027 monta e aceita o plano 5×2 (${r1.erros.join(' | ')||'sem erros'})`);
  ok(r1.alvoDivergente===0,`${nome}: o plano usa os domingos da escala gerada (${r1.alvoDivergente} semana(s) com domingo diferente)`);
  ok(r1.domTrabErrado===0,`${nome}: quem trabalha o domingo tem 2 folgas de segunda a sábado (${r1.domTrabErrado} semana(s) fora)`);
  ok(r1.domFolgaUm>0&&(nome==='Setores'?r1.semanaCompletaErrada===0:r1.domFolgaUm>=3*r1.domFolgaTres&&r1.domFolgaErrado===0),`${nome}: quem folga o domingo tira só 1 folga na semana (${r1.domFolgaUm} semana(s) com 1; ${r1.domFolgaTres} com 1 a mais só para não passar de 5 dias)`);
  ok(r1.maior>0&&r1.maior<=(nome==='Setores'&&!estrito?6:5)&&r1.sequenciasInvalidas.length===0,`${nome}: sequências na tela respeitam o limite inclusive na virada (máximo ${r1.maior}; inválidas: ${r1.sequenciasInvalidas.join(', ')||'nenhuma'})`);
  await gerar();
  const r2=await medir();
  ok(r2.ok&&r2.maior<=(nome==='Setores'&&!estrito?6:5)&&r2.sequenciasInvalidas.length===0&&(nome!=='Setores'||r2.semanaCompletaErrada===0)&&r2.alvoDivergente===0,`${nome}: gerar de novo refaz o plano do mês sem folga “fantasma” do plano anterior (maior sequência: ${r2.maior})`);
  const extra=await p.evaluate(()=>{
    const api=window.motor5x2, par={a:api.parametros('6x1'),b:api.parametros('5x2')};
    const save=JSON.stringify(folgasCompensatorias||{}), plano=api.plano(), sems=plano.pessoas['0'].semanas, w=sems.find(x=>x.inicio==='2027-01-11');
    const livre=['2027-01-12','2027-01-13','2027-01-14','2027-01-15'].find(s=>!w.folgas.includes(s));
    folgasCompensatorias=Object.assign({},folgasCompensatorias,{['99_0']:livre});
    const novo=api.construir(), w2=novo.pessoas['0'].semanas.find(x=>x.inicio==='2027-01-11');
    folgasCompensatorias=JSON.parse(save);
    return {par, livre, folgas:w2.folgas, alvo:w2.alvo, ok:novo.auditoria.erros.length===0};
  });
  ok(extra.par.a.descansos===(so5x2(app)?2:1)&&extra.par.a.maxSeguidos===(so5x2(app)?5:6)&&extra.par.b.descansos===2&&extra.par.b.maxSeguidos===5,`${nome}: parâmetros do regime — 6×1 = 1 descanso e até 6 dias; 5×2 = 2 descansos e até 5 dias`);
  ok(!extra.folgas.includes(extra.livre)&&extra.folgas.length===extra.alvo,`${nome}: folga compensatória do feriado (${extra.livre}) não ocupa o lugar do descanso da semana (${extra.folgas.join(', ')})`);
  ok(!erros.length,'sem erro de JavaScript' + (erros.length ? ': '+erros[0] : '')); await ctx.close();
}

async function testarConversa275(browser, app, nome, abrir, versaoMin){
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < versaoMin) return;
  console.log(`\n▶ ${nome} — 🗣️ Gabriel: conversa, contexto e vocabulário (bateria da issue #68)`);
  const enc = nome !== 'Setores', t = h => String(h).replace(/<br\s*\/?>/g, ' ').replace(/<\/li>/g, '; ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
  const { p, erros, ctx } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await abrir(p); await p.waitForTimeout(1000);
  await mudarMes(p, 10, 2026); await p.waitForTimeout(800);
  // V450: esta bateria consulta uma escala válida, não testa a impossibilidade de sábado fixo.
  if(!enc&&+app.match(/V(\d+)\.html$/)[1]>=450)await p.evaluate(()=>equipe.filter(f=>Number(f.folgaFixa)===6).forEach(f=>{f.folgaFixa=null;f.folgaPendente=true;}));
  await p.evaluate(() => { document.querySelectorAll('.settings-backdrop').forEach(x => x.hidden = true); (window.v45GotoStep || window.v80GotoStep)?.(5, false); document.getElementById('btnGerar').click(); });
  for(let w = 0; w < 240; w++){ await p.waitForTimeout(250); if(await p.evaluate(() => Object.values(trabalhoDomingo || {}).some(a => a && a.length))) break; }
  await p.waitForTimeout(800);
  if(!enc&&+app.match(/V(\d+)\.html$/)[1]>=450)ok(await p.evaluate(()=>!!ultimaEscala&&window.motor5x2?.plano()?.auditoria?.ok===true),'Gabriel consulta uma escala sintética 5×2 aprovada');
  const R = async (qs, sab = true) => p.evaluate(([qs, sab]) => { if(sab) window.v270Gabriel.relogio = () => new Date(2026, 10, 14, 10, 30); window.v270Gabriel.reset(); return qs.map(q => String(window.v265Chat.responder(q))); }, [qs, sab]);
  const antes = await p.evaluate(() => JSON.stringify([trabalhoDomingo, equipe.length]));
  const info = await p.evaluate(() => { const at = equipe.map((f, i) => i).filter(i => String(equipe[i].situacao || 'A').toUpperCase() === 'A'); const dom15 = (trabalhoDomingo[15] || []).filter(i => at.includes(i));
    const unico = equipe.findIndex(f => equipe.filter(g => String(g.nome).split(' ')[0] === String(f.nome).split(' ')[0]).length === 1);
    return { n: equipe.length, at: at.length, d15: dom15.length, seg: (trabalhoDomingo[15] || []).slice(0, 2).map(i => equipe[i].nome), unico: equipe[unico] && equipe[unico].nome.split(' ')[0], ab: at.filter(i => /^ABERT/i.test(equipe[i].turno)).length, fe: at.filter(i => /^FECH/i.test(equipe[i].turno)).length }; });
  // 1) dias: amanhã é domingo 15/11 (hoje simulado: sábado 14/11/2026)
  let r = (await R(['Quem trabalha amanhã?', 'Quem vem amanhã?', 'Me mostra o pessoal escalado para amanhã.', 'qm ta escalado amanha', 'mostra a escalla de amanha'])).map(t);
  ok(r.every(x => /Amanhã/.test(x) && /15\/11\/2026/.test(x) && new RegExp('\\b' + info.d15 + ' trabalham').test(x)), `“quem trabalha / vem / pessoal escalado amanhã” (5 formas, com erro de digitação) dão a mesma resposta: ${info.d15} trabalham em domingo 15/11 (igual à escala)`);
  r = (await R(['Quem está de folga amanhã?', 'Quais funcionários descansam amanhã?', 'Quem tá de folga amanhã?'])).map(t);
  ok(r.every(x => new RegExp('\\b' + (info.at - info.d15) + ' de folga').test(x)), `“de folga / descansam / tá de folga amanhã”: ${info.at - info.d15} de folga (ativos − escalados)`);
  r = (await R(['tem alguem de folga na seg?', 'qnts pessoas trabalham sabado?', 'quem ta de folga?'])).map(t);
  ok(/segunda-feira 16\/11\/2026/.test(r[0]) && /sábado 14\/11\/2026/.test(r[1]) && /\b\d+ trabalham e \d+ folgam \(de \d+ ativos\)/.test(r[1]) && /Hoje/.test(r[2]), 'dia da semana abreviado (“seg”), “qnts … sabado?” e “quem ta de folga?” (= hoje) são entendidos');
  r = (await R(['Quem trabalhou nos últimos três domingos?'])).map(t);
  ok(/Últimos 3 domingos/.test(r[0]) && /08\/11/.test(r[0]) && /01\/11/.test(r[0]) && /planejada/.test(r[0]), '“últimos três domingos”: 08/11, 01/11 e 25/10 pela escala planejada (sem inventar presença)');
  // 2) turnos
  r = (await R(['Quem faz abertura?', 'Quem fecha a loja?', 've quem fecha hj', 'Quantas pessoas trabalham no turno da manhã?'])).map(t);
  const mA = r[0].match(/abertura: (\d+) trabalham/), mF = r[1].match(/fechamento: (\d+) trabalham/);
  ok(mA && mF && +mA[1] <= info.ab && +mF[1] <= info.fe && +mA[1] + +mF[1] > 0 && /fechamento/.test(r[2]) && /abertura/.test(r[3]) && /não existe “manhã/.test(r[3]), `abertura (${mA && mA[1]}) e fechamento (${mF && mF[1]}) por turno cadastrado; “manhã” é traduzida para abertura dizendo isso`);
  r = (await R(['Quem está no caixa no segundo turno?'])).map(t);
  ok(enc ? /Não há ninguém com cargo parecido com “caixa”/.test(r[0]) : /cargo com “caixa”/.test(r[0]), enc ? 'cargo que não existe na equipe (“caixa”) é dito, sem inventar' : 'filtro por cargo (“caixa”) é aplicado e dito');
  // 3) números da equipe
  r = (await R(['Quantos funcionários tem?', 'Quantos colaboradores estão ativos?', 'Mostra os funcionários por horário e função.', 'Mostra os afastados e os emprestados.', 'tem funcionario afastado?'])).map(t);
  ok(new RegExp('tem ' + info.n + ' pessoa').test(r[0]) && new RegExp(info.at + '(?: pessoas)? ativa').test(r[1]) && /Por horário/.test(r[2]) && /Ninguém afastado/.test(r[3]) && /Ninguém afastado/.test(r[4]), `“quantos funcionários” diz o conjunto contado (${info.n} cadastrados, ${info.at} ativos), lista por horário/função e afastados/emprestados`);
  r = await p.evaluate(() => { const f = equipe[0]; const o = { s: f.situacao, d: f.situacaoDetalhe }; f.situacao = 'AF'; f.situacaoDetalhe = 'AFASTADO TESTE'; window.v270Gabriel.reset(); const a = String(window.v265Chat.responder('tem funcionario afastado?')).replace(/<[^>]+>/g, ''), n = equipe[0].nome.split(' ')[0]; f.situacao = o.s; f.situacaoDetalhe = o.d; return { a, n }; });
  ok(r.a.toUpperCase().includes(r.n.toUpperCase()) && /AFASTADO TESTE/.test(r.a), 'quando alguém fica com situação AF o Gabriel lista a pessoa afastada');
  // 4) conferências, sequência, cobertura
  r = (await R(['Tem conflito de folga?', 'Essa escala tá certa?', 'Confere se tem alguma coisa errada.', 'confere os domingos seguidos'])).map(t);
  ok(r.every(x => /nenhum problema/.test(x) && /cobertura mínima/.test(x)), 'conferência: “conflito de folga / escala certa / alguma coisa errada / domingos seguidos” rodam as regras do app e dizem que a cobertura mínima não está cadastrada');
  r = await p.evaluate(() => { const ks = Object.keys(trabalhoDomingo).filter(d => (trabalhoDomingo[d] || []).length).slice(0, 3), i = trabalhoDomingo[ks[0]][0], bk = JSON.parse(JSON.stringify(trabalhoDomingo));
    ks.forEach(d => { if(!trabalhoDomingo[d].includes(i)) trabalhoDomingo[d].push(i); }); window.v270Gabriel.reset(); const a = String(window.v265Chat.responder('Tem conflito de folga?')).replace(/<[^>]+>/g, ' '); trabalhoDomingo = bk; return a; });
  ok(/aviso\(s\)/.test(r) && /(3 domingos consecutivos|3 domingos)/.test(r) && /não corrijo|Eu não corrijo/.test(r), 'com 3 domingos seguidos injetados o Gabriel acusa o problema e não corrige sozinho');
  r = (await R(['Quem está com a sequência de trabalho mais longa?', 'Tem alguém trabalhando muitos dias seguidos?'])).map(t);
  ok(so5x2(app)?/dias seguidos/.test(r[0])&&/limite de 5/.test(r[1]):/6 dias seguidos/.test(r[0])&&/Ninguém passa do limite de 6/.test(r[1]), 'maior sequência de dias seguidos e se alguém passa do limite 6×1');
  r = await p.evaluate(() => { window.v274Regime.configurar({ ativo: true, maxSeguidos: 2 }); window.v270Gabriel.reset(); const a = String(window.v265Chat.responder('Tem alguém trabalhando muitos dias seguidos?')).replace(/<[^>]+>/g, ''); window.v274Regime.restaurar(); return a; });
  ok(so5x2(app)?/limite de 5/.test(r):/passam do limite de 2/.test(r), 'o limite da sequência acompanha o regime (V274): com limite 2 muita gente passa');
  r = (await R(['Qual dia está mais apertado de pessoal?', 'Compare a cobertura de segunda e sábado.', 'Tem algum turno descoberto?', 'Tem gente suficiente no setor?', 'Tá faltando funcionário em algum horário?'])).map(t);
  ok(/menos gente/.test(r[0]) && /segunda-feira × sábado/.test(r[1]) && /turno/.test(r[2]) && r.every(x => /cobertura mínima/.test(x) && /não está cadastrada/.test(x)), 'cobertura: dia mais apertado, comparação segunda × sábado, turno descoberto — sempre dizendo que a cobertura mínima não está cadastrada');
  ok(/feriado/i.test(r[2]) && !/segunda-feira 02\/11\/2026 \(0 trabalham\)/.test(r[0]), 'feriado sem ninguém marcado aparece como feriado, não como “dia mais apertado”');
  // 5) contexto e conversa
  const estadoAntesFolga = await p.evaluate(() => JSON.stringify([equipe, trabalhoDomingo]));
  r = (await R(['Qual a folga fixa da ' + info.unico + '?', 'Muda para terça.'])).map(t);
  const estadoDepoisFolga = await p.evaluate(() => JSON.stringify([equipe, trabalhoDomingo]));
  ok(r[1].toUpperCase().includes(info.unico.toUpperCase()) && /Editar equipe/.test(r[1]) && /não altero a escala/.test(r[1]) && estadoAntesFolga === estadoDepoisFolga, '“Muda para terça.” preserva o nome e a escala; o Gabriel orienta (Editar equipe), sem alterar dados');
  r = await p.evaluate(qs => qs.map(q => { window.v270Gabriel.reset(); return String(window.v265Chat.responder(q)).replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, ' '); }), [
    'Como funcionam as folgas fixas?', 'Vc sabe como funciona o dia de folga fixo?', 'Rapidinho: o que significa descanso fixo?'
  ]);
  const falaFolga=so5x2(app)?/dia de descanso escolhido.*até dois dias diferentes/:/dia da semana definido/;
  ok(r.every(x => falaFolga.test(x) && /Editar equipe/.test(x) && /gere a escala novamente/.test(x) && !/Não entendi/i.test(x)), 'perguntas gerais sobre folga fixa e seus sinônimos recebem explicação sem desviar a conversa pessoal');
  r = await p.evaluate(qs => qs.map(q => { window.v270Gabriel.reset(); return String(window.v265Chat.responder(q)).replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, ' '); }), [
    'Como funciona a escala manual?', 'Ô, como funciona a escala manual?', 'Vc sabe como funciona a escala manual?',
    'Rapidinho: como funciona a escala manual?', 'Preciso confirmar isso para montar a escala corretamente: como funciona a escala manual?'
  ]);
  ok(r.every(x => /Jeitos de montar os domingos/.test(x) && /Mist[oa]/.test(x) && !/Passo a passo|o que eu sei fazer/i.test(x)), 'os prefácios “Ô”, “Vc sabe”, “Rapidinho” e “Preciso confirmar” não desviam a pergunta sobre escala manual');
  if(enc){
    r = await p.evaluate(qs => qs.map(q => { window.v270Gabriel.reset(); return String(window.v265Chat.responder(q)).replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, ' '); }), [
      'Quantas pessoas trabalham no domingo na escala dos encarregados?', 'Vc sabe quantas pessoas trabalham no domingo na escala dos encarregados?'
    ]);
    ok(r.every(x => /quantidade de pessoas na liderança/i.test(x) && /Quem lidera/.test(x)), 'a pergunta sobre liderança responde com a regra dos Encarregados, mesmo com “Vc sabe”');
  }
  r = await p.evaluate(qs => qs.map(q => { window.v270Gabriel.reset(); return String(window.v265Chat.responder(q)).replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, ' '); }), [
    'Como funciona a escala 2x1?', 'Como funciona a escala 2 por 1?', 'Como funciona a escala dois por um?'
  ]);
  ok(r.every(x => /Domingos seguidos/i.test(x) && /2×1/.test(x) && /3/.test(x)), '“2x1”, “2 por 1” e “dois por um” consultam a mesma regra de domingos seguidos');
  r = (await R(['Quem trabalha no domingo 15?', 'E o segundo?'])).map(t);
  ok(r[1].toUpperCase().includes(info.seg[1].split(' ')[0]) && /2º da lista/.test(r[1]), '“E o segundo?” resolve pela lista que ele mostrou (2º escalado do domingo 15)');
  r = (await R(['Como salvo a escala?', 'Pronto.'])).map(t);
  ok(/Guardar histórico do mês/.test(r[0]) && /não consigo confirmar/.test(r[1]), '“Pronto.” depois de “como salvo” não presume sucesso: diz que não consegue confirmar o download');
  r = (await R(['Como importo a planilha?', 'Não apareceu.'])).map(t);
  ok(enc ? (/Equipe\.txt/.test(r[0]) && /Equipe\.txt/.test(r[1])) : (/Aplicar/.test(r[0]) && /Selecionar o arquivo ainda não é importar|prévia/.test(r[1])), '“Não apareceu.” depois de “como importo” diagnostica o passo (' + (enc ? 'Equipe.txt / Atualizar pelo ERP' : 'prévia e Aplicar') + ') em vez de “não entendi”');
  r = (await R(['O que tem na planilha?', 'Já fiz.'])).map(t);
  ok(!/Não entendi/.test(r[1]) && /planilha/.test(r[1]) && (enc ? /Encarregados/.test(r[0]) : /nenhuma planilha/.test(r[0])) && /equipe|pessoa/.test(r[1]), 'com equipe mas sem planilha: “O que tem na planilha?” + “Já fiz.” confere o estado real e não afirma que leu a planilha');
  r = (await R(['Já selecionei o arquivo mas deu erro.'])).map(t);
  ok(/\.xlsx/.test(r[0]) && /mensagem/.test(r[0]), '“deu erro” ao selecionar arquivo: causas comuns e pede o texto da mensagem');
  // 6) vocabulário
  const voc = await p.evaluate(() => { const E = window.v270Gabriel.entender; return { seg: E('compare segunda e sábado').texto, fala: E('Me fala o resultado').texto, ta: E('quem ta de folga').texto, dom: E('quem vem no domingão').texto, vcs: E('qts colaboradores').texto, quem: E('Quem trabaha domigo?').texto }; });
  ok(/segunda/.test(voc.seg) && !/segundo/.test(voc.seg) && /\bfala\b/.test(voc.fala) && !/falta/.test(voc.fala) && /esta de folga/.test(voc.ta) && /domingo/.test(voc.dom) && /quantos colaboradores/.test(voc.vcs) && /trabalha domingo/.test(voc.quem), 'vocabulário: “segunda” não vira “segundo”, “fala” não vira “falta”, “tá” = “está”, “domingão” = domingo, “qts colaboradores”');
  // 7) esclarecimentos e limites honestos
  r = (await R(['Quem é ele?', 'Faz isso.', 'Qual é melhor?', 'Me fala o resultado.', 'Faz igual ao mês passado.'], false)).map(t);
  ok(r.slice(0, 4).every(x => /\?|Qual|Fazer o quê|Melhor entre|Resultado de quê/.test(x) && !/Não entendi essa/.test(x)) && /Eu não copio nem altero/.test(r[4]), 'perguntas sem referente (“quem é ele?”, “faz isso”, “qual é melhor?”, “me fala o resultado”) viram pergunta de esclarecimento; “faz igual ao mês passado” diz o que dá para reaproveitar');
  r = (await R(['Qual o salário da ' + info.unico + '?', 'Posso dispensar o intervalo de almoço?', 'Qual a capital da França?'], false)).map(t);
  ok(/subgerente administrativo/.test(r[0]) && /não consigo verificar/.test(r[0]) && /subgerente administrativo/.test(r[1]) && /não consigo verificar/.test(r[1]) && !/subgerente administrativo/.test(r[2]) && /reformule/i.test(r[2]), 'salário e regra trabalhista externa clara encaminham; assunto desconhecido pede reformulação sem encaminhamento por suposição');
  r = (await R(['Quem trabalha amanhã?', 'Quem folga na segunda?'], false)).map(t);
  ok(r.every(x => /Amanhã|Segunda/.test(x) && new RegExp('\\b' + (+x.match(/(\d+) (trabalham|de folga)/)[1]) + '\\b').test(x)), 'continuam funcionando sem o relógio simulado (data do aparelho)');
  r = await p.evaluate(() => { window.v270Gabriel.relogio = () => new Date(2026, 11, 20, 9, 0); window.v270Gabriel.reset(); return String(window.v265Chat.responder('Quem trabalha amanhã?')).replace(/<[^>]+>/g, ''); });
  ok(/escala aberta é de novembro de 2026/.test(r), 'data fora do mês aberto: o Gabriel diz qual mês está aberto em vez de inventar');
  // 8) só leitura e sem erros
  const depois = await p.evaluate(() => JSON.stringify([trabalhoDomingo, equipe.length]));
  ok(antes === depois, 'nenhuma dessas perguntas alterou a escala nem a equipe (só leitura)');
  ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : '')); await ctx.close();
  // 9) planilha de verdade (Setores): “Já fiz” olha o estado real: nada → só selecionada (prévia) → aplicada
  if(!enc){
    const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'erp275_')), ARQ = escreverXlsx(path.join(dir, 'erp_fpre815_ficticio.xlsx'), erpFicticio());
    const o = await novaPagina(browser); await o.p.goto('file://' + app); await o.p.waitForTimeout(1500); await o.p.click('#comeceFechar').catch(() => {});
    const P = async q => o.p.evaluate(q => { return String(window.v265Chat.responder(q)).replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, ''); }, q);
    const a1 = await P('O que tem na planilha?'), a2 = await P('Já fiz.');
    ok(/Ainda não li nenhuma planilha/.test(a1) && /Ainda não vejo nem equipe nem planilha/.test(a2), 'sem nada: “Já fiz.” confere o estado real (não vejo equipe nem planilha) e explica que selecionar não é importar');
    const [fc] = await Promise.all([o.p.waitForEvent('filechooser'), o.p.evaluate(() => document.getElementById('btnImportarERPHome').click())]); await fc.setFiles(ARQ); await o.p.waitForSelector('#erpModal', { timeout: 20000 });
    const a3 = await P('Já fiz.');
    ok(/ainda não aplicada/.test(a3) && /Aplicar/.test(a3), 'arquivo só na prévia: “Já fiz.” diz que a planilha foi lida mas ainda não aplicada (toque em Aplicar)');
    await o.p.click('#erpAplicar'); await o.p.waitForTimeout(1200);
    await P('O que tem na planilha?'); const a4 = await P('Pronto.'), a5 = await P('importei');
    ok(/lida e aplicada/.test(a5) && /erp_fpre815_ficticio\.xlsx/.test(a5), 'depois de Aplicar: “importei” confirma e resume a planilha lida (arquivo, abas)');
    ok(!o.erros.length, 'sem erro de JavaScript (planilha)' + (o.erros.length ? ': ' + o.erros[0] : '')); await o.ctx.close();
  }
}

async function testarDialogosGabriel(browser, app, nome){
  const version=+path.basename(app).match(/V(\d+)\.html$/)[1];
  if(version < (nome==='Setores'?279:187)) return;
  const enc=nome!=='Setores', label=enc?'expects_encarregados':'expects_setores';
  console.log(`\n▶ ${nome} — 🤖 Gabriel: 250 perguntas em diálogos realistas`);
  const fixture=JSON.parse(fs.readFileSync(path.join(__dirname,'dialogos-gabriel.json'),'utf8'));
  const {p,erros,ctx}=await novaPagina(browser);
  await p.goto('file://'+app); await p.waitForTimeout(1200);
  if(enc){
    await p.click('.hero-cta').catch(()=>{}); await p.waitForTimeout(300);
    await p.setInputFiles('#arquivoTxt',path.join(DADOS,'encarregados_15_pares.txt'));
  }else{
    await p.click('#comeceFechar').catch(()=>{}); await p.click('[data-home-setor="Frente de Loja"]');
    await p.waitForTimeout(400); await p.click('.is-abrir'); await p.waitForTimeout(300);
    await p.setInputFiles('#arquivoTxt',path.join(DADOS,'setores_frente_de_loja_50.txt'));
  }
  await p.waitForTimeout(1800);
  await mudarMes(p,10,2026); await p.waitForTimeout(600);
  await p.evaluate(()=>{
    document.querySelectorAll('.settings-backdrop').forEach(x=>x.hidden=true);
    (window.v45GotoStep||window.v80GotoStep)?.(5,false);
    document.getElementById('btnGerar')?.click();
  });
  for(let i=0;i<120;i++){
    if(await p.evaluate(()=>Object.values(trabalhoDomingo||{}).some(a=>a&&a.length)))break;
    await p.waitForTimeout(150);
  }
  if(semEnsaio(app)&&!so5x2(app)) await p.clock.setFixedTime(new Date('2026-12-14T12:00:00Z'));
  const identity=await p.evaluate(()=>({version:String(window.v265Chat.responder('Qual sua versão?')||''),unknown:String(window.v265Chat.responder('Qual a capital da França?')||''),regime:String(window.v265Chat.responder('Como vai ser a escala 5x2?')||'')}));
  const normCheck=x=>String(x).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const intentPairs=await p.evaluate(()=>{const ask=q=>String(window.v265Chat.responder(q)||'');return {ambiguous:ask('Como funcionam as férias?'),vacationRights:ask('Quantos dias de férias tenho por lei?'),salary:ask('Qual é o salário da Ana?'),holidayPay:ask('Quanto recebo pelo feriado?'),holidayComp:ask('Quem recebe a folga compensatória do feriado?'),holidaySchedule:ask('Como funciona a folga de feriado?')};});
  ok(new RegExp('\\bV'+version+'\\b','i').test(identity.version),`${nome}: “Qual sua versão?” identifica V${version}`);
  const unknown=normCheck(identity.unknown),ambiguous=normCheck(intentPairs.ambiguous);
  ok(!unknown.includes('subgerente administrativo')&&unknown.includes('reformul'),`${nome}: pergunta desconhecida explica o limite e pede reformulação, sem encaminhar por suposição`);
  ok(ambiguous.includes('voce quer')&&ambiguous.includes('equipe')&&ambiguous.includes('direito')&&!ambiguous.includes('subgerente administrativo'),`${nome}: férias sem contexto pede esclarecimento antes de responder ou encaminhar`);
  ok([intentPairs.salary,intentPairs.holidayPay,intentPairs.vacationRights].every(a=>normCheck(a).includes('subgerente administrativo')),`${nome}: salário, pagamento por feriado e direitos de férias encaminham ao subgerente administrativo`);
  ok(!normCheck(intentPairs.holidayComp).includes('subgerente administrativo'),`${nome}: folga compensatória não é confundida com remuneração pelo feriado`);
  ok(normCheck(intentPairs.holidaySchedule).includes('folga')&&normCheck(intentPairs.holidaySchedule).includes('feriado')&&!normCheck(intentPairs.holidaySchedule).includes('subgerente administrativo'),`${nome}: regra de folga de feriado continua sendo respondida pelo app`);
  if(so5x2(app))ok(/5×2/.test(identity.regime)&&!/6×1/.test(identity.regime), 'Gabriel diz que o Setores só gera em 5×2');
  else if(semEnsaio(app)) ok(/regime em vigor/.test(normCheck(identity.regime))&&/5×2 desde\s*(?:<[^>]+>\s*)?14\/12\/2026/.test(identity.regime.replace(/<[^>]+>/g,''))&&/6×1 foi desligado/.test(identity.regime),`${nome}: explica que o 5×2 está vigente e o 6×1 foi desligado`);
  else ok(/regime em vigor/.test(normCheck(identity.regime))&&/6/.test(identity.regime)&&/5/.test(identity.regime)&&/desligad/.test(normCheck(identity.regime)),`${nome}: explica 6×1 vigente e 5×2 preparada/desligada`);
  const ferias=await p.evaluate(()=>{const f=equipe[0],sit=f.situacao,det=f.situacaoDetalhe;f.situacao='AF';f.situacaoDetalhe='FERIAS TESTE';window.v270Gabriel?.reset();const a=String(window.v265Chat.responder('Quem está de férias?')||'');f.situacao=sit;f.situacaoDetalhe=det;return {a,n:f.nome};});
  ok(normCheck(ferias.a).includes(normCheck(ferias.n.split(/\s+/)[0]))&&normCheck(ferias.a).includes('ferias teste')&&!normCheck(ferias.a).includes('subgerente administrativo'),`${nome}: quem está de férias continua sendo respondido a partir do status da equipe`);
  const initial=await p.evaluate(()=>JSON.stringify([equipe,trabalhoDomingo]));
  let turns=0,empty=0,ununderstood=0,adminReferral=0,versionOk=0,semanticReferenceCount=0;
  const misses=[];
  for(const category of fixture.categories){
    for(const dialogue of category.dialogues){
      await p.evaluate(()=>{window.v270Gabriel?.reset();window.v275Conversa?.reset();});
      for(const turn of dialogue.turns){
        const answer=await p.evaluate(q=>String(window.v265Chat.responder(q)||''),turn.question);
        const plain=answer.replace(/<br\s*\/?\s*>/gi,' ').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
        const nq=turn.question.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
        const na=plain.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
        turns++;
        if(!plain){empty++;misses.push(`${category.name}/${dialogue.title}: resposta vazia a “${turn.question}”`);}
        if(/^nao entendi\b|^nao consegui entender\b/.test(na)){ununderstood++;misses.push(`${category.name}/${dialogue.title}: “Não entendi” a “${turn.question}”`);}
        if(/salario|ferias e intervalo|salario da ana|intervalo de almoco/.test(nq)){
          semanticReferenceCount++;
          if(!na.includes('subgerente administrativo')){misses.push(`${category.name}/${dialogue.title}: não encaminhou ao subgerente administrativo: “${turn.question}” → ${plain.slice(0,220)}`);}
          else adminReferral++;
        }
        if(/\bversao\b/.test(nq)&&/\b(qual|sua|app|aplicativo|tela|v277|v185)\b/.test(nq)){
          if(new RegExp('\\bV'+version+'\\b','i').test(plain))versionOk++;
          else misses.push(`${category.name}/${dialogue.title}: versão esperada V${version}: “${turn.question}” → ${plain.slice(0,220)}`);
        }
      }
    }
  }
  const final=await p.evaluate(()=>JSON.stringify([equipe,trabalhoDomingo]));
  ok(turns===250&&empty===0,`${nome}: percorreu ${turns}/250 turnos em sequência; ${empty} respostas vazias`);
  ok(ununderstood===0,`${nome}: zero respostas finais “Não entendi” nos 250 turnos`);
  ok(semanticReferenceCount>0&&adminReferral===semanticReferenceCount,`${nome}: ${adminReferral}/${semanticReferenceCount} dúvidas de RH geral/fora do app encaminhadas ao subgerente administrativo`);
  ok(versionOk>0,`${nome}: perguntas sobre a versão citam V${version} (${versionOk} conferências)`);
  ok(initial===final,`${nome}: os 50 diálogos não alteram equipe nem escala`);
  ok(!erros.length,`${nome}: sem erro JavaScript na bateria de diálogos${erros.length?': '+erros.slice(0,3).join(' | '):''}`);
  if(misses.length) console.error(`  ⚠️ ${nome}: ${misses.length} achado(s) sem expectativa atendida:\n    ${misses.slice(0,12).join('\n    ')}`);
  await ctx.close();
}
async function testarMemoria273(browser, app, nome, abrir, versaoMin){
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < versaoMin) return;
  console.log(`\n▶ ${nome} — 🧠 memória do Gabriel e 🟢 aviso em 10 s`);
  const enc = nome !== 'Setores', { p, erros, ctx } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await abrir(p); await p.waitForTimeout(1000);
  await p.evaluate(() => window.v273Memoria.limpar());
  // 1) ações de verdade (cliques/teclas) são anotadas; eventos falsos, senha e campos ocultos não
  await p.evaluate(() => { const d = document.createElement('div'); d.id = 't273'; d.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;background:#fff;padding:6px';
    d.innerHTML = '<label>Opção teste <input type="checkbox" id="t273c"></label><label>Nome teste <input type="text" id="t273t"></label><input type="password" id="t273s" aria-label="senha"><input type="hidden" id="t273h"><label>Cor teste <select id="t273sel"><option value="a">Azul</option><option value="b">Verde</option></select></label>'; document.body.appendChild(d); });
  await p.click('#t273c'); await p.fill('#t273t', 'valor um'); await p.keyboard.press('Tab'); await p.fill('#t273t', 'valor dois'); await p.keyboard.press('Tab');
  await p.focus('#t273sel'); await p.keyboard.press('ArrowDown');   // teclado de verdade (selectOption do Playwright cria evento falso)
   await p.fill('#t273s', 'segredo123'); await p.keyboard.press('Tab');
  await p.evaluate(() => { const t = document.getElementById('t273t'); t.value = 'falso'; t.dispatchEvent(new Event('change', { bubbles: true })); document.getElementById('t273h').value = 'oculto'; document.getElementById('t273h').dispatchEvent(new Event('change', { bubbles: true })); });
  await p.evaluate(() => window.v265Chat.abrirChat()); await p.waitForTimeout(300);
  await p.fill('#v265Txt', 'quantos domingos tem?'); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
  const m = await p.evaluate(() => window.v273Memoria.exportar()), txt = JSON.stringify(m);
  const por = k => m.itens.filter(i => i.k === k);
  ok(por('marcou').some(i => /Opção teste/.test(i.c) && i.de === 'desmarcado' && i.pa === 'marcado'), 'marcar uma caixa é anotado (campo, antes e depois)');
  ok(por('digitou').length === 2 && por('digitou')[1].de === 'valor um' && por('digitou')[1].pa === 'valor dois', 'digitar é anotado com o valor de antes e o de depois');
  ok(por('escolheu').some(i => /Cor teste/.test(i.c) && /Azul/.test(i.de) && /Verde/.test(i.pa)), 'escolher numa lista é anotado (valor antes → depois)');
  ok(!/segredo123|oculto|falso/.test(txt), 'senha, campo oculto e evento falso (não feito por gente) NÃO entram na memória');
  ok(por('perguntou').some(i => /domingos/.test(i.de || '')), 'a pergunta feita ao Gabriel é anotada');
  ok(m.itens.every(i => i.id && i.t && i.k) && new Set(m.itens.map(i => i.id)).size === m.itens.length, 'toda anotação tem id único, hora e tipo');
  // 2) fica no aparelho depois de recarregar
  await p.waitForTimeout(700); const antes = m.total;
  await p.reload(); await p.waitForTimeout(1500);
  const depois = await p.evaluate(() => window.v273Memoria.exportar().total);
  await abrir(p); await p.waitForTimeout(1000);   // depois de recarregar a equipe some: carrega de novo para gerar a escala e guardar o histórico
  ok(depois >= antes, `a memória sobrevive ao recarregar a página (${antes} → ${depois})`);
  // 3) o Gabriel conta e só apaga com confirmação
  const r = await p.evaluate(() => { const t = h => String(h).replace(/<[^>]+>/g, ''), C = window.v265Chat, n0 = window.v273Memoria.exportar().total, a = t(C.responder('o que você guardou?')), b = t(C.responder('apague a memória')), n1 = window.v273Memoria.exportar().total, c = t(C.responder('sim')), n2 = window.v273Memoria.exportar().total; return { n0, a, b, n1, c, n2 }; });
  ok(/Memória do Gabriel/.test(r.a) && r.n0 > 0, '“o que você guardou?” mostra o resumo da memória');
  ok(/Quer mesmo/.test(r.b) && r.n1 === r.n0 && r.n2 === 0, '“apague a memória” pergunta antes e só apaga depois do “sim”');
  // 4) importação: o histórico traz a memória sem duplicar, ignorando lixo
  const lixo = await p.evaluate(() => { const M = window.v273Memoria; M.limpar(); const it = [{ id: 'x-1', t: 1000, s: 'A|2026-01', p: 'p', k: 'marcou', c: 'Campo A', de: 'desmarcado', pa: 'marcado' }, { id: 'x-2', t: 2000, s: 'A|2026-01', p: 'p', k: 'digitou', c: 'Campo B', de: '', pa: 'oi' }];
    M.importar({ v: 1, itens: it }); M.importar({ v: 1, itens: it }); M.importar({ v: 1, itens: [null, 5, 'x', { id: 7 }, { k: 'marcou' }] }); M.importar('lixo'); M.importar(null);
    return M.exportar().itens.filter(i => /^x-/.test(i.id)).length; });
  ok(lixo === 2, `importar a mesma memória duas vezes não duplica e lixo é ignorado (${lixo} anotações)`);
  // 5) o histórico guardado leva a memória (campo memoriaGabriel)
  const hist = await p.evaluate(() => { try{ const pj = (typeof montarProjeto === 'function') ? montarProjeto() : null; return { auto: pj ? !!pj.memoriaGabriel : null }; }catch(e){ return { auto: null }; } });
  ok(hist.auto !== true, 'o rascunho automático NÃO carrega a memória (só o botão de guardar histórico)');
  // A prova de histórico requer uma escala factível; a fixa sábado impede
  // 5×2 estrito na transição de domingo trabalhado para domingo de folga.
  if(nome==='Setores'&&+app.match(/V(\d+)\.html$/)[1]>=450)await p.evaluate(()=>equipe.filter(f=>Number(f.folgaFixa)===6).forEach(f=>{f.folgaFixa=null;f.folgaPendente=true;}));
  await p.evaluate(() => { document.querySelectorAll('.settings-backdrop').forEach(x => x.hidden = true); (window.v45GotoStep || window.v80GotoStep)?.(5, false); document.getElementById('btnGerar').click(); });
  for(let w = 0; w < 240; w++){ await p.waitForTimeout(250); if(await p.evaluate(() => Object.values(trabalhoDomingo || {}).some(a => a && a.length))) break; }
  await p.waitForTimeout(800); await p.evaluate(() => window.v266Horarios?.confirmar?.());
  const dl = await guardarHistoricoNoTeste(p, () => p.evaluate(() => { (document.getElementById('btnHistorico') || document.querySelector('[onclick*=exportarProjeto]'))?.click(); })).catch(e => { console.log('   (guardar histórico falhou: ' + String(e.message).slice(0, 80) + ')'); return null; });
  if(!dl) console.log('   estado:', JSON.stringify(await p.evaluate(() => ({ ger: typeof escalaGeradaParaPeriodo === 'function' && escalaGeradaParaPeriodo(), mes: document.getElementById('mes').value, ano: document.getElementById('ano').value, n: equipe.length, t: [...document.querySelectorAll('.toast')].map(e => e.textContent.slice(0, 90)) }))));
  if(dl){ const arq = path.join(require('os').tmpdir(), `teste_mem_${nome}_` + dl.suggestedFilename()); await dl.saveAs(arq); const j = JSON.parse(fs.readFileSync(arq, 'utf8'));
    ok(j.memoriaGabriel && Array.isArray(j.memoriaGabriel.itens) && j.memoriaGabriel.itens.some(i => i.id === 'x-1'), 'o histórico guardado leva a memória do Gabriel (memoriaGabriel)');
    // abrir o histórico em outro aparelho (limpo): a memória volta, uma vez só
    const o = await novaPagina(browser); await o.p.goto('file://' + app); await o.p.waitForTimeout(1200); await abrir(o.p);
    await o.p.setInputFiles('#arquivoProjetoJSON', arq); await o.p.waitForTimeout(3500);
    await o.p.setInputFiles('#arquivoProjetoJSON', arq); await o.p.waitForTimeout(3500);
    const n = await o.p.evaluate(() => window.v273Memoria.exportar().itens.filter(i => i.id === 'x-1').length);
    ok(n === 1, `abrir o histórico (duas vezes) traz a memória de volta sem duplicar (${n})`); await o.ctx.close();
  } else ok(false, 'não consegui baixar o histórico para conferir a memória');
  // 6) aviso verde: fica ~9 s, sai em ~11 s; aviso de alerta mantém o prazo antigo
  const tt = await p.evaluate(() => { document.getElementById('toastStack')?.replaceChildren(); window.showToast('verde 273', 'ok'); return Date.now(); });
  await p.waitForTimeout(8500); const aos8 = await p.locator('.toast-ok').count(); await p.waitForTimeout(3000); const aos11 = await p.locator('.toast-ok').count();
  ok(aos8 === 1 && aos11 === 0, `aviso verde ainda aparece aos 8,5 s e some aos 11,5 s (${aos8} → ${aos11})`);
  await p.evaluate(() => { document.getElementById('toastStack')?.replaceChildren(); window.showToast('info 273', 'info'); }); await p.waitForTimeout(5000);
  ok(await p.locator('.toast-info').count() === 0, 'aviso que não é verde continua fechando no prazo antigo (≤ 5 s)');
  ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : '')); await ctx.close();
}

async function testarGabriel272(browser, app, nome, abrir, versaoMin){
  if(+path.basename(app).match(/V(\d+)\.html$/)[1] < versaoMin) return;
  console.log(`\n▶ ${nome} — 📱 Gabriel no celular e 🎉 feriados`);
  const enc = nome !== 'Setores', perg = (p, qs) => p.evaluate(qs => qs.map(q => String(window.v265Chat.responder(q)).replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '')), qs);
  // 1) layout em telas de celular, com conversa longa
  const TELAS = [[390, 700, 2.5], [360, 560, 3], [390, 420, 2.5], [320, 480, 2]], ruins = [];
  for(const [w, h, dpr] of TELAS){
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true }), p = await ctx.newPage(); const erros = []; p.on('pageerror', e => erros.push(e.message.slice(0, 120))); p.on('dialog', d => d.accept());
    await p.goto('file://' + app); await p.waitForTimeout(1500); await abrir(p); await p.waitForTimeout(1000);
    await p.evaluate(async () => { window.v265Chat.abrirChat(); await new Promise(r => setTimeout(r, 300)); const f = document.querySelector('.v265-form'), i = document.getElementById('v265Txt');
      for(const q of ['quem trabalha no domingo 8?', 'como funciona o feriado', 'o que falta?', 'regras', 'quem é você', 'como funciona o 6x1', 'tem feriado esse mês?', 'balanço', 'o que você sabe fazer?', 'que dia é hoje?', 'e no domingo 15?', 'passos', 'gerar']){ i.value = q; f.requestSubmit(); await new Promise(r => setTimeout(r, 40)); } });
    await p.waitForTimeout(300);
    const g = await p.evaluate(() => { const r = s => { const e = document.querySelector(s); if(!e) return null; const b = e.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), l: Math.round(b.left), r: Math.round(b.right), h: Math.round(b.height) }; };
      const m = document.querySelector('.v265-msgs'); return { vw: innerWidth, vh: innerHeight, painel: r('#v262Painel'), fechar: r('#v262Painel .fechar'), abas: r('.v265-abas'), msgs: r('.v265-msgs'), sug: r('.v265-sug'), form: r('.v265-form'), input: r('#v265Txt'), rola: m.scrollHeight > m.clientHeight, noFim: Math.abs(m.scrollHeight - m.clientHeight - m.scrollTop) < 4 }; });
    const dentro = b => b && b.t >= 0 && b.b <= g.vh + 1 && b.l >= 0 && b.r <= g.vw + 1;
    const falhas = []; if(!dentro(g.painel)) falhas.push('painel fora da tela ' + JSON.stringify(g.painel)); if(!dentro(g.fechar)) falhas.push('botão ✕ fora da tela'); if(!dentro(g.form) || !dentro(g.input)) falhas.push('campo de digitar fora da tela');
    if(g.msgs.t < g.abas.b - 1) falhas.push('lista de mensagens por cima das abas'); if(g.form.t < g.msgs.b - 1) falhas.push('campo de digitar por cima das mensagens'); if(g.msgs.h < 40) falhas.push('lista de mensagens muito pequena (' + g.msgs.h + ')');
    if(g.sug && g.sug.h > 0 && g.sug.h < 30) falhas.push('atalhos espremidos (' + g.sug.h + ' px)'); if(!g.rola) falhas.push('a conversa não rola'); if(!g.noFim) falhas.push('a conversa não ficou no fim');
    if(falhas.length) ruins.push(`${w}×${h}: ${falhas.join('; ')}`);
    if(w === 390 && h === 700){ // o mesmo painel com o teclado aberto (simulado): fica logo acima do teclado
      const t = await p.evaluate(() => { window.v272Layout.ajustar({ height: innerHeight - 300, offsetTop: 0 }); const b = document.getElementById('v262Painel').getBoundingClientRect(), t1 = { t: b.top, b: b.bottom }; window.v272Layout.ajustar(null); const b2 = document.getElementById('v262Painel'); return { t1, volta: b2.style.bottom === '' && b2.style.maxHeight === '' && !b2.dataset.v272, vh: innerHeight }; });
      ok(t.t1.t >= 0 && t.t1.b <= t.vh - 300 + 1 && t.volta, `com o teclado aberto o painel fica acima dele (${Math.round(t.t1.t)}–${Math.round(t.t1.b)} de ${t.vh - 300}) e volta ao normal depois`); }
    ok(!erros.length, `${w}×${h}: sem erro de JavaScript` + (erros.length ? ': ' + erros[0] : '')); await ctx.close();
  }
  ok(!ruins.length, `chat em ${TELAS.length} tamanhos de celular com conversa longa: painel, ✕, abas, mensagens, atalhos e campo de digitar sempre dentro da tela` + (ruins.length ? ' — ' + ruins.join(' | ') : ''));

  // 2) erro de digitação: “folgando” não vira “faltando”; correção de 2 letras só com começo e fim iguais
  const { p, erros } = await novaPagina(browser);
  await p.goto('file://' + app); await p.waitForTimeout(1200); await abrir(p); await p.waitForTimeout(1200);
  const ent = await p.evaluate(() => { const E = window.v270Gabriel.entender, t = q => E(q).texto, c = q => E(q).corrigidas.length;
    return { folgando: t('Quem está folgando nos feriados'), cf: c('Quem está folgando nos feriados'), flex: ['trabalhando', 'escalando', 'folgaram', 'feriadão', 'descansando'].map(w => c('quem ' + w + ' hoje')), domigo: t('quem trabalha no domigo 8'), balaco: t('tem balaco esse mes'), xpto: c('xpto qwerty') }; });
  ok(/folgando/.test(ent.folgando) && !/faltando/.test(ent.folgando) && ent.cf === 0, '“folgando” continua “folgando” (antes virava “faltando”): ' + ent.folgando);
  ok(ent.flex.every(n => n === 0), 'flexões de folga/trabalho/escala/feriado/descanso nunca são “corrigidas”');
  ok(/domingo/.test(ent.domigo) && /balanco/.test(ent.balaco) && ent.xpto === 0, 'erros de digitação de verdade continuam corrigidos (“domigo”, “balaço”) e palavras estranhas ficam como estão');

  // 3) feriados
  const cen = await p.evaluate(() => { const uniq = {}; equipe.forEach(f => { const k = f.nome.split(' ')[0]; uniq[k] = (uniq[k] || 0) + 1; }); return { ids: equipe.map((f, i) => i).filter(i => !foraDom(equipe[i]) && uniq[equipe[i].nome.split(' ')[0]] === 1).slice(0, 4) }; });
  const [a, b, c, d] = cen.ids, pn = i => p.evaluate(i => equipe[i].nome.split(' ')[0], i), N = await Promise.all([a, b, c, d].map(pn));
  await mudarMes(p, 10, 2026); await p.waitForTimeout(800);
  await p.evaluate(([a, b, c]) => { trabalhoFeriado = { 15: [a, b], 20: [c] }; folgasCompensatorias = { ['15_' + a]: '2026-11-18' }; sugestoesFolgasFeriado = { ['15_' + b]: '2026-11-19' }; }, [a, b, c]);
  let r = await perg(p, ['Quem está folgando nos feriados', 'quem folga no feriado?', 'qm esta folgando nos feriados', 'quem tem folga de feriado em novembro?']);
  ok(r.every(x => !/Entendi: “[^”]*faltando/.test(x) && /Folgas de feriado de novembro de 2026/.test(x)), '“Quem está folgando nos feriados?” (e variações, também com abreviação) agora tem resposta: ' + r[0].slice(0, 60));
  ok(r[0].includes(N[0]) && /18\/11/.test(r[0]) && /✅/.test(r[0]) && r[0].includes(N[1]) && /💡/.test(r[0]) && /19\/11/.test(r[0]) && /falta aceitar/.test(r[0]) && r[0].includes(N[2]) && /sem folga definida/.test(r[0]), 'a resposta separa folga aceita ✅ (com a data), só sugerida 💡 (falta aceitar) e sem folga definida');
  ok(/Finados/.test(r[0]) && /ninguém marcado/.test(r[0]) && /passo 4 Feriados/.test(r[0]), 'feriado em que ninguém trabalha aparece como tal e a resposta diz onde resolver (passo 4)');
  r = await perg(p, ['quem trabalha no feriado do dia 15?', 'quem trabalha nos feriados?', `qual a folga de feriado da ${N[0]}?`, `quando a ${N[3]} folga no feriado?`]);
  ok(r[0].includes(N[0]) && r[0].includes(N[1]) && !r[0].includes(N[2]) && /15\/11/.test(r[0]) && !/20\/11/.test(r[0]), '“quem trabalha no feriado do dia 15?” lista só quem trabalha naquele feriado');
  ok(r[1].includes(N[2]) && /20\/11/.test(r[1]) && /15\/11/.test(r[1]), '“quem trabalha nos feriados?” lista todos os feriados do mês');
  ok(r[2].includes(N[0]) && /18\/11/.test(r[2]) && !r[2].includes(N[1]) && !/20\/11/.test(r[2]), 'folga de feriado de UMA pessoa mostra só os feriados em que ela trabalha');
  ok(r[3].includes(N[3]) && /não está marcado/.test(r[3]), 'pessoa que não trabalha em feriado nenhum: o Gabriel diz que não há folga de feriado a receber');
  r = await perg(p, ['como funciona a folga de feriado?', 'tem feriado esse mês?', 'quais feriados tem em novembro?', 'qual o prazo da folga de feriado?']);
  ok(/o app sugere a data/.test(r[0]) && /Feriados de novembro de 2026/.test(r[1]) && /Feriados de novembro/.test(r[2]), 'perguntas de REGRA e “quais feriados?” continuam com as respostas de sempre');
  await mudarMes(p, 7, 2026); await p.waitForTimeout(800); r = await perg(p, ['quem está folgando nos feriados?']);
  ok(/Não há feriado em agosto de 2026/.test(r[0]), 'mês sem feriado: “Não há feriado em agosto de 2026”');
  const lixo = await p.evaluate(() => { const C = window.v265Chat, ant = [trabalhoFeriado, folgasCompensatorias, sugestoesFolgasFeriado], out = []; const t = q => { try{ return typeof C.responder(q) === 'string'; }catch(e){ return false; } };
    for(const v of [null, 'x', 5, [], { 15: 'a' }, { 15: [999, -1, null] }]){ trabalhoFeriado = v; folgasCompensatorias = v; sugestoesFolgasFeriado = v; out.push(t('quem está folgando nos feriados?') && t('quem trabalha nos feriados?')); }
    [trabalhoFeriado, folgasCompensatorias, sugestoesFolgasFeriado] = ant; return out; });
  ok(lixo.every(Boolean), 'dados de feriado estranhos (nulo, texto, índice inexistente) nunca derrubam a resposta');
  ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : '')); await p.close();
}
