'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const dias=Array.from({length:28},(_,i)=>new Date(Date.UTC(2027,0,4+i)).toISOString().slice(0,10));
function exemplo(){
 const pessoas=Array.from({length:12},(_,i)=>{
  const inicio=['06:00','10:00','14:00'][Math.floor(i/4)],fim=['14:20','18:20','22:20'][Math.floor(i/4)];
  return {matricula:String(i+1),nome:'Pessoa '+i,cargo:'Repositor',habitual:{inicio,fim},fixas:[],celulas:dias.map((data,j)=>{
   const dow=new Date(data+'T12:00:00Z').getUTCDay();
   if(data==='2027-01-20')return {data,tipo:'TRABALHA',inicio,fim};
   if(dow===1+i%4||dow===0)return {data,tipo:'FOLGA'};
   return {data,tipo:'TRABALHA',inicio,fim};
  })};
 });
 return {schema:1,mes:'2027-01',datas:dias,pessoas,opcoes:{feriados:['2027-01-20'],balancos:['2027-01-24'],abertura:'07:00',fechamento:'22:00',fechamentoDomingo:'20:20'}};
}
test('V440 propõe folgas de feriado separadas do DSR e protege cobertura, sem alterar a escala antes de aceitar',async()=>{
 const {sugerirCompensacoesMoavi,aceitarCompensacaoMoavi}=await import('../setores/moavi/historico.mjs');
 const h=exemplo(),antes=JSON.stringify(h),s=sugerirCompensacoesMoavi(h);
 assert.equal(JSON.stringify(h),antes);
 const propostas=s.filter(x=>x.tipo==='sugestao');assert.equal(propostas.length,12);
 assert.ok(new Set(propostas.map(x=>x.data)).size>=4);
 for(const x of propostas){const p=h.pessoas.find(y=>y.matricula===x.matricula),c=p.celulas.find(y=>y.data===x.data);assert.equal(c.tipo,'TRABALHA');assert.ok(x.data>'2027-01-20');assert.notEqual(x.data,'2027-01-24');}
 const dsr=h.pessoas.flatMap(p=>p.celulas.filter(c=>c.tipo==='FOLGA'));
 const n=aceitarCompensacaoMoavi(h,propostas[0]);
 assert.equal(n.tipo,'FERIADO');assert.equal(n.feriadoOrigem,'2027-01-20');assert.deepEqual(h.pessoas.flatMap(p=>p.celulas.filter(c=>c.tipo==='FOLGA')),dsr);
 assert.equal(sugerirCompensacoesMoavi(h).find(x=>x.matricula===propostas[0].matricula).tipo,'confirmada');
 assert.throws(()=>aceitarCompensacaoMoavi(h,propostas[0]));
});
test('V440 não duplica folga registrada e não inventa compensação fora dos dias importados',async()=>{
 const {sugerirCompensacoesMoavi}=await import('../setores/moavi/historico.mjs');
 const h=exemplo();h.pessoas[0].celulas[h.datas.indexOf('2027-01-22')]={data:'2027-01-22',tipo:'FERIADO'};
 assert.equal(sugerirCompensacoesMoavi(h).find(x=>x.matricula==='1').tipo,'registrada');
 h.pessoas[1].celulas.forEach(c=>{if(c.data>'2027-01-20')c.tipo='INDEFINIDA';});
 assert.equal(sugerirCompensacoesMoavi(h).find(x=>x.matricula==='2').tipo,'pendente');
});
test('V440 aceite em lote usa as datas exibidas e mantém pelo menos um de cada horário',async()=>{
 const {sugerirCompensacoesMoavi,aceitarCompensacoesMoavi}=await import('../setores/moavi/historico.mjs');
 const h=exemplo(),lista=sugerirCompensacoesMoavi(h).filter(x=>x.tipo==='sugestao');
 const orig=JSON.stringify(h);assert.throws(()=>aceitarCompensacoesMoavi(h,[lista[0],{...lista[1],data:'2027-01-24'}]));assert.equal(JSON.stringify(h),orig);
 const aceitas=aceitarCompensacoesMoavi(h,lista);assert.equal(aceitas.length,12);
 for(const [i,data] of h.datas.entries())if(data>'2027-01-20'&&new Date(data+'T12:00:00Z').getUTCDay()!==0)
  for(const hora of ['06:00','10:00','14:00'])assert.ok(h.pessoas.some(p=>p.habitual.inicio===hora&&p.celulas[i].tipo==='TRABALHA'),data+' '+hora);
 assert.ok(sugerirCompensacoesMoavi(h).every(x=>x.tipo==='confirmada'));
});

