'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const html=path.join(__dirname,'../setores/index.html');
const fonte=fs.readFileSync(html,'utf8');
const regra=fonte.slice(fonte.indexOf('function parearTurnosDomingo('),fonte.indexOf('function cargosDivisao('));
const parear=vm.runInThisContext(regra+'\nparearTurnosDomingo');
const turno=i=>i>=5?'FECHAMENTO':'ABERTURA';
const cargo=()=> 'Padeiro';
const ids=r=>Array.from(r.escolhidos);

test('Setores: forma pares entre turnos sem exceder meta nem mudar o cargo',()=>{
 assert.deepEqual(ids(parear([0,1,2,3],[0,1,2,3,5,6],{turno,cargo})),[0,6,1,5]);
 assert.deepEqual(ids(parear([0,1,2],[0,1,2,5],{turno,cargo})),[0,5,1]);
 assert.deepEqual(ids(parear([0,1,2],[0,1,2,5],{turno,cargo:i=>i===5?'Balconista':'Padeiro'})),[0,1,2]);
 assert.deepEqual(ids(parear([0,1,2,3],[0,1,2,3,5,6],{turno,cargo,limites:{FECHAMENTO:1}})),[0,5,1,2]);
});
test('Setores: mantém manual, restrição explícita e escala possível quando falta contraparte',()=>{
 const fixa={turno,cargo,imoveis:new Set([0,1,2])};
 assert.deepEqual(ids(parear([0,1,2],[0,1,2,5],fixa)),[0,1,2]);
 assert.deepEqual(ids(parear([0,1,2],[0,1,2,5],{...fixa,imoveis:new Set([1,2])})),[1,5,2]);
 assert.deepEqual(ids(parear([0,1],[0,1],{turno,cargo})),[0,1]);
 assert.deepEqual(ids(parear([0,1],[0,1,5],{turno,cargo,permite:()=>false})),[0,1]);
});
test('Setores: Dividir sugere equipe dominical com abertura e fechamento sem terceiro domingo',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage();const erros=[];p.on('pageerror',e=>erros.push(e.message));
  await p.route('https://**',r=>r.abort());
  await p.goto(pathToFileURL(html).href);
  const r=await p.evaluate(()=>{
   $('mes').value='0';$('ano').value='2027';$('modoGeracao').value='motor';$('modoCobertura').value='dividir';
   equipe=Array.from({length:6},(_,i)=>({nome:'Pessoa fictícia '+i,matricula:'9980'+i,
     turno:i===5?'FECHAMENTO':'ABERTURA',horario:i===5?'14:00-22:20':'06:00-14:20',
     cargo:'Padeiro',setor:'Padaria',situacao:'A',folgaFixa:2,folgaPendente:false}));
   trabalhoFeriado={};folgasCompensatorias={};descansosDomingo={};selecaoManualDomingo={};
   montarHistoricoManual();
   $('modoGeracao').value='mista';
   selecaoManualDomingo={3:[0]};
   const sugestao=window.v234Sugestoes.candidatosDoDia(3,1).map(x=>turnoDivisao(x.i));
   const protegidos=selecaoManualDomingo[3].slice();
   $('modoGeracao').value='manual';
   const sugestaoManual=window.v234Sugestoes.candidatosDoDia(3,1).map(x=>turnoDivisao(x.i));
   $('modoGeracao').value='motor';selecaoManualDomingo={};
   window.gerarSetoresCore();
   return {sugestao,sugestaoManual,protegidos,dom:trabalhoDomingo,amostra:(trabalhoDomingo[3]||[]).map(turnoDivisao),
     msg:$('validacao').textContent};
  });
  assert.deepEqual(r.sugestao,['FECHAMENTO']);
  assert.deepEqual(r.sugestaoManual,['FECHAMENTO']);
  assert.deepEqual(r.protegidos,[0]);
  assert.deepEqual(r.amostra,['ABERTURA','FECHAMENTO','ABERTURA'],r.msg);
  const datas=Object.keys(r.dom).map(Number).sort((a,b)=>a-b);
  for(let j=2;j<datas.length;j++)for(const i of r.dom[datas[j]])assert.ok(
    !r.dom[datas[j-1]].includes(i)||!r.dom[datas[j-2]].includes(i),'Não pode escalar três domingos seguidos');
  assert.deepEqual(erros,[]);
 }finally{await b.close();}
});

test('V420 Misto 50% preserva a meta mensal ímpar no gerador e independe da ordem dos cargos',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 async function gerar(mes,n,inverter=false){
  const p=await b.newPage();
  try{
   await p.route('https://**',r=>r.abort());await p.goto(pathToFileURL(html).href);
   return await p.evaluate(({mes,n,inverter})=>{
    $('mes').value=String(mes);$('ano').value='2027';$('modoGeracao').value='mista';$('modoCobertura').value='50';
    v341Regime.definir('2x1',0); // V420: preserva o cenário do regime anterior explicitamente escolhido.
    // Este cenário mede o arredondamento sem mínimos de abertura dominical.
    equipe=['Operador de Padaria','Auxiliar de Padaria','Balconista'].slice(0,n).map((cargo,i)=>({
     nome:'Pessoa fictícia '+i,matricula:'9980'+i,turno:'ABERTURA',horario:'06:00-14:20',
     cargo,setor:'Padaria',situacao:'A',folgaPendente:false
    }));
    if(inverter)equipe.reverse();
    trabalhoFeriado={};folgasCompensatorias={};descansosDomingo={};selecaoManualDomingo={};
    montarHistoricoManual();window.gerarSetoresCore();
    const meta=Object.values(alvosPorDomingo);
    const escalados=Object.values(trabalhoDomingo);
    return {meta,preenchidas:escalados.map(ids=>ids.length),
     porCargo:Object.fromEntries(equipe.map((e,i)=>[e.cargo,escalados.filter(ids=>ids.includes(i)).length]))};
   },{mes,n,inverter});
  }finally{await p.close();}
 }
 try{
  for(const [mes,meta] of [[0,[2,2,2,1,1]],[1,[2,2,1,1]]]){
   for(const inverter of [false,true]){
    const r=await gerar(mes,3,inverter);
    assert.deepEqual(r.meta,meta);
    assert.equal(r.preenchidas.length,meta.length);
    assert.ok(r.preenchidas.every((n,i)=>n>0&&n<=meta[i]));
    const contagens=Object.values(r.porCargo).sort();
    assert.deepEqual(contagens,mes===0?[2,2,3]:[2,2,2]);
   }
  }
  assert.deepEqual((await gerar(0,2)).porCargo,(await gerar(0,2,true)).porCargo);
 }finally{await b.close();}
});

