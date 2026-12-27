'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

test('Setores: imprimir tabela limpa e totais de folgas em folha separada', async () => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  try {
    const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
    await page.route('https://**', route => route.abort());
    await page.goto(pathToFileURL(process.env.ESCALA_HTML || path.join(__dirname, '../setores/index.html')).href);
    await page.locator('#comeceFechar:visible').click({ timeout: 1600 }).catch(() => {});
    await page.locator('[data-home-setor="FLV"]').evaluate(el => el.click());
    await page.locator('.is-abrir:visible').first().evaluate(el => el.click());
    await page.evaluate(() => {
      // Resultado sintético; nenhum roster nem acesso à nuvem.
      const byId = id => document.getElementById(id);
      const dias = Array.from({ length: 31 }, (_, i) => '<th>'+ (i+1) +'</th>').join('');
      const linhas = Array.from({ length: 5 }, (_, i) => '<tr><td>Pessoa exemplo '+(i+1)+'</td><td>Repositor</td><td>FLV</td>'+
        Array.from({ length: 31 }, (_, d) => '<td>'+(d===30?'DSR':'')+'</td>').join('')+'</tr>').join('');
      byId('tabelaEscala').innerHTML = '<thead><tr><th>Funcionário</th><th>Cargo</th><th>Setor</th>'+dias+
        '</tr></thead><tbody>'+linhas+'</tbody>';
      byId('tabelaCard').style.display = byId('domingosCard').style.display = 'block';
      byId('domingosArea').innerHTML = '<div class="sun-card">CARTAO SINTETICO</div>';
      byId('tabelaCard').insertAdjacentHTML('beforeend',
        '<div id="avisoTeste" class="v217-lembra falta">AVISO AMARELO <button>Baixar uma cópia</button></div>');
      byId('mes').value='0';byId('ano').value='2027';
      ultimaEscala = { mes: 0, ano: 2027, setor: byId('setorSelecionado').value };
      folgasDaTabelaMensal = { mes: 0, ano: 2027, porDia: Array.from({ length: 32 }, (_, d) => d % 6) };
      window.print = () => { window.printSolicitado = true; };
      document.querySelector('[data-action="print"]').click();
    });
    await page.waitForFunction(() => window.printSolicitado === true, null, { timeout: 5000 });
    const aviso = page.locator('#avisoTeste');
    assert.equal(await aviso.isVisible(), true, 'o aviso continua na tela');
    assert.equal(await page.locator('#domingosCard').isVisible(), true);
    const folha = page.locator('#v404FolgasPrint');
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    assert.equal(await folha.isVisible(), false, 'o relatório separado é só para impressão');
    await page.emulateMedia({ media: 'print' });
    for (const selector of ['#printHead','#tabelaCard .section-title','#tabelaCard .v384-legenda-pdf','#tabelaEscala th:last-child'])
      assert.equal(await page.locator(selector).isVisible(), true, selector);
    for (const selector of ['#avisoTeste','#v217Lembrete','#domingosCard','#tabelaCard .actions','#otimizarFolgasArea','#validacao'])
      assert.equal(await page.locator(selector).isVisible(), false, selector);
    assert.equal(await page.locator('#tabelaEscala th:last-child').textContent(), '31');
    assert.equal(await page.locator('#tabelaEscala thead').evaluate(el => getComputedStyle(el).display), 'table-header-group');
    assert.equal(await folha.isVisible(), true);
    assert.equal(await folha.evaluate(el => getComputedStyle(el).breakBefore), 'page');
    assert.equal(await folha.locator('tbody tr').count(), 5);
    assert.equal(await folha.locator('tbody tr').first().locator('td').first().textContent(), '—');
    assert.equal(await folha.locator('[data-dia="6"] b').textContent(), '0');
    assert.equal(await folha.locator('[data-dia="31"] b').textContent(), '1');
    assert.deepEqual(await folha.locator('td[data-dia]').evaluateAll(els => els.map(el => +el.querySelector('b').textContent)),
      Array.from({ length: 31 }, (_, i) => (i+1)%6));
    if (process.env.ESCALA_PDF_TESTE)
      await page.pdf({ path: process.env.ESCALA_PDF_TESTE, preferCSSPageSize: true, printBackground: true });
    await page.evaluate(() => {
      folgasDaTabelaMensal.mes=1;
      window.dispatchEvent(new Event('beforeprint'));
    });
    assert.equal(await folha.isVisible(), false, 'não imprime totais de outro mês');
    await page.emulateMedia({ media: 'screen' });
    assert.equal(await aviso.isVisible(), true, 'o aviso volta a aparecer após a impressão');
  } finally {
    await browser.close();
  }
});

