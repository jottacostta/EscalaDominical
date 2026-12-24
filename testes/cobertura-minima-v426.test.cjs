'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const fonte=fs.readFileSync(path.join(__dirname,'../setores/index.html'),'utf8');
const trecho=fonte.slice(fonte.indexOf('const horariosMinimos=new Map();'),fonte.indexOf('// V105 — horário dominical',fonte.indexOf('const horariosMinimos=new Map();')));
assert.ok(trecho.length>1000);
function simular({escalados=[0,1,2,3,4,5,6],config=[],fixados=[],meta=7,modo='funcao',setor='Frente de Loja',bloqueados=[],cenario07=false}={}){
 const equipe=[...Array.from({length:4},()=>({turno:'ABERTURA',horario:'06:50',cargo:'Operador'})),
  ...Array.from({length:3},()=>({turno:'OUTROS',horario:'10:00',cargo:'Operador'})),
  {turno:'FECHAMENTO',horario:'12:00',cargo:'Operador'}];
 if(cenario07){equipe[0].horario='06:00';for(const i of [1,2,3])equipe[i].horario='07:00';}
 const horas=cenario07?[['07:00','15:20'],['12:00','20:20']]:[['06:50','15:10'],['07:45','16:05'],['12:00','20:20']];
 const horaMinutos=s=>{const m=/^(\d\d):(\d\d)/.exec(s||'');return m?+m[1]*60+ +m[2]:null;};
 const gerados={};const avisos=[];
 const ctx={equipe,ativos:equipe.map((_,i)=>i),esc:[...escalados],ehBalanco:false,semComplemento:false,prevOp:false,
  modoGeracaoAtual:'motor',modo,alternado:false,idx:0,d:10,doms:[10],bal:null,fixosPorIdx:[[]],fixados,
  gruposEssenciais:new Map(),alvoDia:meta,comEdicao:false,pendencias:[],avisos,
  normalizeStr:s=>s.toLowerCase(),$:()=>({value:setor}),feriasNoDomingo:()=>false,
  candidatoPodeDomingo5x2:i=>!bloqueados.includes(i),candidatoRespeitaDescanso:()=>true,descansosDoCandidato:()=>[],
  candidatoPodeReceberDSRPorTurno:()=>true,vaiTrabalharNoBalanco:()=>false,selecaoManualDomingo:{},
  estadoAnterior:()=>[false,false],podeDomingo:()=>true,listaHorariosDomingoParaData:()=>horas,horaMinutos,
  cobreAberturaLojaDomingo:h=>horaMinutos(h)!==null&&horaMinutos(h)<=420,horarioManualValido:()=>false,
  horarioManualSelecionado:()=>null,horarioHabitualInicio:i=>horaMinutos(equipe[i].horario),turnoDivisao:i=>equipe[i].turno,
  ehIntermediario:f=>f.turno==='OUTROS',horarioDomingoOficialMaisProximo:(h,lado,hs)=>hs[0],
  domingosTrabalhadosNoMes:()=>0,domingosDeFolga:()=>2,ehLiderancaDomingo:()=>false,cicloDe:()=>3,formatarDataDomingo:d=>String(d),
  chaveFuncaoDistribuicao:()=> 'operador',metasFuncoesGlobal:{operador:{porDomingo:[{total:meta,abertura:3,fechamento:3}]}},
  window:{v267HorFuncao:{slots:()=>config}},horariosGeradosDomingo:gerados,
  atribuirHorariosAutomaticosDomingo:(d,ids)=>{gerados[d]={};[...ids].sort((a,b)=>horaMinutos(equipe[a].horario)-horaMinutos(equipe[b].horario)||a-b)
     .forEach((i,j)=>{gerados[d][i]=(horas.find(h=>h[0]===config[j])||horas[equipe[i].turno==='ABERTURA'?0:2]).join('-');});},
  horarioDomingoSelecionado:(d,i)=>gerados[d]?.[i]||''};
 const r=vm.runInNewContext(trecho+'\n({esc:[...esc],overrides:[...horariosMinimos],avisos})',ctx);
 return JSON.parse(JSON.stringify(r));
}
test('V426: cobertura usa uma vaga existente e não acrescenta oitavo operador',()=>{
 const r=simular();
 assert.equal(r.esc.length,7);assert.ok(!r.esc.includes(7));
 assert.ok(r.overrides.some(([i,h])=>i>=4&&h[1]==='20:20'));
 assert.deepEqual(r.avisos,[]);
});
test('V426: preserva 3×06:50, 1×07:45, 3×12:00 e não sobrescreve slots',()=>{
 const config=['06:50','06:50','06:50','07:45','12:00','12:00','12:00'];
 const r=simular({config});
 assert.equal(r.esc.length,7);assert.deepEqual(r.overrides,[]);
 assert.deepEqual(r.avisos,[]);
});
test('V426: troca só vaga elegível do mesmo cargo se falta ponta, protege confirmações',()=>{
 const r=simular({escalados:[0,1,2,3],fixados:[0,1,2],meta:4,bloqueados:[4,5,6]});
 assert.equal(r.esc.length,4);assert.ok(r.esc.includes(7));assert.ok([0,1,2].every(i=>r.esc.includes(i)));
 assert.deepEqual(r.avisos,[]);
});
test('V426: sem contraparte apta não acrescenta vaga nem altera confirmados',()=>{
 const r=simular({escalados:[0,1,2,3],fixados:[0,1,2,3],meta:4,bloqueados:[4,5,6,7]});
 assert.deepEqual(r.esc,[0,1,2,3]);assert.equal(r.avisos.length,1);
});
test('V426: manutenção automática mantém equipe mínima quando há pessoa apta',()=>{
 const r=simular({escalados:[],modo:'dividir',setor:'manutencao',meta:1});
 assert.equal(r.esc.length,1);
});


for(const modo of ['dividir','funcao'])test('V427: '+modo+' cobre às 07h se a pessoa das 06h não pode',()=>{
 const config=modo==='funcao'?['07:00','12:00']:[];
 const op={cenario07:true,escalados:[7],meta:2,fixados:[7],modo,config};
 const r=simular({...op,bloqueados:[0]});
 assert.equal(r.esc.length,2);
 assert.ok(r.esc.includes(7)&&r.esc.includes(1));
 assert.deepEqual(r.avisos,[]);
 if(modo==='funcao')assert.deepEqual(r.overrides,[]);
 const comSeis=simular(op);
 assert.ok(comSeis.esc.includes(0));
 assert.deepEqual(comSeis.avisos,[]);
 const semAbridor=simular({...op,bloqueados:[0,1,2,3]});
 assert.deepEqual(semAbridor.esc,[7]);
 assert.equal(semAbridor.avisos.length,1);
});
