'use strict';
// V383 [Claude] — "Não era isso? Me ensine": o Gabriel guarda a frase que não entendeu, sem nomes nem matrículas.
// O envio ao Supabase é simulado (nenhum pedido sai para a internet). Dados fictícios.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');

async function abrir(b){
  const p=await b.newPage({viewport:{width:430,height:860}});
  const erros=[];
  p.on('pageerror',e=>erros.push(e.message));
  await p.route('https://**',r=>r.abort());
  await p.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
  // V383 [Claude]: espera o arranque do app, como no teste V381. O chat do Gabriel só é montado ~1,3 s depois de abrir
  // (antes disso abrirChat() não faz nada) e aos 1,7 s o app restaura a última escala do setor. No GitHub o abrir() leva
  // menos de 1 s: sem esta espera, o campo "Escreva sua dúvida" nunca aparecia.
  await p.waitForFunction(()=>{ const n=performance.getEntriesByType('navigation')[0]; return n&&n.loadEventEnd>0&&performance.now()-n.loadEventEnd>3500&&!!document.querySelector('#v262Painel .v265-abas'); },null,{timeout:20000});
  await p.locator('#comeceFechar:visible').click({timeout:3000}).catch(()=>{});
  await p.locator('[data-home-setor="Padaria"]').click();
  await p.locator('.is-abrir:visible').first().click();
  await p.locator('#arquivoTxt').setInputFiles({
    name:'Equipe_Padaria.txt',mimeType:'text/plain',
    buffer:Buffer.from([
      'Matricula;Nome;Horario;Cargo;Turno;Setor;Subsetor;Folga;Situação;StatusERP;SituaçãoDetalhe;DataAdmissão;AptidaoDomingo;SetorEmprestimo;SegundaFolgaFixa',
      '101;Carlos Simulado;06:00-14:20;Padeiro;Abertura;Padaria;;TER;A;;;;1;;',
      '102;Paulo Simulado;06:00-14:20;Padeiro;Abertura;Padaria;;TER;A;;;;1;;',
      '103;Renata Simulada;07:00-15:20;Padeiro;Abertura;Padaria;;SEG;A;;;;1;;',
      '104;Livia Simulada;14:00-22:20;Padeiro;Fechamento;Padaria;;QUA;A;;;;1;;',
      '105;Laura Simulada;14:00-22:20;Padeiro;Fechamento;Padaria;;AUTO;A;;;;1;;',
      '106;Ana Simulada;07:00-15:20;Padeiro;Abertura;Padaria;;QUI;A;;;;1;;',
      '107;João dos Simulados;14:00-22:20;Padeiro;Fechamento;Padaria;;SEX;A;;;;1;;',
      '12345;Rui Teste;14:00-22:20;Padeiro;Fechamento;Padaria;;SEG;A;;;;1;;',
      '108;Pedro Domingos;07:00-15:20;Padeiro;Abertura;Padaria;;QUA;A;;;;1;;',
    ].join('\n'))
  });
  await p.waitForFunction(()=>equipe.length===9);
  await p.evaluate(()=>{
    document.getElementById('mes').value='11';document.getElementById('ano').value='2026';
    window.v270Gabriel.relogio=()=>new Date(2026,11,21,12);
    gerarSetoresCore();
  });
  await p.waitForFunction(()=>ultimaEscala?.mes===11&&window.motor5x2.plano()?.auditoria?.ok===true);
  return {p,erros};
}

