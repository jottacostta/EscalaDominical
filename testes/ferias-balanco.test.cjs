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
  const idsBal=await p.evaluate(()=>{
   $('mes').value='0';$('ano').value='2027';datasBalanco=[{m:0,a:2027,d:24}];
   window.v347Ferias.mesclar([{matricula:'501',nome:'Pessoa em Férias',inicio:'2027-01-04',fim:'2027-02-02'}]);
   const alvo=equipe.findIndex(f=>f.matricula==='501');
   $('modoGeracao').value='motor';atualizarModoGeracao(); v45GotoStep(3,false);
   return {ferias:alvo,selecionados:[0,1,2,3,4,5].filter(i=>i!==alvo).slice(0,2)};
  });
  const bal=(area,i)=>p.locator('#'+area+' input[data-dom="24"][data-func="'+i+'"]');
  const manual='selecaoDomingosManual', mista='selecaoDomingosMista';
  assert.equal(await bal(manual,idsBal.ferias).isDisabled(),true);
  const cardFerias=bal(manual,idsBal.ferias).locator('..');
  assert.match(await cardFerias.getAttribute('class'),/\bem-ferias\b/);
  assert.equal(await cardFerias.locator('.dom-ferias-status').textContent(),'FÉRIAS');
  assert.equal(await bal(manual,idsBal.ferias).isChecked(),false);
  assert.notEqual(await cardFerias.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');

  for(const i of idsBal.selecionados){assert.equal(await bal(manual,i).isChecked(),false); await bal(manual,i).check();}
  for(const modo of ['mista','manual','motor']){
   await p.evaluate(modo=>{const el=$('modoGeracao');el.value=modo;el.dispatchEvent(new Event('change',{bubbles:true}));},modo);
   for(const i of idsBal.selecionados)assert.equal(await bal(modo==='mista'?mista:manual,i).isChecked(),true);
   if(modo!=='motor'){
    const area=modo==='mista'?mista:manual;
    const domingo=(dia,i)=>p.locator('#'+area+' input[data-dom="'+dia+'"][data-func="'+i+'"]');
    assert.equal(await domingo(3,idsBal.ferias).isEnabled(),true);
    assert.equal(await domingo(3,idsBal.ferias).locator('..').locator('.dom-ferias-status').count(),0);
    assert.equal(await domingo(10,idsBal.ferias).isDisabled(),true);
    assert.equal(await domingo(10,idsBal.ferias).isChecked(),false);
    assert.equal(await domingo(10,idsBal.ferias).locator('..').locator('.dom-ferias-status').textContent(),'FÉRIAS');
   }

  }
  const r=await p.evaluate(()=>{
   const alvo=equipe.findIndex(f=>f.matricula==='501');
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
  assert.deepEqual(r.esc.slice().sort((a,b)=>a-b),idsBal.selecionados);
  assert.deepEqual(r.domingosEmFerias,[]);
  const linha=p.locator('#tabelaEscala tbody tr').filter({hasText:'PESSOA EM FÉRIAS'});
  assert.equal(await linha.count(),1);
  for(let d=4;d<=31;d++)assert.equal(await linha.locator('td').nth(2+d).textContent(),'FÉRIAS','Dia '+d);
  for(let d=1;d<=3;d++)assert.notEqual(await linha.locator('td').nth(2+d).textContent(),'FÉRIAS','Dia '+d);
  assert.equal(await p.evaluate(()=>_excelStatus(equipe.findIndex(f=>f.matricula==='501'),new Date(2027,1,2),1,2027)),'FÉRIAS');
  const totais=await p.evaluate(()=>{
    window.dispatchEvent(new Event('beforeprint'));
    const linhas=[...document.querySelectorAll('#tabelaEscala tbody tr')];
    const impresso=[...document.querySelectorAll('#v404FolgasPrint [data-dia] b')].map(el=>+el.textContent);
    const tabela=Array.from({length:31},(_,i)=>linhas.filter(l=>l.cells[3+i].classList.contains('f')).length);
    return {impresso,tabela};
  });
  assert.deepEqual(totais.impresso,totais.tabela,'folha separada usa as folgas da escala gerada');
  const falta=await p.evaluate(()=>auditarResultadoFinal({...trabalhoDomingo,24:[]},6));
  assert.equal(falta.some(x=>x.includes('Domingo de balanço (24)')||x.includes('domingo de balanço sem')),false,JSON.stringify(falta));
  await p.evaluate(()=>v45GotoStep(3,false));
  await p.locator('#'+manual+' [data-clear-dom="24"]').evaluate(el=>el.click());
  const vazio=await p.evaluate(()=>{gerarSetoresCore(); if(window.v266Horarios?.confirmar)window.v266Horarios.confirmar();return {esc:trabalhoDomingo[24],gerada:!!ultimaEscala,val:$('validacao').innerText};});
  assert.deepEqual(vazio.esc,[],vazio.val);
  assert.equal(vazio.gerada,true,vazio.val);
  assert.deepEqual(erros,[]);
 }finally{await b.close();}
});
