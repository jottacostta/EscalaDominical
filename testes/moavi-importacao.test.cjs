'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const raiz=path.resolve(__dirname,'..');
// PDF mínimo e inteiramente fictício, com a geometria de cabeçalho, matrícula,
// entrada/saída e F colorido do relatório Moavi (sem guardar exemplo real).
function pdfFixture(ids,filial='0005',duplicarConflito=false,inicio='2027-01-04',fim='2027-01-31',intervalos=false,codigos={}){
 const datas=Array.from({length:(Date.parse(fim)-Date.parse(inicio))/86400000+1},(_,i)=>new Date(Date.parse(inicio)+i*86400000).toISOString().slice(0,10));
 const passo=Math.min(17.5,480/(datas.length-1)),br=d=>d.split('-').reverse().join('/');
 const ops=[];
 const text=(x,y,t,size=5,color='0 0 0')=>ops.push(color+' rg BT /F1 '+size+' Tf '+x+' '+(841-y)+' Td ('+String(t).replace(/[()\\]/g,'\\$&')+') Tj ET');
 text(20,25,'Escala de Trabalho');text(100,25,'Empresa: '+filial+' | FILIAL TESTE');text(245,25,'Periodo: '+br(inicio)+' - '+br(fim));text(40,58,'Nome');
 for(let k=0;k<datas.length;k++)text(98+k*passo,58,String(+datas[k].slice(8)));
 text(15,80,'Mercearia');
 for(const [j,i] of ids.entries()){
  const y=96+j*18;text(15,y,String(1000+i)+' | PESSOA FICTICIA '+i);text(15,y+7,'Ass:');
  for(let k=0;k<datas.length;k++){
   const w=Math.floor(k/7),dow=(new Date(datas[k]+'T12:00:00Z').getUTCDay()+6)%7,x=98+k*passo,ferias=i===8;
   const trabalhaDom=(Math.floor(i/2)+w)%2===0;
   const folga=ferias||(dow===6&&!trabalhaDom)||dow===1||(dow===2&&trabalhaDom);
   if(codigos[i+'|'+k]){
    ops.push('0.286 0.286 0.286 rg '+(x-passo*.4)+' '+(841-y-9)+' '+(passo*.96)+' 17 re f');
    text(x,y+4,codigos[i+'|'+k],5,'1 1 1');
   }else if(folga&&!(duplicarConflito&&i===4&&k===1)){
    ops.push((ferias?'0.9804 0.4902 0.2039':'0.0431 0.6157 0.9686')+' rg '+(x-passo*.4)+' '+(841-y-9)+' '+(passo*.96)+' 17 re f');
    text(x,y+4,'F',5,'1 1 1');
   }else{
    const a=Math.floor(i/2)%2===0;
    if(intervalos){text(x-15,y,a?'06:00 - 11:50':'14:00 - 17:50',4);text(x-15,y+7,a?'12:50 - 14:20':'18:50 - 22:20',4);}
    else{text(x-4,y,a?'06:00':'14:00',Math.min(4,passo*.23));text(x-4,y+7,a?'14:20':'22:20',Math.min(4,passo*.23));}
   }
  }
 }
 const stream=ops.join('\n'),objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 841] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+Buffer.byteLength(stream)+' >>\nstream\n'+stream+'\nendstream'];
 let pdf='%PDF-1.4\n',offsets=[0];objects.forEach((o,i)=>{offsets.push(Buffer.byteLength(pdf));pdf+=(i+1)+' 0 obj\n'+o+'\nendobj\n';});const start=Buffer.byteLength(pdf);
 pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n';return Buffer.from(pdf);
}
const testeTXT=['Matricula;Nome;Horario;Cargo;Turno;Setor;Subsetor;Folga;Situação',
 ...Array.from({length:10},(_,i)=>[1000+i,'PESSOA FICTICIA '+i,Math.floor(i/2)%2?'14:00-22:20':'06:00-14:20','Repositor',Math.floor(i/2)%2?'Fechamento':'Abertura','Mercearia','','','A'].join(';'))].join('\n');
function servir(){return new Promise(resolve=>{
 const s=http.createServer((req,res)=>{const f=path.resolve(raiz,'.'+new URL(req.url,'http://local').pathname);
 if(!f.startsWith(raiz+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);res.end();return;}
 const types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.png':'image/png','.webmanifest':'application/manifest+json'};res.setHeader('Content-Type',types[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res);
 });s.listen(0,'127.0.0.1',()=>resolve(s));});}
