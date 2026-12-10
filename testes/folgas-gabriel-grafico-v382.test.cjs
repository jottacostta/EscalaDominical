'use strict';
// V382 [Claude] — "Folgas da semana" mostra as folgas que o Gabriel distribuiu na escala gerada (a folga fixa entra junto,
// como folga de equilíbrio). Antes contava só a folga fixa do cadastro e deixava de fora quem está "a definir". Dados fictícios.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');

const CAB='Matricula;Nome;Horario;Cargo;Turno;Setor;Subsetor;Folga;Situação;StatusERP;SituaçãoDetalhe;DataAdmissão;AptidaoDomingo;SetorEmprestimo;SegundaFolgaFixa';

test('V382: Folgas da semana conta as folgas do Gabriel, com a fixa junto',async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const p=await b.newPage({viewport:{width:430,height:860}});
    const erros=[];
    p.on('pageerror',e=>erros.push(e.message));
    await p.route('https://**',r=>r.abort());
    await p.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
    await p.locator('#comeceFechar:visible').click({timeout:3000}).catch(()=>{});
    await p.locator('[data-home-setor="Padaria"]').click();
    await p.locator('.is-abrir:visible').first().click();
    const linhas=[CAB];
    for(let k=0;k<10;k++)linhas.push(`${101+k};Pessoa ${String.fromCharCode(65+k)} Simulada;${k%2?'14:00-22:20':'06:00-14:20'};Padeiro;${k%2?'Fechamento':'Abertura'};Padaria;;AUTO;A;;;;1;;`);
    linhas.push('111;Pessoa K Simulada;06:00-14:20;Padeiro;Abertura;Padaria;;TER;A;;;;1;;');   // folga fixa: entra como as outras
    await p.locator('#arquivoTxt').setInputFiles({name:'Equipe_Padaria.txt',mimeType:'text/plain',buffer:Buffer.from(linhas.join('\n'))});
    await p.waitForFunction(()=>equipe.length===11);

    const grafico=()=>p.evaluate(()=>{
      const r=window.v199Graf.construir(equipe,'este setor','');
      const div=document.createElement('div'); div.innerHTML=r.f;
      return {txt:div.textContent.replace(/\s+/g,' '),tot:[...div.querySelectorAll('.dist-col .tot')].map(x=>x.textContent)};
    });
    await p.evaluate(()=>{document.getElementById('mes').value='11';document.getElementById('ano').value='2026';});
    const antes=await grafico();
    assert.match(antes.txt,/Gabriel/,'antes de gerar, explica que as folgas aparecem depois que o Gabriel gera a escala');
    assert.doesNotMatch(antes.txt,/não entram/);

    await p.evaluate(()=>gerarSetoresCore());
    await p.waitForFunction(()=>ultimaEscala?.mes===11&&window.motor5x2.plano()?.auditoria,null,{timeout:90000});
    // o que a escala gerada tem, dia da semana por dia da semana (sem feriado e sem o domingo de balanço)
    const esperado=await p.evaluate(()=>{
      const bal=balancoDoMes(2026,11),fer=feriados(2026,11),soma=[0,0,0,0,0,0,0],vezes=[0,0,0,0,0,0,0];
      for(let d=1;d<=31;d++){const dt=new Date(2026,11,d),w=dt.getDay();if(fer[d]||d===bal)continue;vezes[w]++;
        equipe.forEach((f,i)=>{if(['dsr','ffix','fdom'].includes(statusDiaSet(i,dt,11,2026,bal)))soma[w]++;});}
      return soma.map((s,w)=>String(Math.round(s/Math.max(1,vezes[w]))));
    });
    const depois=await grafico();
    assert.deepEqual(depois.tot,esperado,'cada coluna é a média de folgas por semana daquele dia na escala gerada');
    assert.match(depois.txt,/Gabriel/);
    assert.doesNotMatch(depois.txt,/a definir/,'ninguém fica de fora por estar "a definir"');
    const semana=depois.tot.slice(1).reduce((n,x)=>n+Number(x),0);
    assert.ok(semana>=15,'segunda a sábado somam as folgas de todos (11 pessoas, quase 2 por semana): '+semana);

    // a loja toda soma o que já foi gerado e avisa o setor que falta
    const loja=await p.evaluate(()=>{
      const outro={...equipe[0],matricula:'999',nome:'Pessoa Z Simulada',setor:'Açougue'};
      const r=window.v199Graf.construir([...equipe.map(f=>({...f,setor:'Padaria'})),outro],'a loja toda','');
      const div=document.createElement('div'); div.innerHTML=r.f; return div.textContent.replace(/\s+/g,' ');
    });
    assert.match(loja,/Falta gerar.*Açougue/,'diz qual setor ainda não tem escala gerada neste mês');

    // tocar na coluna abre quem folga naquele dia
    await p.evaluate(()=>{v45GotoStep(0,false);});
    await p.evaluate(()=>{window.v199Graf.refazer?.();});
    assert.equal(await p.locator('#distFolgas .dist-col[data-gdia="2"]').count(),1);
    await p.evaluate(()=>document.querySelector('#distFolgas .dist-col[data-gdia="2"]').click());   // o painel do passo 1 pode estar recolhido
    await assert.doesNotReject(p.getByText(/Folga na terça/i).first().waitFor({state:'visible',timeout:5000}));
    assert.deepEqual(erros,[]);
  }finally{await b.close();}
});
