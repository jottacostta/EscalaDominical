'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');

test('PDF Setores: largura útil do A4, até o último dia, sem encolher a fonte',async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    // A4 horizontal menos 8 mm por lado, arredondado ao pixel CSS.
    const largura=Math.floor((297-16)*96/25.4);
    const p=await b.newPage({viewport:{width:largura,height:800}});
    const erros=[];
    p.on('pageerror',e=>erros.push(e.message));
    await p.route('https://**',r=>r.abort());
    await p.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
    await p.locator('#comeceFechar:visible').click({timeout:3000}).catch(()=>{});
    await p.locator('[data-home-setor="Padaria"]').click();
    await p.locator('.is-abrir:visible').first().click();
    const cab='Matricula;Nome;Horario;Cargo;Turno;Setor;Subsetor;Folga;Situação;StatusERP;SituaçãoDetalhe;DataAdmissão;AptidaoDomingo;SetorEmprestimo;SegundaFolgaFixa';
    const linhas=[cab];
    for(let i=1;i<=Number(process.env.PDF_PESSOAS||14);i++){
      linhas.push(`${100+i};Pessoa Simulada ${i} da Silva Ferreira;${i%2?'14:00-22:20':'06:00-14:20'};Padeiro;${i%2?'Fechamento':'Abertura'};Padaria;;AUTO;A;;;;1;;`);
    }
    const total=linhas.length-1;
    await p.locator('#arquivoTxt').setInputFiles({name:'Equipe_Padaria.txt',mimeType:'text/plain',buffer:Buffer.from(linhas.join('\n'))});
    await p.waitForFunction(n=>equipe.length===n,total);
    await p.evaluate(()=>{
      document.getElementById('mes').value='11';document.getElementById('ano').value='2026';
      window.print=()=>{window.__abriuImpressao=true;};gerarSetoresCore();
    });
    await p.waitForFunction(()=>ultimaEscala?.mes===11);
    await p.locator('.desk-acoes [data-desk="print"]:visible').click({timeout:1500}).catch(async()=>{
      await p.locator('#btnMenu').click();
      await p.locator('#mainMenu [data-action="print"]').click();
    });
    await p.waitForFunction(()=>window.__abriuImpressao);
    // A tabela pode ser reconstruída ao alternar a mídia; uma célula
    // removida do DOM tem fonte vazia, mesmo com o CSS correto.
    const fonteNaTela=async()=>{
      const h=await p.waitForFunction(()=>{
        const celula=document.querySelector('#tabelaEscala td');
        return celula?.isConnected&&getComputedStyle(celula).fontSize;
      });
      try{return await h.jsonValue();}finally{await h.dispose();}
    };
    for (const runtime of ['desktop','mobile']){
      await p.evaluate(r=>document.documentElement.dataset.runtime=r,runtime);
      const tela=await fonteNaTela();
      await p.emulateMedia({media:'print',colorScheme:'dark'});
      const r=await p.evaluate(()=>{
        const t=document.getElementById('tabelaEscala'),b=t.getBoundingClientRect();
        const ultimo=t.tHead.rows[0].lastElementChild.getBoundingClientRect();
        const visivel=e=>getComputedStyle(e).display!=='none';
        return {esquerda:b.left,direita:b.right,largura:b.width,ultimo:ultimo.right,
          dia:t.tHead.rows[0].lastElementChild.firstChild.textContent,linhas:t.tBodies[0].rows.length,
          fonte:parseFloat(getComputedStyle(t.tBodies[0].rows[0].lastElementChild).fontSize),
          nome:parseFloat(getComputedStyle(t.tBodies[0].rows[0].firstElementChild).fontSize),
          menu:visivel(document.querySelector('.top-header')),
          legenda:visivel(document.querySelector('.v384-legenda-pdf')),
          horas:[...t.querySelectorAll('td[data-texto-pdf]')].some(td=>/^\d{2}:\d{2}\n\d{2}:\d{2}$/.test(td.dataset.textoPdf))};
      });

      assert.ok(r.esquerda<2 && r.largura>=largura-2 && r.direita<=largura+1,`${runtime}: tabela não ocupa a largura útil: ${JSON.stringify(r)}`);
      assert.ok(Math.abs(r.ultimo-largura)<2,'o último dia cabe no limite direito');
      assert.equal(r.dia,'31');
      assert.equal(r.linhas,total);
      assert.ok(r.fonte>=9.3 && r.nome>=11.9,'fonte mínima de 7 pt nos dias e 9 pt no nome');
      assert.equal(r.menu,false);
      assert.ok(r.legenda&&r.horas,'imprime a legenda e separa apenas o início e o fim do horário');
      if(runtime==='desktop'){
        const pdf=await p.pdf({path:process.env.PDF_AMOSTRA,preferCSSPageSize:true,printBackground:true});
        assert.match(pdf.toString('latin1'),/\/MediaBox \[0 0 84[0-3](?:\.\d+)? 59[3-7](?:\.\d+)?\]/,'o PDF real tem folha A4 deitada');
      }
      await p.emulateMedia({media:'screen'});
      assert.equal(await fonteNaTela(),tela);
    }
    assert.deepEqual(erros,[]);
  }finally{await b.close();}
});

