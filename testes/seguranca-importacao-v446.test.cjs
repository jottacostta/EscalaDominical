'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const zlib=require('node:zlib');
const app=pathToFileURL(path.join(__dirname,'../setores/index.html')).href;
async function comPagina(fn){
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{const p=await b.newPage();await p.route('https://**',r=>r.abort());await p.goto(app);
  return await fn(p);
 }finally{await b.close();}
}
test('Histórico de férias conserva texto literal e somente períodos válidos',()=>comPagina(async p=>{
 await p.waitForFunction(()=>window.v347Ferias&&document.getElementById('v347Lista'));
 const estado=await p.evaluate(()=>{
  document.getElementById('ano').value='2027';
  window.feriasProgramadas=[];
  const nome='Pessoa Fictícia <b>Texto literal</b> & "Nome"';
  v347Ferias.mesclar([
   {nome,inicio:'2027-01-01',fim:'2027-01-30'},
   {nome:'Fictício inválido',inicio:'2027-02-30',fim:'2027-03-10'},
   {nome:'Fictício invertido',inicio:'2027-05-03',fim:'2027-05-01'},
   {nome:'Fictício identificado',matricula:'111',setor:'Padaria',inicio:'2027-06-01',fim:'2027-06-30'}
  ]);
  const cont=document.getElementById('v347Lista');
  return {literal:cont.textContent.includes(nome),elementos:cont.querySelectorAll('b b').length,lista:JSON.parse(localStorage.getItem('setores.v347Ferias'))};
 });
 assert.equal(estado.literal,true);
 assert.equal(estado.elementos,0);
 assert.equal(estado.lista.length,2);
 assert.equal(estado.lista[1].setor,'Padaria');
 await p.reload();
 assert.equal(await p.evaluate(()=>window.feriasProgramadas.length),2);
}));
function zipFixture(files){
 let off=0;const local=[],central=[];
 for(const [nome,xml] of Object.entries(files)){
  const name=Buffer.from(nome),raw=Buffer.from(xml),comp=zlib.deflateRawSync(raw);
  let crc=0xffffffff;for(const byte of raw){crc^=byte;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}crc=(crc^0xffffffff)>>>0;
  const l=Buffer.alloc(30),c=Buffer.alloc(46);
  l.writeUInt32LE(0x04034b50,0);l.writeUInt16LE(20,4);l.writeUInt16LE(8,8);l.writeUInt32LE(crc,14);l.writeUInt32LE(comp.length,18);l.writeUInt32LE(raw.length,22);l.writeUInt16LE(name.length,26);
  c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(8,10);c.writeUInt32LE(crc,16);c.writeUInt32LE(comp.length,20);c.writeUInt32LE(raw.length,24);c.writeUInt16LE(name.length,28);c.writeUInt32LE(off,42);
  local.push(l,name,comp);central.push(c,name);off+=l.length+name.length+comp.length;
 }
 const dir=Buffer.concat(central),end=Buffer.alloc(22);
 end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(Object.keys(files).length,8);end.writeUInt16LE(Object.keys(files).length,10);end.writeUInt32LE(dir.length,12);end.writeUInt32LE(off,16);
 return Buffer.concat([...local,dir,end]);
}
test('Leitor XLSX aceita planilha compactada fictícia e rejeita arquivo maior antes de ler',()=>comPagina(async p=>{
 const zip=zipFixture({
  'xl/workbook.xml':'<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="RH" r:id="rId1"/></sheets></workbook>',
  'xl/_rels/workbook.xml.rels':'<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>',
  'xl/worksheets/sheet1.xml':'<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>FPRE815.COL - 02/12/2026 - 09:41:51</t></is></c><c r="B1" t="inlineStr"><is><t>Pessoa Fictícia &amp; Cia</t></is></c></row></sheetData></worksheet>'
 });
 const result=await p.evaluate(async bytes=>{
  const ler=window.v152ImportarERP.lerPlanilha;
  const rows=await ler(new File([Uint8Array.from(bytes)],'ficticio.xlsx'));
  let leu=false,erro='';
  try{await ler({size:26*1024*1024,arrayBuffer(){leu=true;return new ArrayBuffer(0);}});}catch(e){erro=e.message;}
  return {rows,leu,erro};
 },[...zip]);
 assert.equal(result.rows[0].B,'Pessoa Fictícia & Cia');
 assert.equal(result.leu,false);
 assert.match(result.erro,/25 MB/);
}));
test('Leitor PDF limita tamanho da página antes de criar canvas',async()=>{
 const {lerMoavi}=await import('../setores/moavi/leitor.mjs');
 let liberou=false,criou=false,leu=false;
 const pdfjs={getDocument(){return {promise:Promise.resolve({numPages:1,async getPage(){return {getViewport:({scale})=>({width:4000*scale,height:4000*scale}),getTextContent(){leu=true;return {items:[]}}}}}),destroy:async()=>{liberou=true;}};}};
 await assert.rejects(lerMoavi(new Uint8Array([0]),pdfjs,()=>{criou=true;}),/tamanho de página/);
 assert.deepEqual({liberou,criou,leu},{liberou:true,criou:false,leu:false});
});
test('V451: leitor Moavi desabilita avaliação e scripting do PDF',async()=>{
 const {lerMoavi}=await import('../setores/moavi/leitor.mjs');
 let opcoes,encerrou=false;
 const pdfjs={getDocument(input){opcoes=input;return {promise:Promise.resolve({numPages:0}),destroy:async()=>{encerrou=true}};}};
 await assert.rejects(lerMoavi(new Uint8Array([0]),pdfjs,()=>{}),/muitas páginas/);
 assert.equal(opcoes.isEvalSupported,false);
 assert.equal(opcoes.enableScripting,false);
 assert.equal(encerrou,true);
});
test('Leitor PDF respeita limite de páginas do lote',async()=>{
 const {lerMoavi}=await import('../setores/moavi/leitor.mjs');
 let encerrou=false;
 const pdfjs={getDocument(){return {promise:Promise.resolve({numPages:8}),destroy:async()=>{encerrou=true}};}};
 await assert.rejects(lerMoavi(new Uint8Array([0]),pdfjs,()=>{}, {maxPaginas:7}),/muitas páginas/);
 assert.equal(encerrou,true);
});
test('Um histórico Moavi de estrutura incompleta não substitui a escala aberta',()=>comPagina(async p=>{
 const result=await p.evaluate(()=>{
  const antes=document.getElementById('mes').value;
  const projeto=v147MontarProjeto();
  projeto.config.mes=String((Number(antes)+1)%12);
  projeto.resultado.estadoFinalMes={moavi:{schema:1,mes:'2027-02',datas:['2027-02-30']}};
  let erro='';
  try{v147RestaurarProjeto(projeto);}catch(e){erro=e.message;}
  return {antes,depois:document.getElementById('mes').value,erro};
 });
 assert.equal(result.depois,result.antes);
 assert.match(result.erro,/histórico da Moavi/);
}));

