'use strict';
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {randomBytes,randomInt}=require('node:crypto');

const rota='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@*/**';
const PIN=String(randomInt(100000,1000000)), CODIGO=randomBytes(16).toString('hex');
function clienteFicticio(){
  const user={id:'usuario-ficticio',is_anonymous:true};
  const estado=window.__testeCodigo={sessao:false,autorizado:false,chamadas:[],resposta:'valido'};
  window.supabase={createClient:()=>({
    auth:{
      getSession:async()=>({data:{session:estado.sessao?{user}:null}}),
      signInAnonymously:async()=>{estado.sessao=true;return {data:{session:{user}}};},
      getUser:async()=>({data:{user:estado.sessao?user:null}})
    },
    rpc:async(nome,p)=>{
      estado.chamadas.push(nome);
      if(nome==='gerar_codigo_setores'){
        if(p.p_filial!=='5'||!/^\d{6}$/.test(p.p_pin))return {data:{status:'filial-invalida'}};
        return {data:{status:estado.resposta,codigo:estado.codigo,expira_em:new Date(Date.now()+3600000).toISOString()}};
      }
      if(nome==='resgatar_codigo_setores'){
        if(p.p_escopo!=='5'||p.p_codigo!==estado.codigo||estado.autorizado)return {data:{status:'codigo-invalido'}};
        estado.autorizado=true;return {data:{status:'valido'}};
      }
      if(nome==='estado_fpre815_setores')return {data:{status:estado.autorizado?'base-existente':'sem-autorizacao'}};
      if(nome==='validar_fpre815_setores')return {data:{status:'valido',loja_id:'05-ficticia'}};
      return {error:{message:'Operação inesperada no teste'}};
    }
  })};
}
async function instalar(p){
  await p.route('https://*.supabase.co/**',route=>route.abort());
  await p.route(rota,route=>route.abort());
  await p.addInitScript(fonte=>{
    const original=Node.prototype.appendChild;
    Node.prototype.appendChild=function(no){
      if(no.tagName==='SCRIPT'&&no.src.includes('/supabase-js@')){
        (0,eval)(fonte);queueMicrotask(()=>no.onload?.());return no;
      }return original.call(this,no);
    };
  },'('+clienteFicticio.toString()+')()');
}
async function testarGabrielCodigo(browser,app){
  const ctx=await browser.newContext({viewport:{width:390,height:844}}),p=await ctx.newPage();
  const erros=[],consoleMsgs=[];
  p.on('pageerror',e=>erros.push(e.message));
  p.on('console',e=>consoleMsgs.push(e.text()));
  try{
    await instalar(p);
    await p.goto(pathToFileURL(app).href);
    await p.evaluate(()=>document.getElementById('comeceFechar')?.click());
    await p.waitForFunction(()=>document.querySelector('[data-aba=chat]'));
    await p.evaluate(()=>window.v265Chat.abrirChat());
    const txt=p.locator('#v265Txt');
    async function dizer(t){await txt.fill(t);await txt.press('Enter');}
    const avisoPin='Não digite o PIN aqui na conversa. Use a janela do código da filial.';
    async function conferirOculto(segredo){
      await dizer(segredo);
      await p.getByText(avisoPin,{exact:true}).last().waitFor();
      assert.equal(await p.locator('#v375Janela').count(),0);
      assert.equal(await txt.inputValue(),'');
      assert.equal(await p.evaluate(t=>document.body.textContent.includes(t),segredo.trim()),false);
    }
    await conferirOculto(' '+PIN+' ');
    await dizer('Gere o código');
    await p.getByText('Para qual filial? Digite só o número da filial.',{exact:true}).waitFor();
    await conferirOculto(PIN+'9');
    await dizer('05');
    const dialog=p.getByRole('dialog',{name:/código da filial 05/i}),pin=dialog.getByLabel('PIN da filial');
    await dialog.waitFor();
    assert.equal(await pin.getAttribute('type'),'password');
    assert.equal(await pin.getAttribute('inputmode'),'numeric');
    assert.equal(await pin.getAttribute('minlength'),'6');
    assert.equal(await pin.getAttribute('maxlength'),'6');
    assert.deepEqual(await p.evaluate(async()=>Promise.all(['12345','1234567','12345a'].map(async v=>(await window.escalaSync.gerarCodigoFilial('05',v)).status))),['pin-invalido','pin-invalido','pin-invalido']);
    assert.equal(await p.evaluate(()=>!!window.__testeCodigo),false,'PIN fora do formato não chama o servidor');
    await pin.fill(PIN);
    await dialog.getByRole('button',{name:'Cancelar'}).click();
    assert.equal(await p.locator('#v375Pin').count(),0);
    await dizer('gere o código da filial 05');
    await pin.fill(PIN);
    await dialog.getByRole('button',{name:/Gerar código/}).click();
    // Na primeira chamada ainda não há código configurado no servidor fictício.
    await p.waitForFunction(()=>window.__testeCodigo?.chamadas.includes('gerar_codigo_setores'));
    const casos={
      'pin-invalido':'PIN errado. Confira e tente de novo.',
      aguarde:'Muitas tentativas erradas. Espere 15 minutos ou peça o código ao administrador pelo Validade.',
      'sem-pin':'Esta filial ainda não tem PIN.',
      'filial-invalida':'Não encontrei essa filial.'
    };
    for(const [estado,aviso] of Object.entries(casos)){
      await p.evaluate(estado=>{window.__testeCodigo.resposta=estado;},estado);
      await pin.fill(PIN);await dialog.getByRole('button',{name:/Gerar código/}).click();
      await dialog.getByText(aviso,{exact:/\.$/.test(aviso)&&estado!=='sem-pin'&&estado!=='filial-invalida'}).waitFor();
      assert.equal(await pin.inputValue(),'');
    }
    await p.evaluate(c=>{window.__testeCodigo.resposta='valido';window.__testeCodigo.codigo=c;},CODIGO);
    await pin.fill(PIN);await dialog.getByRole('button',{name:/Gerar código/}).click();
    await dialog.getByText('Este código vale por 1 hora e só pode ser usado uma vez.',{exact:true}).waitFor();
    await dialog.getByRole('button',{name:/Copiar/}).waitFor();
    assert.ok(await dialog.locator('#v375Codigo').evaluate((e,c)=>e.textContent===c,CODIGO));
    assert.match(await dialog.locator('#v375Vence').textContent(),/Vence às \d\d:\d\d/);
    await dialog.getByRole('button',{name:/Usar neste aparelho agora/}).click();
    await dialog.getByText(/Código usado neste aparelho/).waitFor();
    await dialog.getByRole('button',{name:'Fechar',exact:true}).click();
    await p.evaluate(()=>window.escalaSync.registrarImportacaoFPRE('05',['000505']));
    assert.equal(await p.evaluate(()=>window.escalaSync.liberarSalvamentoFPRE(window.escalaSync.importacaoFPRE())),true);
    assert.equal(await p.evaluate(()=>window.escalaSync.filialFPRE()),'05');
    assert.equal(await p.locator('#syncCodigo').count(),0);
    await dizer('Novo código');
    await dialog.waitFor();await p.keyboard.press('Escape');
    assert.equal(await p.locator('#v375Janela').count(),0);
    const semSegredos=await p.evaluate(([pin,codigo])=>{
      const textos=[document.body.textContent,document.getElementById('v265Msgs').textContent,
        JSON.stringify({...localStorage}),JSON.stringify({...sessionStorage})];
      return textos.map(t=>({pin:t.includes(pin),codigo:t.includes(codigo)}));
    },[PIN,CODIGO]);
    assert.deepEqual(semSegredos,Array.from({length:4},()=>({pin:false,codigo:false})),'segredos não saem da janela');
    assert.equal(consoleMsgs.some(msg=>msg.includes(PIN)||msg.includes(CODIGO)),false);
    assert.deepEqual(erros,[]);
  }finally{await ctx.close();}
  // Outro aparelho, sem sessão: cancelar mantém tudo local, e informar o código libera a validação.
  const novo=await browser.newPage();
  try{
    await instalar(novo);
    await novo.goto(pathToFileURL(app).href);
    const iniciar=()=>novo.evaluate(()=>{const s=window.escalaSync;window.__liberacao=s.liberarSalvamentoFPRE(s.importacaoFPRE());});
    await novo.evaluate(()=>window.escalaSync.registrarImportacaoFPRE('05',['000505']));
    await iniciar();
    const campo=novo.locator('#syncCodigo');
    await campo.waitFor();
    await novo.getByRole('button',{name:'Só neste aparelho',exact:true}).click();
    assert.equal(await novo.evaluate(()=>window.__liberacao),false);
    assert.deepEqual(await novo.evaluate(()=>window.__testeCodigo.chamadas),[]);
    assert.equal(await novo.evaluate(()=>window.escalaSync.filaCount()),0);
    await novo.evaluate(c=>{window.__testeCodigo.codigo=c;},CODIGO);
    await iniciar();
    await campo.fill(CODIGO);
    await novo.getByRole('button',{name:'🔑 Usar código',exact:true}).click();
    assert.equal(await novo.evaluate(()=>window.__liberacao),true);
    await campo.waitFor({state:'hidden'});
    assert.deepEqual(await novo.evaluate(()=>window.__testeCodigo.chamadas),['resgatar_codigo_setores','estado_fpre815_setores','validar_fpre815_setores']);
    assert.equal(await novo.evaluate(()=>window.escalaSync.filialFPRE()),'05');
  }finally{await novo.close();}
}
module.exports={instalar,testarGabrielCodigo};