test('V434: lê arquivos múltiplos da Moavi, bloqueia divergência e só mexe na escala ao abrir, sem rede externa',async()=>{
 const server=await servir(),url='http://127.0.0.1:'+server.address().port,b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const ctx=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const p=await ctx.newPage(),erros=[],externo=[];
  p.on('pageerror',e=>erros.push(e.message));
  await p.route('**/*',r=>{if(!r.request().url().startsWith(url)&&!r.request().url().startsWith('blob:')){externo.push(r.request().url());return r.abort();}return r.continue();});
  await p.goto(url+'/setores/index.html');
  await p.locator('#comeceFechar:visible').click({timeout:2500}).catch(()=>{});
  await p.locator('[data-home-setor="Mercearia"]').evaluate(el=>el.click());
  await p.locator('.is-abrir:visible').first().evaluate(el=>el.click());
  // Começar deliberadamente no mês anterior. A mudança de mês e a
  // configuração do balanço devem concluir pelas rotinas da interface ANTES
  // de capturar a escala. Atribuições diretas deixam feriados de dezembro
  // pendentes e o sync V246 posterior preenche janeiro durante o teste.
  await p.evaluate(()=>{$('ano').value='2026';$('mes').value='11';$('mes').dispatchEvent(new Event('change',{bubbles:true}));});
  await p.locator('#arquivoTxt').setInputFiles({name:'Equipe_Mercearia.txt',mimeType:'text/plain',buffer:Buffer.from(testeTXT)});
  await p.waitForFunction(()=>equipe.length===10&&window.v246Balancos&&document.getElementById('v246Balancos'));
  await p.evaluate(()=>{
    escalaSync.registrarImportacaoFPRE('05',equipe.map(f=>f.matricula));
    $('ano').value='2027';$('mes').value='0';$('mes').dispatchEvent(new Event('change',{bubbles:true}));
    window.v246Balancos.escolher(2027,0,24);
    window.antesMoavi=JSON.stringify([equipe,trabalhoDomingo,trabalhoFeriado]);
  });
  assert.deepEqual(await p.evaluate(()=>Object.keys(trabalhoFeriado).sort()),['1','20'],'só os feriados de janeiro após concluir a troca de competência');
  externo.length=0;
  await p.locator('#btnMenu').evaluate(el=>el.click());await p.locator('#menuOtimizarMoavi').click();
  const dlg=p.locator('dialog.moavi-dialog'),input=dlg.locator('input[type=file]');
  const pdf=(name,buffer)=>({name,mimeType:'application/pdf',buffer});
  await input.setInputFiles([pdf('parte-a.pdf',pdfFixture([0,1,2,3,4])),pdf('parte-b.pdf',pdfFixture([4,5,6,7,8]))]);
  await dlg.getByRole('button',{name:/Ler PDFs/}).click();
  await dlg.getByText(/9 matrículas ·/).waitFor({timeout:25000});
  assert.match(await dlg.locator('.moavi-msg').innerText(),/1 pessoa protegida/);
  assert.ok(await dlg.getByText('AF · fora da operação',{exact:true}).isVisible());
  // V453: a importação tem um só caminho; a redistribuição fica em Otimizar folgas.
  assert.ok(await dlg.getByRole('button',{name:/Abrir na tabela mensal/}).isVisible());
  assert.equal(await dlg.getByLabel('Proteção de 20/01').inputValue(),'feriado');
  assert.equal(await dlg.getByLabel('Proteção de 24/01').inputValue(),'balanco');
  // Força o tick tardio de persistência, ainda com a importação aberta.
  // Não pode normalizar uma competência incompleta nem tocar a escala.
  const estados=await p.evaluate(()=>{
    const antesSync=JSON.stringify([equipe,trabalhoDomingo,trabalhoFeriado]);
    window.v246Balancos.sync();
    return {inicial:JSON.parse(window.antesMoavi),antesSync:JSON.parse(antesSync),depoisSync:JSON.parse(JSON.stringify([equipe,trabalhoDomingo,trabalhoFeriado]))};
  });
  assert.deepEqual(estados.antesSync,estados.inicial,'Ler o PDF não altera equipe, domingos ou feriados');
  assert.deepEqual(estados.depoisSync,estados.inicial,'A sincronização tardia não altera a escala completa');
  assert.deepEqual(externo,[],'Nenhuma requisição externa durante a importação');
  // O PWA instala os módulos de PDF e o worker localmente para acesso offline.
  // A cópia só é considerada pronta depois da ativação do pacote completo.
  await p.waitForFunction(async()=>{const reg=await navigator.serviceWorker.getRegistration();return reg?.active?.state==='activated'&&!!(await caches.match(location.origin+'/setores/moavi/vendor/pdf.worker.min.mjs'))&&!!(await caches.match(location.origin+'/setores/moavi/interface.mjs'));},{},{timeout:15000});
  // V448 não reivindica abas antigas: a navegação seguinte usa o pacote íntegro.
  const offline=await p.context().newPage();
  try{
   await offline.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
   await p.context().setOffline(true);
   await offline.goto(url+'/setores/index.html');
   await offline.waitForFunction(()=>!!navigator.serviceWorker.controller);
   assert.equal(await offline.evaluate(async()=>Object.keys(await import('./moavi/interface.mjs')).length>0),true,'módulo executa sem rede');
  }finally{await p.context().setOffline(false);await offline.close();}

  await dlg.getByRole('button',{name:/Limpar arquivos/}).click();
  await input.setInputFiles([pdf('a.pdf',pdfFixture([0,1,2,3,4])),pdf('b.pdf',pdfFixture([4,5,6,7,8],'0006'))]);
  await dlg.getByRole('button',{name:/Ler PDFs/}).click();await dlg.getByText(/mesma filial e período/).waitFor({timeout:20000});
  assert.equal(await dlg.getByRole('button',{name:/Abrir na tabela mensal/}).count(),0);
  await dlg.getByRole('button',{name:/Limpar arquivos/}).click();
  await input.setInputFiles([pdf('a.pdf',pdfFixture([0,1,2,3,4])),pdf('b.pdf',pdfFixture([4,5,6,7,8],'0005',true))]);
  await dlg.getByRole('button',{name:/Ler PDFs/}).click();await dlg.getByText(/Matrícula repetida com informações divergentes/).waitFor({timeout:20000});
  assert.equal(await dlg.getByRole('button',{name:/Abrir na tabela mensal/}).count(),0);
  await dlg.getByRole('button',{name:/Limpar arquivos/}).click();
  await input.setInputFiles([pdf('novo.pdf',pdfFixture([0,1,2,3,4,5,6,7,8,10]))]);
  await dlg.getByRole('button',{name:/Ler PDFs/}).click();
  await dlg.getByLabel('Cargo 1010').fill('Repositor');
  assert.ok(await dlg.getByText('AF · fora da operação',{exact:true}).isVisible());
  assert.equal(await p.evaluate(()=>JSON.stringify([equipe,trabalhoDomingo,trabalhoFeriado])===window.antesMoavi),true);
  // V437: carrega o PDF original no projeto do setor e edita a própria tabela, sem regenerar.
  await dlg.getByRole('button',{name:/Limpar arquivos/}).click();
  await input.setInputFiles([pdf('historico.pdf',pdfFixture([0,1,2,3,4,5,6,7,8]))]);
  await dlg.getByRole('button',{name:/Ler PDFs/}).click();
  await dlg.getByRole('button',{name:/Abrir na tabela mensal/}).waitFor();
  p.once('dialog',d=>d.accept());
  await dlg.getByRole('button',{name:/Abrir na tabela mensal/}).click();
  await p.waitForFunction(()=>!!window.v437HistoricoMoavi?.());
  assert.equal(await p.locator('#tabelaEscala td[data-moavi-data="2027-01-01"]').count(),0);
  // V438: os passos nativos Domingos, Feriados e Férias usam a mesma marcação.
  await p.evaluate(()=>window.v45GotoStep(3,false));
  const domingo=p.locator('#selecaoDomingosManual [data-moavi-card="2027-01-10"]');
  await domingo.locator('summary').click();
  const pessoaDom=domingo.locator('button[data-moavi-mat="1000"]');
  assert.match(await pessoaDom.innerText(),/Trabalha/);
  await pessoaDom.click();let cardEdit=p.locator('.moavi-edit-dialog');
  await cardEdit.locator('select').selectOption('FOLGA');
  await cardEdit.getByRole('button',{name:'Salvar alteração'}).click();
  await p.waitForFunction(()=>estadoFinalMes.moavi.pessoas[0].celulas.find(c=>c.data==='2027-01-10').tipo==='FOLGA');
  assert.equal(await p.locator('#tabelaEscala td[data-moavi-mat="1000"][data-moavi-data="2027-01-10"]').innerText(),'FOLGA DOM');
  assert.equal(await domingo.evaluate(el=>el.open),true);await domingo.locator('button[data-moavi-mat="1000"]').click();
  await p.locator('.moavi-edit-dialog').getByRole('button',{name:'Restaurar dia do PDF'}).click();
  await p.evaluate(()=>window.v45GotoStep(4,false));
  const feriado=p.locator('#feriadosArea [data-moavi-card="2027-01-20"]');
  await feriado.locator('summary').click();
  const pessoaFer=feriado.locator('button[data-moavi-mat="1000"]');assert.match(await pessoaFer.innerText(),/DSR/);
  // V443: o feriado importado mantém cabeçalho amarelo, inclusive na prévia e no papel.
  for(const id of ['#tabelaEscala','#previaTabelaFolgas']){
    const cab=p.locator(id+' th[data-moavi-feriado="2027-01-20"]');
    assert.equal(await cab.count(),1);
    assert.equal(await cab.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 204, 0)');
    const trabalho=p.locator(id+' td[data-moavi-mat="1002"][data-moavi-data="2027-01-20"]');
    assert.equal(await trabalho.innerText(),'TRAB FER.');
    assert.equal(await trabalho.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 204, 0)');
    assert.equal(await p.locator(id+' td[data-moavi-mat="1000"][data-moavi-data="2027-01-20"]').innerText(),'DSR');
  }
  await p.emulateMedia({media:'print'});
  assert.equal(await p.locator('#tabelaEscala th[data-moavi-feriado="2027-01-20"]').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 204, 0)');
  await p.emulateMedia({media:'screen'});
  // V439: deixe o feriado aberto e a prévia longe da primeira coluna
  // durante mais de duas atualizações automáticas (reproduz relato no celular).
  const previa=p.locator('#previaFolgasConteudo .table-wrap');
  await previa.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  const dimensoes=await previa.boundingBox();
  const cdp=await p.context().newCDPSession(p);
  const tx=Math.min(360,dimensoes.x+dimensoes.width-18),ty=Math.min(610,dimensoes.y+90);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:tx,y:ty}]});
  for(let k=1;k<=7;k++){
   await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:tx-k*27,y:ty}]});
   await p.waitForTimeout(35);
  }
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await p.waitForFunction(()=>document.querySelector('#previaFolgasConteudo .table-wrap').scrollLeft>0);
  await p.waitForTimeout(350); // desaceleração normal da rolagem por toque
  await cdp.detach();
  const antesUI=await p.evaluate(()=>{
   const card=document.querySelector('#feriadosArea [data-moavi-card="2027-01-20"]');
   const wrap=document.querySelector('#previaFolgasConteudo .table-wrap');
   wrap.scrollLeft=650;window.regressaoMoaviUI={card,wrap};
   return {aberto:card.open,x:wrap.scrollLeft};
  });
  assert.equal(antesUI.aberto,true);assert.ok(antesUI.x>0);
  await p.waitForTimeout(2300);
  const depoisUI=await p.evaluate(()=>{
   const card=document.querySelector('#feriadosArea [data-moavi-card="2027-01-20"]');
   const wrap=document.querySelector('#previaFolgasConteudo .table-wrap');
   return {aberto:card.open,x:wrap.scrollLeft,mesmoCard:card===window.regressaoMoaviUI.card,mesmaTabela:wrap===window.regressaoMoaviUI.wrap};
  });
  assert.deepEqual(depoisUI,{aberto:true,x:antesUI.x,mesmoCard:true,mesmaTabela:true});
  // Fechar por vontade do usuário também é respeitado, mesmo após a rotina periódica.
  await feriado.locator('summary').click();await p.waitForTimeout(1150);
  assert.equal(await feriado.evaluate(el=>el.open),false);
  await feriado.locator('summary').click();


  // Uma saudação atrasada não pode encobrir os controles da escala importada.
  await p.evaluate(()=>{if(!document.getElementById('v270Balao')){const el=document.createElement('div');el.id='v270Balao';el.textContent='Olá, Gabriel';document.body.appendChild(el);}});
  assert.equal(await p.locator('#v270Balao').isVisible(),false);
  await pessoaFer.evaluate(el=>el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));
  await pessoaFer.click();cardEdit=p.locator('.moavi-edit-dialog');
  await cardEdit.locator('select').selectOption('FERIADO');
  await cardEdit.getByRole('button',{name:'Salvar alteração'}).click();
  await p.waitForFunction(()=>estadoFinalMes.moavi.pessoas[0].celulas.find(c=>c.data==='2027-01-20').tipo==='FERIADO');
  assert.equal(await p.locator('#tabelaEscala td[data-moavi-mat="1000"][data-moavi-data="2027-01-20"]').innerText(),'FOLGA FER.');
  assert.equal(await feriado.evaluate(el=>el.open),true);
  assert.equal(await p.locator('#previaFolgasConteudo .table-wrap').evaluate(el=>el.scrollLeft),antesUI.x);
  assert.equal(await p.locator('#previaFolgasConteudo .table-wrap').evaluate(el=>el===window.regressaoMoaviUI.wrap),true);
  assert.equal(await p.locator('#previaTabelaFolgas td[data-moavi-mat="1000"][data-moavi-data="2027-01-20"]').innerText(),'FOLGA FER.');
  await feriado.locator('button[data-moavi-mat="1000"]').evaluate(el=>el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));
  await feriado.locator('button[data-moavi-mat="1000"]').click();
  await p.locator('.moavi-edit-dialog').getByRole('button',{name:'Restaurar dia do PDF'}).click();
  await p.evaluate(()=>window.v45GotoStep(6,false));
  assert.match(await p.locator('#v347Lista [data-moavi-ferias="1008"]').innerText(),/04\/01 a 31\/01.*FÉRIAS/);
  assert.equal(await p.evaluate(()=>window.estaDeFeriasNaData(equipe.findIndex(f=>String(f.matricula)==='1008'),new Date(2027,0,10))),true);
  await p.evaluate(()=>window.v45GotoStep(5,false));

  assert.match(await p.locator('#tabelaEscala td[data-moavi-mat="1000"][data-moavi-data="2027-01-10"]').innerText(),/^\d{2}:\d{2}-\d{2}:\d{2}$/);
  assert.equal(await p.evaluate(()=>window.v437ExcelMoavi(equipe.findIndex(f=>String(f.matricula)==='1000'),new Date(2027,0,4))),'');
  // V443: dias de trabalho comuns ficam em branco na tabela, prévia e Excel.
  assert.equal(await p.evaluate(()=>_excelStatus(equipe.findIndex(f=>String(f.matricula)==='1000'),new Date(2027,0,4),0,2027)),'');
  assert.equal(await p.locator('#tabelaEscala td[data-moavi-mat="1000"][data-moavi-data="2027-01-04"]').innerText(),'');
  const cell=p.locator('#tabelaEscala td[data-moavi-mat="1000"][data-moavi-data="2027-01-05"]');
  assert.equal(await cell.innerText(),'DSR');
  assert.equal(await p.locator('#tabelaEscala td[data-moavi-mat][tabindex="0"]').count(),1);
  assert.match(await cell.getAttribute('aria-label'),/05\/01\/2027 · DSR/);
  await cell.focus();
  await cell.press('ArrowRight');
  assert.equal(await p.evaluate(()=>document.activeElement.dataset.moaviData),'2027-01-06');
  await p.keyboard.press('ArrowLeft');
  assert.equal(await cell.evaluate(el=>document.activeElement===el&&el.tabIndex===0),true);
  await cell.press('Enter');
  const edit=p.locator('.moavi-edit-dialog');await edit.locator('select').selectOption('TRABALHA');
  await edit.locator('input').nth(0).fill('06:00');await edit.locator('input').nth(1).fill('14:20');
  await edit.getByRole('button',{name:'Salvar alteração'}).click();
  await p.waitForFunction(()=>estadoFinalMes.moavi.pessoas[0].celulas[1].manual===true);
  assert.equal(await cell.innerText(),'');
  assert.deepEqual(await p.evaluate(()=>{const c=estadoFinalMes.moavi.pessoas[0].celulas.find(c=>c.data==='2027-01-05');return [c.inicio,c.fim];}),['06:00','14:20']);
  const snapshot=await p.evaluate(()=>window.v147MontarProjeto());
  assert.equal(snapshot.resultado.estadoFinalMes.moavi.original[0].celulas[1].tipo,'FOLGA');
  assert.equal(snapshot.resultado.estadoFinalMes.moavi.pessoas[0].celulas[1].tipo,'TRABALHA');
  // V450: um histórico anterior pode conter um falso verde e seis jornadas.
  const antiga=JSON.parse(JSON.stringify(snapshot)),hAntigo=antiga.resultado.estadoFinalMes.moavi;
  for(const c of hAntigo.pessoas[0].celulas.filter(c=>c.data>='2027-01-11'&&c.data<='2027-01-16')){
    c.tipo='TRABALHA';c.inicio='06:00';c.fim='14:20';
  }
  hAntigo.auditoria={pronta:true,pendencias:[],jornadas:[],folgas:[],cobertura:[]};
  const reaberta=await p.evaluate(s=>{
    const antes=JSON.stringify(s.resultado.estadoFinalMes.moavi.pessoas);
    window.escalaSyncAdapter.restaurar(s);window.v437AutorizarAutoMoavi();
    return {auto:window.v437AutoMoavi(),texto:$('validacao').textContent,
      intacto:antes===JSON.stringify(estadoFinalMes.moavi.pessoas)};
  },antiga);
  assert.equal(reaberta.auto,false);
  assert.match(reaberta.texto,/Ainda não conferida/);
  assert.equal(reaberta.intacto,true);
  await p.waitForFunction(()=>estadoFinalMes.moavi.auditoria?.jornadas?.some(j=>j.dias>=6));
  assert.equal(await p.evaluate(()=>window.v437AutoMoavi()),false);
  await p.evaluate(s=>window.escalaSyncAdapter.restaurar(s),snapshot);
  assert.equal(await cell.innerText(),'');
  assert.deepEqual(await p.evaluate(()=>{const c=estadoFinalMes.moavi.pessoas[0].celulas.find(c=>c.data==='2027-01-05');return [c.inicio,c.fim];}),['06:00','14:20']);
  assert.equal(await p.locator('#v347Lista [data-moavi-ferias="1008"]').count(),1);
  assert.equal(await p.locator('#selecaoDomingosManual [data-moavi-card="2027-01-10"]').count(),1);
  assert.equal(await p.locator('#feriadosArea [data-moavi-card="2027-01-20"]').count(),1);
  assert.equal(await p.locator('#tabelaEscala').getByText('AF',{exact:true}).count(),28);
  assert.equal(await p.locator('#tabelaEscala').getByText('FÉRIAS',{exact:true}).count(),28);
  // V440: aceitar no próprio card, preservar DSR e registrar a origem.
  await p.evaluate(()=>window.v45GotoStep(4,false));
  const card440=p.locator('#feriadosArea [data-moavi-card="2027-01-20"]');
  if(!await card440.evaluate(el=>el.open))await card440.locator('summary').click();
  const sugestao440=card440.locator('[data-moavi-comp]').first();
  await sugestao440.waitFor({timeout:10000});
  const mat440=await sugestao440.getAttribute('data-moavi-comp'),data440=await sugestao440.getAttribute('data-moavi-sugestao');
  const dsr440=await p.evaluate(()=>JSON.stringify(estadoFinalMes.moavi.pessoas.map(p=>p.celulas.filter(c=>c.tipo==='FOLGA'))));
  // V445: a proposta deve estar visível na prévia, mas não na tabela final.
  const alvoComp=p.locator('#previaTabelaFolgas td[data-moavi-mat="'+mat440+'"][data-moavi-data="'+data440+'"]');
  await alvoComp.waitFor();
  assert.match((await alvoComp.innerText()).trim(),/Sug. F20/);assert.equal(await alvoComp.getAttribute('data-moavi-previa-comp'),'2027-01-20');
  assert.equal(await p.locator('#tabelaEscala td[data-moavi-mat="'+mat440+'"][data-moavi-data="'+data440+'"]').innerText(),'');
  await alvoComp.evaluate(el=>el.click());
  const editorComp=p.locator('.moavi-edit-dialog');
  await editorComp.waitFor();
  assert.equal(await editorComp.locator('select').inputValue(),'COMP:2027-01-20');
  assert.match(await editorComp.locator('select').innerText(),/Folga de feriado F20/);
  await editorComp.getByRole('button',{name:'Cancelar'}).click();

  await sugestao440.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await sugestao440.click();
  await p.waitForFunction(({m,d})=>estadoFinalMes.moavi.pessoas.find(p=>p.matricula===m).celulas.find(c=>c.data===d).feriadoOrigem==='2027-01-20',{m:mat440,d:data440});
  assert.equal(await p.evaluate(()=>JSON.stringify(estadoFinalMes.moavi.pessoas.map(p=>p.celulas.filter(c=>c.tipo==='FOLGA')))),dsr440);
  assert.equal(await p.locator('#previaTabelaFolgas td[data-moavi-mat="'+mat440+'"][data-moavi-data="'+data440+'"]').innerText(),'F20');
  assert.equal(await card440.evaluate(el=>el.open),true);
  await p.evaluate(()=>window.v45GotoStep(5,false));
  // Native preview and the main table have the identical edited cell.
  assert.equal(await p.locator('#previaTabelaFolgas td[data-moavi-mat="1000"][data-moavi-data="2027-01-05"]').innerText(),'');
  await p.waitForFunction(()=>!!estadoFinalMes.moavi.auditoria);
  // V443: o card importado usa apenas o auditor do histórico, não o antigo manual.
  await p.evaluate(()=>window.v227Auditar());
  assert.equal(await p.locator('.v227-aud').count(),0,'auditor antigo não deve criar bloqueios na Moavi');
  // Optimize, retaining manual cells and locked balance.
  await p.locator('#btnOtimizarFolgas').evaluate(el=>el.click());
  await p.waitForFunction(()=>/ajustes aplicados/.test($('otimizarFolgasAviso').textContent));
  assert.equal(await cell.innerText(),'');
  assert.deepEqual(await p.evaluate(()=>{const c=estadoFinalMes.moavi.pessoas[0].celulas.find(c=>c.data==='2027-01-05');return [c.inicio,c.fim];}),['06:00','14:20']);
  assert.deepEqual(await p.evaluate(()=>estadoFinalMes.moavi.pessoas[0].celulas.find(c=>c.data==='2027-01-24')),snapshot.resultado.estadoFinalMes.moavi.pessoas[0].celulas.find(c=>c.data==='2027-01-24'));
  // Use the existing branch-authorized save; capture the project instead of contacting production.
  await p.evaluate(()=>{
    escalaSync.liberarSalvamentoFPRE=async()=>true;
    escalaSync.filialFPRE=()=> '05';
    escalaSync.salvarOnlineFPRE=async(item,atual)=>{window.envioMoaviTeste=item;return atual()?'confirmado':'nao-confirmado';};
    window.v392ReciboCorresponde=()=>true;
  });
  p.once('dialog',d=>d.accept());
  await p.locator('#btnHistorico').evaluate(el=>el.click());
  await p.waitForFunction(()=>!!window.envioMoaviTeste);
  const envio=await p.evaluate(()=>window.envioMoaviTeste);
  assert.equal(envio.payload.config.filialFPRE,'05');
  assert.equal(envio.payload.resultado.estadoFinalMes.moavi.pessoas[0].celulas[1].tipo,'TRABALHA');
  assert.equal(envio.payload.resultado.estadoFinalMes.moavi.original[0].celulas[1].tipo,'FOLGA');
  assert.equal(envio.mes,1);

  // V438: Moavi de dezembro termina no primeiro domingo de janeiro.
  await p.locator('#btnMenu').evaluate(el=>el.click());await p.locator('#menuOtimizarMoavi').click();
  await input.setInputFiles([pdf('janeiro.pdf',pdfFixture([0,1,2,3,4,5,6,7,8])),pdf('dezembro.pdf',pdfFixture([0,1,2,3,4,5,6,7,8],'0005',false,'2026-12-28','2027-01-03',true))]);
  await dlg.getByRole('button',{name:/Ler PDFs/}).click();
  await dlg.getByText(/9 matrículas · 01\/01 a 31\/01/).waitFor({timeout:30000});
  await dlg.getByText(/dias anteriores .*são usados só para conferir/).waitFor();
  p.once('dialog',d=>d.accept());await dlg.getByRole('button',{name:/Abrir na tabela mensal/}).click();
  await p.waitForFunction(()=>window.v437HistoricoMoavi?.()?.datas.length===31);
  let h=await p.evaluate(()=>estadoFinalMes.moavi);
  assert.equal(h.mes,'2027-01');assert.equal(h.datas[0],'2027-01-01');assert.equal(h.datas[2],'2027-01-03');
  assert.equal(h.datasContexto.at(-1),'2026-12-31');assert.equal(h.datasContexto.length,4);
  const jornada=h.original.flatMap(p=>p.celulas).find(c=>c.data==='2027-01-03'&&c.tipo==='TRABALHA');assert.equal(jornada.intervalos.length,2);assert.equal(jornada.fim,jornada.intervalos[1].fim);
  assert.equal(await p.locator('#tabelaEscala td[data-moavi-data="2027-01-03"]').count(),0,'domingo herdado não é editável');
  assert.deepEqual(h.domingosHerdados,['2027-01-03']);
  const herdadoAntes=JSON.stringify(h.pessoas.map(p=>p.celulas[2]));
  await p.evaluate(()=>window.v45GotoStep(3,false));
  const herdado=p.locator('#selecaoDomingosManual [data-moavi-card="2027-01-03"]');
  await herdado.locator('summary').click();
  assert.match(await herdado.locator('summary').innerText(),/confirmado no mês anterior/);
  assert.ok(await herdado.locator('button').first().isDisabled());
  await p.evaluate(()=>window.v45GotoStep(5,false));
  assert.equal(await p.locator('#tabelaEscala td[data-moavi-data="2026-12-31"]').count(),0);
  const antesHistorico=JSON.stringify(h.pessoas.map(x=>x.contextoAnterior));
  const balancoOriginal=JSON.stringify(h.original.map(p=>p.celulas.find(c=>c.data==='2027-01-24')));
  // V453: só Otimizar folgas redistribui o PDF, com o balanço intacto.
  await p.evaluate(()=>{$('otimizarFolgasAviso').textContent='';$('btnOtimizarFolgas').click();});
  await p.waitForFunction(()=>/ajustes aplicados/.test($('otimizarFolgasAviso').textContent));
  h=await p.evaluate(()=>estadoFinalMes.moavi);
  assert.equal(JSON.stringify(h.pessoas.map(x=>x.contextoAnterior)),antesHistorico);
  assert.equal(JSON.stringify(h.pessoas.map(p=>p.celulas[2])),herdadoAntes);
  assert.equal(JSON.stringify(h.pessoas.map(p=>p.celulas.find(c=>c.data==='2027-01-24'))),balancoOriginal);
  assert.equal(await p.locator('.v227-aud').count(),0);
  assert.equal(h.pessoas[0].celulas.length,31);
  assert.equal(h.auditoria.cobertura.some(d=>d.data.startsWith('2026-')),false);
  assert.equal(await p.evaluate(()=>window.v147MontarProjeto().resultado.estadoFinalMes.moavi.datasContexto.at(-1)),'2026-12-31');
  await p.evaluate(()=>{
   const pessoa=equipe.find(f=>String(f.matricula)==='1000');
   pessoa.cargo='Fiscal de Caixa';
   equipe.find(f=>String(f.matricula)==='1001').cargo='Operador de Caixa';
   window.v437RenderMoavi(0,2027);
   window.print=()=>{window.dispatchEvent(new Event('beforeprint'));window.printMoaviCargo=true;};
  });
  await p.locator('#v448CargoPrint input[value="fiscal-caixa"]').waitFor({state:'attached'});
  const total=await p.locator('#tabelaEscala tbody tr').count();
  await p.locator('#v448CargoPrint input[value="fiscal-caixa"]').check();
  await p.locator('#v448CargoPrint input[value="operador-caixa"]').check();
  await p.locator('#v448ImprimirCargo').evaluate(el=>el.click());
  await p.waitForFunction(()=>window.printMoaviCargo===true);
  await p.emulateMedia({media:'print'});
  const impressas=p.locator('#tabelaEscala tbody tr').filter({visible:true});
  assert.equal(await impressas.count(),2);
  assert.deepEqual((await impressas.evaluateAll(rs=>rs.map(r=>r.cells[0].textContent))).sort(),['PESSOA FICTICIA 0','PESSOA FICTICIA 1']);
  const folgas=await impressas.evaluateAll(rs=>Array.from({length:rs[0].cells.length-3},(_,d)=>rs.reduce((n,r)=>n+(r.cells[d+3].classList.contains('f')?1:0),0)));
  assert.deepEqual(await p.locator('#v404FolgasPrint td[data-dia] b').evaluateAll(els=>els.map(el=>+el.textContent)),folgas);
  await p.emulateMedia({media:'screen'});
  await p.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
  assert.equal(await p.locator('#tabelaEscala tbody tr').filter({visible:true}).count(),total);
  assert.deepEqual(erros,[]);
 }finally{await b.close();await new Promise(r=>server.close(r));}
});

