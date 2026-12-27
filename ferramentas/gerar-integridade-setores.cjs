'use strict';
// Após atualizar index.html, módulos e demais assets, execute:
// node ferramentas/gerar-integridade-setores.cjs 448
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const base=path.resolve(__dirname,'../setores');
const sw=path.join(base,'sw.js');
const versao=process.argv[2];
if(!/^\d+$/.test(versao||''))throw Error('Informe a versão do Setores (ex.: 448).');
const sha=b=>createHash('sha256').update(b).digest('hex');
let fonte=fs.readFileSync(sw,'utf8');
const assets=JSON.parse(fonte.match(/const ASSETS=(\[.*\]);/)[1]);
const hashes=Object.fromEntries(assets.map(a=>[a,sha(fs.readFileSync(path.join(base,a)))]));
const json=JSON.stringify(hashes);
const cache='escala-setores-v'+versao+'-'+sha(json).slice(0,16);
fonte=fonte.replace(/const CACHE='[^']+';/,"const CACHE='"+cache+"';");
fonte=fonte.replace(/const HASHES=\{.*\};/,'const HASHES='+json+';');
fs.writeFileSync(sw,fonte);
console.log('Pacote estático '+cache+' · '+assets.length+' assets');
