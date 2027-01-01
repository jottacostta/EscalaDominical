// PWA: assets vinculados ao pacote pelo SHA-256; não misturamos versões em uma aba.
const CACHE='escala-setores-v452-ff57c9e602121630';
const ANTIGOS=/^escala-setores-v\d+(?:-[a-f0-9]{16})?$/;
const ASSETS=["./index.html","./manifest.webmanifest","./icon-192.png","./icon-512.png","./icon-maskable-512.png","./jcsolutions-logo-transparent.png","./moavi/historico.mjs","./moavi/interface.mjs","./moavi/leitor.mjs","./moavi/otimizador.mjs","./moavi/worker.mjs","./moavi/vendor/pdf.min.mjs","./moavi/vendor/pdf.worker.min.mjs"];
// Gerado por ferramentas/gerar-integridade-setores.cjs; não inclui o próprio SW.
const HASHES={"./index.html":"8542800142b24b90a0fc75cc2e7f30aeb56ff4a75eba4aa27c4d32b98c0b8d61","./manifest.webmanifest":"f54de0a1b3885d982b33e702241a866a7750c888fd050c4c2098fa9e8339c4f5","./icon-192.png":"b26ce8d892ceabdcd042d2806d3644e2926034e3c5c736051b17c68f6d839c27","./icon-512.png":"b81d6017d44ccde8209fe0c442c2c08fca68cc3e6f6ee5e0d9e12ddf35278373","./icon-maskable-512.png":"52b5524c40be1a15f93a87b2965d40410e09cef3141b9e916d9bbc45932d540f","./jcsolutions-logo-transparent.png":"d841f29a8fb933d9680c383f487c6e862822953ce55f735467e34071ef142ae4","./moavi/historico.mjs":"afbcf664829d35389c4feb867fbcdc3c51e87763b1046ebbdd6e48a06dc9411d","./moavi/interface.mjs":"b7bc798746ed4affe7cac1b63e3c34045eb1b4ed5a438ba7e05b227db0d55757","./moavi/leitor.mjs":"c04d95b9985e2ca2458975146c8b4d48b12036bca3791e6bb4d58150c2825a00","./moavi/otimizador.mjs":"0b7e7d8dc01fd89d1118e42033bf81a653c67262ecc1e8713f5274a13bb3c89b","./moavi/worker.mjs":"de0b7be20682bf649a65196569e51f4d6ad7ac573ca336c813b9c82ca9018edd","./moavi/vendor/pdf.min.mjs":"9fab0c910bf1484835c5c2aeb68f7eb3dfce7f9eb435a004526c5af86d70890c","./moavi/vendor/pdf.worker.min.mjs":"bc0d1b88ea0b66196b1d36a58ac243c6d92adfe725624e2a9fdd381bdf8ef434"};
const arquivos=new Map(ASSETS.map(a=>[new URL(a,self.registration.scope).href,HASHES[a]]));
const documento=new URL('./index.html',self.registration.scope).href;
const raiz=new URL('./',self.registration.scope).href;
const privado=valor=>/(?:^|,)\s*(?:private|no-store)(?=\s*(?:=|,|$))/i.test(valor||'');
function respostaPublica(resp,url){
  // Só arquivos estáticos da origem, sem redirecionamento para login/API.
  return resp?.status===200&&resp.ok&&!resp.redirected&&resp.type==='basic'&&resp.url===url&&
    !privado(resp.headers.get('Cache-Control'))&&!privado(resp.headers.get('Surrogate-Control'));
}
function tipoCorreto(resp,url){
  const mime=(resp.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase();
  return url.endsWith('.html')?mime==='text/html':
    url.endsWith('.mjs')?['text/javascript','application/javascript','application/ecmascript','text/ecmascript'].includes(mime):
    url.endsWith('.png')?mime==='image/png':
    url.endsWith('.webmanifest')?['application/manifest+json','application/json'].includes(mime):false;
}
async function integra(resp,url){
  if(!respostaPublica(resp,url)||!arquivos.get(url)||!tipoCorreto(resp,url))return false;
  try{
    const hash=await crypto.subtle.digest('SHA-256',await resp.clone().arrayBuffer());
    const hex=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
    return hex===arquivos.get(url);
  }catch(_erro){return false;}
}
async function completo(cache){
  const respostas=await Promise.all([...arquivos.keys()].map(async url=>integra(await cache.match(url),url)));
  return respostas.every(Boolean);
}
self.addEventListener('install',e=>{
  e.waitUntil((async()=>{
    // Uma versão já íntegra nunca é sobrescrita por uma instalação falha.
    const existia=await caches.has(CACHE);
    if(existia&&await completo(await caches.open(CACHE)))return;
    try{
      const respostas=await Promise.all([...arquivos.keys()].map(async url=>{
        // Não envie sessão/cookies nem aceite respostas privadas no precache.
        const resp=await fetch(url,{cache:'reload',credentials:'omit',redirect:'error'});
        if(!await integra(resp,url))throw Error('Pacote estático indisponível ou alterado');
        return [url,resp];
      }));
      const cache=await caches.open(CACHE);
      for(const [url,resp] of respostas)await cache.put(url,resp);
      if(!await completo(cache))throw Error('Pacote offline incompleto');
      // Não faça skipWaiting: uma aba antiga deve manter seu próprio conjunto de assets.
    }catch(e){
      if(!existia)await caches.delete(CACHE); // só a nova versão incompleta; nunca apagar pacote anterior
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
    // Não faça claim de páginas abertas com HTML de outra geração (primeira visita
    // é carregada pela rede; nova navegação fica sob controle deste worker).
  })());
});
function estatico(req){
  if(req.method!=='GET'||req.cache==='no-store'||req.headers.has('Authorization')||
     privado(req.headers.get('Cache-Control')))return null;
  const url=new URL(req.url);
  if(url.origin!==self.location.origin)return null;
  if(arquivos.has(url.href))return url.href;
  if(req.mode==='navigate'&&url.href===raiz)return documento;
  // Links de versão da interface podem carregar ?v=447-hash; só o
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
    const cache=await caches.open(CACHE);
    const resposta=await cache.match(url);
    if(await integra(resposta,url))return resposta;
    // Não devolva bytes de outra geração, nem quando a rede responde HTTP 200.
    // Repare somente um asset idêntico ao manifesto e de origem pública.
    try{
      const rede=await fetch(url,{cache:'reload',credentials:'omit',redirect:'error'});
      if(await integra(rede,url)){await cache.put(url,rede.clone());return rede;}
    }catch(_erro){/* sem conexão */ }
    return Response.error();
  })());
});
