// Histórico editável: mantém células originais e alterações por matrícula e data.
// Sem preencher dias fora do documento, sem mudar o cadastro de outras áreas.
import {otimizarMoavi,auditarMoavi} from './otimizador.mjs';
const copia=x=>structuredClone(x);
export const matricula=v=>String(v??'').trim().replace(/^0+(?=\d)/,'');
export function criarHistorico(dados,opcoes,setor){
 const mes=dados.inicio.slice(0,7);
 if(dados.problemas.length||!dados.pessoas.length||dados.datas.some(d=>!d.startsWith(mes+'-')))throw Error('Importe os PDFs de um único mês, sem divergências de leitura.');
 if(dados.pessoas.some(p=>p.cargoPendente||p.horarioPendente))throw Error('Complete cargo e horário antes de abrir a escala.');
 const original=copia(dados.pessoas);
 return {schema:1,filial:dados.filial,setor,mes,inicio:dados.inicio,fim:dados.fim,datas:copia(dados.datas),datasContexto:copia(dados.datasContexto||[]),original,pessoas:copia(original),ausentes:copia(dados.ausentes),opcoes:copia(opcoes)};
}
export function editarCelula(h,mat,data,tipo,horas={}){
 const p=h.pessoas.find(x=>matricula(x.matricula)===matricula(mat)),i=h.datas.indexOf(data);
 if(!p||i<0)throw Error('Dia não importado.');
 const antiga=p.celulas[i];
 if(['AF','FERIAS','INDEFINIDA'].includes(antiga.tipo)||h.opcoes.balancos.includes(data))throw Error('Férias, afastamentos e balanços são protegidos.');
 if(!['TRABALHA','FOLGA','FERIADO'].includes(tipo)||tipo==='FERIADO'&&!h.opcoes.feriados.includes(data)&&antiga.tipo!=='FERIADO')throw Error('Escolha uma situação válida.');
 if(tipo==='TRABALHA'){
  const re=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
  if(!re.test(horas.inicio)||!re.test(horas.fim)||horas.inicio===horas.fim)throw Error('Informe os horários de entrada e saída.');
  if(new Date(data+'T12:00:00Z').getUTCDay()===0&&p.domingoInapto)throw Error('Funcionário não apto ao domingo.');
 }
 p.celulas[i]={data,tipo,...(tipo==='TRABALHA'?{inicio:horas.inicio,fim:horas.fim}:{}),manual:true};
 return p.celulas[i];
}
export function dadosHistorico(h){return {datas:h.datas,datasContexto:h.datasContexto||[],pessoas:h.pessoas,problemas:[],ausentes:h.ausentes};}
export function conferirHistorico(h){return auditarMoavi(dadosHistorico(h),h.opcoes);}
export function otimizarHistorico(h){return otimizarMoavi(dadosHistorico(h),h.opcoes);}
