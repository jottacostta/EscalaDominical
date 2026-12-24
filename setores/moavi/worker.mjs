import {otimizarMoavi} from './otimizador.mjs';
self.onmessage=e=>{try{const {dados,opcoes}=e.data;self.postMessage({ok:true,resultado:otimizarMoavi(dados,opcoes)});}catch(err){self.postMessage({ok:false,erro:err?.message||'Não consegui calcular a proposta.'});}};
