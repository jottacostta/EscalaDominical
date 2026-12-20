'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');

test('Setores: o DSR na prévia de feriados pode ser transferido na mesma semana pelo usuário',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const erros=[];p.on('pageerror',e=>erros.push(e.message));
  p.setDefaultTimeout(8000);
  await p.route('https://**',r=>r.abort());
  await p.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
  const antes=await p.evaluate(()=>{
   $('mes').value='0';$('ano').value='2027';
   equipe=Array.from({length:8},(_,i)=>({nome:'Pessoa fictícia '+i,matricula:'9900'+i,horario:'06:00-14:20',turno:'Abertura',cargo:'Padeiro',setor:'Padaria',situacao:'A',folgaFixa:i===7?4:null,folgaPendente:i!==7}));
   trabalhoDomingo={3:[],10:[0,1,2,3],17:[],24:[4,5,6,7],31:[]};trabalhoFeriado={};folgasCompensatorias={};descansosDomingo={};
   const plano=motor5x2.construir();
   const semana=plano.pessoas[0].semanas.find(x=>x.inicio==='2027-01-04');
   const de=semana.folgas[0];
   $('feriadosExtras').value=de.slice(-2)+'/01 Feriado de teste';
   const aplicado=motor5x2.aplicar(plano);
   $('feriadosCard').style.display='block';
   $('homeSetores').style.setProperty('display','none','important');
   document.querySelectorAll('.step-panel.active').forEach(x=>x.classList.remove('active'));
   $('geracaoCard').classList.add('active');
   ultimaEscala={mes:0,ano:2027,bal:null};
   renderTabela(0,2027,null);
   renderPreviaFolgasFeriado(true);
   return {de,aplicado,auditoria:motor5x2.estado().auditoria,folgas:semana.folgas,dom:JSON.stringify(trabalhoDomingo),fer:JSON.stringify(trabalhoFeriado),outros:JSON.stringify(Object.values(plano.pessoas).slice(1))};
  });
  assert.equal(antes.aplicado,true,JSON.stringify(antes.auditoria));
  const botao=p.locator('button[data-pv-fer="'+Number(antes.de.slice(-2))+'"][data-pv-func="0"]');
  assert.equal(await botao.innerText(),'DSR');
  await botao.evaluate(el=>el.scrollIntoView({block:'center',inline:'center'}));
  await botao.press("Enter");
  const escolhas=p.locator('#pvFerDialog');
  assert.equal(await escolhas.isVisible(),true);
  for(const nome of ['Folga de feriado','DSR','Trabalhar'])
    assert.equal(await escolhas.getByRole('button',{name:nome,exact:true}).isVisible(),true);
  await escolhas.getByRole('button',{name:'Cancelar',exact:true}).tap();
  assert.equal(await escolhas.isVisible(),false);
  assert.equal(await botao.innerText(),'DSR');
  await botao.press("Enter");
  await escolhas.getByRole('button',{name:'Escolher outro dia para o DSR'}).tap();
  assert.equal(await p.locator('#pvDsrDialog').isVisible(),true);
  const dias=await p.locator('#pvDsrDestino option').evaluateAll(os=>os.map(o=>o.value).filter(Boolean));
  assert.ok(dias.length>0,'deve haver dia de destino com cobertura');
  assert.ok(dias.every(k=>k>='2027-01-04'&&k<='2027-01-09'&&!antes.folgas.includes(k)));
  await p.locator('#pvDsrDialog').getByRole('button',{name:'Cancelar',exact:true}).tap();
  assert.equal(await p.locator('#pvDsrDialog').isVisible(),false);
  assert.equal(await botao.count(),1);
  await botao.evaluate(el=>el.scrollIntoView({block:'center',inline:'center'}));
  await botao.press("Enter");
  await escolhas.getByRole('button',{name:'Escolher outro dia para o DSR'}).tap();
  await p.locator('#pvDsrDestino').selectOption(dias[0]);
  await p.getByRole('button',{name:'Confirmar troca'}).tap();
  const depois=await p.evaluate(({de,para})=>{
   const plano=motor5x2.plano(),w=plano.pessoas[0].semanas.find(x=>x.inicio==='2027-01-04');
   const rejeitouFora=!motor5x2.ajustarDsr(0,para,'2027-01-11');
   const fixaBloqueada=!motor5x2.dsrMovivel(7,'2027-01-21');
   const previa=(k)=>document.querySelector('[data-pv-row="0"] [data-pv-date="'+k+'"]').textContent.trim();
   const restaurado=motor5x2.construir(), wRestaurada=restaurado.pessoas[0].semanas.find(x=>x.inicio==='2027-01-04');
   return {rejeitouFora,fixaBloqueada,dom:JSON.stringify(trabalhoDomingo),fer:JSON.stringify(trabalhoFeriado),
     outros:JSON.stringify(Object.values(plano.pessoas).slice(1)),folgas:w.folgas,origem:previa(de),destino:previa(para),
     recriou:wRestaurada.folgas,erros:restaurado.auditoria.erros,avisos:restaurado.avisosAjustesDsr};
  },{de:antes.de,para:dias[0]});
  assert.deepEqual(depois.folgas,[...antes.folgas.filter(k=>k!==antes.de),dias[0]].sort());
  assert.deepEqual(depois.recriou,depois.folgas,JSON.stringify(depois.avisos));
  assert.equal(depois.origem,'FOLGA FER.');
  assert.equal(depois.destino,'FOLGA');
  assert.equal(depois.dom,antes.dom);
  assert.equal(depois.fer,antes.fer);
  assert.equal(depois.outros,antes.outros);
  assert.equal(depois.rejeitouFora,true);
  assert.equal(depois.fixaBloqueada,true);
  assert.deepEqual(depois.erros,[]);
  await botao.press('Enter');
  await escolhas.getByRole('button',{name:'DSR',exact:true}).tap();
  assert.equal(await escolhas.isVisible(),false);
  assert.equal(await botao.innerText(),'DSR');
  await botao.press('Enter');
  await escolhas.getByRole('button',{name:'Folga de feriado',exact:true}).tap();
  assert.equal(await escolhas.isVisible(),false);
  assert.equal(await botao.innerText(),'FOLGA FER.');
  await botao.press('Enter');
  await escolhas.getByRole('button',{name:'Trabalhar',exact:true}).tap();
  assert.equal(await escolhas.isVisible(),false);
  assert.equal(await botao.innerText(),'TRAB. FER.');
  assert.deepEqual(await p.evaluate(()=>motor5x2.plano().auditoria.erros),[]);
  assert.deepEqual(erros,[]);
 }finally{await b.close();}
});

