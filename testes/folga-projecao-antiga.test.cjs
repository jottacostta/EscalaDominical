'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');

test('Setores: domingo de folga completa o 5×2, sem acumular descanso legado nem herdar excesso',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage(),erros=[];
  p.on('pageerror',e=>erros.push(e.message));
  await p.route('https://**',r=>r.abort());
  await p.goto(pathToFileURL(process.env.ESCALA_HTML||path.join(__dirname,'../setores/index.html')).href);
  const r=await p.evaluate(()=>{
   $('mes').value='0';$('ano').value='2027';
   equipe=[{nome:'Pessoa fictícia',matricula:'99901',horario:'06:00-14:20',turno:'Abertura',cargo:'Padeiro',setor:'Padaria',situacao:'A',folgaFixa:4,folgaPendente:false}];
   trabalhoDomingo={3:[],10:[0],17:[],24:[0],31:[]};
   trabalhoFeriado={};folgasCompensatorias={};
   descansosDomingo={'2027-01-23':[{i:0,origem:24,tipo:'ANTERIOR'}],'2027-01-28':[{i:0,origem:24,tipo:'POSTERIOR'}],'2027-01-29':[{i:0,origem:24,tipo:'POSTERIOR'}]};
   localStorage.setItem('escalaSetores.motor5x2.planos',JSON.stringify({'2026-12':{pessoas:{0:{chave:'m:99901',semanas:[{regime:'5x2',inicio:'2027-01-25',folgas:['2027-01-28','2027-01-29']}]}}}}));
   const plano=motor5x2.construir(), aplicar=motor5x2.aplicar(plano);
   renderTabela(0,2027,null);
   const col=[...$('tabelaEscala').querySelector('tbody tr').children].slice(3);
   const folgas=(a,b)=>col.slice(a-1,b).flatMap((c,n)=>c.classList.contains('f')?[a+n]:[]);
   const semana=plano.pessoas[0].semanas.find(x=>x.inicio==='2027-01-25');
   const injetado=JSON.parse(JSON.stringify(plano));
   injetado.pessoas[0].semanas.find(x=>x.inicio==='2027-01-25').folgas.push('2027-01-29');
   const auditoriaInjetada=motor5x2.auditar(injetado);
   return {auditoriaInjetada,aplicar,erros:plano.auditoria.erros,domingo24:col[23].className,sem24:folgas(18,24),
     sem31:folgas(25,31),plano31:semana.folgas,legada:descansosDomingo['2027-01-29'].length};

  });
  assert.equal(r.aplicar,true,JSON.stringify(r.erros));
  assert.equal(r.domingo24,'dom');
  assert.equal(r.sem24.length,2);
  assert.deepEqual(r.sem31,[28,31]);
  assert.deepEqual(r.plano31,['2027-01-28']);
  assert.equal(r.auditoriaInjetada.ok,false,'Terceira folga semanal injetada deve reprovar');
  assert.ok(r.auditoriaInjetada.erros.length>0);
  assert.equal(r.legada,1,'Preserva a fonte antiga em vez de sobrescrever o histórico');
  assert.deepEqual(erros,[]);
 }finally{await b.close();}
});

