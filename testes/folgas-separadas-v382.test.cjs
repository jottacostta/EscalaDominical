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
      // Folga de feriado não vira DSR automaticamente.
      const plano=window.motor5x2.plano(),semanasCurtas=[];let natalSeparado=0;
      equipe.forEach((f,i)=>{ if(statusDiaSet(i,new Date(2026,11,25),11,2026,bal)!=='ffol')return;
        const w=(plano.pessoas[String(i)]?.semanas||[]).find(x=>x.inicio==='2026-12-21');
        // (uma folga além do alvo só entra se a pessoa passaria de 5 dias seguidos — regra V303)
        if(w&&!w.folgas.includes('2026-12-25'))natalSeparado++;
        if(!w||w.folgas.length<w.alvo||w.folgas.length>w.alvo+1)semanasCurtas.push(f.nome); });
      return {casadas,comDomingo,turnoFraco,natalSeparado,semanasCurtas,auditoria:plano.auditoria.ok,conformidade:item.st+' — '+item.d};
    });
    assert.deepEqual(r.casadas,[],'duas folgas seguidas de segunda a sábado (longe de feriado): '+r.casadas.join(', '));
    assert.ok(r.comDomingo.length<=3,'folga colada no domingo de folga demais ('+r.comDomingo.length+'): '+r.comDomingo.join(', '));
    assert.ok(r.natalSeparado>0,'folgar no Natal não transforma o feriado em DSR por padrão');
    assert.deepEqual(r.semanasCurtas,[],'mantém a quantidade de folgas da semana');
    assert.equal(r.turnoFraco,0,'a operação vem primeiro: nenhum turno fica com 1 pessoa ou menos');
    assert.ok(r.auditoria,'a auditoria do motor 5×2 aprova o plano');
    assert.match(r.conformidade,/^ok — /,'Conformidade não acusa "Sem folga lançada" para quem tem folga do motor: '+r.conformidade);

    // Tocar no feriado da prévia continua funcionando: ao trabalhar no Natal, a pessoa não pode ter DSR nesse dia.
    const t=await p.evaluate(()=>{
      window.__v247PreviaSempre=true; try{renderPreviaFolgasFeriado(true);}catch(e){}
      const semana=i=>(window.motor5x2.plano()?.pessoas?.[String(i)]?.semanas||[]).find(x=>x.inicio==='2026-12-21');
      const i=equipe.findIndex((f,k)=>!(trabalhoFeriado[25]||[]).includes(k));
      const clicavel=!!document.querySelector(`#previaTabelaFolgas button[data-pv-fer="25"][data-pv-func="${i}"]`);
      window.v342FeriadoTabela.toggleFeriado(25,i);
      const w1=semana(i),trabalha=(trabalhoFeriado[25]||[]).includes(i),aud1=!!window.motor5x2.plano()?.auditoria?.ok;
      window.v342FeriadoTabela.toggleFeriado(25,i);
      const w2=semana(i),aud2=!!window.motor5x2.plano()?.auditoria?.ok;
      return {i,clicavel,trabalha,folgas1:w1?.folgas||[],alvo1:w1?.alvo,aud1,folgas2:w2?.folgas||[],alvo2:w2?.alvo,aud2,saiu:!(trabalhoFeriado[25]||[]).includes(i)};
    });
    assert.ok(t.i>=0&&t.clicavel,'o Natal de folga continua clicável na prévia');
    assert.ok(t.trabalha&&!t.folgas1.includes('2026-12-25')&&t.folgas1.length>=t.alvo1&&t.aud1,'ao trabalhar o Natal, a semana ganha outra folga: '+JSON.stringify(t));
    assert.ok(t.saiu&&t.folgas2.length>=t.alvo2&&t.aud2,'ao tirar do Natal, o plano continua válido: '+JSON.stringify(t));
    const fallback=await p.evaluate(()=>{
      const i=0;
      equipe.forEach((f,k)=>Object.assign(f,{turno:k===i?'ABERTURA':'FECHAMENTO',horario:k===i?'06:00-14:20':'14:00-22:20'}));
      trabalhoDomingo[27]=[...new Set([...(trabalhoDomingo[27]||[]),i])];
      trabalhoFeriado[25]=(trabalhoFeriado[25]||[]).filter(k=>k!==i);
      const plano=window.motor5x2.construir(),w=plano.pessoas[String(i)]?.semanas.find(x=>x.inicio==='2026-12-21');
      const aplicado=window.motor5x2.aplicar(plano);
      renderTabela(11,2026,ultimaEscala.bal);
      renderPreviaFolgasFeriado(true);
      const natal=new Date(2026,11,25);
      const congelar=(k)=>({mensal:$('tabelaEscala').tBodies[0].rows[k].cells[27].textContent,
        previa:$('previaTabelaFolgas').tBodies[0].rows[k].cells[27].textContent, excel:_excelStatus(k,natal,11,2026)});
      const outro=equipe.findIndex((f,k)=>k!==i&&statusDiaSet(k,natal,11,2026,ultimaEscala.bal)==='ffol'&&!ehDescansoAssociado(k,natal));
      const rotulos={dsr:congelar(i),feriado:outro<0?null:congelar(outro)};
      const historico=window.v147MontarProjeto();
      // Simula outro computador: não há plano na memória antes de abrir o histórico.
      window.motor5x2.aplicar(null);
      window.v290RestaurarProjeto(historico);
      rotulos.reaberto=$('tabelaEscala').tBodies[0].rows[i].cells[27].textContent;
      trabalhoFeriado[25]=[...(trabalhoFeriado[25]||[]),i];
      renderTabela(11,2026,ultimaEscala.bal);renderPreviaFolgasFeriado(true);
      rotulos.trabalho=congelar(i);
      return {aplicado,rotulos,folgas:w?.folgas||[],alvo:w?.alvo,domingoFolga:w?.domingoFolga,feriado:plano.equilibrioTurnos['2026-12-25']?.folgas.ABERTURA,auditoria:plano.auditoria.erros};
    });
    assert.equal(fallback.domingoFolga,false,'a pessoa trabalhou no domingo');
    assert.equal(fallback.alvo,2);
    assert.equal(fallback.folgas.length,2);
    assert.ok(fallback.folgas.includes('2026-12-25'),'a única pessoa da abertura usa o Natal como DSR para não deixar outro dia sem cobertura');
    assert.equal(fallback.feriado,1,'a mesma ausência no feriado não é descontada duas vezes');
    assert.deepEqual(fallback.auditoria,[]);
    assert.ok(fallback.aplicado);
    assert.deepEqual(fallback.rotulos.dsr,{mensal:'DSR',previa:'DSR',excel:'DSR'});
    assert.deepEqual(fallback.rotulos.feriado,{mensal:'FOLGA FER.',previa:'FOLGA FER.',excel:'F'});
    assert.equal(fallback.rotulos.reaberto,'DSR');
    assert.deepEqual(fallback.rotulos.trabalho,{mensal:'TRAB. FER.',previa:'TRAB. FER.',excel:'T'});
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