test('V383: a máscara tira nomes e matrículas da equipe antes de a frase sair do aparelho',async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const {p,erros}=await abrir(b);
    const m=t=>p.evaluate(t=>window.v383Ensinar.mascarar(t),t);
    assert.equal(await m('Por que o Carlos Simulado folgou?'),'Por que o [pessoa] folgou?');
    assert.equal(await m('a ana folga na semana'),'a [pessoa] folga na semana','nome curto só como palavra inteira');
    assert.equal(await m('joao nao veio'),'[pessoa] nao veio','sem acento e em minúsculas');
    assert.equal(await m('<b>Carlos Simulado</b> folga'),'[pessoa] folga','tira o HTML antes');
    assert.equal(await m('matrícula 12345 do Rui'),'matrícula [matrícula] do [pessoa]');
    assert.equal(await m('folga dos padeiros no dia 22'),'folga dos padeiros no dia 22','"dos" do nome não é trocado');
    assert.equal(await m('Tom &amp; Jerry &lt;3'),'Tom & Jerry <3','decodifica o HTML');
    // Revisão I5: sobrenome que é palavra da escala não apaga a palavra; o nome completo continua trocado.
    assert.equal(await m('quem folga nos domingos?'),'quem folga nos domingos?');
    assert.equal(await m('Pedro Domingos folgou?'),'[pessoa] folgou?');
    // Revisão I2: erro do servidor vira resultado certo (sem "Obrigado" falso).
    const c=e=>p.evaluate(e=>window.escalaSync.classificarErroEnsino(e),e);
    assert.equal(await c({code:'42501',message:'permission denied for function gabriel_ensinar'}),'sem-codigo');
    assert.equal(await c({message:'JWT expired'}),'sem-codigo');
    assert.equal(await c({code:'PGRST202',message:'Could not find the function'}),'indisponivel');
    assert.equal(await c({message:'TypeError: Failed to fetch'}),'offline');
    assert.equal(await c({code:'XX000',message:'boom'}),'erro');
    assert.deepEqual(erros,[]);
  }finally{await b.close();}
});