test('Setores: domingo de folga conta como descanso, preservando a fixa sem acrescentar uma terceira',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage();
  await p.route('https://**',r=>r.abort());
  await p.goto(pathToFileURL(process.env.ESCALA_HTML||path.join(__dirname,'../setores/index.html')).href);
  const resultados=await p.evaluate(()=>{
   $('mes').value='0';$('ano').value='2027';
   return [null,4,5,6].map(folgaFixa=>{
    motor5x2.aplicar(null);localStorage.clear();
    equipe=[{nome:'Pessoa fictícia',matricula:'99902',horario:'06:00-14:20',turno:'Abertura',cargo:'Padeiro',setor:'Padaria',situacao:'A',folgaFixa,folgaPendente:folgaFixa===null}];
    trabalhoDomingo={3:[],10:[0],17:[],24:[0],31:[]};
    trabalhoFeriado={};folgasCompensatorias={};descansosDomingo={};
    const plano=motor5x2.construir(),w=plano.pessoas[0].semanas.find(s=>s.inicio==='2027-01-25');
    const aplicado=motor5x2.aplicar(plano);
    renderTabela(0,2027,null);
    const dias=[...$('tabelaEscala').querySelector('tbody tr').children].slice(3);
    return {domingo:w.domingoFolga,folgas:w.folgas,aplicado,emRevisao:motor5x2.emRevisaoDsr(),planoAprovado:!!motor5x2.plano(),erros:plano.auditoria.erros,avisos:plano.auditoria.avisos,
      domingo24:dias[23].className,tabela:dias.slice(24,31).flatMap((c,n)=>c.classList.contains('f')?[25+n]:[])};
   });
  });
  for(const r of resultados){assert.equal(r.domingo,true);assert.equal(r.folgas.length,1);}
  for(const r of resultados.slice(0,3)){
   assert.equal(r.aplicado,true,JSON.stringify(r.erros));assert.equal(r.domingo24,'dom');
   assert.deepEqual(r.tabela,[Number(r.folgas[0].slice(-2)),31]);
  }
  assert.deepEqual(resultados[1].folgas,['2027-01-28']);
  assert.deepEqual(resultados[2].folgas,['2027-01-29']);
  assert.deepEqual(resultados[3].folgas,['2027-01-30']);
  assert.equal(resultados[3].aplicado,false,'Sábado fixo após domingo trabalhado não permite seis consecutivos');
  assert.ok(resultados[3].erros.some(s=>s.includes('6 dias seguidos')));
  assert.equal(resultados[3].emRevisao,true,'a prévia segue editável sem publicar');
  assert.equal(resultados[3].planoAprovado,false);
 }finally{await b.close();}
});

test('Setores: domingo encerra a própria semana e a virada de mês não aceita terceira folga herdada',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage();
  await p.route('https://**',r=>r.abort());
  await p.goto(pathToFileURL(process.env.ESCALA_HTML||path.join(__dirname,'../setores/index.html')).href);
  const r=await p.evaluate(()=>{
   $('mes').value='0';$('ano').value='2027';
   equipe=[{nome:'Pessoa fictícia',matricula:'99903',horario:'06:00-14:20',turno:'Abertura',cargo:'Padeiro',setor:'Padaria',situacao:'A',folgaFixa:4,folgaPendente:false}];
   trabalhoDomingo={3:[],10:[0],17:[],24:[],31:[]};
   trabalhoFeriado={};folgasCompensatorias={};descansosDomingo={};
   const base=motor5x2.construir(), porSemana=Object.fromEntries(base.pessoas[0].semanas.map(w=>[w.inicio,w.folgas]));
   const hist={'2026-12':{pessoas:{0:{chave:'m:99903',semanas:[{regime:'5x2',inicio:'2026-12-28',folgas:['2026-12-29','2026-12-31']}]}}}};
   const texto=JSON.stringify(hist);localStorage.setItem('escalaSetores.motor5x2.planos',texto);
   const extra=motor5x2.construir();
   const reabriu=motor5x2.aplicar(extra);
   return {baseErros:base.auditoria.erros, porSemana, reabriu, erros:extra.auditoria.erros,guardou:localStorage.getItem('escalaSetores.motor5x2.planos')===texto};
  });
  assert.deepEqual(r.baseErros,[]);
  assert.equal(r.porSemana['2027-01-04'].length,2);
  assert.ok(r.porSemana['2027-01-04'].includes('2027-01-07'));
  assert.deepEqual(r.porSemana['2027-01-11'],['2027-01-14']);
  assert.equal(r.reabriu,false,'Não liberar 3 descansos na mesma semana da virada');
  assert.ok(r.erros.some(m=>m.includes('2026-12-28')&&m.includes('2027-01-03')));
  assert.equal(r.guardou,true,'Não reescrever dezembro ao detectar o conflito');
 }finally{await b.close();}
});

