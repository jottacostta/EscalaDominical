'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');

test('Setores: retirar folgas invalida a tabela antiga e Otimizar preserva a escala confirmada',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage();const erros=[];p.on('pageerror',e=>erros.push(e.message));
  await p.route('https://**',r=>r.abort());
  await p.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
  await p.waitForTimeout(1900);
  await p.locator('#comeceFechar:visible').click({timeout:2500}).catch(()=>{});
  await p.locator('[data-home-setor="Padaria"]').click();
  await p.locator('.is-abrir:visible').first().click();
  const cab='Matricula;Nome;Horario;Cargo;Turno;Setor;Subsetor;Folga;Situação;StatusERP;SituaçãoDetalhe;DataAdmissão;AptidaoDomingo;SetorEmprestimo;SegundaFolgaFixa';
  const txt=dias=>[cab,...Array.from({length:14},(_,i)=>[101+i,'Fictício '+i,i%2?'06:00-14:20':'14:00-22:20','Padeiro',i%2?'Abertura':'Fechamento','Padaria','',dias[i]??'','A','','','','1','',''].join(';'))].join('\n');
  async function importar(dias){
   await p.locator('#arquivoTxt').setInputFiles({name:'Equipe_Padaria.txt',mimeType:'text/plain',buffer:Buffer.from(txt(dias))});
   await p.waitForFunction(()=>equipe.length===14);
  }
  await importar(Array(14).fill('TER'));
  const antes=await p.evaluate(()=>{
   $('mes').value='11';$('ano').value='2026';gerarSetoresCore();
   return {ok:motor5x2.plano()?.auditoria?.ok,terca:descansosDomingo['2026-12-15']?.length};
  });
  assert.deepEqual(antes,{ok:true,terca:14});
  const salvo=await p.evaluate(()=>{
   window.confirm=()=>true;abrirEditorEquipe();retirarFolgasFixasEditor();
   return {salvou:salvarEquipeEditor(),ausente:!ultimaEscala,ocultou:$('tabelaCard').style.display==='none',pendentes:equipe.filter(f=>f.folgaPendente).length};
  });
  assert.deepEqual(salvo,{salvou:true,ausente:true,ocultou:true,pendentes:14});
  await importar(['TER']);
  await p.waitForFunction(()=>equipe.filter(f=>f.folgaPendente).length===13);
  const snapshot=()=>p.evaluate(()=>{
   const plano=motor5x2.plano(),m=+$('mes').value,a=+$('ano').value,bal=ultimaEscala.bal;
   const folgas=[8,15,22].map(d=>equipe.filter((_,i)=>statusDiaSet(i,new Date(a,m,d),m,a,bal)!=='trab').length);
   return {plano,folgas,domingos:trabalhoDomingo,horarios:window.horariosGeradosDomingo,feriados:trabalhoFeriado,comp:folgasCompensatorias};
  });
  await p.evaluate(()=>{
   $('mes').value='11';$('ano').value='2026';$('modoGeracao').value='mista';
   $('modoGeracao').dispatchEvent(new Event('change',{bubbles:true}));
   v387GuardarDomingos([13],false);selecaoManualDomingo={13:[0,1,2]};
   gerarSetoresCore();
  });
  const base=await snapshot();assert.ok(base.plano?.auditoria?.ok);assert.deepEqual(base.domingos[13],[0,1,2]);
  assert.ok(base.folgas.every(n=>n<14),'a equipe não fica toda de folga nas terças');
  await p.locator('#btnOtimizarFolgas').evaluate(el=>el.click());
  await p.waitForFunction(()=>!$('btnOtimizarFolgas').disabled);
  const aviso=await p.locator('#otimizarFolgasAviso').textContent();
  assert.match(aviso,/redistribuídas/);
  const otim=await snapshot();
  assert.ok(otim.plano.auditoria.ok);
  for(const k of ['domingos','horarios','feriados','comp'])assert.deepEqual(otim[k],base[k],k);
  assert.deepEqual(otim.plano.pessoas[0].folgas,base.plano.pessoas[0].folgas,'preserva a pessoa com folga fixa');
  for(let i=0;i<14;i++)assert.deepEqual(otim.plano.pessoas[i].semanas.map(w=>w.folgas.length),base.plano.pessoas[i].semanas.map(w=>w.folgas.length));
  const resumo=await p.evaluate(()=>window.v147MontarProjeto()?.resultado?.motor5x2?.pessoas);
  assert.deepEqual(resumo,otim.plano.pessoas,'o plano aceito entra no projeto');
  assert.deepEqual(erros,[]);
 }finally{await b.close();}
});
