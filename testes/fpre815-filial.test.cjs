'use strict';
const { test }=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const html=read('setores/index.html'), originalEnc=read('encarregados/index.html');
const scripts=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(x=>x[1]);
const select=(start,end)=>html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)));
const contexto=()=>{
  const avisos=[], rpc=[], filtros=[], requisicoes=[], local=new Map();
  const user={id:'usuario-ficticio'}, resposta={status:'valido',loja_id:'loja-ficticia'};
  const ctx={avisos,rpc,filtros,requisicoes,user,resposta,console,Promise,
    navigator:{onLine:true},document:{readyState:'loading',getElementById:()=>null,addEventListener(){}},
    setTimeout(){},localStorage:{getItem:k=>local.get(k),setItem:(k,v)=>local.set(k,v)},
    escalaSyncAdapter:{app:'setores'},showToast(m){avisos.push(m)},addEventListener(){},
    supa:{
      auth:{getUser:async()=>({data:{user}})},
      rpc:(nome,p)=>{rpc.push([nome,p]);if(nome==='validar_fpre815_setores')return Promise.resolve({data:resposta});return new Promise(resolve=>requisicoes.push(resolve));},
      from:table=>({select:columns=>({eq:(field,value)=>{
        filtros.push([table,field,value]);
        return {eq:(field,value)=>{filtros.push([table,field,value]);return {order:()=>({order:()=>Promise.resolve({data:[]})})};}};
      }})})
    }
  };
  ctx.window=ctx; vm.createContext(ctx);
  const sync=scripts.find(s=>s.includes('var LSK_FILA')&&s.includes('function validarFPRE'));
  assert.ok(sync);
  vm.runInContext(sync.replace('var ST = { supa:null,','var ST = { supa:window.supa,')
    .replace('window.escalaSync = { validarFPRE,','window.escalaSync = { puxar, validarFPRE,'),ctx);
  vm.runInContext(select('  function filialDoRelatorio(', '  function analisar(linhas){'),ctx);
  return ctx;
};
const linha=id=>({A:'01.02.03 , TESTE, FL '+id+' - GERENCIA'});
const fpre={A:'FPRE815.COL - 02/12/2026 - 09:41:51'};
test('sintaxe e cópia do Setores; Encarregados não recebe o fluxo novo',()=>{
  scripts.forEach((s,i)=>new vm.Script(s,{filename:'inline-'+i}));
  assert.equal(html,read('Escala_de_Setores_V366.html'));
  assert.doesNotMatch(originalEnc,/validar_fpre815_setores/);
});
test('código de filial vem de todos os marcadores estruturais',()=>{
  const c=contexto();
  assert.equal(c.filialDoRelatorio([linha('005'),fpre,linha('05')]),'05');
  assert.equal(c.filialDoRelatorio([fpre,linha('05'),linha('01')]),null);
  assert.equal(c.filialDoRelatorio([linha('05')]),null);
  assert.equal(c.filialDoRelatorio([fpre,{A:'10101',B:'Pessoa fictícia'}]),null);
});
test('sem validação não abre histórico; após validação só consulta a loja devolvida pelo servidor',async()=>{
  const c=contexto(), api=c.escalaSync;
  await assert.rejects(api.puxar(),/Importe uma FPRE815/);
  api.usarFilialFPRE(await api.validarFPRE('05',['000505','000506']));
  await api.puxar();
  assert.deepEqual(c.filtros,[['escala_historico','app','setores'],['escala_historico','loja_id','loja-ficticia']]);
  api.limparFilialFPRE();
  await assert.rejects(api.puxar(),/Importe uma FPRE815/);
});
test('arquivo incompatível e matrículas pendentes não seguem para aplicação',async()=>{
  const c=contexto(),an={codigoFilial:'05',pessoas:[{mat:'000101'}],foraDasAreas:[]};
  c.resposta.status='filial-invalida';
  await assert.rejects(c.conferirFPRE(an,c.iniciarLeituraFPRE()),/não corresponde à filial 05/);
  c.resposta.status='revisao-necessaria';
  await assert.rejects(c.conferirFPRE(an,c.iniciarLeituraFPRE()),/matrículas a conferir/);
  assert.equal(c.escalaSync.filialFPRE(),null);
});
test('resposta antiga não confirma a nova planilha; conteúdo de outra equipe não é enviado',async()=>{
  const c=contexto(),api=c.escalaSync,an={codigoFilial:'05',pessoas:[{mat:'000505'}],foraDasAreas:[]};
  const p=c.conferirFPRE(an,c.iniciarLeituraFPRE());
  c.iniciarLeituraFPRE();
  assert.equal(await p,false);
  api.usarFilialFPRE(await api.validarFPRE('05',['000505']));
  const item={ano:2026,mes:12,setor:'TESTE',payload:{system:'SETORES',config:{filialFPRE:'05'},equipe:{atual:[{matricula:'000101'}]}}};
  assert.equal(api.capturar(item),false);
  assert.equal(api.filaCount(),0);
  assert.equal(c.rpc.filter(x=>x[0]==='salvar_escala').length,0);
});