test('Setores: fim de dezembro sem histórico não inventa jornada; com histórico conhecido, sete dias continuam bloqueados',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage();
  await p.route('https://**',r=>r.abort());
  await p.goto(pathToFileURL(process.env.ESCALA_HTML||path.join(__dirname,'../setores/index.html')).href);
  const r=await p.evaluate(()=>{
    $('mes').value='0';$('ano').value='2027';
    equipe=[{nome:'Pessoa fictícia',matricula:'99988',horario:'06:00-14:20',turno:'Abertura',cargo:'Padeiro',setor:'Padaria',situacao:'A',folgaFixa:2,folgaPendente:true}];
    montarHistoricoManual();
    $('hist_ult_0').checked=true;
    trabalhoDomingo={3:[],10:[0],17:[],24:[],31:[]};trabalhoFeriado={};folgasCompensatorias={};descansosDomingo={};
    const chave='escalaSetores.motor5x2.planos';
    function plano(comSemanaAnterior,exatamenteSeis=false){
      motor5x2.configurar({});
      const semanas=[{regime:'5x2',inicio:'2026-12-28',fim:'2027-01-03',folgas:['2026-12-29']}];
      // Histórico sintético com trabalho já registrado de terça a domingo.
      if(comSemanaAnterior)semanas.unshift({regime:'5x2',inicio:'2026-12-21',fim:'2026-12-27',folgas:exatamenteSeis?['2026-12-21','2026-12-22']:['2026-12-21']});
      localStorage.setItem(chave,JSON.stringify({'2026-12':{pessoas:{0:{chave:'m:99988',semanas}}}}));
      return motor5x2.construir();
    }
    const semHistorico=plano(false),comHistorico=plano(true),seis=plano(true,true);
    return {sem:semHistorico.auditoria,com:comHistorico.auditoria,seis:seis.auditoria,folgas:semHistorico.pessoas[0].semanas[0].folgas,domingo:semHistorico.pessoas[0].semanas[0].domingoFolga};
  });
  assert.equal(r.sem.ok,true,JSON.stringify(r.sem.erros));
  assert.ok(r.sem.avisosJornada.some(s=>s.includes('histórico de jornada incompleto')));
  assert.deepEqual(r.folgas,['2026-12-29']);
  assert.equal(r.domingo,true);
  assert.equal(r.com.ok,false);
  assert.ok(r.com.erros.some(s=>s.includes('7 dias seguidos na fronteira 2026-12-28')));
  assert.equal(r.seis.ok,false);
  assert.ok(r.seis.erros.some(s=>s.includes('6 dias seguidos na fronteira 2026-12-28')),JSON.stringify(r.seis.erros));
 }finally{await b.close();}
});

test('Setores: segunda pós-balanço não recebe DSR de nenhuma liderança, incluindo CPD',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage();
  await p.route('https://**',r=>r.abort());
  await p.goto(pathToFileURL(process.env.ESCALA_HTML||path.join(__dirname,'../setores/index.html')).href);
  const r=await p.evaluate(()=>{
   $('mes').value='0';$('ano').value='2027';
   datasBalanco.push({a:2027,m:0,d:24});
   const cargos=['Encarregado','Subencarregado','Líder de Padaria','Assistente de CPD','Auxiliar de CPD','Padeiro'];
   equipe=cargos.map((cargo,i)=>({nome:'Pessoa '+i,matricula:String(9900+i),cargo,setor:'Padaria',turno:'Abertura',horario:'06:00-14:20',situacao:'A',folgaFixa:2,folgaPendente:true}));
   trabalhoDomingo={3:[],10:[],17:[],24:[0,1,2,3,4,5],31:[0,1,2,3,4,5]};trabalhoFeriado={};folgasCompensatorias={};descansosDomingo={};
   const plano=motor5x2.construir(), segunda='2027-01-25';
   const proibidos=cargos.slice(0,5).map((_,i)=>plano.designadas[segunda]?.includes(i)??false);
   function testa(i){
    const editado=JSON.parse(JSON.stringify(plano)),p=editado.pessoas[i],w=p.semanas.find(x=>x.inicio===segunda);
    const antiga=w.folgas[0];
    if(!w.folgas.includes(segunda)){
     w.folgas=w.folgas.map(k=>k===antiga?segunda:k);w.designadas=w.folgas.slice();
     p.folgas=p.folgas.map(k=>k===antiga?segunda:k);
     editado.designadas[antiga]=editado.designadas[antiga].filter(x=>x!==i);
     if(!editado.designadas[antiga].length)delete editado.designadas[antiga];
     (editado.designadas[segunda]||=[]).push(i);
    }
    return motor5x2.auditar(editado).erros.some(e=>e.includes('Pessoa '+i+': DSR não pode cair na segunda-feira após o balanço'));
   }
   return {proibidos,recusas:cargos.map((_,i)=>testa(i)),folgas:cargos.map((_,i)=>plano.pessoas[i].semanas.find(x=>x.inicio===segunda).folgas.length)};
  });
  assert.deepEqual(r.proibidos,[false,false,false,false,false]);
  assert.deepEqual(r.recusas,[true,true,true,true,true,false]);
  assert.deepEqual(r.folgas,[2,2,2,2,2,2]);
 }finally{await b.close();}
});

