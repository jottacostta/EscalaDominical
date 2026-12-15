'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');

test('Setores: Misto não completa o domingo travado e guarda a escolha no histórico',async()=>{
  const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  const erros=[];
  const abrir=async()=>{
    const p=await browser.newPage({viewport:{width:430,height:860}});
    p.on('pageerror',e=>erros.push(e.message));
    await p.route('https://**',r=>r.abort());
    await p.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
    await p.locator('#comeceFechar:visible').click({timeout:3000}).catch(()=>{});
    return p;
  };
  try{
    const p=await abrir();
    await p.locator('[data-home-setor="Padaria"]').click();
    await p.locator('.is-abrir:visible').first().click();
    const cab='Matricula;Nome;Horario;Cargo;Turno;Setor;Subsetor;Folga;Situação;StatusERP;SituaçãoDetalhe;DataAdmissão;AptidaoDomingo;SetorEmprestimo;SegundaFolgaFixa';
    const linhas=[cab];
    for(let i=1;i<=12;i++)linhas.push(`${100+i};Pessoa Fictícia ${i};${i%2?'06:00-14:20':'14:00-22:20'};Padeiro;${i%2?'Abertura':'Fechamento'};Padaria;;AUTO;A;;;;1;;`);
    linhas.push('250;Liderança Fictícia;08:00-16:20;Encarregado de Padaria;Abertura;Padaria;;AUTO;A;;;;1;;');
    await p.locator('#arquivoTxt').setInputFiles({name:'Equipe_Padaria.txt',mimeType:'text/plain',buffer:Buffer.from(linhas.join('\n'))});
    await p.waitForFunction(()=>equipe.length===13);
    await p.evaluate(()=>{
      $('mes').value='5';$('ano').value='2027';
      $('modoGeracao').value='mista';$('modoGeracao').dispatchEvent(new Event('change',{bubbles:true}));
      window.v45GotoStep(3,false);
    });
    // O primeiro domingo pode importar sugestões do mês anterior, inclusive de liderança.
    await p.evaluate(()=>{
      const anterior=window.previsaoDoDomingoSetor;
      const encIdx=equipe.findIndex(f=>f.matricula==='250');
      window.previsaoDoDomingoSetor=d=>d===6?{operacionaisIdx:[3,4,encIdx],lideres:{encIdx}}:anterior(d);
      liderancaManualDomingo={};renderLiderancaDomingo();
      if(lideresSelecionadosDomingo(6).includes(encIdx)) throw new Error('Uma previsão não deve marcar automaticamente a seleção manual');
    });
    const flag=p.locator('#selecaoDomingosMista [data-v387-sem-complemento="6"]');
    assert.equal(await flag.count(),1,'o domingo 6 mostra a opção de não completar');
    await flag.check();
    const cfg=await p.evaluate(()=>{
      selecaoManualDomingo={6:[0,1],13:[2]};
      equipe[1].situacao='AF';
      renderSelecaoDomingosGeracao();
      return {marcada:$('selecaoDomingosMista').querySelector('[data-v387-sem-complemento="6"]').checked,bal:balancoDoMes(2027,5)};
    });
    assert.equal(cfg.marcada,true);
    assert.notEqual(cfg.bal,6);
    for(const modo of ['50','grupos','funcao','dividir']){
      const r=await p.evaluate(m=>{
        $('modoCobertura').value=m;
        grupos=[[0,2,4],[3,5,6]];
        gerarSetoresCore();
        return {primeiro:trabalhoDomingo[6],segundo:trabalhoDomingo[13],aviso:$('validacao').textContent};
      },modo);
      assert.deepEqual(r.primeiro,[0],modo+': mantém a escolha apta sem acrescentar nenhum outro nome');
      assert.ok(r.segundo?.length>=(modo==='50'?2:1),modo+': os outros domingos continuam disponíveis ao motor');
      assert.match(r.aviso,/sem complemento automático/);
    }
    const projeto=await p.evaluate(()=>window.v147MontarProjeto());
    assert.deepEqual(projeto.planejamento.domingosSemComplemento,[6]);
    const outroMes=await p.evaluate(()=>{
      const mes=$('mes').value;
      $('mes').value='4'; const dias=v387LerDomingos(); $('mes').value=mes;
      return dias;
    });
    assert.deepEqual(outroMes,[],'não leva a escolha para outro mês');
    const novo=await abrir();
    await novo.evaluate(proj=>{
      window.v290RestaurarProjeto(proj);
      renderSelecaoDomingosGeracao();
    },projeto);
    const flagNova=novo.locator('#selecaoDomingosMista [data-v387-sem-complemento="6"]');
    assert.ok(await flagNova.isChecked(),'volta marcado ao abrir a cópia do histórico');
    await novo.evaluate(()=>{
      $('modoCobertura').value='50';gerarSetoresCore();
    });
    assert.deepEqual(await novo.evaluate(()=>trabalhoDomingo[6]),[0]);
    await novo.evaluate(()=>{
      const c=$('selecaoDomingosMista').querySelector('[data-v387-sem-complemento="6"]');
      c.checked=false;c.dispatchEvent(new Event('change',{bubbles:true}));
      gerarSetoresCore();
    });
    assert.ok((await novo.evaluate(()=>trabalhoDomingo[6])).length>1,'desmarcar libera o complemento normalmente');
    // Cenário independente: escolha manual acima da meta, sem herdar o rodízio
    // do caso anterior de reabertura do histórico.
    const selecao=await abrir();
    await selecao.locator('[data-home-setor="Padaria"]').click();
    await selecao.locator('.is-abrir:visible').first().click();
    await selecao.locator('#arquivoTxt').setInputFiles({name:'Equipe_Padaria.txt',mimeType:'text/plain',buffer:Buffer.from(linhas.join('\n'))});
    await selecao.waitForFunction(()=>equipe.length===13);
    await selecao.evaluate(()=>{
      $('mes').value='5'; $('ano').value='2027'; datasBalanco=[];
      $('modoGeracao').value='mista'; $('modoGeracao').dispatchEvent(new Event('change',{bubbles:true}));
      $('modoCobertura').value='50'; renderSelecaoDomingosGeracao();
      window.v45GotoStep(3,false);
    });
    const primeiros=await selecao.evaluate(()=>equipe.flatMap((f,i)=>!foraDom(f)&&!ehLiderancaDomingo(f)&&!(historicoManual(i).ultimo&&historicoManual(i).penultimo)?[i]:[]).slice(0,8));
    assert.equal(primeiros.length,8,'o cenário tem oito pessoas aptas acima da meta');
    for(const i of primeiros){
      const item=selecao.locator(`#selecaoDomingosMista input[data-dom="6"][data-func="${i}"]`);
      assert.equal(await item.isEnabled(),true,`misto: pessoa apta ${i} pode ser marcada`);
      await item.evaluate(el=>{if(!el.checked)el.click();});
      await selecao.waitForFunction(i=>(selecaoManualDomingo[6]||[]).includes(i),i,{timeout:2500});
    }
    const mantem=await selecao.evaluate((ids)=>{
      const anterior=window.previsaoDoDomingoSetor;
      window.previsaoDoDomingoSetor=d=>d===6?{operacionaisIdx:ids.slice(0,2),lideres:{}}:anterior(d);
      const marcados=selecaoManualDomingo[6].slice();
      return ['50','grupos','funcao','dividir'].map(m=>{
        $('modoCobertura').value=m;grupos=[[0,2,4],[3,5,6]];
        gerarSetoresCore();
        return {m,marcados,operacionais:(trabalhoDomingo[6]||[]).filter(i=>!ehLiderancaDomingo(equipe[i])),aviso:$('validacao').textContent};
      });
    },primeiros);
    for(const r of mantem){
      assert.ok(primeiros.every(i=>r.marcados.includes(i)),r.m+': deixa marcar acima da meta');
      assert.ok(primeiros.every(i=>r.operacionais.includes(i)),r.m+': não corta as escolhas para caber na meta ou na previsão');
      assert.match(r.aviso,/acima da meta/);
    }
    for(const qtd of [1,8]){
      const resultado=await selecao.evaluate(ids=>{
        $('modoGeracao').value='manual';$('modoCobertura').value='50';
        selecaoManualDomingo={6:ids};gerarSetoresCore();window.v329Quantidade.posGeracao();
        return {operacionais:(trabalhoDomingo[6]||[]).filter(i=>!ehLiderancaDomingo(equipe[i])),aviso:document.getElementById('v329QtdAviso')?.textContent||''};
      },primeiros.slice(0,qtd));
      assert.deepEqual(resultado.operacionais,primeiros.slice(0,qtd));
    }
    const regras=await selecao.evaluate(ids=>{
      $('modoCobertura').value='50';
      return ['manual','mista','motor'].map(m=>{
        $('modoGeracao').value=m;
        alvosPorDomingo[6]=1;
        return validarEscalaSetores({6:ids},1).some(e=>/meta de 1 pessoas/.test(e));
      });
    },primeiros);
    assert.deepEqual(regras,[false,false,true],'só o Automático mantém o limite');
    assert.deepEqual(erros,[]);
  }finally{await browser.close();}
});
