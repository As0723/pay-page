import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://skip.ls0723.cn",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const providers: Record<string, { url: string; kind?: string }> = {
  openai: { url: "https://api.openai.com/v1/chat/completions" },
  doubao: { url: "https://ark.cn-beijing.volces.com/api/v3/chat/completions" },
  qwen: { url: "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions" },
  gemini: { url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions" },
  groq: { url: "https://api.groq.com/openai/v1/chat/completions" },
  openrouter: { url: "https://openrouter.ai/api/v1/chat/completions" },
  mistral: { url: "https://api.mistral.ai/v1/chat/completions" },
  sambanova: { url: "https://api.sambanova.ai/v1/chat/completions" },
  vercel: { url: "https://ai-gateway.vercel.sh/v1/chat/completions" },
  anthropic: { url: "https://api.anthropic.com/v1/messages", kind: "anthropic" },
};
const encoder = new TextEncoder();
const rate = new Map<string, number[]>();
function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" } });
}
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") || "";
  if (origin && origin !== "https://skip.ls0723.cn" && !origin.startsWith("http://localhost:")) return new Response("Origin not allowed", { status: 403 });
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const auth = req.headers.get("Authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return json({ error: "请先登录 Skip 账号。" }, 401);
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  if (!supabaseUrl || !anonKey) return json({ error: "服务端身份验证配置缺失。" }, 503);
  const supabase = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: userData, error: authError } = await supabase.auth.getUser(token);
  if (authError || !userData.user) return json({ error: "登录状态无效，请重新登录。" }, 401);

  const now = Date.now();
  const history = (rate.get(userData.user.id) || []).filter((t) => now - t < 60_000);
  if (history.length >= 20) return json({ error: "请求过于频繁，请稍后再试。" }, 429);
  history.push(now); rate.set(userData.user.id, history);

  let body: any;
  try { body = await req.json(); } catch { return json({ error: "请求格式无效。" }, 400); }
  const provider = typeof body.provider === "string" ? body.provider : "";
  const config = providers[provider];
  const model = typeof body.model === "string" ? body.model.trim() : "";
  const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
  const messages = body.messages;
  if (!config) return json({ error: "暂不支持该供应商。" }, 400);
  if (!model || model.length > 200) return json({ error: "请填写正确的模型 ID 或供应商 Endpoint ID。" }, 400);
  if (!apiKey || apiKey.length > 500) return json({ error: "请填写你自己的供应商 API Key。" }, 400);
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 30) return json({ error: "消息数量必须为 1–30 条。" }, 400);
  const safeMessages = [];
  let totalChars = 0;
  for (const m of messages) {
    if (!m || !["system", "user", "assistant"].includes(m.role) || typeof m.content !== "string") return json({ error: "消息格式不支持。" }, 400);
    totalChars += m.content.length;
    if (m.content.length > 20_000 || totalChars > 60_000) return json({ error: "本次输入过长，请缩短内容。" }, 413);
    safeMessages.push({ role: m.role, content: m.content });
  }

  let upstreamBody: unknown;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (config.kind === "anthropic") {
    headers["x-api-key"] = apiKey;
    headers["anthropic-version"] = "2023-06-01";
    const system = safeMessages.filter((m) => m.role === "system").map((m) => m.content).join("\n");
    upstreamBody = { model, max_tokens: 2048, ...(system ? { system } : {}), messages: safeMessages.filter((m) => m.role !== "system") };
  } else {
    headers["Authorization"] = "Bearer " + apiKey;
    upstreamBody = { model, messages: safeMessages, temperature: 0.7, max_tokens: 2048 };
    if (provider === "openrouter") {
      headers["HTTP-Referer"] = "https://skip.ls0723.cn";
      headers["X-Title"] = "Skip AI";
    }
  }
  try {
    const upstream = await fetch(config.url, { method: "POST", headers, body: JSON.stringify(upstreamBody), signal: AbortSignal.timeout(45_000) });
    const payload = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const detail = typeof payload?.error?.message === "string" ? payload.error.message.slice(0, 500) : "供应商请求失败";
      return json({ error: detail, provider, upstreamStatus: upstream.status }, upstream.status === 429 ? 429 : 502);
    }
    let text = "";
    let usage = payload?.usage || null;
    if (config.kind === "anthropic") text = Array.isArray(payload?.content) ? payload.content.filter((x: any) => x.type === "text").map((x: any) => x.text).join("\n") : "";
    else text = payload?.choices?.[0]?.message?.content ?? "";
    if (typeof text !== "string") text = JSON.stringify(text);
    return json({ ok: true, provider, model, text, usage, requestId: payload?.id || null });
  } catch (error) {
    return json({ error: error instanceof Error && error.name === "TimeoutError" ? "模型响应超时，请重试。" : "无法连接模型供应商，请检查网络、Key 和模型 ID。" }, 502);
  }
});