test('V441 vínculo CF exige único feriado trabalhado, sem inventar nem duplicar origem',async()=>{
 const {vincularCF,rotuloCompensacao}=await import('../setores/moavi/historico.mjs');
 const h=exemplo(),p=h.pessoas[0],dia='2027-01-23';
 p.celulas[h.datas.indexOf(dia)]={data:dia,tipo:'FERIADO',codigoMoavi:'CF'};
 const c=p.celulas[h.datas.indexOf(dia)];
 vincularCF(h,h.opcoes);assert.equal(c.feriadoOrigem,'2027-01-20');assert.equal(rotuloCompensacao(c),'F20');
 delete c.feriadoOrigem;
 p.celulas[h.datas.indexOf('2027-01-19')]={data:'2027-01-19',tipo:'TRABALHA',inicio:'06:00',fim:'14:20'};
 vincularCF(h,{feriados:['2027-01-19','2027-01-20']});
 assert.equal(c.feriadoOrigem,undefined);assert.equal(rotuloCompensacao(c),'FOLGA FER.');
 p.celulas[h.datas.indexOf('2027-01-22')]={data:'2027-01-22',tipo:'FERIADO',codigoMoavi:'CF'};
 vincularCF(h,h.opcoes);assert.equal(c.feriadoOrigem,undefined);
});

test('V445: editor de 22/01 oferece compensação F20 sem converter DSR nem duplicar direito',async()=>{
 const {origensCompensacaoMoavi,editarCelula,sugerirCompensacoesMoavi}=await import('../setores/moavi/historico.mjs');
 const h=exemplo(),p=h.pessoas[0],data='2027-01-22',ori='2027-01-20',i=h.datas.indexOf(data);
 const antes=p.celulas.filter(c=>c.tipo==='FOLGA');
 assert.deepEqual(origensCompensacaoMoavi(h,'1',data),[ori]);
 assert.equal(editarCelula(h,'1',data,'FERIADO',{feriadoOrigem:ori}).feriadoOrigem,ori);
 assert.deepEqual(p.celulas.filter(c=>c.tipo==='FOLGA'),antes);
 assert.equal(sugerirCompensacoesMoavi(h).find(x=>x.matricula==='1').tipo,'confirmada');
 assert.deepEqual(origensCompensacaoMoavi(h,'1','2027-01-23'),[]);
 assert.throws(()=>editarCelula(h,'1','2027-01-23','FERIADO',{feriadoOrigem:ori}));
 assert.equal(p.celulas[i].tipo,'FERIADO');
 assert.deepEqual(origensCompensacaoMoavi(h,'1',data),[ori]);
 const q=h.pessoas[1];q.celulas[h.datas.indexOf(ori)]={data:ori,tipo:'FOLGA'};
 assert.deepEqual(origensCompensacaoMoavi(h,'2',data),[],'DSR no feriado não gera compensação');
 assert.throws(()=>editarCelula(h,'2',data,'FERIADO',{feriadoOrigem:ori}));
});