test('Setores: antes de bloquear a jornada, o motor troca uma folga automática sem aumentar o total semanal',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage();await p.route('https://**',r=>r.abort());
  await p.goto(pathToFileURL(process.env.ESCALA_HTML||path.join(__dirname,'../setores/index.html')).href);
  const r=await p.evaluate(()=>{
   $('mes').value='0';$('ano').value='2027';
   equipe=Array.from({length:8},(_,i)=>({nome:'Pessoa '+i,matricula:String(99970+i),cargo:'Padeiro',setor:'Padaria',turno:i<4?'Abertura':'Fechamento',horario:i<4?'06:00-14:20':'14:00-22:20',situacao:'A',folgaFixa:2,folgaPendente:true}));
   trabalhoDomingo={3:[],10:[0],17:[],24:[0],31:[]};trabalhoFeriado={};folgasCompensatorias={};descansosDomingo={};
   const plano=motor5x2.construir(),pessoa=plano.pessoas[0];
   const antes=JSON.stringify(trabalhoDomingo);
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
   plano.auditoria=motor5x2.auditar(plano);
   const travado=motor5x2.repararJornada(plano,{0:true});
   const corrigido=motor5x2.repararJornada(plano);
   return {erros:plano.auditoria.erros,travado:travado.auditoria.ok,novo:corrigido.auditoria,
     folgas:corrigido.pessoas[0].semanas.filter(x=>['2027-01-04','2027-01-11'].includes(x.inicio)).map(x=>x.folgas),
     domingosIgual:antes===JSON.stringify(trabalhoDomingo)};
  });
  assert.ok(r.erros.some(x=>x.includes('7 dias seguidos')),JSON.stringify(r));
  assert.equal(r.travado,false,'Escolhas travadas não são reescritas');
  assert.equal(r.novo.ok,true,JSON.stringify(r));
  assert.deepEqual(r.folgas.map(x=>x.length),[2,1]);
  assert.equal(r.domingosIgual,true);
 }finally{await b.close();}
});

test('V429: no Automático, duas folgas já cumpridas em dezembro orientam a escolha de 03/01 sem alterar a vaga',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage(),erros=[];p.on('pageerror',e=>erros.push(e.message));
  await p.route('https://**',r=>r.abort());
  await p.goto(pathToFileURL(process.env.ESCALA_HTML||path.join(__dirname,'../setores/index.html')).href);
  const r=await p.evaluate(()=>{
   $('mes').value='0';$('ano').value='2027';$('modoGeracao').value='motor';$('modoCobertura').value='funcao';
   equipe=Array.from({length:8},(_,i)=>({nome:'Pessoa fictícia '+i,matricula:'900'+i,cargo:'Repositor',setor:'Mercearia',situacao:'A',
     turno:i<4?'ABERTURA':'FECHAMENTO',horario:i<4?'06:00':'12:00',folgaPendente:true}));
   carregarCfgFuncao(true);coberturaFuncao.base={repositor:4};
   HORARIOS_OFICIAIS_DOMINGO=[['06:00','14:20'],['12:00','20:20']];
   datasBalanco=[];trabalhoFeriado={};folgasCompensatorias={};selecaoManualDomingo={};horariosManuaisDomingo={};
   gerarSetoresCore();
   const antes=trabalhoDomingo[3].slice(),alvo=equipe.findIndex((f,i)=>!antes.includes(i)&&f.turno==='ABERTURA');
   const hist={pessoas:{0:{chave:'m:'+equipe[alvo].matricula,semanas:[{regime:'5x2',inicio:'2026-12-28',fim:'2027-01-03',folgas:['2026-12-29','2026-12-31']}]}}};
   const key='escalaSetores.motor5x2.planos';localStorage.setItem(key,JSON.stringify({'2026-12':hist}));
   gerarSetoresCore();
   const plano=motor5x2.plano(),depois=trabalhoDomingo[3].slice(),lista=Object.values(trabalhoDomingo);
   return {antes,alvo,depois,lista,ok:plano?.auditoria.ok,folgas:plano?.pessoas[alvo]?.semanas[0].folgas,
     preservou:JSON.stringify(JSON.parse(localStorage.getItem(key))['2026-12'])===JSON.stringify(hist),msg:$('validacao').textContent};
  });
  assert.ok(r.alvo>=0);assert.ok(r.depois.includes(r.alvo),r.msg);
  assert.equal(r.depois.length,r.antes.length);assert.equal(r.ok,true,r.msg);
  assert.deepEqual(r.folgas,['2026-12-29','2026-12-31']);assert.equal(r.preservou,true);
  for(let j=2;j<r.lista.length;j++)for(const i of r.lista[j])assert.ok(!r.lista[j-1].includes(i)||!r.lista[j-2].includes(i));
  assert.deepEqual(erros,[]);
 }finally{await b.close();}
});