test('Resumo: tabela mensal agrupa cargos, ordena nomes A–Z e preserva as escalas',async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const p=await b.newPage();
    const erros=[];
    p.on('pageerror',e=>erros.push(e.message));
    await p.route('https://**',r=>r.abort());
    await p.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
    const r=await p.evaluate(()=>{
      const pessoas=[['Zélia','Padeiro'],['Zoe','Balconista'],['Álvaro',' PADEIRO '],['Ana','Balconista'],['Bia','Padeiro']];
      equipe=pessoas.map(([nome,cargo],i)=>({nome,cargo,matricula:String(100+i),setor:'Padaria',situacao:'A',folgaPendente:true}));
      const antes=equipe.map(f=>f.matricula);
      ultimaEscala=null;
      trabalhoDomingo={6:[2,3]};
      renderTabela(11,2026,27);
      return {antes,depois:equipe.map(f=>f.matricula),linhas:[...document.querySelectorAll('#tabelaEscala tbody tr')].map(tr=>[
        tr.cells[0].textContent,tr.cells[1].textContent.trim(),tr.cells[8].textContent==='FOLGA DOM'
      ])};
    });
    assert.deepEqual(r.linhas,[
      ['ANA','BALCONISTA',false],['ZOE','BALCONISTA',true],
      ['ÁLVARO','PADEIRO',false],['BIA','PADEIRO',true],['ZÉLIA','PADEIRO',true]
    ]);
    assert.deepEqual(r.depois,r.antes);
    await p.emulateMedia({media:'print'});
    assert.deepEqual(await p.locator('#tabelaEscala tbody tr td:first-child').allTextContents(),r.linhas.map(l=>l[0]));
    assert.deepEqual(erros,[]);
  }finally{await b.close();}
});

test('Resumo: os totais semanais reproduzem as folgas da tabela mensal em cada data',async()=>{
  const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const p=await b.newPage({viewport:{width:360,height:800}});
    const erros=[];p.on('pageerror',e=>erros.push(e.message));
    await p.route('https://**',r=>r.abort());
    await p.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
    await p.evaluate(()=>{
      equipe=[{nome:'Zélia fictícia',cargo:'Padeiro',setor:'Padaria',folgaFixa:2},
        {nome:'Ana fictícia',cargo:'Balconista',setor:'Padaria',folgaFixa:2}];
      trabalhoDomingo={6:[0,1],13:[0],20:[1],27:[0,1]};
      trabalhoFeriado={}; descansosDomingo={};
      const data=dt=>dt.getDate();
      // A escala exibida tem folgas automáticas, DSR no Natal, sábado e semana final parcial.
      window.ehDescansoAssociado=(i,dt)=>(i===0?[2,12,25,30]:[3,10,21,31]).includes(data(dt));
      ultimaEscala={mes:11,ano:2026,doms:[6,13,20,27],bal:null,setor:$('setorSelecionado').value};
      renderTabela(11,2026,null);
      window.v45EnsureResultSummary?.();
    });
    const ler=()=>p.evaluate(()=>{
      const linhas=[...document.querySelectorAll('#tabelaEscala tbody tr')];
      const tabela=Array.from({length:31},(_,i)=>linhas.filter(tr=>/^(?:FOLGA|FOLGA DOM|DSR)$/.test(tr.cells[i+3].textContent.trim())).length);
      const grade=[...document.querySelectorAll('.summary-dsr-day[data-dia-mes]')];
      const dias=Object.fromEntries(grade.map(el=>[el.dataset.diaMes,Number(el.querySelector('.summary-dsr-value').textContent)]));
      return {tabela,dias,total:grade.length,natal:linhas.map(tr=>tr.cells[27].textContent.trim()),larguraOk:grade.every(x=>x.getBoundingClientRect().right<=360)};
    });
    const antes=await ler();
    assert.equal(antes.total,31);
    assert.deepEqual(Object.values(antes.dias),antes.tabela);
    assert.deepEqual(antes.natal,['FOLGA FER.','DSR']);
    assert.equal(antes.dias[12],1);
    assert.equal(antes.dias[13],1);
    assert.equal(antes.dias[31],1);
    assert.ok(antes.larguraOk);
    await p.evaluate(()=>{
      window.ehDescansoAssociado=(i,dt)=>i===0&&dt.getDate()===4;
      // Atualiza a tabela, como no fluxo de Otimizar folgas, sem chamar o gráfico separadamente.
      renderTabela(11,2026,null);
    });
    const depois=await ler();
    assert.deepEqual(Object.values(depois.dias),depois.tabela);
    assert.equal(depois.dias[4],1);
    assert.equal(depois.dias[25],0);
    assert.deepEqual(erros,[]);
  }finally{await b.close();}
});