test('V420 Automático cobre os domingos alternando líderes em 1×1 quando o 2×2 deixaria um vazio',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage();const erros=[];p.on('pageerror',e=>erros.push(e.message));
  await p.route('https://**',r=>r.abort());
  await p.goto(pathToFileURL(html).href);
  const r=await p.evaluate(()=>{
   $('mes').value='1';$('ano').value='2027';$('modoGeracao').value='motor';$('modoCobertura').value='50';
   equipe=['Encarregado','Subencarregado','Padeiro','Padeiro','Padeiro','Padeiro'].map((cargo,i)=>({
    nome:'Pessoa fictícia '+i,matricula:'990'+i,cargo,turno:i%2?'FECHAMENTO':'ABERTURA',
    horario:i%2?'14:00-22:20':'06:00-14:20',setor:'Padaria',situacao:'A',folgaPendente:false
   }));
   trabalhoFeriado={};folgasCompensatorias={};descansosDomingo={};selecaoManualDomingo={};
   montarHistoricoManual();
   // As duas lideranças trabalharam o penúltimo domingo e folgaram o último.
   // O ciclo 2×2 normal deixaria 07/02 sem ambas; no 1×1 uma pode trabalhar.
   window.v341Regime.definir('2x2',0);window.v341Regime.cicloDe=()=>4;
   historicoManual=i=>({penultimo:i<2,ultimo:false});
   historicoTrabalhou=(i,j)=>i<2&&j===0;
   window.gerarSetoresCore();
   return {esc:Object.values(trabalhoDomingo),excecoes:ultimaEscala.excecoesLideranca1x1,msg:$('validacao').textContent};
  });
  assert.deepEqual(r.esc.map(ids=>ids.filter(i=>i<2)),[[0],[1],[1],[0]]);
  assert.deepEqual(r.excecoes,{'7':0});
  assert.ok(r.esc.every(ids=>ids.length===3));
  assert.match(r.msg,/liderança em rodízio 1×1/);
  assert.match(r.msg,/Folgas do 5×2 conferidas/);
  assert.deepEqual(erros,[]);
 }finally{await b.close();}
});

test('V420: folgas 5×2 preservam cargo essencial no turno e sinalizam conflito entre folgas fixas',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage();const erros=[];p.on('pageerror',e=>erros.push(e.message));
  await p.route('https://**',r=>r.abort());await p.goto(pathToFileURL(html).href);
  const r=await p.evaluate(()=>{
   $('mes').value='1';$('ano').value='2027';
   const grupos=[
    ['Padaria','Padeiro','ABERTURA','06:00-14:20','08:00-16:20'],
    ['Padaria','Padeiro','FECHAMENTO','13:40-22:00','14:00-22:20'],
    ['Padaria','Confeiteiro','ABERTURA','06:00-14:20','08:00-16:20'],
    ['Açougue','Açougueiro','FECHAMENTO','13:40-22:00','14:00-22:20'],
    ['Laticínios','Balconista','ABERTURA','06:00-14:20','08:00-16:20']
   ];
   equipe=grupos.flatMap(([setor,cargo,turno,a,b],j)=>[a,b].map((horario,k)=>({
    nome:'Pessoa fictícia '+j+'-'+k,matricula:'989'+j+k,cargo:cargo+(k?' II':' I'),
    turno,horario,setor,situacao:'A',folgaPendente:false
   })));
   trabalhoDomingo={7:[],14:[],21:[],28:[]};trabalhoFeriado={};folgasCompensatorias={};descansosDomingo={};
   const plano=window.motor5x2.construir();
   const cobertura=Object.entries(plano.equilibrioTurnos).filter(([k])=>k.startsWith('2027-02')&&k>='2027-02-15');
   const postos=cobertura.flatMap(([data,d])=>Object.values(d.postos).filter(x=>x.essencial&&x.total>0).map(x=>({data,...x})));
   equipe[2].folgaFixa=2;equipe[3].folgaFixa=2;
   const conflito=window.motor5x2.construir();
   return {ok:plano.auditoria.ok,postos,avisos:conflito.auditoria.avisos,fixas:[2,3].map(i=>conflito.pessoas[i].folgas.includes('2027-02-16'))};
  });
  assert.equal(r.ok,true);
  assert.equal(new Set(r.postos.map(x=>x.rotulo)).size,5);
  assert.ok(r.postos.every(x=>x.folgas<x.total),JSON.stringify(r.postos.filter(x=>x.folgas>=x.total)));
  assert.deepEqual(r.fixas,[true,true]);
  assert.ok(r.avisos.some(s=>/2027-02-16.*ninguém de Padeiro · fechamento/.test(s)));
  assert.deepEqual(erros,[]);
 }finally{await b.close();}
});

test('V420: às 10h é intermediário e cobre um lado sem trocar os turnos fixos',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage();const erros=[];p.on('pageerror',e=>erros.push(e.message));
  await p.route('https://**',r=>r.abort());await p.goto(pathToFileURL(html).href);
  const r=await p.evaluate(()=>{
   $('mes').value='1';$('ano').value='2027';$('modoGeracao').value='motor';
   equipe=['06:00','10:00','14:00'].map((horario,i)=>({
    nome:'Pessoa fictícia '+i,matricula:'988'+i,cargo:'Padeiro',situacao:'A',
    turno:i===2?'FECHAMENTO':'ABERTURA',horario
   }));
   atribuirHorariosAutomaticosDomingo(7,[0,1]);
   atribuirHorariosAutomaticosDomingo(14,[1,2]);
   atribuirHorariosAutomaticosDomingo(21,[2]);
   return {flex:ehIntermediario(equipe[1]),editor:editorTurno(equipe[1].turno,equipe[1].horario),
    abertura:Object.values(horariosGeradosDomingo[7]).map(faixaHorarioDomingo),
    fechamento:Object.values(horariosGeradosDomingo[14]).map(faixaHorarioDomingo),
    soFechamento:faixaHorarioDomingo(horariosGeradosDomingo[21][2])};
  });
  assert.equal(r.flex,true);
  assert.match(r.editor,/value="INTERMEDIARIO" selected/);
  assert.deepEqual(r.abertura,['ABERTURA','FECHAMENTO']);
  assert.deepEqual(r.fechamento,['ABERTURA','FECHAMENTO']);
  assert.equal(r.soFechamento,'FECHAMENTO');
  assert.deepEqual(erros,[]);
 }finally{await b.close();}
});