function fixtureAuditoria(quadros, inicio='2027-01-04', dias=28){
 const datas=Array.from({length:dias},(_,i)=>new Date(Date.parse(inicio+'T12:00:00Z')+i*86400000).toISOString().slice(0,10));
 return {datas,problemas:[],pessoas:quadros.map(([ini,fim,folgas],i)=>({
  matricula:String(i+1),nome:'Fictício '+(i+1),cargo:'Repositor',habitual:{inicio:ini,fim},fixas:[],bloqueado:false,
  celulas:datas.map((data,j)=>folgas(j)?{data,tipo:'FOLGA'}:{data,tipo:'TRABALHA',inicio:ini,fim})
 }))};
}
test('V443: auditoria exige abertura, mas não intermediário quando o setor não tem esse horário',async()=>{
 const {otimizarMoavi}=await import('../setores/moavi/otimizador.mjs');
 const dados=fixtureAuditoria([['14:00','22:20',j=>j%7===1||j%7===6],['14:00','22:20',j=>j%7===2||j%7===3]]);
 const r=otimizarMoavi(dados);
 assert.equal(r.auditoria.pronta,false);
 assert.ok(r.auditoria.cobertura.some(x=>x.data==='2027-01-04'&&x.faltas.includes('Abertura')&&!x.faltas.includes('Intermediário')));
 assert.equal(r.coberturaDepois[0].intermediario,0);
 assert.ok(r.auditoria.cobertura.every(x=>!x.faltas.includes('Intermediário')));
});
test('V435: recupera segunda folga semanal sem retirar a cobertura dos três horários',async()=>{
 const {otimizarMoavi}=await import('../setores/moavi/otimizador.mjs');
 const dados=fixtureAuditoria(Array.from({length:6},(_,i)=>{
  const h=[['06:00','14:20'],['10:00','18:20'],['14:00','22:20']][Math.floor(i/2)];
  return [...h,j=>i===0?j%7===1:((j%7===i%5)||(j%7===(i+2)%5))];
 }));
 const copia=JSON.stringify(dados);
 const r=otimizarMoavi(dados);
 assert.equal(JSON.stringify(dados),copia);
 assert.equal(r.auditoria.folgas.length,0);
 for(const p of r.pessoas)for(let w=0;w<4;w++)assert.equal(p.celulas.slice(w*7,w*7+7).filter(c=>c.tipo==='FOLGA').length,2);
 assert.ok(r.coberturaDepois.every(d=>d.abertura>0&&d.intermediario>0&&d.fechamento>0));
});
test('V435: permanece pendência específica quando segunda folga deixaria posto descoberto',async()=>{
 const {otimizarMoavi}=await import('../setores/moavi/otimizador.mjs');
 const dados=fixtureAuditoria([['06:00','14:20',j=>j%7===1],['10:00','18:20',j=>j%7===2||j%7===6],['14:00','22:20',j=>j%7===3||j%7===5]]);
 const r=otimizarMoavi(dados,{balancos:['2027-01-24'],feriados:['2027-01-20']});
 assert.ok(r.auditoria.folgas.some(x=>x.matricula==='1'&&x.inicio==='2027-01-04'&&x.total===1));
 assert.equal(r.auditoria.pronta,false);
 assert.ok(r.alteracoes.every(x=>!['2027-01-20','2027-01-24'].includes(x.data)));
});
test('V435: divide duplas do mesmo cargo e horário, incluindo intermediário',async()=>{
 const {otimizarMoavi}=await import('../setores/moavi/otimizador.mjs');
 const dados=fixtureAuditoria(Array.from({length:6},(_,i)=>{
  const h=[['06:00','14:20'],['10:00','18:20'],['14:00','22:20']][Math.floor(i/2)];
  return [...h,j=>j%7===1||(j%7===6&&Math.floor(j/7)%2===i%2)||(j%7===3&&Math.floor(j/7)%2!==i%2)];
 }));
 const r=otimizarMoavi(dados);
 assert.ok(r.coberturaAntes.some(d=>d.abertura===0&&d.intermediario===0&&d.fechamento===0));
 assert.ok(r.coberturaDepois.every(d=>d.abertura>=1&&d.intermediario>=1&&d.fechamento>=1));
 assert.equal(r.auditoria.folgas.length,0);
 assert.ok(r.coberturaDepois.every(d=>d.postos.length===0));
});

