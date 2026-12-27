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
  const avisos=[], rpc=[], filtros=[], requisicoes=[], local=new Map(),authKey='escala-setores-codigo-auth';
  let temSessao;
  const user={id:'usuario-ficticio',is_anonymous:true}, resposta={status:'valido',loja_id:'loja-ficticia'};
  const ctx={avisos,rpc,filtros,requisicoes,user,resposta,console,Promise,pergunta:0,confirmar:false,estadoFPRE:'base-existente',
    navigator:{onLine:true},document:{readyState:'loading',getElementById:()=>null,addEventListener(){},
      createElement:tag=>({tagName:tag.toUpperCase()}),head:{appendChild(no){queueMicrotask(()=>no.onload());return no;}}},
    setTimeout(){},localStorage:{getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,v),removeItem:k=>local.delete(k)},
    escalaSyncAdapter:{app:'setores'},showToast(m){avisos.push(m)},addEventListener(){},
    supa:{
      auth:{getUser:async()=>({data:{user:ctx.temSessao&&ctx.storage?.getItem(authKey)?user:null}}),
        getSession:async()=>({data:{session:ctx.temSessao&&ctx.storage?.getItem(authKey)?{user,access_token:'token-ficticio'}:null}}),
        signInAnonymously:async()=>{ctx.temSessao=true;return {data:{session:{user}}};},
        stopAutoRefresh:async()=>{}},
      rpc:(nome,p)=>{rpc.push([nome,p]);if(nome==='resgatar_codigo_setores')return Promise.resolve({data:{status:p.p_escopo==='05'||p.p_escopo==='5'?'valido':'codigo-invalido'}});if(nome==='estado_fpre815_setores')return Promise.resolve({data:{status:ctx.estadoFPRE}});if(nome==='validar_fpre815_setores'||nome==='iniciar_fpre815_setores')return Promise.resolve({data:resposta});return new Promise(resolve=>requisicoes.push(resolve));},
      from:table=>({select:columns=>({eq:(field,value)=>{
        filtros.push([table,field,value]);
        return {eq:(field,value)=>{filtros.push([table,field,value]);return {order:()=>({order:()=>Promise.resolve({data:[]})})};}};
      }})})
    }
  };
  Object.defineProperty(ctx,'temSessao',{get:()=>temSessao,set:v=>{
    temSessao=v;
    if(v){if(ctx.storage)ctx.storage.setItem(authKey,'sessao-ficticia');else local.set(authKey,'sessao-ficticia');}
    else{if(ctx.storage)ctx.storage.removeItem(authKey);else local.delete(authKey);}
  }});
  // Carrega o SDK fictício pelo mesmo caminho de produção, incluindo a guarda
  // da sessão e o adaptador de armazenamento; não injetar ST.supa por fora.
  ctx.supabase={createClient:(_url,_api,op)=>{ctx.storage=op.auth.storage;assert.equal(op.auth.storageKey,authKey);return ctx.supa;}};
  ctx.window=ctx;ctx.confirm=()=>{ctx.pergunta++;return ctx.confirmar;}; vm.createContext(ctx);
  const sync=scripts.find(s=>s.includes('var LSK_FILA')&&s.includes('function validarFPRE'));
  assert.ok(sync);
  vm.runInContext(sync.replace('window.escalaSync = { gerarCodigoFilial,','window.escalaSync = { puxar, sair, gerarCodigoFilial,'),ctx);
  vm.runInContext(select('  function filialDoRelatorio(', '  function analisar(linhas){'),ctx);
  return ctx;
};
const linha=id=>({A:'01.02.03 , TESTE, FL '+id+' - GERENCIA'});
const fpre={A:'FPRE815.COL - 02/12/2026 - 09:41:51'};
test('sintaxe e cópia do Setores; Encarregados não recebe o fluxo novo',()=>{
  scripts.forEach((s,i)=>new vm.Script(s,{filename:'inline-'+i}));
  const versao = html.match(/<title>Escala de Setores — V(\d+)<\/title>/)?.[1];
  assert.ok(versao);
  assert.equal(html,read(`Escala_de_Setores_V${versao}.html`));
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
  assert.equal((await api.validarFPRE('05',['000505','000506'])).status,'sem-autorizacao');
  assert.equal(c.rpc.length,0);
  c.temSessao=true;
  api.usarFilialFPRE(await api.validarFPRE('05',['000505','000506']));
  await api.puxar();
  assert.deepEqual(c.filtros,[['escala_historico','app','setores'],['escala_historico','loja_id','loja-ficticia']]);
  api.limparFilialFPRE();
  await assert.rejects(api.puxar(),/Importe uma FPRE815/);
});
test('a importação confere o formato sem chamar a nuvem, mesmo com filial indicada',async()=>{
  const c=contexto(),an={codigoFilial:'05',pessoas:[{mat:'000101'}],foraDasAreas:[]};
  assert.equal(await c.conferirFPRE(an,c.iniciarLeituraFPRE()),true);
  assert.equal(c.rpc.length,0);
  await assert.rejects(c.conferirFPRE({...an,pessoas:[{mat:'xyz'}]},c.iniciarLeituraFPRE()),/ler as matrículas/);
});
test('uma importação antiga não substitui a nova e equipe divergente não entra na fila',async()=>{
  const c=contexto(),api=c.escalaSync,an={codigoFilial:'05',pessoas:[{mat:'000505'}],foraDasAreas:[]};
  const id=c.iniciarLeituraFPRE();c.iniciarLeituraFPRE();
  assert.equal(await c.conferirFPRE(an,id),false);
  c.temSessao=true;
  await api.usarFilialFPRE(await api.validarFPRE('05',['000505']));
  const item={ano:2026,mes:12,setor:'TESTE',payload:{system:'SETORES',config:{filialFPRE:'05'},equipe:{atual:[{matricula:'000101'}]}}};
  assert.equal(api.capturar(item),false);
  assert.equal(api.filaCount(),0);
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
  vm.runInContext(select('const diaFolgaExtra=', 'const foraDom=')+select('function semFolgaFixa5x2(', 'function feriadoFixaObrigatoria'),c);
  vm.runInContext(scripts.find(s=>s.includes('function ehHorarioIntermediario(')),c);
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
  c.temSessao=true;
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
  c.requisicoes.shift()({data:{id:'setores|loja-ficticia|TESTE|2026-12',status:'criado'}});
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
  vm.runInContext(select('const diaFolgaExtra=', 'const foraDom=')+select('function semFolgaFixa5x2(', 'function feriadoFixaObrigatoria'),c);
  vm.runInContext(scripts.find(s=>s.includes('function ehHorarioIntermediario(')),c);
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

function escalaTesteCobertura(setor,cargo,ajustar=()=>{}){
  const ls=new Map(),campos={mes:{value:0,addEventListener(){}},ano:{value:2027,addEventListener(){}},setorSelecionado:{value:setor,addEventListener(){}}};
  const equipe=Array.from({length:12},(_,i)=>({matricula:String(100+i),nome:'Pessoa fictícia '+i,folgaPendente:true,folgaFixa:2,cargo:(i===0?' '+cargo.toUpperCase()+' ':i===2?cargo:'Apoio '+i),horario:i%2?'14:00-22:00':'07:00-15:00'}));
  const c={console,Date,document:{readyState:'complete',getElementById:k=>campos[k],addEventListener(){}},
    localStorage:{getItem:k=>ls.get(k),setItem:(k,v)=>ls.set(k,v)},equipe,
    trabalhoDomingo:{3:[],10:[0,1,2,3,4,5],17:[6,7,8,9,10,11],24:[0,1,2,3,4,5],31:[6,7,8,9,10,11]},
    trabalhoFeriado:{},folgasCompensatorias:{},feriados:()=>({}),estadoFinalMes:{},escalaMotor:{motorParaData:()=>'5x2'},
    v265Chat:{interno:{APP:'setores'}},chaveData:d=>d.toISOString().slice(0,10),domingoForaDoMesTrabalhado:()=>false,
    ehDescansoAssociado:(_i,d)=>d.getFullYear()===2026&&d.getMonth()===11&&d.getDate()===24};
  c.window=c;vm.createContext(c);
  vm.runInContext(select('const diaFolgaExtra=', 'const foraDom=')+select('function semFolgaFixa5x2(', 'function feriadoFixaObrigatoria'),c);
  vm.runInContext(scripts.find(s=>s.includes('function ehHorarioIntermediario(')),c);
  vm.runInContext(scripts.find(s=>s.includes('CONFIGURAÇÃO E HISTÓRICO DO MOTOR 5×2')),c);
  ajustar(c);
  return c.motor5x2.construir();
}

test('V409: semana de segunda a domingo, fixa de sábado preservada e seis dias na virada só com aviso',()=>{
  let ctx;
  const plano=escalaTesteCobertura('PADARIA','Padeiro',c=>{
    ctx=c;
    c.equipe=[{matricula:'teste-01',nome:'Pessoa fictícia',folgaFixa:6,folgaPendente:false,turno:'ABERTURA',cargo:'Padeiro',situacao:'A'}];
    c.trabalhoDomingo={3:[],10:[0],17:[],24:[0],31:[]};
  });
  assert.equal(plano.auditoria.ok,true,JSON.stringify(plano.auditoria.erros));
  assert.ok(plano.auditoria.avisosJornada.some(e=>e.includes('6 dias consecutivos')));
  const semanas=plano.pessoas[0].semanas.filter(w=>w.inicio.startsWith('2027-01')&&w.fim.startsWith('2027-01'));
  for(const w of semanas){
    assert.equal(w.folgas.length+Number(w.domingoFolga),2);
    assert.ok(w.folgas.some(k=>new Date(k+'T12:00:00').getDay()===6),'preserva sábado fixo');
  }
  assert.deepEqual([...plano.pessoas[0].semanas.find(w=>w.inicio==='2027-01-25').folgas],['2027-01-30']);
  const adulterado=JSON.parse(JSON.stringify(plano));
  const w=adulterado.pessoas[0].semanas.find(w=>w.inicio==='2027-01-25');
  w.folgas.push('2027-01-29');w.designadas.push('2027-01-29');
  adulterado.designadas['2027-01-29']=[0];adulterado.adicionadas=adulterado.designadas;
  const extra=ctx.motor5x2.auditar(adulterado);
  assert.equal(extra.ok,false);
  assert.ok(extra.erros.some(e=>e.includes('2027-01-25')&&e.includes('esperadas 1')));
  // Falsifica a semana anterior, retirando a última pausa. Sete consecutivos
  // devem continuar reprovados, mesmo se a opção 6+3 estiver desativada.
  const longa=JSON.parse(JSON.stringify(plano)),p=longa.pessoas[0];
  const anterior=p.semanas.find(w=>w.inicio==='2027-01-18');
  anterior.folgas=['2027-01-18','2027-01-19'];anterior.designadas=anterior.folgas.slice();
  for(const data of Object.keys(longa.designadas))if(data>='2027-01-18'&&data<='2027-01-24')delete longa.designadas[data];
  for(const data of anterior.folgas)longa.designadas[data]=[0];
  longa.adicionadas=longa.designadas;
  const sete=ctx.motor5x2.auditar(longa);
  assert.equal(sete.ok,false);
  // Sábado fixo também é reconhecido pelo cadastro, por isso este cenário
  // remove temporariamente a folga fixa e testa uma jornada sem pausa.
  assert.ok(sete.erros.some(e=>e.includes('faltou respeitar a folga fixa')));
  ctx.equipe[0].folgaFixa=null;ctx.equipe[0].folgaPendente=true;
  const seteSemFixa=ctx.motor5x2.auditar(longa);
  assert.ok(seteSemFixa.erros.some(e=>/7 dias seguidos/.test(e)),JSON.stringify(seteSemFixa.erros));
});

test('V409: cadastro automático nunca serializa o valor provisório de terça',()=>{
  const c=vm.createContext({norm:v=>String(v).normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase()});
  vm.runInContext(select('function normalizarFolgaFixa(', 'const nomeDiaFolga='),c);
  assert.equal(vm.runInContext('textoFolgaDoCadastro({folgaFixa:2,folgaPendente:true})',c),'');
  assert.equal(vm.runInContext('textoFolgaDoCadastro({folgaFixa:null})',c),'');
  assert.equal(vm.runInContext('textoFolgaDoCadastro({folgaFixa:2,folgaPendente:false})',c),'TER');
  assert.equal(vm.runInContext('textoFolgaDoCadastro({folgaFixa:6,folgaPendente:false})',c),'SÁB');
});

test('5×2 protege o mesmo cargo e horário na Padaria e nos demais setores',()=>{
  for(const [setor,cargo] of [['PADARIA','Padeiro'],['AÇOUGUE','Açougueiro']]){
    const plano=escalaTesteCobertura(setor,cargo);
    assert.ok(plano.auditoria.ok,JSON.stringify(plano.auditoria.erros));
    const emConjunto=Object.entries(plano.designadas).filter(([,ids])=>ids.includes(0)&&ids.includes(2));
    assert.deepEqual(emConjunto.map(([dia])=>dia),[],`${setor}: não tirar os dois profissionais de 07:00 no mesmo dia`);
    assert.ok(plano.pessoas[0].folgas.length>0&&plano.pessoas[2].folgas.length>0);
  }
});



test('5×2 não acumula folgas em horário de equipe pequena, mesmo com cargos diferentes',()=>{
  const plano=escalaTesteCobertura('PADARIA','Padeiro',c=>{
    c.equipe.forEach((f,i)=>Object.assign(f,{horario:[0,2,4].includes(i)?'06:00-14:20':i%2?'14:00-22:20':'07:00-15:20',
      turno:i%2?'FECHAMENTO':'ABERTURA',cargo:i===0?'Padeiro':i===2?'Confeiteiro':i===4?'Auxiliar de padaria':f.cargo}));
  });
  assert.ok(plano.auditoria.ok,JSON.stringify(plano.auditoria.erros));
  const apertos=Object.entries(plano.designadas).filter(([,ids])=>ids.filter(i=>[0,2,4].includes(i)).length>1);
  assert.deepEqual(apertos.map(([d])=>d),[],'sem sobrepor folgas no grupo de três da abertura às 06:00');
});

test('5×2 preserva folgas fixas e avisa só quando a faixa perde mais da metade',()=>{
  for(const ids of [[0,2,4],[0,2,4,6]]){
    const plano=escalaTesteCobertura('AÇOUGUE','Açougueiro',c=>{
      c.equipe.forEach((f,i)=>Object.assign(f,{horario:ids.includes(i)?'06:00-14:20':i%2?'14:00-22:20':'07:00-15:20',
        turno:i%2?'FECHAMENTO':'ABERTURA',cargo:'Cargo fictício '+i}));
      for(const i of [0,2])Object.assign(c.equipe[i],{folgaFixa:1,folgaPendente:false});
    });
    const d='2027-01-11',alerta=plano.auditoria.avisos.filter(m=>m.includes(d)&&m.includes('horário abertura · 06:00'));
    assert.ok(plano.auditoria.ok,JSON.stringify(plano.auditoria.erros));
    assert.ok(plano.designadas[d].includes(0)&&plano.designadas[d].includes(2),'preserva as folgas fixas');
    if(ids.length===3)assert.ok(alerta.some(m=>m.includes('só 1 de 3')));
    else assert.equal(alerta.length,0,'dois descansos cabem quando a faixa tem quatro pessoas');
  }
});

test('5×2 avisa quando folgas fixas deixam um cargo sem cobertura, sem mudar as folgas',()=>{
  const plano=escalaTesteCobertura('PADARIA','Padeiro',c=>{
    for(const i of [0,2])Object.assign(c.equipe[i],{folgaFixa:1,folgaPendente:false});
  });
  assert.ok(plano.auditoria.ok,JSON.stringify(plano.auditoria.erros));
  assert.ok(plano.designadas['2027-01-11'].includes(0)&&plano.designadas['2027-01-11'].includes(2));
  assert.ok(plano.equilibrioTurnos['2027-01-11'].total.ABERTURA>plano.equilibrioTurnos['2027-01-11'].folgas.ABERTURA);
  assert.ok(plano.auditoria.avisos.some(m=>m.includes('2027-01-11: ninguém de padeiro · 07:00')));
});


test('6+3 escolhe a próxima semana de segunda a domingo, sem mexer no domingo',()=>{
  const c=vm.createContext({});
  vm.runInContext(select('  function proporCompensacaoDias(', '  function moverRepouso('),c);
  const base=new Set([2,3,6,9,13,16,18,20,27,31]);
  const fabricar=(repousos=base)=>Array.from({length:31},(_,i)=>{
    const n=i+1,repouso=repousos.has(n);
    return {data:'2027-01-'+String(n).padStart(2,'0'),repouso,trabalha:!repouso,movivel:n===13,recebe:!repouso&&n%7!==3,
      disponiveis:n===13?0:(n>=11&&n<=17?1:3),falta:n===13,vendaForte:false};
  });
  const dias=fabricar(),json=JSON.stringify(dias);
  const p=c.proporCompensacaoDias(dias,'2027-01-11');
  assert.deepEqual(JSON.parse(JSON.stringify(p)),{semana:'2027-01-11',seguinte:'2027-01-18',inicio:'2027-01-10',fim:'2027-01-15',
    adiada:'2027-01-13',compensada:'2027-01-19',folgasSeguintes:['2027-01-18','2027-01-19','2027-01-20']});
  assert.equal(JSON.stringify(dias),json);
  const outro=fabricar(new Set([...base].filter(n=>n!==18&&n!==20).concat([21,23])));
  assert.deepEqual([...c.proporCompensacaoDias(outro,'2027-01-11').folgasSeguintes],['2027-01-21','2027-01-22','2027-01-23']);
  for(const transformar of [
    ds=>ds.map(x=>({...x,movivel:false})),
    ds=>ds.map(x=>({...x,falta:false})),
    ds=>ds.map(x=>({...x,disponiveis:1})),
    ds=>ds.map(x=>x.data==='2027-01-14'?{...x,disponiveis:3}:x),
    ()=>fabricar(new Set([...base].filter(n=>n!==2&&n!==6))),
    ()=>fabricar(new Set([...base].filter(n=>n!==9).concat([25])))
  ])assert.equal(c.proporCompensacaoDias(transformar(fabricar()),'2027-01-11'),null);
  assert.equal(c.proporCompensacaoDias(dias,'2027-01-25'),null);
});
test('6+3 oficial depende da marcação no mês, filial e setor; histórico preserva a confirmação',()=>{
  const exec=()=> {
    const ls=new Map(), campos={mes:{value:0},ano:{value:2027},setorSelecionado:{value:'TESTE'}};
    // Na virada, 02/01 e o domingo 03/01 completam a semana; o teste de 6+3 ocorre nas semanas seguintes.
    const folgas=['2027-01-02','2027-01-06','2027-01-09','2027-01-13','2027-01-16','2027-01-18','2027-01-20','2027-01-25','2027-02-02','2027-02-05'];
    const c={console,Date,document:{readyState:'loading',getElementById:k=>campos[k]?{...campos[k],addEventListener(){}}:null,addEventListener(){}},
      localStorage:{getItem:k=>ls.get(k),setItem:(k,v)=>ls.set(k,v)},equipe:[{matricula:'ficticia',nome:'Pessoa A',folgaPendente:true,turno:'ABERTURA'}],
      trabalhoDomingo:{3:[],10:[0],17:[0],24:[0],31:[]},trabalhoFeriado:{},folgasCompensatorias:{},feriados:()=>({}),estadoFinalMes:{},
      filial:'05',escalaSync:{filialFPRE:()=>c.filial},v147RestaurarProjeto:()=>true,escalaMotor:{motorParaData:()=>'5x2'},v265Chat:{interno:{APP:'setores'}},
      chaveData:d=>d.toISOString().slice(0,10),domingoForaDoMesTrabalhado:()=>false,
      ehDescansoAssociado:(_i,d)=>[20,23,27].includes(d.getDate())&&d.getMonth()===11&&d.getFullYear()===2026};
    c.window=c;vm.createContext(c);
    vm.runInContext(select('const diaFolgaExtra=', 'const foraDom=')+select('function semFolgaFixa5x2(', 'function feriadoFixaObrigatoria'),c);
    vm.runInContext(scripts.find(s=>s.includes('function ehHorarioIntermediario(')),c);
    const script=scripts.find(s=>s.includes('CONFIGURAÇÃO E HISTÓRICO DO MOTOR 5×2'));
    vm.runInContext(script.replace('construir,aplicar,auditar,','construir,aplicar,auditar,decidirCompensacao,confirmacao6x3,'),c);
    const m=c.motor5x2,reg=m.construir(),p=reg.pessoas[0];
    p.folgas=folgas.filter(x=>x<='2027-01-31').sort();
    for(const w of p.semanas){w.folgas=folgas.filter(x=>x>=w.inicio&&x<=w.fim).sort();w.designadas=w.folgas.slice();}
    reg.erros=[]; reg.designadas=Object.fromEntries(p.semanas.flatMap(w=>w.folgas).map(k=>[k,[0]]));reg.adicionadas=reg.designadas;
    for(const [data,d] of Object.entries(reg.equilibrioTurnos)){
      d.total.ABERTURA=data==='2027-01-13'?1:data>='2027-01-11'&&data<='2027-01-16'?1:3;
      d.folgas.ABERTURA=reg.designadas[data]?1:0;
    }
    return {m,reg,c,ls,campos};
  };
  const {m,reg,c,ls,campos}=exec();
  assert.equal(m.estado().cctMensal,false);
  m.configurar({cctMensal:true});
  const confirmado=m.confirmacao6x3();
  assert.equal(confirmado.fonte,'confirmacao-do-responsavel');
  assert.equal(confirmado.filial,'05');
  assert.equal(confirmado.setor,'TESTE');
  assert.equal(confirmado.periodo,'2027-01');
  campos.mes.value=1;assert.equal(m.estado().cctMensal,false);campos.mes.value=0;
  campos.setorSelecionado.value='OUTRO';assert.equal(m.estado().cctMensal,false);campos.setorSelecionado.value='TESTE';
  c.filial='01';assert.equal(m.estado().cctMensal,false);c.filial='05';
  assert.deepEqual(m.confirmacao6x3(),confirmado);
  assert.deepEqual([...m.decidirCompensacao(JSON.parse(JSON.stringify(reg)),null)],[]);
  const inicial=m.auditar(reg);assert.ok(inicial.ok,JSON.stringify(inicial.erros));
  reg.compensacoes6x3=m.decidirCompensacao(reg,m.confirmacao6x3());
  assert.equal(reg.compensacoes6x3.length,1);
  assert.equal(reg.designadas['2027-01-13'],undefined);
  assert.deepEqual([...reg.designadas['2027-01-19']],[0]);
  const depois=m.auditar(reg);assert.ok(depois.ok,JSON.stringify(depois.erros));
  assert.ok(m.aplicar(reg));
  // Mesma conformidade usada pelo painel, com o plano real da auditoria.
  const tela = alvo => {
    const c=alvo.c;
    Object.assign(c,{domingosDoMes:()=>[],historicoManual:()=>({}),foraDom:()=>false,
      auditarProtecao6x1:()=>[],domingosSemLideranca:()=>[],candidatosLideranca:()=>[],
      $:()=>null,alvosPorDomingo:{}});
    vm.runInContext(select('function auditarCoberturaMinimaDomingo(', '/* V151'),c);
    return c.conformidadeMesSet(0,2027,0).itens.find(x=>/dias seguidos de trabalho/.test(x.t));
  };
  const recusado=exec();
  const semExcecao=JSON.parse(JSON.stringify(reg));
  delete semExcecao.compensacoes6x3;
  assert.equal(recusado.m.aplicar(semExcecao),false);
  assert.ok(recusado.m.estado().auditoria.erros.some(e=>/6 dias seguidos/.test(e)));
  const erro=tela(recusado);
  assert.equal(erro.st,'bad','seis dias sem 6+3 não podem receber verde');
  assert.match(erro.d,/Mais de 5 dias seguidos: Pessoa A/);
  const valido=tela({c});
  assert.equal(valido.st,'ok');
  assert.match(valido.d,/6\+3 confirmado.*6 e depois folga 3/);

  assert.equal(c.estadoFinalMes.motor5x2.compensacoes6x3[0].confirmadoEm,confirmado.confirmadoEm);
  assert.ok([...ls.values()].some(v=>v.includes('confirmacao-do-responsavel')));
  const sem=exec();
  assert.equal(sem.m.construir().compensacoes6x3,undefined);
  assert.ok(!sem.m.auditar(reg).ok);
  sem.c.v290RestaurarProjeto({config:{motor5x2:{v:1,cctMensal:true}}});
  assert.equal(sem.m.estado().cctMensal,false,'a flag antiga não valia como confirmação');
  sem.c.v290RestaurarProjeto({config:{motor5x2:{v:2,cctMensal:true,confirmacao6x3:confirmado}},resultado:{motor5x2:reg}});
  assert.equal(sem.m.estado().cctMensal,true);
  assert.equal(sem.m.plano().compensacoes6x3.length,1);
  sem.m.configurar({cctMensal:false});
  assert.equal(sem.m.estado().cctMensal,false);
  assert.ok(!sem.m.auditar(reg).ok);
  const adulterado=JSON.parse(JSON.stringify(reg));
  adulterado.compensacoes6x3[0].fim='2027-01-16';
  assert.ok(!m.auditar(adulterado).ok);
});


test('cancelar a janela de código deixa a importação no aparelho sem fila',async()=>{
  const c=contexto(),api=c.escalaSync;api.registrarImportacaoFPRE('05',['000505']);
  api.pedirCodigoFPRE=async()=>false;
  assert.equal(await api.liberarSalvamentoFPRE(api.importacaoFPRE()),false);
  assert.equal(api.filialLocalFPRE(),'05');
  assert.equal(api.filialFPRE(),null);
  assert.equal(c.rpc.length,0);
  assert.equal(api.filaCount(),0);
});
test('primeiro salvamento autoriza código, pergunta e só envia matrículas após consentimento',async()=>{
  const c=contexto(),api=c.escalaSync;api.registrarImportacaoFPRE('05',['000505']);
  c.temSessao=true;c.estadoFPRE='primeiro-historico';api.pedirCodigoFPRE=async()=>{throw Error('pediu código mesmo com sessão ativa');};
  assert.equal(await api.liberarSalvamentoFPRE(api.importacaoFPRE()),false);
  assert.equal(c.pergunta,1);
  assert.equal(c.rpc.length,1);
  c.confirmar=true;
  assert.equal(await api.liberarSalvamentoFPRE(api.importacaoFPRE()),true);
  assert.deepEqual(JSON.parse(JSON.stringify(c.rpc.at(-1))),['iniciar_fpre815_setores',{p_filial:'05',p_matriculas:['000505'],p_confirmado:true}]);
});
test('sem acesso à filial ou com matrículas divergentes não ativa a nuvem',async()=>{
  const c=contexto(),api=c.escalaSync;api.registrarImportacaoFPRE('05',['000505']);
  c.temSessao=true;c.estadoFPRE='sem-autorizacao';api.pedirCodigoFPRE=async()=>true;
  assert.equal(await api.liberarSalvamentoFPRE(api.importacaoFPRE()),false);
  assert.equal(c.rpc.length,2);
  c.estadoFPRE='base-existente';c.resposta.status='filial-invalida';
  assert.equal(await api.liberarSalvamentoFPRE(api.importacaoFPRE()),false);
  await assert.rejects(api.puxar(),/Importe uma FPRE815/);
});

test('código da filial só é enviado ao RPC após formato válido e nunca vale como chave Admin',async()=>{
  const c=contexto(),api=c.escalaSync;
  assert.equal((await api.resgatarCodigo('5','123456')).status,'codigo-invalido');
  assert.equal(c.temSessao,undefined);
  assert.equal(c.rpc.length,0);
  const exemplo='0123456789abcdef0123456789abcdef';
  assert.equal((await api.resgatarCodigo('5',exemplo)).status,'valido');
  assert.equal(c.temSessao,true);
  assert.equal((await api.resgatarCodigo('admin',exemplo)).status,'codigo-invalido');
});

test('V411: encarregado e subencarregado do mesmo setor não recebem folga automática no mesmo dia',()=>{
  function fixture(fixas=false,domingoSemLider=false){
    return escalaTesteCobertura('Padaria','Padeiro',c=>{
      c.classificacaoLideranca=f=>f.cargo==='Encarregado'?'enc':f.cargo==='Subencarregado'?'sub':'';
      // Projeção antiga pode listar todos os líderes na mesma segunda sem ser uma folga efetiva.
      c.v248DsrLiderNaData=(_i,k)=>k==='2027-01-11';
      c.equipe[0]={...c.equipe[0],cargo:'Encarregado',setor:'Padaria'};
      c.equipe[2]={...c.equipe[2],cargo:'Subencarregado',setor:'PADARIA'};
      c.equipe[3]={...c.equipe[3],cargo:'Subencarregado',setor:'Açougue'};
      if(fixas)for(const i of [0,2,3])Object.assign(c.equipe[i],{folgaFixa:2,folgaPendente:false});
      c.trabalhoDomingo={3:[],10:domingoSemLider?[1,4]:[0,1,4],17:[2,3,7],24:[0,1,4],31:[2,3,7]};
    });
  }
  const normal=fixture();
  assert.equal(normal.auditoria.ok,true,JSON.stringify(normal.auditoria.erros));
  for(const [data,indices] of Object.entries(normal.designadas)){
    assert.ok(!(indices.includes(0)&&indices.includes(2)),'duas folgas da Padaria em '+data);
  }
  const fixas=fixture(true);
  assert.ok(fixas.pessoas[0].folgas.includes('2027-01-12'));
  assert.ok(fixas.pessoas[2].folgas.includes('2027-01-12'));
  assert.ok(fixas.auditoria.erros.some(x=>x.includes('Padaria: encarregado e subencarregado sem cobertura em 2027-01-12')));
  assert.equal(fixas.auditoria.ok,false);
  const manual=fixture(false,true);
  assert.ok(manual.auditoria.avisosLideranca.some(x=>x.includes('2027-01-10')));
  assert.equal(manual.pessoas[0].semanas.find(w=>w.fim==='2027-01-10').domingoFolga,true);
  assert.equal(manual.pessoas[2].semanas.find(w=>w.fim==='2027-01-10').domingoFolga,true);
});

test('sessão revogada não retorna token nem autoriza RPC atrasado; novo código funciona',async()=>{
  const c=contexto(),api=c.escalaSync;
  c.temSessao=true;api.registrarImportacaoFPRE('05',['000505']);
  api.usarFilialFPRE(await api.validarFPRE('05',['000505']));
  assert.equal(api.filialFPRE(),'05');
  const storageAntigo=c.storage,auth=c.supa.auth,normal=auth.getSession,pendentes=[];
  auth.getSession=()=>new Promise(r=>pendentes.push(r));
  const token=api.tokenGabriel(),estado=api.estadoFPRE('05');
  await new Promise(r=>setImmediate(r));
  assert.equal(pendentes.length,2);
  c.navigator.onLine=false;api.sair();
  storageAntigo.setItem('escala-setores-codigo-auth','refresh-atrasado');
  assert.equal(c.localStorage.getItem('escala-setores-codigo-auth'),null);
  const chamadas=c.rpc.length;
  for(const resolve of pendentes)resolve({data:{session:{user:c.user,access_token:'token-antigo'}}});
  assert.equal(await token,null);
  assert.equal((await estado).status,'indisponivel');
  assert.equal(c.rpc.length,chamadas);
  assert.equal(api.filialFPRE(),null);
  assert.equal(api.filialLocalFPRE(),'05');
  auth.getSession=normal;c.navigator.onLine=true;
  assert.equal((await api.resgatarCodigo('5','0123456789abcdef0123456789abcdef')).status,'valido');
  assert.equal(c.localStorage.getItem('escala-setores-codigo-auth'),'sessao-ficticia');
});
