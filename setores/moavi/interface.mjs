import {lerMoavi,combinarMoavi,domingosHerdados} from './leitor.mjs';
import {matricularMoavi} from './otimizador.mjs';
import {vincularCF,rotuloCompensacao} from './historico.mjs';
import * as pdfjs from './vendor/pdf.min.mjs';
pdfjs.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.mjs',import.meta.url).href;
const e=(tag,txt)=>{const a=document.createElement(tag);if(txt!=null)a.textContent=txt;return a;};
const add=(p,tag,txt)=>{const a=e(tag,txt);p.append(a);return a;};
const fmt=c=>c.tipo==='TRABALHA'?(new Date(c.data+'T12:00:00Z').getUTCDay()===0?c.inicio+'–'+c.fim:''):c.tipo==='FERIADO'?rotuloCompensacao(c):({FOLGA:'DSR / FOLGA',FERIAS:'FÉRIAS',FERIADO:'FOLGA FERIADO',AF:'AF',INDEFINIDA:'CONFERIR'})[c.tipo]||c.tipo;
const br=d=>d.slice(8,10)+'/'+d.slice(5,7);
const norm=v=>String(v??'').trim().replace(/^0+(?=\d)/,'');
const MAX_PDFS=16,MAX_LOTE_PDF=100*1024*1024,MAX_PAGINAS_LOTE=128;
function validarLote(arquivos){
 if(arquivos.length>MAX_PDFS||arquivos.reduce((n,f)=>n+f.size,0)>MAX_LOTE_PDF)throw Error('Selecione até 16 PDFs, com no máximo 100 MB ao todo. Importe um setor por vez.');
 if(arquivos.some(f=>f.size>25*1024*1024))throw Error('PDF acima de 25 MB. Divida o arquivo.');
}
function csv(rows){
 const cel=v=>{let t=String(v??'');if(/^[=+\-@]/.test(t))t="'"+t;return '"'+t.replaceAll('"','""')+'"';};
 return '\ufeff'+rows.map(r=>r.map(cel).join(';')).join('\r\n');
}
function tabela(p,headers,rows){
 const wrap=add(p,'div');wrap.className='moavi-table-wrap';const t=add(wrap,'table'),head=add(t,'thead'),hr=add(head,'tr');headers.forEach(x=>add(hr,'th',x));const b=add(t,'tbody');for(const r of rows){const tr=add(b,'tr');r.forEach(x=>add(tr,'td',x));}return t;
}
let painel=null;
export function abrirMoavi(getContext,abrirHistorico){
 if(painel){painel.focus();return;}
 const d=e('dialog');painel=d;d.className='moavi-dialog';
 const css=e('style',`
 .moavi-dialog{box-sizing:border-box;width:min(96vw,1100px);max-height:94dvh;border:1px solid var(--border,#b7d2df);border-radius:16px;background:var(--surface,#fff);color:var(--ink,#17212b);padding:16px;overflow:auto}
 .moavi-dialog::backdrop{background:rgba(15,23,42,.55)}
 .moavi-dialog h2,.moavi-dialog h3{margin:.65rem 0}.moavi-dialog p{margin:.6rem 0}
 .moavi-controls{display:flex;gap:10px;flex-wrap:wrap;align-items:center}.moavi-controls button,.moavi-dialog button{min-height:44px;padding:10px;border:1px solid #9ababf;border-radius:9px;background:#fff;color:#0047ba;font-weight:bold;cursor:pointer}
 .moavi-controls button[data-primary]{background:#0047ba;color:#fff}.moavi-dialog button:disabled{opacity:.6;cursor:not-allowed}
 .moavi-table-wrap{overflow:auto;max-height:55vh;margin:10px 0;border:1px solid #b7d2df}.moavi-table-wrap table{border-collapse:collapse;width:max-content;min-width:100%;font-size:13px}.moavi-table-wrap td,.moavi-table-wrap th{padding:8px;border-bottom:1px solid #dce8ef;white-space:nowrap;text-align:left}.moavi-table-wrap th{position:sticky;top:0;background:#e8f5fc;color:#063e73;z-index:1}
 .moavi-table-wrap .moavi-fer-dia{background:#FFCC00!important;color:#111!important;print-color-adjust:exact;-webkit-print-color-adjust:exact}
 .moavi-msg{background:#e8f5fc;color:#063e73;padding:10px;border-radius:9px;white-space:pre-line}.moavi-warn{background:#fff1c7;color:#7a5700;padding:10px;border-radius:8px}.moavi-datas{display:flex;flex-wrap:wrap;gap:12px}.moavi-datas label{display:flex;gap:4px;align-items:center;min-height:38px}.moavi-datas input{min-height:20px}
 @media print{body.moavi-imprimir>*:not(.moavi-dialog){display:none!important}body.moavi-imprimir .moavi-dialog{display:block!important;position:static;width:100%;max-height:none;overflow:visible;border:0;padding:0}.moavi-dialog .moavi-no-print{display:none!important}.moavi-table-wrap{overflow:visible;max-height:none}.moavi-table-wrap table{font-size:10px;width:100%}.moavi-table-wrap th{position:static}.moavi-dialog::backdrop{display:none}}
 `);
 d.append(css);
 const head=add(d,'h2','📄 Melhorar escala Moavi');
 add(d,'p','Importe os PDFs do setor, inclusive o mês anterior se terminar no primeiro domingo do novo mês. A Moavi define a equipe atual. A FPRE815 complementa o cadastro. Abra a escala original na Tabela mensal do Gabriel para editar e guardar no histórico. Nada é enviado à nuvem sem sua confirmação.');
 const controls=add(d,'div');controls.className='moavi-controls moavi-no-print';
 const input=add(controls,'input');input.type='file';input.accept='application/pdf,.pdf';input.multiple=true;input.setAttribute('aria-label','Selecionar PDFs da Moavi');
 const ler=add(controls,'button','📥 Ler PDFs');ler.dataset.primary='1';
 const limpar=add(controls,'button','🧹 Limpar arquivos');
 const fechar=add(controls,'button','✕ Fechar');
 const lista=add(d,'p','Nenhum PDF selecionado.');lista.className='moavi-no-print';
 const status=add(d,'div','Aguardando os arquivos.');status.className='moavi-msg';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const pre=add(d,'section');const resultado=add(d,'section');
 document.body.append(d);d.showModal();
 let arquivos=[],dados=null,ctx=null,ativo=null,geracao=0,ultimaOpcoes=null;
 function cancelWorker(){if(ativo){ativo.terminate();ativo=null;}}
 function mostrar(m){status.textContent=m;}
 function limparTudo(){geracao++;cancelWorker();arquivos=[];dados=null;ctx=null;input.value='';lista.textContent='Nenhum PDF selecionado.';pre.replaceChildren();resultado.replaceChildren();mostrar('Aguardando os arquivos.');ler.disabled=false;}
 function close(){cancelWorker();geracao++;d.close();d.remove();painel=null;}
 fechar.onclick=close;d.addEventListener('cancel',ev=>{ev.preventDefault();close();});limpar.onclick=limparTudo;
 input.onchange=()=>{
  const candidatos=[...arquivos];
  for(const f of input.files)if(!candidatos.some(a=>a.name===f.name&&a.size===f.size&&a.lastModified===f.lastModified))candidatos.push(f);
  input.value='';
  try{validarLote(candidatos);arquivos=candidatos;lista.textContent=arquivos.map(x=>x.name).join(' • ')||'Nenhum PDF selecionado.';}
  catch(err){mostrar(err.message);}
 };
 ler.onclick=async()=>{
  if(!arquivos.length){mostrar('Selecione ao menos um PDF da Moavi.');return;}
  const token=++geracao;cancelWorker();dados=null;resultado.replaceChildren();pre.replaceChildren();ler.disabled=true;
  try{
   validarLote(arquivos);
   const arr=[];let paginas=0;
   for(const [i,arquivo] of arquivos.entries()){
    if(paginas>=MAX_PAGINAS_LOTE)throw Error('O lote passou de 128 páginas. Importe um setor por vez.');
    mostrar('Lendo arquivo '+(i+1)+' de '+arquivos.length+'…');
    const lido=await lerMoavi(new Uint8Array(await arquivo.arrayBuffer()),pdfjs,(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a;},{maxPaginas:MAX_PAGINAS_LOTE-paginas});
    if(token!==geracao)return;
    paginas+=lido.paginas;arr.push(lido);
   }
   const importacao=combinarMoavi(arr);
   ctx=await getContext(importacao);if(token!==geracao)return;
   if(!ctx?.filial||norm(ctx.filial)!==norm(importacao.filial))throw Error('Importe a FPRE815 da filial '+importacao.filial+' e selecione o setor correto antes de continuar.');
   dados=matricularMoavi(importacao,ctx.quadro);
   const protegidos=dados.pessoas.filter(p=>p.bloqueado).length;mostrar(dados.pessoas.length+' matrículas · '+br(dados.inicio)+' a '+br(dados.fim)+' · filial '+dados.filial+' · '+protegidos+(protegidos===1?' pessoa protegida':' pessoas protegidas')+' (férias/AF).');
   add(pre,'h3','1. Conferir a equipe');
   if(dados.datasContexto?.length)add(pre,'p','Mês aberto: '+dados.inicio.slice(0,7)+'. Os dias anteriores ('+br(dados.datasContexto[0])+' a '+br(dados.datasContexto.at(-1))+') são usados só para conferir folgas e domingos.');
   if(dados.pessoas.some(p=>p.celulas.some(c=>c.tipo==='INDEFINIDA'))){const w=add(pre,'p','Algumas pessoas não aparecem em todos os PDFs. Os dias sem leitura ficam em branco, sem inventar horários ou folgas.');w.className='moavi-warn';}
   if(dados.problemas.length){const w=add(pre,'p','Confira os registros abaixo. Corrija a equipe ou importe os PDFs certos antes de otimizar.');w.className='moavi-warn';tabela(pre,['Matrícula','Data','Motivo'],dados.problemas.map(x=>[x.matricula||'—',x.data?br(x.data):'—',x.motivo]));return;}
   if(dados.divergencias.some(x=>x.tipo==='restricao-domingo')){const w=add(pre,'p','A Moavi tem domingo trabalhado por pessoa marcada como inapta. Abra a escala para revisar: Gabriel mantém essa restrição e aponta a divergência na auditoria.');w.className='moavi-warn';}
   if(dados.divergencias.length){
    const aviso=add(pre,'p','O PDF prevalece. Quem aparece apenas na FPRE815 fica AF nesta proposta. Confira se importou todas as páginas do setor.');aviso.className='moavi-warn';
    const dif=add(pre,'details');add(dif,'summary','Conferir '+dados.divergencias.length+' diferenças com a FPRE815');
    tabela(dif,['Matrícula','Diferença'],dados.divergencias.map(x=>[x.matricula,x.motivo]));
   }
   if(dados.ausentes.length)tabela(pre,['Matrícula','Funcionário','Situação nesta proposta'],dados.ausentes.map(p=>[p.matricula,p.nome,'AF · fora da operação']));
   const campos=new Map();
   tabela(pre,['Matrícula','Nome','Cargo','Horário'],dados.pessoas.map(p=>[p.matricula,p.nome,p.cargo||'Não informado',p.habitual?p.habitual.inicio+'–'+p.habitual.fim:'Não informado']));
   for(const p of dados.pessoas.filter(x=>x.cargoPendente||x.horarioPendente)){
    const box=add(pre,'div');box.className='moavi-datas moavi-no-print';add(box,'strong',p.nome+' · '+p.matricula);
    const c={};
    const inputCampo=(txt,tipo)=>{const l=add(box,'label');add(l,'span',txt);const x=add(l,'input');x.type=tipo;x.required=true;x.setAttribute('aria-label',txt+' '+p.matricula);return x;};
    if(p.cargoPendente)c.cargo=inputCampo('Cargo','text');
    if(p.horarioPendente){c.inicio=inputCampo('Entrada','time');c.fim=inputCampo('Saída','time');}
    campos.set(p.matricula,c);
   }
   if(campos.size)add(pre,'p','Preencha somente os cargos ou horários que os documentos não informam. Vale apenas para esta proposta.');

   add(pre,'h3','2. Confirmar dias protegidos');add(pre,'p','Marque feriados e balanços. Em feriado aberto, Gabriel pode redistribuir poucos DSR; feriado fechado e balanço são protegidos.');
   const herdados=domingosHerdados(dados);if(herdados.length)add(pre,'p','Domingo '+herdados.map(br).join(', ')+' já fechado no PDF do mês anterior; permanece exatamente como na Moavi.');
   const area=add(pre,'div');area.className='moavi-datas moavi-no-print';
   const controles=dados.datas.map(data=>{const l=add(area,'label');add(l,'span',br(data));const x=add(l,'select');x.setAttribute('aria-label','Proteção de '+br(data));for(const [v,t] of [['','Livre'],['feriado','Feriado aberto'],['fechado','Feriado fechado'],['balanco','Balanço']]){const opt=add(x,'option',t);opt.value=v;}x.value=(ctx.balancos||[]).includes(data)?'balanco':(ctx.feriados||[]).includes(data)?(dados.pessoas.some(p=>p.celulas.find(c=>c.data===data)?.tipo==='TRABALHA')?'feriado':'fechado'):'';return {data,x};});
   const anteriores=(dados.datasContexto||[]).filter(d=>(ctx.feriados||[]).includes(d)).map(data=>{const l=add(area,'label');const x=add(l,'input');x.type='checkbox';x.checked=true;add(l,'span',br(data)+' · feriado anterior (somente origem de compensação)');return {data,x};});
   add(pre,'p','Confira os horários mínimos de cobertura da loja.');
   const hbox=add(pre,'div');hbox.className='moavi-datas moavi-no-print';
   const hinput=(titulo,valor)=>{const l=add(hbox,'label');add(l,'span',titulo);const x=add(l,'input');x.type='time';x.value=valor;x.required=true;return x;};
   const abertura=hinput('Abertura',ctx.abertura||'07:00'),fim=hinput('Fechamento dias úteis',ctx.fechamento||'22:00'),fimDom=hinput('Fechamento domingos',ctx.fechamentoDomingo||'20:20');
   const importar=add(pre,'button','📥 Abrir na tabela mensal');importar.dataset.primary='1';
   const opt=add(pre,'button','🤖 Gerar proposta 1×1');opt.className='moavi-no-print';opt.dataset.primary='1';
   function preparar(){
    const complementos=Object.fromEntries([...campos].map(([k,c])=>[k,Object.fromEntries(Object.entries(c).map(([n,x])=>[n,x.value.trim()]))]));
    dados=matricularMoavi(importacao,ctx.quadro,complementos);
    if(dados.pessoas.some(p=>p.cargoPendente||p.horarioPendente)){mostrar('Informe o cargo e horário que faltam antes de gerar.');return;}
    if(!abertura.value||!fim.value||!fimDom.value){mostrar('Informe os horários de cobertura da loja.');return;}
    const opcoes={setor:ctx.setor,abertura:abertura.value,fechamento:fim.value,fechamentoDomingo:fimDom.value,horariosDomingo:ctx.horariosDomingo,balancos:[...controles.filter(x=>x.x.value==='balanco').map(x=>x.data),...(ctx.balancos||[]).filter(d=>(dados.datasContexto||[]).includes(d))],feriados:[...controles.filter(x=>['feriado','fechado'].includes(x.x.value)).map(x=>x.data),...anteriores.filter(x=>x.x.checked).map(x=>x.data)],feriadosFechados:controles.filter(x=>x.x.value==='fechado').map(x=>x.data)};
    vincularCF(dados,opcoes);
    return opcoes;
   }
   importar.onclick=async()=>{try{const opcoes=preparar();if(!opcoes)return;if(await abrirHistorico?.(dados,opcoes))close();}catch(err){mostrar(err.message);}};
   opt.onclick=()=>{const opcoes=preparar();if(!opcoes)return;
    ultimaOpcoes=opcoes;const local=++geracao;cancelWorker();opt.disabled=true;resultado.replaceChildren();mostrar('Gabriel está comparando a cobertura por cargo, horário e folgas…');
    function concluir(out){if(local!==geracao)return;opt.disabled=false;if(!out.ok){mostrar(out.erro);return;}const r=out.resultado;mostrar(!r.auditoria.pronta?'Proposta calculada com pendências: '+r.alteracoes.length+' alterações. Confira os postos e folgas abaixo antes de replicar.':r.melhorou?'Proposta calculada: '+r.alteracoes.length+' células sugeridas. Confira antes de replicar.':'A escala importada não apresentou melhora com as regras atuais.');renderResultado(r);}
    try{ativo=new Worker(new URL('./worker.mjs',import.meta.url),{type:'module'});ativo.onmessage=ev=>{cancelWorker();concluir(ev.data);};ativo.onerror=()=>{cancelWorker();concluir({ok:false,erro:'Não foi possível calcular a proposta. Tente novamente.'});};ativo.postMessage({dados,opcoes});}catch(err){concluir({ok:false,erro:'Não foi possível iniciar o otimizador local.'});}
   };
  }catch(err){if(token===geracao)mostrar(err.message||'Não foi possível ler o PDF.');}finally{if(token===geracao)ler.disabled=false;}
 };
 function renderResultado(r){
  resultado.replaceChildren();add(resultado,'h3','3. Cobertura: antes e depois');
  if(r.avisos.length){const al=add(resultado,'div');al.className='moavi-warn';add(al,'strong','⚠️ Confira antes de replicar');const ul=add(al,'ul');for(const a of r.avisos)add(ul,'li',a);}
  if(r.auditoria.cobertura.length||r.auditoria.folgas.length||r.auditoria.jornadas?.length||r.auditoria.pendencias?.length){
   const pend=add(resultado,'section');add(pend,'h3','Pendências da auditoria');
   if(r.auditoria.cobertura.length)tabela(pend,['Dia','Cobertura a completar','Situação'],r.auditoria.cobertura.map(x=>[br(x.data),x.faltas.join('; '),x.protegido?'Dia protegido: confira a operação':'Revise a cobertura']));
   if(r.auditoria.jornadas?.length)tabela(pend,['Funcionário','Início','Fim','Dias seguidos'],r.auditoria.jornadas.map(x=>[x.nome,br(x.inicio),br(x.fim),x.dias]));
   if(r.auditoria.pendencias?.length)tabela(pend,['Funcionário / grupo','Dia','Pendência obrigatória'],r.auditoria.pendencias.map(x=>[x.nome||'Equipe',br(x.data),x.motivo]));
   if(r.auditoria.folgas.length)tabela(pend,['Funcionário','Semana','Folgas antes','Folgas propostas','Meta'],r.auditoria.folgas.map(x=>[x.nome,br(x.inicio)+' a '+br(x.fim),x.antes,x.total,2]));
  }
  tabela(resultado,['Dia','Equipe antes','Equipe proposta','Abertura antes','Abertura proposta','Intermediário antes','Intermediário proposta','Fechamento antes','Fechamento proposta','Folgas antes','Folgas propostas'],r.coberturaDepois.map((d,i)=>{const a=r.coberturaAntes[i];return [br(d.data),a.total,d.total,a.abertura,d.abertura,a.intermediario,d.intermediario,a.fechamento,d.fechamento,a.folgas,d.folgas];}));
  const det=add(resultado,'details');add(det,'summary','Conferir cobertura de cada cargo e horário');
  for(const [i,d] of r.coberturaDepois.entries()){
   const a=r.coberturaAntes[i],bloco=add(det,'details');add(bloco,'summary',br(d.data)+' — '+d.total+' trabalhando');
   const renderHora=k=>{const [h,...c]=k.split('|'),n=Number(h);return c.join('|')+' · '+String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');};
   tabela(bloco,['Cargo / horário de entrada','Antes','Proposta'],[...new Set([...Object.keys(a.horarios),...Object.keys(d.horarios)])].sort().map(k=>[renderHora(k),a.horarios[k]||0,d.horarios[k]||0]));
  }
  add(resultado,'h3','4. Alterações para replicar na Moavi');
  const cab=['Matrícula','Funcionário','Cargo','Data','Escala atual','Sugestão'];
  const rows=r.alteracoes.map(x=>[x.matricula,x.nome,x.cargo,br(x.data),fmt(x.antes),fmt(x.depois)]);
  tabela(resultado,cab,rows);
  if(dados.ausentes.length){add(resultado,'h3','Afastados (AF): somente na FPRE815');tabela(resultado,['Funcionário','Cargo','Situação'],dados.ausentes.map(p=>[p.nome,p.cargo,'AF · fora da operação']));}
  add(resultado,'h3','Tabela proposta completa');
  const proposta=tabela(resultado,['Funcionário','Cargo',...dados.datas.map(br)],r.pessoas.map(p=>[p.nome,p.cargo,...p.celulas.map(fmt)]));
  dados.datas.forEach((data,i)=>{if(ultimaOpcoes.feriados.includes(data)){proposta.tHead.rows[0].cells[i+2].classList.add('moavi-fer-dia');for(const [j,p] of r.pessoas.entries())if(p.celulas[i]?.tipo==='TRABALHA')proposta.tBodies[0].rows[j].cells[i+2].classList.add('moavi-fer-dia');}});
  const a=add(resultado,'div');a.className='moavi-controls moavi-no-print';
  const abrir=add(a,'button','📥 Abrir proposta na tabela mensal');abrir.onclick=async()=>{try{if(await abrirHistorico?.(dados,ultimaOpcoes,r.pessoas))close();}catch(err){mostrar(err.message);}};
  const exp=add(a,'button','⬇️ Baixar lista de alterações CSV');exp.onclick=()=>{const href=URL.createObjectURL(new Blob([csv([cab,...rows])],{type:'text/csv;charset=utf-8'}));const link=e('a');link.href=href;link.download='proposta_moavi_'+dados.inicio+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(href),250);};
  const imp=add(a,'button','🖨️ Imprimir proposta');imp.onclick=()=>{document.body.classList.add('moavi-imprimir');try{window.print();}finally{document.body.classList.remove('moavi-imprimir');}};
  resultado.scrollIntoView({block:'start'});
 }
}