test('V436: PDF define o quadro, inclusive exclusões e novas matrículas',async()=>{
 const {matricularMoavi}=await import('../setores/moavi/otimizador.mjs');
 const imp=fixtureAuditoria([['06:00','14:20',j=>j%7===1||j%7===6],['10:00','18:20',j=>j%7===2||j%7===6]]);
 const quadro=[{matricula:'1',nome:'Nome antigo',cargo:'Repositor',horario:'14:00-22:20',situacao:'AF'},{matricula:'3',nome:'Só no ERP',cargo:'Repositor',horario:'06:00-14:20',situacao:'A'}];
 const original=JSON.stringify([imp,quadro]);
 const r=matricularMoavi(imp,quadro);
 assert.deepEqual(r.pessoas.map(x=>x.matricula),['1','2']);
 assert.equal(r.pessoas[0].nome,imp.pessoas[0].nome);
 assert.equal(r.pessoas[0].habitual.inicio,'06:00');
 assert.equal(r.pessoas[0].bloqueado,false);
 assert.equal(r.problemas.length,0);
 assert.equal(r.pessoas[1].habitual.inicio,'10:00');
 assert.ok(r.pessoas[1].cargoPendente);
 assert.ok(r.divergencias.some(x=>x.matricula==='3'));
 assert.deepEqual(r.ausentes.map(x=>[x.matricula,x.situacao]),[['3','AF']]);
 const completo=matricularMoavi(imp,quadro,{'2':{cargo:'Repositor'}});
 assert.equal(completo.pessoas[1].cargo,'Repositor');
 assert.equal(completo.pessoas[1].cargoPendente,false);
 assert.equal(JSON.stringify([imp,quadro]),original);
});


