'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');

test('Gabriel lê a escala no chat, explica fatos e não muda a geração',async()=>{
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
    await p.locator('#arquivoTxt').setInputFiles({
      name:'Equipe_Padaria.txt',mimeType:'text/plain',
      buffer:Buffer.from([
        'Matricula;Nome;Horario;Cargo;Turno;Setor;Subsetor;Folga;Situação;StatusERP;SituaçãoDetalhe;DataAdmissão;AptidaoDomingo;SetorEmprestimo;SegundaFolgaFixa',
        '101;Carlos Simulado;06:00-14:20;Padeiro;Abertura;Padaria;;TER;A;;;;1;;',
        '102;Paulo Simulado;06:00-14:20;Padeiro;Abertura;Padaria;;TER;A;;;;1;;',
        '103;Renata Simulada;07:00-15:20;Padeiro;Abertura;Padaria;;SEG;A;;;;1;;',
        '104;Livia Simulada;14:00-22:20;Padeiro;Fechamento;Padaria;;QUA;A;;;;1;;',
        '105;Laura Simulada;14:00-22:20;Padeiro;Fechamento;Padaria;;AUTO;A;;;;1;;',
        '106;Bruno Simulado;07:00-15:20;Acougueiro;Abertura;Açougue;;QUI;A;;;;1;;',
      ].join('\n'))
    });
    await p.waitForFunction(()=>equipe.length===5);
    const responder=q=>p.evaluate(q=>window.v265Chat.responder(q),q);
    assert.match(await responder('Onde falta gente por cargo e horário?'),/Não há escala 5×2 gerada/);
    await p.evaluate(()=>{
      document.getElementById('mes').value='11';document.getElementById('ano').value='2026';
      window.v270Gabriel.relogio=()=>new Date(2026,11,21,12);
      gerarSetoresCore();
    });
    await p.waitForFunction(()=>ultimaEscala?.mes===11&&window.motor5x2.plano()?.auditoria?.ok===true);
    const estado=()=>p.evaluate(()=>JSON.stringify({equipe,trabalhoDomingo,trabalhoFeriado,descansosDomingo,folgasCompensatorias,plano:window.motor5x2.plano()}));
    const antes=await estado();
    const q='Por que fiquei sem padeiros da abertura às 6h no dia 22?';
    assert.match(await responder('Faltou padeiro na abertura às 6h no dia 22?'),/0 escalados/);
    const r=await responder(q);
    assert.match(r,/22\/12.*Padeiro.*abertura.*06:00.*0 escalados/is);
    assert.match(r,/folga fixa no cadastro/i);
    assert.doesNotMatch(r,/07:00|Renata|Bruno/);
    const sabado=await responder('E no sábado?');
    assert.match(sabado,/26\/12/);
    assert.doesNotMatch(sabado,/07:00|Açougue/);
    assert.match(await responder('Por que fiquei sem padeiros da abertura às 6h?'),/Qual dia ficou sem cobertura/);
    assert.match(await responder('Dia 22'),/0 escalados.*folga fixa no cadastro/is);
    assert.match(await responder('Por que fiquei sem farmacêutico no dia 22?'),/Não reconheci esse cargo/);
    const fixa=await responder('Por que Carlos Simulado folgou em 22/12?');
    assert.match(fixa,/Carlos Simulado.*folga fixa/is);
    assert.doesNotMatch(fixa,/Paulo Simulado/);
    assert.match(await responder('E no dia 22/01/2027?'),/não está no mês aberto/);
    assert.match(await responder('Por que Carlos Simulado folgou no dia 32?'),/Essa data não existe/);
    const auto=await p.evaluate(()=>window.motor5x2.plano().pessoas['4'].folgas.find(k=>{
      const d=new Date(k+'T12:00:00');return statusDiaSet(4,d,11,2026,ultimaEscala.bal)==='dsr'&&!descansosDomingo[k]?.some(x=>x.i===4);
    }));
    assert.ok(auto,'existe dia com folga automática no plano de teste');
    assert.match(await responder('Por que Laura Simulada folgou no dia '+Number(auto.slice(-2))+'?'),/não registra por que escolheu/);
    assert.match(await responder('Onde falta gente na cobertura no dia 25?'),/horários próprios/);
    assert.match(await responder('Onde falta gente por cargo e horário no Açougue?'),/só usa o setor aberto/);
    assert.match(await responder('Onde falta gente na Cozinha?'),/só usa o setor aberto/);
    assert.doesNotMatch(await responder('Você funciona sem internet?'),/Não reconheci esse cargo|Não há escala 5×2 gerada|posto\(s\) sem ninguém/);
    assert.equal(await estado(),antes,'as consultas não alteram a equipe, a escala nem o plano');
    await p.locator('#v265Txt').waitFor({state:'attached'});
    await p.evaluate(()=>window.v265Chat.abrirChat());
    const entrada=p.getByRole('textbox',{name:'Escreva sua dúvida'});
    await entrada.fill('Onde falta gente por cargo e horário no dia 22?');
    await entrada.press('Enter');
    await p.locator('#v265Msgs .bot').filter({hasText:'0 escalados'}).waitFor({state:'visible'});
    await p.evaluate(()=>{document.querySelector('#mes').value='10';document.querySelector('#mes').dispatchEvent(new Event('change',{bubbles:true}));});
    assert.doesNotMatch(await responder('E no sábado?'),/0 escalados|Posto\(s\)/i);
    assert.match(await responder('Onde falta gente por cargo e horário?'),/Não há escala 5×2 gerada/);
    assert.deepEqual(erros,[]);
  }finally{await b.close();}
});
