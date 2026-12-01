// Vercel Serverless Function: 브라우저 → /api/ai → Claude API
// 환경변수: ANTHROPIC_API_KEY (필수), ANTHROPIC_MODEL (선택)
// API 키는 서버에만 두고 브라우저에는 절대 노출하지 않는다.

const MAX_BODY = 6 * 1024 * 1024; // 이미지 포함 최대 6MB
const MAX_MESSAGES = 30;

module.exports = async function handler(req, res) {
  const key = process.env.ANTHROPIC_API_KEY;

  // 프론트엔드가 AI 사용 가능 여부를 확인하는 용도
  if (req.method === 'GET') {
    return res.status(key ? 200 : 503).json({ ok: !!key });
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'method_not_allowed' });
  }
  if (!key) return res.status(503).json({ error: 'ai_not_configured' });

  const body = req.body || {};
  const messages = Array.isArray(body.messages) ? body.messages : null;
  if (!messages || !messages.length || messages.length > MAX_MESSAGES) {
    return res.status(400).json({ error: 'invalid_messages' });
  }
  if (JSON.stringify(messages).length > MAX_BODY) {
    return res.status(413).json({ error: 'too_large' });
  }
  // role/content 형식만 허용
  const clean = messages
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && m.content)
    .map(m => ({ role: m.role, content: m.content }));
  if (!clean.length || clean[0].role !== 'user' || clean[clean.length - 1].role !== 'user') {
    return res.status(400).json({ error: 'invalid_order' });
  }

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
        max_tokens: 2000,
        messages: clean,
      }),
    });
    if (r.status === 429) return res.status(429).json({ error: 'rate_limited' });
    const data = await r.json();
    if (!r.ok) return res.status(502).json({ error: 'upstream_error', detail: data && data.error && data.error.type });
    const text = (data.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
    return res.status(200).json({ text });
  } catch (e) {
    return res.status(502).json({ error: 'upstream_unreachable' });
  }
};
