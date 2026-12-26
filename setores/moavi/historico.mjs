// Histórico editável: mantém células originais e alterações por matrícula e data.
// Sem preencher dias fora do documento, sem mudar o cadastro de outras áreas.
import {otimizarMoavi,auditarMoavi} from './otimizador.mjs';
import {domingosHerdados} from './leitor.mjs';
const copia=x=>structuredClone(x);
export const matricula=v=>String(v??'').trim().replace(/^0+(?=\d)/,'');
// CF = compensação de feriado. Só vincula se a data de origem for inequívoca
// entre os feriados confirmados e trabalhados, sem contar duas folgas pelo mesmo dia.
export function vincularCF(dados,opcoes){
 const feriados=new Set(opcoes.feriados||[]);
 for(const p of dados.pessoas){
  const dias=[...(p.contextoAnterior||[]),...p.celulas];
  const pend=dias.filter(c=>c.tipo==='FERIADO'&&!feriados.has(c.data)&&!c.feriadoOrigem);
  const candidatos=c=>dias.filter(v=>v.tipo==='TRABALHA'&&feriados.has(v.data)&&v.data<c.data&&(Date.parse(c.data)-Date.parse(v.data))/86400000<=20&&!dias.some(a=>a.feriadoOrigem===v.data));
  const planos=pend.map(c=>({c,origens:candidatos(c)}));
  for(const {c,origens} of planos){
   if(c.codigoMoavi!=='CF'||origens.length!==1)continue;
   const origem=origens[0].data;
   if(planos.filter(x=>x.origens.some(v=>v.data===origem)).length===1)c.feriadoOrigem=origem;
  }
 }
 return dados;
}
export const rotuloCompensacao=c=>c?.feriadoOrigem?'F'+Number(c.feriadoOrigem.slice(8)):'FOLGA FER.';
export function criarHistorico(dados,opcoes,setor){
 const mes=dados.inicio.slice(0,7);
 if(dados.problemas.length||!dados.pessoas.length||dados.datas.some(d=>!d.startsWith(mes+'-')))throw Error('Importe os PDFs de um único mês, sem divergências de leitura.');
 if(dados.pessoas.some(p=>p.cargoPendente||p.horarioPendente))throw Error('Complete cargo e horário antes de abrir a escala.');
 const original=vincularCF({pessoas:copia(dados.pessoas)},opcoes).pessoas;
 return {schema:1,filial:dados.filial,setor,mes,inicio:dados.inicio,fim:dados.fim,datas:copia(dados.datas),datasContexto:copia(dados.datasContexto||[]),domingosHerdados:domingosHerdados(dados),original,pessoas:copia(original),ausentes:copia(dados.ausentes),opcoes:copia(opcoes)};
}
// V445: dias úteis trabalhados podem receber uma compensação de feriado
// anterior, sem eliminar DSR, repetir direito ou inventar a origem.
export function origensCompensacaoMoavi(h,mat,data){
 const p=h.pessoas.find(x=>matricula(x.matricula)===matricula(mat)),i=h.datas.indexOf(data);
 if(!p||i<0||!['TRABALHA','FERIADO'].includes(p.celulas[i]?.tipo)||h.opcoes.balancos.includes(data)||h.opcoes.feriados.includes(data)||dow(data)===0)return [];
 if(p.fixas?.includes(dow(data)))return [];
 const dias=[...(p.contextoAnterior||[]),...p.celulas];
 return h.opcoes.feriados.filter(origem=>{
  if(diasEntre(origem,data)<=0||diasEntre(origem,data)>20||!dias.some(c=>c.data===origem&&c.tipo==='TRABALHA'))return false;
  return !dias.some(c=>c.data!==data&&c.tipo==='FERIADO'&&(c.feriadoOrigem===origem||!c.feriadoOrigem&&!h.opcoes.feriados.includes(c.data)&&diasEntre(origem,c.data)>0&&diasEntre(origem,c.data)<=20));
 });
}
// A origem e a compensação são um único direito: não desfaça a origem
// enquanto existir uma compensação vinculada, inclusive em restauração.
function validarOrigemEditada(p,data,tipo){
 if(tipo!=='TRABALHA'&&[...(p.contextoAnterior||[]),...p.celulas].some(c=>c.data!==data&&c.tipo==='FERIADO'&&c.feriadoOrigem===data))
  throw Error('Este feriado já tem compensação vinculada. Remova ou ajuste a compensação antes de alterar o trabalho no feriado.');
}
export function editarCelula(h,mat,data,tipo,horas={}){
 const p=h.pessoas.find(x=>matricula(x.matricula)===matricula(mat)),i=h.datas.indexOf(data);
 if(!p||i<0)throw Error('Dia não importado.');
 const antiga=p.celulas[i];
 if(['AF','FERIAS','INDEFINIDA'].includes(antiga.tipo)||h.opcoes.balancos.includes(data)||domingosHerdados(h).includes(data))throw Error('Férias, afastamentos, balanços e domingo herdado do mês anterior são protegidos.');
 validarOrigemEditada(p,data,tipo);
 const origem=tipo==='FERIADO'?(horas.feriadoOrigem||antiga.feriadoOrigem):null;
 if(!['TRABALHA','FOLGA','FERIADO'].includes(tipo)||tipo==='FERIADO'&&!origem&&!h.opcoes.feriados.includes(data)&&antiga.tipo!=='FERIADO')throw Error('Escolha uma situação válida.');
 if(origem&&!origensCompensacaoMoavi(h,mat,data).includes(origem)&&origem!==antiga.feriadoOrigem)throw Error('Este feriado não tem compensação disponível nesta data.');
 if(tipo==='TRABALHA'){
  const re=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
  if(!re.test(horas.inicio)||!re.test(horas.fim)||horas.inicio===horas.fim)throw Error('Informe os horários de entrada e saída.');
  if(new Date(data+'T12:00:00Z').getUTCDay()===0&&p.domingoInapto)throw Error('Funcionário não apto ao domingo.');
 }
 p.celulas[i]={data,tipo,...(tipo==='TRABALHA'?{inicio:horas.inicio,fim:horas.fim}:{}),...(origem?{feriadoOrigem:origem}:{}),manual:true};
 return p.celulas[i];
}
export function restaurarCelula(h,mat,data){
 const p=h.pessoas.find(x=>matricula(x.matricula)===matricula(mat)),i=h.datas.indexOf(data);
 const original=h.original.find(x=>matricula(x.matricula)===matricula(mat))?.celulas.find(c=>c.data===data);
 if(!p||i<0||!original)throw Error('Dia original não disponível.');
 if(['AF','FERIAS','INDEFINIDA'].includes(p.celulas[i]?.tipo)||h.opcoes.balancos.includes(data)||domingosHerdados(h).includes(data))throw Error('Dia protegido.');
 validarOrigemEditada(p,data,original.tipo);
 if(original.feriadoOrigem){
  const dias=[...(p.contextoAnterior||[]),...p.celulas],origem=original.feriadoOrigem;
  if(!h.opcoes.feriados.includes(origem)||!dias.some(c=>c.data===origem&&c.tipo==='TRABALHA')||!(diasEntre(origem,data)>0&&diasEntre(origem,data)<=20)||dias.some(c=>c.data!==data&&c.tipo==='FERIADO'&&c.feriadoOrigem===origem))
   throw Error('A compensação original não tem feriado trabalhado disponível. Confira o dia de origem.');
 }
 return p.celulas[i]=copia(original);
}
export function dadosHistorico(h){
 const herdados=domingosHerdados(h);
 return {setor:h.setor,datas:h.datas,datasContexto:h.datasContexto||[],domingosHerdados:herdados,
   originaisDomingos:(h.original||[]).map(p=>({matricula:p.matricula,celulas:p.celulas.filter(c=>herdados.includes(c.data)||h.opcoes.balancos.includes(c.data))})),
   pessoas:h.pessoas,problemas:[],ausentes:h.ausentes};
}
export function conferirHistorico(h){return auditarMoavi(dadosHistorico(h),h.opcoes);}
export function otimizarHistorico(h){return otimizarMoavi(dadosHistorico(h),h.opcoes);}