test('V433: AF aparece como ausência no mês/PDF e empréstimo só aparece no setor de destino', async()=>{
  const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const page=await browser.newPage();
    const erros=[]; page.on('pageerror', e=>erros.push(e.message));
    await page.route('https://**', r=>r.abort());
    await page.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
    const r=await page.evaluate(()=>{
      const mk=(nome,matricula,setor,situacao,extra={})=>({nome,matricula,setor,situacao,cargo:'Balconista',horario:'06:00-14:20',turno:'ABERTURA',folgaFixa:2,aptoDomingo:situacao==='A',...extra});
      todasEquipes=[mk('Pessoa AF Teste','9001','Açougue','AF'),mk('Pessoa EP Teste','9002','Açougue','EP',{setorEmprestimo:'Padaria'}),mk('Pessoa Ativa','9003','Açougue','A'),mk('Pessoa Ferias','9004','Padaria','A')];
      trabalhoDomingo={};trabalhoFeriado={};folgasCompensatorias={};descansosDomingo={};
      ultimaEscala=null;
      window.estaDeFeriasNaData=i=>equipe[i]?.matricula==='9004';
      const mostra=setor=>{
        $('setorSelecionado').value=setor;$('mes').value='1';$('ano').value='2027';equipe=equipeDoSetor(setor);
        renderTabela(1,2027,0);
        const linhas=[...$('tabelaEscala').querySelectorAll('tbody tr')].map(tr=>({nome:tr.cells[0].textContent,estados:[...tr.cells].slice(3).map(td=>td.textContent)}));
        return {linhas,totais:[...folgasDaTabelaMensal.porDia],equipe:equipe.map(f=>({matricula:f.matricula,situacao:f.situacao}))};
      };
      const origem=mostra('Açougue'), destino=mostra('Padaria');
      mostra('Açougue');
      return {origem,destino,unico:todasEquipes.filter(f=>f.matricula==='9002').length,legenda:document.querySelector('.v384-legenda-pdf').textContent};
    });
    const af=r.origem.linhas.find(x=>x.nome==='PESSOA AF TESTE');
    assert.deepEqual(af.estados,Array(28).fill('AF'));
    assert.ok(!r.origem.linhas.some(x=>x.nome==='PESSOA EP TESTE'));
    assert.equal(r.destino.linhas.filter(x=>x.nome==='PESSOA EP TESTE').length,1);
    assert.equal(r.destino.equipe.find(x=>x.matricula==='9002').situacao,'A');
    assert.deepEqual(r.destino.linhas.find(x=>x.nome==='PESSOA FERIAS').estados,Array(28).fill('FÉRIAS'));
    assert.equal(r.origem.totais[7],1,'AF não conta como folga normal');
    assert.equal(r.unico,1,'cadastro não duplica nem apaga o emprestado');
    assert.match(r.legenda,/AF: afastado/);
    await page.evaluate(()=>window.v45GotoStep?.(5,false));
    await page.emulateMedia({media:'print'});
    const linha=page.locator('#tabelaEscala tbody tr').filter({hasText:'PESSOA AF TESTE'});
    assert.equal(await linha.locator('td.ferias').count(),28);
    assert.equal(await linha.locator('td.ferias').first().textContent(),'AF');
    assert.deepEqual(erros,[]);
  }finally{await browser.close();}
});