test('V383: botão Me ensine — só com código, envia sem nomes, uma vez só, e guarda na fila sem internet',async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const {p,erros}=await abrir(b);
    const estado=()=>p.evaluate(()=>JSON.stringify({equipe,trabalhoDomingo,trabalhoFeriado,descansosDomingo,folgasCompensatorias,plano:window.motor5x2.plano()}));
    const antes=await estado();
    // Envio simulado: guarda o que chegaria ao Supabase e devolve window.__resp.
    await p.evaluate(()=>{ window.__ped=[]; window.__resp='ok';
      window.escalaSync.ensinarGabriel=async d=>{ window.__ped.push(d); return window.__resp; }; });
    const pedidos=()=>p.evaluate(()=>window.__ped);
    const botoes=p.locator('#v265Msgs .v383-ensinar');
    const form=p.locator('#v265Msgs .v383-form');
    const bots=()=>p.locator('#v265Msgs .v265-msg.bot').allInnerTexts();
    await p.evaluate(()=>window.v265Chat.abrirChat());
    const entrada=p.getByRole('textbox',{name:'Escreva sua dúvida'});
    const perguntar=async q=>{ await entrada.fill(q); await entrada.press('Enter'); };

    // 1. Sem o código do setor no aparelho: nenhum botão.
    await perguntar('Por que o Carlos Simulado não pode?');
    await p.waitForTimeout(200);
    assert.equal(await botoes.count(),0,'sem código não há botão');

    // 2. Com o código: um botão por resposta (nunca na saudação).
    await p.evaluate(()=>localStorage.setItem('escala-setores-codigo-auth','{}'));
    await perguntar('Por que o Carlos Simulado não pode?');
    await botoes.first().waitFor({state:'visible'});
    assert.equal(await botoes.count(),2,'as duas respostas do Gabriel ganham o botão');
    assert.equal(await p.locator('#v265Msgs .v265-msg.bot').first().locator('.v383-ensinar').count(),0);
    await botoes.last().click();
    await form.waitFor({state:'visible'});
    await form.getByRole('textbox',{name:'O que você queria saber? (pode deixar em branco)'}).fill('queria saber da folga do Carlos Simulado');
    await p.evaluate(()=>{ const e=[...document.querySelectorAll('#v265Msgs .v383-form button')].find(x=>x.textContent==='Enviar'); e.click(); e.click(); });   // toque duplo
    await p.locator('#v265Msgs .v265-msg.bot',{hasText:'Obrigado! Vou aprender essa. 💪'}).waitFor();
    const [d]=await pedidos();
    assert.equal((await pedidos()).length,1,'toque duplo envia uma vez só');
    assert.equal(d.frase,'Por que o [pessoa] não pode?');
    assert.equal(d.queria,'queria saber da folga do [pessoa]');
    assert.equal(d.versao,'V406');   // V406 [Claude]: reaplicado em cima da V405
    assert.ok(d.resposta.length>0&&d.resposta.length<=300&&!/Carlos|<|>/.test(d.resposta),'resposta sem nome e sem HTML: '+d.resposta);
    assert.equal(await botoes.count(),1,'o botão daquela resposta some; o “Obrigado” não ganha botão');

    // 3. Campo em branco e Cancelar.
    await botoes.first().click();
    await form.getByRole('button',{name:'Cancelar'}).click();
    assert.equal(await form.count(),0);
    await botoes.first().click();
    await form.getByRole('button',{name:'Enviar'}).click();
    await p.waitForFunction(()=>window.__ped.length===2);
    assert.equal((await pedidos())[1].queria,'');
    assert.equal(await botoes.count(),0);

    // 4. Resposta que chega depois (IA do PC): sem botão no “Vou pensar melhor…”, com botão na resposta final.
    await p.evaluate(()=>{ window.__orig=window.v265Chat.responder; window.v265Chat.responder=()=>new Promise(ok=>setTimeout(()=>ok('Resposta tardia.'),400)); });
    await perguntar('Teve buraco de padeiro dia 22?');
    await p.locator('#v265Msgs .v265-msg.bot',{hasText:'Vou pensar melhor'}).waitFor();
    assert.equal(await botoes.count(),0,'sem botão enquanto pensa');
    await p.locator('#v265Msgs .v265-msg.bot',{hasText:'Resposta tardia.'}).waitFor();
    assert.equal(await botoes.count(),1,'botão na resposta final');
    await p.evaluate(()=>{ window.v265Chat.responder=window.__orig; });

    // 5. Limite e sem código no servidor: frase certa, sem novo botão.
    await p.evaluate(()=>{ window.__resp='limite'; });
    await botoes.first().click(); await form.getByRole('button',{name:'Enviar'}).click();
    await p.locator('#v265Msgs .v265-msg.bot',{hasText:'Já recebi muitas hoje. Obrigado! Amanhã você pode me ensinar mais.'}).waitFor();
    await p.evaluate(()=>{ window.__resp='sem-codigo'; });
    await perguntar('Quem trabalha no domingo 20?');
    await botoes.first().click(); await form.getByRole('button',{name:'Enviar'}).click();
    await p.locator('#v265Msgs .v265-msg.bot',{hasText:'Para me ensinar, entre de novo com o código do setor.'}).waitFor();

    // 6. Sem internet: guarda na fila, agradece e envia depois.
    await p.evaluate(()=>{ window.__resp='offline'; });
    await perguntar('Quem trabalha no domingo 27?');
    await botoes.first().click(); await form.getByRole('button',{name:'Enviar'}).click();
    await p.waitForFunction(()=>window.v383Ensinar.fila().length===1);
    assert.match((await bots()).at(-1),/Obrigado! Vou aprender essa/);
    const n=(await pedidos()).length;
    await p.evaluate(()=>{ window.__resp='ok'; });
    assert.equal(await p.evaluate(()=>window.v383Ensinar.esvaziar()),1);
    assert.equal(await p.evaluate(()=>window.v383Ensinar.fila().length),0);
    assert.equal((await pedidos()).length,n+1);
    assert.equal((await pedidos()).at(-1).frase,'Quem trabalha no domingo 27?');

    // 7. Fila cheia: no máximo 10, sai o mais antigo.
    await p.evaluate(()=>{ localStorage.setItem('v383-gabriel-ensino-fila',JSON.stringify(Array.from({length:10},(_,i)=>({frase:'antiga '+i,queria:'',resposta:'',versao:'V383'})))); window.__resp='offline'; });
    await perguntar('Quem trabalha no domingo 6?');
    await botoes.first().click(); await form.getByRole('button',{name:'Enviar'}).click();
    await p.waitForFunction(()=>window.v383Ensinar.fila().at(-1)?.frase==='Quem trabalha no domingo 6?');
    const fila=await p.evaluate(()=>window.v383Ensinar.fila());
    assert.equal(fila.length,10);
    assert.equal(fila[0].frase,'antiga 1');

    assert.equal(await estado(),antes,'nada muda na equipe, na escala nem no plano');
    assert.deepEqual(erros,[]);
  }finally{await b.close();}
});

