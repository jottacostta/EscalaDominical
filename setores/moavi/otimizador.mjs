// Otimizador de importações Moavi. Somente propostas locais; não escreve na escala original.
import {domingosHerdados} from './leitor.mjs';
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim();
const mat=s=>String(s??'').trim().replace(/^0+(?=\d)/,'');
const minutos=s=>{const m=String(s).match(/^(\d{1,2}):([0-5]\d)$/);return m&&+m[1]<24?+m[1]*60+ +m[2]:null;};
const dia=s=>new Date(s+'T12:00:00Z').getUTCDay();
const hora=s=>String(s??'').match(/\b\d{1,2}:\d{2}\b/g)||[];
const pad=s=>String(s).padStart(2,'0');
const ativo=p=>!p.bloqueado;
const descanso=c=>c.tipo==='FOLGA';
const trabalho=c=>c.tipo==='TRABALHA';
const mesma=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// V444: não trocar cobertura ou direitos por equilíbrio; após eliminar
// triplas, equilibrar a carga diária sem criar casadas por pequenas diferenças.
const q=(a,b)=>{
 for(let i=0;i<=5;i++)if(a[i]!==b[i])return a[i]<b[i];
 // Equidade mensal só desempata após a jornada, cobertura e 1×1.
 if(a[10]!==b[10])return a[10]<b[10];
 if(a[6]!==b[6])return a[6]<b[6];
 const x=a[8]+60*a[7],y=b[8]+60*b[7];
 if(x!==y)return x<y;
 if(a[7]!==b[7])return a[7]<b[7];
 return a[9]<b[9];
};
const agrupar=(xs,k)=>{const m=new Map();for(const x of xs){const s=k(x);if(!m.has(s))m.set(s,[]);m.get(s).push(x);}return m;};
// Mesmas categorias funcionais da escala normal (incluindo abreviações ERP).
const cargoNormal=c=>norm(c).replace(/[.\-_/]+/g,' ').replace(/\s+/g,' ').trim();
const isCPD=c=>/\bCPD\b|\bAUX(?:ILIAR)?\s+(?:DE\s+)?PROC(?:ESSAMENTO)?\s+(?:DE\s+)?DADOS\b/.test(cargoNormal(c));
const isLider=c=>{
 const t=cargoNormal(c);
 if(/\bAUX(?:ILIAR)?\s+(?:DE\s+)?CAIXA\s+GERAL\b/.test(t))return false;
 return /\bAUX(?:ILIAR)?\s+(?:DE\s+)?PROC(?:ESSAMENTO)?\s+(?:DE\s+)?DADOS\b|\bAUX(?:ILIAR)?\s+(?:DE\s+)?CPD\b|\bASSIST(?:ENTE)?\s+(?:DE\s+)?CPD\b|^CAIXA\s+GERAL(?:\s+A)?$|\bSUBENCARREGADO\b|\bSUB\s+ENCARREGADO\b|\bSUB\s+ENC\b|^SUB$|\bENCARREGADO\b|\bENC\b|\bLIDER(?:ES)?\b/.test(t);
};
const fixadas=f=>new Set([f?.folgaPendente?null:f?.folgaFixa,f?.folgaFixaExtra].filter(x=>x!==null&&x!==undefined&&x!==''&&Number.isInteger(+x)&&+x>=0&&+x<=6).map(Number));
function normalHora(a,b){
 if(a==null||b==null)return null;
 return {inicio:pad(a.split(':')[0])+':'+a.split(':')[1],fim:pad(b.split(':')[0])+':'+b.split(':')[1]};
}
// V436: o PDF é a fonte do quadro, nome, presença e horários praticados.
// A FPRE815 complementa cargo e escolhas explícitas, nunca acrescenta pessoas à escala.
function horarioDoPDF(p){
 const uteis=p.celulas.filter(c=>trabalho(c)&&dia(c.data)!==0),frequencias=new Map();
 for(const c of uteis){const k=c.inicio+'|'+c.fim;frequencias.set(k,(frequencias.get(k)||0)+1);}
 const ordem=[...frequencias.entries()].sort((a,b)=>b[1]-a[1]);
 return ordem.length?normalHora(...ordem[0][0].split('|')):null;
}
export function matricularMoavi(importacao,quadro,complementos={}){
 const m=new Map(),conflitos=[];
 for(const f of quadro||[]){const k=mat(f.matricula);if(!k)continue;if(m.has(k))conflitos.push(k);else m.set(k,f);}
 const problemas=[...importacao.problemas],divergencias=[],ausentes=[],recebidas=new Set(importacao.pessoas.map(p=>mat(p.matricula)));
 for(const [k,f] of m)if(!recebidas.has(k)){
  ausentes.push({matricula:k,nome:f.nome,cargo:f.cargo,situacao:'AF'});
  divergencias.push({matricula:k,motivo:'Somente na FPRE815: AF nesta proposta, fora da cobertura.'});
 }
 const pessoas=importacao.pessoas.map(p=>{
  const k=mat(p.matricula),f=conflitos.includes(k)?null:m.get(k),manual=Object.hasOwn(complementos,k)?complementos[k]:{},sit=norm(f?.situacao||'A'),h=hora(f?.horario);
  const cadastro=h.length>=2?normalHora(h[0],h[1]):null,pdf=horarioDoPDF(p);
  const habitual=pdf||cadastro||(minutos(manual.inicio)!=null&&minutos(manual.fim)!=null?normalHora(manual.inicio,manual.fim):null);
  const bloqueado=p.celulas.every(c=>['FERIAS','AF','INDEFINIDA'].includes(c.tipo));
  const cargo=String(manual.cargo||f?.cargo||'').trim(),cargoPendente=!bloqueado&&!cargo,horarioPendente=!bloqueado&&!habitual;
  if(!f)divergencias.push({matricula:k,motivo:'Matrícula do PDF sem cadastro único na FPRE815. Mantida na equipe da Moavi.'});
  if(f&&norm(f.nome)!==norm(p.nome))divergencias.push({matricula:k,motivo:'Nome diferente: prevalece o PDF.'});
  if(pdf&&cadastro&&!mesma(pdf,cadastro))divergencias.push({matricula:k,motivo:'Horário diferente: prevalece o PDF.'});
  if((sit==='AF'||sit==='EP')&&p.celulas.some(trabalho))divergencias.push({matricula:k,motivo:'Situação antiga da FPRE815: prevalece a presença do PDF.'});
  if(f?.domingoInapto&&p.celulas.some(c=>dia(c.data)===0&&trabalho(c)))divergencias.push({matricula:k,tipo:'restricao-domingo',motivo:'O PDF tem domingo trabalhado apesar de uma restrição dominical explícita. A restrição permanece; confira a pendência da auditoria.'});
  return {...structuredClone(p),matricula:k,nome:p.nome,cargo,habitual,turno:'',fixas:[...fixadas(f)],domingoInapto:!!f?.domingoInapto,bloqueado,lider:isLider(cargo),cpd:isCPD(cargo),cargoPendente,horarioPendente};
 });
 return {...importacao,pessoas,problemas,divergencias,ausentes};
}
function semanas(datas){
 const arr=[];let w=[];
 for(let i=0;i<datas.length;i++){if(dia(datas[i])===1&&w.length){arr.push(w);w=[];}w.push(i);if(dia(datas[i])===0){arr.push(w);w=[];}}if(w.length)arr.push(w);return arr;
}
function horarioDom(p,i,ctx){
 const data=ctx.datas[i];
 const doGrupo=ctx.original.filter(x=>x.cargo===p.cargo&&x.habitual?.inicio===p.habitual?.inicio&&trabalho(x.celulas[i])).map(x=>x.celulas[i]);
 const lista=doGrupo.length?doGrupo:(ctx.horariosDomingo||[]).map(h=>Array.isArray(h)?{inicio:h[0],fim:h[1]}:h);
 const h=lista.filter(x=>minutos(x.inicio)!=null&&minutos(x.fim)!=null).sort((a,b)=>Math.abs(minutos(a.inicio)-minutos(p.habitual.inicio))-Math.abs(minutos(b.inicio)-minutos(p.habitual.inicio)))[0];
 return h?{data,tipo:'TRABALHA',inicio:h.inicio,fim:h.fim,sugerido:true}:null;
}
function aTrabalho(p,i,ctx){
 const c=p.celulas[i];
 if(ctx.feriadosFlex.has(c.data))return c.trabalhoFeriado?structuredClone(c.trabalhoFeriado):null;
 return dia(ctx.datas[i])===0?horarioDom(p,i,ctx):p.habitual?{data:ctx.datas[i],tipo:'TRABALHA',...p.habitual,sugerido:true}:null;
}
function aFolga(p,i,ctx){const c=p.celulas[i];return {data:c.data,tipo:'FOLGA',...(ctx.feriadosFlex.has(c.data)?{sugerido:true,trabalhoFeriado:structuredClone(c)}:{})};}
// Somente realocar DSR: preserva folga de feriado, compensações existentes,
// horários importados, fechamentos, escolhas manuais e férias.
function podeMover(p,i,ctx){
 const c=p.celulas[i];
 if(!ativo(p)||c.manual||!['FOLGA','TRABALHA'].includes(c.tipo)||ctx.travadas.has(c.data)||(descanso(c)&&p.fixas.includes(dia(c.data)))||!ctx.semanaCompleta.has(i)||(dia(c.data)===0&&p.domingoInapto&&descanso(c)))return false;
 if((p.lider||p.cpd)&&i>0&&ctx.balancos.has(ctx.datas[i-1])&&trabalho(c))return false; // V445: vale também fora de feriado
 if(!ctx.feriadosFlex.has(c.data))return true;
 if(descanso(c))return !!c.trabalhoFeriado; // apenas desfazer DSR sugerido pelo motor
 if(p.celulas.some(a=>a.tipo==='FERIADO'&&(a.feriadoOrigem===c.data||!a.feriadoOrigem&&a.data>c.data&&(Date.parse(a.data)-Date.parse(c.data))/86400000<=20)))return false;
 return ctx.pessoas.filter(x=>ativo(x)&&descanso(x.celulas[i])).length<limiteFeriado(ctx.pessoas,i);
}
function limiteFeriado(pessoas,i){
 const apt=pessoas.filter(x=>ativo(x)&&['TRABALHA','FOLGA','FERIADO'].includes(x.celulas[i].tipo));
 return Math.max(1,Math.floor(apt.length*.2)); // poucas pessoas, mínimo de 1 se houver cobertura
}
// AF parcial não é DSR. Sem presumir duas folgas em semanas de afastamento,
 // exigir ao menos um DSR quando há trabalho e nunca mais de cinco dias trabalhados.