test('Relatório anual lê histórico válido, rejeita estrutura ruim e exporta CSV literal',()=>comPagina(async p=>{
 const historico={schema:'guanabara-escala-project',system:'SETORES',config:{ano:'2027',mes:'0',setor:'Padaria'},equipe:{atual:[{nome:' =1+2',matricula:'@0001',cargo:'-Teste'}]},resultado:{trabalhoDomingo:{'2027-01-03':[0]},trabalhoFeriado:{}}};
 await p.evaluate(()=>{window.avisosV448=[];window.showToast=m=>avisosV448.push(m);window.v217RelatorioAno();});
 const arq=p.locator('#v217RelArq');
 await arq.setInputFiles([{name:'valido.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(historico))},{name:'invalido.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...historico,config:{...historico.config,mes:1},equipe:{atual:[null]}}))}]);
 await p.waitForFunction(()=>window.avisosV448.some(m=>m.includes('1 histórico(s) juntado(s)')&&m.includes('1 arquivo(s)')));
 const dados=await p.evaluate(async()=>{
   const captura=URL.createObjectURL; let csv='';
   URL.createObjectURL=b=>{b.text().then(t=>csv=t);return captura.call(URL,b);};
   document.getElementById('v217RelCsv').click();
   await new Promise(r=>setTimeout(r,100));
   URL.createObjectURL=captura;
   return csv;
 });
 assert.match(dados,/'@0001;' =1\+2;'-Teste;/);
 // O listener também encerra lote enorme antes de chamar text().
 const limite=await p.evaluate(()=>{
   const input=document.getElementById('v217RelArq');let leu=0;
   Object.defineProperty(input,'files',{value:[{size:26*1024*1024,text(){leu++;return Promise.resolve('{}');}}]});
   input.dispatchEvent(new Event('change',{bubbles:true}));
   return {leu,aviso:window.avisosV448.at(-1)};
 });
 assert.equal(limite.leu,0);assert.match(limite.aviso,/limite de leitura/);
}));