test('uma ou nenhuma folga fixa: domingo conta e a antiga segunda fixa não manda no motor',()=>{
  const ls=new Map();
  const campos={mes:{value:0,addEventListener(){}},ano:{value:2027,addEventListener(){}}};
  const c={console,Date,document:{readyState:'complete',getElementById:k=>campos[k],addEventListener(){}},
    localStorage:{getItem:k=>ls.get(k),setItem:(k,v)=>ls.set(k,v)},
    equipe:[{matricula:'505',nome:'Pessoa A',folgaFixa:1},{matricula:'506',nome:'Pessoa B',folgaFixa:2,folgaPendente:true}],
    trabalhoDomingo:{10:[0,1],17:[],24:[0,1],31:[]},trabalhoFeriado:{},folgasCompensatorias:{},feriados:()=>({}),
    estadoFinalMes:{},escalaMotor:{motorParaData:s=>s>='2026-12-14'?'5x2':'6x1'},v265Chat:{interno:{APP:'setores'},responder:()=>''},
    chaveData:d=>d.toISOString().slice(0,10),v147RestaurarProjeto:()=>true,domingoForaDoMesTrabalhado:()=>false,
    ehDescansoAssociado:(i,d)=>i===1&&d.getFullYear()===2026&&d.getMonth()===11&&d.getDate()===24};
  c.window=c;vm.createContext(c);
  vm.runInContext(select('function semFolgaFixa5x2(', 'function feriadoFixaObrigatoria'),c);
  vm.runInContext(scripts.find(s=>s.includes('CONFIGURAÇÃO E HISTÓRICO DO MOTOR 5×2')),c);
  vm.runInContext(scripts.find(s=>s.includes('Gabriel explica a escolha;')),c);
  const motor=c.motor5x2, anterior=motor.construir();
  c.v323Folga2={dia:()=>5};
  const plano=motor.construir();
  assert.deepEqual(plano.designadas,anterior.designadas);
  assert.equal(plano.pessoas[0].folgaFixa,1); assert.equal(plano.pessoas[1].folgaFixa,null);
  assert.ok(plano.pessoas[0].semanas.find(w=>w.inicio==='2027-01-04').folgas.includes('2027-01-04'));
  assert.equal(plano.pessoas[1].semanas.find(w=>w.inicio==='2027-01-04').folgas.length,2);
  assert.equal(plano.pessoas[1].semanas.find(w=>w.inicio==='2027-01-11').folgas.length,1);
  assert.ok(motor.aplicar(plano),JSON.stringify(plano.auditoria.erros));
  assert.match(c.v265Chat.responder('E se eu não escolher folga fixa?'),/cobertura da loja/);
  c.escalaSyncAdapter=undefined;
  const salvo=JSON.parse(JSON.stringify(motor.plano()));
  motor.configurar({folgaMoavi:true});
  c.v290RestaurarProjeto({config:{motor5x2:{folgaMoavi:false}},resultado:{motor5x2:salvo}});
  assert.deepEqual(motor.plano().designadas,plano.designadas);
  assert.equal(motor.estado().folgaMoavi,false);
});

test('histórico fica pendente até a resposta de gravação na filial validada',async()=>{
  const c=contexto(),api=c.escalaSync,guardados=[];
  c.v217MarcarGuardado=p=>guardados.push(p);
  api.usarFilialFPRE(await api.validarFPRE('05',['000505']));
  const item={ano:2026,mes:12,setor:'TESTE',payload:{system:'SETORES',config:{filialFPRE:'05'},equipe:{atual:[{matricula:'505'}]}}};
  assert.equal(api.capturar(item),true);
  assert.equal(guardados.length,0);
  await new Promise(r=>setImmediate(r));
  c.requisicoes.shift()({error:{message:'falha fictícia'}});
  await new Promise(r=>setImmediate(r));
  assert.equal(api.filaCount(),1);
  assert.equal(guardados.length,0);
  const retry=api.flush({silencioso:true});
  await new Promise(r=>setImmediate(r));
  c.requisicoes.shift()({data:{status:'criado'}});
  assert.equal((await retry).enviados,1);
  assert.equal(api.filaCount(),0);
  assert.deepEqual(JSON.parse(JSON.stringify(guardados)),[item.payload]);
  assert.equal(c.rpc.at(-1)[1].p_loja_id,'loja-ficticia');
});