test('V438: concilia duas competências, sem duplicar matrículas e preserva o último domingo',async()=>{
 const {combinarMoavi,datasPeriodo}=await import('../setores/moavi/leitor.mjs');
 const fazer=(inicio,fim,ids)=>{const datas=datasPeriodo(inicio,fim);return {filial:'5',inicio,fim,datas,problemas:[],pessoas:ids.map(matricula=>({matricula,nome:'Pessoa '+matricula,grupo:'Mercearia',celulas:datas.map(data=>({data,tipo: data==='2027-01-03'?'FOLGA':'TRABALHA',inicio:'06:00',fim:'14:20'}))}))};};
 const anterior=fazer('2026-11-30','2027-01-03',['1','2']);
 const atual=fazer('2027-01-04','2027-01-31',['1','3']);
 const antes=JSON.stringify([anterior,atual]);
 const r=combinarMoavi([atual,anterior,atual]);
 assert.equal(r.inicio,'2027-01-01');assert.equal(r.fim,'2027-01-31');assert.equal(r.datas.length,31);
 assert.equal(r.datasContexto.length,14);assert.equal(r.datasContexto.at(-1),'2026-12-31');
 assert.deepEqual(r.domingosHerdados,['2027-01-03']);
 assert.equal(r.pessoas.length,3);assert.equal(r.pessoas.find(p=>p.matricula==='1').celulas[2].tipo,'FOLGA');
 assert.equal(r.pessoas.find(p=>p.matricula==='3').celulas[2].tipo,'INDEFINIDA');
 assert.equal(r.pessoas.find(p=>p.matricula==='2').celulas[3].tipo,'INDEFINIDA');
 assert.equal(JSON.stringify([anterior,atual]),antes);assert.equal(r.problemas.length,0);
 const conflito=fazer('2027-01-03','2027-01-31',['1']);conflito.pessoas[0].celulas[0].tipo='TRABALHA';
 assert.ok(combinarMoavi([anterior,conflito]).problemas.some(x=>x.data==='2027-01-03'));
 assert.throws(()=>combinarMoavi([anterior,{...atual,filial:'6'}]),/mesma filial/);
 assert.throws(()=>combinarMoavi([anterior,fazer('2027-01-05','2027-01-31',['1'])]),/Faltam datas/);
});

test('V438: conta os domingos anteriores e as folgas da semana que atravessa janeiro',async()=>{
 const {combinarMoavi,datasPeriodo}=await import('../setores/moavi/leitor.mjs');
 const {matricularMoavi,auditarMoavi}=await import('../setores/moavi/otimizador.mjs');
 const {criarHistorico,dadosHistorico}=await import('../setores/moavi/historico.mjs');
 const make=(inicio,fim)=>{const datas=datasPeriodo(inicio,fim);return {filial:'5',inicio,fim,datas,problemas:[],pessoas:[{matricula:'1',nome:'Fictício',grupo:'Mercearia',celulas:datas.map(data=>['2026-12-28','2026-12-29','2027-01-02'].includes(data)?{data,tipo:'FOLGA'}:{data,tipo:'TRABALHA',inicio:'06:00',fim:'14:20'})}]};};
 const r=matricularMoavi(combinarMoavi([make('2026-12-07','2027-01-03'),make('2027-01-04','2027-01-31')]),[{matricula:'1',nome:'Fictício',cargo:'Repositor',horario:'06:00-14:20'}]);
 const h=criarHistorico(r,{balancos:[],feriados:[]},'Mercearia');
 const audit=auditarMoavi(dadosHistorico(h),h.opcoes);
 assert.ok(audit.auditoria.folgas.some(x=>x.inicio==='2026-12-28'&&x.fim==='2027-01-03'&&x.total===3));
 assert.ok(audit.notaAntes[0]>=10,'terceiro domingo consecutivo entra na auditoria');
 assert.equal(audit.coberturaDepois.length,31);
 assert.equal(audit.pessoas[0].celulas.length,31);
 assert.equal(audit.pessoas[0].contextoAnterior.at(-1).data,'2026-12-31');
});


test('V441: CF no PDF é uma compensação de feriado, não DSR; outros códigos continuam pendentes',async()=>{
 const server=await servir(),url='http://127.0.0.1:'+server.address().port,b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage();
  await p.route('**/*',r=>r.request().url().startsWith(url)||r.request().url().startsWith('blob:')?r.continue():r.abort());
  await p.goto(url+'/setores/index.html');
  const res=await p.evaluate(async bytes=>{
   const pdfjs=await import('/setores/moavi/vendor/pdf.min.mjs');pdfjs.GlobalWorkerOptions.workerSrc='/setores/moavi/vendor/pdf.worker.min.mjs';
   const {lerMoavi,combinarMoavi}=await import('/setores/moavi/leitor.mjs');
   const {matricularMoavi,auditarMoavi}=await import('/setores/moavi/otimizador.mjs');
   const {criarHistorico,sugerirCompensacoesMoavi}=await import('/setores/moavi/historico.mjs');
   const ler=async a=>lerMoavi(new Uint8Array(a),pdfjs,(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;});
   const valid=await ler(bytes[0]),invalid=await ler(bytes[1]);
   const dados=matricularMoavi(combinarMoavi([valid]),[{matricula:'1000',nome:'PESSOA FICTICIA 0',cargo:'Repositor',horario:'06:00-14:20'}]);
   const cel=dados.pessoas[0].celulas[4];
   if(dados.problemas.length)return {problemas:dados.problemas.length,cel};
   const h=criarHistorico(dados,{feriados:['2027-01-04'],balancos:[]},'Mercearia');
   const prop=sugerirCompensacoesMoavi(h);
   const audit=auditarMoavi(dados,h.opcoes);
   return {problemas:dados.problemas.length,cel,origem:h.pessoas[0].celulas[4].feriadoOrigem,invalid:invalid.problemas.length,invalidTipo:invalid.pessoas[0].celulas[4].tipo,prop,audit:audit.coberturaDepois[4]};
  },[Array.from(pdfFixture([0],'0005',false,'2027-01-04','2027-01-31',false,{'0|4':'CF'})),Array.from(pdfFixture([0],'0005',false,'2027-01-04','2027-01-31',false,{'0|4':'ZZ'}))]);
  assert.equal(res.problemas,0);
  assert.deepEqual(res.cel,{data:'2027-01-08',tipo:'FERIADO',codigoMoavi:'CF'});
  assert.equal(res.invalid,1);assert.equal(res.invalidTipo,'INDEFINIDA');
  assert.equal(res.origem,'2027-01-04');assert.ok(res.prop.some(x=>x.tipo==='confirmada'&&x.data==='2027-01-08'));
  assert.equal(res.audit.total,0);assert.equal(res.audit.folgas,0);assert.equal(res.audit.compensatorias,1);
 }finally{await b.close();await new Promise(r=>server.close(r));}
});

test('V442: separa folgas duplas e triplas na virada domingo/segunda, mantendo 5×2 e cobertura',async()=>{
 const {otimizarMoavi}=await import('../setores/moavi/otimizador.mjs');
 // Equipe fictícia: quatro pessoas por horário, com rodízio dominical e folgas casadas importadas.
 let seed=4;const rand=n=>{seed=(1664525*seed+1013904223)>>>0;return seed%n;};
 const dados=fixtureAuditoria(Array.from({length:12},(_,i)=>{
  const h=[['06:00','14:20'],['10:00','18:20'],['14:00','22:20']][Math.floor(i/4)],folgas=[];
  for(let w=0;w<4;w++)if((i+w)%2===0)folgas.push(w*7+6,w*7+rand(6));else{const a=rand(6),b=(a+1+rand(5))%6;folgas.push(w*7+a,w*7+b);}
  return [...h,j=>folgas.includes(j)];
 }));
 const casadas=ps=>ps.reduce((n,p)=>n+p.celulas.filter((c,i)=>i>0&&c.tipo==='FOLGA'&&p.celulas[i-1].tipo==='FOLGA').length,0);
 assert.ok(casadas(dados.pessoas)>0);
 const anterior=JSON.stringify(dados),r=otimizarMoavi(dados,{fechamentoDomingo:'22:00'});
 assert.equal(casadas(r.pessoas),0,'não manter casadas quando há uma distribuição legal com cobertura');
 assert.equal(r.auditoria.folgas.length,0);
 assert.ok(r.coberturaDepois.every(d=>d.abertura>0&&d.intermediario>0&&d.fechamento>0&&d.postos.length===0));
 for(const p of r.pessoas)for(let w=0;w<4;w++)assert.equal(p.celulas.slice(w*7,w*7+7).filter(c=>c.tipo==='FOLGA').length,2);
 assert.equal(JSON.stringify(dados),anterior);
});
test('V442: folgas manuais consecutivas são preservadas e sinalizadas',async()=>{
 const {otimizarMoavi}=await import('../setores/moavi/otimizador.mjs');
 const dados=fixtureAuditoria([['06:00','14:20',j=>j%7===0||j%7===1],['06:00','14:20',j=>j%7===2||j%7===6]]);
 dados.pessoas[0].celulas[0].manual=true;dados.pessoas[0].celulas[1].manual=true;
 const r=otimizarMoavi(dados);
 assert.deepEqual(r.pessoas[0].celulas.slice(0,2),dados.pessoas[0].celulas.slice(0,2));
 assert.ok(r.auditoria.casadas.some(p=>p.matricula==='1'));
});

