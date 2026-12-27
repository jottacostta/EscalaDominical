'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');

test('Setores: retirar folgas invalida a tabela antiga e Otimizar preserva a escala confirmada',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage();const erros=[];p.on('pageerror',e=>erros.push(e.message));
  await p.route('https://**',r=>r.abort());
  await p.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
  await p.waitForTimeout(1900);
  await p.locator('#comeceFechar:visible').click({timeout:2500}).catch(()=>{});
  await p.locator('[data-home-setor="Padaria"]').click();
  await p.locator('.is-abrir:visible').first().click();
  const cab='Matricula;Nome;Horario;Cargo;Turno;Setor;Subsetor;Folga;Situação;StatusERP;SituaçãoDetalhe;DataAdmissão;AptidaoDomingo;SetorEmprestimo;SegundaFolgaFixa';
  const txt=dias=>[cab,...Array.from({length:14},(_,i)=>[101+i,'Fictício '+i,i%2?'06:00-14:20':'14:00-22:20','Padeiro',i%2?'Abertura':'Fechamento','Padaria','',dias[i]??'','A','','','','1','',''].join(';'))].join('\n');
  async function importar(dias){
   await p.locator('#arquivoTxt').setInputFiles({name:'Equipe_Padaria.txt',mimeType:'text/plain',buffer:Buffer.from(txt(dias))});
   await p.waitForFunction(()=>equipe.length===14);
  }
  await importar(Array(14).fill('TER'));
  const antes=await p.evaluate(()=>{
   $('mes').value='11';$('ano').value='2026';gerarSetoresCore();
   return {ok:motor5x2.plano()?.auditoria?.ok,terca:descansosDomingo['2026-12-15']?.length};
  });
  assert.deepEqual(antes,{ok:true,terca:14});
  const salvo=await p.evaluate(()=>{
   window.confirm=()=>true;abrirEditorEquipe();retirarFolgasFixasEditor();
   return {salvou:salvarEquipeEditor(),ausente:!ultimaEscala,ocultou:$('tabelaCard').style.display==='none',pendentes:equipe.filter(f=>f.folgaPendente).length};
  });
  assert.deepEqual(salvo,{salvou:true,ausente:true,ocultou:true,pendentes:14});
  await importar(['TER']);
  await p.waitForFunction(()=>equipe.filter(f=>f.folgaPendente).length===13);
  const snapshot=()=>p.evaluate(()=>{
   const plano=motor5x2.plano(),m=+$('mes').value,a=+$('ano').value,bal=ultimaEscala.bal;
   const folgas=[8,15,22].map(d=>equipe.filter((_,i)=>statusDiaSet(i,new Date(a,m,d),m,a,bal)!=='trab').length);
   return {plano,folgas,domingos:trabalhoDomingo,horarios:window.horariosGeradosDomingo,feriados:trabalhoFeriado,comp:folgasCompensatorias};
  });
  await p.evaluate(()=>{
   $('mes').value='11';$('ano').value='2026';$('modoGeracao').value='mista';
   $('modoGeracao').dispatchEvent(new Event('change',{bubbles:true}));
   v387GuardarDomingos([13],false);selecaoManualDomingo={13:[0,1,2]};
   gerarSetoresCore();
  });
  const base=await snapshot();assert.ok(base.plano?.auditoria?.ok);assert.deepEqual(base.domingos[13],[0,1,2]);
  assert.ok(base.folgas.every(n=>n<14),'a equipe não fica toda de folga nas terças');
  await p.locator('#btnOtimizarFolgas').evaluate(el=>el.click());
  await p.waitForFunction(()=>!$('btnOtimizarFolgas').disabled);
  const aviso=await p.locator('#otimizarFolgasAviso').textContent();
  assert.match(aviso,/redistribuídas/);
  const otim=await snapshot();
  assert.ok(otim.plano.auditoria.ok);
  for(const k of ['domingos','horarios','feriados','comp'])assert.deepEqual(otim[k],base[k],k);
  assert.deepEqual(otim.plano.pessoas[0].folgas,base.plano.pessoas[0].folgas,'preserva a pessoa com folga fixa');
  for(let i=0;i<14;i++)assert.deepEqual(otim.plano.pessoas[i].semanas.map(w=>w.folgas.length),base.plano.pessoas[i].semanas.map(w=>w.folgas.length));
  const resumo=await p.evaluate(()=>window.v147MontarProjeto()?.resultado?.motor5x2?.pessoas);
  assert.deepEqual(resumo,otim.plano.pessoas,'o plano aceito entra no projeto');
  assert.deepEqual(erros,[]);
 }finally{await b.close();}
});

