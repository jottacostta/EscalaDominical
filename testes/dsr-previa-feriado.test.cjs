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
  const botao=p.locator('button[data-pv-dsr="'+antes.de+'"][data-pv-func="0"]');
  assert.equal(await botao.innerText(),'DSR');
  await botao.evaluate(el=>el.scrollIntoView({block:'center',inline:'center'}));
  await botao.press("Enter");
  assert.equal(await p.locator('#pvDsrDialog').isVisible(),true);
  const dias=await p.locator('#pvDsrDestino option').evaluateAll(os=>os.map(o=>o.value).filter(Boolean));
  assert.ok(dias.length>0,'deve haver dia de destino com cobertura');
  assert.ok(dias.every(k=>k>='2027-01-04'&&k<='2027-01-09'&&!antes.folgas.includes(k)));
  await p.getByRole('button',{name:'Cancelar',exact:true}).tap();
  assert.equal(await p.locator('#pvDsrDialog').isVisible(),false);
  assert.equal(await botao.count(),1);
  await botao.evaluate(el=>el.scrollIntoView({block:'center',inline:'center'}));
  await botao.press("Enter");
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
  assert.deepEqual(erros,[]);
 }finally{await b.close();}
});