test('V442: domingo de 03/01 veio do mês anterior e permanece exatamente igual ao PDF; 10/01 em diante livre',async()=>{
 const {combinarMoavi,datasPeriodo,domingosHerdados}=await import('../setores/moavi/leitor.mjs');
 const {matricularMoavi,otimizarMoavi}=await import('../setores/moavi/otimizador.mjs');
 const {criarHistorico,dadosHistorico,editarCelula}=await import('../setores/moavi/historico.mjs');
 const quadro=Array.from({length:12},(_,i)=>({matricula:String(i+1),nome:'Pessoa '+(i+1),cargo:'Repositor',horario:[['06:00','14:20'],['10:00','18:20'],['14:00','22:20']][Math.floor(i/4)].join('-')}));
 const make=(inicio,fim)=>{
  const datas=datasPeriodo(inicio,fim);
  return {filial:'5',inicio,fim,datas,problemas:[],pessoas:quadro.map((p,i)=>{
   const [entrada,saida]=p.horario.split('-');
   return {matricula:p.matricula,nome:p.nome,grupo:'Mercearia',celulas:datas.map(data=>{
    const wd=new Date(data+'T12:00:00Z').getUTCDay(),off=wd===0&&i%2===1||wd===2||wd===4&&i%2===0;
    return off?{data,tipo:'FOLGA'}:{data,tipo:'TRABALHA',inicio:entrada,fim:saida};
   })};
  })};
 };
 const entrada=combinarMoavi([make('2026-12-14','2027-01-03'),make('2027-01-04','2027-01-31')]);
 assert.deepEqual(domingosHerdados(entrada),['2027-01-03']);
 assert.deepEqual(domingosHerdados(combinarMoavi([make('2027-01-01','2027-01-31')])),[]);
 const d=matricularMoavi(entrada,quadro),ops={balancos:[],feriados:[],fechamentoDomingo:'22:00'},h=criarHistorico(d,ops,'Mercearia'),i=h.datas.indexOf('2027-01-03');
 const orig=h.original.map(p=>p.celulas[i]);
 const r=otimizarMoavi(d,ops);assert.deepEqual(r.pessoas.map(p=>p.celulas[i]),orig);
 // Uma escala otimizada na versão anterior pode ter alterado o domingo herdado.
 // Restaurar somente na ação Otimizar; o PDF original e o histórico não sofrem mutação.
 delete h.domingosHerdados;assert.deepEqual(domingosHerdados(h),['2027-01-03']);
 h.pessoas[0].celulas[i]={data:'2027-01-03',tipo:'FOLGA'};
 assert.throws(()=>editarCelula(h,'1','2027-01-03','FOLGA'),/domingo herdado/);
 const antes=JSON.stringify(h),novo=otimizarMoavi(dadosHistorico(h),ops);
 assert.equal(JSON.stringify(h),antes);
 assert.deepEqual(novo.pessoas.map(p=>p.celulas[i]),orig);
 assert.ok(novo.alteracoes.some(x=>x.data==='2027-01-03'&&x.matricula==='1'&&x.depois.tipo==='TRABALHA'));
 assert.ok(novo.alteracoes.some(x=>x.data==='2027-01-10'||x.data==='2027-01-17'||x.data==='2027-01-24'||x.data==='2027-01-31'));
});


test('V443: duas equipes 1×1 completas por horário, apesar do balanço, com cobertura diária e 5×2',async()=>{
 const {otimizarMoavi}=await import('../setores/moavi/otimizador.mjs');
 const dados=fixtureAuditoria(Array.from({length:12},(_,i)=>{
  const h=[['06:00','14:20'],['10:00','18:20'],['14:00','22:20']][Math.floor(i/4)];
  return [...h,j=>(j%7===6&&i%4<3&&j!==20)||j%7===i%5||(j%7===(i+2)%5&&i%4===3)];
 }));
 const antes=JSON.stringify(dados),r=otimizarMoavi(dados,{fechamentoDomingo:'20:20',balancos:['2027-01-24']});
 const equipes=[6,13,27].map(j=>r.pessoas.filter(p=>p.celulas[j].tipo==='TRABALHA'));
 for(const e of equipes){assert.equal(e.length,6);for(const h of ['06:00','10:00','14:00'])assert.equal(e.filter(p=>p.habitual.inicio===h).length,2);}
 assert.deepEqual(equipes[0].map(p=>p.matricula),equipes[2].map(p=>p.matricula));
 assert.ok(equipes[1].every(p=>!equipes[0].includes(p)));
 assert.ok(r.coberturaDepois.every(d=>d.abertura&&d.intermediario&&d.fechamento));
 assert.equal(r.auditoria.folgas.length,0);assert.equal(r.auditoria.cobertura.length,0);
 assert.deepEqual(r.pessoas.map(p=>p.celulas[20]),dados.pessoas.map(p=>p.celulas[20]));assert.equal(JSON.stringify(dados),antes);
});

test('V444: reproduz os totais do Açougue em equipe fictícia e usa poucos DSR no feriado sem alterar balanço',async()=>{
 const {otimizarMoavi}=await import('../setores/moavi/otimizador.mjs');
 const datas=Array.from({length:7},(_,i)=>'2027-01-'+(18+i));
 const saldo=[11,12,0,11,3,4],pessoas=Array.from({length:23},(_,i)=>{
  const inicio=['06:00','10:00','14:00'][i%3],fim=['14:20','18:20','22:20'][i%3];
  const n=i<5?1:2,folgas=saldo.map((v,j)=>({v,j})).sort((a,b)=>b.v-a.v).slice(0,n).map(x=>x.j);
  for(const j of folgas)saldo[j]--;
  return {matricula:String(i+1),nome:'Fictício '+i,cargo:'Açougueiro',habitual:{inicio,fim},fixas:[],bloqueado:false,
   celulas:datas.map((data,j)=>folgas.includes(j)||j===6&&i<5?{data,tipo:'FOLGA'}:{data,tipo:'TRABALHA',inicio,fim})};
 });
 assert.deepEqual(saldo,[0,0,0,0,0,0]);
 const dados={datas,pessoas,problemas:[]},antes=JSON.stringify(dados);
 const r=otimizarMoavi(dados,{balancos:[datas[6]],feriados:[datas[2]]});
 const cont=r.coberturaDepois.map(d=>d.folgas);
 console.log('V444 exemplo fictício:',r.coberturaAntes.map(d=>d.folgas),'→',cont);
 assert.deepEqual(r.coberturaAntes.map(d=>d.folgas),[11,12,0,11,3,4,5]);
 assert.ok(cont[2]>0&&cont[2]<=4,'poucos DSR no feriado: '+cont);
 assert.ok(Math.max(...cont.slice(0,6))<=9,'reduzir os picos: '+cont);
 assert.ok(cont[4]<cont[0]&&cont[5]<cont[1],'sexta e sábado preservados: '+cont);
 assert.equal(r.auditoria.folgas.length,0);assert.equal(r.auditoria.cobertura.length,0);
 assert.deepEqual(r.pessoas.map(p=>p.celulas[6]),pessoas.map(p=>p.celulas[6]));
 assert.equal(JSON.stringify(dados),antes);
});

test('V444: só usa feriado aberto, não desfaz DSR manual ou compensação e não cria DSR extra',async()=>{
 const {otimizarMoavi}=await import('../setores/moavi/otimizador.mjs');
 const dados=fixtureAuditoria(Array.from({length:12},(_,i)=>{
  const h=[['06:00','14:20'],['10:00','18:20'],['14:00','22:20']][i%3];
  return [...h,j=>j%7===0||j%7===1];
 }));
 const d=dados.datas[2],fechado=dados.datas[9];
 // Feriado do primeiro ciclo aberto, DSR manual + compensação vinculada.
 const p=dados.pessoas;
 p[0].celulas[2]={data:d,tipo:'FOLGA',manual:true};
 p[0].celulas[1]={data:dados.datas[1],tipo:'TRABALHA',...p[0].habitual};
 p[1].celulas[4]={data:dados.datas[4],tipo:'FERIADO',feriadoOrigem:d};
 // Um feriado fechado, nenhuma pessoa trabalhando.
 for(const a of p)a.celulas[9]={data:fechado,tipo:'FERIADO'};
 const r=otimizarMoavi(dados,{feriados:[d,fechado],fechamentoDomingo:'22:00'});
 assert.deepEqual(r.pessoas[0].celulas[2],p[0].celulas[2]);
 assert.deepEqual(r.pessoas[1].celulas[2],p[1].celulas[2]);
 assert.deepEqual(r.pessoas[1].celulas[4],p[1].celulas[4]);
 assert.deepEqual(r.pessoas.map(a=>a.celulas[9]),p.map(a=>a.celulas[9]));
 assert.ok(r.coberturaDepois[2].folgas<=2);
 for(const a of r.pessoas)for(let j=0;j<28;j+=7)assert.equal(a.celulas.slice(j,j+7).filter(c=>c.tipo==='FOLGA').length,2);
 const r2=otimizarMoavi({...dados,pessoas:r.pessoas},{feriados:[d,fechado],fechamentoDomingo:'22:00'});
 assert.ok(r2.coberturaDepois[2].folgas<=2);
 assert.deepEqual(r2.pessoas[0].celulas[2],p[0].celulas[2]);
});

