'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const raiz=path.join(__dirname,'..');

async function verificar(browser){
  const ctx=await browser.newContext(), p=await ctx.newPage(), erros=[];
  p.on('pageerror', e=>erros.push(e.message));
  try{
    await p.goto(pathToFileURL(path.join(raiz,'setores','index.html')).href);
    await p.locator('#comeceFechar:visible').click({timeout:3000}).catch(()=>{});
    await p.locator('[data-home-setor="Frente de Loja"]').click();
    await p.locator('.is-abrir:visible').first().click();
    await p.locator('#arquivoTxt').setInputFiles(path.join(__dirname,'dados','setores_frente_de_loja_50.txt'));
    await p.waitForFunction(()=>window.equipe?.length===50);
    const r=await p.evaluate(()=>{
      const setMes=(mes,ano)=>{$('ano').value=ano;$('mes').value=mes;$('mes').dispatchEvent(new Event('change',{bubbles:true}));};
      setMes(10,2026);
      localStorage.setItem('escalaSetores.v322Modelo',JSON.stringify({'frente de loja|2026-11':'6x1'}));
      window.v322ModeloEscala.definir(2026,10,'6x1');
      window.v274Regime.configurar({ativo:false,regime:'6x1',maxSeguidos:6});
      const motores=['2026-10-01','2026-11-01','2026-12-01','2027-01-01'].map(d=>escalaMotor.motorParaData(d));
      const janelaAnterior=document.querySelector('[data-motor-option="6x1"],#v322Modelo,#v322Janela,#v292Manual5x2Area');
      const resumo=$('motorEscalaResumo').textContent;
      const respostas=['qual regime está valendo?','como funciona o 6x1?','como funciona o 5x2?'].map(q=>v265Chat.responder(q));
      const modoAntigo=typeof window.v292Manual5x2;
      const recusa=window.motor5x2.auditar({experimento:'v292',regime:'5x2',pessoas:{}}).ok===false;
      const antes=v147MontarProjeto();
      const antigo=JSON.parse(JSON.stringify(antes));
      antigo.appVersion='V371';antigo.resultado.motorPolicy={regime:'6x1',origem:'arquivo antigo'};
      antigo.resultado.estadoFinalMes={...antigo.resultado.estadoFinalMes,motorPolicy:antigo.resultado.motorPolicy,
        engineSegments:[{inicio:'2026-11-01',fim:'2026-11-30',motor:'6x1'}]};
      antigo.resultado.motor5x2=null;
      const original=JSON.stringify(antigo);
      window.v290RestaurarProjeto(antigo);
      const restaurado=v147MontarProjeto();
      return {motores,janelaAnterior:!!janelaAnterior,resumo,respostas,modoAntigo,recusa,legado:restaurado.resultado.motorPolicy?.regime,
        segmentos:restaurado.resultado.engineSegments,imutavel:original===JSON.stringify(antigo)};
    });
    assert.deepEqual(r.motores,Array(4).fill('5x2'));
    assert.equal(r.janelaAnterior,false);
    assert.equal(r.modoAntigo,'undefined');
    assert.match(r.resumo,/5×2/);
    assert.doesNotMatch(r.resumo,/6×1/);
    for(const resposta of r.respostas){ assert.match(resposta,/5×2/);assert.doesNotMatch(resposta,/6×1|desligada/); }
    assert.equal(r.recusa,true);
    assert.equal(r.legado,'6x1');
    assert.equal(r.segmentos[0].motor,'6x1');
    assert.equal(r.imutavel,true);
    const gerou=await p.evaluate(()=>{
      // Para o teste de migração 5×2, use folga fixa compatível com 1×1:
      // sábado fixo conflita com domingo trabalhado → domingo de folga (seis dias).
      if(window.motor5x2.limiteDias('2026-11-10')===5)
        equipe.filter(f=>Number(f.folgaFixa)===6).forEach(f=>{f.folgaFixa=null;f.folgaPendente=true;});
      gerarSetoresCore();
      const api=window.motor5x2,plano=api.plano();
      const dados=plano&&Object.values(plano.pessoas);
      const s=v147MontarProjeto();
      return {status:$('validacao').innerText,ok:plano?.auditoria?.ok,regimes:plano?.semanas.map(w=>w.regime),
        gravavel:s.resultado.motorPolicy?.regime,limite:api.limiteDias('2026-11-10'),
        cobre:dados?.every(f=>f.semanas.every(w=>w.folgas.length>=w.alvo)),
        semJanela:!$('v322Janela')};
    });
    assert.equal(gerou.ok,true,gerou.status);
    assert.equal(gerou.gravavel,'5x2');
    assert.equal(gerou.limite,5);
    assert.equal(gerou.cobre,true);
    assert.ok(gerou.regimes.length>=4 && gerou.regimes.every(w=>w==='5x2'));
    assert.equal(gerou.semJanela,true);
    assert.deepEqual(erros,[]);
  }finally{await ctx.close();}
}
if(require.main===module)test('Setores só gera 5×2 e mantém a leitura de históricos antigos',async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{await verificar(b);}finally{await b.close();}
});
module.exports={verificar};
