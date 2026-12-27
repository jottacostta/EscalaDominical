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
