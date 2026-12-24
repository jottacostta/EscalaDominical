'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fixture=[
  'SETOR=Padaria',
  'Matricula;Nome;Horario;Cargo;Turno;Setor;Subsetor;Folga;Situação;StatusERP;SituaçãoDetalhe;DataAdmissão',
  ...[
    [1,'PADEIRO','06:00 AS 14:20','SEG'],[2,'PADEIRO','06:00 AS 14:20','TER'],[3,'PADEIRO','06:00 AS 14:20','QUA'],
    [4,'PADEIRO','13:40 AS 22:00','QUI'],[5,'PADEIRO','13:40 AS 22:00','SEX'],[6,'PADEIRO','22:00 AS 06:20','SAB'],
    [7,'CONFEITEIRO','07:00 AS 15:20','SEG'],[8,'CONFEITEIRO','07:00 AS 15:20','TER'],
    [9,'BALCONISTA','07:00 AS 15:20','QUA'],[10,'BALCONISTA','07:00 AS 15:20','QUI'],[11,'BALCONISTA','07:00 AS 15:20','SEX'],
    [12,'BALCONISTA','13:40 AS 22:00','SEG'],[13,'BALCONISTA','13:40 AS 22:00','TER'],[14,'BALCONISTA','13:40 AS 22:00','QUA']
  ].map(([i,c,h,d])=>[i,'PESSOA FICTÍCIA '+i,h,c,'','Padaria','',d,'A','','','01/01/2023'].join(';'))
].join('\n');