test('Setores: reimportar a FPRE815 sem remover pessoas não converte descanso automático em terça fixa',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage();
  p.setDefaultTimeout(10000);
  await p.route('https://**',r=>r.abort());
  await p.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
  await p.waitForTimeout(1800);
  await p.locator('#comeceFechar:visible').click({timeout:1800}).catch(()=>{});
  await p.locator('[data-home-setor="Padaria"]').evaluate(el=>el.click());
  await p.locator('.is-abrir:visible').first().evaluate(el=>el.click());
  const dados=await p.evaluate(async()=>{
   const cab='Matricula;Nome;Horario;Cargo;Turno;Setor;Subsetor;Folga;Situação;StatusERP;SituaçãoDetalhe;DataAdmissão;AptidaoDomingo;SetorEmprestimo;SegundaFolgaFixa';
   const mk=(i,dia='')=>[500+i,'Teste '+i,i%2?'06:00-14:20':'14:00-22:20','Padeiro',i%2?'Abertura':'Fechamento','Padaria','',dia,'A','','','','1','',''].join(';');
   parseEquipe([cab,...Array.from({length:14},(_,i)=>mk(i,i===0?'TER':''))].join('\n'));
   const erp=window.v152ImportarERP;
   const an=erp.analisar([{A:'FPRE815.COL - 09/12/2026 - 09:41:51'},
    {A:'01.02.03 , TESTE, FL 05 - GERENCIA, PADARIA'},
    {A:'600',B:'Pessoa teste',H:'06:00-14:20',I:'Trabalhando',J:'Padeiro'}]);
   await erp.conferirFPRE(an,erp.iniciarLeituraFPRE());
   erp.abrirPrevia(an,'FPRE815.xlsx');
   $('erpOpSaidas').checked=false;
   $('erpAplicar').click();
   $('mes').value='11';$('ano').value='2026';gerarSetoresCore();
   const plano=motor5x2.plano();
   return {pendentes:equipe.filter(f=>f.folgaPendente).length,total:equipe.length,
    fixa:equipe.find(f=>f.matricula==='500')?.folgaPendente,
    listasAutomaticas:$('equipeLista').textContent.match(/FOLGAS AUTOMÁTICAS/g)?.length||0,
    politica:escalaMotor.motorParaData('2026-12-08'),auditoria:motor5x2.estado().auditoria,
    terca:[8,15,22,29].map(d=>equipe.filter((_,i)=>statusDiaSet(i,new Date(2026,11,d),11,2026,ultimaEscala?.bal)!=='trab').length),
    folgasAutomaticas:plano?.pessoas?.[1]?.folgas};
  });
  assert.equal(dados.total,15);
  assert.equal(dados.pendentes,14,'é preciso conservar o automático após a atualização da planilha');
  assert.equal(dados.listasAutomaticas,14,'cadastro não exibe terça nos funcionários sem folga fixa');
  assert.equal(dados.fixa,false,'terça escolhida de verdade continua fixa');
  assert.equal(dados.politica,'5x2');
  assert.equal(dados.auditoria?.ok,true,JSON.stringify(dados.auditoria?.erros));
  assert.ok(dados.terca.every(n=>n<dados.total/2),JSON.stringify(dados.terca));
  assert.ok(dados.folgasAutomaticas.some(d=>new Date(d+'T12:00:00').getDay()!==2));
 }finally{await b.close();}
});


