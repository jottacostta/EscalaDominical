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
  assert.deepEqual(r.sugestaoManual,['ABERTURA']);
  assert.deepEqual(r.protegidos,[0]);
  assert.deepEqual(r.amostra,['ABERTURA','FECHAMENTO','ABERTURA'],r.msg);
  const datas=Object.keys(r.dom).map(Number).sort((a,b)=>a-b);
  for(let j=2;j<datas.length;j++)for(const i of r.dom[datas[j]])assert.ok(
    !r.dom[datas[j-1]].includes(i)||!r.dom[datas[j-2]].includes(i),'Não pode escalar três domingos seguidos');
  assert.deepEqual(erros,[]);
 }finally{await b.close();}
});
