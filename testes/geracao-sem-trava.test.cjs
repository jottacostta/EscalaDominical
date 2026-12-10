'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');

test('Setores: Manual e Mista mostram escala com pendências; Automático continua protegido',async()=>{
  const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const p=await browser.newPage({viewport:{width:430,height:860}});
    const erros=[];
    p.on('pageerror',e=>erros.push(e.message));
    await p.route('https://**',r=>r.abort());
    await p.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
    await p.locator('#comeceFechar:visible').click({timeout:3000}).catch(()=>{});
    await p.locator('[data-home-setor="Padaria"]').click();
    await p.locator('.is-abrir:visible').first().click();
    const cab='Matricula;Nome;Horario;Cargo;Turno;Setor;Subsetor;Folga;Situação;StatusERP;SituaçãoDetalhe;DataAdmissão;AptidaoDomingo;SetorEmprestimo;SegundaFolgaFixa';
    const linhas=[cab];
    for(let i=1;i<=8;i++)linhas.push(`${100+i};Pessoa Fictícia ${i};${i%2?'06:00-14:20':'14:00-22:20'};Padeiro;${i%2?'Abertura':'Fechamento'};Padaria;;AUTO;A;;;;1;;`);
    await p.locator('#arquivoTxt').setInputFiles({name:'Equipe_Padaria.txt',mimeType:'text/plain',buffer:Buffer.from(linhas.join('\n'))});
    await p.waitForFunction(()=>equipe.length===8);
    const preparar=async(modo,mes)=>{
      await p.evaluate(n=>{
        $('ano').value='2027';$('mes').value=String(n);
        $('mes').dispatchEvent(new Event('change',{bubbles:true}));
      },mes);
      await p.waitForTimeout(400); // a troca de mês restaura as escolhas salvas
      return p.evaluate(m=>{
        const dia=domingosDoMes(+$('ano').value,+$('mes').value)[0];
        $('modoGeracao').value=m;$('modoGeracao').dispatchEvent(new Event('change',{bubbles:true}));
        selecaoManualDomingo={[dia]:m==='manual'?[0,1]:m==='mista'?equipe.map((_,i)=>i):[]};
        horariosManuaisDomingo={};
        window.v45GotoStep(3,false);
        return dia;
      },modo);
    };
    await p.evaluate(()=>{
      const original=window.gerarSetores;
      window.__testeGeracoes=0;
      window.gerarSetores=function(...args){
        const r=original.apply(this,args);window.__testeGeracoes++;return r;
      };
    });
    const gerar=async()=>{
      const anterior=await p.evaluate(()=>{window.v332IrGerar();return window.__testeGeracoes;});
      await p.waitForFunction(n=>window.__testeGeracoes>n&&document.getElementById('v45Progress')?.hidden,anterior,{timeout:10000});
    };
    const resultado=async(dia)=>p.evaluate(d=>({visivel:$('tabelaCard').style.display!=='none',plano:!!ultimaEscala,
      aviso:$('validacao').textContent,escalados:trabalhoDomingo[d]||[]}),dia);
    const manual=await preparar('manual',0);
    await p.evaluate(d=>{
      equipe[1].situacao='AF';
      HORARIOS_OFICIAIS_DOMINGO=[['06:30','15:10'],['07:20','16:00'],['12:00','20:40'],['15:00','23:40']];
      equipe[0].horario='07:05-15:25';equipe[2].horario='16:00-00:20';equipe[2].turno='Fechamento';
      selecaoManualDomingo[d].push(2,3);
      horariosManuaisDomingo[d]={3:'06:30'};
    },manual);
    await gerar();
    const m=await resultado(manual);
    assert.ok(m.plano&&m.visivel,'horário faltando não deve esconder a tabela: '+m.aviso);
    assert.doesNotMatch(m.aviso,/sem horário/);
    const h=await p.evaluate(d=>[0,2,3].map(i=>horarioDomingoSelecionado(d,i)),manual);
    assert.deepEqual(h,['07:20-16:00','12:00-20:40','06:30'],'usa o mais próximo da faixa, respeita 20h40 e preserva a escolha válida');
    assert.equal(await p.evaluate(d=>estadoFinalMes.horariosGeradosDomingo[d][0],manual),'07:20-16:00');
    // Testa duas gerações seguidas com o mesmo mês, sem mudar a seleção.
    const especiais=await p.evaluate(d=>{
      horariosManuaisDomingo[d][2]='15:00';
      gerarSetoresCore();
      const regular=horarioDomingoSelecionado(d,2), aviso=$('validacao').textContent;
      localStorage.setItem(window.v382DomTarde.CH,JSON.stringify([chaveData(new Date(2027,0,d))]));
      gerarSetoresCore();
      return {regular,aviso,especial:horarioDomingoSelecionado(d,2)};
    },manual);
    assert.equal(especiais.regular,'12:00-20:40');
    assert.match(especiais.aviso,/não está disponível neste domingo/);
    assert.equal(especiais.especial,'15:00-23:40');
    assert.ok(m.escalados.includes(0),'não perde a marcação manual');
    assert.ok(!m.escalados.includes(1),'não escala uma pessoa afastada');
    const mista=await preparar('mista',1);
    await gerar();
    const s=await resultado(mista);
    assert.ok(s.plano&&s.visivel,'excesso de selecionados não deve travar a Mista: '+s.aviso);
    assert.match(s.aviso,/acima da meta/);

    // Sem nenhuma opção válida, mesmo assim mostra a escala com aviso.
    const semHora=await preparar('manual',5);
    await p.evaluate(()=>{HORARIOS_OFICIAIS_DOMINGO=[['15:00','23:40']];});
    await gerar();
    const aviso=await resultado(semHora);
    assert.ok(aviso.plano&&aviso.visivel);
    assert.match(aviso.aviso,/sem horário/);
    await p.evaluate(()=>{HORARIOS_OFICIAIS_DOMINGO=HORARIOS_PADRAO_DOMINGO.map(x=>x.slice());});

    // O plano não pode ser aprovado só porque a tela mostrou uma prévia.
    await p.evaluate(()=>{
      const construir=window.motor5x2.construir;
      window.motor5x2.construir=()=>{const plano=construir();plano.regime='invalido';return plano;};
    });
    for(const [k,modo] of ['manual','mista','motor'].entries()){
      const dia=await preparar(modo,k+2);
      await gerar();
      const r=await resultado(dia);
      assert.equal(r.plano,modo!=='motor',r.aviso);
      assert.equal(r.visivel,modo!=='motor',r.aviso);
      assert.match(r.aviso,modo==='motor'?/não foi liberada/:/5×2.*não conferid/i);
      assert.notEqual(await p.evaluate(()=>window.motor5x2.estado().auditoria?.ok),true);
    }
    assert.deepEqual(erros,[]);
  }finally{await browser.close();}
});
