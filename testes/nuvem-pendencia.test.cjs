'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

test('Setores: janeiro com matrículas novas, confirmação e reabertura em outro navegador',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage({viewport:{width:390,height:844}}),erros=[];
  p.on('pageerror',e=>erros.push(e.message));
  p.setDefaultTimeout(7500);
  await p.route('https://**',r=>r.abort());
  await p.addInitScript(()=>{
   const usuario={id:'usuario-teste',is_anonymous:true};
   window.pedidosTeste=[]; window.avisosTeste=[];
   addEventListener('DOMContentLoaded',()=>{window.showToast=(msg)=>window.avisosTeste.push(msg);});
   window.supabase={createClient:()=>({
    auth:{getUser:async()=>({data:{user:usuario}}),getSession:async()=>({data:{session:{user:usuario}}})},
    rpc:(nome,parametros)=>new Promise(resolver=>window.pedidosTeste.push({nome,parametros,resolver}))
   })};
   const append=HTMLHeadElement.prototype.appendChild;
   HTMLHeadElement.prototype.appendChild=function(no){
    if(no.tagName==='SCRIPT'&&no.src.includes('/supabase-js@')){queueMicrotask(()=>no.onload?.());return no;}
    return append.call(this,no);
   };
  });
  await p.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
  await p.waitForTimeout(1700);
  await p.locator('#comeceFechar:visible').click({timeout:1600}).catch(()=>{});
  await p.locator('[data-home-setor="Padaria"]').evaluate(el=>el.click());
  await p.locator('.is-abrir:visible').first().evaluate(el=>el.click());
  const ids=Array.from({length:14},(_,i)=>String(501+i));
  const texto=['Matricula;Nome;Horario;Cargo;Turno;Setor;Subsetor;Folga;Situação;StatusERP;SituaçãoDetalhe;DataAdmissão;AptidaoDomingo;SetorEmprestimo;SegundaFolgaFixa',
   ...ids.map((id,i)=>[id,'Fictício '+i,i%2?'06:00-14:20':'14:00-22:20','Padeiro',i%2?'Abertura':'Fechamento','Padaria','','','A','','','','1','',''].join(';'))].join('\n');
  await p.locator('#arquivoTxt').setInputFiles({name:'Equipe_Padaria.txt',mimeType:'text/plain',buffer:Buffer.from(texto)});
  await p.waitForFunction(()=>equipe.length===14);
  const gerou=await p.evaluate(ids=>{
   escalaSync.registrarImportacaoFPRE('05',ids);
   $('mes').value='0';$('ano').value='2027';gerarSetoresCore(); v266Horarios.confirmar();
   return motor5x2.plano()?.auditoria?.ok;
  },ids);
  assert.equal(gerou,true);

  const clicar=()=>p.locator('#btnHistorico').evaluate(el=>el.click());
  const responder=async(pg,nome,data,error)=>{
   await pg.waitForFunction(nome=>window.pedidosTeste?.[0]?.nome===nome,nome);
   await pg.evaluate(({data,error})=>window.pedidosTeste.shift().resolver({data,error}),{data,error});
  };
  const validar=async(pg,status)=>{
   await responder(pg,'estado_fpre815_setores',{status:'base-existente'});
   await responder(pg,'validar_fpre815_setores',status);
  };
  p.once('dialog',d=>d.dismiss());
  await clicar();
  await validar(p,{status:'revisao-necessaria'});
  await p.waitForFunction(()=>avisosTeste.some(t=>t.includes('Nada foi enviado')));
  assert.equal(await p.evaluate(()=>pedidosTeste.length),0);
  const painel=p.locator('#statusConferenciaFPRE');
  assert.match(await painel.locator('[data-msg]').innerText(),/Nada foi enviado/);
  assert.equal(await painel.locator('progress').evaluate(el=>el.value),1);
  p.once('dialog',d=>d.accept());
  await clicar();
  await validar(p,{status:'revisao-necessaria'});
  await p.waitForFunction(()=>pedidosTeste[0]?.nome==='salvar_pendencia_setores');
  assert.equal(await painel.locator('progress').evaluate(el=>el.value),2);
  const envio=await p.evaluate(()=>pedidosTeste[0].parametros);
  assert.equal(envio.p_payload.config.filialFPRE,'05');
  assert.equal(String(envio.p_payload.config.ano),'2027');
  assert.equal(String(envio.p_payload.config.mes),'0');
  assert.equal(envio.p_payload.equipe.atual.length,14);
  assert.equal(await p.evaluate(()=>avisosTeste.some(t=>t.includes('Salvo na nuvem com pendência'))),false);
  await responder(p,'salvar_pendencia_setores',{status:'pendente',id:'recibo-teste'});
  await p.waitForFunction(()=>avisosTeste.some(t=>t.includes('Salvo na nuvem com pendência')));
  assert.equal(await painel.locator('progress').evaluate(el=>el.value),4);
  assert.match(await painel.locator('[data-msg]').innerText(),/Pendente de conferência/);
  const outro=await b.newPage();
  const preparar=async p=>{
  await p.route('https://**',r=>r.abort());
  await p.addInitScript(()=>{
   const usuario={id:'usuario-teste',is_anonymous:true};
   window.pedidosTeste=[]; window.avisosTeste=[];
   addEventListener('DOMContentLoaded',()=>{window.showToast=(msg)=>window.avisosTeste.push(msg);});
   window.supabase={createClient:()=>({
    auth:{getUser:async()=>({data:{user:usuario}}),getSession:async()=>({data:{session:{user:usuario}}})},
    rpc:(nome,parametros)=>new Promise(resolver=>window.pedidosTeste.push({nome,parametros,resolver}))
   })};
   const append=HTMLHeadElement.prototype.appendChild;
   HTMLHeadElement.prototype.appendChild=function(no){
    if(no.tagName==='SCRIPT'&&no.src.includes('/supabase-js@')){queueMicrotask(()=>no.onload?.());return no;}
    return append.call(this,no);
   };
  });

  };
  await preparar(outro);
  await outro.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
  await outro.waitForFunction(()=>!!window.escalaSync);
  await outro.evaluate(ids=>{escalaSync.registrarImportacaoFPRE('05',ids);escalaSync.abrir();},ids);
  await outro.locator('#syncBaixar').evaluate(el=>el.click());
  await validar(outro,{status:'revisao-necessaria'});
  await responder(outro,'abrir_pendencias_setores',{status:'ok',itens:[{id:'recibo-teste',setor:'Padaria',ano:2027,mes:1,pendente:true}]});
  await outro.getByText(/Padaria · janeiro\/2027 · Pendente de conferência/).waitFor();
  assert.equal(await outro.locator('#tabelaCard').isVisible(),false);
  const abrir=outro.locator('#syncListaWrap [data-ab]');
  await abrir.click();
  await outro.getByText('Carregando janeiro/2027 da nuvem…').waitFor();
  assert.equal(await abrir.isDisabled(),true);
  await responder(outro,'abrir_pendencias_setores',{status:'ok',payload:null});
  await outro.getByText(/Esta escala não foi encontrada/).waitFor();
  assert.equal(await abrir.isEnabled(),true);
  assert.equal(await outro.locator('#tabelaCard').isVisible(),false);
  await abrir.click();
  await responder(outro,'abrir_pendencias_setores',{status:'ok',payload:envio.p_payload});
  await outro.waitForFunction(()=>avisosTeste.some(t=>t.includes('aberta com pendência')));
  assert.deepEqual(await outro.evaluate(()=>[equipe.length,$('ano').value,$('mes').value]),[14,'2027','0']);
  await outro.locator('[data-panel="resultadoCard"][aria-selected="true"]').waitFor({timeout:2200});
  await outro.locator('#tabelaCard').waitFor({timeout:2200});
  assert.ok((await outro.locator('#tabelaCard').innerText()).includes('FICTÍCIO'));
  assert.deepEqual(await outro.evaluate(()=>motor5x2.plano()?.pessoas),envio.p_payload.resultado.motor5x2.pessoas);
  assert.deepEqual(erros,[]);
 }finally{await b.close();}
});