test('Setores: clicar num dia útil na prévia recupera escala bloqueada sem criar terceira folga',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage({viewport:{width:1440,height:900}});
  p.setDefaultTimeout(7000);
  await p.route('https://**',r=>r.abort());
  await p.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
  const info=await p.evaluate(()=>{
   $('mes').value='0';$('ano').value='2027';
   equipe=Array.from({length:8},(_,i)=>({nome:'Pessoa '+i,matricula:String(99970+i),cargo:'Padeiro',setor:'Padaria',turno:i<4?'Abertura':'Fechamento',horario:i<4?'06:00-14:20':'14:00-22:20',situacao:'A',folgaFixa:2,folgaPendente:true}));
   trabalhoDomingo={3:[],10:[0],17:[],24:[0],31:[]};trabalhoFeriado={};folgasCompensatorias={};descansosDomingo={};
   const plano=motor5x2.construir(),pessoa=plano.pessoas[0],domingo=JSON.stringify(trabalhoDomingo);
   for(const [ini,dias] of [['2027-01-04',['2027-01-04','2027-01-05']],['2027-01-11',['2027-01-15']]]){
    const w=pessoa.semanas.find(x=>x.inicio===ini);
    for(const k of w.folgas){
      plano.designadas[k]=(plano.designadas[k]||[]).filter(i=>i!==0);
      if(!plano.designadas[k].length)delete plano.designadas[k];
    }
    w.folgas=dias;w.designadas=dias.slice();
    dias.forEach(k=>(plano.designadas[k]||=[]).push(0));
   }
   pessoa.folgas=pessoa.semanas.flatMap(x=>x.folgas);
   for(const [k,d] of Object.entries(plano.equilibrioTurnos)){
    d.folgas.ABERTURA=(plano.designadas[k]||[]).filter(i=>i<4).length;
    d.folgas.FECHAMENTO=(plano.designadas[k]||[]).filter(i=>i>=4).length;
   }
   const liberado=motor5x2.aplicar(plano);
   $('feriadosCard').style.display='block';$('homeSetores').style.setProperty('display','none','important');
   document.querySelectorAll('.step-panel.active').forEach(x=>x.classList.remove('active'));
   $('geracaoCard').classList.add('active');renderPreviaFolgasFeriado(true);
   return {liberado,domingo,erros:motor5x2.estado().auditoria?.erros};
  });
  assert.equal(info.liberado,false);assert.ok(info.erros.some(x=>x.includes('7 dias seguidos')));
  await p.locator('button[data-pv-marcar-dsr="2027-01-11"][data-pv-func="0"]').click();
  const fontes=await p.locator('#pvDsrDestino option').evaluateAll(xs=>xs.map(x=>x.value).filter(Boolean));
  assert.deepEqual(fontes,['2027-01-15']);
  await p.locator('#pvDsrDestino').selectOption(fontes[0]);
  await p.getByRole('button',{name:'Confirmar troca'}).click();
  const resultado=await p.evaluate(()=>{
   const semPublicar=!motor5x2.plano(),previa=motor5x2.dsrNaPrevia(0,'2027-01-11');
   const validacao=motor5x2.estado().auditoria, plano=motor5x2.construir();
   return {semPublicar,previa,validacao,final:plano.auditoria,domingo:JSON.stringify(trabalhoDomingo),
      folgas:plano.pessoas[0].semanas.find(x=>x.inicio==='2027-01-11').folgas};
  });
  assert.equal(resultado.semPublicar,true);
  assert.equal(resultado.previa,true);
  assert.equal(resultado.validacao.ok,true);
  assert.equal(resultado.final.ok,true,JSON.stringify(resultado.final.erros));
  assert.deepEqual(resultado.folgas,['2027-01-11']);
  assert.equal(resultado.domingo,info.domingo);
 }finally{await b.close();}
});
