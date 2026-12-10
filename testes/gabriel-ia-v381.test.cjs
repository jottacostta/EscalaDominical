'use strict';
// V381 [Claude] — Gabriel pede ajuda à IA do PC: só entra quando deve, confere o que a IA devolve e volta ao modo local em qualquer falha.
// A função do Supabase é simulada (nenhum pedido sai para a internet). Dados fictícios.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');

const FUNCAO='https://hyptbwebjoqfcjzobuoy.supabase.co/functions/v1/gabriel-interpretar';
const vazio={assunto:'nao_entendi',pessoa:'',dia:0,cargo:'',turno:'',hora:'',mudar:false};

test('V381: Gabriel usa a IA do PC só para entender a frase e cai no modo local em qualquer falha',async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const p=await b.newPage({viewport:{width:430,height:860}});
    const erros=[];
    p.on('pageerror',e=>erros.push(e.message));
    const avisos=[]; p.on('console',m=>{ if(['warning','error'].includes(m.type()))avisos.push(m.text().slice(0,200)); });
    let proxima=null, status=200, demora=0; const pedidos=[];
    await p.route('https://**',r=>r.abort());
    await p.route(FUNCAO,async r=>{
      if(r.request().method()==='OPTIONS')return r.fulfill({status:204});
      pedidos.push({corpo:JSON.parse(r.request().postData()||'{}'),cab:r.request().headers()});
      if(demora)await new Promise(ok=>setTimeout(ok,demora));
      const corpo=status===200?{ok:true,saida:{...vazio,...proxima}}:{ok:false,motivo:'PC desligado'};
      return r.fulfill({status,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(corpo)});
    });
    await p.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
    // V382 [Claude]: espera o arranque do app (1,7 s depois de abrir ele restaura a última escala guardada do setor; o quadro do ERP vem aos ~3 s).
    // No GitHub o teste é rápido e chegava ao passo 8 antes disso: a restauração trocava a equipe e a escala no meio da espera e a resposta da IA era descartada.
    await p.waitForFunction(()=>{ const n=performance.getEntriesByType('navigation')[0]; return n&&n.loadEventEnd>0&&performance.now()-n.loadEventEnd>3500; },null,{timeout:20000});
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
      ].join('\n'))
    });
    await p.waitForFunction(()=>equipe.length===5);
    await p.evaluate(()=>{
      document.getElementById('mes').value='11';document.getElementById('ano').value='2026';
      window.v270Gabriel.relogio=()=>new Date(2026,11,21,12);
      gerarSetoresCore();
    });
    await p.waitForFunction(()=>ultimaEscala?.mes===11&&window.motor5x2.plano()?.auditoria?.ok===true);
    const estado=()=>p.evaluate(()=>JSON.stringify({equipe,trabalhoDomingo,trabalhoFeriado,descansosDomingo,folgasCompensatorias,plano:window.motor5x2.plano()}));
    const antes=await estado();
    // devolve {promessa, texto}: diz se a resposta veio na hora (string) ou depois (IA)
    const responder=q=>p.evaluate(async q=>{const r=window.v265Chat.responder(q);const depois=!!(r&&typeof r.then==='function');return {depois,t:String(await r)};},q);
    const limpo=t=>t.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
    const buraco='Dia 22 teve buraco de padeiro de manhã cedo?';

    // 1. Sem o código do setor no aparelho: nunca chama a IA, resposta igual à de antes.
    const semCodigo=await responder(buraco);
    assert.equal(semCodigo.depois,false);
    assert.equal(pedidos.length,0);

    // Aparelho com o código do setor (sessão simulada).
    await p.evaluate(()=>{localStorage.setItem('escala-setores-codigo-auth','{}');window.escalaSync.tokenGabriel=async()=>'token.de.teste.simulado.abc';});

    // 2. Frase que o V379 já entende: responde na hora, sem IA.
    const direta=await responder('Faltou padeiro na abertura às 6h no dia 22?');
    assert.equal(direta.depois,false);
    assert.match(direta.t,/0 escalados/);
    assert.equal(pedidos.length,0);

    // 3. Frase solta + IA certa → reescreve e responde pela escala.
    proxima={assunto:'cobertura',dia:22,cargo:'Padeiro',turno:'abertura'};
    const ia=await responder(buraco);
    assert.equal(ia.depois,true);
    assert.match(limpo(ia.t),/22\/12 .*Padeiro · abertura · 06:00 — 0 escalados/i);
    assert.match(limpo(ia.t),/Entendi assim: “Faltou padeiro na abertura no dia 22\?”/);
    assert.deepEqual(pedidos.at(-1).corpo,{texto:buraco,cargos:['PADEIRO']},'a IA recebe só a frase e os cargos');
    assert.equal(pedidos.at(-1).cab.authorization,'Bearer token.de.teste.simulado.abc');
    // continuação local depois da IA
    const sabado=await responder('E no sábado?');
    assert.equal(sabado.depois,false);
    assert.match(sabado.t,/26\/12/);

    // 4. Motivo da folga com nome escrito.
    proxima={assunto:'motivo_folga',pessoa:'Carlos Simulado',dia:22};
    assert.equal((await responder('O Carlos Simulado não veio dia 22, foi folga por quê?')).depois,false,'o V379 já entende esta');
    const motivo=await responder('O Carlos Simulado não trabalhou dia 22, qual a razão?');
    assert.equal(motivo.depois,true);
    assert.match(limpo(motivo.t),/Carlos Simulado.*folga fixa/i);

    // 5a. Filtro inventado é apagado e o resto é aproveitado (resposta mais ampla, nunca dado falso).
    proxima={assunto:'cobertura',dia:22,cargo:'Padeiro',turno:'abertura',hora:'07:00'};   // 07:00 não está escrito
    const semHora=await responder(buraco);
    assert.match(limpo(semHora.t),/Entendi assim: “Faltou padeiro na abertura no dia 22\?”/);
    proxima={assunto:'motivo_folga',pessoa:'Carlos Simulado',dia:22,cargo:'Padeiro'};   // cargo não escrito
    const semCargo=await responder('O Carlos Simulado não trabalhou dia 22, qual a razão?');
    assert.match(limpo(semCargo.t),/Entendi assim: “Por que Carlos Simulado folgou no dia 22\?”/);
    proxima={assunto:'cobertura',dia:23,cargo:'Padeiro',turno:'fechamento'};
    const fechamento=await responder('Ficou alguém sozinho no fechamento dia 23?');
    assert.match(limpo(fechamento.t),/Entendi assim: “Faltou gente no fechamento no dia 23\?”/);
    // 5b. Descarta tudo → resposta local de sempre.
    for(const inventado of [
      {assunto:'cobertura',dia:22,mudar:true},
      {assunto:'nao_entendi',dia:22},
      {assunto:'cobertura',dia:21,cargo:'Confeiteiro',hora:'05:00'},   // nada sobra
      {assunto:'cobertura',dia:'22'},                                    // tipo errado
    ]){
      proxima=inventado;
      const r=await responder(buraco);
      assert.equal(r.depois,true);
      assert.equal(r.t,semCodigo.t,'descartou '+JSON.stringify(inventado));
    }
    // validação pura
    const v=(s,q)=>p.evaluate(([s,q])=>window.v381GabrielIA.validar(s,['Padeiro','Auxiliar de padaria'],q),[s,q]);
    assert.equal(await v({...vazio,assunto:'cobertura',extra:1,dia:22},'faltou dia 22?'),null,'chave a mais');
    assert.equal((await v({...vazio,assunto:'cobertura',turno:'fechamento',dia:22},'teve buraco dia 22?')).turno,'','turno sem sinal é apagado');
    assert.equal((await v({...vazio,assunto:'motivo_folga',pessoa:'Renata Simulada',dia:22},'por que ele folgou dia 22?')).pessoa,'','pessoa não escrita é apagada');
    assert.ok(await v({...vazio,assunto:'cobertura',cargo:'Auxiliar de padaria',hora:'14:00'},'faltou auxiliares às 14h?'));

    // 6. Frases que não chamam a IA: pedido de mudança e pergunta comum.
    const n=pedidos.length;
    assert.equal((await responder('Troque as folgas de quem faltou dia 22')).depois,false);
    assert.equal((await responder('Quem trabalha no domingo 20?')).depois,false);
    assert.equal(pedidos.length,n);

    // 7. PC desligado → resposta local, e o app espera 2 minutos antes de tentar de novo.
    status=503;
    const desligado=await responder(buraco);
    assert.equal(desligado.depois,true);
    assert.equal(desligado.t,semCodigo.t);
    const m=pedidos.length;
    assert.equal((await responder(buraco)).depois,false,'em pausa não tenta de novo');
    assert.equal(pedidos.length,m);

    // 8. Na tela: mostra o aviso enquanto espera e troca pela resposta.
    status=200; demora=800; proxima={assunto:'cobertura',dia:22,cargo:'Padeiro',turno:'abertura'};
    await p.evaluate(()=>window.v265Chat.abrirChat());
    await p.evaluate(()=>{ /* tira a pausa do passo 7 */ const d=Date.now; Date.now=()=>d()+200000; });
    const entrada=p.getByRole('textbox',{name:'Escreva sua dúvida'});
    await entrada.fill(buraco);
    // anota o que mudar na tela enquanto espera a IA (a resposta é descartada se a equipe, a escala, o setor ou o mês mudarem)
    await p.evaluate(()=>{ const ver=()=>[equipe,ultimaEscala,document.getElementById('setorSelecionado')?.value,document.getElementById('ano').value,document.getElementById('mes').value];
      let a=ver(); window.__mudou=[]; window.__vigia=setInterval(()=>{ const b=ver(); ['equipe','escala','setor','ano','mes'].forEach((n,k)=>{ if(a[k]!==b[k])window.__mudou.push(n); }); a=b; },5);
      // quem recarregou? guarda de onde veio a chamada (só aparece se o teste falhar)
      const pilha=()=>String(new Error().stack||'').split('\n').slice(2).map(l=>l.trim().replace(/\(?file:\/\/\S*index\.html:/,'@').replace(/\)$/,'')).join(' < ');
      ['v147RestaurarProjeto','gerarSetoresCore','equipeDoSetor','aplicarFiltroSetor'].forEach(n=>{ const f=window[n]; if(typeof f!=='function')return;
        window[n]=function(){ window.__mudou.push(n+': '+pilha()); return f.apply(this,arguments); }; });
      document.addEventListener('change',e=>{ if(['mes','ano','setorSelecionado'].includes(e.target?.id))window.__mudou.push('change '+e.target.id+': '+pilha()); },true); });
    await entrada.press('Enter');
    await p.locator('#v265Msgs .bot').filter({hasText:'Vou pensar melhor nessa pergunta'}).waitFor({state:'visible'});
    // A IA simulada responde em 0,8 s; 5 s bastam. Se falhar, mostra o que havia na tela e o que mudou durante a espera.
    try{ await p.locator('#v265Msgs .bot').filter({hasText:'Entendi assim'}).waitFor({state:'visible',timeout:5000}); }
    catch(e){
      const tela=await p.evaluate(()=>({chatAberto:!document.querySelector('.v265-chat')?.hidden,
        msgs:[...document.querySelectorAll('#v265Msgs .bot')].slice(-3).map(x=>x.textContent.replace(/\s+/g,' ').slice(0,160))}));
      const mudou=await p.evaluate(()=>window.__mudou);
      const deNovo=await responder(buraco).catch(x=>({erro:String(x)}));   // a mesma pergunta, sem a tela: a IA ajuda agora?
      throw new Error('a resposta da IA não apareceu na tela: '+JSON.stringify({...tela,pedidos:pedidos.length,ultimo:pedidos.at(-1)?.corpo,
        mudou,avisos:avisos.slice(-5),deNovo:{depois:deNovo.depois,ia:/Entendi assim/.test(deNovo.t||''),erro:deNovo.erro}}));
    }
    assert.equal(await p.locator('#v265Msgs .bot').filter({hasText:'Vou pensar melhor nessa pergunta'}).count(),0);
    assert.deepEqual(await p.evaluate(()=>{ clearInterval(window.__vigia); return window.__mudou; }),[],'nada recarregou a equipe nem a escala durante a espera da IA');

    assert.equal(await estado(),antes,'nada muda na equipe, na escala nem no plano');
    assert.deepEqual(erros,[]);
  }finally{await b.close();}
});