test('V449: imprime múltiplos cargos com totais filtrados e mantém a escala completa na tela',async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage({viewport:{width:1100,height:900}});const erros=[];
  p.on('pageerror',e=>erros.push(e.message));
  await p.route('https://**',r=>r.abort());
  await p.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
  await p.locator('#comeceFechar:visible').click({timeout:1600}).catch(()=>{});
  await p.locator('[data-home-setor="Frente de Loja"]').evaluate(el=>el.click());
  await p.locator('.is-abrir:visible').first().evaluate(el=>el.click());
  await p.evaluate(()=>{
    const cargos=['Operador de Caixa','Operadora de Caixa B','Fiscal de Caixa','Encarregado de Frente de Loja','Subencarregada de Frente de Loja','Repositor','Líder de setor','Caixa Geral'];
    equipe=cargos.map((cargo,i)=>({nome:'Pessoa '+i,matricula:String(1234+i),cargo,setor:$('setorSelecionado').value,situacao:'A',turno:'ABERTURA',horario:'06:00-14:20',folgaPendente:true}));
    $('mes').value='0';$('ano').value='2027';
    ultimaEscala={mes:0,ano:2027,setor:$('setorSelecionado').value,doms:[]};
    trabalhoDomingo={};trabalhoFeriado={};folgasCompensatorias={};descansosDomingo={};
    window.estaDeFeriasNaData=()=>false;
    renderTabela(0,2027,0);
    window.v45GotoStep(5,false);
    window.print=()=>{window.dispatchEvent(new Event('beforeprint'));window.contagemPrint=(window.contagemPrint||0)+1;};
  });
  const select=p.locator('#v448CargoPrint'),linhas=p.locator('#tabelaEscala tbody tr');
  await select.locator('input[value="lideranca"]').waitFor({state:'attached',timeout:3000});
  assert.equal(await linhas.count(),8);
  const casos=[
    ['',Array.from({length:8},(_,i)=>'PESSOA '+i)],
    ['operador-caixa',['PESSOA 0','PESSOA 1']],
    ['fiscal-caixa',['PESSOA 2']],
    ['lideranca',['PESSOA 3','PESSOA 4']],
    ['cargo:repositor',['PESSOA 5']],
    ['cargo:lider de setor',['PESSOA 6']],
    ['cargo:caixa geral',['PESSOA 7']],
    [['operador-caixa','fiscal-caixa'],['PESSOA 0','PESSOA 1','PESSOA 2']],
    [['lideranca','cargo:repositor'],['PESSOA 3','PESSOA 4','PESSOA 5']]
  ];
  for(const [i,[chave,esperado]] of casos.entries()){
    for (const c of (Array.isArray(chave)?chave:chave?[chave]:[])) await select.locator('input[value="'+c+'"]').check();
    await p.locator('#v448ImprimirCargo').click();
    await p.waitForFunction(n=>window.contagemPrint===n,i+1);
    assert.equal(await linhas.filter({visible:true}).count(),8,'tela mantém todas as pessoas');
    await p.emulateMedia({media:'print'});
    assert.deepEqual((await linhas.filter({visible:true}).evaluateAll(rs=>rs.map(r=>r.cells[0].textContent))).sort(),esperado.sort());
    assert.equal(await p.locator('#v404FolgasPrint [data-dia="3"] b').textContent(),String(esperado.length),'domingo é folga para todas as pessoas sintéticas');
    assert.equal(await p.locator('#v448ImpressaoCargo').isVisible(),false);
    assert.equal(await p.locator('#v448PrintCargoTitulo').isVisible(),!!chave);
    await p.emulateMedia({media:'screen'});
    await p.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
    assert.equal(await select.locator('input[value=""]').isChecked(),true,'Todos volta a ser a seleção padrão');
    assert.equal(await linhas.filter({visible:true}).count(),8);
  }
  await p.setViewportSize({width:390,height:740});
  const overflow=await select.evaluate(el=>el.scrollWidth>el.clientWidth+1);
  assert.equal(overflow,false,'caixas de marcação cabem na tela do celular');
  await select.getByText('Operador(a) de caixa',{exact:true}).click();
  await select.getByText('Fiscal de caixa',{exact:true}).click();
  assert.equal(await select.locator('input[value=""]').isChecked(),false);
  assert.equal(await select.locator('input[value="operador-caixa"]').isChecked(),true);
  assert.equal(await select.locator('input[value="fiscal-caixa"]').isChecked(),true);
  await select.locator('input[value="operador-caixa"]').uncheck();
  assert.equal(await select.locator('input[value="fiscal-caixa"]').isChecked(),true);
  await select.locator('input[value="fiscal-caixa"]').uncheck();
  assert.equal(await p.locator('#v448ImprimirCargo').isDisabled(),true,'não imprime com zero cargos');
  await select.locator('input[value=""]').check();
  assert.equal(await p.locator('#v448ImprimirCargo').isEnabled(),true);
  // Alterar seleção depois de pedir impressão não pode imprimir mais pessoas.
  const antes=await p.evaluate(()=>{
    const c=window.contagemPrint;
    const campo=document.querySelector('#v448CargoPrint');
    campo.querySelector('input[value="operador-caixa"]').click();
    document.querySelector('#v448ImprimirCargo').click();
    campo.querySelector('input[value=""]').click();
    return c;
  });
  await p.waitForTimeout(500);
  assert.equal(await p.evaluate(()=>window.contagemPrint),antes);
  // Mudar modo invalida a escala, mas deixa as linhas residuais no DOM.
  await select.locator('input[value="operador-caixa"]').check();
  await p.evaluate(()=>{
    const modo=document.getElementById('modoCobertura');
    modo.dispatchEvent(new Event('change',{bubbles:true}));
    window.dispatchEvent(new Event('beforeprint'));
  });
  assert.equal(await linhas.count(),8,'fixture conserva tabela residual');
  assert.equal(await p.evaluate(()=>window.ultimaEscala),null);
  await p.emulateMedia({media:'print'});
  assert.equal(await linhas.filter({visible:true}).count(),0,'contexto inválido não imprime funcionários');
  assert.equal(await p.locator('#v404FolgasPrint').isVisible(),false);
  await p.emulateMedia({media:'screen'});
  await p.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
  assert.equal(await p.locator('#tabelaEscala tr.v448-print-oculto').count(),0);
  assert.deepEqual(erros,[]);
 }finally{await b.close();}
});