test('V382: feriado como DSR desempata só quando evita desequilibrar abertura e fechamento',()=>{
  const fs=require('node:fs'),vm=require('node:vm');
  const html=fs.readFileSync(path.join(__dirname,'../setores/index.html'),'utf8');
  const trecho=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
  const dias=[1,2,3].map(d=>new Date(2027,0,d+3,12));
  const chave=d=>String(d.getDate()),feriado=d=>d===dias[2];
  const contexto={Date,window:{},SETORES:true,dataHojeMes:()=>({ano:2027,mes:0}),dataKey:chave,dataGerenciada:()=>true,candidatoBase:(_i,d)=>!feriado(d),
    feriadoDeFolga:(_i,d)=>feriado(d),ehCompensatoria:()=>false,sequencia:()=>({excesso:0,final:0}),
    equipeAtual:()=>[{}],turnoDaFolga:()=>'ABERTURA',riscoLideranca:()=>0,riscoPostos:()=>({vazios:0,concentracao:0,pressao:0}),
    dataDe:k=>dias.find(d=>chave(d)===k),descansoMemo:()=>false,vizinha:()=>false,pontuar:(_i,d)=>feriado(d)?9000:0};
  vm.createContext(contexto);
  vm.runInContext(trecho('  const dsrVedadoPosBalanco=(i,dt)=>{','  function sequencia(')+
    trecho('  function grupoCoberturaLider(f){','  function mexerCarga(dia,f,delta){')+
    trecho('  function custoPicoFolgas(dt,n){','  function pontuar(')+
    trecho('  function custoCombinacao(i,base,datas,carga,pessoaDesignadas){','  // Segunda passada:')+';this.escolher=escolherFolgas;',contexto);
  const carga=Object.fromEntries(dias.map(d=>[chave(d),{total:{ABERTURA:5,FECHAMENTO:5},folgas:{ABERTURA:0,FECHAMENTO:0,OUTROS:0}}]));
  const escolher=()=>[...contexto.escolher(0,dias,new Set(),2,new Set(),carga).selecionadas];
  assert.deepEqual(escolher(),['4','5'],'feriado fica de fora mesmo com pontuação bruta alta');
  carga['5'].folgas.ABERTURA=1;
  assert.deepEqual(escolher(),['4','6'],'DSR no feriado evita 2 folgas na abertura contra 0 no fechamento, sem zerar o turno');
});

