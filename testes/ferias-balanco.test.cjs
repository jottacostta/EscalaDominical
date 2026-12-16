'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');

test('Setores: férias no balanço não bloqueiam janeiro e aparecem na tabela mensal',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage({viewport:{width:1100,height:900}}), erros=[];
  p.on('pageerror',e=>erros.push(e.message));
  await p.route('https://**',r=>r.abort());
  const html=process.env.ESCALA_HTML||path.join(__dirname,'../setores/index.html');
  await p.goto(pathToFileURL(html).href);
  await p.locator('#comeceFechar:visible').click({timeout:1600}).catch(()=>{});
  await p.locator('[data-home-setor="FLV"]').evaluate(el=>el.click());
  await p.locator('.is-abrir:visible').first().evaluate(el=>el.click());
  const ids=Array.from({length:6},(_,i)=>String(501+i));
  const texto=['Matricula;Nome;Horario;Cargo;Turno;Setor;Subsetor;Folga;Situação;StatusERP;SituaçãoDetalhe;DataAdmissão;AptidaoDomingo;SetorEmprestimo;SegundaFolgaFixa',
   ...ids.map((id,i)=>[id,i?'Pessoa Fictícia '+i:'Pessoa em Férias',i%2?'06:00-14:20':'14:00-22:20','Repositor',i%2?'Abertura':'Fechamento','FLV','','AUTO','A','','','','1','',''].join(';'))].join('\n');
  await p.locator('#arquivoTxt').setInputFiles({name:'Equipe_FLV.txt',mimeType:'text/plain',buffer:Buffer.from(texto)});
  await p.waitForFunction(()=>equipe.length===6);
  const r=await p.evaluate(()=>{
   $('mes').value='0';$('ano').value='2027';datasBalanco=[{m:0,a:2027,d:24}];
   window.v347Ferias.mesclar([{matricula:'501',nome:'Pessoa em Férias',inicio:'2027-01-04',fim:'2027-02-02'}]);
   const alvo=equipe.findIndex(f=>f.matricula==='501');
   $('modoGeracao').value='motor';atualizarModoGeracao();
   gerarSetoresCore(); if(window.v266Horarios?.confirmar)window.v266Horarios.confirmar();
   return {feriasNoBalanco:window.estaDeFeriasNaData(alvo,new Date(2027,0,24)), apto:vaiTrabalharNoBalanco(alvo),
     esc:trabalhoDomingo[24]||[], ausente:!(trabalhoDomingo[24]||[]).includes(alvo),
     gerada:!!ultimaEscala, validacao:$('validacao').innerText, ok5x2:window.motor5x2?.plano()?.auditoria?.ok,
     domingosEmFerias:[10,17,24,31].filter(d=>(trabalhoDomingo[d]||[]).includes(alvo)),
     pessoa:alvo};
  });
  assert.equal(r.feriasNoBalanco,true);
  assert.equal(r.apto,false,r.validacao);
  assert.equal(r.gerada,true,r.validacao);
  assert.equal(r.ok5x2,true,r.validacao);
  assert.equal(r.ausente,true);
  assert.equal(r.esc.length,5);
  assert.deepEqual(r.domingosEmFerias,[]);
  const linha=p.locator('#tabelaEscala tbody tr').filter({hasText:'PESSOA EM FÉRIAS'});
  assert.equal(await linha.count(),1);
  for(let d=4;d<=31;d++)assert.equal(await linha.locator('td').nth(2+d).textContent(),'FÉRIAS','Dia '+d);
  for(let d=1;d<=3;d++)assert.notEqual(await linha.locator('td').nth(2+d).textContent(),'FÉRIAS','Dia '+d);
  assert.equal(await p.evaluate(()=>_excelStatus(equipe.findIndex(f=>f.matricula==='501'),new Date(2027,1,2),1,2027)),'FÉRIAS');
  const falta=await p.evaluate(()=>auditarResultadoFinal({...trabalhoDomingo,24:trabalhoDomingo[24].slice(1)},6));
  assert.ok(falta.some(x=>x.includes('Domingo de balanço (24)')&&x.includes('falta 1')),JSON.stringify(falta));
  assert.deepEqual(erros,[]);
 }finally{await b.close();}
});
