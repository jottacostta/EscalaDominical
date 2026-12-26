'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const zlib=require('node:zlib');
const app=pathToFileURL(path.join(__dirname,'../setores/index.html')).href;
async function comPagina(fn){
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{const p=await b.newPage();await p.route('https://**',r=>r.abort());await p.goto(app);
  return await fn(p);
 }finally{await b.close();}
}
test('Histórico de férias conserva texto literal e somente períodos válidos',()=>comPagina(async p=>{
 await p.waitForFunction(()=>window.v347Ferias&&document.getElementById('v347Lista'));
 const estado=await p.evaluate(()=>{
  document.getElementById('ano').value='2027';
  window.feriasProgramadas=[];
  const nome='Pessoa Fictícia <b>Texto literal</b> & "Nome"';
  v347Ferias.mesclar([
   {nome,inicio:'2027-01-01',fim:'2027-01-30'},
   {nome:'Fictício inválido',inicio:'2027-02-30',fim:'2027-03-10'},
   {nome:'Fictício invertido',inicio:'2027-05-03',fim:'2027-05-01'},
   {nome:'Fictício identificado',matricula:'111',setor:'Padaria',inicio:'2027-06-01',fim:'2027-06-30'}
  ]);
  const cont=document.getElementById('v347Lista');
  return {literal:cont.textContent.includes(nome),elementos:cont.querySelectorAll('b b').length,lista:JSON.parse(localStorage.getItem('setores.v347Ferias'))};
 });
 assert.equal(estado.literal,true);
 assert.equal(estado.elementos,0);
 assert.equal(estado.lista.length,2);
 assert.equal(estado.lista[1].setor,'Padaria');
 await p.reload();
 assert.equal(await p.evaluate(()=>window.feriasProgramadas.length),2);
}));
function zipFixture(files){
 let off=0;const local=[],central=[];
 for(const [nome,xml] of Object.entries(files)){
  const name=Buffer.from(nome),raw=Buffer.from(xml),comp=zlib.deflateRawSync(raw);
  let crc=0xffffffff;for(const byte of raw){crc^=byte;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}crc=(crc^0xffffffff)>>>0;
  const l=Buffer.alloc(30),c=Buffer.alloc(46);
  l.writeUInt32LE(0x04034b50,0);l.writeUInt16LE(20,4);l.writeUInt16LE(8,8);l.writeUInt32LE(crc,14);l.writeUInt32LE(comp.length,18);l.writeUInt32LE(raw.length,22);l.writeUInt16LE(name.length,26);
  c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(8,10);c.writeUInt32LE(crc,16);c.writeUInt32LE(comp.length,20);c.writeUInt32LE(raw.length,24);c.writeUInt16LE(name.length,28);c.writeUInt32LE(off,42);
  local.push(l,name,comp);central.push(c,name);off+=l.length+name.length+comp.length;
 }
 const dir=Buffer.concat(central),end=Buffer.alloc(22);
 end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(Object.keys(files).length,8);end.writeUInt16LE(Object.keys(files).length,10);end.writeUInt32LE(dir.length,12);end.writeUInt32LE(off,16);
 return Buffer.concat([...local,dir,end]);
}
test('Leitor XLSX aceita planilha compactada fictícia e rejeita arquivo maior antes de ler',()=>comPagina(async p=>{
 const zip=zipFixture({
  'xl/workbook.xml':'<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="RH" r:id="rId1"/></sheets></workbook>',
  'xl/_rels/workbook.xml.rels':'<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>',
  'xl/worksheets/sheet1.xml':'<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>FPRE815.COL - 02/12/2026 - 09:41:51</t></is></c><c r="B1" t="inlineStr"><is><t>Pessoa Fictícia &amp; Cia</t></is></c></row></sheetData></worksheet>'
 });
 const result=await p.evaluate(async bytes=>{
  const ler=window.v152ImportarERP.lerPlanilha;
  const rows=await ler(new File([Uint8Array.from(bytes)],'ficticio.xlsx'));
  let leu=false,erro='';
  try{await ler({size:26*1024*1024,arrayBuffer(){leu=true;return new ArrayBuffer(0);}});}catch(e){erro=e.message;}
  return {rows,leu,erro};
 },[...zip]);
 assert.equal(result.rows[0].B,'Pessoa Fictícia & Cia');
 assert.equal(result.leu,false);
 assert.match(result.erro,/25 MB/);
}));
test('Leitor PDF limita tamanho da página antes de criar canvas',async()=>{
 const {lerMoavi}=await import('../setores/moavi/leitor.mjs');
 let liberou=false,criou=false,leu=false;
 const pdfjs={getDocument(){return {promise:Promise.resolve({numPages:1,async getPage(){return {getViewport:({scale})=>({width:4000*scale,height:4000*scale}),getTextContent(){leu=true;return {items:[]}}}}}),destroy:async()=>{liberou=true;}};}};
 await assert.rejects(lerMoavi(new Uint8Array([0]),pdfjs,()=>{criou=true;}),/tamanho de página/);
 assert.deepEqual({liberou,criou,leu},{liberou:true,criou:false,leu:false});
});
test('Leitor PDF respeita limite de páginas do lote',async()=>{
 const {lerMoavi}=await import('../setores/moavi/leitor.mjs');
 let encerrou=false;
 const pdfjs={getDocument(){return {promise:Promise.resolve({numPages:8}),destroy:async()=>{encerrou=true}};}};
 await assert.rejects(lerMoavi(new Uint8Array([0]),pdfjs,()=>{}, {maxPaginas:7}),/muitas páginas/);
 assert.equal(encerrou,true);
});
test('Um histórico Moavi de estrutura incompleta não substitui a escala aberta',()=>comPagina(async p=>{
 const result=await p.evaluate(()=>{
  const antes=document.getElementById('mes').value;
  const projeto=v147MontarProjeto();
  projeto.config.mes=String((Number(antes)+1)%12);
  projeto.resultado.estadoFinalMes={moavi:{schema:1,mes:'2027-02',datas:['2027-02-30']}};
  let erro='';
  try{v147RestaurarProjeto(projeto);}catch(e){erro=e.message;}
  return {antes,depois:document.getElementById('mes').value,erro};
 });
 assert.equal(result.depois,result.antes);
 assert.match(result.erro,/histórico da Moavi/);
}));