test('V420: equipe pequena do Hortifruti separa as folgas dos líderes e balconistas do seu turno',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage();const erros=[];p.on('pageerror',e=>erros.push(e.message));
  await p.route('https://**',r=>r.abort());await p.goto(pathToFileURL(html).href);
  const r=await p.evaluate(()=>{
   $('mes').value='1';$('ano').value='2027';
   equipe=['Encarregado','Subencarregado','Balconista de Hortifruti','Balconista'].map((cargo,i)=>({
    nome:'Pessoa fictícia '+i,matricula:'982'+i,cargo,turno:i%2?'FECHAMENTO':'ABERTURA',
    horario:i%2?'14:00-22:20':'06:00-14:20',setor:i%2?'Hortifruti':'FLV',situacao:'A',folgaPendente:false
   }));
   trabalhoDomingo={7:[0,3],14:[1,2],21:[0,3],28:[1,2]};trabalhoFeriado={};folgasCompensatorias={};descansosDomingo={};
   const auto=window.motor5x2.construir();
   const colisao=Object.entries(auto.equilibrioTurnos).filter(([data,d])=>{
    if(feriados(2027,1)[Number(data.slice(-2))])return false;
    const h=d.hortifruti;return h&&!!(h.enc&&h.sub||h.enc&&h.ab||h.sub&&h.fe);
   }).length;
   equipe[0].folgaFixa=2;equipe[2].folgaFixa=2;
   const fixo=window.motor5x2.construir();
   return {ok:auto.auditoria.ok,erros:auto.auditoria.erros,colisao,fixas:[0,2].every(i=>fixo.pessoas[i].folgas.includes('2027-02-16')),
    avisos:fixo.auditoria.avisos};
  });
  assert.equal(r.ok,true,JSON.stringify(r.erros));
  assert.equal(r.colisao,0);
  assert.equal(r.fixas,true);
  assert.ok(r.avisos.some(s=>/2027-02-16.*Hortifruti, encarregado e balconista da abertura/.test(s)));
  assert.deepEqual(erros,[]);
 }finally{await b.close();}
});

test('V421 filtra intermediários no domingo comum e no balanço sem desmarcar pessoas',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage(); await p.route('https://**',r=>r.abort());
  await p.goto(pathToFileURL(html).href);
  await p.evaluate(()=>{
   $('mes').value='0'; $('ano').value='2027'; $('modoGeracao').value='mista';
   datasBalanco=[{a:2027,m:0,d:24}];
   equipe=[['ABERTURA','06:00-14:20'],['ABERTURA','10:00-18:20'],['FECHAMENTO','14:00-22:20'],['INTERMEDIARIO','11:00-19:20']]
    .map(([turno,horario],i)=>({nome:'Pessoa teste '+i,matricula:'9900'+i,turno,horario,cargo:'Balconista',setor:'Padaria',situacao:'A',folgaFixa:2,folgaPendente:false}));
   selecaoManualDomingo={3:[0,1],24:[0,2,3]};
   renderSelecaoDomingosGeracao();
  });
  await p.waitForFunction(()=>document.querySelector('#selecaoDomingosMista [data-geracao-dom="3"] select[data-v222="turno"] option[value="in"]'));
  const r=await p.evaluate(()=>{
   const card=(area,d)=>document.querySelector('#'+area+' [data-geracao-dom="'+d+'"]');
   const misto=card('selecaoDomingosMista',3), bal=card('selecaoDomingosManual',24);
   const set=(c,v)=>{const el=c.querySelector('select[data-v222="turno"]');el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}));};
   const get=(c)=>[...c.querySelectorAll('.dom-funcs .dom-func:not(.v222-oculto) input[data-func]')].map(x=>+x.dataset.func);
   set(misto,'in'); set(bal,'in');
   const filtrados=[get(misto),get(bal)];
   const rotulos=[...bal.querySelectorAll('.v222-t.in')].map(x=>x.textContent);
   const nomeBal=bal.querySelector('h3').textContent;
   set(misto,'ab'); const abertura=get(misto);
   set(bal,'fe'); const fechamento=get(bal);
   set(misto,'todos');set(bal,'todos');
   return {filtrados,rotulos,nomeBal,abertura,fechamento,todos:[get(misto),get(bal)],marcados:selecaoManualDomingo};
  });
  assert.match(r.nomeBal,/Domingo de balanço/);
  assert.deepEqual(r.filtrados,[[1,3],[1,3]]);
  assert.deepEqual(r.rotulos,['☀️ Intermediário','☀️ Intermediário']);
  assert.deepEqual(r.abertura,[0]); assert.deepEqual(r.fechamento,[2]);
  assert.deepEqual(r.todos,[[0,1,2,3],[0,1,2,3]]);
  assert.deepEqual(r.marcados,{3:[0,1],24:[0,2,3]});
 }finally{await b.close();}
});

test('V422 deixa menos folgas por dia na sexta e no sábado, mantendo fixas e o 5×2',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage(); await p.route('https://**',r=>r.abort()); await p.goto(pathToFileURL(html).href);
  const r=await p.evaluate(()=>{
   $('mes').value='2'; $('ano').value='2027'; $('modoGeracao').value='motor';
   equipe=Array.from({length:24},(_,i)=>({nome:'Pessoa fictícia '+i,matricula:'991'+i,cargo:'Operador',
    turno:i%2?'FECHAMENTO':'ABERTURA',horario:i%2?'14:00-22:20':'06:00-14:20',
    setor:'Frente de Loja',situacao:'A',folgaFixa:i===0?5:i===1?6:null,folgaFixaExtra:i===1?0:null,folgaPendente:i>1}));
   trabalhoDomingo=Object.fromEntries([7,14,21,28].map((d,j)=>[d,equipe.map((_,i)=>i).filter(i=>i!==1&&(i%4<2)===(j%2===0))]));
   trabalhoFeriado={};folgasCompensatorias={};descansosDomingo={};
   const plano=window.motor5x2.construir();
   const semana=['08','09','10','11','12','13'].map(d=>'2027-03-'+d);
   const abertas=semana.map(k=>{const d=plano.equilibrioTurnos[k];return {n:Object.values(d.folgas).reduce((a,b)=>a+b,0),
    turnos:['ABERTURA','FECHAMENTO'].every(t=>d.folgas[t]<d.total[t])};});
   return {auditoria:plano.auditoria,abertas,fixas:[plano.pessoas[0].folgas.includes('2027-03-12'),plano.pessoas[1].folgas.includes('2027-03-13')]};
  });
  assert.equal(r.auditoria.ok,true,JSON.stringify(r.auditoria.erros));
  assert.deepEqual(r.fixas,[true,true]);
  assert.ok(r.abertas.every(d=>d.turnos));
  const [a,b1,c,d,sex,sab]=r.abertas.map(d=>d.n);
  assert.ok(a+b1+c+d>2*(sex+sab),JSON.stringify(r.abertas));
 }finally{await b.close();}
});

