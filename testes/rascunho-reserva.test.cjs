'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {chromium}=require('playwright');

test('Setores protege o rascunho usando a reserva e recupera via IndexedDB se a quota continuar cheia',async()=>{
  const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const ctx=await browser.newContext();
    await ctx.route('https://**',route=>route.abort());
    // Origem HTTPS fictícia: o IndexedDB de file:// não é compartilhado de forma confiável entre abas.
    const pagina='https://escala-reserva.example/setores/';
    const html=fs.readFileSync(path.join(__dirname,'../setores/index.html'),'utf-8');
    await ctx.route(pagina,route=>route.fulfill({contentType:'text/html; charset=utf-8',body:html}));
    const p=await ctx.newPage();
    await p.goto(pagina);
    await p.locator('#comeceFechar:visible').click({timeout:1600}).catch(()=>{});
    await p.locator('[data-home-setor="Padaria"]').evaluate(el=>el.click());
    await p.locator('.is-abrir:visible').first().evaluate(el=>el.click());
    const equipeTeste=['Matricula;Nome;Horario;Cargo;Turno;Setor;Subsetor;Folga;Situação;StatusERP;SituaçãoDetalhe;DataAdmissão;AptidaoDomingo;SetorEmprestimo;SegundaFolgaFixa',
      ...Array.from({length:14},(_,i)=>[501+i,'Fictício '+i,i%2?'06:00-14:20':'14:00-22:20','Padeiro',i%2?'Abertura':'Fechamento','Padaria','','','A','','','','1','',''].join(';'))].join('\n');
    await p.locator('#arquivoTxt').setInputFiles({name:'Equipe_Padaria.txt',mimeType:'text/plain',buffer:Buffer.from(equipeTeste)});
    const chave='escalaSetores.v147.rascunho',reserva='escalaSetores.v405.reservaRascunho';
    await p.waitForFunction(k=>localStorage.getItem(k)?.length>0,chave);
    assert.ok(await p.evaluate(k=>localStorage.getItem(k)?.length,reserva));
    const topo=await p.evaluate(({chave,reserva})=>{
      const antigo=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(this===localStorage&&k===chave&&(window.cotaPersistente||localStorage.getItem(reserva)))
          throw new DOMException('Quota simulada','QuotaExceededError');
        return antigo.call(this,k,v);
      };
      localStorage.setItem('escala.nao-tocar','intacto');
      $('ano').value='2027';$('mes').value='0';gerarSetoresCore();v266Horarios.confirmar();
      document.dispatchEvent(new Event('input',{bubbles:true}));
      return motor5x2.plano()?.auditoria?.ok;
    },{chave,reserva});
    assert.equal(topo,true);
    await p.waitForFunction(k=>JSON.parse(localStorage.getItem(k)||'null')?.d?.proj?.resultado?.ultimaEscala?.ano===2027,chave);
    await p.evaluate(()=>{
      window.cotaPersistente=true;
      equipe[0].nome='RASCUNHO ATUAL PROTEGIDO';
      document.dispatchEvent(new Event('input',{bubbles:true}));
    });
    await p.waitForFunction(()=>new Promise(resolve=>{
      const req=indexedDB.open('escalaSetores.reservaRascunho',1);
      req.onerror=()=>resolve(false);
      req.onsuccess=()=>{
        const result=req.result.transaction('rascunhos').objectStore('rascunhos').get('escalaSetores.v147.rascunho');
        result.onerror=()=>resolve(false);
        result.onsuccess=()=>resolve(result.result?.d?.proj?.equipe?.atual?.some(p=>p.nome==='RASCUNHO ATUAL PROTEGIDO')||false);
      };
    }));
    assert.equal(await p.evaluate(()=>localStorage.getItem('escala.nao-tocar')),'intacto');
    assert.equal(await p.locator('.toast-danger').filter({hasText:/não guardou o rascunho|protegido nesta aba/}).count(),0);
    const outra=await ctx.newPage();
    outra.on('dialog',dialog=>dialog.accept());
    await outra.goto(pagina);
    const retomar=outra.getByRole('button',{name:'Retomar rascunho'});
    await retomar.waitFor({state:'visible',timeout:10000});
    await p.close();
    await retomar.evaluate(el=>el.click());
    assert.equal(await outra.evaluate(()=>equipe[0]?.nome),'RASCUNHO ATUAL PROTEGIDO');
    assert.equal(await outra.evaluate(()=>[ultimaEscala?.mes,ultimaEscala?.ano].join('/')),'0/2027');
  }finally{await browser.close();}
});
