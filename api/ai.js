// Vercel Serverless Function: 브라우저 → /api/ai → AI API
// 환경변수
//   GEMINI_API_KEY    (있으면 Gemini 사용, Google AI Studio 무료 키)
//   GEMINI_MODEL      (선택, 먼저 시도할 모델. 혼잡하면 다른 Flash 모델로 자동 전환)
//   ANTHROPIC_API_KEY (Gemini 키가 없을 때 Claude 사용)
//   ANTHROPIC_MODEL   (선택, 기본 claude-sonnet-5-5)
// API 키는 서버에만 두고 브라우저에는 절대 노출하지 않는다.

const MAX_BODY = 6 * 1024 * 1024; // 이미지 포함 최대 6MB
const MAX_MESSAGES = 30;

function provider() {
  if (process.env.GEMINI_API_KEY) return 'gemini';
  if (process.env.ANTHROPIC_API_KEY) return 'anthropic';
  return null;
}

// 앱 내부 형식(Claude 메시지 형식) → Gemini contents
function toGemini(messages) {
  return messages.map(m => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: (Array.isArray(m.content) ? m.content : [{ type: 'text', text: String(m.content) }]).map(c =>
      c.type === 'image'
        ? { inline_data: { mime_type: c.source.media_type, data: c.source.data } }
        : { text: String(c.text || '') }
    ),
  }));
}

// 무료 모델은 혼잡(503)이 잦아서, 막히면 다음 모델로 자동 전환
const GEMINI_FALLBACK = ['gemini-3.6-flash', 'gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
const RETRYABLE = new Set([404, 429, 500, 503]);

async function geminiOnce(model, messages) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({ contents: toGemini(messages), generationConfig: { maxOutputTokens: 4096 } }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) return { status: r.status, error: data.error && (data.error.status || 'error'), message: data.error && data.error.message, model };
  const parts = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
  return { text: parts.filter(p => p.text && !p.thought).map(p => p.text).join(''), model };
}

async function callGemini(messages) {
  const models = [...new Set([process.env.GEMINI_MODEL, ...GEMINI_FALLBACK].filter(Boolean))];
  let last;
  for (const model of models) {
    last = await geminiOnce(model, messages);
    if (!last.status) return last;
    if (!RETRYABLE.has(last.status)) return last; // 키 오류 등은 바로 반환
  }
  return last;
}

async function callAnthropic(messages) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5', max_tokens: 2000, messages }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) return { status: r.status, error: data.error && data.error.type, message: data.error && data.error.message };
  return { text: (data.content || []).filter(c => c.type === 'text').map(c => c.text).join('') };
}

module.exports = async function handler(req, res) {
  const p = provider();

  // 프론트엔드가 AI 사용 가능 여부를 확인하는 용도
  if (req.method === 'GET') return res.status(p ? 200 : 503).json({ ok: !!p, provider: p });
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'method_not_allowed' });
  }
  if (!p) return res.status(503).json({ error: 'ai_not_configured' });

  const body = req.body || {};
  const messages = Array.isArray(body.messages) ? body.messages : null;
  if (!messages || !messages.length || messages.length > MAX_MESSAGES) return res.status(400).json({ error: 'invalid_messages' });
  if (JSON.stringify(messages).length > MAX_BODY) return res.status(413).json({ error: 'too_large' });

  // role/content 형식만 허용
  const clean = messages
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && m.content)
    .map(m => ({ role: m.role, content: m.content }));
  if (!clean.length || clean[0].role !== 'user' || clean[clean.length - 1].role !== 'user') {
    return res.status(400).json({ error: 'invalid_order' });
  }

  try {
    const out = p === 'gemini' ? await callGemini(clean) : await callAnthropic(clean);
    if (out.status === 429) return res.status(429).json({ error: 'rate_limited', provider: p, model: out.model, message: out.message });
    if (out.status) return res.status(502).json({ error: 'upstream_error', provider: p, model: out.model, detail: out.error, message: out.message });
    return res.status(200).json({ text: out.text, model: out.model });
  } catch (e) {
    return res.status(502).json({ error: 'upstream_unreachable', provider: p });
  }
};