test('V423 reserva um abridor para o próximo domingo sem retirar seleção protegida',()=>{
 const inicio=fonte.indexOf('function protegerAberturaDomingo(');
 const fim=fonte.indexOf('function gerarSetoresCore()',inicio);
 const proteger=vm.runInThisContext(fonte.slice(inicio,fim)+'\nprotegerAberturaDomingo');
 const op={abre:i=>i!==3,elegivel:()=>true,protegidos:new Set([0]),dispensavel:()=>true,
   turno:()=>'ABERTURA',reserva:i=>i===1,alvo:3,candidatosGerais:[0,1,2,3]};
 assert.deepEqual(proteger([0,1,3],new Map([['Padeiro',[0,1,2]]]).values(),op),[0,2,3]);
});
test('V423 mantém a abertura dos três cargos no domingo 17 e preserva domingo sem complemento',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage();await p.route('https://**',r=>r.abort());await p.goto(pathToFileURL(html).href);
  const r=await p.evaluate(()=>{
   $('mes').value='0';$('ano').value='2027';$('modoGeracao').value='mista';$('modoCobertura').value='50';
   const nomes=['Padeiro','Açougueiro','Balconista Laticínios'];
   equipe=Array.from({length:15},(_,i)=>({nome:'Pessoa fictícia '+i,matricula:'992'+i,
    turno:i<3?'FECHAMENTO':'ABERTURA',horario:i<3?'14:00-22:20':i===3?'10:00-18:20':'06:00-14:20',
    cargo:i<6?nomes[i%3]:'Operador',setor:'Teste',situacao:'A',folgaPendente:true}));
   const manuais=[6,7,8,9,10,11,12,13,14];
   trabalhoFeriado={};folgasCompensatorias={};datasBalanco=[];
   selecaoManualDomingo={17:manuais.slice()};
   v387GuardarDomingos([3,10],false);
   window.gerarSetoresCore();
   const escala=(trabalhoDomingo[17]||[]).slice();
   const ab=escala.filter(i=>i<6&&faixaHorarioDomingo(horarioDomingoSelecionado(17,i))==='ABERTURA');
   v387GuardarDomingos([3,10,17],false);
   window.gerarSetoresCore();
   return {ab,escala,fechado:trabalhoDomingo[17],aviso:$('validacao').textContent,manuais};
  });
  assert.deepEqual(r.ab.sort((a,b)=>a-b),[3,4,5]);
  assert.ok(r.manuais.every(i=>r.escala.includes(i)));
  assert.deepEqual(r.fechado,r.manuais);
  assert.match(r.aviso,/17\/01\/2027: Padeiro sem ninguém escalado/);
 }finally{await b.close();}
});

test('V423 Dividir evita três domingos antes do balanço de 24/01 sem alterar convocados',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage();
  await p.route('https://**',r=>r.abort()); await p.goto(pathToFileURL(html).href);
  const r=await p.evaluate(()=>{
   $('mes').value='0';$('ano').value='2027';$('modoGeracao').value='motor';$('modoCobertura').value='dividir';
   equipe=['Operador','Operador','Operador','Balconista','Balconista','Balconista','Balconista'].map((cargo,i)=>({
    nome:'Pessoa fictícia '+i,matricula:'993'+i,cargo,turno:i%2?'FECHAMENTO':'ABERTURA',
    horario:i%2?'14:00-22:20':'06:00-14:20',setor:'Mercearia',situacao:'A',folgaFixa:2,folgaPendente:false
   }));
   montarHistoricoManual();
   datasBalanco=[{a:2027,m:0,d:24}];
   const convocados=[0,1,2,3,4,5];
   trabalhoFeriado={};folgasCompensatorias={};descansosDomingo={};selecaoManualDomingo={24:convocados.slice()};
   window.gerarSetoresCore();
   return {convocados,dom:trabalhoDomingo,ok:Boolean(ultimaEscala),msg:$('validacao').textContent,checks:auditarResultadoFinal(trabalhoDomingo,0)};
  });
  assert.deepEqual(r.dom[24],r.convocados);
  assert.ok(r.dom[17].length>0);
  assert.ok(r.dom[10].length>0);
  assert.ok(r.convocados.every(i=>!r.dom[10].includes(i)||!r.dom[17].includes(i)),JSON.stringify(r.dom));
  assert.ok(!r.checks.some(e=>/3 domingos consecutivos/.test(e)),r.msg);
  assert.doesNotMatch(r.msg,/bloqueada pela auditoria final/);
 }finally{await b.close();}
});


test('V424 protege o pessoal das 6h e não conta entradas depois da abertura',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage(); await p.route('https://**',r=>r.abort()); await p.goto(pathToFileURL(html).href);
  const r=await p.evaluate(()=>{
   $('mes').value='0';$('ano').value='2027';$('modoGeracao').value='mista';
   equipe=[['ABERTURA','06:00'],['ABERTURA','06:00'],['ABERTURA','07:45'],['INTERMEDIARIO','10:00'],['FECHAMENTO','12:00']].map(([turno,horario],i)=>({
    nome:'Pessoa fictícia '+i,matricula:'994'+i,cargo:i===2?'BALC LATIC A':'Balconista',setor:'Laticínios',turno,horario,situacao:'A',folgaPendente:true
   }));
   horariosManuaisDomingo={};
   atribuirHorariosAutomaticosDomingo(17,[1,2,4]);
   const cobertura=[horarioDomingoSelecionado(17,1),horarioDomingoSelecionado(17,2),horarioDomingoSelecionado(17,4)];
   atribuirHorariosAutomaticosDomingo(17,[2,3,4]);
   const semSeis=[2,3,4].map(i=>horarioDomingoSelecionado(17,i));
   HORARIOS_OFICIAIS_DOMINGO.push(['07:00','15:40']);
   horariosManuaisDomingo={17:{1:'07:00'}};
   atribuirHorariosAutomaticosDomingo(17,[1,3,4]);
   return {cobertura,semSeis,manual:horarioDomingoSelecionado(17,1),valida:[cobreAberturaLojaDomingo('06:50'),cobreAberturaLojaDomingo('07:00'),cobreAberturaLojaDomingo('07:20')],
     aptos:[0,1,2,3,4].map(qualificadoAberturaDomingo)};
  });
  assert.match(r.cobertura[0],/^06:00-/); assert.match(r.cobertura[1],/^07:45-/); assert.match(r.cobertura[2],/^12:00-/);
  assert.ok(r.semSeis.every(h=>!/^0[0-6]:/.test(h)));
  assert.equal(r.manual,'07:00');
  assert.deepEqual(r.valida,[true,true,false]);
  assert.deepEqual(r.aptos,[true,true,false,false,false]);
 }finally{await b.close();}
});

test('V424 busca alguém habitual das 6h mesmo em setor sem cargo essencial específico',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage(); await p.route('https://**',r=>r.abort()); await p.goto(pathToFileURL(html).href);
  const r=await p.evaluate(()=>{
   $('mes').value='0';$('ano').value='2027';$('modoGeracao').value='mista';$('modoCobertura').value='50';
   equipe=Array.from({length:8},(_,i)=>({nome:'Pessoa fictícia '+i,matricula:'995'+i,cargo:'Operador',
    setor:'Mercearia',situacao:'A',turno:i<4?'ABERTURA':'FECHAMENTO',horario:i<2?'06:00-14:40':i<4?'07:45-16:20':'12:00-20:40',folgaPendente:true}));
   datasBalanco=[]; trabalhoFeriado={}; folgasCompensatorias={};
   selecaoManualDomingo={17:[2,3,4,5,6,7]};
   v387GuardarDomingos([3,10],false);
   window.gerarSetoresCore();
   const escala=(trabalhoDomingo[17]||[]).slice();
   const abre=escala.filter(i=>i<2&&cobreAberturaLojaDomingo(horarioDomingoSelecionado(17,i)));
   v387GuardarDomingos([3,10,17],false);
   window.gerarSetoresCore();
   return {escala,abre,fechado:trabalhoDomingo[17],msg:$('validacao').textContent};
  });
  assert.ok([2,3,4,5,6,7].every(i=>r.escala.includes(i)));
  assert.equal(r.abre.length,1);
  assert.deepEqual(r.fechado,[2,3,4,5,6,7]);
  assert.match(r.msg,/17\/01\/2027: ninguém da equipe das 06:00 cobre a abertura/);
 }finally{await b.close();}
});

