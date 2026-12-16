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
   const injetado=JSON.parse(JSON.stringify(plano));
   const w=injetado.pessoas[0].semanas.find(x=>x.inicio==='2027-01-25');
   if(!w.folgas.includes('2027-01-29')){
     w.folgas.push('2027-01-29');w.designadas.push('2027-01-29');injetado.designadas['2027-01-29']=[0];
   }
   return {aplicar,erros:plano.auditoria.erros,domingo24:col[23].className,sem24:folgas(18,24),
     sem31:folgas(25,31),auditoriaInjetada:motor5x2.auditar(injetado)};
  });
  assert.equal(r.aplicar,true,JSON.stringify(r.erros));
  assert.equal(r.domingo24,'dom');
  assert.equal(r.sem24.length,2);
  assert.deepEqual(r.sem31,[28,31]);
  assert.equal(r.auditoriaInjetada.ok,false);
  assert.ok(r.auditoriaInjetada.erros.some(e=>e.includes('2027-01-25')&&e.includes('esperadas 1')));
  assert.deepEqual(erros,[]);
 }finally{await b.close();}
});
