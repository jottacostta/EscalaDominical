'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

test('Setores: janeiro válido com fila indisponível: envio direto e confirmação real',async()=>{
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
  const painel=p.locator('#statusConferenciaFPRE');
  const etapa=async n=>{
    await p.waitForFunction(n=>document.querySelector('#statusConferenciaFPRE [data-etapa]')?.textContent==='Etapa '+n+' de 4',n);
    assert.equal(await painel.locator('progress').evaluate(el=>el.value),n===4?4:n-1);
  };
  const fila='escalaSync.fila.setores';
  const modo=async()=>p.evaluate(()=>{
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(window.storageCheio&&k==='escalaSync.fila.setores')throw new DOMException('Teste de quota','QuotaExceededError');
      return set.call(this,k,v);
    };
    window.storageCheio=true;
  });
  await modo();
  const status={status:'valido',loja_id:'loja-ficticia-05'};
  await clicar();
  await etapa(1);
  await responder(p,'estado_fpre815_setores',{status:'base-existente'});
  await etapa(2);
  await responder(p,'validar_fpre815_setores',status);
  await p.waitForFunction(()=>pedidosTeste[0]?.nome==='salvar_escala_setores');
  await etapa(3);
  const primeiro=await p.evaluate(()=>pedidosTeste[0].parametros);
  assert.equal(primeiro.p_loja_id,'loja-ficticia-05');
  assert.equal(primeiro.p_ano,2027);
  assert.equal(primeiro.p_mes,1);
  assert.equal(primeiro.p_payload.equipe.atual.length,14);
  assert.equal(await p.evaluate(()=>escalaSync.filaCount()),0);
  assert.equal(await p.evaluate(()=>avisosTeste.some(t=>t.includes('confirmado na nuvem'))),false);
  await responder(p,'salvar_escala_setores',{id:primeiro.p_id,status:'criado'},null);
  await p.waitForFunction(()=>avisosTeste.some(t=>t.includes('Histórico confirmado na nuvem')));
  await etapa(4);
  assert.equal(await p.evaluate(()=>avisosTeste.some(t=>t.includes('todos os funcionários'))),false);
  await clicar();
  await validar(p,status);
  await p.waitForFunction(()=>pedidosTeste[0]?.nome==='salvar_escala_setores');
  await responder(p,'salvar_escala_setores',null,{message:'falha simulada'});
  await p.waitForFunction(()=>avisosTeste.some(t=>t.includes('A nuvem não confirmou')));
  assert.equal(await p.evaluate(()=>avisosTeste.filter(t=>t.includes('Histórico confirmado na nuvem')).length),1);
  await etapa(3);
  // O painel acompanha a fila normal e só conclui com recibo real da versão atual.
  await p.evaluate(()=>window.storageCheio=false);
  await clicar();
  await validar(p,status);
  await p.waitForFunction(()=>pedidosTeste[0]?.nome==='salvar_escala_setores');
  await etapa(3);
  await responder(p,'salvar_escala_setores',{id:'recibo-errado',status:'atualizado'},null);
  await p.waitForFunction(()=>document.querySelector('#statusConferenciaFPRE [data-msg]')?.textContent.includes('ainda não confirmou'));
  assert.equal(await p.evaluate(()=>escalaSync.filaCount()),1);
  await etapa(3);
  await p.evaluate(()=>{window.flushTeste=escalaSync.flush({silencioso:true});});
  await p.waitForFunction(()=>pedidosTeste[0]?.nome==='salvar_escala_setores');
  await p.evaluate(()=>{window.horariosAntesTeste=JSON.stringify(horariosManuaisDomingo);horariosManuaisDomingo['10']={'0':'09:00-17:20'};});
  await responder(p,'salvar_escala_setores',{id:primeiro.p_id,status:'atualizado'},null);
  assert.equal((await p.evaluate(()=>window.flushTeste)).enviados,1);
  await etapa(3);
  assert.match(await painel.locator('[data-msg]').innerText(),/escala mudou/i);
  await p.evaluate(()=>{horariosManuaisDomingo=JSON.parse(window.horariosAntesTeste);});
  // Novo envio, sem alteração concorrente, conclui as quatro etapas.
  await clicar();
  await validar(p,status);
  await p.waitForFunction(()=>pedidosTeste[0]?.nome==='salvar_escala_setores');
  await etapa(3);
  await painel.getByRole('button',{name:'✕ Fechar'}).click();
  await responder(p,'salvar_escala_setores',{id:primeiro.p_id,status:'atualizado'},null);
  await etapa(4);
  assert.equal(await painel.isVisible(),false);
  // A tentativa direta não ultrapassa uma versão anterior ainda presente na fila.
  await p.evaluate(({fila,id})=>{
    window.storageCheio=false;
    localStorage.setItem(fila,JSON.stringify({[id]:{localKey:id,loja:'loja-ficticia-05',usuario:'usuario-teste'}}));
    window.storageCheio=true;
  },{fila,id:primeiro.p_id});
  await clicar();
  await validar(p,status);
  await p.waitForFunction(()=>avisosTeste.some(t=>t.includes('não conseguiu guardar a fila')));
  assert.equal(await p.evaluate(()=>pedidosTeste.length),0);
  // O caminho normal não pode apagar a fila com recibo ausente, incorreto ou velho.
  await p.evaluate(({fila, item})=>{
    window.storageCheio=false;
    window.filaTesteItem={localKey:item.p_id, setor:item.p_setor, ano:item.p_ano, mes:item.p_mes,
      payload:item.p_payload, versao:item.p_versao, device:item.p_device,
      at:10, loja:item.p_loja_id, usuario:'usuario-teste'};
    localStorage.setItem(fila,JSON.stringify({[item.p_id]:window.filaTesteItem}));
  },{fila,item:primeiro});
  for(const recibo of [null,{id:'outro',status:'criado'},{id:primeiro.p_id,status:'desconhecido'}]){
    await p.evaluate(()=>{window.flushTeste=escalaSync.flush({silencioso:true});});
    await responder(p,'salvar_escala_setores',recibo,null);
    assert.equal((await p.evaluate(()=>window.flushTeste)).enviados,0);
    assert.equal(await p.evaluate(()=>escalaSync.filaCount()),1);
  }
  const nConfirmacoes=()=>p.evaluate(()=>avisosTeste.filter(t=>t.includes('Histórico confirmado na nuvem')).length);
  const antes=await nConfirmacoes();
  await p.evaluate(()=>{window.flushTeste=escalaSync.flush({silencioso:true});});
  await p.waitForFunction(()=>pedidosTeste[0]?.nome==='salvar_escala_setores');
  await p.evaluate(fila=>{
    const item={...window.filaTesteItem, at:11};
    localStorage.setItem(fila,JSON.stringify({[item.localKey]:item}));
    horariosManuaisDomingo['10']={'0':'09:00-17:20'};
  },fila);
  await responder(p,'salvar_escala_setores',{id:primeiro.p_id,status:'atualizado'},null);
  assert.equal((await p.evaluate(()=>window.flushTeste)).enviados,0);
  assert.equal(await p.evaluate(()=>escalaSync.filaCount()),1);
  assert.equal(await nConfirmacoes(),antes);
  assert.equal(await p.evaluate(payload=>window.v392ReciboCorresponde(payload),primeiro.p_payload),false);
  await p.evaluate(()=>{window.flushTeste=escalaSync.flush({silencioso:true});});
  await responder(p,'salvar_escala_setores',{id:primeiro.p_id,status:'sem-mudanca'},null);
  assert.equal((await p.evaluate(()=>window.flushTeste)).enviados,1);
  assert.equal(await p.evaluate(()=>escalaSync.filaCount()),0);
  assert.equal(await nConfirmacoes(),antes);
  const baixou=await p.evaluate(()=>{Object.defineProperty(navigator,'onLine',{configurable:true,value:false});window.downloadTeste=false;window.baixarCopiaEscalaLocal=()=>window.downloadTeste=true;return downloadTeste;});
  assert.equal(baixou,false);
  let downloads=0;p.on('download',()=>downloads++);
  await clicar();
  await p.waitForFunction(()=>avisosTeste.some(t=>t.includes('Sem conexão')));
  assert.equal(downloads,0);
  assert.equal(await p.evaluate(()=>pedidosTeste.length),0);
  assert.equal(await p.evaluate(()=>motor5x2.plano()?.auditoria?.ok),true);
  assert.deepEqual(erros,[]);
 }finally{await b.close();}
});