test('V424 reserva o único abridor apto do próximo domingo e usa outro hoje',()=>{
 const inicio=fonte.indexOf('function protegerAberturaDomingo(');
 const fim=fonte.indexOf('function gerarSetoresCore()',inicio);
 const proteger=vm.runInThisContext(fonte.slice(inicio,fim)+'\nprotegerAberturaDomingo');
 const op={abre:i=>i<3,elegivel:()=>true,protegidos:new Set([3]),dispensavel:()=>true,
   turno:()=> 'ABERTURA',reserva:i=>i===0,alvo:2,candidatosGerais:[0,1,2,3]};
 assert.deepEqual(proteger([3],[[0,1,2]],op),[3,1],'não usa a reserva se outro já pode abrir hoje');
 assert.deepEqual(proteger([0,3],[[0,1,2]],op),[1,3],'troca o abridor antes de deixar o domingo seguinte descoberto');
 assert.deepEqual(proteger([0,3],[[0,1,2]],{...op,protegidos:new Set([0,3])}),[0,3],'não desmarca horário/seleção confirmados');
});

test('V425: 6h, 7h45 e 10h revezam separadamente entre 10 e 17 de janeiro',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  for(const [modo,tipo] of [['motor','50'],['motor','dividir'],['mista','50']]){
   const p=await b.newPage();
   const erros=[];p.on('pageerror',e=>erros.push(e.message));
   await p.route('https://**',r=>r.abort());await p.goto(pathToFileURL(html).href);
   const r=await p.evaluate(([modo,tipo])=>{
    $('mes').value='0';$('ano').value='2027';$('modoGeracao').value=modo;$('modoCobertura').value=tipo;
    equipe=['06:00','06:00','07:45','07:45','10:00','10:00','12:00','12:00'].map((horario,i)=>({
     nome:'Balconista fictício '+(8-i),matricula:'925'+i,cargo:'Balconista de Laticínios',setor:'Laticínios',situacao:'A',
     turno:i<4?'ABERTURA':i<6?'INTERMEDIARIO':'FECHAMENTO',horario,folgaPendente:true
    }));
    datasBalanco=[];trabalhoFeriado={};folgasCompensatorias={};selecaoManualDomingo={};horariosManuaisDomingo={};
    window.gerarSetoresCore();
    const t=trabalhoDomingo;
    return {dias:[10,17].map(d=>(t[d]||[]).map(i=>({i,h:horarioDomingoSelecionado(d,i)}))),
      auditoria:auditarResultadoFinal(t,0),msg:$('validacao').textContent};
   },[modo,tipo]);
   assert.deepEqual(erros,[]);
   for(const d of r.dias){
    for(const a of [0,2,4,6]) assert.equal(d.filter(x=>x.i===a||x.i===a+1).length,1,JSON.stringify({modo,tipo,r}));
    assert.match(d.find(x=>x.i<2).h,/^06:00-/);
   }
   for(let i=0;i<8;i++)assert.equal(r.dias.filter(d=>d.some(x=>x.i===i)).length,1,JSON.stringify(r));
   assert.doesNotMatch(r.auditoria.join(' '),/3 domingos consecutivos/);
   assert.doesNotMatch(r.msg,/bloqueada pela auditoria final/);
   await p.close();
  }
 }finally{await b.close();}
});

test('V425: equipe mínima da Manutenção e horários reais de abertura e fechamento',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage(); await p.route('https://**',r=>r.abort()); await p.goto(pathToFileURL(html).href);
  const r=await p.evaluate(()=>{
   $('mes').value='0';$('ano').value='2027';$('modoGeracao').value='motor';$('modoCobertura').value='dividir';
   const montar=(setor,horarios)=>horarios.map((horario,i)=>({nome:'Pessoa fictícia '+i,matricula:'541'+i,
    setor,cargo:setor==='Manutenção'?'Técnico de manutenção':'Auxiliar',situacao:'A',horario,folgaPendente:true}));
   equipe=montar('Manutenção',['06:00','06:00']);
   datasBalanco=[];trabalhoFeriado={};folgasCompensatorias={};selecaoManualDomingo={};horariosManuaisDomingo={};
   window.gerarSetoresCore();
   const dias=domingosDoMes(2027,0), manutencao=dias.map(d=>(trabalhoDomingo[d]||[]).map(i=>horarioDomingoSelecionado(d,i)));
   equipe=montar('Mercearia',['06:00','06:00','07:45','07:45','10:00','10:00','11:30','11:30','12:00','12:00']);
   equipe[6].turno='FECHAMENTO';equipe[7].turno='FECHAMENTO';
   $('modoGeracao').value='mista';
   HORARIOS_OFICIAIS_DOMINGO=[['06:00','14:40'],['07:45','16:20'],['10:00','18:40'],['12:00','19:00'],['12:30','20:40']];
   horariosManuaisDomingo={17:{8:'12:00'}};
   selecaoManualDomingo={17:[8]};
   window.gerarSetoresCore();
   const escala=dias.map(d=>({d,ids:trabalhoDomingo[d]||[],h:(trabalhoDomingo[d]||[]).map(i=>horarioDomingoSelecionado(d,i))}));
   const confirmado=horarioDomingoSelecionado(17,8), auditoria=auditarResultadoFinal(trabalhoDomingo,0);
   return {manutencao,escala,auditoria,confirmado};
  });
  assert.ok(r.manutencao.every(h=>h.length>=1&&h.some(x=>/^06:00-/.test(x))),JSON.stringify(r));
  for(const {h} of r.escala){
   assert.ok(h.some(x=>/^06:00-/.test(x)),JSON.stringify(r));
   assert.ok(h.some(x=>/20:40$/.test(x)),JSON.stringify(r));
  }
  assert.equal(r.confirmado,'12:00');
  assert.doesNotMatch(r.auditoria.join(' '),/3 domingos consecutivos/);
 }finally{await b.close();}
});