function metaFolgas(p,w){
 const cs=w.map(i=>p.celulas[i]);
 if(cs.some(c=>c.tipo==='INDEFINIDA'))return null;
 if(!cs.some(c=>c.tipo==='AF'))return cs.some(c=>c.tipo==='FERIAS')?null:{total:2,parcial:false};
 const trabalha=cs.filter(trabalho).length, dsr=cs.filter(descanso).length;
 if(!trabalha)return null;
 return {total:Math.max(1,trabalha+dsr-5),parcial:true};
}
function deficitFolgas(p,w){
 const meta=metaFolgas(p,w);if(!meta)return 0;
 const n=w.filter(i=>descanso(p.celulas[i])).length;
 return meta.parcial?Math.max(0,meta.total-n):Math.abs(meta.total-n);
}
function violacoes(p,ctx){
 let faltas=0,seguidos=0,pico=0,intervalos=0,fixas=0;
 for(const w of ctx.semanas){
  if(w.at(-1)<ctx.inicioAlvo||w.length!==7||!ativo(p))continue;
  faltas+=deficitFolgas(p,w);
 }
 let seq=0;for(let i=0;i<p.celulas.length;i++){
  const c=p.celulas[i];if(i>=ctx.inicioAlvo&&trabalho(c)&&(p.fixas.includes(dia(c.data))||dia(c.data)===0&&p.domingoInapto))fixas++;if(trabalho(c)){seq++;if(i>=ctx.inicioAlvo){pico=Math.max(pico,seq);if(seq>=6)seguidos++;}}
  else seq=0;
  if(i>=Math.max(1,ctx.inicioAlvo)&&trabalho(c)&&trabalho(p.celulas[i-1])){
   const ant=p.celulas[i-1],ini=minutos(c.inicio),fim=minutos(ant.fim),iniAnt=minutos(ant.inicio);
   if(ini!=null&&fim!=null&&iniAnt!=null){const repouso=1440+(ini-fim)-(fim<=iniAnt?1440:0);if(repouso<660)intervalos++;}
  }
 }
 let domingos=0,tresDom=0;for(const [i,c] of p.celulas.entries())if(dia(c.data)===0){domingos=trabalho(c)?domingos+1:0;if(i>=ctx.inicioAlvo&&domingos>=3)tresDom++;}
 return [fixas,faltas,seguidos,intervalos,pico,tresDom];
}
function cobertura(pessoas,i,ctx){
 const aptas=pessoas.filter(p=>ativo(p)&&!['FERIAS','AF','INDEFINIDA'].includes(p.celulas[i].tipo)), trabalhando=aptas.filter(p=>trabalho(p.celulas[i]));
 const normais=dia(ctx.datas[i])===0;
 // O quadro habitual (não apenas os presentes hoje) determina os postos
 // que precisam de cobertura. Restrições de domingo realmente excluem candidatos.
 const quadro=pessoas.filter(p=>ativo(p)&&(!normais||!p.domingoInapto&&!p.fixas.includes(0)));
 const cargosQuadro=agrupar(quadro,p=>norm(p.cargo));
 const horariosQuadro=agrupar(quadro,p=>norm(p.cargo)+'|'+p.habitual?.inicio);
 const sumar=(xs,k)=>Object.fromEntries([...agrupar(xs,k)].map(([s,l])=>[s,l.length]));
 const cargos=sumar(trabalhando,p=>norm(p.cargo)), horarios=sumar(trabalhando,p=>minutos(p.celulas[i].inicio)+'|'+norm(p.cargo));
 const abertura=trabalhando.filter(p=>{const n=minutos(p.celulas[i].inicio);return n!=null&&n<=ctx.abertura;}).length;
 // Intermediário é o horário real de entrada às 10h, não apenas o rótulo cadastrado.
 const intermediario=trabalhando.filter(p=>minutos(p.celulas[i].inicio)===600).length;
 const fimDia=normais?ctx.fechamentoDomingo:ctx.fechamento;
 const fechamento=trabalhando.filter(p=>{let f=minutos(p.celulas[i].fim);return f!=null&&f>=fimDia;}).length;
 const lider=trabalhando.filter(p=>p.lider).length;
 // V435: o posto ausente é uma pendência mesmo quando não há candidato disponível.
 const faltas=[];
 const fechado=ctx.feriadosFechados.has(ctx.datas[i]),manutencao=norm(ctx.setor).includes('MANUTENCAO')&&normais;
 if(fechado){if(trabalhando.length)faltas.push('Feriado fechado com trabalho registrado');}
 else{
 if(!manutencao&&!abertura)faltas.push('Abertura');
 if(!manutencao&&!intermediario&&quadro.some(p=>minutos(p.habitual?.inicio)===600))faltas.push('Intermediário'); // V443: só exige intermediário quando o quadro tem esse horário.
 // Um único expediente habitual não implica operação até o fechamento da loja.
 // Se há dois turnos, ou algum horário habitual/importado cobre o fechamento,
 // a falta continua obrigatória; não se usa o quadro apto do dia para decidir.
 const turnoUnico=ctx.expedienteUnico;
 if(!manutencao&&!fechamento&&!turnoUnico)faltas.push('Fechamento');
 if(!trabalhando.length)faltas.push('Equipe mínima');
 if(quadro.filter(p=>p.lider).length>=2&&!lider)faltas.push('Liderança');
 if(!manutencao)for(const [cargo,g] of cargosQuadro){
  if(g.length>=2&&!cargos[cargo]){
   faltas.push('Cargo: '+cargo);
   if(!g.some(p=>aptas.includes(p)))faltas.push('Cargo: '+cargo+' — sem candidato apto no dia');
  }
 }
 }
 const vazio=faltas.length, postos=[];
 // Pares ou equipes do mesmo cargo e início: não deixar todos de folga juntos.
 if(!fechado&&!manutencao)for(const [chave,g] of horariosQuadro){
  if(g.length>=2&&!g.some(p=>trabalho(p.celulas[i])))postos.push(chave.replace('|',' · '));
 }
 const faltaHora=postos.length;
 const folgas=aptas.filter(p=>descanso(p.celulas[i])).length;
 const compensatorias=aptas.filter(p=>p.celulas[i].tipo==='FERIADO').length;
 return {data:ctx.datas[i],total:trabalhando.length,abertura,intermediario,fechamento,lider,cargos,horarios,folgas,compensatorias,vazio,faltaHora,faltas,postos,normal:normais};
}
// V442: cobertura, 5×2 e rodízio vêm primeiro; evitar triplas e casadas
// antes de minimizar a dispersão numérica das folgas ou a quantidade de mudanças.
const ZERO=()=>[0,0,0,0,0,0,0,0,0,0,0];
const folgaOperacional=c=>c&&['FOLGA','FERIADO'].includes(c.tipo);
function contarCasadas(p,ctx){
 let pares=0,triplas=0,seq=0,ant=null;
 for(const [i,c] of p.celulas.entries()){
  if(folgaOperacional(c)){
   seq=ant&&Date.parse(c.data)-Date.parse(ant)===86400000?seq+1:1;
   if(i>=ctx.inicioAlvo){if(seq>=2)pares++;if(seq>=3)triplas++;}
  }else seq=0;
  ant=c.data;
 }
 return [triplas,pares];
}
function custoPessoa(p,ctx){
 const r=ZERO();if(!ativo(p))return r;
 const v=violacoes(p,ctx);r[0]=v[0]*100+v[1]*10+v[2]+v[5]*10;r[1]=v[3];
 [r[6],r[7]]=contarCasadas(p,ctx);
 // Dias do próprio mês, incluindo balanço e herdado; contexto anterior
 // serve ao rodízio, mas não entra na contagem mensal de oportunidades.
 if(!p.domingoInapto&&!p.fixas.includes(0)){
  const ds=p.celulas.slice(ctx.inicioAlvo).filter(c=>c.data.startsWith(ctx.mesAlvo+'-')&&dia(c.data)===0&&['TRABALHA','FOLGA'].includes(c.tipo));
  const n=ds.filter(trabalho).length;
  r[10]=(2*n-ds.length)**2;
 }
 let ant=null;for(let i=0;i<ctx.datas.length;i++){
  if(dia(ctx.datas[i])===0&&!ctx.balancos.has(ctx.datas[i])&&['TRABALHA','FOLGA'].includes(p.celulas[i].tipo)){
   const n=trabalho(p.celulas[i]);if(i>=ctx.inicioAlvo&&ant!==null&&n===ant&&!p.fixas.includes(0)&&!p.domingoInapto&&!ctx.balancos.has(ctx.datas[i]))r[5]++;ant=n;
  }
  if(!mesma(ctx.originalMap.get(p.matricula).celulas[i],p.celulas[i]))r[9]++;
 }
 return r;
}
function custoDia(pessoas,i,ctx){
 const r=ZERO(),d=cobertura(pessoas,i,ctx);
 if(ctx.travadas.has(d.data))return r;
 r[2]=d.vazio;r[3]=d.faltaHora;
 if(d.normal){
  const aptas=pessoas.filter(p=>ativo(p)&&!p.domingoInapto&&!p.fixas.includes(0)&&['TRABALHA','FOLGA'].includes(p.celulas[i].tipo));
  const dist=(n,total)=>Math.max(0,Math.floor(total/2)-n,n-Math.ceil(total/2));
  r[4]=dist(aptas.filter(p=>trabalho(p.celulas[i])).length,aptas.length);
  // Lideranças formam um grupo único, mesmo com títulos diferentes.
  const lideres=aptas.filter(p=>p.lider);
  r[4]+=dist(lideres.filter(p=>trabalho(p.celulas[i])).length,lideres.length);
  for(const g of agrupar(aptas,p=>norm(p.cargo)+'|'+p.habitual.inicio).values())if(g.length>=2)
   r[4]+=dist(g.filter(p=>trabalho(p.celulas[i])).length,g.length);
 }else{
  // Dias de pico têm menos folgas, mas não ao custo de concentrá-las
  // na segunda/terça. Feriado recebe poucos DSR quando a semana precisa.
  const peso=ctx.feriadosFlex.has(d.data)?22:dia(d.data)===5||dia(d.data)===6?16:10;
  r[8]=peso*(d.folgas+d.compensatorias)**2+(ctx.feriadosFlex.has(d.data)?20*d.folgas:0);
  const ontem=i>0?ctx.datas[i-1]:null;if(ontem&&ctx.balancos.has(ontem))r[2]+=pessoas.filter(p=>(p.lider||p.cpd)&&descanso(p.celulas[i])).length;
 }
 return r;
}
const restricoes=p=>[p[0],p[1],p[2],p[3],p[5]];
function construirCusto(pessoas,ctx){
 const mv=new Map(pessoas.map(p=>[p.matricula,restricoes(violacoes(p,ctx))]));
 const mp=new Map(pessoas.map(p=>[p.matricula,custoPessoa(p,ctx)])),md=new Map(ctx.datas.map((_,i)=>[i,custoDia(pessoas,i,ctx)]));
 const mf=new Map(ctx.datas.flatMap((d,i)=>ctx.feriadosFlex.has(d)?[[i,cobertura(pessoas,i,ctx)]]:[]));
 let total=ZERO();
 for(const v of [...mp.values(),...md.values()])total=total.map((n,j)=>n+v[j]);
 function avaliar(ps,ds,guardar=false){
  let r=total.slice();
  for(const p of new Set(ps)){
   const v=restricoes(violacoes(p,ctx));if(!guardar&&v.some((x,j)=>x>mv.get(p.matricula)[j]))return [...total.slice(0,1).map(x=>x+1000000),...total.slice(1)];
   if(guardar)mv.set(p.matricula,v);
   const old=mp.get(p.matricula),n=custoPessoa(p,ctx);r=r.map((x,j)=>x-old[j]+n[j]);if(guardar)mp.set(p.matricula,n);
  }
  for(const i of new Set(ds)){
   // Planos simultâneos também respeitam o teto e não criam lacuna no feriado.
   if(mf.has(i)){
    const a=mf.get(i),b=cobertura(pessoas,i,ctx);
    if(!guardar&&(b.folgas>Math.max(a.folgas,limiteFeriado(pessoas,i))||b.faltas.some(x=>!a.faltas.includes(x))||b.postos.some(x=>!a.postos.includes(x))))return [total[0]+1000000,...total.slice(1)];
    if(guardar)mf.set(i,b);
   }
   const old=md.get(i),n=custoDia(pessoas,i,ctx);r=r.map((x,j)=>x-old[j]+n[j]);if(guardar)md.set(i,n);
  }
  if(guardar)total=r;
  return r;
 }
 return {atual:()=>total.slice(),avaliar,guardar:(ps,ds)=>avaliar(ps,ds,true)};
}
function movimento(p,i,j,ctx){
 if(!podeMover(p,i,ctx)||!podeMover(p,j,ctx)||!descanso(p.celulas[i])||!trabalho(p.celulas[j]))return null;
 const tr=aTrabalho(p,i,ctx);if(!tr)return null;
 const orig=[p.celulas[i],p.celulas[j]],feriado=ctx.feriadosFlex.has(ctx.datas[j]),antes=feriado?cobertura(ctx.pessoas,j,ctx):null;
 p.celulas[i]=tr;p.celulas[j]=aFolga(p,j,ctx);
 const desfazer=()=>{p.celulas[i]=orig[0];p.celulas[j]=orig[1];};
 if(feriado){const depois=cobertura(ctx.pessoas,j,ctx);
  if(depois.faltas.some(x=>!antes.faltas.includes(x))||depois.postos.some(x=>!antes.postos.includes(x))){desfazer();return null;}
 }
 return desfazer;
}
// V435: se o PDF trouxe menos de duas folgas, tenta completar a semana
// sem trocar balanço, criar lacuna nova nem mudar a seleção de domingo.
function completarFolgas(pessoas,ctx,nota,avaliador){
 for(const p of pessoas)for(const w of ctx.semanas){
  if(w.at(-1)<ctx.inicioAlvo||!ativo(p)||w.length!==7)continue;
  while(w.filter(i=>descanso(p.celulas[i])).length<(metaFolgas(p,w)?.total??0)){
   let melhor=null;
   for(const i of w){
    if(dia(ctx.datas[i])===0||!trabalho(p.celulas[i])||!podeMover(p,i,ctx))continue;
    if(metaFolgas(p,w)?.parcial&&w.filter(j=>trabalho(p.celulas[j])).length<=1)continue;
    if((p.lider||p.cpd)&&i>0&&ctx.balancos.has(ctx.datas[i-1]))continue;
    const antigo=p.celulas[i],antes=cobertura(pessoas,i,ctx);
    p.celulas[i]=aFolga(p,i,ctx);
    const depois=cobertura(pessoas,i,ctx);
    const seguro=depois.faltas.every(x=>antes.faltas.includes(x))&&depois.postos.every(x=>antes.postos.includes(x));
    const n=seguro?avaliador.avaliar([p],[i]):null;
    if(n&&q(n,nota)&&(!melhor||q(n,melhor.n)))melhor={i,n,c:p.celulas[i]};
    p.celulas[i]=antigo;
   }
   if(!melhor)break;
   p.celulas[melhor.i]=melhor.c;nota=avaliador.guardar([p],[melhor.i]);
  }
 }
 return nota;
}
// V445: a semana pode ter duas folgas e ainda esconder oito dias de
// trabalho entre duas semanas. Conferir a linha contínua, inclusive balanço.
function jornadasLongas(p,ctx){
 const out=[];let inicio=-1;
 for(let i=0;i<=p.celulas.length;i++){
  const c=p.celulas[i];
  if(c&&trabalho(c)){
   if(inicio<0)inicio=i;
   continue;
  }
  if(inicio>=0&&i-inicio>=6&&i-1>=ctx.inicioAlvo)
   out.push({matricula:p.matricula,nome:p.nome,inicio:ctx.datas[inicio],fim:ctx.datas[i-1],dias:i-inicio});
  inicio=-1;
 }
 return out;
}
// Antes de equilibrar a carga, procure uma troca de DSR dentro da própria
// semana que interrompa a sequência. Se o posto ficar vazio, tente permutar
// a folga com um colega do mesmo cargo e horário, sem alterar os domingos.
function repararJornadas(pessoas,ctx,nota,avaliador){
 const grupos=agrupar(pessoas.filter(ativo),p=>norm(p.cargo)+'|'+p.habitual?.inicio+'|'+p.habitual?.fim);
 for(let rodada=0;rodada<5;rodada++){
  let mudou=false;
  for(const p of pessoas.filter(ativo)){
   if(!jornadasLongas(p,ctx).length)continue;
   const grupo=grupos.get(norm(p.cargo)+'|'+p.habitual?.inicio+'|'+p.habitual?.fim)||[],base=violacoes(p,ctx)[2];
   let melhor=null;
   for(const w of ctx.semanas){
    if(w.length!==7||!w.some(i=>ctx.inicioAlvo<=i))continue;
    const uteis=w.filter(i=>dia(ctx.datas[i])!==0);
    for(const a of uteis.filter(i=>descanso(p.celulas[i])&&podeMover(p,i,ctx)))for(const b of uteis.filter(i=>trabalho(p.celulas[i])&&podeMover(p,i,ctx))){
     const antes=[cobertura(pessoas,a,ctx),cobertura(pessoas,b,ctx)];
     const apagar=movimento(p,a,b,ctx);if(!apagar)continue;
     if(violacoes(p,ctx)[2]>=base){apagar();continue;}
     const avaliar=colega=>{
      const depois=[cobertura(pessoas,a,ctx),cobertura(pessoas,b,ctx)];
      if(depois.some((d,j)=>d.faltas.some(x=>!antes[j].faltas.includes(x))||d.postos.some(x=>!antes[j].postos.includes(x))))return;
      const n=avaliador.avaliar(colega?[p,colega]:[p],[a,b]);
      if(q(n,nota)&&(!melhor||q(n,melhor.n)))melhor={a,b,colega,n,p:[p.celulas[a],p.celulas[b]],c:colega?[colega.celulas[a],colega.celulas[b]]:null};
     };
     avaliar(null);
     for(const c of grupo){if(c===p)continue;const desfazer=movimento(c,b,a,ctx);if(!desfazer)continue;avaliar(c);desfazer();}
     apagar();
    }
   }
   if(melhor){
    const {a,b,colega,c}=melhor;[p.celulas[a],p.celulas[b]]=melhor.p;
    if(colega)[colega.celulas[a],colega.celulas[b]]=c;
    nota=avaliador.guardar(colega?[p,colega]:[p],[a,b]);mudou=true;
   }
  }
  if(!mudou)break;
 }
 return nota;
}
function auditarProposta(pessoas,ctx,depois){
 const cobertura=depois.slice(ctx.inicioAlvo).flatMap(d=>d.faltas.length||d.postos.length?[{data:d.data,protegido:ctx.travadas.has(d.data),faltas:[...d.faltas,...d.postos.map(x=>'Cargo / horário: '+x)]}]:[]);
 const folgas=[],pendencias=[];
 const pend=(tipo,data,motivo,p=null)=>pendencias.push({tipo,data,motivo,matricula:p?.matricula,nome:p?.nome});
 for(const p of pessoas)for(const w of ctx.semanas){
  if(w.at(-1)<ctx.inicioAlvo||!ativo(p)||w.length!==7)continue;
  const meta=metaFolgas(p,w);if(!meta)continue;
  const total=w.filter(i=>descanso(p.celulas[i])).length;
  if(meta.parcial){
   if(total<meta.total)pend('af-parcial',ctx.datas[w.at(-1)],'Semana com afastamento parcial (inclusive férias na mesma semana): '+w.filter(i=>trabalho(p.celulas[i])).length+' dia(s) trabalhado(s), '+total+' DSR. Confira descanso e limite de cinco dias com o RH.',p);
   continue;
  }
  if(total!==2)folgas.push({matricula:p.matricula,nome:p.nome,inicio:ctx.datas[w[0]],fim:ctx.datas[w.at(-1)],antes:w.filter(i=>descanso(ctx.originalMap.get(p.matricula).celulas[i])).length,total});
 }
 for(const p of pessoas.filter(ativo)){
  let anteriorDom=null,seguidos=0;
  const vinculos=new Map(),porData=new Map(p.celulas.map(c=>[c.data,c]));
  for(const [i,c] of p.celulas.entries()){
   const alvo=i>=ctx.inicioAlvo;
   if(alvo&&trabalho(c)&&p.fixas.includes(dia(c.data)))pend('folga-fixa',c.data,'Trabalho em dia de folga fixa.',p);
   if(alvo&&trabalho(c)&&dia(c.data)===0&&p.domingoInapto)pend('domingo-inapto',c.data,'Trabalho de pessoa não apta ao domingo.',p);
   if(alvo&&(p.lider||p.cpd)&&i>0&&ctx.balancos.has(ctx.datas[i-1])&&descanso(c))pend('pos-balanco',c.data,'DSR de liderança/CPD na segunda após balanço.',p);
   if(alvo&&i>0&&trabalho(c)&&trabalho(p.celulas[i-1])){
    const ant=p.celulas[i-1],ini=minutos(c.inicio),fim=minutos(ant.fim),iniAnt=minutos(ant.inicio);
    if(ini!=null&&fim!=null&&iniAnt!=null&&1440+(ini-fim)-(fim<=iniAnt?1440:0)<660)pend('interjornada',c.data,'Intervalo inferior a 11 horas entre jornadas.',p);
   }
   if(alvo&&c.tipo==='FERIADO'&&!c.feriadoOrigem&&(!ctx.feriados.has(c.data)||c.codigoMoavi==='CF'))pend('compensacao',c.data,'Compensação sem feriado de origem trabalhado e confirmado.',p);
   if(c.tipo==='FERIADO'&&c.feriadoOrigem){
    const anterior=vinculos.get(c.feriadoOrigem),origem=porData.get(c.feriadoOrigem),dias=(Date.parse(c.data)-Date.parse(c.feriadoOrigem))/86400000;
    if(alvo&&(!ctx.feriados.has(c.feriadoOrigem)||!origem||origem.tipo!=='TRABALHA'||!(dias>0&&dias<=20)))pend('compensacao',c.data,'Compensação sem feriado de origem trabalhado e confirmado, dentro do prazo.',p);
    if(alvo&&anterior)pend('compensacao',c.data,'Compensação duplicada do feriado '+c.feriadoOrigem+'.',p);
    vinculos.set(c.feriadoOrigem,c.data);
   }
   if(dia(c.data)===0){
    seguidos=trabalho(c)?seguidos+1:0;
    if(alvo&&seguidos>=3)pend('rodizio',c.data,'Três ou mais domingos trabalhados seguidos.',p);
    if(!ctx.balancos.has(c.data)&&['TRABALHA','FOLGA'].includes(c.tipo)&&!p.fixas.includes(0)&&!p.domingoInapto){
     if(alvo&&anteriorDom!==null&&trabalho(c)===anteriorDom)pend('rodizio',c.data,'Rodízio 1×1: dois domingos normais seguidos '+(trabalho(c)?'trabalhados.':'de folga.'),p);
     anteriorDom=trabalho(c);
    }
   }
  }
 }
 // Meta individual e de grupo (equipe, liderança e cargo/horário) deve respeitar metade ±1.
 for(const [i,data] of ctx.datas.entries()){
  if(i<ctx.inicioAlvo||dia(data)!==0||ctx.travadas.has(data))continue;
  const apt=pessoas.filter(p=>ativo(p)&&!p.domingoInapto&&!p.fixas.includes(0)&&['TRABALHA','FOLGA'].includes(p.celulas[i].tipo));
  const revisar=(grupo,nome)=>{const n=grupo.filter(p=>trabalho(p.celulas[i])).length,total=grupo.length;if(n<Math.floor(total/2)||n>Math.ceil(total/2))pend('rodizio',data,nome+': '+n+' de '+total+' escalado(s); fora da divisão 1×1.');};
  revisar(apt,'Equipe apta');revisar(apt.filter(p=>p.lider),'Liderança');
  for(const [chave,g] of agrupar(apt,p=>norm(p.cargo)+' · '+p.habitual?.inicio))if(g.length>=2)revisar(g,chave);
 }
 const irregular=pessoas.some(p=>{const v=violacoes(p,ctx);return v[0]||v[2]||v[3]||v[5];});
 const lacunas=pessoas.flatMap(p=>p.celulas.slice(ctx.inicioAlvo).filter(c=>c.tipo==='INDEFINIDA').map(c=>({matricula:p.matricula,data:c.data})));
 const casadas=pessoas.filter(ativo).flatMap(p=>{const [triplas,pares]=contarCasadas(p,ctx);return pares?[{matricula:p.matricula,triplas,pares}]:[];});
 const jornadas=pessoas.filter(ativo).flatMap(p=>jornadasLongas(p,ctx));
 return {cobertura,folgas,lacunas,casadas,jornadas,pendencias,pronta:!cobertura.length&&!folgas.length&&!irregular&&!lacunas.length&&!pendencias.length};
}
function trocasDomingo(pessoas,ctx,nota,avaliador){
 // Troca domingo trabalhado por folga entre duas pessoas da mesma função/horário,
 // alterando uma folga útil na mesma semana para cada uma. Balanço e feriado são âncoras.
 const grupos=agrupar(pessoas.filter(ativo),p=>p.lider?'@LIDERANCA':norm(p.cargo));
 for(const [i,data] of ctx.datas.entries()){
  if(dia(data)!==0||ctx.travadas.has(data)||!ctx.semanaCompleta.has(i))continue;
  const w=ctx.semanas.find(s=>s.includes(i));if(!w||w.length!==7)continue;
  for(const g of grupos.values()){
   const work=g.filter(p=>trabalho(p.celulas[i])&&podeMover(p,i,ctx));
   const off=g.filter(p=>descanso(p.celulas[i])&&podeMover(p,i,ctx));
   for(const sai of work)for(const entra of off){
    if(!trabalho(sai.celulas[i])||!descanso(entra.celulas[i]))continue;
    let melhor=null;
    for(const a of w.filter(j=>j!==i&&descanso(sai.celulas[j])))for(const b of w.filter(j=>j!==i&&trabalho(entra.celulas[j]))){
     const turnoDom={...sai.celulas[i]};
     const desfazA=movimento(sai,a,i,ctx);if(!desfazA)continue;
     const desfazB=movimento(entra,i,b,ctx);if(!desfazB){desfazA();continue;}
     // Preserva o horário dominical efetivamente disponível da vaga trocada.
     if(sai.habitual.inicio===entra.habitual.inicio)entra.celulas[i]={...turnoDom,sugerido:true};
     const n=avaliador.avaliar([sai,entra],[a,b,i]);if(q(n,nota)&&(!melhor||q(n,melhor.n)))melhor={a,b,n,celA:[sai.celulas[a],sai.celulas[i]],celB:[entra.celulas[i],entra.celulas[b]]};
     desfazB();desfazA();
    }
    if(melhor){sai.celulas[melhor.a]=melhor.celA[0];sai.celulas[i]=melhor.celA[1];entra.celulas[i]=melhor.celB[0];entra.celulas[melhor.b]=melhor.celB[1];nota=avaliador.guardar([sai,entra],[melhor.a,melhor.b,i]);}
   }
  }
  // Quando o PDF não tem metade da equipe, altere uma vaga individual só se a cobertura e as regras melhorarem.
  for(const p of pessoas){
   if(!podeMover(p,i,ctx))continue;let melhor=null;
   for(const j of w.filter(j=>j!==i&&descanso(p.celulas[j])!==descanso(p.celulas[i]))){
    const [a,b]=descanso(p.celulas[i])?[i,j]:[j,i],desfazer=movimento(p,a,b,ctx);if(!desfazer)continue;
    const n=avaliador.avaliar([p],[a,b]);if(q(n,nota)&&(!melhor||q(n,melhor.n)))melhor={a,b,n,c1:p.celulas[a],c2:p.celulas[b]};desfazer();
   }
   if(melhor){p.celulas[melhor.a]=melhor.c1;p.celulas[melhor.b]=melhor.c2;nota=avaliador.guardar([p],[melhor.a,melhor.b]);}
  }
 }
 return nota;
}
// V443: atualizar dois domingos de uma vez evita travar o 1×1 na vizinhança
// de um balanço. Cada semana mantém as duas folgas, e o balanço não se move.
function trocarDomingosEmConjunto(pessoas,ctx,nota,avaliador){
 const domingos=ctx.datas.map((d,i)=>dia(d)===0&&!ctx.travadas.has(d)&&ctx.semanaCompleta.has(i)?i:-1).filter(i=>i>=0);
 for(let k=1;k<domingos.length;k++){
  const [a,b]=[domingos[k-1],domingos[k]],wa=ctx.semanas.find(w=>w.includes(a)),wb=ctx.semanas.find(w=>w.includes(b));
  for(const p of pessoas){
   if(!podeMover(p,a,ctx)||!podeMover(p,b,ctx)||trabalho(p.celulas[a])===trabalho(p.celulas[b]))continue;
   let melhor=null;
   for(const x of wa.filter(i=>i!==a&&descanso(p.celulas[i])!==descanso(p.celulas[a])))for(const y of wb.filter(i=>i!==b&&descanso(p.celulas[i])!==descanso(p.celulas[b]))){
    const desA=movimento(p,...(descanso(p.celulas[a])?[a,x]:[x,a]),ctx);if(!desA)continue;
    const desB=movimento(p,...(descanso(p.celulas[b])?[b,y]:[y,b]),ctx);if(!desB){desA();continue;}
    const n=avaliador.avaliar([p],[a,b,x,y]);if(q(n,nota)&&(!melhor||q(n,melhor.n)))melhor={x,y,n,cel:[a,b,x,y].map(i=>p.celulas[i])};
    desB();desA();
   }
   if(melhor){const {x,y,cel}=melhor;[a,b,x,y].forEach((i,j)=>p.celulas[i]=cel[j]);nota=avaliador.guardar([p],[a,b,x,y]);}
  }
 }
 return nota;
}
// V443: quando os dois times já alternam, trocar o ciclo inteiro entre
// colegas corrige o desequilíbrio por cargo/horário sem criar um domingo extra.
function equilibrarTimes(pessoas,ctx,nota,avaliador){
 if(!nota[4]||nota[5])return nota;
 const ds=ctx.datas.map((d,i)=>dia(d)===0&&!ctx.travadas.has(d)&&ctx.semanaCompleta.has(i)?i:-1).filter(i=>i>=0);
 if(ds.length<2)return nota;
 const w=ds.map(i=>ctx.semanas.find(x=>x.includes(i))),primeiro=ds[0],grupo=p=>norm(p.cargo)+'|'+p.habitual?.inicio;
 const apt=pessoas.filter(p=>ds.every(i=>podeMover(p,i,ctx))),gs=agrupar(apt,grupo);
 const planos=p=>{
  const cmds=[],out=[],base=restricoes(violacoes(p,ctx));let tentativas=0;
  function visita(k){
   if(out.length>=12||tentativas>=500)return;
   if(k===ds.length){tentativas++;if(restricoes(violacoes(p,ctx)).every((v,j)=>v<=base[j]))out.push(cmds.map(i=>({i,c:p.celulas[i]})));return;}
   const d=ds[k];for(const i of w[k]){if(i===d||descanso(p.celulas[i])===descanso(p.celulas[d]))continue;
    const desfaz=movimento(p,...(descanso(p.celulas[d])?[d,i]:[i,d]),ctx);if(!desfaz)continue;
    cmds.push(d,i);visita(k+1);cmds.pop();cmds.pop();desfaz();if(out.length>=12||tentativas>=500)break;
   }
  }
  visita(0);return out;
 };
 for(const p of apt){
  if(!trabalho(p.celulas[primeiro]))continue;const gp=gs.get(grupo(p));
  if(gp.filter(x=>trabalho(x.celulas[primeiro])).length<=Math.ceil(gp.length/2))continue;
  const ps=planos(p);if(!ps.length)continue;let aplicado=false;
  for(const c of apt){
   if(grupo(p)===grupo(c)||!ds.every(i=>trabalho(p.celulas[i])!==trabalho(c.celulas[i])))continue;
   const gc=gs.get(grupo(c));if(gc.filter(x=>trabalho(x.celulas[primeiro])).length>=Math.floor(gc.length/2))continue;
   const cs=planos(c);let melhor=null;
   for(const a of ps)for(const b of cs){
    const datas=[...new Set([...a,...b].map(x=>x.i))],ant=datas.map(i=>cobertura(pessoas,i,ctx));
    const antA=a.map(x=>p.celulas[x.i]),antB=b.map(x=>c.celulas[x.i]);a.forEach(x=>p.celulas[x.i]=x.c);b.forEach(x=>c.celulas[x.i]=x.c);
    const seguro=datas.every((i,j)=>{const d=cobertura(pessoas,i,ctx);return d.faltas.every(z=>ant[j].faltas.includes(z))&&d.postos.every(z=>ant[j].postos.includes(z));});
    const n=seguro?avaliador.avaliar([p,c],datas):null;if(n&&n[4]<nota[4]&&q(n,nota)&&(!melhor||q(n,melhor.n)))melhor={a,b,datas,n};
    a.forEach((x,j)=>p.celulas[x.i]=antA[j]);b.forEach((x,j)=>c.celulas[x.i]=antB[j]);
   }
   if(melhor){melhor.a.forEach(x=>p.celulas[x.i]=x.c);melhor.b.forEach(x=>c.celulas[x.i]=x.c);nota=avaliador.guardar([p,c],melhor.datas);aplicado=true;break;}
  }
  if(aplicado&&!nota[4])break;
 }
 return nota;
}
// V442: uma troca direta entre colegas do mesmo cargo/horário mantém a
// quantidade de folgas por dia e permite quebrar casadas sem perder cobertura.
function separarCasadas(pessoas,ctx,nota,avaliador){
 const grupos=agrupar(pessoas.filter(ativo),p=>norm(p.cargo)+'|'+p.habitual?.inicio+'|'+p.habitual?.fim);
 for(const w of ctx.semanas){
  if(w.length!==7||w.at(-1)<ctx.inicioAlvo)continue;
  const uteis=w.filter(i=>dia(ctx.datas[i])!==0);
  for(const grupo of grupos.values())for(const p of grupo){
   const temCasada=i=>folgaOperacional(p.celulas[i-1])||folgaOperacional(p.celulas[i+1]);
   let melhor=null;
   for(const a of uteis.filter(i=>descanso(p.celulas[i])&&temCasada(i)&&podeMover(p,i,ctx))){
    for(const b of uteis.filter(i=>trabalho(p.celulas[i])&&podeMover(p,i,ctx))){
     const antesA=cobertura(pessoas,a,ctx),antesB=cobertura(pessoas,b,ctx);
     for(const colega of grupo){
      if(colega===p||!trabalho(colega.celulas[a])||!descanso(colega.celulas[b])||!podeMover(colega,a,ctx)||!podeMover(colega,b,ctx))continue;
      const desfazerP=movimento(p,a,b,ctx);if(!desfazerP)continue;
      const desfazerC=movimento(colega,b,a,ctx);if(!desfazerC){desfazerP();continue;}
      const depoisA=cobertura(pessoas,a,ctx),depoisB=cobertura(pessoas,b,ctx);
      const seguro=[[antesA,depoisA],[antesB,depoisB]].every(([x,y])=>y.faltas.every(z=>x.faltas.includes(z))&&y.postos.every(z=>x.postos.includes(z)));
      const n=seguro?avaliador.avaliar([p,colega],[a,b]):null;
      if(n&&q(n,nota)&&(n[6]<nota[6]||n[6]===nota[6]&&n[7]<nota[7])&&(!melhor||q(n,melhor.n)))
       melhor={colega,a,b,n,pa:p.celulas[a],pb:p.celulas[b],ca:colega.celulas[a],cb:colega.celulas[b]};
      desfazerC();desfazerP();
     }
    }
   }
   if(melhor){const {colega,a,b,pa,pb,ca,cb}=melhor;p.celulas[a]=pa;p.celulas[b]=pb;colega.celulas[a]=ca;colega.celulas[b]=cb;nota=avaliador.guardar([p,colega],[a,b]);}
  }
 }
 return nota;
}
export function otimizarMoavi(dados,opcoes={},somenteAuditar=false){
 if(dados.problemas.length)throw Error('Confira as matrículas e dias divergentes antes de otimizar.');
 if(dados.pessoas.some(p=>p.cargoPendente||p.horarioPendente))throw Error('Complete o cargo e horário que não constam nos documentos.');
 // V438: o contexto anterior é somente leitura e não integra a tabela do mês.
 const anteriores=dados.datasContexto||[],inicioAlvo=anteriores.length,datas=[...anteriores,...dados.datas];
 const pessoas=structuredClone(dados.pessoas).map(p=>({...p,...(isLider(p.cargo)?{lider:true}:{}),...(isCPD(p.cargo)?{cpd:true}:{}),celulas:[...anteriores.map(d=>p.contextoAnterior?.find(c=>c.data===d)||{data:d,tipo:'INDEFINIDA'}),...p.celulas]})),original=structuredClone(pessoas);
 const bs=new Set(opcoes.balancos||[]),hs=new Set(opcoes.feriados||[]),herdados=domingosHerdados(dados);
 // Só feriados úteis com operação no PDF podem receber DSR. Dias
 // fechados, contexto anterior e balanços continuam integralmente travados.
 const feriadosFlex=new Set([...hs].filter(d=>{const i=datas.indexOf(d);return i>=inicioAlvo&&dia(d)!==0&&!bs.has(d)&&!herdados.includes(d)&&original.some(p=>ativo(p)&&trabalho(p.celulas[i]));}));
 const fechados=new Set((Array.isArray(opcoes.feriadosFechados)?opcoes.feriadosFechados:[...hs].filter(d=>{
  const i=datas.indexOf(d);if(i<0)return false;
  const apt=original.filter(p=>ativo(p)&&!['AF','FERIAS','INDEFINIDA'].includes(p.celulas[i].tipo));
  return apt.length>0&&apt.every(p=>p.celulas[i].tipo==='FERIADO');
 })).filter(d=>hs.has(d)));
 for(const d of fechados)feriadosFlex.delete(d);
 const sem=semanas(datas),ctx={datas,inicioAlvo,mesAlvo:dados.datas[0]?.slice(0,7),original,pessoas,feriadosFlex,feriadosFechados:fechados,feriados:hs,setor:dados.setor||opcoes.setor||'',originalMap:new Map(original.map(p=>[p.matricula,p])),balancos:bs,travadas:new Set([...bs,...[...hs].filter(d=>!feriadosFlex.has(d)),...anteriores,...herdados]),semanas:sem,semanaCompleta:new Set(sem.filter(w=>w.length===7&&dia(datas[w[0]])===1&&dia(datas[w.at(-1)])===0).flat()),abertura:minutos(opcoes.abertura||'07:00'),fechamento:minutos(opcoes.fechamento||'22:00'),fechamentoDomingo:minutos(opcoes.fechamentoDomingo||'20:20'),horariosDomingo:opcoes.horariosDomingo||[]};
 const turnosHabitual=[...new Set(original.filter(ativo).map(p=>p.habitual?.inicio+'|'+p.habitual?.fim))];
 ctx.expedienteUnico=turnosHabitual.length===1&&original.filter(ativo).every(p=>minutos(p.habitual?.fim)!=null&&minutos(p.habitual.fim)<Math.min(ctx.fechamento,ctx.fechamentoDomingo)&&!p.celulas.some(c=>trabalho(c)&&!bs.has(c.data)&&minutos(c.fim)!=null&&minutos(c.fim)>=(dia(c.data)===0?ctx.fechamentoDomingo:ctx.fechamento)));
 const antes=construirCusto(pessoas,ctx).atual(),coberturaAntes=datas.map((_,i)=>cobertura(pessoas,i,ctx));
 // V442: em históricos abertos antes da proteção, restaurar o domingo
 // encerrado a partir da célula ORIGINAL do PDF, apenas ao otimizar.
 if(!somenteAuditar&&(herdados.length||bs.size)){
  const originais=new Map((dados.originaisDomingos||[]).map(p=>[mat(p.matricula),p.celulas]));
  for(const p of pessoas)for(const d of new Set([...herdados,...bs])){
   const c=originais.get(mat(p.matricula))?.find(c=>c.data===d),i=datas.indexOf(d);
   if(c&&i>=inicioAlvo)p.celulas[i]=structuredClone(c);
  }
 }
 const avaliador=construirCusto(pessoas,ctx);
 let nota=avaliador.atual();
 for(let rodada=0;!somenteAuditar&&rodada<5;rodada++){
  const inicial=nota;
  nota=repararJornadas(pessoas,ctx,nota,avaliador);
  nota=trocarDomingosEmConjunto(pessoas,ctx,nota,avaliador);
  nota=trocasDomingo(pessoas,ctx,nota,avaliador);
  nota=equilibrarTimes(pessoas,ctx,nota,avaliador);
  for(const p of pessoas){
   for(const w of sem){
    if(w.length!==7||!ativo(p))continue;
    let melhor=null;
    for(const i of w.filter(i=>dia(datas[i])!==0&&descanso(p.celulas[i])))for(const j of w.filter(i=>dia(datas[i])!==0&&trabalho(p.celulas[i]))){
     const desfazer=movimento(p,i,j,ctx);if(!desfazer)continue;
     const n=avaliador.avaliar([p],[i,j]);
     if(q(n,nota)&&(!melhor||q(n,melhor.n)))melhor={i,j,n,a:p.celulas[i],b:p.celulas[j]};
     desfazer();
    }
    if(melhor){p.celulas[melhor.i]=melhor.a;p.celulas[melhor.j]=melhor.b;nota=avaliador.guardar([p],[melhor.i,melhor.j]);}
   }
  }
  nota=completarFolgas(pessoas,ctx,nota,avaliador);
  nota=separarCasadas(pessoas,ctx,nota,avaliador);
  nota=repararJornadas(pessoas,ctx,nota,avaliador);
  if(!q(nota,inicial))break;
 }
 const alteracoes=[];
 for(const p of pessoas)for(const [i,c] of p.celulas.entries()){
  const a=ctx.originalMap.get(p.matricula).celulas[i];if(!mesma(a,c))alteracoes.push({matricula:p.matricula,nome:p.nome,cargo:p.cargo,data:c.data,antes:a,depois:c});
 }
 const depois=datas.map((_,i)=>cobertura(pessoas,i,ctx));
 const auditoria=auditarProposta(pessoas,ctx,depois);
 const avisos=[];
 if(nota[0]>0)avisos.push('Ainda há semanas, folgas fixas ou jornadas consecutivas para conferir.');
 if(nota[1]>0)avisos.push('Ainda há intervalos entre horários para conferir com o RH.');
 if(auditoria.cobertura.length)avisos.push('Há datas sem cobertura de turno, cargo ou horário. Veja a lista abaixo.');
 if(auditoria.lacunas.length)avisos.push('Há dias sem registro nos PDFs. Eles ficam em branco; confira antes de replicar.');
 if(auditoria.jornadas.length)avisos.push('Há sequências de seis ou mais dias trabalhados (máximo cinco, inclusive na virada). Corrija antes de replicar na Moavi.');
 if(auditoria.folgas.length)avisos.push('Há semanas com quantidade de folgas diferente de duas. Veja os funcionários abaixo.');
 if(nota[6]>0||nota[7]>0)avisos.push('Ainda há folgas consecutivas que não puderam ser separadas sem prejudicar as regras prioritárias; confira.');
 if(auditoria.pendencias.length)avisos.push('Há '+auditoria.pendencias.length+' pendência(s) obrigatória(s) de rodízio, folga fixa, compensação ou jornada. Confira antes de publicar.');
 if(nota[4]>0||nota[5]>0)avisos.push('O rodízio 1×1 tem exceções por quadro, cobertura ou dias travados; confira.');
 if(sem.some(w=>w.at(-1)>=inicioAlvo&&w.length!==7)||!inicioAlvo&&dia(datas[0])===1)avisos.push('Confira o domingo anterior e a semana seguinte fora do PDF; esta proposta não inventa dias ausentes.');
 return {pessoas:pessoas.map(p=>({...p,celulas:p.celulas.slice(inicioAlvo)})),alteracoes:alteracoes.filter(x=>x.data>=dados.datas[0]),coberturaAntes:coberturaAntes.slice(inicioAlvo),coberturaDepois:depois.slice(inicioAlvo),notaAntes:antes,notaDepois:nota,avisos,auditoria,melhorou:q(nota,antes)};
}

export function auditarMoavi(dados,opcoes={}){return otimizarMoavi(dados,opcoes,true);}