test('V445: auditoria indica sequência de 21 a 28 e motor troca DSR sem mexer no balanço',async()=>{
 const {otimizarMoavi,auditarMoavi}=await import('../setores/moavi/otimizador.mjs');
 // Caso sintético: duas folgas por semana, mas oito dias consecutivos na virada.
 const dados=fixtureAuditoria(Array.from({length:12},(_,i)=>{
  const h=[['06:00','14:20'],['10:00','18:20'],['14:00','22:20']][i%3];
  return [...h,j=>i===0?[0,2,11,13].includes(j):j%7===(i%5)||j%7===(i%2?6:(i+2)%5)];
 }),'2027-01-18',14);
 const ops={balancos:['2027-01-24'],feriados:['2027-01-20'],fechamentoDomingo:'20:20'};
 const a=auditarMoavi(dados,ops);
 assert.deepEqual(a.auditoria.jornadas.find(x=>x.matricula==='1'),{matricula:'1',nome:'Fictício 1',inicio:'2027-01-21',fim:'2027-01-28',dias:8});
 assert.equal(a.auditoria.pronta,false);
 const r=otimizarMoavi(dados,ops);
 assert.equal(r.auditoria.jornadas.length,0);
 for(const p of r.pessoas)for(let i=0;i<14;i+=7)assert.equal(p.celulas.slice(i,i+7).filter(c=>c.tipo==='FOLGA').length,2);
 assert.deepEqual(r.pessoas.map(p=>p.celulas[6]),dados.pessoas.map(p=>p.celulas[6]));
 assert.equal(r.auditoria.cobertura.length,0);
});

test('V445: sequência protegida não é escondida nem marcada pronta',async()=>{
 const {otimizarMoavi}=await import('../setores/moavi/otimizador.mjs');
 const dados=fixtureAuditoria([['06:00','14:20',j=>[0,2,11,13].includes(j)]],'2027-01-18',14);
 for(const c of dados.pessoas[0].celulas)c.manual=true;
 const r=otimizarMoavi(dados,{balancos:['2027-01-24']});
 assert.equal(r.auditoria.pronta,false);
 assert.equal(r.auditoria.jornadas[0].dias,8);
 assert.deepEqual(r.pessoas,dados.pessoas);
 assert.ok(r.avisos.some(x=>x.includes('seis ou mais')));
});

test('V445: liderança da Moavi forma dois grupos 1×1, de uma até cinco pessoas',async()=>{
 const {otimizarMoavi}=await import('../setores/moavi/otimizador.mjs');
 for(const n of [1,2,3,4,5]){
  const dados=fixtureAuditoria(Array.from({length:12+n},(_,i)=>{
   const lider=i>=12,h=[['06:00','14:20'],['10:00','18:20'],['14:00','22:20']][lider?0:Math.floor(i/4)];
   const offDom=!lider&&i%2===0;
   return [...h,j=>j%7===6?offDom:j%7===i%5||!offDom&&j%7===(i+2)%5];
  }));
  dados.pessoas.forEach((p,i)=>{if(i>=12){p.lider=true;p.cargo=['Encarregado','Subencarregado','Líder'][i%3];}});
  const antes=JSON.stringify(dados),r=otimizarMoavi(dados,{horariosDomingo:[['06:00','14:20'],['10:00','18:20'],['14:00','22:20']]});
  const times=[6,13,20,27].map(i=>r.pessoas.filter(p=>p.lider&&p.celulas[i].tipo==='TRABALHA').map(p=>p.matricula));
  for(const t of times)assert.ok(t.length>=Math.floor(n/2)&&t.length<=Math.ceil(n/2),JSON.stringify({n,times}));
  assert.equal(times[0].length+times[1].length,n);
  assert.ok(times[0].every(x=>!times[1].includes(x)),JSON.stringify({n,times}));
  assert.deepEqual(times[0],times[2]);assert.deepEqual(times[1],times[3]);
  assert.equal(r.auditoria.cobertura.length,0);assert.equal(r.auditoria.folgas.length,0);
  assert.equal(JSON.stringify(dados),antes);
 }
});

test('V446: auditoria identifica 1×1, pós-balanço, Fxx inválida, e mantém pendência mesmo com folgas e cobertura válidas',async()=>{
 const {auditarMoavi}=await import('../setores/moavi/otimizador.mjs');
 const dados=fixtureAuditoria(Array.from({length:8},(_,i)=>{
  const h=i<4?['06:00','14:20']:['14:00','22:20'],folgas=[[0,3],[1,4],[2,5],[0,4]][i%4];
  return [...h,j=>folgas.includes(j%7)];
 }),'2027-01-04',14);
 dados.pessoas.forEach(p=>p.celulas.forEach(c=>c.manual=true));
 const op={balancos:[],feriados:[]};
 const a=auditarMoavi(dados,op).auditoria;
 assert.equal(a.pronta,false);assert.equal(a.folgas.length,0);assert.equal(a.cobertura.length,0);
 assert.ok(a.pendencias.some(x=>x.tipo==='rodizio'&&x.motivo.includes('fora da divisão 1×1')));
 assert.ok(a.pendencias.some(x=>x.tipo==='rodizio'&&x.nome));
 const p=dados.pessoas[0];p.cargo='Auxiliar de Processamento de Dados';
 const pos=auditarMoavi(dados,{...op,balancos:['2027-01-10']}).auditoria;
 assert.ok(pos.pendencias.some(x=>x.tipo==='pos-balanco'&&x.data==='2027-01-11'&&x.matricula===p.matricula));
 // F5 existente sem trabalho em 05/01 é erro obrigatório mesmo com 2 DSR.
 p.celulas[1]={data:'2027-01-05',tipo:'FERIADO',manual:true};
 p.celulas[2]={data:'2027-01-06',tipo:'FERIADO',feriadoOrigem:'2027-01-05',manual:true};
 const conf=auditarMoavi(dados,{...op,feriados:['2027-01-05']}).auditoria;
 assert.ok(conf.pendencias.some(x=>x.tipo==='compensacao'&&x.data==='2027-01-06'));
 assert.equal(conf.pronta,false);
});

test('V446: importação usa as mesmas famílias funcionais de liderança e CPD',async()=>{
 const {matricularMoavi}=await import('../setores/moavi/otimizador.mjs');
 const cargos=['Auxiliar de Processamento de Dados','Assistente de CPD','Auxiliar de CPD','Caixa Geral','Auxiliar de Caixa Geral','ENC.DE COZINHA','SUB ENC DE LATICINIOS'];
 const quadro=cargos.map((cargo,i)=>({matricula:String(i+1),nome:'Pessoa '+i,cargo,horario:'06:00-14:20'}));
 const entrada={problemas:[],pessoas:quadro.map(p=>({matricula:p.matricula,nome:p.nome,celulas:[{data:'2027-01-04',tipo:'TRABALHA',inicio:'06:00',fim:'14:20'}]}))};
 const p=matricularMoavi(entrada,quadro).pessoas;
 assert.deepEqual(p.map(x=>x.lider),[true,true,true,true,false,true,true]);
 assert.deepEqual(p.map(x=>x.cpd),[true,true,true,false,false,false,false]);
});

test('V446: motor pode corrigir trabalho em folga fixa sem mudar as duas folgas da semana',async()=>{
 const {otimizarMoavi}=await import('../setores/moavi/otimizador.mjs');
 const dados=fixtureAuditoria(Array.from({length:8},(_,i)=>{
  const h=i<4?['06:00','14:20']:['14:00','22:20'],f=[[0,3],[1,4],[2,5],[0,4]][i%4];
  return [...h,j=>{const w=j%7,folgaDom=i%2===Math.floor(j/7);return w===6?folgaDom:f.slice(0,folgaDom?1:2).includes(w);}];
 }),'2027-01-04',14);
 dados.pessoas[0].fixas=[3];
 const r=otimizarMoavi(dados,{feriados:[],balancos:[]});
 assert.equal(r.pessoas[0].celulas[2].tipo,'FOLGA');assert.equal(r.pessoas[0].celulas[9].tipo,'FOLGA');
 assert.equal(r.auditoria.folgas.length,0);
 assert.equal(r.auditoria.pendencias.some(x=>x.tipo==='folga-fixa'),false);
});

test('V446: manutenção com quadro pequeno aceita um por domingo; feriado fechado não exige cobertura',async()=>{
 const {auditarMoavi}=await import('../setores/moavi/otimizador.mjs');
 const dados=fixtureAuditoria([['06:00','14:20',j=>j%7===1||j===6||j===10],['14:00','22:20',j=>j%7===2||j===4||j===13]],'2027-01-04',14);
 dados.setor='Manutenção';
 dados.pessoas.forEach(p=>p.celulas[7]={data:'2027-01-11',tipo:'FERIADO'});
 const op={feriados:['2027-01-11'],feriadosFechados:['2027-01-11'],balancos:[]};
 const r=auditarMoavi(dados,op);
 for(const d of ['2027-01-10','2027-01-17','2027-01-11'])assert.equal(r.auditoria.cobertura.some(x=>x.data===d),false);
 assert.equal(r.coberturaDepois.find(x=>x.data==='2027-01-10').total,1);
 const aberto=auditarMoavi(dados,{...op,feriadosFechados:[]});
 assert.ok(aberto.auditoria.cobertura.some(x=>x.data==='2027-01-11'));
 const outro=auditarMoavi({...dados,setor:'Mercearia'},op);
 assert.ok(outro.auditoria.cobertura.some(x=>x.data==='2027-01-10'));
});

