'use strict';
// Regressões V446: duas PWAs na mesma origem, dados e respostas sintéticos.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require('playwright');

test('PWA: caches isolados, pacote offline íntegro e nenhuma resposta privada persistida',async()=>{
 const apps=['setores','encarregados'];
 const scripts=Object.fromEntries(apps.map(app=>[app,fs.readFileSync(path.join(__dirname,'..',app,'sw.js'),'utf8')]));
 const installed=Object.fromEntries(apps.map(app=>[app,scripts[app].match(/const CACHE='([^']+)'/)[1]]));
 const oldNames=[...apps.map(app=>installed[app].replace(/v(\d+)$/,(_,n)=>'v'+(Number(n)-1))),'outro-app-cache','rascunho-sintetico'];
 let falha=null;
 const servidor=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost'),app=apps.find(a=>url.pathname.startsWith('/'+a+'/'));
  res.setHeader('Cache-Control','public, max-age=300');
  if(!app){res.statusCode=404;res.end();return;}
  if(url.pathname.endsWith('/sw.js')){
   res.setHeader('Content-Type','text/javascript');
   res.setHeader('Cache-Control','no-cache');
   res.end(scripts[app]);return;
  }
  if(falha?.caminho===url.pathname){
   res.statusCode=falha.status||200;res.setHeader('Cache-Control',falha.cache||'public');
   res.end('resposta inválida sintética');return;
  }
  if(req.headers.authorization||url.pathname.endsWith('/api/historico')||url.pathname.endsWith('/auth/token')||url.searchParams.has('token')){
   res.setHeader('Cache-Control','private, no-store');
   res.end('PRIVADO SINTÉTICO');return;
  }
  if(url.pathname===`/${app}/`||url.pathname.endsWith('/index.html')){
   res.setHeader('Content-Type','text/html');
   res.end('<!doctype html><meta charset=utf-8><title>'+app+' sintético</title>');
   return;
  }
  res.setHeader('Content-Type',url.pathname.endsWith('.mjs')?'text/javascript':'application/octet-stream');
  res.end('estático '+url.pathname);
 });
 await new Promise(r=>servidor.listen(0,'127.0.0.1',r));
 const origem='http://127.0.0.1:'+servidor.address().port;
 const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 const ctx=await browser.newContext();
 try{
  const a=await ctx.newPage(),b=await ctx.newPage();
  await a.goto(origem+'/setores/');
  await a.evaluate(async names=>{
   localStorage.setItem('rascunhoAuditado','preservar');
   for(const k of names)await caches.open(k);
  },oldNames);
  const registrar=async p=>{
   await p.evaluate(()=>navigator.serviceWorker.register('./sw.js'));
   await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:10000});
  };
  await registrar(a);
  let nomes=await a.evaluate(()=>caches.keys());
  assert.ok(nomes.includes(installed.setores));
  assert.ok(!nomes.includes(oldNames[0]));
  assert.ok(oldNames.slice(1).every(k=>nomes.includes(k)),'Setores não apaga cache alheio');
  await b.goto(origem+'/encarregados/');await registrar(b);
  nomes=await b.evaluate(()=>caches.keys());
  assert.ok(nomes.includes(installed.setores)&&nomes.includes(installed.encarregados));
  assert.ok(!nomes.includes(oldNames[1]));
  assert.ok(oldNames.slice(2).every(k=>nomes.includes(k)),'Encarregados não apaga Setores/cache alheio');
  assert.equal(await b.evaluate(()=>localStorage.getItem('rascunhoAuditado')),'preservar');

  // Uma resposta privada ou uma API não entra no CacheStorage; nem query de sessão.
  const dados=await a.evaluate(async()=>{
   const reqs=['./api/historico','./auth/token','./index.html?token=sintetico','./moavi/historico.mjs'];
   const corpos=await Promise.all(reqs.map((url,i)=>fetch(url,i===3?{cache:'reload',headers:{Authorization:'Bearer ficticio'}}:{}).then(r=>r.text())));
   const urls=[];for(const k of await caches.keys())for(const r of await (await caches.open(k)).keys())urls.push(r.url);
   const estatico=await caches.match(location.origin+'/setores/moavi/historico.mjs');
   return {corpos,urls,modulo:await estatico.text()};
  });
  assert.deepEqual(dados.corpos,Array(4).fill('PRIVADO SINTÉTICO'));
  assert.ok(dados.urls.every(u=>!/[?]|\/api\/|\/auth\//.test(u)));
  assert.equal(dados.modulo,'estático /setores/moavi/historico.mjs');

  // Resposta de erro não destrói a cópia boa, nem mesmo na própria URL.
  falha={caminho:'/setores/moavi/historico.mjs',status:503};
  assert.equal(await a.evaluate(async()=>await (await fetch('./moavi/historico.mjs',{cache:'reload'})).text()),'estático /setores/moavi/historico.mjs');
  falha={caminho:'/setores/moavi/historico.mjs',cache:'private, no-store'};
  assert.equal(await a.evaluate(async()=>await (await fetch('./moavi/historico.mjs',{cache:'reload'})).text()),'resposta inválida sintética');
  assert.equal(await a.evaluate(async()=>await (await caches.match(location.origin+'/setores/moavi/historico.mjs')).text()),'estático /setores/moavi/historico.mjs');
  falha=null;
  await ctx.setOffline(true);
  await a.goto(origem+'/setores/?v=446-teste');await b.goto(origem+'/encarregados/?v=237-teste');
  assert.equal(await a.title(),'setores sintético');assert.equal(await b.title(),'encarregados sintético');
  assert.equal(await a.evaluate(async()=>await (await fetch('./moavi/historico.mjs')).text()),'estático /setores/moavi/historico.mjs');
  assert.equal(await a.evaluate(async()=>fetch('./api/historico').then(()=>false,()=>true)),true);
  assert.equal(await a.evaluate(()=>localStorage.getItem('rascunhoAuditado')),'preservar');
  await ctx.setOffline(false);

  // Atualização com asset falho não substitui versão que está funcionando.
  const atualizar=async(cacheNovo,defeito)=>{
   scripts.setores=scripts.setores.replace(/const CACHE='[^']+'/,`const CACHE='${cacheNovo}'`);
   falha=defeito;
   const estado=await a.evaluate(async()=>{
    const reg=await navigator.serviceWorker.getRegistration();
    const resultado=new Promise((resolve,reject)=>{
     const timeout=setTimeout(()=>reject(Error('Atualização não terminou')),10000);
     reg.addEventListener('updatefound',()=>{
      const sw=reg.installing;
      const mudar=()=>{if(['redundant','activated'].includes(sw.state)){clearTimeout(timeout);resolve(sw.state);}};
      sw.addEventListener('statechange',mudar);mudar();
     },{once:true});
    });
    await reg.update();
    return resultado;
   });
   assert.equal(estado,'redundant');
   const keys=await a.evaluate(()=>caches.keys());
   assert.ok(keys.includes(installed.setores)&&keys.includes(installed.encarregados));
   assert.ok(!keys.includes(cacheNovo),'cache incompleto descartado');
   falha=null;
  };
  await atualizar('escala-setores-v9998',{caminho:'/setores/moavi/historico.mjs',status:503});
  await atualizar('escala-setores-v9999',{caminho:'/setores/moavi/historico.mjs',cache:'private, no-store'});
  await ctx.setOffline(true);
  await a.goto(origem+'/setores/?v=446-depois');assert.equal(await a.title(),'setores sintético');
  assert.equal(await a.evaluate(async()=>await (await fetch('./moavi/historico.mjs')).text()),'estático /setores/moavi/historico.mjs');
 }finally{await browser.close();await new Promise(r=>servidor.close(r));}
});
