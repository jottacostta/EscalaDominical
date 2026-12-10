'use strict';
// V382 [Claude] — Calendário em Configurações: o gestor toca no domingo que vai fechar mais tarde (até 23:40).
// Só os domingos marcados ganham os horários até 23:40; os outros continuam até 20:40. Dados fictícios.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');

const CAB='Matricula;Nome;Horario;Cargo;Turno;Setor;Subsetor;Folga;Situação;StatusERP;SituaçãoDetalhe;DataAdmissão;AptidaoDomingo;SetorEmprestimo;SegundaFolgaFixa';

test('V382: calendário para escolher quais domingos fecham mais tarde',async()=>{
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
    for(let k=0;k<6;k++)linhas.push(`${101+k};Pessoa ${String.fromCharCode(65+k)} Simulada;${k%2?'14:00-22:20':'06:00-14:20'};Padeiro;${k%2?'Fechamento':'Abertura'};Padaria;;AUTO;A;;;;1;;`);
    await p.locator('#arquivoTxt').setInputFiles({name:'Equipe_Padaria.txt',mimeType:'text/plain',buffer:Buffer.from(linhas.join('\n'))});
    await p.waitForFunction(()=>equipe.length===6);
    await p.evaluate(()=>{const m=document.getElementById('mes'),a=document.getElementById('ano');a.value='2026';m.value='11';m.dispatchEvent(new Event('change',{bubbles:true}));v45GotoStep(1,false);});

    const cal=p.locator('#v382DomTarde');
    await cal.scrollIntoViewIfNeeded();
    await assert.doesNotReject(cal.getByText('Domingos que fecham mais tarde').waitFor({state:'visible',timeout:5000}));
    assert.match(await cal.innerText(),/dezembro de 2026/i,'abre no mês da escala');
    const dom20=cal.getByRole('button',{name:'Domingo 20/12'});
    assert.equal(await dom20.getAttribute('aria-pressed'),'false');
    assert.equal(await cal.getByRole('button',{name:/^Domingo /}).count(),4,'dezembro/2026 tem 4 domingos para tocar');

    const fim=d=>p.evaluate(d=>listaHorariosDomingoParaData(d).reduce((m,x)=>Math.max(m,horaMinutos(x[1])),0),d);
    const ate2040=await p.evaluate(()=>horaMinutos('20:40')), ate2340=await p.evaluate(()=>horaMinutos('23:40'));
    assert.equal(await fim(20),ate2040,'antes de marcar, o domingo 20 fecha até 20:40');

    await dom20.click();
    assert.equal(await dom20.getAttribute('aria-pressed'),'true');
    assert.equal(await fim(20),ate2340,'domingo 20 marcado: horários até 23:40');
    assert.equal(await fim(13),ate2040,'domingo 13 não marcado: continua até 20:40');
    assert.match(await p.locator('#domingoPerfilResumo').innerText(),/20\/12/,'o resumo diz qual domingo fecha mais tarde');

    // As setas trocam o mês mostrado no calendário.
    await cal.getByRole('button',{name:'Próximo mês'}).click();
    assert.match(await cal.innerText(),/janeiro de 2027/i);

    // Guarda no aparelho e volta depois de recarregar.
    await p.reload();
    assert.equal(await p.evaluate(()=>window.v382DomTarde.tem('2026-12-20')),true,'a marcação fica salva');
    assert.equal(await p.evaluate(()=>window.v382DomTarde.tem('2027-12-19')),false);

    // Tocar de novo desmarca.
    await p.evaluate(()=>{v45GotoStep(1,false);});
    await p.evaluate(()=>{const m=document.getElementById('mes'),a=document.getElementById('ano');a.value='2026';m.value='11';m.dispatchEvent(new Event('change',{bubbles:true}));});
    const de20=p.locator('#v382DomTarde').getByRole('button',{name:'Domingo 20/12'});
    await de20.scrollIntoViewIfNeeded();
    await de20.click();
    assert.equal(await de20.getAttribute('aria-pressed'),'false');
    assert.equal(await p.evaluate(()=>window.v382DomTarde.tem('2026-12-20')),false);
    assert.deepEqual(erros,[]);
  }finally{await b.close();}
});