test('Sair da nuvem offline elimina sessão local e impede refresh tardio sem apagar rascunho',()=>comPagina(async p=>{
 const antes=await p.evaluate(async()=>{
   const key='escala-setores-codigo-auth';localStorage.setItem(key,'token-ficticio');localStorage.setItem('rascunho-v448','preservar');
   let parou=0;const append=document.head.appendChild;
   const usuario={id:'ficticio',is_anonymous:true};
   window.supabase={createClient:(url,api,op)=>{window.storageV448=op.auth.storage;return {auth:{getSession:async()=>({data:{session:{user:usuario,access_token:'token'}}}),getUser:async()=>({data:{user:usuario}}),stopAutoRefresh:()=>{parou++;}},rpc:async()=>({data:{status:'base-existente'}})};}};
   document.head.appendChild=function(no){if(no.tagName==='SCRIPT'&&no.src.includes('/supabase-js@')){window.integridadeV448=[no.integrity,no.crossOrigin];queueMicrotask(()=>no.onload?.());return no;}return append.call(this,no);};
   escalaSync.registrarImportacaoFPRE('05',['111']);await escalaSync.estadoFPRE('05');
   escalaSync.usarFilialFPRE({status:'valido',loja:'loja-ficticia',filial:'05',usuario:'ficticio'});
   escalaSync.ligarAutomaticoFPRE(escalaSync.importacaoFPRE());
   escalaSync.abrir();Object.defineProperty(navigator,'onLine',{configurable:true,value:false});
   document.getElementById('syncSair').click();
   window.storageV448.setItem(key,'refresh-tardio');
   Object.defineProperty(navigator,'onLine',{configurable:true,value:true});
   window.dispatchEvent(new Event('online'));
   return {integridade:window.integridadeV448,parou,token:localStorage.getItem(key),rascunho:localStorage.getItem('rascunho-v448'),local:escalaSync.filialLocalFPRE(),nuvem:escalaSync.filialFPRE(),auto:escalaSync.autoAutorizadoFPRE(escalaSync.importacaoFPRE()),gabriel:await escalaSync.tokenGabriel()};
 });
 assert.match(antes.integridade[0],/^sha384-[A-Za-z0-9+/]{64}$/);assert.equal(antes.integridade[1],'anonymous');
 assert.deepEqual({...antes,integridade:undefined},{integridade:undefined,parou:1,token:null,rascunho:'preservar',local:'05',nuvem:null,auto:false,gabriel:null});
}));

