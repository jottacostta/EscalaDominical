// V381 [Claude] — gabriel-interpretar: porta de entrada do Gabriel para a IA (Qwen) no PC do dono.
// 1. Confere quem pergunta: o token do aparelho precisa passar por gabriel_qwen_liberar() (código do setor + limite por hora).
// 2. Confere o pedido: só a frase (até 300 letras) e a lista de cargos do setor (até 40). Nada de escala, nome da equipe ou histórico.
// 3. Repassa ao PC pelo túnel (Tailscale Funnel) com a senha secreta. O endereço e a senha ficam nos segredos da função:
//    GABRIEL_PC_URL (https://….ts.net) e GABRIEL_PC_SEGREDO. O texto das perguntas não vai para o log.
// 4. Devolve só o que a IA entendeu. Se o PC estiver desligado, ocupado ou lento, responde 503 e o app usa o modo local.
// Assinado: Claude.
import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const PC_URL = (Deno.env.get("GABRIEL_PC_URL") ?? "").replace(/\/+$/, "");
const PC_SEGREDO = Deno.env.get("GABRIEL_PC_SEGREDO") ?? "";
const SUPA_URL = Deno.env.get("SUPABASE_URL") ?? "";
const CARGO = /^[\p{L}\p{N} .\-/()º°ª]{1,60}$/u;
const ESPERA_MS = 38000; // a ponte do PC desiste aos 35 s; o app espera até 42 s

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (status: number, corpo: Record<string, unknown>) =>
  new Response(JSON.stringify(corpo), {
    status,
    headers: { ...CORS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json(405, { ok: false, motivo: "use POST" });
  if (!/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.ts\.net$/.test(PC_URL) || PC_SEGREDO.length < 32) {
    return json(503, { ok: false, motivo: "IA não configurada" });
  }

  const token = req.headers.get("Authorization") ?? "";
  const chave = req.headers.get("apikey") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  if (!/^Bearer [A-Za-z0-9._-]{20,}$/.test(token) || !chave) return json(401, { ok: false, motivo: "sem-codigo" });

  let dados: { texto?: unknown; cargos?: unknown };
  try {
    const bruto = await req.text();
    if (bruto.length > 4096) throw new Error("grande");
    dados = JSON.parse(bruto);
  } catch {
    return json(400, { ok: false, motivo: "pedido inválido" });
  }
  const texto = typeof dados?.texto === "string" ? dados.texto.trim() : "";
  const cargos = Array.isArray(dados?.cargos) ? dados.cargos.map((c) => (typeof c === "string" ? c.trim() : c)) : [];
  if (!texto || texto.length > 300 || cargos.length > 40 || !cargos.every((c) => typeof c === "string" && CARGO.test(c))) {
    return json(400, { ok: false, motivo: "pedido inválido" });
  }

  // Quem pergunta: a própria regra do banco decide (código do setor nos últimos 30 dias + 20 perguntas por hora).
  const supa = createClient(SUPA_URL, chave, {
    global: { headers: { Authorization: token } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: liberado, error } = await supa.rpc("gabriel_qwen_liberar");
  if (error) return json(401, { ok: false, motivo: "sem-codigo" });
  if (liberado !== "ok") return json(liberado === "limite" ? 429 : 403, { ok: false, motivo: String(liberado) });

  try {
    const r = await fetch(PC_URL + "/interpretar", {
      method: "POST",
      headers: { Authorization: "Bearer " + PC_SEGREDO, "Content-Type": "application/json" },
      body: JSON.stringify({ texto, cargos }),
      signal: AbortSignal.timeout(ESPERA_MS),
    });
    const d = await r.json().catch(() => null);
    if (!r.ok || !d?.ok || !d.saida || typeof d.saida !== "object" || Array.isArray(d.saida)) {
      return json(503, { ok: false, motivo: r.status === 404 ? "PC recusou a senha" : String(d?.motivo ?? "IA indisponível") });
    }
    return json(200, { ok: true, saida: d.saida, ms: d.ms ?? null });
  } catch (e) {
    return json(503, { ok: false, motivo: (e as Error)?.name === "TimeoutError" ? "IA demorou demais" : "PC desligado" });
  }
});