test('sem folga fixa: pares de abertura/fechamento e cobertura na semana',()=>{
  const ls=new Map(),campos={mes:{value:0,addEventListener(){}},ano:{value:2027,addEventListener(){}}};
  const equipe=Array.from({length:12},(_,i)=>({matricula:String(100+i),nome:'Pessoa fictícia '+i,folgaPendente:true,folgaFixa:2,horario:i%2?'14:00-22:00':'07:00-15:00'}));
  const c={console,Date,document:{readyState:'complete',getElementById:k=>campos[k],addEventListener(){}},
    localStorage:{getItem:k=>ls.get(k),setItem:(k,v)=>ls.set(k,v)},equipe,
    trabalhoDomingo:{3:[],10:[0,1,2,3,4,5],17:[6,7,8,9,10,11],24:[0,1,2,3,4,5],31:[6,7,8,9,10,11]},
    trabalhoFeriado:{},folgasCompensatorias:{},feriados:()=>({}),estadoFinalMes:{},escalaMotor:{motorParaData:()=>'5x2'},
    v265Chat:{interno:{APP:'setores'}},chaveData:d=>d.toISOString().slice(0,10),domingoForaDoMesTrabalhado:()=>false,
    ehDescansoAssociado:(_i,d)=>d.getFullYear()===2026&&d.getMonth()===11&&d.getDate()===24};
  c.window=c;vm.createContext(c);
  vm.runInContext(select('function semFolgaFixa5x2(', 'function feriadoFixaObrigatoria'),c);
  vm.runInContext(scripts.find(s=>s.includes('CONFIGURAÇÃO E HISTÓRICO DO MOTOR 5×2')),c);
  const m=c.motor5x2,plano=m.construir(),segundo=m.construir();
  assert.ok(plano.auditoria.ok,JSON.stringify(plano.auditoria.erros));
  assert.deepEqual(plano.designadas,segundo.designadas);
  const semana=Object.entries(plano.equilibrioTurnos).filter(([dia])=>dia>='2027-01-11'&&dia<='2027-01-16').map(([,dia])=>dia);
  const diferencas=semana.map(({folgas:f})=>Math.abs(f.ABERTURA-f.FECHAMENTO));
  assert.ok(semana.every(({total:t,folgas:f})=>t.ABERTURA-f.ABERTURA>=1&&t.FECHAMENTO-f.FECHAMENTO>=1));
  assert.ok(diferencas.every(x=>x<=1),JSON.stringify(diferencas));
  const totais=semana.map(({folgas:f})=>f.ABERTURA+f.FECHAMENTO);
  assert.ok(Math.max(...totais)-Math.min(...totais)<=2,JSON.stringify(totais));
  const cenarioSemSaida=m.construir();
  cenarioSemSaida.equilibrioTurnos['2027-01-15']={total:{ABERTURA:1,FECHAMENTO:4},folgas:{ABERTURA:1,FECHAMENTO:0}};
  assert.ok(m.auditar(cenarioSemSaida).avisos.some(x=>x.includes('não sobrou pessoa na abertura')));
});

test('exceção simulada é último caso; a folga tripla pode cair em outros dias',()=>{
  const dataKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  const c=vm.createContext({Date,dataKey});
  vm.runInContext(select('  function proporCompensacaoDias(', '  function simularCompensacao('),c);
  const base=new Set([2,6,9,13,16,17,18,24,27]);
  const fabricar=(repousos=base)=>Array.from({length:31},(_,i)=>{
    const n=i+1, repouso=repousos.has(n);
    return {data:dataKey(new Date(2027,0,n,12)),gerenciada:true,repouso,trabalha:!repouso,movivel:n===13,recebe:!repouso,
      minimo:1,disponiveis:n===13?0:(n>=11&&n<=15?1:3),faltaCobertura:n===13,carga:0};
  });
  const dias=fabricar(), json=JSON.stringify(dias), inicio=new Date(2027,0,10,12);
  const proposta=c.proporCompensacaoDias(dias,inicio);
  assert.deepEqual({...proposta,folgasSeguintes:[...proposta.folgasSeguintes]},
    {inicio:'2027-01-10',descanso:'2027-01-16',adiada:'2027-01-13',compensada:'2027-01-19',folgasSeguintes:['2027-01-17','2027-01-18','2027-01-19'],simulacao:true});
  assert.equal(JSON.stringify(dias),json,'a escala oficial não é alterada');
  const outro=fabricar(new Set([...base].filter(n=>n!==17&&n!==18).concat([20,22])));
  assert.deepEqual([...c.proporCompensacaoDias(outro,inicio).folgasSeguintes],['2027-01-20','2027-01-21','2027-01-22']);
  assert.equal(c.proporCompensacaoDias(fabricar(new Set([...base].filter(n=>n!==27))),inicio),null,'8 repousos não bastam para 31 dias');
  assert.equal(c.proporCompensacaoDias(fabricar(new Set([...base].filter(n=>n!==9).concat([28]))),inicio),null,'não pode ultrapassar seis dias');
  assert.equal(c.proporCompensacaoDias(fabricar().map(d=>({...d,movivel:false})),inicio),null,'folga fixa não é adiada');
  assert.equal(c.proporCompensacaoDias(fabricar().map(d=>({...d,disponiveis:1})),inicio),null,'não esvazia o turno');
  assert.equal(c.proporCompensacaoDias(fabricar().map(d=>({...d,faltaCobertura:false})),inicio),null,'sem déficit não chama ninguém');
  assert.equal(c.proporCompensacaoDias(fabricar().map(d=>d.data==='2027-01-14'?{...d,disponiveis:3}:d),inicio),null,'troca normal primeiro');
  assert.equal(c.proporCompensacaoDias(fabricar(),new Date(2027,0,24,12)),null,'não cruza o mês');
});
