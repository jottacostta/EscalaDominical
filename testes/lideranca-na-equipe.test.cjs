'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');

test('Setores V402 integra liderança, preserva escolhas e reveza dois líderes',async()=>{
  const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  const p=await browser.newPage({viewport:{width:430,height:860}});
  const erros=[];
  p.on('pageerror',e=>erros.push(e.message));
  await p.route('https://**',r=>r.abort());
  try{
    await p.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
    await p.locator('#comeceFechar:visible').click({timeout:2500}).catch(()=>{});
    await p.locator('[data-home-setor="Padaria"]').click();
    await p.locator('.is-abrir:visible').first().click();
    const linhas=['Matricula;Nome;Horario;Cargo;Turno;Setor;Subsetor;Folga;Situação;StatusERP;SituaçãoDetalhe;DataAdmissão;AptidaoDomingo;SetorEmprestimo;SegundaFolgaFixa'];
    for(let i=1;i<=12;i++)linhas.push(`${100+i};Pessoa Fictícia ${i};${i%2?'06:00-14:20':'14:00-22:20'};Padeiro;${i%2?'Abertura':'Fechamento'};Padaria;;AUTO;A;;;;1;;`);
    linhas.push('250;Encarregado Fictício;08:00-16:20;Encarregado de Padaria;Abertura;Padaria;;AUTO;A;;;;1;;',
      '251;Subencarregado Fictício;14:00-22:20;Subencarregado de Padaria;Fechamento;Padaria;;AUTO;A;;;;1;;',
      '252;Líder Fixo Domingo;06:00-14:20;Líder de Padaria;Abertura;Padaria;;DOM;A;;;;1;;');
    await p.locator('#arquivoTxt').setInputFiles({name:'Equipe_Padaria.txt',mimeType:'text/plain',buffer:Buffer.from(linhas.join('\n'))});
    await p.waitForFunction(()=>equipe.length===15);
    const ids=await p.evaluate(()=>{
      $('mes').value='5';$('ano').value='2027';datasBalanco=[];
      window.v225DefinirFolga(equipe.findIndex(f=>f.matricula==='252'),'0');
      $('modoGeracao').value='mista';atualizarModoGeracao();window.v45GotoStep(3,false);
      return ['250','251','252','101'].map(m=>equipe.findIndex(f=>f.matricula===m));
    });
    const [enc,sub,fixo,oper]=ids;
    const ch=i=>p.locator(`#selecaoDomingosMista [data-dom="6"][data-func="${i}"]`);
    assert.equal(await ch(enc).isEnabled(),true);
    assert.equal(await ch(sub).isEnabled(),true);
    assert.equal(await ch(fixo).isDisabled(),true);
    const agrupar=await p.evaluate(({enc,fixo})=>{
      montarListaManual();
      const campo=i=>$('manualFuncionarios').querySelector(`select[data-func="${i}"]`);
      return {enc:campo(enc).disabled,fixo:campo(fixo).disabled};
    },{enc,fixo});
    assert.deepEqual(agrupar,{enc:false,fixo:true});
    await ch(enc).check();
    await ch(oper).check();
    // Mesmo com uma liderança escolhida, seus controles antigos não formam outra seção.
    if(/V403/.test(await p.title())){
      assert.equal(await p.locator('#liderancaDomingoArea').count(),1);
      assert.equal(await p.locator('#liderancaDomingoArea').isVisible(),false);
      assert.equal(await ch(enc).isVisible(),true);
      assert.equal(await ch(enc).isChecked(),true);
    }

    assert.match(await p.locator('#selecaoDomingosMista [data-geracao-dom="6"] .dom-count').textContent(),/2 escolhidos · meta 7/);
    await p.locator('#selecaoDomingosMista [data-v387-sem-complemento="6"]').check();
    const misto=await p.evaluate(()=>{gerarSetoresCore();return trabalhoDomingo[6]});
    assert.deepEqual([...misto].sort((a,b)=>a-b),[enc,oper].sort((a,b)=>a-b));
    const legado=await p.evaluate(({enc,sub,oper})=>{
      const p=v147MontarProjeto();
      p.config.modoGeracao='manual';
      p.config.liderancaManualDomingo={6:{enc,dsr:{[enc]:{pos:'2027-06-10'}}}};
      p.planejamento.selecaoManualDomingo={6:[enc,oper]};
      p.resultado.ultimaEscala=null;
      v290RestaurarProjeto(p);
      renderSelecaoDomingosGeracao();
      const antes=selecaoManualDomingo[6].slice();
      const campo=$('selecaoDomingosManual').querySelector(`[data-dom="6"][data-func="${enc}"]`);
      campo.click(); renderSelecaoDomingosGeracao();
      return {antes,depois:selecaoManualDomingo[6],dsr:dsrLiderManual(6,enc),subPresente:!!$('selecaoDomingosManual').querySelector(`[data-dom="6"][data-func="${sub}"]`)};
    },{enc,sub,oper});
    assert.deepEqual(legado.antes,[enc,oper]);
    assert.deepEqual(legado.depois,[oper]);
    assert.deepEqual(legado.dsr,{pos:'2027-06-10'});
    assert.equal(legado.subPresente,true);
    for(const modo of ['50','dividir']){
      const auto=await p.evaluate(modo=>{
        $('modoGeracao').value='motor';$('modoGeracao').dispatchEvent(new Event('change',{bubbles:true}));
        $('modoCobertura').value=modo;
        liderancaManualDomingo={};
        v387GuardarDomingos([]);
        gerarSetoresCore();v266Horarios.confirmar();
        return {funcs:equipe.map(f=>[f.matricula,f.folgaFixa]),domingos:domingosDoMes(2027,5).map(d=>({d,nomes:trabalhoDomingo[d]||[],meta:alvosPorDomingo[d]})),
          bal:balancoDoMes(2027,5),valido:!!motor5x2.plano()?.auditoria?.ok};
      },modo);
      const normais=auto.domingos.filter(x=>x.d!==auto.bal);
      assert.equal(auto.valido,true,modo);
      const lideres=normais.map(x=>x.nomes.filter(i=>i===enc||i===sub));
      for(const [idx,x] of normais.entries()){
        assert.equal(x.nomes.length,new Set(x.nomes).size,modo);
        assert.ok(x.nomes.length<=x.meta,JSON.stringify({modo,x,lideres}));
        assert.equal(x.nomes.includes(fixo),false,JSON.stringify({fixo,auto}));
        assert.equal(lideres[idx].length,1,JSON.stringify({modo,x,lideres}));
        if(idx)assert.notEqual(lideres[idx-1][0],lideres[idx][0],JSON.stringify({modo,lideres}));
      }
    }
    assert.deepEqual(erros,[]);
  }finally{await browser.close();}
});