async function verificar(browser){
  const ctx=await browser.newContext(), p=await ctx.newPage(), erros=[];
  p.on('pageerror',e=>erros.push(e.message));
  try{
    await p.route('**/*.supabase.co/**',r=>r.abort());
    await p.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
    await p.locator('#comeceFechar:visible').click({timeout:3000}).catch(()=>{});
    await p.locator('[data-home-setor="Padaria"]').click();
    await p.locator('.is-abrir:visible').first().click();
    await p.locator('#arquivoTxt').setInputFiles({name:'Equipe_Padaria.txt',mimeType:'text/plain',buffer:Buffer.from(fixture)});
    await p.waitForFunction(()=>equipe.length===14);
    await p.evaluate(()=>$('btnEditarEquipe').click());
    const empregado=p.locator('.editor-row').filter({hasText:'PESSOA FICTÍCIA 6'});
    await empregado.locator('.emp-summary').click();
    const extra=empregado.getByLabel('Segunda folga fixa (opcional)');
    await extra.selectOption('6');
    assert.match(await p.evaluate(()=>coletarEquipeEditor().erros.join(' ')),/dois dias de folga diferentes/);
    await extra.selectOption('0');
    assert.equal(await p.evaluate(()=>salvarEquipeEditor()),true);
    const d=await p.evaluate(()=>{
      window.v341Regime?.definir('2x1',0); // Regime anterior: meta de três para cinco padeiros.
      $('ano').value=2026;$('mes').value=10;$('mes').dispatchEvent(new Event('change',{bubbles:true}));
      $('modoCobertura').value='dividir';$('modoCobertura').dispatchEvent(new Event('change',{bubbles:true}));
      const i=equipe.findIndex(x=>String(x.matricula)==='6');
      const d=domingosDoMes(2026,10);
      const fila=[];
      const api=window.escalaSync;
      api.registrarImportacaoFPRE('05',equipe.map(e=>e.matricula));
      api.liberarSalvamentoFPRE=()=>Promise.resolve(true);
      api.filialFPRE=()=> '05';
      api.capturar=item=>{fila.push(item);return true;};
      api.salvarOnlineFPRE=async (item,atual)=>{if(!atual())return 'nao-confirmado';fila.push(item);return 'fila';};
      window.__filaTesteDivisao=fila;
      gerarSetoresCore();
      const plano=motor5x2.plano(), lista=d.map(dia=>{
        const z=trabalhoDomingo[dia]||[], filtro=c=>z.filter(j=>equipe[j].cargo===c);
        const ps=filtro('PADEIRO');
        return {p:ps.filter(j=>turnoDivisao(j)==='ABERTURA').length,f:ps.filter(j=>turnoDivisao(j)==='FECHAMENTO').length,
          ids:[...z],conde:filtro('CONFEITEIRO'),balc:filtro('BALCONISTA')};
      });
      return {lista:lista.slice(0,4),mesCompleto:lista,escalouNoite:d.some(k=>trabalhoDomingo[k]?.includes(i)),descansos:plano?.pessoas[i]?.semanas,
        status:$('validacao').textContent,ok:plano?.auditoria?.ok,
        segunda:equipe[i].folgaFixaExtra};
    });
    assert.equal(d.ok,true,d.status);
    assert.equal(d.segunda,0,'domingo é um valor real, não campo vazio');
    assert.equal(d.escalouNoite,false);
    // V430: priorizar quem fez menos domingos pode evitar a redução do
    // terceiro domingo, mantendo as três vagas e a cobertura dos dois turnos.
    assert.ok(d.mesCompleto.every(x=>x.p>=1&&x.p<=2&&x.f===1&&x.p+x.f<=3));
    const carga=ids=>ids.map(i=>d.mesCompleto.filter(x=>x.ids.includes(i)).length);
    assert.ok(Math.max(...carga([0,1,2]))-Math.min(...carga([0,1,2]))<=1,'abertura de padeiros equilibrada');
    assert.ok(Math.max(...carga([3,4]))-Math.min(...carga([3,4]))<=1,'fechamento de padeiros equilibrado');
    assert.deepEqual(d.lista.map(x=>x.conde.length),[1,1,1,1]);
    // V425: quando os dois têm o mesmo horário, alternam a cada domingo.
    assert.notDeepEqual(d.lista[0].conde,d.lista[1].conde);
    assert.deepEqual(d.lista[0].conde,d.lista[2].conde);
    assert.deepEqual(d.lista[1].conde,d.lista[3].conde);
    assert.deepEqual(d.lista.map(x=>x.balc.length),[3,3,3,3]);
    for(let j=2;j<d.mesCompleto.length;j++)assert.ok(!d.mesCompleto[j].ids.some(i=>d.mesCompleto[j-1].ids.includes(i)&&d.mesCompleto[j-2].ids.includes(i)));
    assert.ok(d.descansos.filter(w=>w.domingoFolga).every(w=>w.folgas.some(k=>new Date(k+'T12:00:00').getDay()===6)));
    await p.evaluate(()=>window.exportarProjetoSet());
    const salvo=await p.evaluate(()=>{
      const payload=window.__filaTesteDivisao.at(-1)?.payload;
      return {modo:payload?.config?.modoCobertura,folga:payload?.equipe?.atual?.find(x=>String(x.matricula)==='6')?.folgaFixaExtra};
    });
    assert.deepEqual(salvo,{modo:'dividir',folga:0});
    assert.deepEqual(erros,[]);
  }finally{await ctx.close();}
}