test('Frente de Loja: Editar equipe abre 120 pessoas sem calcular sugestão não pedida',async t=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true});
  const erros=[];p.on('pageerror',e=>erros.push(e.message));
  await p.route('https://**',r=>r.abort());
  await p.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
  await p.locator('#comeceFechar:visible').click({timeout:3000}).catch(()=>{});
  await p.locator('[data-home-setor="Frente de Loja"]').click();
  await p.locator('.is-abrir:visible').first().click();
  await p.evaluate(()=>{
   $('mes').value='11';$('ano').value='2026';
   equipe=Array.from({length:120},(_,i)=>({matricula:String(1000+i),nome:'Pessoa fictícia '+i,
     cargo:i%3?'OPERADOR DE CAIXA':'REPOSITOR',turno:i%2?'ABERTURA':'FECHAMENTO',
     setor:'Frente de Loja',horario:i%2?'06:00-14:20':'14:00-22:20',folgaFixa:2,
     folgaPendente:i!==119,folgaFixaExtra:i===119?5:null,situacao:'A'}));
   const calcular=sugestaoFolgasEditor;
   window.calculosNoEditor=0;
   sugestaoFolgasEditor=function(){++window.calculosNoEditor;return calcular();};
   $('btnEditarEquipe').addEventListener('click',()=>{window.inicioEditor=performance.now();},true);
   $('btnEditarEquipe').addEventListener('click',()=>{window.tempoEditor=performance.now()-window.inicioEditor;});
  });
  await p.locator('#btnEditarEquipe').click();
  await p.waitForFunction(()=>document.querySelectorAll('#equipeEditorRows .editor-row.emp-card').length===120);
  const abertura=await p.evaluate(()=>({ms:Math.round(window.tempoEditor),calculos:window.calculosNoEditor}));
  t.diagnostic('Clique para abrir 120 pessoas: '+abertura.ms+' ms; cálculos automáticos: '+abertura.calculos);
  assert.equal(abertura.calculos,0);
  const ultima=p.locator('#equipeEditorRows .editor-row').last();
  const resumo=ultima.locator('.emp-summary');
  assert.equal(await resumo.evaluate(el=>el.tagName),'BUTTON');
  assert.equal(await resumo.locator('button,[tabindex]').count(),0,'somente um ponto de tabulação no cartão fechado');
  await resumo.focus();
  await resumo.press('Enter');
  assert.equal(await resumo.getAttribute('aria-expanded'),'true');
  assert.equal(await ultima.locator('.ed-folga-extra').inputValue(),'5');
  await ultima.locator('.ed-folga-extra').selectOption('4');
  const salvo=await p.evaluate(()=>coletarEquipeEditor());
  assert.equal(salvo.dados.length,120);
  assert.equal(salvo.dados.at(-1).folgaFixaExtra,4);
  const destino=ultima.locator('.ed-setor-emprestimo');
  await ultima.locator('.ed-situacao').selectOption('EP');
  const novo=await destino.evaluate(el=>[...el.options].map(o=>o.value).find(v=>v&&v!=='Frente de Loja'));
  await destino.selectOption(novo);
  assert.equal((await p.evaluate(()=>coletarEquipeEditor())).dados.at(-1).setorEmprestimo,novo);
  await ultima.locator('.ed-situacao').selectOption('A');
  assert.equal(await p.evaluate(()=>window.calculosNoEditor),0);
  await p.locator('#btnSugerirFolgasEditor').click();
  await p.waitForFunction(()=>window.calculosNoEditor===1&&document.querySelector('#sugestaoFolgaEditor .folga-grafico'));
  assert.ok(await p.locator('#btnAplicarTodasFolgasEditor').isVisible());
  await ultima.locator('.ed-folga').selectOption('3');
  assert.equal(await p.evaluate(()=>window.calculosNoEditor),1);
  assert.equal(await p.locator('#btnAplicarTodasFolgasEditor').isVisible(),false);
  assert.deepEqual(erros,[]);
 }finally{await b.close();}
});