test('V446: edição da origem e restauração não deixam F20 órfã',async()=>{
 const {editarCelula,restaurarCelula}=await import('../setores/moavi/historico.mjs');
 const h=exemplo();
 const p=h.pessoas[0],origem='2027-01-20',data='2027-01-22';
 const io=h.datas.indexOf(origem),id=h.datas.indexOf(data);
 p.celulas[io]={data:origem,tipo:'TRABALHA',...p.habitual};
 p.celulas[id]={data,tipo:'TRABALHA',...p.habitual};
 h.original=structuredClone(h.pessoas);
 h.original[0].celulas[io]={data:origem,tipo:'FERIADO'};
 editarCelula(h,p.matricula,data,'FERIADO',{feriadoOrigem:origem});
 assert.throws(()=>editarCelula(h,p.matricula,origem,'FERIADO'),/compensação vinculada/);
 assert.throws(()=>restaurarCelula(h,p.matricula,origem),/compensação vinculada/);
 editarCelula(h,p.matricula,data,'TRABALHA',p.habitual);
 assert.equal(restaurarCelula(h,p.matricula,origem).tipo,'FERIADO');
});

test('V446: origem de feriado do mês anterior aparece nas sugestões e aceita sem duplicar',async()=>{
 const {sugerirCompensacoesMoavi,aceitarCompensacaoMoavi}=await import('../setores/moavi/historico.mjs');
 const h=exemplo();const origem='2026-12-25';
 h.datasContexto=[origem];h.opcoes.feriados=[origem];
 for(const p of h.pessoas)p.contextoAnterior=[{data:origem,tipo:'TRABALHA',...p.habitual}];
 // O fixture começa em 18/jan: adapte as datas para o início de janeiro.
 const datas=h.datas.map((_,i)=>'2027-01-'+String(i+1).padStart(2,'0'));
 for(const p of h.pessoas)p.celulas.forEach((c,i)=>c.data=datas[i]);
 h.datas=datas;h.opcoes.balancos=[];
 const sug=sugerirCompensacoesMoavi(h).find(x=>x.tipo==='sugestao'&&x.origem===origem);
 assert.ok(sug);
 assert.equal(aceitarCompensacaoMoavi(h,sug).feriadoOrigem,origem);
 assert.ok(sugerirCompensacoesMoavi(h).some(x=>x.tipo==='confirmada'&&x.matricula===sug.matricula&&x.origem===origem));
});