test('V429: conflito de cobertura com feriado e balanço nunca deixa liderança sem as duas folgas',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage();await p.route('https://**',r=>r.abort());
  await p.goto(pathToFileURL(process.env.ESCALA_HTML||path.join(__dirname,'../setores/index.html')).href);
  const r=await p.evaluate(()=>{
   $('mes').value='0';$('ano').value='2027';
   equipe=['Encarregado','Subencarregado'].map((cargo,i)=>({nome:'Pessoa fictícia '+i,matricula:'990'+i,cargo,setor:'Mercearia',situacao:'A',
    turno:i?'FECHAMENTO':'ABERTURA',horario:i?'12:00':'06:00',folgaPendente:true}));
   datasBalanco=[{a:2027,m:0,d:24}];
   trabalhoDomingo={3:[],10:[],17:[],24:[0,1],31:[]};trabalhoFeriado={20:[0,1]};descansosDomingo={};
   folgasCompensatorias={'1_0':'2027-01-19','1_1':'2027-01-18'};
   const antes=JSON.stringify([trabalhoDomingo,trabalhoFeriado,folgasCompensatorias]);
   const plano=motor5x2.construir();
   const semana=Object.values(plano.pessoas).map(p=>p.semanas.find(w=>w.inicio==='2027-01-18').folgas);
   const aplicou=motor5x2.aplicar(plano),previa=motor5x2.edicaoPreviaDsr?.();
   return {semana,erros:plano.auditoria.erros,ok:plano.auditoria.ok,aplicou,visiveis:semana.map((ds,i)=>ds.filter(k=>previa?.tem(i,k)).length),
    intacto:antes===JSON.stringify([trabalhoDomingo,trabalhoFeriado,folgasCompensatorias])};
  });
  assert.deepEqual(r.semana.map(x=>x.length),[2,2],JSON.stringify(r.erros));
  assert.ok(r.semana.every(x=>!x.includes('2027-01-20')));
  assert.ok(!r.semana[0].includes('2027-01-19')&&!r.semana[1].includes('2027-01-18'));
  assert.ok(r.intacto);
  // Com as duas compensações confirmadas e ambos trabalhando no feriado, falta
  // um dia para manter liderança todos os dias. Não esconda o conflito nem retire DSR.
  assert.equal(r.ok,false);assert.equal(r.aplicou,false);assert.deepEqual(r.visiveis,[2,2]);assert.ok(r.erros.some(e=>e.includes('sem cobertura')));
  assert.ok(!r.erros.some(e=>e.includes('não encontrei duas')||e.includes('ficou com 0 folga')));
 }finally{await b.close();}
});

