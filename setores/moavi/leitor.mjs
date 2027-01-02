// Leitor local de PDFs de escala Moavi. Os dados do arquivo nunca saem do navegador.
const normalizarMatricula=v=>String(v??'').trim().replace(/^0+(?=\d)/,'');
const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim();
const isoBR=v=>{const m=String(v).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);if(!m)throw Error('Data inválida no PDF.');const iso=m[3]+'-'+m[2]+'-'+m[1];if(new Date(iso+'T12:00:00Z').toISOString().slice(0,10)!==iso)throw Error('Data inválida.');return iso;};
export const datasPeriodo=(inicio,fim)=>{const dias=[];for(let d=new Date(inicio+'T12:00:00Z');d<=new Date(fim+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+1)){dias.push(d.toISOString().slice(0,10));if(dias.length>42)throw Error('Importe um período de até seis semanas.');}if(!dias.length)throw Error('Período inválido.');return dias;};
const agrupar=(itens,tol=1)=>{const grupos=[];for(const it of itens.sort((a,b)=>a.y-b.y||a.x-b.x)){const g=grupos.at(-1);if(g&&Math.abs(it.y-g.y)<=tol)g.itens.push(it);else grupos.push({y:it.y,itens:[it]});}return grupos;};
const corp=(r,g,b)=>r>210&&g>55&&g<180&&b<130?'FERIAS':r>65&&b>110&&b>g*1.15&&r>g*1.05?'FERIADO':b>150&&g>85&&g>b*.35&&r<100&&g>r?'FOLGA':'INDEFINIDA';
// Usa cor predominante do retângulo ao redor da letra, não a cor branca da letra F.
function corCelula(ctx,x,y,scale,larg){
 const x0=Math.max(0,Math.round((x-larg*.30)*scale)), x1=Math.min(ctx.canvas.width,Math.round((x+larg*.30)*scale));
 const y0=Math.max(0,Math.round((y-5)*scale)), y1=Math.min(ctx.canvas.height,Math.round((y+1)*scale));
 const w=x1-x0,h=y1-y0;if(!Number.isFinite(w)||!Number.isFinite(h)||w<1||h<1)return 'INDEFINIDA';
 const arr=ctx.getImageData(x0,y0,w,h).data, freq={};
 for(let i=0;i<arr.length;i+=4){const c=corp(arr[i],arr[i+1],arr[i+2]);if(c!=='INDEFINIDA')freq[c]=(freq[c]||0)+1;}
 return Object.entries(freq).sort((a,b)=>b[1]-a[1])[0]?.[0]||'INDEFINIDA';
}
const HORA=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
// V438: nas escalas semanais Moavi imprime os dois blocos da jornada,
// separados pelo intervalo; nas mensais imprime apenas entrada e saída.
function horarioCelula(ts,data){
 const t=ts.map(x=>x.t).join(' '),re=/(?:[01]\d|2[0-3]):[0-5]\d/g,horas=t.match(re)||[];
 if(t.replace(re,'').replace(/[\s–—-]/g,'')||![2,4].includes(horas.length)||!horas.every(h=>HORA.test(h)))return null;
 if(horas.length===2)return {data,tipo:'TRABALHA',inicio:horas[0],fim:horas[1]};
 // Preserva os dois blocos originais, sem confundir a saída para refeição com o fim do expediente.
 return {data,tipo:'TRABALHA',inicio:horas[0],fim:horas[3],intervalos:[{inicio:horas[0],fim:horas[1]},{inicio:horas[2],fim:horas[3]}]};
}
// V446: limites de memória e trabalho aplicados também ao leitor chamado diretamente.
export async function lerMoavi(bytes,pdfjs,canvasFactory,limites={}){
 if(!bytes||bytes.byteLength>25*1024*1024)throw Error('PDF acima de 25 MB. Divida o arquivo.');
 const maxPaginas=Math.min(64,limites.maxPaginas??64), maxPixels=16*1024*1024;
 const loader=pdfjs.getDocument({data:new Uint8Array(bytes),isEvalSupported:false,enableScripting:false,useSystemFonts:true,disableAutoFetch:true,disableStream:true,disableRange:true,maxImageSize:maxPixels,canvasMaxAreaInBytes:4*maxPixels});
 try{
  const doc=await loader.promise;if(!Number.isInteger(doc.numPages)||doc.numPages<1||doc.numPages>maxPaginas)throw Error('O PDF tem muitas páginas. Divida os arquivos por setor.');
  let meta=null;const pessoas=[],problemas=[];
  for(let p=1;p<=doc.numPages;p++){
   const page=await doc.getPage(p),v=page.getViewport({scale:1}),v2=page.getViewport({scale:3});
   const w=Math.ceil(v2.width),h=Math.ceil(v2.height);
   if(!Number.isFinite(w)||!Number.isFinite(h)||w<1||h<1||w>8192||h>8192||w*h>maxPixels)throw Error('Página '+p+': tamanho de página acima do limite. Divida o PDF em folhas menores.');
   const conteudo=(await page.getTextContent()).items;
   if(conteudo.length>40000||conteudo.reduce((n,x)=>n+(x.str?.length||0),0)>2000000)throw Error('Página '+p+': conteúdo acima do limite de leitura.');
   const itens=conteudo.filter(q=>q.str?.trim()).map(q=>{const [x,y]=v.convertToViewportPoint(q.transform[4],q.transform[5]);return {t:q.str.trim(),x,y,cx:x+q.width/2,h:q.height};});
   const topo=itens.filter(t=>t.y<70).map(q=>q.t).join(' ');
   const periodo=topo.match(/Per[ií]odo\s*:\s*(\d{2}\/\d{2}\/\d{4})\s*[-–]\s*(\d{2}\/\d{2}\/\d{4})/i);
   const filial=topo.match(/Empresa\s*:\s*(\d+)\s*\|/i);
   if(!periodo||!filial)throw Error('Página '+p+': não reconheci o período e a filial Moavi.');
   const inicio=isoBR(periodo[1]),fim=isoBR(periodo[2]),datas=datasPeriodo(inicio,fim),m={filial:normalizarMatricula(filial[1]),inicio,fim,datas};
   if(meta&&JSON.stringify(meta)!==JSON.stringify(m))throw Error('O PDF mistura filiais ou períodos diferentes.');meta=m;
   const dias=agrupar(itens.filter(t=>/^\d{1,2}$/.test(t.t)&&t.y<100&&t.x>60)).find(g=>g.itens.length===datas.length&&g.itens.every((t,j)=>+t.t===+datas[j].slice(8)));
   if(!dias)throw Error('Página '+p+': não reconheci todas as colunas de datas.');
   const cols=dias.itens.map(t=>t.cx), passo=cols.length>1?(cols.at(-1)-cols[0])/(cols.length-1):40;
   const margem=cols[0]-passo*.5;
   const nomes=agrupar(itens.filter(t=>t.x<margem&&t.y>dias.y+10)).map(g=>({...g,t:g.itens.map(t=>t.t).join(' ')}));
   const assin=nomes.filter(g=>/^Ass\s*:/i.test(g.t));
   const rows=nomes.filter(g=>/^\d{3,10}\s*\|/.test(g.t));
   if(!rows.length||assin.length!==rows.length)throw Error('Página '+p+': linhas de funcionários incompletas.');
   const canvas=canvasFactory(w,h),ctx=canvas.getContext('2d',{willReadFrequently:true});
   try{
   await page.render({canvasContext:ctx,viewport:v2,canvas}).promise;
   for(const [j,row] of rows.entries()){
    const mt=row.t.match(/^(\d{3,10})\s*\|\s*(.+)$/),ass=assin.find(a=>a.y>=row.y&&a.y<row.y+15);
    if(!mt||!ass)throw Error('Página '+p+': linha de matrícula sem assinatura.');
    const label=nomes.filter(g=>g.y<row.y&&g.y>dias.y+10&&!/^\d+\s*\||^Ass\s*:/.test(g.t)).at(-1)?.t||'Não identificado';
    const celulas=datas.map((data,k)=>{
     const ts=itens.filter(t=>t.cx>=cols[k]-passo*.50&&t.cx<cols[k]+passo*.50&&t.y>=row.y-1&&t.y<=ass.y+2).sort((a,b)=>a.y-b.y);
     const jornada=horarioCelula(ts,data);if(jornada)return jornada;
     const horas=ts.filter(t=>HORA.test(t.t)), codes=ts.filter(t=>!HORA.test(t.t));
     if(horas.length===0&&codes.length===1){
      const t=codes[0],v=norm(t.t);let tipo;
      if(v==='F')tipo=corCelula(ctx,t.cx,t.y,3,passo);
      else if(['A','AF'].includes(v))tipo='AF'; // V447: A verde é afastamento na Moavi, somente neste dia.
      else if(['FERIAS','FE'].includes(v))tipo='FERIAS';else if(['DSR','F DOM'].includes(v))tipo='FOLGA';else if(['FER','F FER','FH','CF'].includes(v))tipo='FERIADO';else tipo='INDEFINIDA';
      if(tipo!=='INDEFINIDA')return {data,tipo,...(v==='CF'?{codigoMoavi:'CF'}:{})};
     }
     problemas.push({pagina:p,matricula:normalizarMatricula(mt[1]),data,motivo:'Dia sem leitura inequívoca'});
     return {data,tipo:'INDEFINIDA'};
    });
    pessoas.push({matricula:normalizarMatricula(mt[1]),nome:mt[2],grupo:label,celulas});
   }
   }finally{canvas.width=canvas.height=1;}
  }
  return {...meta,pessoas,problemas,paginas:doc.numPages};
 }finally{await loader.destroy();}
}
// V438: junta os PDFs pela matrícula e pela data real. O mês do PDF mais
// recente é o mês-alvo; o último domingo do PDF anterior entra se cair nele.
// V442: primeiro domingo que pertence ao PDF do mês anterior é uma escala
// já fechada. Históricos antigos não tinham o campo; o contexto anterior
// contíguo permite reconhecer a mesma virada sem inventar datas.
export function domingosHerdados(dados){
 const primeiro=(dados.datas||[]).find(d=>Number(d.slice(8))<=7&&new Date(d+'T12:00:00Z').getUTCDay()===0);
 if(!primeiro)return [];
 if(Array.isArray(dados.domingosHerdados))return dados.domingosHerdados.includes(primeiro)?[primeiro]:[];
 return dados.datasContexto?.length&&dados.datasContexto.at(-1).slice(0,7)!==primeiro.slice(0,7)?[primeiro]:[];
}
export function combinarMoavi(arquivos){
 if(!arquivos.length)throw Error('Selecione um ou mais PDFs.');
 const filial=arquivos[0].filial;
 if(arquivos.some(a=>a.filial!==filial))throw Error('Selecione PDFs da mesma filial e período, ou períodos consecutivos da mesma filial.');
 const ultimo=[...arquivos].sort((a,b)=>a.inicio.localeCompare(b.inicio)||a.fim.localeCompare(b.fim)).at(-1);
 const meses=new Map();for(const d of ultimo.datas){const m=d.slice(0,7);meses.set(m,(meses.get(m)||0)+1);}
 const mes=[...meses].sort((a,b)=>b[1]-a[1]||b[0].localeCompare(a[0]))[0][0];
 const todos=[...new Set(arquivos.flatMap(a=>a.datas))].sort();
 const datas=todos.filter(d=>d.startsWith(mes+'-'));
 if(!datas.length)throw Error('Não encontrei dias do mês mais recente.');
 const inicio=datas[0],fim=datas.at(-1);
 if(datasPeriodo(inicio,fim).length!==datas.length)throw Error('Faltam datas entre os PDFs. Importe os períodos completos do mesmo setor.');
 // No máximo duas semanas anteriores, contíguas e somente para conferência.
 // Jamais inventar o histórico nem mudar dias do mês anterior.
 const disponiveis=new Set(todos),datasContexto=[];
 for(let d=new Date(inicio+'T12:00:00Z');datasContexto.length<14;){
  d.setUTCDate(d.getUTCDate()-1);const k=d.toISOString().slice(0,10);
  if(!disponiveis.has(k)||k.startsWith(mes+'-'))break;
  datasContexto.unshift(k);
 }
 const relevantes=new Set([...datasContexto,...datas]),pessoas=new Map(),problemas=[];
 // Ordem determinística por período: os dados de identificação atuais vêm do PDF mais recente.
 for(const a of [...arquivos].sort((a,b)=>a.inicio.localeCompare(b.inicio)||a.fim.localeCompare(b.fim))){
  for(const erro of a.problemas)if(!erro.data||relevantes.has(erro.data))problemas.push(erro);
  for(const p of a.pessoas){
   const k=normalizarMatricula(p.matricula),ant=pessoas.get(k)||{matricula:k,nome:p.nome,grupo:p.grupo,periodo:a.inicio,celulas:new Map()};
   if(ant.periodo===a.inicio&&norm(ant.grupo)!==norm(p.grupo))problemas.push({matricula:k,motivo:'Matrícula repetida com informações divergentes'});
   if(a.inicio>=ant.periodo){ant.nome=p.nome;ant.grupo=p.grupo;ant.periodo=a.inicio;}
   for(const c of p.celulas){
    if(!relevantes.has(c.data))continue;
    const anterior=ant.celulas.get(c.data);
    if(anterior&&JSON.stringify(anterior)!==JSON.stringify(c))problemas.push({matricula:k,data:c.data,motivo:'Matrícula repetida com informações divergentes'});
    else if(!anterior)ant.celulas.set(c.data,structuredClone(c));
   }
   pessoas.set(k,ant);
  }
 }
 const cel=(p,data)=>p.celulas.get(data)||{data,tipo:'INDEFINIDA'};
 // V455: posição dos nomes igual à do PDF do mês aberto; quem só está no PDF anterior fica depois.
 const ordem=new Set([...arquivos].sort((a,b)=>b.inicio.localeCompare(a.inicio)).flatMap(a=>a.pessoas.map(p=>normalizarMatricula(p.matricula))));
 const equipe=[...ordem].map(k=>pessoas.get(k)).filter(p=>datas.some(d=>p.celulas.has(d))).map(p=>({matricula:p.matricula,nome:p.nome,grupo:p.grupo,celulas:datas.map(d=>cel(p,d)),contextoAnterior:datasContexto.map(d=>cel(p,d))}));
 const herdados=datas.filter(d=>Number(d.slice(8))<=7&&new Date(d+'T12:00:00Z').getUTCDay()===0&&arquivos.some(a=>a.inicio<mes+'-01'&&a.datas.includes(d)));
 return {filial,inicio,fim,datas,datasContexto,domingosHerdados:herdados,pessoas:equipe,problemas};
}