function semanaV448(grupos=[['Repositor','06:00','14:20'],['Repositor','06:00','14:20'],['Repositor','14:00','22:20'],['Repositor','14:00','22:20']]){
 const datas=dias.slice(0,7);
 const pessoas=grupos.map(([cargo,inicio,fim],i)=>({matricula:String(i+1),nome:'Pessoa '+i,cargo,habitual:{inicio,fim},fixas:[],celulas:datas.map((data,j)=>({data,...([i%6,i%2?6:(i+2)%6].includes(j)?{tipo:'FOLGA'}:{tipo:'TRABALHA',inicio,fim})}))}));
 return {datas,pessoas,problemas:[],setor:'Setor fictício'};
}
test('V448: CF sem origem confirmada exige pendência, mas feriado efetivo não',async()=>{
 const {auditarMoavi}=await import('../setores/moavi/otimizador.mjs');
 const h=semanaV448(),data=h.datas[3],p=h.pessoas[0];
 p.celulas[3]={data,tipo:'FERIADO',codigoMoavi:'CF'};
 const ops={feriados:[],fechamentoDomingo:'22:00'};
 assert.ok(auditarMoavi(h,ops).auditoria.pendencias.some(x=>x.tipo==='compensacao'&&x.data===data));
 assert.equal(auditarMoavi(h,ops).auditoria.pronta,false);
 delete p.celulas[3].codigoMoavi;
 assert.ok(!auditarMoavi(h,{...ops,feriados:[data]}).auditoria.pendencias.some(x=>x.tipo==='compensacao'&&x.data===data));
});
test('V448: semana AF parcial preserva AF, exige DSR e repara seis dias de trabalho quando possível',async()=>{
 const {auditarMoavi,otimizarMoavi}=await import('../setores/moavi/otimizador.mjs');
 const h=semanaV448(),p=h.pessoas[0],data=h.datas[3];
 p.celulas=h.datas.map(d=>d===data?{data:d,tipo:'AF'}:{data:d,tipo:'TRABALHA',...p.habitual});
 const ops={fechamentoDomingo:'22:00'};
 assert.ok(auditarMoavi(h,ops).auditoria.pendencias.some(x=>x.tipo==='af-parcial'&&x.matricula===p.matricula));
 const r=otimizarMoavi(h,ops),q=r.pessoas[0];
 assert.deepEqual(q.celulas[3],p.celulas[3]);
 assert.ok(q.celulas.some(c=>c.tipo==='FOLGA'));
 assert.ok(q.celulas.filter(c=>c.tipo==='TRABALHA').length<=5);
 assert.ok(!r.auditoria.pendencias.some(x=>x.tipo==='af-parcial'&&x.matricula===p.matricula));
});
test('V448: afastamento de um padeiro não elimina cobertura do posto; repara folga do outro',async()=>{
 const {auditarMoavi,otimizarMoavi}=await import('../setores/moavi/otimizador.mjs');
 const h=semanaV448([['Padeiro','06:00','14:20'],['Padeiro','06:00','14:20'],['Repositor','06:00','14:20'],['Repositor','06:00','14:20'],['Repositor','14:00','22:20'],['Repositor','14:00','22:20']]);
 const i=3,data=h.datas[i],p=h.pessoas[0],q=h.pessoas[1];
 p.celulas[i]={data,tipo:'AF'};
 q.celulas[1]={data:h.datas[1],tipo:'TRABALHA',...q.habitual};q.celulas[i]={data,tipo:'FOLGA'};
 const ops={fechamentoDomingo:'22:00'};
 const a=auditarMoavi(h,ops);assert.ok(a.coberturaDepois[i].faltas.includes('Cargo: PADEIRO'));assert.ok(a.coberturaDepois[i].postos.includes('PADEIRO · 06:00'));
 const r=otimizarMoavi(h,ops);assert.deepEqual(r.pessoas[0].celulas[i],p.celulas[i]);
 assert.equal(r.pessoas[1].celulas[i].tipo,'TRABALHA');assert.equal(r.coberturaDepois[i].cargos.PADEIRO,1);
});
test('V448: setor de um expediente não exige fechamento inexistente, setor multiturNO continua exigindo',async()=>{
 const {auditarMoavi}=await import('../setores/moavi/otimizador.mjs');
 const solo=semanaV448(Array.from({length:4},()=>['Auxiliar CPD','06:00','14:20']));
 assert.ok(auditarMoavi(solo).coberturaDepois.every(d=>!d.faltas.includes('Fechamento')));
 const multi=semanaV448();for(const p of multi.pessoas.slice(2))p.celulas[3]={data:multi.datas[3],tipo:'FOLGA'};
 assert.ok(auditarMoavi(multi).coberturaDepois[3].faltas.includes('Fechamento'));
});

