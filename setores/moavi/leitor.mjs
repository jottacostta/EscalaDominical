// Leitor local de PDFs de escala Moavi. Os dados do arquivo nunca saem do navegador.
const normalizarMatricula=v=>String(v??'').trim().replace(/^0+(?=\d)/,'');
const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim();
const isoBR=v=>{const m=String(v).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);if(!m)throw Error('Data inválida no PDF.');const iso=m[3]+'-'+m[2]+'-'+m[1];if(new Date(iso+'T12:00:00Z').toISOString().slice(0,10)!==iso)throw Error('Data inválida.');return iso;};
export const datasPeriodo=(inicio,fim)=>{const dias=[];for(let d=new Date(inicio+'T12:00:00Z');d<=new Date(fim+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+1)){dias.push(d.toISOString().slice(0,10));if(dias.length>31)throw Error('Importe um período de até 31 dias.');}if(!dias.length)throw Error('Período inválido.');return dias;};
const agrupar=(itens,tol=1)=>{const grupos=[];for(const it of itens.sort((a,b)=>a.y-b.y||a.x-b.x)){const g=grupos.at(-1);if(g&&Math.abs(it.y-g.y)<=tol)g.itens.push(it);else grupos.push({y:it.y,itens:[it]});}return grupos;};
const corp=(r,g,b)=>r>210&&g>55&&g<180&&b<130?'FERIAS':r>65&&b>110&&b>g*1.15&&r>g*1.05?'FERIADO':b>150&&g>85&&g>b*.35&&r<100&&g>r?'FOLGA':'INDEFINIDA';
// Usa cor predominante do retângulo ao redor da letra, não a cor branca da letra F.
function corCelula(ctx,x,y,scale,larg){
 const x0=Math.round((x-larg*.30)*scale), x1=Math.round((x+larg*.30)*scale);
 const y0=Math.round((y-5)*scale), y1=Math.round((y+1)*scale);
 const w=x1-x0,h=y1-y0;if(w<1||h<1)return 'INDEFINIDA';
 const arr=ctx.getImageData(x0,y0,w,h).data, freq={};
 for(let i=0;i<arr.length;i+=4){const c=corp(arr[i],arr[i+1],arr[i+2]);if(c!=='INDEFINIDA')freq[c]=(freq[c]||0)+1;}
 return Object.entries(freq).sort((a,b)=>b[1]-a[1])[0]?.[0]||'INDEFINIDA';
}
const HORA=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
export async function lerMoavi(bytes,pdfjs,canvasFactory){
 const loader=pdfjs.getDocument({data:new Uint8Array(bytes),isEvalSupported:false,useSystemFonts:true,disableAutoFetch:true,disableStream:true,disableRange:true});
 try{
  const doc=await loader.promise;if(doc.numPages>64)throw Error('O PDF tem muitas páginas. Divida os arquivos por setor.');
  let meta=null;const pessoas=[],problemas=[];
  for(let p=1;p<=doc.numPages;p++){
   const page=await doc.getPage(p),v=page.getViewport({scale:1});
   const itens=(await page.getTextContent()).items.filter(q=>q.str?.trim()).map(q=>{const [x,y]=v.convertToViewportPoint(q.transform[4],q.transform[5]);return {t:q.str.trim(),x,y,cx:x+q.width/2,h:q.height};});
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
   const v2=page.getViewport({scale:3}),canvas=canvasFactory(Math.ceil(v2.width),Math.ceil(v2.height)),ctx=canvas.getContext('2d',{willReadFrequently:true});
   await page.render({canvasContext:ctx,viewport:v2,canvas}).promise;
   for(const [j,row] of rows.entries()){
    const mt=row.t.match(/^(\d{3,10})\s*\|\s*(.+)$/),ass=assin.find(a=>a.y>=row.y&&a.y<row.y+15);
    if(!mt||!ass)throw Error('Página '+p+': linha de matrícula sem assinatura.');
    const label=nomes.filter(g=>g.y<row.y&&g.y>dias.y+10&&!/^\d+\s*\||^Ass\s*:/.test(g.t)).at(-1)?.t||'Não identificado';
    const celulas=datas.map((data,k)=>{
     const ts=itens.filter(t=>t.cx>=cols[k]-passo*.50&&t.cx<cols[k]+passo*.50&&t.y>=row.y-1&&t.y<=ass.y+2).sort((a,b)=>a.y-b.y);
     const horas=ts.filter(t=>HORA.test(t.t)), codes=ts.filter(t=>!HORA.test(t.t));
     if(horas.length===2&&codes.length===0)return {data,tipo:'TRABALHA',inicio:horas[0].t,fim:horas[1].t};
     if(horas.length===0&&codes.length===1){
      const t=codes[0],v=norm(t.t);let tipo;
      if(v==='F')tipo=corCelula(ctx,t.cx,t.y,3,passo);
      else if(v==='AF')tipo='AF';else if(['FERIAS','FE'].includes(v))tipo='FERIAS';else if(['DSR','F DOM'].includes(v))tipo='FOLGA';else if(['FER','F FER','FH'].includes(v))tipo='FERIADO';else tipo='INDEFINIDA';
      if(tipo!=='INDEFINIDA')return {data,tipo};
     }
     problemas.push({pagina:p,matricula:normalizarMatricula(mt[1]),data,motivo:'Dia sem leitura inequívoca'});
     return {data,tipo:'INDEFINIDA'};
    });
    pessoas.push({matricula:normalizarMatricula(mt[1]),nome:mt[2],grupo:label,celulas});
   }
   canvas.width=canvas.height=1;
  }
  return {...meta,pessoas,problemas};
 }finally{await loader.destroy();}
}
// Mesmo período e filial, junta páginas/arquivos por matrícula; nunca resolve divergência silenciosamente.
export function combinarMoavi(arquivos){
 if(!arquivos.length)throw Error('Selecione um ou mais PDFs.');
 const {filial,inicio,fim,datas}=arquivos[0],pessoas=new Map(),problemas=[];
 for(const a of arquivos){
  if(a.filial!==filial||a.inicio!==inicio||a.fim!==fim)throw Error('Selecione PDFs da mesma filial e período.');
  problemas.push(...a.problemas);
  for(const p of a.pessoas){
   const ant=pessoas.get(p.matricula);
   if(!ant)pessoas.set(p.matricula,structuredClone(p));
   else if(JSON.stringify(ant.celulas)!==JSON.stringify(p.celulas)||norm(ant.grupo)!==norm(p.grupo))problemas.push({matricula:p.matricula,motivo:'Matrícula repetida com informações divergentes'});
  }
 }
 return {filial,inicio,fim,datas,pessoas:[...pessoas.values()],problemas};
}