test('V427: abertura das 07h no Setores quando a pessoa das 06h está de férias',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  for(const tipo of ['dividir','funcao']){
   const p=await b.newPage();
   const erros=[];p.on('pageerror',e=>erros.push(e.message));
   await p.route('https://**',r=>r.abort());
   await p.goto(pathToFileURL(html).href);
   const r=await p.evaluate(tipo=>{
    $('mes').value='0';$('ano').value='2027';$('modoGeracao').value='motor';$('modoCobertura').value=tipo;
    equipe=['06:00','07:00','07:00','07:00','12:00','12:00','12:00','12:00'].map((h,i)=>({
     nome:'Balconista fictício '+i,matricula:'714'+i,cargo:'Balconista de Laticínios',setor:'Laticínios',
     situacao:'A',turno:i<4?'ABERTURA':'FECHAMENTO',horario:h,folgaPendente:true}));
    window.feriasProgramadas=[{matricula:'7140',nome:equipe[0].nome,inicio:'2027-01-17',fim:'2027-01-17'}];
    HORARIOS_OFICIAIS_DOMINGO=[['07:00','15:20'],['12:00','20:40']];
    datasBalanco=[];trabalhoFeriado={};folgasCompensatorias={};
    selecaoManualDomingo={};horariosManuaisDomingo={};
    const cargo=chaveFuncaoDistribuicao(0);
    if(tipo==='funcao')window.v267HorFuncao.definir(cargo,[{h:'07:00',n:1},{h:'12:00',n:1}]);
    window.gerarSetoresCore();
    const ids=trabalhoDomingo[17]||[];
    return {ids,horarios:ids.map(i=>horarioDomingoSelecionado(17,i)),
     slots:window.v267HorFuncao.slots(cargo),msg:$('validacao').textContent};
   },tipo);
   assert.deepEqual(erros,[]);
   assert.ok(!r.ids.includes(0),JSON.stringify(r));
   assert.ok(r.ids.some((i,j)=>i>0&&i<4&&/^07:00-/.test(r.horarios[j])),JSON.stringify(r));
   assert.ok(r.horarios.some(h=>/20:40$/.test(h)),JSON.stringify(r));
   assert.doesNotMatch(r.msg,/17\/01\/2027:[^.]*?(ninguém[^.]*abertura|reveja disponibilidade)/,JSON.stringify(r));
   if(tipo==='funcao'){
    assert.deepEqual(r.slots,['07:00','12:00']);
    assert.deepEqual(r.horarios.sort(),['07:00-15:20','12:00-20:40']);
   }
   await p.close();
  }
 }finally{await b.close();}
});

test('V428 Por cargo: combina abertura e fechamento nas vagas existentes nos cinco domingos',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  for(const [ordem,mista] of [[[0,1,2,3,4,5],false],[[0,5,3,1,4,2],false],[[5,2,0,4,3,1],false],[[0,1,2,3,4,5],true]]){
   const p=await b.newPage();const erros=[];p.on('pageerror',e=>erros.push(e.message));
   try{
    await p.route('https://**',r=>r.abort());await p.goto(pathToFileURL(html).href);
    const r=await p.evaluate(({ordem,mista})=>{
     $('mes').value='0';$('ano').value='2027';$('modoGeracao').value=mista?'mista':'motor';$('modoCobertura').value='funcao';
     const quadro=['06:00','12:00','12:00','07:00','07:00','07:45'].map((horario,i)=>({
      nome:'Pessoa fictícia '+i,matricula:'900'+i,cargo:i<3?'Auxiliar de loja':'Repositor',setor:'Mercearia',
      situacao:'A',turno:i===1||i===2?'FECHAMENTO':'ABERTURA',horario,folgaPendente:true
     }));
     equipe=ordem.map(i=>quadro[i]);carregarCfgFuncao(true);
     coberturaFuncao.base={'auxiliar de loja':1,repositor:1};
     HORARIOS_OFICIAIS_DOMINGO=[['06:00','14:20'],['07:00','15:20'],['07:45','16:05'],['12:00','20:20']];
     datasBalanco=[];trabalhoFeriado={};folgasCompensatorias={};selecaoManualDomingo=mista?{3:[0,5]}:{};horariosManuaisDomingo={};
     window.gerarSetoresCore();
     return {dias:Object.entries(trabalhoDomingo).map(([d,ids])=>({d,ids:ids.map(i=>equipe[i].matricula),
      cargos:ids.map(i=>equipe[i].cargo).sort(),horarios:ids.map(i=>horarioDomingoSelecionado(+d,i))})),
      msg:$('validacao').textContent};
    },{ordem,mista});
    assert.equal(r.dias.length,5,r.msg);
    for(const dia of r.dias){
     assert.deepEqual(dia.cargos,['Auxiliar de loja','Repositor']);
     assert.ok(dia.horarios.some(h=>/^(06:00|07:00)/.test(h)),JSON.stringify(dia));
     if(mista&&dia.d==='3')assert.deepEqual(dia.ids.slice().sort(),['9000','9005']);
     else assert.ok(dia.horarios.some(h=>/20:20$/.test(h)),JSON.stringify(dia));
    }
    for(let j=2;j<r.dias.length;j++)for(const id of r.dias[j].ids)
     assert.ok(!r.dias[j-1].ids.includes(id)||!r.dias[j-2].ids.includes(id),'Não pode trabalhar três domingos seguidos');
    if(!mista)assert.match(r.msg,/Folgas do 5×2 conferidas/);assert.deepEqual(erros,[]);
   }finally{await p.close();}
  }
 }finally{await b.close();}
});

test('V430: campo vazio permite domingo, domingo fixo tem uma folga de segunda a sábado, sugestões manuais protegem cobertura',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage();await p.route('https://**',r=>r.abort());await p.goto(pathToFileURL(html).href);
  const r=await p.evaluate(()=>{
   $('mes').value='0';$('ano').value='2027';$('modoGeracao').value='manual';$('modoCobertura').value='dividir';
   equipe=['06:00','06:00','12:00','12:00','12:00','06:00'].map((horario,i)=>({nome:'Fictícia '+i,matricula:'908'+i,cargo:'Balconista',setor:'Laticínios',situacao:'A',horario,turno:i>=2&&i<=4?'FECHAMENTO':'ABERTURA',
     folgaFixa:i===4?0:i===2?null:2,folgaPendente:i!==4}));
   datasBalanco=[];trabalhoFeriado={};folgasCompensatorias={};descansosDomingo={};
   HORARIOS_OFICIAIS_DOMINGO=[['06:00','14:20'],['12:00','20:20']];
   montarHistoricoManual();$('hist_ult_3').checked=true;
   selecaoManualDomingo={3:[0,1,5]};horariosManuaisDomingo={3:{0:'06:00',1:'06:00',5:'06:00'}};
   const antes=JSON.stringify(selecaoManualDomingo),manual=window.v234Sugestoes.candidatosDoDia(3,1).map(x=>x.i),vagas=window.v234Sugestoes.vagasDoDia(3);
   const semMudanca=antes===JSON.stringify(selecaoManualDomingo);
   $('modoGeracao').value='mista';const misto=window.v234Sugestoes.candidatosDoDia(3,1).map(x=>x.i);
   trabalhoDomingo={3:[0,2],10:[1,3],17:[0,5],24:[2,3],31:[0,1]};trabalhoFeriado={};
   const plano=motor5x2.construir(),folgas=plano.pessoas[4].semanas.map(w=>[w.folgas.length,w.domingoFolga]);
   return {manual,misto,vagas,semMudanca,folgas,apto:!foraDom(equipe[2]),fixo:foraDom(equipe[4])};
  });
  assert.equal(r.apto,true);assert.equal(r.fixo,true);
  assert.deepEqual(r.manual,[2],JSON.stringify(r));assert.deepEqual(r.misto,[2],JSON.stringify(r));
  assert.ok(r.vagas>0);assert.equal(r.semMudanca,true);
  assert.ok(r.folgas.every(([n,d])=>n===1&&d),JSON.stringify(r.folgas));
 }finally{await b.close();}
});

