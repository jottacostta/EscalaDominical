'use strict';
// V382 [Claude] — Folga casada só em último caso: o motor 5×2 separa as duas folgas da semana e não cola a folga no domingo
// de folga quando a operação permite; a Conformidade conta as folgas que o motor distribuiu. Dados fictícios.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');

const CAB='Matricula;Nome;Horario;Cargo;Turno;Setor;Subsetor;Folga;Situação;StatusERP;SituaçãoDetalhe;DataAdmissão;AptidaoDomingo;SetorEmprestimo;SegundaFolgaFixa';

test('V382: folga casada só em último caso e Conformidade sem alarme falso',async()=>{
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
    // 14 pessoas sem folga fixa ("AUTO"): o motor 5×2 escolhe todas as folgas.
    const linhas=[CAB];
    for(let k=0;k<14;k++)linhas.push(`${101+k};Pessoa ${String.fromCharCode(65+k)} Simulada;${k%2?'14:00-22:20':'06:00-14:20'};Padeiro;${k%2?'Fechamento':'Abertura'};Padaria;;AUTO;A;;;;1;;`);
    await p.locator('#arquivoTxt').setInputFiles({name:'Equipe_Padaria.txt',mimeType:'text/plain',buffer:Buffer.from(linhas.join('\n'))});
    await p.waitForFunction(()=>equipe.length===14);
    await p.evaluate(()=>{document.getElementById('mes').value='11';document.getElementById('ano').value='2026';gerarSetoresCore();});
    await p.waitForFunction(()=>ultimaEscala?.mes===11&&window.motor5x2.plano()?.auditoria,null,{timeout:90000});

    const r=await p.evaluate(()=>{
      const bal=balancoDoMes(2026,11),fer=feriados(2026,11),casadas=[],comDomingo=[];
      let turnoFraco=0;
      equipe.forEach((f,i)=>{
        const folga=d=>!['trab','dom','ftrab','bal'].includes(statusDiaSet(i,new Date(2026,11,d),11,2026,bal));
        for(let d=1;d<31;d++){
          if(!folga(d)||!folga(d+1))continue;
          const domingo=[d,d+1].some(x=>new Date(2026,11,x).getDay()===0);
          if(domingo)comDomingo.push(f.nome+' '+d+'-'+(d+1));
          else if(!fer[d]&&!fer[d+1])casadas.push(f.nome+' '+d+'-'+(d+1));   // perto do feriado a loja pode não ter outra saída
        }
      });
      for(let d=1;d<=31;d++){const dt=new Date(2026,11,d);if(dt.getDay()===0||fer[d])continue;
        for(const t of ['ABERTURA','FECHAMENTO'])if(equipe.filter((f,i)=>String(f.turno).toUpperCase()===t&&statusDiaSet(i,dt,11,2026,bal)==='trab').length<=1)turnoFraco++;}
      const item=conformidadeMesSet(11,2026,bal).itens.find(x=>/Folga semanal/.test(x.t));
      // Pedido do dono (09/12/2026): a folga semanal (DSR) pode cair no feriado; quem folga o Natal tem o dia 25 como uma das folgas da semana.
      const plano=window.motor5x2.plano(),natalForaDaSemana=[];
      equipe.forEach((f,i)=>{ if(statusDiaSet(i,new Date(2026,11,25),11,2026,bal)!=='ffol')return;
        const w=(plano.pessoas[String(i)]?.semanas||[]).find(x=>x.inicio==='2026-12-21');
        // (uma folga além do alvo só entra se a pessoa passaria de 5 dias seguidos — regra V303)
        if(!w||!w.folgas.includes('2026-12-25')||w.folgas.length>w.alvo+1)natalForaDaSemana.push(f.nome+' '+(w?w.folgas.join('+')+' (alvo '+w.alvo+')':'sem semana')); });
      return {casadas,comDomingo,turnoFraco,natalForaDaSemana,auditoria:plano.auditoria.ok,conformidade:item.st+' — '+item.d};
    });
    assert.deepEqual(r.casadas,[],'duas folgas seguidas de segunda a sábado (longe de feriado): '+r.casadas.join(', '));
    assert.ok(r.comDomingo.length<=3,'folga colada no domingo de folga demais ('+r.comDomingo.length+'): '+r.comDomingo.join(', '));
    assert.deepEqual(r.natalForaDaSemana,[],'o Natal de folga é a folga semanal (DSR) e não gera folga a mais');
    assert.equal(r.turnoFraco,0,'a operação vem primeiro: nenhum turno fica com 1 pessoa ou menos');
    assert.ok(r.auditoria,'a auditoria do motor 5×2 aprova o plano');
    assert.match(r.conformidade,/^ok — /,'Conformidade não acusa "Sem folga lançada" para quem tem folga do motor: '+r.conformidade);

    // Tocar no feriado da prévia continua funcionando: a pessoa vai trabalhar o Natal e o motor acha outra folga na semana; tocar de novo devolve o Natal como DSR.
    const t=await p.evaluate(()=>{
      window.__v247PreviaSempre=true; try{renderPreviaFolgasFeriado(true);}catch(e){}
      const semana=i=>(window.motor5x2.plano()?.pessoas?.[String(i)]?.semanas||[]).find(x=>x.inicio==='2026-12-21');
      const i=equipe.findIndex((f,k)=>semana(k)?.folgas.includes('2026-12-25'));
      const clicavel=!!document.querySelector(`#previaTabelaFolgas td[data-pv-fer="25"][data-pv-func="${i}"]`);
      window.v342FeriadoTabela.toggleFeriado(25,i);
      const w1=semana(i),trabalha=(trabalhoFeriado[25]||[]).includes(i),aud1=!!window.motor5x2.plano()?.auditoria?.ok;
      window.v342FeriadoTabela.toggleFeriado(25,i);
      const w2=semana(i),aud2=!!window.motor5x2.plano()?.auditoria?.ok;
      return {i,clicavel,trabalha,folgas1:w1?.folgas||[],alvo1:w1?.alvo,aud1,folgas2:w2?.folgas||[],aud2,saiu:!(trabalhoFeriado[25]||[]).includes(i)};
    });
    assert.ok(t.i>=0&&t.clicavel,'o Natal (DSR no feriado) continua clicável na prévia');
    assert.ok(t.trabalha&&!t.folgas1.includes('2026-12-25')&&t.folgas1.length>=t.alvo1&&t.aud1,'ao trabalhar o Natal, a semana ganha outra folga: '+JSON.stringify(t));
    assert.ok(t.saiu&&t.folgas2.includes('2026-12-25')&&t.aud2,'ao tirar do Natal, o feriado volta a ser a folga da semana: '+JSON.stringify(t));
    assert.deepEqual(erros,[]);
  }finally{await b.close();}
});

