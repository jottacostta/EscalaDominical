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
    return {domingo:w.domingoFolga,folgas:w.folgas,aplicado,erros:plano.auditoria.erros,avisos:plano.auditoria.avisos,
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
  assert.equal(resultados[3].aplicado,true,JSON.stringify(resultados[3].erros));
  assert.deepEqual(resultados[3].tabela,[30,31]);
  assert.ok(resultados[3].avisos.some(s=>s.includes('6 dias consecutivos')));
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