test('V430: Dividir contabiliza domingos já trabalhados e equilibra o total por turno',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage();await p.route('https://**',r=>r.abort());await p.goto(pathToFileURL(html).href);
  const r=await p.evaluate(()=>{
   $('mes').value='0';$('ano').value='2027';$('modoGeracao').value='motor';$('modoCobertura').value='dividir';
   equipe=Array.from({length:8},(_,i)=>({nome:'Fictícia '+i,matricula:'909'+i,cargo:'Repositor',setor:'Mercearia',situacao:'A',turno:i<4?'ABERTURA':'FECHAMENTO',horario:i<4?'06:00':'12:00',folgaPendente:i!==7,folgaFixa:i===7?0:null}));
   datasBalanco=[];trabalhoFeriado={};folgasCompensatorias={};selecaoManualDomingo={};horariosManuaisDomingo={};HORARIOS_OFICIAIS_DOMINGO=[['06:00','14:20'],['12:00','20:20']];
   gerarSetoresCore();const ds=Object.values(trabalhoDomingo),cont=equipe.map((_,i)=>ds.filter(s=>s.includes(i)).length);
   return {ds,cont,ok:motor5x2.plano()?.auditoria.ok,folgas:motor5x2.plano()?.pessoas[7].semanas.map(s=>s.folgas.length)};
  });
  assert.equal(r.ok,true,JSON.stringify(r));assert.equal(r.cont[7],0);
  for(const sel of r.ds){assert.ok(sel.some(i=>i<4)&&sel.some(i=>i>=4&&i<7));}
  for(const g of [r.cont.slice(0,4),r.cont.slice(4,7)])assert.ok(Math.max(...g)-Math.min(...g)<=1,JSON.stringify(r.cont));
  assert.ok(r.folgas.every(n=>n===1));
 }finally{await b.close();}
});

test('V430: auditor não confunde quantidade atingida com cobertura do horário e mostra pendência no Manual',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage();await p.route('https://**',r=>r.abort());await p.goto(pathToFileURL(html).href);
  const r=await p.evaluate(()=>{
   $('mes').value='0';$('ano').value='2027';$('modoGeracao').value='manual';$('modoCobertura').value='dividir';
   equipe=Array.from({length:6},(_,i)=>({nome:'Fictícia '+i,matricula:'910'+i,cargo:'Repositor',setor:'Mercearia',situacao:'A',turno:i<3?'ABERTURA':'FECHAMENTO',horario:i<3?'06:00':'12:00',folgaPendente:true,folgaFixa:2}));
   datasBalanco=[];trabalhoFeriado={};folgasCompensatorias={};HORARIOS_OFICIAIS_DOMINGO=[['06:00','14:20'],['12:00','20:20']];
   selecaoManualDomingo={3:[0,1,2],10:[3,4,5],17:[0,1,2],24:[3,4,5],31:[0,1,2]};
   horariosManuaisDomingo=Object.fromEntries(Object.entries(selecaoManualDomingo).map(([d,ids])=>[d,Object.fromEntries(ids.map(i=>[i,i<3?'06:00':'12:00']))]));
   const antes=JSON.stringify(selecaoManualDomingo);gerarSetoresCore();
   const cobertura=motor5x2.estado().auditoria?.coberturaDomingo,conformidade=conformidadeMesSet(0,2027,null).itens.find(x=>x.t==='Cobertura mínima por cargo e horário');
   return {cobertura,conformidade,badge:$('statusBadge').textContent,visivel:$('tabelaCard').style.display,
     preservou:antes===JSON.stringify(selecaoManualDomingo),sug:window.v234Sugestoes.candidatosDoDia(3,1).map(x=>turnoDivisao(x.i))};
  });
  assert.equal(r.cobertura?.ok,false,JSON.stringify(r));
  assert.ok(r.cobertura.falhas.some(s=>s.includes('03/01/2027')&&s.includes('fechamento')));
  assert.ok(r.cobertura.falhas.some(s=>s.includes('10/01/2027')&&s.includes('abertura')));
  assert.equal(r.conformidade.st,'bad');assert.match(r.badge,/revisar/i);assert.equal(r.visivel,'block');
  assert.ok(r.preservou);assert.deepEqual(r.sug,['FECHAMENTO']);
 }finally{await b.close();}
});

