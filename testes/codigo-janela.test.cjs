'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');

test('Salvar na nuvem pede código numa janela; cancelar não chama o Supabase',async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const p=await b.newPage();
    const chamadas=[];
    await p.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@*/**',route=>{chamadas.push(route.request().url());return route.abort();});
    await p.route('https://*.supabase.co/**',route=>{chamadas.push(route.request().url());return route.abort();});
    await require('./gabriel-codigo-v372.cjs').instalar(p);
    await p.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
    if(await p.evaluate(()=>Number(document.title.match(/V(\d+)/)?.[1])>=374)){
      await p.locator('#comeceFechar:visible').click({timeout:3000}).catch(()=>{});
      await p.locator('[data-home-setor="Frente de Loja"]').click();
      await p.locator('.is-abrir:visible').first().click();
      await p.locator('#arquivoTxt').setInputFiles(path.join(__dirname,'dados','setores_frente_de_loja_50.txt'));
      await p.waitForFunction(()=>window.equipe?.length===50);
    }
    await p.evaluate(()=>{
      document.getElementById('mes').value='9';document.getElementById('ano').value='2026';
      window.escalaSync.registrarImportacaoFPRE('05',['000505']);
      if(Number(document.title.match(/V(\d+)/)?.[1])>=374)gerarSetoresCore();
    });
    assert.equal(chamadas.length,0,'a importação não consulta a nuvem');
    await p.evaluate(()=>{void window.exportarProjetoSet();});
    const campo=p.getByLabel('Código da filial',{exact:true});
    await campo.waitFor({state:'visible',timeout:10000});
    assert.equal(await campo.getAttribute('type'),'password');
    await p.getByRole('button',{name:'Só neste aparelho',exact:true}).click();
    await campo.waitFor({state:'hidden'});
    assert.deepEqual(await p.evaluate(()=>({fila:window.escalaSync.filaCount(),nuvem:window.escalaSync.filialFPRE(),local:window.escalaSync.filialLocalFPRE()})),{fila:0,nuvem:null,local:'05'});
    assert.equal(chamadas.length,0,'cancelar não envia nada');
    assert.deepEqual(await p.evaluate(()=>window.__testeCodigo?.chamadas||[]),[],'sem sessão, cancelar não chama RPC de resgate nem salva');
  }finally{await b.close();}
});