// O workflow do GitHub só lista este arquivo; os testes do calendário de domingos e do gráfico de folgas (V382) rodam junto daqui.
require('./domingos-mais-tarde-v382.test.cjs');
require('./folgas-gabriel-grafico-v382.test.cjs');
// V383 [Claude]: o teste do botão "Me ensine" do Gabriel também roda junto daqui (o workflow não lista o arquivo dele).
require('./gabriel-ensinar-v383.test.cjs');


test('V433: tabela mensal exibe AF e férias, EP só no destino e totais só de folgas',()=>{
  const fs=require('node:fs'),vm=require('node:vm');
  const html=fs.readFileSync(path.join(__dirname,'../setores/index.html'),'utf8');
  const regra=html.match(/^const naoAptoDomingoFeriado=.*$/m)[0];
  const render=html.slice(html.indexOf('let folgasDaTabelaMensal=null;'),html.indexOf('\n/*',html.indexOf('function renderTabela(')));
  const equipe=[
    {nome:'Afastado Teste',cargo:'Caixa',situacao:' af '},
    {nome:'Zelia Ativa',cargo:'Caixa',situacao:'A',folgaFixa:0},
    {nome:'Emprestado Origem',cargo:'Caixa',situacao:'ep'},
    {nome:'Ana Destino',cargo:'Caixa',situacao:'A',situacaoCadastro:'EP',emprestado:true},
    {nome:'Bruno Ferias',cargo:'Caixa',situacao:'A'}
  ];
  const els={tabelaCard:{style:{}},tabelaEscala:{}};
  const ctx={Date,Intl,equipe,window:{estaDeFeriasNaData:i=>i===4},$:k=>els[k],feriados:()=>({}),htmlEsc:s=>s,
    trabalhoDomingo:{},temFolgaCompensatoria:()=>false,ehDescansoAssociado:(i,d)=>i===3&&d.getDate()===4,
    ultimaEscala:null,renderPainelMes:()=>{},queueMicrotask:()=>{}};
  vm.runInNewContext(regra+'\n'+render+'\nrenderTabela(0,2027,0); this.totais=folgasDaTabelaMensal.porDia;',ctx);
  const tabela=els.tabelaEscala.innerHTML;
  assert.doesNotMatch(tabela,/EMPRESTADO ORIGEM/);
  const linhaAf=tabela.match(/<tr><td><b>AFASTADO TESTE<\/b><\/td>[\s\S]*?<\/tr>/)?.[0]||'';
  assert.equal((linhaAf.match(/>AF<\/td>/g)||[]).length,31,'afastamento aparece em todos os dias, inclusive domingos');
  assert.match(tabela,/ANA DESTINO[\s\S]*BRUNO FERIAS[\s\S]*FÉRIAS[\s\S]*ZELIA ATIVA/);
  assert.equal(ctx.totais[3],2,'domingo conta só os descansos das linhas visíveis');
  assert.equal(ctx.totais[4],1,'a folga mantém o índice original da pessoa');
  assert.equal(equipe.length,5,'cadastro permanece intacto');
});


