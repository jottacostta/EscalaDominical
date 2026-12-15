'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');

test('Setores: enviar o janeiro recuperado em outra aba, sem regenerar',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const contexto=await b.newContext({viewport:{width:390,height:844}}),p=await contexto.newPage(),erros=[];
  p.on('pageerror',e=>erros.push(e.message));
  p.setDefaultTimeout(7500);
  const base='http://escala-teste.invalid';
  await contexto.route('**/*',r=>{const u=new URL(r.request().url());return u.origin===base?r.fulfill({path:path.join(__dirname,'..',u.pathname)}):r.abort();});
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
  await p.goto(base+'/versoes_anteriores/Escala_de_Setores_V399.html');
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


  const original=await p.evaluate(()=>{
    const out={a:motor5x2.estado().auditoria?.ok,p:v147MontarProjeto().resultado.motor5x2};
    out.saved=v183SalvarSetorAtual();return out;
  });
  assert.equal(original.saved,true);
  assert.equal(original.a,true);
  const nova=await contexto.newPage();
  await nova.route('https://**',r=>r.abort());
  await nova.addInitScript(()=>{
    const user={id:'gestor-teste',is_anonymous:true};
    window.envios=[];
    window.supabase={createClient:()=>({
      auth:{getUser:async()=>({data:{user}}),getSession:async()=>({data:{session:{user}}})},
      rpc:async(nome,args)=>{
        if(nome==='estado_fpre815_setores')return {data:{status:'base-existente'}};
        if(nome==='validar_fpre815_setores')return {data:{status:'revisao-necessaria'}};
        if(nome==='salvar_pendencia_setores'){window.envios.push(args);return {data:{status:'pendente',id:'recibo-janeiro'}};}
        return {error:{message:'RPC inesperado'}};
      }
    })};
    const append=HTMLHeadElement.prototype.appendChild;
    HTMLHeadElement.prototype.appendChild=function(no){
      if(no.tagName==='SCRIPT'&&no.src.includes('/supabase-js@')){queueMicrotask(()=>no.onload?.());return no;}
      return append.call(this,no);
    };
  });
  await nova.goto(base+'/setores/index.html?v=400');
  await nova.waitForFunction(()=>!!window.ultimaEscala&&!!window.escalaSync?.importacaoFPRE());
  await nova.waitForTimeout(500);
  const restaurado=await nova.evaluate(()=>({
    exibe:!!ultimaEscala,auditoria:motor5x2.estado()?.auditoria?.ok||false,
    plano:motor5x2.plano(),guardado:v147MontarProjeto().resultado.motor5x2,
    pendente:motor5x2.estado().geracaoPendente,erro:motor5x2.estado().auditoria?.erros?.[0],
    mes:$('mes').value,ano:$('ano').value
  }));
  assert.equal(restaurado.exibe,true);
  assert.equal(restaurado.mes,'0');assert.equal(restaurado.ano,'2027');
  assert.ok(restaurado.guardado);
  assert.equal(restaurado.auditoria,true,JSON.stringify({...restaurado,plano:!!restaurado.plano,guardado:!!restaurado.guardado}));
  assert.deepEqual(restaurado.plano.designadas,original.p.designadas);
  assert.deepEqual(restaurado.plano.pessoas,original.p.pessoas);
  nova.once('dialog',d=>d.accept());
  await nova.locator('#btnHistorico').evaluate(el=>el.click());
  await nova.getByText(/Salvo na nuvem com pendência/).waitFor();
  const enviado=await nova.evaluate(()=>envios[0]);
  assert.equal(enviado.p_confirmado,true);
  assert.deepEqual(enviado.p_payload.resultado.motor5x2.designadas,original.p.designadas);
  const rejeitado=await nova.evaluate(()=>{
    const p=v147MontarProjeto(); p.resultado.motor5x2.periodo='2026-12';
    return motor5x2.restaurarValidacaoLocal(p);
  });
  assert.equal(rejeitado,false);
  assert.equal(await nova.evaluate(()=>motor5x2.plano()),null);
 }finally{await b.close();}
});
