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

test('Editar equipe limpa as duas folgas fixas só no setor aberto e mantém o automático após salvar e reabrir',async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const p=await b.newPage({viewport:{width:430,height:860}});
    await p.route('https://**',route=>route.abort());
    await p.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
    await p.locator('#comeceFechar:visible').click({timeout:3000}).catch(()=>{});
    await p.locator('[data-home-setor="Padaria"]').click();
    await p.locator('.is-abrir:visible').first().click();
    await p.locator('#arquivoTxt').setInputFiles({
      name:'Equipe_Padaria.txt',mimeType:'text/plain',
      buffer:Buffer.from([
        'Matricula;Nome;Horario;Cargo;Turno;Setor;Subsetor;Folga;Situação;StatusERP;SituaçãoDetalhe;DataAdmissão;AptidaoDomingo;SetorEmprestimo;SegundaFolgaFixa',
        '101;Padeiro A;07:00-15:00;Padeiro;Abertura;Padaria;;SEG;A;;;;1;;0',
        '102;Padeiro B;07:00-15:00;Padeiro;Abertura;Padaria;;TER;A;;;;1;;',
        '103;Balconista A;14:00-22:00;Balconista;Fechamento;Açougue;;QUA;EP;;;;1;Padaria;5',
        '104;Açougueiro A;07:00-15:00;Açougueiro;Abertura;Açougue;;QUI;A;;;;1;;6'
      ].join('\n'))
    });
    await p.waitForFunction(()=>todasEquipes.length===4);
    await p.locator('#btnEditarEquipe').click();
    const estado=()=>p.evaluate(()=>Object.fromEntries(todasEquipes.map(f=>[f.matricula,[f.folgaPendente?null:f.folgaFixa,f.folgaFixaExtra]])));
    const campos=()=>p.evaluate(()=>Object.fromEntries([...document.querySelectorAll('#equipeEditorRows .editor-row')].map(r=>[
      r.querySelector('.ed-matricula').value,[r.querySelector('.ed-folga').value,r.querySelector('.ed-folga-extra').value]
    ])));
    const inicial={101:[1,0],102:[2,null],103:[3,5],104:[4,6]},automatica={...inicial,101:[null,null],102:[null,null]};
    assert.deepEqual(await estado(),inicial);
    const limpar=p.getByRole('button',{name:'Retirar todas as folgas fixas',exact:true});
    await limpar.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    p.once('dialog',d=>d.dismiss());
    await limpar.click({timeout:3000});
    assert.deepEqual(await campos(),{101:['1','0'],102:['2','']});
    p.once('dialog',d=>d.accept());
    await limpar.click();
    assert.deepEqual(await campos(),{101:['',''],102:['','']});
    assert.deepEqual(await estado(),inicial,'botão só muda os campos, não salva');
    const salvar=p.locator('#btnSalvarEquipe');
    await salvar.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await salvar.click();
    await p.waitForFunction(()=>todasEquipes.find(f=>f.matricula==='101')?.folgaPendente);
    assert.deepEqual(await estado(),automatica);
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('escalaSetores.v64.state')||'{}').equipe?.find(f=>f.matricula==='101')?.folgaPendente),true);
    await p.reload();
    await p.waitForFunction(()=>todasEquipes.length===4);
    assert.deepEqual(await estado(),automatica);
    const plano=await p.evaluate(()=>{
      document.getElementById('setorSelecionado').value='Padaria';aplicarFiltroSetor();
      return window.motor5x2.construir().pessoas[0];
    });
    assert.equal(plano.folgaFixa,null);
    assert.ok(plano.folgas.length>0,'o motor distribui as folgas após a remoção');
  }finally{await b.close();}
});