test('V420: metas de cargo e turno no Misto não empilham sobras em um domingo',()=>{
  const fs=require('node:fs'),vm=require('node:vm');
  const html=fs.readFileSync(path.join(__dirname,'../setores/index.html'),'utf8');
  const codigo=html.slice(html.indexOf('function calcularMetasDistribuicaoFuncoes('),html.indexOf('function garantirAlvoGlobal('));
  const equipe=['Padaria','Açougue','Caixa'].map(cargo=>({cargo,turno:'ABERTURA'}));
  const ctx={equipe,norm:s=>s.toLowerCase(),chaveFuncaoDistribuicao:i=>equipe[i].cargo};
  vm.runInNewContext(codigo,ctx);
  const testar=(doms,total)=>{
    const metas=ctx.calcularMetasDistribuicaoFuncoes(doms,[0,1,2],false);
    const volumes=[...ctx.metasTotaisPorDomingo(metas,doms)];
    assert.equal(volumes.reduce((a,b)=>a+b,0),total);
    assert.ok(Math.max(...volumes)-Math.min(...volumes)<=1,volumes.join(','));
    assert.ok(Object.values(metas).every(m=>m.porDomingo.every(q=>q.total===q.abertura&&q.abertura<=1)));
  };
  testar([3,10,17,24],6);
  testar([3,10,17,24,31],8);
  const doms=[3,10,17,24,31], automatico=ctx.calcularMetasDistribuicaoFuncoes(doms,[0,1,2],true,()=>3);
  assert.deepEqual([...ctx.metasTotaisPorDomingo(automatico,doms)],[2,2,2,2,1]);
});


test('V420: liderança ocupa uma vaga da meta sem substituir escolha confirmada',()=>{
  const fs=require('node:fs'),vm=require('node:vm');
  const html=fs.readFileSync(path.join(__dirname,'../setores/index.html'),'utf8');
  const trecho=html.slice(html.indexOf('function exigeLiderancaNoDomingoSetores('),html.indexOf('function gerarSetoresCore('));
  const equipe=[{lider:true},{lider:true},{lider:false}];
  const ctx={equipe,ehLiderancaDomingo:f=>f.lider,naoAptoDomingoFeriado:f=>!!f.inapto};
  vm.runInNewContext(trecho,ctx);
  assert.equal(ctx.exigeLiderancaNoDomingoSetores(),true);
  equipe[1].inapto=true;
  assert.equal(ctx.exigeLiderancaNoDomingoSetores(),false);
  const op={alvo:3,ehLider:i=>i>=8,protegidos:new Set([1]),turno:i=>i===2||i===8?'F':'A',podeTrocar:()=>true,podeAdicionar:()=>true};
  const tentar=(ids,lid,extras={})=>[...ctx.completarLiderancaDomingo(ids,lid,{...op,...extras})];
  assert.deepEqual(tentar([1,2,3],[8]),[1,8,3]);
  assert.deepEqual(tentar([1,2],[8]),[1,2,8]);
  assert.deepEqual(tentar([1,2,8],[9]),[1,2,8]);
  assert.deepEqual(tentar([1,2,3],[8],{protegidos:new Set([1,2,3])}),[1,2,3]);
  assert.deepEqual(tentar([1,2,3],[]),[1,2,3]);
});
