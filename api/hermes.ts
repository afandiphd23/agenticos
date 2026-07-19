import type { VercelRequest, VercelResponse } from '@vercel/node';

const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';

let geminiConfigured = !!(process.env.GEMINI_API_KEY);
let geminiApiKey = process.env.GEMINI_API_KEY || '';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');

  try {
    const path = req.url?.split('?')[0] || '';

    // POST /api/hermes/configure
    if (req.method === 'POST' && path === '/api/hermes/configure') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      const { apiKey } = body;
      if (!apiKey) {
        return res.status(400).json({ error: 'apiKey is required' });
      }
      geminiApiKey = apiKey;
      geminiConfigured = true;
      return res.json({
        status: 'configured',
        provider: 'gemini',
        geminiConfigured: true,
        kimiConfigured: false,
      });
    }

    // GET /api/hermes/config
    if (req.method === 'GET' && path === '/api/hermes/config') {
      return res.json({
        geminiConfigured,
        kimiConfigured: false,
        status: geminiConfigured ? 'configured' : 'not_configured',
      });
    }

    // GET /api/hermes/health
    if (req.method === 'GET' && path === '/api/hermes/health') {
      return res.json({
        status: geminiConfigured ? 'online' : 'online (offline mode)',
        uptime: process.uptime(),
        geminiConfigured,
        kimiConfigured: false,
      });
    }

    // POST /api/hermes/dispatch
    if (req.method === 'POST' && path === '/api/hermes/dispatch') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      const { agentId, prompt, temperature, maxTokens, systemPrompt } = body;
      if (!agentId || !prompt) {
        return res.status(400).json({ error: 'agentId and prompt are required' });
      }
      if (!geminiApiKey) {
        return res.status(500).json({ error: 'Dispatch failed', details: 'Gemini API key not configured' });
      }

      const model = 'gemini-3.5-flash';
      const effectiveSystemPrompt = systemPrompt || `You are ${agentId}, an AI agent executing tasks. Respond helpfully and concisely.`;

      const apiBody: Record<string, any> = {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: temperature ?? 0.4, maxOutputTokens: maxTokens ?? 2048 },
      };
      if (effectiveSystemPrompt) {
        apiBody.systemInstruction = { parts: [{ text: effectiveSystemPrompt }] };
      }

      const start = Date.now();
      const apiRes = await fetch(`${GEMINI_BASE_URL}/models/${model}:generateContent?key=${geminiApiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(apiBody),
      });

      if (!apiRes.ok) {
        const text = await apiRes.text().catch(() => 'Unknown error');
        return res.status(500).json({ error: 'Gemini API error', details: text });
      }

      const data = await apiRes.json();
      const content = data.candidates?.[0]?.content?.parts?.[0]?.text || 'No response generated.';
      return res.json({
        agentId,
        content,
        model,
        latency: Date.now() - start,
        tokensUsed: data.usageMetadata?.totalTokenCount || Math.ceil(content.length / 4),
      });
    }

    // GET /api/hermes/telemetry
    if (req.method === 'GET' && path === '/api/hermes/telemetry') {
      return res.json({});
    }

    // 404
    return res.status(404).json({ error: 'Not found', path });
  } catch (err: any) {
    return res.status(500).json({ error: 'Internal server error', details: err.message || String(err) });
  }
}