test('V445: 1×1 de uma a cinco lideranças no Automático 50% e por cargo/turno',async()=>{
 const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  for(const n of [1,2,3,4,5]){
   const p=await browser.newPage({viewport:{width:430,height:860}});
   await p.route('https://**',r=>r.abort());
   await p.goto(pathToFileURL(path.join(__dirname,'../setores/index.html')).href);
   await p.locator('#comeceFechar:visible').click({timeout:2500}).catch(()=>{});
   await p.locator('[data-home-setor="Padaria"]').click();await p.locator('.is-abrir:visible').first().click();
   const linhas=['Matricula;Nome;Horario;Cargo;Turno;Setor;Subsetor;Folga;Situação;StatusERP;SituaçãoDetalhe;DataAdmissão;AptidaoDomingo;SetorEmprestimo;SegundaFolgaFixa'];
   for(let i=1;i<=12;i++)linhas.push(`${100+i};Pessoa Fictícia ${i};${i%2?'06:00-14:20':'14:00-22:20'};Padeiro;${i%2?'Abertura':'Fechamento'};Padaria;;AUTO;A;;;;1;;`);
   for(let i=0;i<n;i++)linhas.push(`${250+i};Lider ${i};${i%2?'14:00-22:20':'06:00-14:20'};${['Encarregado','Subencarregado','Líder'][i%3]} de Padaria;${i%2?'Fechamento':'Abertura'};Padaria;;AUTO;A;;;;1;;`);
   await p.locator('#arquivoTxt').setInputFiles({name:'Equipe_Padaria.txt',mimeType:'text/plain',buffer:Buffer.from(linhas.join('\n'))});
   await p.waitForFunction(n=>equipe.length===n+12,n);
   for(const modo of ['50','dividir']){
    const r=await p.evaluate(modo=>{$('mes').value='5';$('ano').value='2027';datasBalanco=[];$('modoGeracao').value='motor';atualizarModoGeracao();$('modoCobertura').value=modo;gerarSetoresCore();v266Horarios.confirmar();return {doms:domingosDoMes(2027,5).map(d=>(trabalhoDomingo[d]||[]).filter(i=>ehLiderancaDomingo(equipe[i])).map(i=>equipe[i].matricula).sort()),ok:!!motor5x2.plano()?.auditoria?.ok}},modo);
    const [a,b,c,d]=r.doms;assert.equal(r.ok,true,JSON.stringify({n,modo,r}));assert.equal(a.length+b.length,n);assert.ok(Math.abs(a.length-b.length)<=1);assert.ok(a.every(i=>!b.includes(i)));assert.deepEqual(a,c);assert.deepEqual(b,d);
   }
   await p.close();
  }
 }finally{await browser.close();}
});