async function verificarTrio(browser){
  const ctx=await browser.newContext(), p=await ctx.newPage(), erros=[];
  p.on('pageerror',e=>erros.push(e.message));
  try{
    await p.route('**/*.supabase.co/**',r=>r.abort());
    await p.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
    await p.locator('#comeceFechar:visible').click({timeout:3000}).catch(()=>{});
    await p.locator('[data-home-setor="Padaria"]').click();
    await p.locator('.is-abrir:visible').first().click();
    const txt=[...fixture.split('\n').slice(0,2),...['SEG','TER','QUA'].map((dia,i)=>
      [201+i,'CONFEITEIRO FICTÍCIO '+i,'07:00 AS 15:20','CONFEITEIRO','','Padaria','',dia,'A','','','01/01/2023'].join(';'))].join('\n');
    await p.locator('#arquivoTxt').setInputFiles({name:'Equipe_Padaria.txt',mimeType:'text/plain',buffer:Buffer.from(txt)});
    await p.waitForFunction(()=>equipe.length===3);
    const resultado=await p.evaluate(()=>{
      window.v341Regime?.definir('2x1',0); // Duplas de dois em três, explicitamente.
      $('modoCobertura').value='dividir';$('modoCobertura').dispatchEvent(new Event('change',{bubbles:true}));
      const gerarMes=(m,anteriores)=>{
        $('ano').value=2026;$('mes').value=m;$('mes').dispatchEvent(new Event('change',{bubbles:true}));
        if(anteriores) equipe.forEach((_,i)=>{
          $('hist_pen_'+i).checked=anteriores[0].includes(i);
          $('hist_ult_'+i).checked=anteriores[1].includes(i);
        });
        gerarSetoresCore();
        return domingosDoMes(2026,m).map(d=>[...(trabalhoDomingo[d]||[])].sort((a,b)=>a-b));
      };
      $('ano').value=2026;$('mes').value=9;$('mes').dispatchEvent(new Event('change',{bubbles:true}));
      const domingos=domingosDoMes(2026,9);
      $('modoGeracao').value='mista';
      selecaoManualDomingo={[domingos[2]]:[0]};
      gerarSetoresCore();
      const mista=domingos.map(d=>[...(trabalhoDomingo[d]||[])].sort((a,b)=>a-b));
      const feriasOriginal=window.estaDeFeriasNaData;
      let avisoMista;
      try{
        window.estaDeFeriasNaData=(i,data)=>i===0&&data.getMonth()===9&&data.getDate()===domingos[2];
        gerarSetoresCore();
        avisoMista=$('validacao').textContent;
      }finally{window.estaDeFeriasNaData=feriasOriginal;}
      $('modoGeracao').value='motor';
      selecaoManualDomingo={};
      const outubro=gerarMes(9);
      const novembro=gerarMes(10,outubro.slice(-2));
      const datas=[1,8,15,22];
      const simular=(livre,fixosNaData)=>{
        const passados=[];
        for(const [idx,d] of datas.entries()){
          const resultado=dividirDomingo([0,1,2],d,idx,{
            datas,livre,fixosNaData,fixos:fixosNaData(d),
            historico:(i,j)=>[j-2,j-1].map(k=>passados[k]?.escolhidos.includes(i)??false),
            espera:()=>0
          });
          passados.push(resultado);
        }
        return passados;
      };
      equipe[2].turno='FECHAMENTO';
      const doisTurnos=simular(()=>true,()=>[]);
      const ferias=simular((i,d)=>i!==2||d!==15,d=>d===22?[2]:[]);
      return {outubro,novembro,doisTurnos,ferias,mista,avisoMista};
    });
    assert.deepEqual(resultado.mista,[[0,1],[1,2],[0,2],[0,1]]);
    assert.match(resultado.avisoMista,/não deu para manter a escolha manual de CONFEITEIRO FICTÍCIO 0/);
    assert.deepEqual(resultado.outubro,[[0,1],[0,2],[1,2],[0,1]]);
    assert.deepEqual(resultado.novembro,[[0,2],[1,2],[0,1],[0,2],[1,2]]);
    assert.deepEqual(resultado.doisTurnos.map(x=>x.escolhidos.length),[2,2,2,2]);
    assert.ok(resultado.doisTurnos.some(x=>x.faltas.some(t=>t.includes('fechamento'))),
      'informa a falta no turno quando o único confeiteiro de fechamento precisa folgar');
    assert.deepEqual(resultado.ferias.map(x=>x.escolhidos.length),[2,2,2,2]);
    assert.deepEqual(resultado.ferias[2].escolhidos,[0,1],'não convoca quem está de férias');
    assert.ok(resultado.ferias[3].escolhidos.includes(2),'mantém a escolha manual válida');

    // Gera outubro com duas pessoas, guarda o resultado e importa novembro
    // com o novo confeiteiro e a equipe em outra ordem.
    const linhas=txt.split('\n');
    const importar=async ord=>{
      const corpo=[...linhas.slice(0,2),...ord.map(i=>linhas[i+2])].join('\n');
      await p.locator('#arquivoTxt').setInputFiles({name:'Equipe_Padaria.txt',mimeType:'text/plain',buffer:Buffer.from(corpo)});
      await p.waitForFunction(n=>equipe.length===n,ord.length);
    };
    await p.evaluate(()=>{historico=null;estadoFinalMes={};});
    await importar([0,1]);
    const salvo=await p.evaluate(()=>{
      $('mes').value=9;$('mes').dispatchEvent(new Event('change',{bubbles:true}));
      $('modoCobertura').value='dividir';
      gerarSetoresCore();
      return JSON.parse(JSON.stringify(estadoFinalMes));
    });
    assert.equal(salvo.funcionarios.length,2);
    assert.equal(salvo.funcionarios.filter(f=>f.ultimo).length,1);
    assert.equal(salvo.funcionarios.filter(f=>f.penultimo).length,1);
    assert.ok(salvo.funcionarios.every(f=>f.penultimo!==f.ultimo),'a dupla do mesmo horário alternou no fim de outubro');
    // Reaproveite um histórico legado que fechou dois domingos na mesma
    // pessoa para testar admissão/reordenação sem perder o descanso devido.
    const legado=await p.evaluate(()=>{
      const datas=domingosDoMes(2026,9);
      $('modoGeracao').value='manual';
      v387GuardarDomingos(datas,false);
      selecaoManualDomingo=Object.fromEntries(datas.map((d,i)=>[d,[i<2?0:1]]));
      gerarSetoresCore();
      $('modoGeracao').value='motor';
      selecaoManualDomingo={};
      return JSON.parse(JSON.stringify(estadoFinalMes));
    });
    // O teste é de histórico e quadro novo, sem uma prévia já publicada.
    delete legado.previsaoProximo;
    const folgaNoPrimeiro=legado.funcionarios.find(f=>f.penultimo&&f.ultimo);
    assert.ok(folgaNoPrimeiro,'o histórico manual registrou os dois últimos domingos');
    await importar([2,0,1]);
    const aposAdmissao=await p.evaluate(hist=>{
      $('mes').value=10;$('mes').dispatchEvent(new Event('change',{bubbles:true}));
      previsoesDomingo={};
      aplicarHistoricoArquivo(hist);
      $('modoGeracao').value='motor';
      $('modoCobertura').value='dividir';
      gerarSetoresCore();
      return domingosDoMes(2026,10).map(d=>(trabalhoDomingo[d]||[]).map(i=>String(equipe[i].matricula)));
    },legado);
    assert.deepEqual(aposAdmissao[0].sort(),['202','201','203'].filter(m=>m!==String(folgaNoPrimeiro.matricula)).sort());
    assert.ok(aposAdmissao.every(d=>d.length===2),JSON.stringify(aposAdmissao));
    for(let i=2;i<aposAdmissao.length;i++){
      assert.ok(!aposAdmissao[i].some(m=>aposAdmissao[i-1].includes(m)&&aposAdmissao[i-2].includes(m)));
    }
    assert.deepEqual(erros,[]);
  }finally{await ctx.close();}
}

if(require.main===module)test('três confeiteiros mantêm a cobertura e o rodízio na virada do mês',async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{await verificarTrio(b);}finally{await b.close();}
});
if(require.main===module)test('divisão por cargo e turno, segunda folga e histórico',async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{await verificar(b);}finally{await b.close();}
});
module.exports={verificar,verificarTrio};