test('V430: duas pessoas de horários diferentes preservam as folgas cumpridas na virada e as vagas do domingo',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage();await p.route('https://**',r=>r.abort());
  await p.goto(pathToFileURL(process.env.ESCALA_HTML||path.join(__dirname,'../setores/index.html')).href);
  const r=await p.evaluate(()=>{
   $('mes').value='0';$('ano').value='2027';$('modoGeracao').value='motor';$('modoCobertura').value='funcao';
   const horas=['06:00','06:15','06:30','07:00','12:00','12:15','12:30','13:00'];
   equipe=horas.map((horario,i)=>({nome:'Pessoa fictícia '+i,matricula:'904'+i,cargo:'Repositor',setor:'Mercearia',situacao:'A',turno:i<4?'ABERTURA':'FECHAMENTO',horario,folgaPendente:true}));
   carregarCfgFuncao(true);coberturaFuncao.base={repositor:4};
   HORARIOS_OFICIAIS_DOMINGO=[['06:00','14:20'],['07:00','15:20'],['12:00','20:20']];
   datasBalanco=[];trabalhoFeriado={};folgasCompensatorias={};selecaoManualDomingo={};horariosManuaisDomingo={};
   previsoesDomingo={};sugestaoAnteriorFuncao={};estadoFinalMes={};ultimaEscala=null;
   const alvos=[1,6],hist={pessoas:Object.fromEntries(alvos.map(i=>[i,{chave:'m:'+equipe[i].matricula,semanas:[{regime:'5x2',inicio:'2026-12-28',fim:'2027-01-03',folgas:['2026-12-29','2026-12-31']}]}]))};
   const key='escalaSetores.motor5x2.planos';localStorage.setItem(key,JSON.stringify({'2026-12':hist}));
   gerarSetoresCore();
   const depois=trabalhoDomingo[3].slice(),plano=motor5x2.plano(),hs=depois.map(i=>horarioDomingoSelecionado(3,i));
   return {alvos,depois,hs,validou:plano?.auditoria.ok,msg:$('validacao').textContent,
     preservou:JSON.stringify(JSON.parse(localStorage.getItem(key))['2026-12'])===JSON.stringify(hist)};
  });
  assert.ok(r.alvos.every(i=>r.depois.includes(i)),JSON.stringify(r));
  assert.equal(r.depois.length,4);assert.equal(r.validou,true,r.msg);
  assert.ok(r.hs.some(h=>['06:00','07:00'].includes(String(h).split('-')[0])));
  assert.ok(r.hs.some(h=>String(h).startsWith('12:00')));assert.equal(r.preservou,true);
 }finally{await b.close();}
});

test('V430: replanejamento conjunto recupera liderança na segunda sem sacrificar as duas folgas',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage();await p.route('https://**',r=>r.abort());
  await p.goto(pathToFileURL(process.env.ESCALA_HTML||path.join(__dirname,'../setores/index.html')).href);
  const r=await p.evaluate(()=>{
   $('mes').value='0';$('ano').value='2027';
   equipe=['Encarregado','Subencarregado','Balconista','Balconista'].map((cargo,i)=>({nome:'Pessoa fictícia '+i,matricula:'906'+i,cargo,setor:'Perfumaria',situacao:'A',turno:i%2?'FECHAMENTO':'ABERTURA',horario:i%2?'12:00':'06:00',folgaPendente:true}));
   datasBalanco=[{a:2027,m:0,d:24}];trabalhoDomingo={3:[0,2],10:[1,3],17:[0,2],24:[0,1,2,3],31:[1,3]};trabalhoFeriado={20:[0,1,2,3]};folgasCompensatorias={};descansosDomingo={};
   const q=motor5x2.construir(),inicio='2027-01-18',semana=i=>q.pessoas[i].semanas.find(w=>w.inicio===inicio);
   // Representa o impasse de uma distribuição pessoa a pessoa: os dois
   // líderes acabaram com DSR na segunda. Mantém duas folgas por pessoa.
   const ajustar=(i,ds)=>{
    const w=semana(i),t=i?'FECHAMENTO':'ABERTURA';
    for(const k of w.folgas){
      q.designadas[k]=q.designadas[k].filter(j=>j!==i);if(!q.designadas[k].length)delete q.designadas[k];
      q.equilibrioTurnos[k].folgas[t]--;q.equilibrioTurnos[k].duplasLider.perfumaria.folgas--;
    }
    w.folgas=ds;w.designadas=ds.slice();q.pessoas[i].folgas=q.pessoas[i].semanas.flatMap(w=>w.folgas);
    for(const k of ds){(q.designadas[k]||=[]).push(i);q.equilibrioTurnos[k].folgas[t]++;q.equilibrioTurnos[k].duplasLider.perfumaria.folgas++;}
   };
   ajustar(0,['2027-01-18','2027-01-21']);ajustar(1,['2027-01-18','2027-01-22']);
   q.adicionadas=JSON.parse(JSON.stringify(q.designadas));q.auditoria=motor5x2.auditar(q);
   const antes=JSON.stringify([trabalhoDomingo,trabalhoFeriado,folgasCompensatorias]);
   const corrigido=motor5x2.repararLiderancaSemanal?.(q)||q;
   const folgas=[0,1].map(i=>corrigido.pessoas[i].semanas.find(w=>w.inicio===inicio).folgas);
   const travado=motor5x2.repararLiderancaSemanal?.(q,{0:true,1:true})||q;
   return {antes:q.auditoria,novo:corrigido.auditoria,folgas,travado:travado.auditoria.ok,
    preservou:antes===JSON.stringify([trabalhoDomingo,trabalhoFeriado,folgasCompensatorias])};
  });
  assert.ok(r.antes.erros.some(e=>e.includes('sem cobertura em 2027-01-18')),JSON.stringify(r));
  assert.equal(r.novo.ok,true,JSON.stringify(r));assert.deepEqual(r.folgas.map(x=>x.length),[2,2]);
  assert.ok(!r.folgas[0].some(k=>r.folgas[1].includes(k)));assert.equal(r.travado,false);assert.equal(r.preservou,true);
 }finally{await b.close();}
});

