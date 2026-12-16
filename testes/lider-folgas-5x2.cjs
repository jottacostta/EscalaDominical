'use strict';
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const path = require('node:path');

async function testarFolgasLider5x2(browser, app){
  const ctx=await browser.newContext({viewport:{width:1366,height:900}});
  const p=await ctx.newPage(), erros=[];
  p.on('pageerror',e=>erros.push(e.message));
  p.on('console',e=>{if(e.type()==='error' && e.text().includes('[5×2]'))console.error(e.text());});
  try{
    await p.goto(pathToFileURL(app).href);
    await p.locator('#comeceFechar:visible').click({timeout:3000}).catch(()=>{});
    await p.locator('[data-home-setor="Frente de Loja"]').click();
    await p.locator('.is-abrir:visible').first().click();
    await p.locator('#arquivoTxt').setInputFiles(path.join(__dirname,'dados','setores_frente_de_loja_50.txt'));
    await p.waitForFunction(()=>window.equipe?.length===50);
    await p.evaluate(()=>{
      $('ano').value='2027';$('mes').value='9';
      v45GotoStep(3,false);
      definirLiderTurno(false);definirLiderVarias(false);definirLiderancaUnica(true);
      const enc=equipe.findIndex(f=>tipoLiderancaDomingo(f)==='enc');
      const dom=domingosDoMes(2027,9)[1];
      liderancaManualDomingo={__ref:refLideranca(),[dom]:{enc,dsr:{[enc]:{ant:'2027-10-07'}}}};
      renderLiderancaDomingo();
    });
    const quadroOculto=+app.match(/V(\d+)\.html$/)[1]>=403;
    const auto=p.locator('#v373FolgasLiderAuto');
    await auto.waitFor({state:quadroOculto?'attached':'visible'});
    if(quadroOculto) assert.equal(await auto.isVisible(),false,'O ajuste legado fica oculto na tela Domingos');
    const marcar=async ligado=>{
      if(!quadroOculto)return auto.setChecked(ligado);
      // Simula a opção legada sem reabrir a seção na interface atual.
      return auto.evaluate((el,checked)=>{el.checked=checked;el.dispatchEvent(new Event('change',{bubbles:true}));},ligado);
    };
    assert.equal(await auto.isChecked(),false);
    assert.ok(await p.locator('.lider-dsr').count()>0);
    await marcar(true);
    assert.equal(await p.locator('.lider-dsr').count(),0);
    assert.equal(await p.locator('[data-folga-lider-auto]').count(),2);
    assert.equal(await p.evaluate(()=>window.motor5x2.estado().geracaoPendente),true);
    await p.evaluate(()=>window.gerarSetores());
    await p.waitForFunction(()=>document.getElementById('v45Progress')?.hidden);
    const r=await p.evaluate(()=>{
      const i=equipe.findIndex(f=>tipoLiderancaDomingo(f)==='enc'),d=domingosDoMes(2027,9)[1];
      const j=equipe.findIndex(f=>tipoLiderancaDomingo(f)==='sub');
      const autoAntes=window.v373Lider5x2.ladoAutomatico(d,i,'ant');
      const sub=window.v373Lider5x2.ladoAutomatico(d,j,'ant');
      const manualPermaneceu=liderancaManualDomingo[d].dsr[i].ant==='2027-10-07';
      const plano=window.motor5x2.plano();
      const sem=plano?.pessoas[i]?.semanas.find(w=>w.inicio==='2027-10-04');
      const cfg=window.v147MontarProjeto();
      const cobre=plano&&Object.values(plano.equilibrioTurnos).some(x=>x.lideres&&x.lideres.total.ABERTURA>0&&x.lideres.total.FECHAMENTO>0);
      const sabadoFixoNoRodizio=domingosDoMes(2027,9).filter(dia=>dia!==balancoDoMes(2027,9)).flatMap(dia=>(trabalhoDomingo[dia]||[]).filter(j=>!equipe[j].folgaPendente&&Number(equipe[j].folgaFixa)===6));
      return {sabadoFixoNoRodizio,autoAntes,sub,manualPermaneceu,status:$('validacao').innerText,escalado:trabalhoDomingo[d]?.includes(i),auditoria:plano?.auditoria,sem,cobre,config:cfg.config.folgasLider5x2Automaticas};
    });
    assert.equal(r.autoAntes,true);
    // V382: sem escolha à mão, a folga do subencarregado também fica com o motor (antes só o encarregado, com a opção ligada).
    assert.equal(r.sub,+app.match(/V(\d+)\.html$/)[1]>=382);
    assert.equal(r.manualPermaneceu,true);
    assert.equal(r.escalado,true,r.status);
    assert.equal(r.auditoria?.ok,true,r.status);
    if(+app.match(/V(\d+)\.html$/)[1]>=406)assert.deepEqual(r.sabadoFixoNoRodizio,[],'O automático não cria uma sequência impossível após sábado fixo');
    assert.ok(r.sem.folgas.includes('2027-10-08'),'Mantém a sexta fixa do encarregado');
    assert.equal(r.sem.folgas.length,2,'Semana com domingo trabalhado tem duas folgas no plano');
    assert.equal(r.cobre,true);
    assert.equal(r.config,true);
    assert.ok(await p.locator('[data-v373-resultado]').count()>0,'O cartão de domingo mostra as folgas calculadas');
    await p.evaluate(()=>{
      const salvo=window.v147MontarProjeto();
      window.v373Lider5x2.definir(false);
      window.v290RestaurarProjeto(salvo);
      v45GotoStep(3,false);
    });
    assert.equal(await auto.isChecked(),true,'A recuperação do histórico devolve a opção');
    await marcar(false);
    assert.ok(await p.locator('.lider-dsr').count()>0,'Desligada, volta a escolha manual');
    assert.equal(await p.evaluate(()=>Object.values(liderancaManualDomingo).some(r=>Object.values(r?.dsr||{}).some(d=>d.ant==='2027-10-07'))),true);
    await p.evaluate(()=>{$('ano').value='2026';$('mes').value='9';renderLiderancaDomingo();});
    const so5x2=+app.match(/V(\d+)\.html$/)[1]>=374;
    assert.equal(await auto.isVisible(),so5x2&&!quadroOculto,quadroOculto?'A seção segue oculta em outro mês':so5x2?'A opção funciona em qualquer mês novo':'No mês 6×1 a opção não aparece');
    assert.deepEqual(erros,[]);
  }finally{await ctx.close();}
}
module.exports={testarFolgasLider5x2};
