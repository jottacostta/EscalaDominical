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
      window.v341Regime?.definir('2x1',0); // Cenário legado com encarregado específico no segundo domingo.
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
    if(+app.match(/V(\d+)\.html$/)[1]>=450){
      // Sábado fixo + domingo de folga nesta semana, após domingo trabalhado
      // na semana anterior, força seis dias consecutivos (dom–sex).
      // Confirme a pendência antes de tornar somente esse sábado flexível na fixture.
      const impossiveis=await p.evaluate(()=>{
        const plano=window.motor5x2.construir();
        return {ok:plano.auditoria.ok, revisao:window.motor5x2.emRevisaoDsr(),
          casos:plano.auditoria.infracoesJornada.map(v=>{
            const pessoa=plano.pessoas[v.i],w=pessoa.semanas.find(w=>w.inicio<=v.dia&&v.dia<=w.fim);
            const inicio=new Date(w.inicio+'T12:00:00'),antes=new Date(inicio),domingo=new Date(inicio);
            antes.setDate(antes.getDate()-1);domingo.setDate(domingo.getDate()+6);
            return {nome:pessoa.nome,fixa:Number(equipe[v.i].folgaFixa),folgas:w.folgas,domingoFolga:w.domingoFolga,
              anterior:trabalhoDomingo[antes.getDate()]?.includes(v.i),atual:trabalhoDomingo[domingo.getDate()]?.includes(v.i)};
          })};
      });
      assert.equal(impossiveis.ok,false);
      assert.equal(impossiveis.revisao,true);
      assert.ok(impossiveis.casos.length>0);
      for(const c of impossiveis.casos){
        assert.equal(c.fixa,6,JSON.stringify(c));
        assert.equal(c.folgas.length,1,JSON.stringify(c));
        assert.equal(c.domingoFolga,true,JSON.stringify(c));
        assert.equal(c.anterior,true,JSON.stringify(c));
        assert.equal(c.atual,false,JSON.stringify(c));
      }
      const historico=await p.evaluate(()=>{
        const s=v147MontarProjeto(), plano=window.motor5x2.construir();
        plano.auditoria={ok:true,erros:[]};s.resultado.motor5x2=plano;
        const antes=JSON.stringify(s);
        window.v290RestaurarProjeto(s);
        return {intacto:antes===JSON.stringify(s),auditoria:window.motor5x2.estado().auditoria,
          revisao:window.motor5x2.emRevisaoDsr(),oficial:window.motor5x2.plano()};
      });
      assert.equal(historico.intacto,true);
      assert.equal(historico.auditoria.ok,false);
      assert.equal(historico.revisao,true);
      assert.equal(historico.oficial,null);
      await p.evaluate(()=>{
        // A prova de liderança não exige sábado fixo para operadores de caixa.
        equipe.filter(f=>Number(f.folgaFixa)===6).forEach(f=>{f.folgaFixa=null;f.folgaPendente=true;});
        window.motor5x2.configurar({});
        window.gerarSetores();
      });
      await p.waitForFunction(()=>document.getElementById('v45Progress')?.hidden);
    }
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
      return {autoAntes,sub,manualPermaneceu,status:$('validacao').innerText,escalado:trabalhoDomingo[d]?.includes(i),auditoria:plano?.auditoria,sem,cobre,config:cfg.config.folgasLider5x2Automaticas};
    });
    assert.equal(r.autoAntes,true);
    // V382: sem escolha à mão, a folga do subencarregado também fica com o motor (antes só o encarregado, com a opção ligada).
    assert.equal(r.sub,+app.match(/V(\d+)\.html$/)[1]>=382);
    assert.equal(r.manualPermaneceu,true);
    assert.equal(r.escalado,true,r.status);
    assert.equal(r.auditoria?.ok,true,r.status);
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