test('aviso de falta de espaço abre o salvamento em nuvem ou oferece cópia offline',async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const p=await b.newPage({viewport:{width:390,height:800}});
    await p.route('https://**',route=>route.abort());
    await p.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
    await p.locator('#comeceFechar:visible').click({timeout:3000}).catch(()=>{});
    await p.evaluate(()=>{
      Object.defineProperty(navigator,'onLine',{configurable:true,value:true});
      window.__acoesSalvar=[];
      window.exportarProjetoSet=()=>window.__acoesSalvar.push('nuvem');
      window.baixarCopiaEscalaLocal=()=>window.__acoesSalvar.push('cópia');
      window.v216AvisarSemEspaco();
    });
    const aviso=p.locator('#v45Toasts .toast-danger').last();
    assert.match(await aviso.textContent(),/aguarde a confirmação/);
    await aviso.getByRole('button',{name:'Salvar na nuvem',exact:true}).click();
    assert.deepEqual(await p.evaluate(()=>window.__acoesSalvar),['nuvem']);
    await aviso.getByRole('button',{name:'Fechar',exact:true}).click();
    await p.evaluate(()=>{
      Object.defineProperty(navigator,'onLine',{configurable:true,value:false});
      window.v216EspacoOk();
      window.v216AvisarSemEspaco();
    });
    assert.match(await aviso.textContent(),/sem internet/);
    await aviso.getByRole('button',{name:'Baixar uma cópia',exact:true}).click();
    assert.deepEqual(await p.evaluate(()=>window.__acoesSalvar),['nuvem','cópia']);
    assert.match(await p.locator('#menuSalvarProjeto').textContent(),/Salvar na nuvem/);
    assert.match(await p.locator('#menuBaixarCopiaEscala').textContent(),/Baixar cópia da escala/);
  }finally{await b.close();}
});

test('gerar Setores só envia automaticamente após autorização da filial',async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const p=await b.newPage();
    await p.route('https://**',route=>route.abort());
    await p.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
    await p.locator('#comeceFechar:visible').click({timeout:3000}).catch(()=>{});
    await p.locator('[data-home-setor="Frente de Loja"]').click();
    await p.locator('.is-abrir:visible').first().click();
    await p.locator('#arquivoTxt').setInputFiles(path.join(__dirname,'dados','setores_frente_de_loja_50.txt'));
    await p.waitForFunction(()=>window.equipe?.length===50);
    const dados=await p.evaluate(async()=>{
      const sync=window.escalaSync;
      document.getElementById('mes').value='9';document.getElementById('ano').value='2026';
      const matriculas=equipe.map(f=>f.matricula);
      sync.registrarImportacaoFPRE('05',matriculas);
      const capturas=[];
      sync.capturar=item=>{capturas.push([item.ano,item.mes,item.setor,item.payload.config.filialFPRE]);return true;};
      gerarSetoresCore();
      await new Promise(r=>setTimeout(r,0));
      const antes=capturas.length;
      sync.usarFilialFPRE({status:'valido',filial:'05',loja:'loja-teste',usuario:'usuario-teste',matriculas});
      sync.ligarAutomaticoFPRE();
      gerarSetoresCore();
      await new Promise(r=>setTimeout(r,0));
      return {antes,capturas};
    });
    assert.equal(dados.antes,0);
    assert.deepEqual(dados.capturas,[[2026,10,'Frente de Loja','05']]);
  }finally{await b.close();}
});

test('aviso verde não confirma mudanças de horário sem novo recibo da nuvem',async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const p=await b.newPage();
    await p.route('https://**',route=>route.abort());
    await p.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
    const estados=await p.evaluate(()=>{
      const op=id=>document.getElementById(id);
      op('mes').value='9';op('ano').value='2026';op('setorSelecionado').value='Padaria';
      equipe=[{matricula:'101',nome:'Pessoa fictícia',folgaPendente:true}];
      trabalhoDomingo={4:[0]};trabalhoFeriado={};folgasCompensatorias={};estadoFinalMes={};
      horariosManuaisDomingo={4:{0:'06:00-14:20'}};horariosManuaisFeriado={};
      window.escalaSync.usarFilialFPRE({status:'valido',filial:'05',loja:'fake',usuario:'fake',matriculas:['101']});
      const estado=()=>{window.v217LembreteRender();return op('v217Lembrete').className;};
      const a=window.v147MontarProjeto();
      window.v217MarcarGuardado(a);
      const salvoA=estado();
      horariosManuaisDomingo[4][0]='12:20-20:40';
      const editado=estado();
      const b=window.v147MontarProjeto();
      window.v217MarcarGuardado(a);
      const respostaAntiga=estado();
      window.v217MarcarGuardado(b);
      const salvoB=estado();
      horariosManuaisFeriado[12]={0:'09:00-17:20'};
      const feriadoEditado=estado();
      return {salvoA,editado,respostaAntiga,salvoB,feriadoEditado};
    });
    assert.match(estados.salvoA,/\bok\b/);
    assert.match(estados.editado,/\bfalta\b/);
    assert.match(estados.respostaAntiga,/\bfalta\b/);
    assert.match(estados.salvoB,/\bok\b/);
    assert.match(estados.feriadoEditado,/\bfalta\b/);
  }finally{await b.close();}
});