test('V382: folga da liderança sem escolha fica com o Gabriel (motor 5×2); a escolha à mão continua valendo',async()=>{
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
    const linhas=[CAB,
      '201;Encarregado Simulado;07:00-15:20;Encarregado de Padaria;Abertura;Padaria;;AUTO;A;;;;1;;',
      '202;Sub Simulado;13:00-21:20;Subencarregado de Padaria;Fechamento;Padaria;;AUTO;A;;;;1;;'];
    for(let k=0;k<10;k++)linhas.push(`${101+k};Pessoa ${String.fromCharCode(65+k)} Simulada;${k%2?'14:00-22:20':'06:00-14:20'};Padeiro;${k%2?'Fechamento':'Abertura'};Padaria;;AUTO;A;;;;1;;`);
    await p.locator('#arquivoTxt').setInputFiles({name:'Equipe_Padaria.txt',mimeType:'text/plain',buffer:Buffer.from(linhas.join('\n'))});
    await p.waitForFunction(()=>equipe.length===12);
    await p.evaluate(()=>{document.getElementById('mes').value='11';document.getElementById('ano').value='2026';try{sugerirLiderancaDomingo();}catch(e){};gerarSetoresCore();});
    await p.waitForFunction(()=>ultimaEscala?.mes===11&&window.motor5x2.plano()?.auditoria,null,{timeout:90000});
    const r=await p.evaluate(()=>{
      const bal=balancoDoMes(2026,11),doms=domingosDoMes(2026,11).filter(d=>d!==bal),plano=window.motor5x2.plano();
      const lideres=doms.flatMap(d=>lideresSelecionadosDomingo(d).map(i=>({d,i})));
      const pendentes=lideres.filter(({d,i})=>dsrLiderPendente(d,i)).map(({d,i})=>equipe[i].nome+' '+d);
      const semFolga=lideres.filter(({d,i})=>{const fs=plano.pessoas[String(i)]?.folgas||[];
        return ![1,2,3,4,5,6].some(k=>fs.includes(chaveData(new Date(2026,11,d-k))));}).map(({d,i})=>equipe[i].nome+' '+d);
      const tipos=[...new Set(lideres.map(({i})=>tipoLiderancaDomingo(equipe[i])))].sort();
      const item=conformidadeMesSet(11,2026,bal).itens.find(x=>/Folga semanal/.test(x.t));
      v45GotoStep?.(3,false); renderLiderancaDomingo();
      const caixa=[...document.querySelectorAll('.lider-dsr-box')].map(x=>x.textContent).join(' ');
      // escolha à mão: vale e deixa de ser automática
      const {d,i}=lideres[0], dia=chaveData(opcoesDsrLider(d,'pos')[2]);
      liderancaManualDomingo[String(d)]=liderancaManualDomingo[String(d)]||{}; liderancaManualDomingo[String(d)].dsr={...(liderancaManualDomingo[String(d)].dsr||{}),[String(i)]:{pos:dia}};
      const manual=dsrLiderManual(d,i).pos===dia&&!window.v373Lider5x2.ladoAutomatico(d,i,'pos')&&window.v373Lider5x2.ladoAutomatico(d,i,'ant');
      return {lideres:lideres.length,tipos,pendentes,semFolga,aviso:/escolha a folga \(DSR\)/.test(document.getElementById('validacao')?.innerText||''),
        auditoria:plano.auditoria.ok,conformidade:item.st+' — '+item.d,caixa:/Gabriel escolhe/.test(caixa),manual};
    });
    assert.ok(r.lideres>0&&r.tipos.includes('enc')&&r.tipos.includes('sub'),'cenário com encarregado e subencarregado: '+JSON.stringify(r.tipos));
    assert.deepEqual(r.pendentes,[],'liderança sem escolha não fica pendente');
    assert.equal(r.aviso,false,'sem o aviso "escolha a folga (DSR)"');
    assert.deepEqual(r.semFolga,[],'o motor dá folga na semana de cada domingo da liderança');
    assert.ok(r.auditoria,'auditoria do motor ok');
    assert.match(r.conformidade,/^ok — /);
    assert.ok(r.caixa,'o cartão da liderança mostra que o Gabriel escolhe');
    assert.ok(r.manual,'a folga escolhida à mão continua valendo');
    assert.deepEqual(erros,[]);
  }finally{await b.close();}
});
