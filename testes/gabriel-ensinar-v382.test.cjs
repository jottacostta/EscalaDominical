'use strict';
// V382 [Claude] — "Não era isso? Me ensine": o Gabriel guarda a frase que não entendeu, sem nomes nem matrículas.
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
    ].join('\n'))
  });
  await p.waitForFunction(()=>equipe.length===8);
  await p.evaluate(()=>{
    document.getElementById('mes').value='11';document.getElementById('ano').value='2026';
    window.v270Gabriel.relogio=()=>new Date(2026,11,21,12);
    gerarSetoresCore();
  });
  await p.waitForFunction(()=>ultimaEscala?.mes===11&&window.motor5x2.plano()?.auditoria?.ok===true);
  return {p,erros};
}

test('V382: a máscara tira nomes e matrículas da equipe antes de a frase sair do aparelho',async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const {p,erros}=await abrir(b);
    const m=t=>p.evaluate(t=>window.v382Ensinar.mascarar(t),t);
    assert.equal(await m('Por que o Carlos Simulado folgou?'),'Por que o [pessoa] folgou?');
    assert.equal(await m('a ana folga na semana'),'a [pessoa] folga na semana','nome curto só como palavra inteira');
    assert.equal(await m('joao nao veio'),'[pessoa] nao veio','sem acento e em minúsculas');
    assert.equal(await m('<b>Carlos Simulado</b> folga'),'[pessoa] folga','tira o HTML antes');
    assert.equal(await m('matrícula 12345 do Rui'),'matrícula [matrícula] do [pessoa]');
    assert.equal(await m('folga dos padeiros no dia 22'),'folga dos padeiros no dia 22','"dos" do nome não é trocado');
    assert.equal(await m('Tom &amp; Jerry &lt;3'),'Tom & Jerry <3','decodifica o HTML');
    assert.deepEqual(erros,[]);
  }finally{await b.close();}
});
