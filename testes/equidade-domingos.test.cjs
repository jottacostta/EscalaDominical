'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const html=process.env.ESCALA_HTML||path.join(__dirname,'../setores/index.html');
test('Sugestão manual/mista usa mês antes de histórico, sem mudar seleção',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage();await p.route('https://**',r=>r.abort());await p.goto(pathToFileURL(html).href);
  const r=await p.evaluate(()=>{
   $('mes').value='0';$('ano').value='2027';$('modoCobertura').value='dividir';
   equipe=Array.from({length:6},(_,i)=>({nome:'Pessoa '+i,matricula:'900'+i,cargo:'Repositor',setor:'Mercearia',situacao:'A',
    turno:'ABERTURA',horario:'06:00-14:20',folgaFixa:null,folgaPendente:true}));
   equipe[5].folgaFixa=0;equipe[5].folgaPendente=false;
   datasBalanco=[];trabalhoFeriado={};folgasCompensatorias={};descansosDomingo={};
   HORARIOS_OFICIAIS_DOMINGO=[['06:00','14:20']];
   window.v341Regime.definir('1x1',0);
   montarHistoricoManual();$('hist_pen_0').checked=true;$('hist_ult_0').checked=true;
   selecaoManualDomingo={3:[1,2,3,4],10:[2,3,4],17:[2,3,4],24:[],31:[]};
   horariosManuaisDomingo={3:{1:'06:00',2:'06:00',3:'06:00',4:'06:00'},10:{2:'06:00',3:'06:00',4:'06:00'},17:{2:'06:00',3:'06:00',4:'06:00'}};
   const antes=JSON.stringify(selecaoManualDomingo);
   $('modoGeracao').value='manual';const manual=window.v234Sugestoes.candidatosDoDia(31,2).map(x=>({i:x.i,nMes:x.nMes,nHistorico:x.nHistorico}));
   $('modoGeracao').value='mista';const misto=window.v234Sugestoes.candidatosDoDia(31,2).map(x=>({i:x.i,nMes:x.nMes,nHistorico:x.nHistorico}));
   return {manual,misto,intacto:antes===JSON.stringify(selecaoManualDomingo)};
  });
  for(const a of [r.manual,r.misto]){
   assert.deepEqual(a.slice(0,2),[{i:0,nMes:0,nHistorico:2},{i:1,nMes:1,nHistorico:0}],JSON.stringify(r));
  }
  assert.equal(r.intacto,true);
 }finally{await b.close();}
});

test('Automático: grupo com cinco domingos, oportunidades por matrícula e âncora de balanço',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage();await p.route('https://**',r=>r.abort());await p.goto(pathToFileURL(html).href);
  const r=await p.evaluate(()=>{
   $('mes').value='0';$('ano').value='2027';$('modoCobertura').value='dividir';$('modoGeracao').value='motor';
   equipe=Array.from({length:8},(_,i)=>({nome:'Pessoa '+i,matricula:'900'+i,cargo:'Repositor',setor:'Mercearia',situacao:'A',
    turno:i<4?'ABERTURA':'FECHAMENTO',horario:i<4?'06:00-14:20':'14:00-22:20',folgaFixa:null,folgaPendente:true}));
   datasBalanco=[{a:2027,m:0,d:24}];trabalhoFeriado={};folgasCompensatorias={};descansosDomingo={};
   HORARIOS_OFICIAIS_DOMINGO=[['06:00','14:20'],['12:00','20:20']];
   window.v341Regime.definir('1x1',0);
   montarHistoricoManual();selecaoManualDomingo={24:[0,1,4,5]};
   window.gerarSetoresCore();
   const dias=domingosDoMes(2027,0).map(d=>({d,ids:(trabalhoDomingo[d]||[]).map(i=>equipe[i].matricula),turnos:(trabalhoDomingo[d]||[]).map(i=>turnoDivisao(i))}));
   return {dias,contagem:equipe.map(f=>dias.filter(x=>x.ids.includes(f.matricula)).length),erro:$('validacao').textContent};
  });
  assert.equal(r.dias.length,5);for(const d of r.dias){assert.ok(d.turnos.includes('ABERTURA')&&d.turnos.includes('FECHAMENTO'),JSON.stringify(r));}
  assert.deepEqual(r.dias[3].ids.slice().sort(),['9000','9001','9004','9005']);
  assert.ok(Math.max(...r.contagem)-Math.min(...r.contagem)<=1,JSON.stringify(r));
 }finally{await b.close();}
});

test('Moavi: reduz extremos de domingos por matrícula sem mudar balanço ou direitos',async()=>{
 const {otimizarMoavi}=await import('../setores/moavi/otimizador.mjs');
 const dates=Array.from({length:35},(_,i)=>new Date(Date.UTC(2026,11,28+i)).toISOString().slice(0,10));
 const mes=dates.slice(4),contexto=dates.slice(0,4);
 let s=5;const rnd=()=>((s=(1664525*s+1013904223)>>>0)/2**32);
 const pessoas=Array.from({length:6},(_,i)=>{
  const inicio='06:00',fim='14:20',cells=[];
  for(let j=0;j<5;j++){
   const w=dates.slice(j*7,j*7+7),dom=rnd()<.5,dsr=dom?[Math.floor(rnd()*3),3+Math.floor(rnd()*3)]:[Math.floor(rnd()*6)];
   cells.push(...w.map((data,k)=>k===6&&!dom||dsr.includes(k)?{data,tipo:'FOLGA'}:{data,tipo:'TRABALHA',inicio,fim}));
  }
  return {matricula:String(i+1),nome:'Pessoa '+i,cargo:'Repositor',habitual:{inicio,fim},fixas:[],celulas:cells.slice(4),contextoAnterior:cells.slice(0,4)};
 });
 const dados={datas:mes,datasContexto:contexto,pessoas,problemas:[]},ops={balancos:['2027-01-24'],feriados:[]};
 const antes=JSON.stringify(dados),r=otimizarMoavi(dados,ops);
 const cont=r.pessoas.map(p=>p.celulas.filter(c=>new Date(c.data+'T12:00Z').getUTCDay()===0&&c.tipo==='TRABALHA').length);
 // V450 sem equidade produzia [4,3,2,4,2,3]; o total permanece 18 e a
 // concentração em pessoas com quatro domingos passa de duas para uma.
 assert.deepEqual(cont,[4,3,2,3,3,3]);assert.equal(cont.reduce((a,b)=>a+b,0),18);
 assert.equal(r.auditoria.folgas.length,0);assert.equal(r.auditoria.cobertura.length,0);assert.equal(r.auditoria.jornadas.length,0);
 assert.equal(r.auditoria.pendencias.length,4); // mesmas pendências de rodízio no cenário protegido.
 assert.deepEqual(r.pessoas.map(p=>p.celulas.find(c=>c.data==='2027-01-24')),pessoas.map(p=>p.celulas.find(c=>c.data==='2027-01-24')));
 assert.equal(JSON.stringify(dados),antes);
});