test('V448: ausência simultânea de todos os padeiros sinaliza posto sem candidato, preserva afastamentos',async()=>{
 const {auditarMoavi,otimizarMoavi}=await import('../setores/moavi/otimizador.mjs');
 const h=semanaV448([['Padeiro','06:00','14:20'],['Padeiro','06:00','14:20'],['Repositor','06:00','14:20'],['Repositor','06:00','14:20'],['Repositor','14:00','22:20'],['Repositor','14:00','22:20']]);
 const i=3,data=h.datas[i],ops={fechamentoDomingo:'22:00'};
 for(const p of h.pessoas.slice(0,2))p.celulas[i]={data,tipo:'AF'};
 const a=auditarMoavi(h,ops);
 assert.ok(a.coberturaDepois[i].faltas.some(x=>x.includes('PADEIRO')&&x.includes('sem candidato apto')));
 assert.equal(a.auditoria.pronta,false);
 const r=otimizarMoavi(h,ops);
 for(const p of r.pessoas.slice(0,2))assert.deepEqual(p.celulas[i],{data,tipo:'AF'});
 assert.ok(r.auditoria.cobertura.some(x=>x.data===data&&x.faltas.some(y=>y.includes('sem candidato apto'))));
 // Férias integrais da competência: fora do quadro ativo. Restrições de domingo idem.
 for(const p of h.pessoas.slice(0,2)){p.bloqueado=true;p.celulas=h.datas.map(data=>({data,tipo:'FERIAS'}));}
 assert.ok(!auditarMoavi(h,ops).coberturaDepois[i].faltas.some(x=>x.includes('PADEIRO')));
 for(const p of h.pessoas.slice(0,2)){p.bloqueado=false;p.fixas=[0];p.celulas=h.datas.map((data,j)=>j===6?{data,tipo:'FOLGA'}:{data,tipo:'TRABALHA',...p.habitual});}
 assert.ok(!auditarMoavi(h,ops).coberturaDepois[6].faltas.some(x=>x.includes('PADEIRO')));
});
test('V448: AF e férias na mesma semana não ocultam ausência de DSR',async()=>{
 const {auditarMoavi,otimizarMoavi}=await import('../setores/moavi/otimizador.mjs');
 const h=semanaV448(),p=h.pessoas[0],ops={fechamentoDomingo:'22:00'};
 p.celulas=h.datas.map((data,j)=>j===2?{data,tipo:'AF'}:j===3?{data,tipo:'FERIAS'}:{data,tipo:'TRABALHA',...p.habitual});
 const a=auditarMoavi(h,ops);assert.ok(a.auditoria.pendencias.some(x=>x.tipo==='af-parcial'&&x.matricula===p.matricula));
 assert.equal(a.auditoria.pronta,false);
 const r=otimizarMoavi(h,ops),q=r.pessoas[0];
 assert.deepEqual(q.celulas.slice(2,4),p.celulas.slice(2,4));
 assert.ok(q.celulas.some(c=>c.tipo==='FOLGA'));
 assert.ok(!r.auditoria.pendencias.some(x=>x.tipo==='af-parcial'&&x.matricula===p.matricula));
});

test('V450: cinco dias consecutivos inclusive domingo/segunda e virada janeiro/fevereiro, com histórico preservado',async()=>{
 const {auditarMoavi,otimizarMoavi}=await import('../setores/moavi/otimizador.mjs');
 const datas=Array.from({length:14},(_,i)=>new Date(Date.UTC(2027,0,25+i)).toISOString().slice(0,10));
 const h=semanaV448(Array.from({length:12},(_,i)=>['Repositor',i<6?'06:00':'14:00',i<6?'14:20':'22:20']));
 h.datasContexto=datas.slice(0,7);h.datas=datas.slice(7);
 h.pessoas.forEach((p,i)=>{
  const off=i===0?[0,4,11,13]:[i%6,i%2?6:(i+2)%6,7+(i%6),7+(i%2?(i+2)%6:6)];
  const cs=datas.map((data,j)=>off.includes(j)?{data,tipo:'FOLGA'}:{data,tipo:'TRABALHA',...p.habitual});
  p.contextoAnterior=cs.slice(0,7);p.celulas=cs.slice(7);
 });
 const antes=structuredClone(h),ops={fechamentoDomingo:'22:00'};
 const a=auditarMoavi(h,ops);
 assert.deepEqual(a.auditoria.jornadas.find(x=>x.matricula==='1'),{matricula:'1',nome:'Pessoa 0',inicio:'2027-01-30',fim:'2027-02-04',dias:6});
 assert.equal(a.auditoria.pronta,false);
 const r=otimizarMoavi(h,ops);
 assert.deepEqual(h,antes);
 assert.deepEqual(r.pessoas[0].contextoAnterior,antes.pessoas[0].contextoAnterior);
 assert.equal(r.pessoas[0].celulas[6].tipo,'FOLGA');
 assert.equal(r.pessoas[0].celulas.filter(c=>c.tipo==='FOLGA').length,2);
 assert.ok(!r.auditoria.jornadas.some(x=>x.matricula==='1'));
});