test('V447: A da Moavi é afastamento apenas naquele dia, inclusive no domingo herdado',async()=>{
 const server=await servir(),url='http://127.0.0.1:'+server.address().port,b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage();await p.route('**/*',r=>r.request().url().startsWith(url)||r.request().url().startsWith('blob:')?r.continue():r.abort());
  await p.goto(url+'/setores/index.html');
  const res=await p.evaluate(async bytes=>{
   const pdfjs=await import('/setores/moavi/vendor/pdf.min.mjs');pdfjs.GlobalWorkerOptions.workerSrc='/setores/moavi/vendor/pdf.worker.min.mjs';
   const {lerMoavi,combinarMoavi}=await import('/setores/moavi/leitor.mjs');
   const {matricularMoavi}=await import('/setores/moavi/otimizador.mjs');
   const {criarHistorico,conferirHistorico,otimizarHistorico}=await import('/setores/moavi/historico.mjs');
   const ler=async a=>lerMoavi(new Uint8Array(a),pdfjs,(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;});
   const old=await ler(bytes[0]),next=await ler(bytes[1]),unknown=await ler(bytes[2]);
   const dados=matricularMoavi(combinarMoavi([old,next]),[0,1,2,3].map(i=>({matricula:String(1000+i),nome:'PESSOA FICTICIA '+i,cargo:'Repositor',horario:'06:00-14:20',domingoInapto:i===0})));
   if(dados.problemas.length)return {problemas:dados.problemas};
   const op={feriados:[],balancos:['2027-01-24'],abertura:'06:00',fechamento:'14:00',fechamentoDomingo:'14:00'};
   const h=criarHistorico(dados,op,'Mercearia'),pes=h.pessoas[0],audit=conferirHistorico(h),prop=otimizarHistorico(h);
   return {problemas:dados.problemas,af:pes.celulas.filter(c=>c.tipo==='AF').map(c=>c.data),contexto:pes.contextoAnterior.filter(c=>c.tipo==='AF').map(c=>c.data),retorno:pes.celulas.find(c=>c.data==='2027-01-04').tipo,bloqueado:pes.bloqueado,inapto:pes.domingoInapto,divergencias:dados.divergencias.map(d=>d.motivo),pend:audit.auditoria.pendencias.filter(x=>x.tipo==='domingo-inapto').length,pronta:audit.auditoria.pronta,propAF:prop.pessoas[0].celulas.filter(c=>c.tipo==='AF').map(c=>c.data),unknown:unknown.problemas.length};
  },[Array.from(pdfFixture([0,1,2,3],'0005',false,'2026-12-28','2027-01-03',false,{'0|1':'A','0|6':'A'})),Array.from(pdfFixture([0,1,2,3],'0005',false,'2027-01-04','2027-01-31',false,{'0|7':'A'})),Array.from(pdfFixture([0],'0005',false,'2027-01-04','2027-01-31',false,{'0|4':'ZZ'}))]);
  assert.deepEqual(res.problemas,[]);
  assert.deepEqual(res.af,['2027-01-03','2027-01-11']);assert.deepEqual(res.contexto,['2026-12-29']);
  assert.equal(res.retorno,'TRABALHA');assert.equal(res.bloqueado,false);
  assert.equal(res.inapto,true);assert.ok(res.divergencias.some(x=>/restrição dominical/.test(x)));assert.ok(res.pend>0);assert.equal(res.pronta,false);
  assert.deepEqual(res.propAF,res.af);assert.equal(res.unknown,1);
 }finally{await b.close();await new Promise(r=>server.close(r));}
});

test('V453: importar copia a escala da Moavi célula por célula; só Otimizar folgas redistribui',async()=>{
 const server=await servir(),url='http://127.0.0.1:'+server.address().port,b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const ctx=await b.newContext({viewport:{width:1280,height:900},serviceWorkers:'block'}),p=await ctx.newPage(),erros=[];
  p.on('pageerror',e=>erros.push(e.message));
  await p.route('**/*',r=>r.request().url().startsWith(url)||r.request().url().startsWith('blob:')?r.continue():r.abort());
  await p.goto(url+'/setores/index.html');
  await p.locator('#comeceFechar:visible').click({timeout:2500}).catch(()=>{});
  await p.locator('[data-home-setor="Mercearia"]').evaluate(el=>el.click());
  await p.locator('.is-abrir:visible').first().evaluate(el=>el.click());
  await p.locator('#arquivoTxt').setInputFiles({name:'Equipe_Mercearia.txt',mimeType:'text/plain',buffer:Buffer.from(testeTXT)});
  await p.waitForFunction(()=>equipe.length===10&&window.v246Balancos);
  await p.evaluate(()=>{escalaSync.registrarImportacaoFPRE('05',equipe.map(f=>f.matricula));$('ano').value='2027';$('mes').value='0';$('mes').dispatchEvent(new Event('change',{bubbles:true}));window.v246Balancos.escolher(2027,0,24);});

  // Gabarito calculado pela regra do PDF fictício, sem usar o leitor nem o motor do app.
  // Pessoa 0 fica afastada em 06/01 e pessoa 1 tem compensação (CF) em 22/01.
  const ids=[4,0,8,6,2,1,7,3,5],codigos={'0|2':'A','1|18':'CF'},gabarito={};
  for(const i of ids)for(let k=0;k<28;k++){
   const dow=k%7,w=Math.floor(k/7),dom=(Math.floor(i/2)+w)%2===0,a=Math.floor(i/2)%2===0;
   const data=new Date(Date.UTC(2027,0,4+k)).toISOString().slice(0,10);
   gabarito[(1000+i)+'|'+data]=codigos[i+'|'+k]==='A'?'AF':codigos[i+'|'+k]==='CF'?'FERIADO':i===8?'FERIAS':dow===6&&!dom||dow===1||dow===2&&dom?'FOLGA':a?'06:00-14:20':'14:00-22:20';
  }
  const naTela=()=>p.evaluate(()=>{
   const rot={trab:'T',dom:'T',ftrab:'T',dsr:'FOLGA',fdom:'FOLGA',ffol:'FERIADO',ferias:'FERIAS',af:'AF'},dados={},tela={};
   for(const x of estadoFinalMes.moavi.pessoas)for(const c of x.celulas){
    const k=x.matricula+'|'+c.data,i=equipe.findIndex(f=>String(f.matricula)===x.matricula),[a,m,d]=c.data.split('-').map(Number);
    dados[k]=c.tipo==='TRABALHA'?c.inicio+'-'+c.fim:c.tipo;tela[k]=rot[statusDiaSet(i,new Date(a,m-1,d))]||'?';
   }return {dados,tela};
  });
  const tipos=g=>Object.fromEntries(Object.entries(g).map(([k,v])=>[k,/^\d/.test(v)?'T':v]));
  // V455: nomes na mesma posição do PDF; quem está só na FPRE815 (9) fica no fim.
  const nomes=id=>p.locator(id+' tbody tr td:first-child').allTextContents();
  const mesmaOrdem=async quando=>{for(const id of ['#tabelaEscala','#previaTabelaFolgas'])assert.deepEqual(await nomes(id),[...ids,9].map(i=>'PESSOA FICTICIA '+i),id+' '+quando);
   assert.deepEqual(await p.evaluate(()=>equipe.map(f=>f.nome)),[...ids,9].map(i=>'PESSOA FICTICIA '+i),'equipe (Excel) '+quando);};
  const igualMoavi=async quando=>{await mesmaOrdem(quando);const r=await naTela();assert.deepEqual(r.dados,gabarito,'dados '+quando);assert.deepEqual(r.tela,tipos(gabarito),'tela '+quando);};

  await p.locator('#btnMenu').evaluate(el=>el.click());await p.locator('#menuOtimizarMoavi').evaluate(el=>el.click());
  const dlg=p.locator('dialog.moavi-dialog');
  await dlg.locator('input[type=file]').setInputFiles([{name:'m.pdf',mimeType:'application/pdf',buffer:pdfFixture(ids,'0005',false,'2027-01-04','2027-01-31',false,codigos)}]);
  await dlg.getByRole('button',{name:/Ler PDFs/}).click();
  await dlg.getByRole('button',{name:/Abrir na tabela mensal/}).waitFor({timeout:25000});
  assert.equal(await dlg.getByRole('button',{name:/proposta|otimizar/i}).count(),0,'a importação não oferece outra escala');
  p.once('dialog',d=>d.accept());await dlg.getByRole('button',{name:/Abrir na tabela mensal/}).click();
  await p.waitForFunction(()=>!!window.v437HistoricoMoavi?.()?.auditoria);
  await igualMoavi('ao importar');

  // Gerar escala (botão dos passos, menu e atalho) não pode mexer na escala importada.
  await p.evaluate(()=>{$('otimizarFolgasAviso').textContent='';$('btnGerar').click();});
  await p.waitForFunction(()=>$('otimizarFolgasAviso').textContent!==''&&!$('btnOtimizarFolgas').disabled);
  await igualMoavi('depois de Gerar escala');
  assert.match(await p.locator('#otimizarFolgasAviso').textContent(),/Otimizar folgas/);

  // Guardar, abrir de novo e esperar as rotinas automáticas: continua igual.
  await p.evaluate(()=>window.escalaSyncAdapter.restaurar(JSON.parse(JSON.stringify(window.v147MontarProjeto()))));
  await p.waitForTimeout(1500);await igualMoavi('depois de reabrir');

  await p.locator('#btnOtimizarFolgas').evaluate(el=>el.click());
  await p.waitForFunction(()=>/ajustes aplicados/.test($('otimizarFolgasAviso').textContent));
  assert.notDeepEqual((await naTela()).dados,gabarito,'Otimizar folgas redistribui');
  await mesmaOrdem('depois de otimizar');
  assert.deepEqual(erros,[]);
 }finally{await b.close();await new Promise(r=>server.close(r));}
});

test('V455: com mais de um PDF, a posição dos nomes segue o PDF do mês aberto',async()=>{
 const {combinarMoavi,datasPeriodo}=await import('../setores/moavi/leitor.mjs');
 const pdf=(inicio,fim,mats)=>{const datas=datasPeriodo(inicio,fim);return {filial:'5',inicio,fim,datas,problemas:[],pessoas:mats.map(m=>({matricula:m,nome:'Pessoa '+m,grupo:'Mercearia',celulas:datas.map(data=>({data,tipo:'FOLGA'}))}))};};
 const dez=pdf('2026-12-07','2027-01-03',['1','2','3','9']),jan=pdf('2027-01-04','2027-01-31',['3','7','1']),janB=pdf('2027-01-04','2027-01-31',['5','2']);
 // 9 só está no PDF anterior: fica depois de todos do mês aberto.
 for(const lote of [[dez,jan,janB],[jan,dez,janB]])assert.deepEqual(combinarMoavi(lote).pessoas.map(p=>p.matricula),['3','7','1','5','2','9']);
});
