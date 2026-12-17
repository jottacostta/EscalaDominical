'use strict';
const path=require('node:path');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const {test}=require('node:test');
const assert=require('node:assert/strict');

test('Setores: seis meses seguidos respeitam folga fixa e dois descansos nas semanas completas',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage();
  await p.route('https://**',r=>r.abort());
  await p.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
  await p.locator('#comeceFechar:visible').click({timeout:3000}).catch(()=>{});
  await p.locator('[data-home-setor="Frente de Loja"]').click();
  await p.locator('.is-abrir:visible').first().click();
  await p.locator('#arquivoTxt').setInputFiles(path.join(__dirname,'dados','setores_frente_de_loja_50.txt'));
  await p.waitForFunction(()=>equipe.length===50);
  const avisosSabado=[];
  for(const mes of [6,7,8,9,10,11]){
   const r=await p.evaluate(m=>{
    for(const [k,val] of [['ano',2027],['mes',m]]){
     const el=$(k);el.value=val;el.dispatchEvent(new Event('change',{bubbles:true}));
    }
    v45GotoStep(3,false);if(liderVarias())definirLiderVarias(true,2);sugerirLiderancaDomingo();
    for(let k=0;k<80;k++){
     const el=[...document.querySelectorAll('select.lider-dsr')].find(s=>!s.value&&[...s.options].some(x=>x.value));
     if(!el)break;
     el.value=[...el.options].find(x=>x.value).value;el.dispatchEvent(new Event('change',{bubbles:true}));
    }
    gerarSetoresCore();
    const plano=motor5x2.plano(),prefixo='2027-'+String(m+1).padStart(2,'0');
    const semanas=plano?Object.values(plano.pessoas).flatMap(x=>x.semanas).filter(x=>x.inicio.startsWith(prefixo)&&x.fim.startsWith(prefixo)):[];
    return {ok:plano?.auditoria.ok,status:$('validacao').innerText,quantidade:semanas.length,
      avisoSabado:$("validacao").textContent.includes("O motor preservou o sábado fixo"), inconsistencias:semanas.filter(x=>x.folgas.length+Number(x.domingoFolga)!==2)};
   },mes);
   assert.equal(r.ok,true,`mês ${mes+1}: ${r.status}`);
   assert.ok(r.quantidade>=150);
   assert.deepEqual(r.inconsistencias,[]);
   if(r.avisoSabado)avisosSabado.push(mes);
  }
  assert.ok(avisosSabado.length>0,"A falta de cobertura por sábado fixo deve ser explicada em ao menos um dos cenários");
 }finally{await b.close();}
});