test('Logout com quota cheia em duas abas bloqueia refresh e RPC tardios, admite novo login',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
 const ctx=await b.newContext(),a=await ctx.newPage(),p=await ctx.newPage(),atrasada=await ctx.newPage();
 await ctx.route('https://**',r=>r.abort());
 // Sem BroadcastChannel para provar a proteção da chave removida + evento
 // storage mesmo quando a gravação da marca não pode ser feita.
 await ctx.addInitScript(()=>{Object.defineProperty(window,'BroadcastChannel',{value:undefined,configurable:true});});
 // Simula terceira aba suspensa: o evento de remoção ainda não chegou ao app.
 await atrasada.addInitScript(()=>window.addEventListener('storage',e=>{if(e.key==='escala-setores-codigo-auth')e.stopImmediatePropagation();},true));
 await Promise.all([a.goto(app),p.goto(app),atrasada.goto(app)]);
 const key='escala-setores-codigo-auth';
 await a.evaluate(k=>{localStorage.setItem(k,'token-antigo');localStorage.setItem('rascunho-v448','preservado');},key);
 async function montar(pg){
  await pg.evaluate(async k=>{
   const append=document.head.appendChild,usuario={id:'ficticio',is_anonymous:true};
   window.parouV448=0;window.rpcV448=[];window.pendAuthV448=[];window.atrasarV448=false;
   window.supabase={createClient:(u,api,op)=>{
    const storage=op.auth.storage;window.storageV448=storage;
    const sessao=()=>storage.getItem(k)?{user:usuario,access_token:'token-retardado'}:null;
    const atraso=(data)=>window.atrasarV448?new Promise(r=>window.pendAuthV448.push(()=>r({data}))):Promise.resolve({data});
    return {auth:{getSession:()=>atraso({session:sessao()}),getUser:()=>atraso({user:sessao()?.user||null}),
      signInAnonymously:async()=>{storage.setItem(k,'token-novo');return {data:{session:sessao()}};},
      stopAutoRefresh:()=>{window.parouV448++;}},
      rpc:async n=>{window.rpcV448.push(n);return {data:n==='gerar_codigo_setores'?{status:'valido',codigo:'1'.repeat(32)}:{status:'base-existente'}};}};
   }};
   document.head.appendChild=function(no){if(no.tagName==='SCRIPT'&&no.src.includes('/supabase-js@')){queueMicrotask(()=>no.onload?.());return no;}return append.call(this,no);};
   escalaSync.registrarImportacaoFPRE('05',['111']);await escalaSync.estadoFPRE('05');
   escalaSync.usarFilialFPRE({status:'valido',loja:'loja-ficticia',filial:'05',usuario:'ficticio'});
   escalaSync.ligarAutomaticoFPRE(escalaSync.importacaoFPRE());escalaSync.abrir();
   window.rpcV448=[];
  },key);
 }
 await montar(a);await montar(p);await montar(atrasada);
 await p.evaluate(()=>{
   window.atrasarV448=true;
   window.testesAtrasados=[escalaSync.tokenGabriel(),escalaSync.estadoFPRE('05'),escalaSync.iniciarFPRE('05',['111']),escalaSync.validarFPRE('05',['111']),
    escalaSync.gerarCodigoFilial('05','123456'),escalaSync.resgatarCodigo('05','1'.repeat(32))];
 });
 await p.waitForFunction(()=>window.pendAuthV448.length===6);
 await a.evaluate(k=>{
   const gravar=Storage.prototype.setItem;
   Storage.prototype.setItem=function(chave,valor){if(chave===k+'.logout')throw new DOMException('QuotaExceeded','QuotaExceededError');return gravar.call(this,chave,valor);};
   Object.defineProperty(navigator,'onLine',{configurable:true,value:false});document.getElementById('syncSair').click();
 },key);
 const semEvento=await atrasada.evaluate(k=>{window.storageV448.setItem(k,'refresh-sem-evento');return {token:localStorage.getItem(k),parou:window.parouV448};},key);
 assert.deepEqual(semEvento,{token:null,parou:0});
 await p.waitForFunction(()=>window.parouV448>0);
 const resultado=await p.evaluate(async k=>{
   const antigo=window.storageV448;
   antigo.setItem(k,'refresh-atrasado');
   window.atrasarV448=false;window.pendAuthV448.forEach(r=>r());
   const atrasados=await Promise.all(window.testesAtrasados);
   const antes={token:localStorage.getItem(k),rascunho:localStorage.getItem('rascunho-v448'),nuvem:escalaSync.filialFPRE(),chamadas:window.rpcV448.slice(),atrasados};
   const novo=await escalaSync.gerarCodigoFilial('05','123456');
   antigo.setItem(k,'refresh-apos-novo-login');
   return {...antes,novo:novo.status,tokenNovo:localStorage.getItem(k)};
 },key);
 assert.equal(resultado.token,null);assert.equal(resultado.rascunho,'preservado');assert.equal(resultado.nuvem,null);
 assert.deepEqual(resultado.chamadas,[]);assert.equal(resultado.atrasados[0],null);
 assert.ok(resultado.atrasados.slice(1).every(x=>['indisponivel','sem-autorizacao'].includes(x.status)));
 assert.equal(resultado.novo,'valido');assert.equal(resultado.tokenNovo,'token-novo');
 }finally{await b.close();}
});