test('V431: gerações e otimização salvam somente após autorização da filial, com fila offline',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage(),erros=[];
  p.on('pageerror',e=>erros.push(e.message));p.setDefaultTimeout(9000);
  await p.route('https://**',r=>r.abort());
  await p.addInitScript(()=>{
   const usuario={id:'usuario-ficticio',is_anonymous:true};
   window.envios=[];window.rpcAuto=[];window.avisosAuto=[];window.offlineTeste=false;
   // Simula uma inicialização lenta: a recuperação de rascunho chega depois de editar.
   const timerOriginal=window.setTimeout;
   window.setTimeout=function(fn,ms,...args){
    if(ms===1700&&fn?.name==='inicializar'){window.inicializarSetorTeste=()=>fn(...args);return 0;}
    return timerOriginal.call(this,fn,ms,...args);
   };
   Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>!window.offlineTeste});
   addEventListener('DOMContentLoaded',()=>{window.showToast=m=>window.avisosAuto.push(String(m));});
   window.supabase={createClient:()=>({
    auth:{getUser:async()=>({data:{user:usuario}}),getSession:async()=>({data:{session:{user:usuario}}})},
    rpc:async(nome,parametros)=>{
     rpcAuto.push(nome);
     if(nome==='estado_fpre815_setores')return {data:{status:'base-existente'}};
     if(nome==='validar_fpre815_setores')return {data:{status:'valido',loja_id:'loja-teste'}};
     if(nome==='salvar_escala_setores'){envios.push(JSON.parse(JSON.stringify(parametros)));return {data:{id:parametros.p_id,status:'atualizado'}};}
     return {error:{message:'RPC não prevista'}};
    }
   })};
   const append=HTMLHeadElement.prototype.appendChild;
   HTMLHeadElement.prototype.appendChild=function(no){
    if(no.tagName==='SCRIPT'&&no.src.includes('/supabase-js@')){queueMicrotask(()=>no.onload?.());return no;}
    return append.call(this,no);
   };
  });
  await p.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
  await p.locator('#comeceFechar:visible').click({timeout:2000}).catch(()=>{});
  await p.locator('[data-home-setor="Padaria"]').evaluate(el=>el.click());
  await p.locator('.is-abrir:visible').first().evaluate(el=>el.click());
  const ids=Array.from({length:14},(_,i)=>String(601+i));
  const cab='Matricula;Nome;Horario;Cargo;Turno;Setor;Subsetor;Folga;Situação;StatusERP;SituaçãoDetalhe;DataAdmissão;AptidaoDomingo;SetorEmprestimo;SegundaFolgaFixa';
  const texto=[cab,...ids.map((id,i)=>[id,'Fictício '+i,i%2?'06:00-14:20':'14:00-22:20','Padeiro',i%2?'Abertura':'Fechamento','Padaria','',i===0?'TER':'','A','','','','1','',''].join(';'))].join('\n');
  await p.locator('#arquivoTxt').setInputFiles({name:'Equipe_Padaria.txt',mimeType:'text/plain',buffer:Buffer.from(texto)});
  await p.waitForFunction(()=>equipe.length===14);
  await p.evaluate(ids=>{
   escalaSync.registrarImportacaoFPRE('05',ids);
   $('mes').value='0';$('ano').value='2027';gerarSetoresCore();v266Horarios.confirmar();
  },ids);
  await p.waitForTimeout(250);
  assert.equal(await p.evaluate(()=>rpcAuto.length),0,'sem primeiro salvamento não consulta nem grava');
  await p.locator('#btnHistorico').evaluate(el=>el.click());
  await p.waitForFunction(()=>envios.length===1&&escalaSync.filaCount()===0);
  assert.equal(await p.evaluate(()=>envios[0].p_payload.config.filialFPRE),'05');
  // Nova geração aguarda a confirmação de horários, mas não outro botão Salvar.
  await p.evaluate(()=>{
   $('mes').value='1';$('mes').dispatchEvent(new Event('change',{bubbles:true}));gerarSetoresCore();
  });
  await p.waitForTimeout(250);
  assert.equal(await p.evaluate(()=>envios.length),1);
  await p.evaluate(()=>v266Horarios.confirmar());
  await p.waitForFunction(()=>envios.length===2&&escalaSync.filaCount()===0);
  assert.equal(await p.evaluate(()=>envios[1].p_mes),2);
  // Geração sem internet, na filial já autorizada: fila, nunca falso recibo.
  await p.evaluate(()=>{
   offlineTeste=true;$('mes').value='2';$('mes').dispatchEvent(new Event('change',{bubbles:true}));gerarSetoresCore();v266Horarios.confirmar();
  });
  await p.waitForFunction(()=>escalaSync.filaCount()===1);
  assert.equal(await p.evaluate(()=>envios.length),2);
  await p.evaluate(()=>{offlineTeste=false;dispatchEvent(new Event('online'));});
  await p.waitForFunction(()=>envios.length===3&&escalaSync.filaCount()===0);
  assert.equal(await p.evaluate(()=>envios[2].p_mes),3);
  // Mesmo setor, dezembro e ajuste real de folgas: a versão otimizada vai
  // automaticamente; a previsão do mês seguinte não é gravada.
  await p.evaluate(()=>{
   $('mes').value='11';$('ano').value='2026';$('mes').dispatchEvent(new Event('change',{bubbles:true}));
   $('modoGeracao').value='mista';$('modoGeracao').dispatchEvent(new Event('change',{bubbles:true}));
   v387GuardarDomingos([13],false);selecaoManualDomingo={13:[0,1,2]};
   gerarSetoresCore();v266Horarios.confirmar();
  });
  await p.waitForFunction(()=>envios.length===4&&escalaSync.filaCount()===0);
  assert.equal(await p.evaluate(()=>envios[3].p_mes),12);
  assert.equal(await p.evaluate(()=>window.v183SalvarSetorAtual()),true,'rascunho anterior à otimização');
  await p.locator('#btnOtimizarFolgas').evaluate(el=>el.click());
  await p.waitForFunction(()=>!$('btnOtimizarFolgas').disabled);
  assert.match(await p.locator('#otimizarFolgasAviso').textContent(),/redistribuídas/);
  await p.waitForFunction(()=>envios.length===5&&escalaSync.filaCount()===0);
  await p.evaluate(()=>{if(typeof inicializarSetorTeste!=='function')throw Error('Inicialização atrasada não capturada');inicializarSetorTeste();});
  const ot=await p.evaluate(()=>({antes:envios[3].p_payload.resultado.motor5x2.designadas,depois:envios[4].p_payload.resultado.motor5x2.designadas,atual:motor5x2.plano().designadas}));
  assert.notDeepEqual(ot.antes,ot.depois);assert.deepEqual(ot.depois,ot.atual);
  await p.evaluate(ids=>{
   escalaSync.registrarImportacaoFPRE('01',ids);
   $('mes').value='0';$('ano').value='2027';$('mes').dispatchEvent(new Event('change',{bubbles:true}));gerarSetoresCore();v266Horarios.confirmar();
  },ids);
  await p.waitForTimeout(250);
  assert.equal(await p.evaluate(()=>envios.length),5,'outra filial não herda o consentimento');
  // Reimportar a filial autorizada exige revalidar. Depois, a fila persistida
  // deve retomar mesmo com uma aba recarregada, usando o mesmo usuário.
  await p.evaluate(ids=>{
   escalaSync.registrarImportacaoFPRE('05',ids);
   $('modoGeracao').value='motor';$('modoGeracao').dispatchEvent(new Event('change',{bubbles:true}));
   selecaoManualDomingo={};
   $('mes').value='3';$('ano').value='2027';$('mes').dispatchEvent(new Event('change',{bubbles:true}));gerarSetoresCore();v266Horarios.confirmar();
  },ids);
  await p.waitForFunction(()=>envios.length===6&&escalaSync.filaCount()===0);
  await p.evaluate(()=>{
   offlineTeste=true;window.v431SalvarAutomatico();
  });
  await p.waitForFunction(()=>escalaSync.filaCount()===1);
  await p.reload();
  await p.waitForFunction(()=>envios.length===1&&escalaSync.filaCount()===0);
  assert.equal(await p.evaluate(()=>envios[0].p_mes),4,'fila retomada depois de recarregar');
  assert.equal(await p.evaluate(()=>envios[0].p_payload.config.filialFPRE),'05');
  await p.evaluate(()=>escalaSync.desligarAutomaticoFPRE());
  assert.equal(await p.evaluate(()=>escalaSync.autoAutorizadoFPRE(escalaSync.importacaoFPRE())),false);
  assert.deepEqual(erros,[]);
 }finally{await b.close();}
});