// V440: compensações no histórico Moavi, separadas do DSR. As propostas
// reservam cobertura em conjunto, sem escrever na escala até o gestor aceitar.
const dow=data=>new Date(data+'T12:00:00Z').getUTCDay();
const diasEntre=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000;
const turno=p=>p.habitual?.inicio||'';
const cargo=p=>String(p.cargo||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim();
const presentes=(ps,i)=>ps.filter(p=>p.celulas[i]?.tipo==='TRABALHA');
const minHora=s=>{const [h,m]=String(s||'').split(':').map(Number);return h*60+m;};
function postos(ps,i,opcoes){
 const fim=minHora(opcoes.fechamento||'22:00'),ini=minHora(opcoes.abertura||'07:00');
 const grupos=new Set();
 for(const p of ps){
  grupos.add('cargo:'+cargo(p));grupos.add('horario:'+cargo(p)+'|'+turno(p));
  const c=p.celulas[i];
  if(minHora(c.inicio)<=ini)grupos.add('abertura');
  if(minHora(c.inicio)===600)grupos.add('intermediário');
  if(minHora(c.fim)>=fim)grupos.add('fechamento');
  if(p.lider)grupos.add('liderança');
 }
 if(ps.length)grupos.add('equipe');
 return grupos;
}
export function sugerirCompensacoesMoavi(h){
 const feriados=new Set(h.opcoes.feriados||[]),balancos=new Set(h.opcoes.balancos||[]),out=[];
 const ps=h.pessoas,ocupadas=ps.map(p=>p.celulas.map(c=>c.tipo)),reservas=new Map();
 const elegiveis=(p,origem)=>[...(p.contextoAnterior||[]),...p.celulas].filter(c=>c.tipo==='FERIADO'&&!feriados.has(c.data)&&diasEntre(origem,c.data)>0&&diasEntre(origem,c.data)<=20);
 // Não atribuir a origem de folgas sem vínculo no PDF. Mostrar a data
 // observada para conferência e não criar uma compensação em duplicidade.
 const usadas=new Set();
 for(const origem of [...feriados].sort()){
  const j=h.datas.indexOf(origem);if(j<0&&!h.datasContexto?.includes(origem))continue;
  for(const [k,p] of ps.entries()){
   if((j<0?p.contextoAnterior?.find(c=>c.data===origem):p.celulas[j])?.tipo!=='TRABALHA'||p.bloqueado)continue;
   const chave=c=>p.matricula+'|'+c.data;
   const existentes=elegiveis(p,origem).filter(c=>!usadas.has(chave(c)));
   const confirmado=existentes.find(c=>c.feriadoOrigem===origem);
   const registrado=existentes.find(c=>!c.feriadoOrigem);
   const c=confirmado||registrado;
   if(c){usadas.add(chave(c));out.push({matricula:p.matricula,origem,data:c.data,tipo:confirmado?'confirmada':'registrada'});continue;}
   const alternativas=[];
   for(const [i,data] of h.datas.entries()){
    const distancia=diasEntre(origem,data),wd=dow(data),cel=p.celulas[i];
    if(distancia<=0||distancia>20||wd===0||feriados.has(data)||balancos.has(data)||cel?.manual||ocupadas[k][i]!=='TRABALHA'||p.fixas?.includes(wd))continue;
    if((p.lider||p.cpd)&&h.datas[i-1]&&balancos.has(h.datas[i-1]))continue;
    const tr=presentes(ps,i).filter(x=>!reservas.get(i)?.has(x.matricula));
    const restante=tr.filter(x=>x!==p);
    const antes=postos(tr,i,h.opcoes),depois=postos(restante,i,h.opcoes);
    if([...antes].some(x=>!depois.has(x)))continue;
    const fora=ps.filter((_,n)=>!['TRABALHA','AF','FERIAS','INDEFINIDA'].includes(ocupadas[n][i])).length;
    const mesmo=ps.filter((x,n)=>x!==p&&cargo(x)===cargo(p)&&turno(x)===turno(p)&&['FOLGA','FERIADO'].includes(ocupadas[n][i])).length;
    const descanso=n=>['FOLGA','FERIADO'].includes(ocupadas[k][n]);
    let seq=1;for(let a=i-1;a>=0&&descanso(a);a--)seq++;for(let a=i+1;a<h.datas.length&&descanso(a);a++)seq++;
    // Primeiro cobertura; depois evitar casadas, excesso de folgas do mesmo
    // cargo e horário, concentração total e os melhores dias de venda.
    // V442: uma folga isolada viável vence qualquer folga casada.
    const score=mesmo*180+fora*80+(wd===5||wd===6?450:0)+distancia*.01;
    alternativas.push({i,data,seq,score});
   }
   alternativas.sort((a,b)=>a.seq-b.seq||a.score-b.score||a.data.localeCompare(b.data));
   const melhor=alternativas[0];
   if(!melhor){out.push({matricula:p.matricula,origem,tipo:'pendente'});continue;}
   ocupadas[k][melhor.i]='FERIADO';
   if(!reservas.has(melhor.i))reservas.set(melhor.i,new Set());
   reservas.get(melhor.i).add(p.matricula);
   out.push({matricula:p.matricula,origem,data:melhor.data,tipo:'sugestao'});
  }
 }
 return out;
}
export function aceitarCompensacoesMoavi(h,lista){
 const plano=sugerirCompensacoesMoavi(h);
 const chaves=new Set(),validas=lista.map(sugestao=>{
  const s=plano.find(x=>x.matricula===sugestao.matricula&&x.origem===sugestao.origem&&x.data===sugestao.data&&x.tipo==='sugestao');
  const k=s?.matricula+'|'+s?.data;
  if(!s||chaves.has(k))throw Error('A sugestão mudou. Confira a nova data antes de aceitar.');
  chaves.add(k);return s;
 });
 return validas.map(s=>{
  const p=h.pessoas.find(x=>x.matricula===s.matricula),i=h.datas.indexOf(s.data);
  return p.celulas[i]={data:s.data,tipo:'FERIADO',feriadoOrigem:s.origem,manual:true};
 });
}
export function aceitarCompensacaoMoavi(h,sugestao){return aceitarCompensacoesMoavi(h,[sugestao])[0];}
