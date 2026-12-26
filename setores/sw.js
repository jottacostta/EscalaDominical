// PWA: pacote estático completo por versão; rede primeiro, cache íntegro offline.
const CACHE='escala-setores-v446';
const ANTIGOS=/^escala-setores-v\d+$/;
const ASSETS=['./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png','./icon-maskable-512.png','./moavi/historico.mjs','./moavi/interface.mjs','./moavi/leitor.mjs','./moavi/otimizador.mjs','./moavi/worker.mjs','./moavi/vendor/pdf.min.mjs','./moavi/vendor/pdf.worker.min.mjs'];
const arquivos=new Set(ASSETS.map(a=>new URL(a,self.registration.scope).href));
const documento=new URL('./index.html',self.registration.scope).href;
const raiz=new URL('./',self.registration.scope).href;
const privado=valor=>/(?:^|,)\s*(?:private|no-store)(?=\s*(?:=|,|$))/i.test(valor||'');
function respostaPublica(resp,url){
  // Só arquivos estáticos da origem, sem redirecionamento para login/API.
  return resp?.status===200&&resp.ok&&!resp.redirected&&resp.type==='basic'&&resp.url===url&&
    !privado(resp.headers.get('Cache-Control'))&&!privado(resp.headers.get('Surrogate-Control'));
}
async function completo(cache){
  const respostas=await Promise.all([...arquivos].map(async url=>respostaPublica(await cache.match(url),url)));
  return respostas.every(Boolean);
}
self.addEventListener('install',e=>{
  e.waitUntil((async()=>{
    // Uma versão já íntegra nunca é sobrescrita por uma instalação falha.
    if(await caches.has(CACHE)){
      if(await completo(await caches.open(CACHE))){await self.skipWaiting();return;}
      await caches.delete(CACHE);
    }
    try{
      const respostas=await Promise.all([...arquivos].map(async url=>{
        // Não envie sessão/cookies nem aceite respostas privadas no precache.
        const resp=await fetch(url,{cache:'reload',credentials:'omit',redirect:'error'});
        if(!respostaPublica(resp,url))throw Error('Pacote estático indisponível');
        return [url,resp];
      }));
      const cache=await caches.open(CACHE);
      for(const [url,resp] of respostas)await cache.put(url,resp);
      if(!await completo(cache))throw Error('Pacote offline incompleto');
      await self.skipWaiting();
    }catch(e){
      await caches.delete(CACHE); // só a nova versão incompleta
      throw e; // instalação rejeitada: a versão ativa anterior continua funcionando
    }
  })());
});
self.addEventListener('activate',e=>{
  e.waitUntil((async()=>{
    if(!await completo(await caches.open(CACHE)))throw Error('Pacote offline incompleto');
    // CacheStorage é compartilhado na origem; nunca apagar o outro app.
    const ks=await caches.keys();
    await Promise.all(ks.filter(k=>ANTIGOS.test(k)&&k!==CACHE).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
function estatico(req){
  if(req.method!=='GET'||req.cache==='no-store'||req.headers.has('Authorization')||
     privado(req.headers.get('Cache-Control')))return null;
  const url=new URL(req.url);
  if(url.origin!==self.location.origin)return null;
  if(arquivos.has(url.href))return url.href;
  if(req.mode==='navigate'&&url.href===raiz)return documento;
  // Links de versão da interface podem carregar ?v=446-hash; só o
  // documento estático é usado offline, jamais um URL com sessão/consulta.
  if(req.mode==='navigate'&&url.searchParams.size===1&&url.searchParams.has('v')&&
     /^[a-z0-9_-]{1,80}$/i.test(url.searchParams.get('v'))){
    url.search='';
    if(url.href===raiz||url.href===documento)return documento;
  }
  return null;
}
self.addEventListener('fetch',e=>{
  const url=estatico(e.request);
  if(!url)return; // API, autenticação, arquivos de usuário e outros apps ficam fora
  e.respondWith((async()=>{
    let rede;
    try{
      rede=await fetch(e.request);
      if(rede.ok)return rede;
    }catch(_erro){/* sem conexão; usar a cópia estática já validada */}
    // Somente o pacote precacheado e sem credenciais; não gravar respostas
    // de execução, nem substituir cache bom por 401/404/503 ou dados privados.
    const cache=await caches.open(CACHE);
    const resposta=await cache.match(url);
    return respostaPublica(resposta,url)?resposta:(rede||Response.error());
  })());
});