test('V383 (revisão): emoji cortado, função indisponível, envio travado e rascunho perdido',async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const {p,erros}=await abrir(b);
    await p.evaluate(()=>{ window.__ped=[]; window.__resp='ok'; localStorage.setItem('escala-setores-codigo-auth','{}'); localStorage.removeItem('v383-gabriel-ensino-fila');
      window.escalaSync.ensinarGabriel=async d=>{ window.__ped.push(d); return typeof window.__resp==='function'?window.__resp():window.__resp; };
      window.v265Chat.abrirChat(); });
    const botoes=p.locator('#v265Msgs .v383-ensinar'), form=p.locator('#v265Msgs .v383-form');
    const entrada=p.getByRole('textbox',{name:'Escreva sua dúvida'});
    const perguntar=async q=>{ await entrada.fill(q); await entrada.press('Enter'); };
    const solto=/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

    // I1: corte no meio de um emoji não pode gerar texto inválido.
    await p.evaluate(()=>{ window.__orig=window.v265Chat.responder; window.v265Chat.responder=()=>'b'.repeat(299)+'💪 fim'; });
    await perguntar('x'.repeat(199)+'💪');
    await botoes.last().click(); await form.getByRole('button',{name:'Enviar'}).click();
    await p.waitForFunction(()=>window.__ped.length===1);
    const d=(await p.evaluate(()=>window.__ped))[0];
    assert.ok(!solto.test(d.resposta)&&!solto.test(d.frase),'sem metade de emoji');
    assert.ok(Array.from(d.resposta).length<=300&&Array.from(d.frase).length<=200);
    await p.evaluate(()=>{ window.v265Chat.responder=window.__orig; });
    // I1: item que o servidor sempre recusa sai da fila depois de 3 tentativas e não trava os outros.
    await p.evaluate(()=>{ localStorage.setItem('v383-gabriel-ensino-fila',JSON.stringify([{frase:'A',queria:'',resposta:'',versao:'V383'},{frase:'B',queria:'',resposta:'',versao:'V383'}])); window.__resp='erro'; });
    for(let k=0;k<3;k++) await p.evaluate(()=>window.v383Ensinar.esvaziar());
    assert.deepEqual(await p.evaluate(()=>window.v383Ensinar.fila().map(x=>x.frase)),['B']);
    await p.evaluate(()=>localStorage.removeItem('v383-gabriel-ensino-fila'));

    // I2: função indisponível → avisa “Ops”, não guarda na fila e o botão continua.
    await p.evaluate(()=>{ window.__resp='indisponivel'; });
    await perguntar('Quem trabalha no domingo 20?');
    const antesBotoes=await botoes.count();
    await botoes.last().click(); await form.getByRole('button',{name:'Enviar'}).click();
    await p.locator('#v265Msgs .v265-msg.bot',{hasText:'Ops, não consegui guardar agora. Tente de novo mais tarde.'}).waitFor();
    assert.equal(await p.evaluate(()=>window.v383Ensinar.fila().length),0);
    assert.equal(await botoes.count(),antesBotoes,'o botão continua para tentar de novo');

    // I3: envio que nunca responde → “Enviando…” e, no tempo limite, guarda na fila e agradece.
    await p.evaluate(()=>{ window.v383Ensinar.TEMPO_MS=400; window.__resp=()=>new Promise(()=>{}); });
    await perguntar('Quem trabalha no domingo 27?');
    await botoes.last().click(); await form.getByRole('button',{name:'Enviar'}).click();
    const enviando=form.getByRole('button',{name:'Enviando…'});
    await enviando.waitFor();
    assert.equal(await enviando.isDisabled(),true);
    await p.locator('#v265Msgs .v265-msg.bot',{hasText:'Obrigado! Vou aprender essa.'}).last().waitFor();
    await p.waitForFunction(()=>window.v383Ensinar.fila().length===1);
    await p.evaluate(()=>{ window.__resp='ok'; });
    assert.equal(await p.evaluate(()=>window.v383Ensinar.esvaziar()),1,'a fila não fica presa');

    // I4: redesenhar o chat (ex.: chegou outra resposta) não apaga o que a pessoa digitou.
    await perguntar('Quem trabalha no domingo 6?');
    await botoes.last().click();
    const campo=form.getByRole('textbox',{name:'O que você queria saber? (pode deixar em branco)'});
    await campo.pressSequentially('meu rascunho');
    await p.evaluate(()=>window.v265Chat.interno.desenhar());
    await p.waitForTimeout(50);
    assert.equal(await campo.inputValue(),'meu rascunho');
    assert.equal(await p.evaluate(()=>document.activeElement?.classList.contains('v383-queria')),true,'continua com o foco');
    assert.deepEqual(erros,[]);
  }finally{await b.close();}
});