test('V433: 1×1 padrão alterna pares por cargo e hora, respeitando histórico e 5×2',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  for(const modo of ['50','dividir','funcao','mista']){
   const p=await b.newPage(),erros=[];p.on('pageerror',e=>erros.push(e.message));
   await p.route('https://**',r=>r.abort());await p.goto(pathToFileURL(html).href);
   const r=await p.evaluate(modo=>{
    const padrao=$('regimeDomingo').value,opcoes=[...$('regimeDomingo').options].map(o=>o.value);
    $('mes').value='1';$('ano').value='2027';$('setorSelecionado').value='Padaria';$('modoGeracao').value=modo==='mista'?'mista':'motor';$('modoCobertura').value=modo==='mista'?'50':modo;
    const grupos=[['Padeiro','06:00-14:20','ABERTURA'],['Padeiro','14:00-22:20','FECHAMENTO'],
      ['Balconista','07:45-16:05','ABERTURA'],['Balconista','10:00-18:20','INTERMEDIARIO'],
      ['Balconista','14:00-22:20','FECHAMENTO'],['Confeiteiro','06:00-14:20','ABERTURA']];
    equipe=grupos.flatMap(([cargo,horario,turno],g)=>[0,1].map(k=>({nome:'Pessoa fictícia '+g+k,matricula:'433'+g+k,turno,horario,cargo,setor:'Padaria',situacao:'A',folgaPendente:false})));
    trabalhoFeriado={};folgasCompensatorias={};descansosDomingo={};selecaoManualDomingo={};
    montarHistoricoManual();
    equipe.forEach((f,i)=>{const ant=$('hist_ult_'+i);if(ant)ant.checked=i%2===0;});
    if(modo==='mista')selecaoManualDomingo={7:[1,3]};
    gerarSetoresCore();
    const plano=motor5x2.plano(), datas=domingosDoMes(2027,1), esc=datas.map(d=>(trabalhoDomingo[d]||[]).slice());
    const salvo=window.v147MontarProjeto();
    const reg=salvo.config.regimeDomingo;
    v341Regime.definir('2x1',0);v147RestaurarProjeto(salvo);
    return {padrao,opcoes,esc,reg,restaurado:v341Regime.modo(),planoOk:plano?.auditoria?.ok,
      semanas:Object.values(plano?.pessoas||{}).map(p=>p.semanas.filter(s=>s.inicio.startsWith('2027-02')&&s.fim.startsWith('2027-02')).map(s=>({domingo:Number(s.fim.slice(8)),folgas:s.folgas.length}))),msg:$('validacao').textContent};
   },modo);
   assert.equal(r.padrao,'1x1');
   assert.deepEqual(r.opcoes,['1x1','2x1','2x2','misto']);
   assert.deepEqual(r.esc.map(x=>x.slice().sort((a,b)=>a-b)),[[1,3,5,7,9,11],[0,2,4,6,8,10],[1,3,5,7,9,11],[0,2,4,6,8,10]],modo+' '+JSON.stringify(r.esc)+' '+r.msg);
   assert.equal(r.planoOk,true,modo+' '+r.msg);
   assert.ok(r.semanas.every((a,i)=>a.every(s=>s.folgas===(r.esc[s.domingo/7-1].includes(i)?2:1))),modo+' '+JSON.stringify(r.semanas));
   assert.deepEqual(r.reg,{modo:'1x1',qtd:0});assert.equal(r.restaurado,'1x1');
   assert.deepEqual(erros,[]);
   await p.close();
  }
 }finally{await b.close();}
});
test('V433: primeira escala sem histórico divide cada par por horário e alterna',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  for(const modo of ['50','dividir','funcao']){
   const p=await b.newPage(),erros=[];p.on('pageerror',e=>erros.push(e.message));
   await p.route('https://**',r=>r.abort());await p.goto(pathToFileURL(html).href);
   const r=await p.evaluate(modo=>{
    const padrao=$('regimeDomingo').value,opcoes=[...$('regimeDomingo').options].map(o=>o.value);
    $('mes').value='1';$('ano').value='2027';$('setorSelecionado').value='Padaria';$('modoGeracao').value='motor';$('modoCobertura').value=modo;
    const grupos=[['Padeiro','06:00-14:20','ABERTURA'],['Padeiro','14:00-22:20','FECHAMENTO'],
      ['Balconista','07:45-16:05','ABERTURA'],['Balconista','10:00-18:20','INTERMEDIARIO'],
      ['Balconista','14:00-22:20','FECHAMENTO'],['Confeiteiro','06:00-14:20','ABERTURA']];
    equipe=grupos.flatMap(([cargo,horario,turno],g)=>[0,1].map(k=>({nome:'Pessoa fictícia '+g+k,matricula:'433'+g+k,turno,horario,cargo,setor:'Padaria',situacao:'A',folgaPendente:false})));
    trabalhoFeriado={};folgasCompensatorias={};descansosDomingo={};selecaoManualDomingo={};
    montarHistoricoManual();
    equipe.forEach((f,i)=>{const ant=$('hist_ult_'+i);if(ant)ant.checked=false;});
    gerarSetoresCore();
    const plano=motor5x2.plano(), datas=domingosDoMes(2027,1), esc=datas.map(d=>(trabalhoDomingo[d]||[]).slice());
    const salvo=window.v147MontarProjeto();
    const reg=salvo.config.regimeDomingo;
    v341Regime.definir('2x1',0);v147RestaurarProjeto(salvo);
    return {padrao,opcoes,esc,reg,restaurado:v341Regime.modo(),planoOk:plano?.auditoria?.ok,
      semanas:Object.values(plano?.pessoas||{}).map(p=>p.semanas.filter(s=>s.inicio.startsWith('2027-02')&&s.fim.startsWith('2027-02')).map(s=>({domingo:Number(s.fim.slice(8)),folgas:s.folgas.length}))),msg:$('validacao').textContent};
   },modo);
   assert.equal(r.padrao,'1x1');
   assert.deepEqual(r.opcoes,['1x1','2x1','2x2','misto']);
   assert.ok(r.esc.every((a,j)=>a.length===6&&Array.from({length:6},(_,k)=>a.filter(i=>Math.floor(i/2)===k).length).every(n=>n===1)&&(!j||a.every(i=>!r.esc[j-1].includes(i)))),modo+' '+JSON.stringify(r.esc)+' '+r.msg);
   assert.equal(r.planoOk,true,modo+' '+r.msg);
   assert.ok(r.semanas.every((a,i)=>a.every(s=>s.folgas===(r.esc[s.domingo/7-1].includes(i)?2:1))),modo+' '+JSON.stringify(r.semanas));
   assert.deepEqual(r.reg,{modo:'1x1',qtd:0});assert.equal(r.restaurado,'1x1');
   assert.deepEqual(erros,[]);
   await p.close();
  }
 }finally{await b.close();}
});

test('V433: quadro ímpar no Dividir alterna a sobra e domingo fixo não ganha segunda folga útil',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage();await p.route('https://**',r=>r.abort());await p.goto(pathToFileURL(html).href);
  const r=await p.evaluate(()=>{
   $('mes').value='1';$('ano').value='2027';$('setorSelecionado').value='Mercearia';$('modoGeracao').value='motor';$('modoCobertura').value='dividir';
   equipe=Array.from({length:7},(_,i)=>({nome:'Fictícia '+i,matricula:'4337'+i,cargo:i<3?'Repositor':'Auxiliar de Loja',setor:'Mercearia',situacao:'A',
    turno:i<3?'ABERTURA':'FECHAMENTO',horario:i<3?'06:00-14:20':'14:00-22:20',folgaPendente:i!==6,folgaFixa:i===6?0:null}));
   datasBalanco=[];trabalhoFeriado={};folgasCompensatorias={};selecaoManualDomingo={};horariosManuaisDomingo={};
   montarHistoricoManual();gerarSetoresCore();
   const ds=Object.values(trabalhoDomingo), plano=motor5x2.plano();
   return {ds,ok:plano?.auditoria.ok,folgas:plano?.pessoas[6]?.semanas.map(s=>[s.folgas.length,s.domingoFolga]),msg:$('validacao').textContent};
  });
  assert.ok(r.ok,r.msg);assert.ok(r.ds.every((ids,j)=>ids.length===3&&!ids.includes(6)&&ids.some(i=>i<3)&&ids.some(i=>i>=3)&&(!j||ids.every(i=>!r.ds[j-1].includes(i)))),JSON.stringify(r.ds));
  assert.ok(r.folgas.every(([n,domingo])=>n===1&&domingo),JSON.stringify(r.folgas));
 }finally{await b.close();}
});