test('V450: impasse de sábado fixo não interrompe reparo das outras jornadas',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage();await p.route('https://**',r=>r.abort());
  await p.goto(pathToFileURL(process.env.ESCALA_HTML||path.join(__dirname,'../setores/index.html')).href);
  const r=await p.evaluate(()=>{
   $('mes').value='0';$('ano').value='2027';
   equipe=Array.from({length:8},(_,i)=>({nome:'Pessoa '+i,matricula:String(99970+i),cargo:'Padeiro',setor:'Padaria',turno:i<4?'Abertura':'Fechamento',horario:i<4?'06:00-14:20':'14:00-22:20',situacao:'A',folgaFixa:i===0?6:null,folgaPendente:i!==0}));
   trabalhoDomingo={3:[],10:[0,1],17:[],24:[0,1],31:[]};trabalhoFeriado={};folgasCompensatorias={};descansosDomingo={};
   const plano=motor5x2.construir(),pessoa=plano.pessoas[1],fixa=JSON.stringify(plano.pessoas[0]),domingos=JSON.stringify(trabalhoDomingo);
   for(const [ini,dias] of [['2027-01-04',['2027-01-04','2027-01-05']],['2027-01-11',['2027-01-15']]]){
    const w=pessoa.semanas.find(x=>x.inicio===ini);
    for(const k of w.folgas){
      plano.designadas[k]=(plano.designadas[k]||[]).filter(i=>i!==1);
      if(!plano.designadas[k].length)delete plano.designadas[k];
    }
    w.folgas=dias;w.designadas=dias.slice();dias.forEach(k=>(plano.designadas[k]||=[]).push(1));
   }
   pessoa.folgas=pessoa.semanas.flatMap(x=>x.folgas);
   for(const [k,d] of Object.entries(plano.equilibrioTurnos)){
    d.folgas.ABERTURA=(plano.designadas[k]||[]).filter(i=>i<4).length;
    d.folgas.FECHAMENTO=(plano.designadas[k]||[]).filter(i=>i>=4).length;
   }
   plano.auditoria=motor5x2.auditar(plano);
   const reparado=motor5x2.repararJornada(plano);
   return {antes:plano.auditoria.infracoesJornada.map(x=>x.i),depois:reparado.auditoria.infracoesJornada.map(x=>x.i),
     fixa:fixa===JSON.stringify(reparado.pessoas[0]),domingos:domingos===JSON.stringify(trabalhoDomingo),
     contagem:reparado.pessoas[1].semanas.map(w=>w.folgas.length),alvo:reparado.pessoas[1].semanas.map(w=>w.alvo)};
  });
  assert.ok(r.antes.includes(0)&&r.antes.includes(1),JSON.stringify(r));
  assert.ok(r.depois.includes(0)&&!r.depois.includes(1),JSON.stringify(r));
  assert.equal(r.fixa,true);assert.equal(r.domingos,true);assert.deepEqual(r.contagem,r.alvo);
 }finally{await b.close();}
});
