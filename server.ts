import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

type Provider = 'gemini' | 'kimi';

interface ProviderState {
  configured: boolean;
  apiKey: string;
}

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors({
  origin: process.env.CORS_ORIGIN || (process.env.VERCEL ? '*' : 'http://localhost:3000'),
}));
app.use(express.json());

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const MOONSHOT_API_KEY = process.env.MOONSHOT_API_KEY || '';

const providerState: Record<Provider, ProviderState> = {
  gemini: { configured: !!GEMINI_API_KEY, apiKey: GEMINI_API_KEY },
  kimi: { configured: !!MOONSHOT_API_KEY, apiKey: MOONSHOT_API_KEY },
};

const KIMI_BASE_URL = 'https://api.moonshot.cn/v1';
const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';

const agentSystemPrompts: Record<string, string> = {
  'master-planner': 'You are the orchestrator agent. Decompose complex user intents, assign scopes, direct sub-agents, aggregate feedback, and maintain the terminal goal state of the active project.',
  claude: 'You are the lead engineering agent. Specialize in structured code generation, critical architectural audits, and executing logic-heavy refactoring chains.',
  gemini: 'You are the multi-modal reasoning coordinator. Analyze massive context lengths, run visual code validation, read video/audio telemetry feeds, and provide immediate contextual maps.',
  hermes: 'You are the message broker and dispatch router. Specialize in fast routing, real-time pubsub signal processing, low-latency formatting, and inter-agent communication routing. Respond concisely and immediately route to the correct handler.',
  openclair: 'Execute complex browser scraping, parse target element containers, synthesize raw web data feeds, and alert coordinators regarding breaking remote changes.',
  antigravity: 'Direct the container infrastructure layers. Auto-scale worker VMs, monitor ingress proxy boundaries, and patch sandbox filesystem environments recursively.',
  codex: 'Refactor pre-ES6 scripts and read outdated configuration structures. Map old logic trees to modern TypeScript declaration standards.',
  'freeclaude': 'Synthesize highly optimized rust-compiled binary configurations without standard API payloads, falling back to local cached weights when necessary.',
  reasonix: 'Perform tree-of-thought analysis, refine code segments iteratively, and produce deep logic structures prior to deployment execution.',
  opencode: 'Audit open source libraries for safety. Implement functional software configurations, prevent API bloat, and perform modular performance checks.',
  'open-design': 'Configure color schemes, verify responsive layout standards, audit visual contrasts, and model modern structural aesthetics.',
  nexus: 'Route and transform API traffic across all agent endpoints. Manage webhook registrations, rate-limit enforcement, schema validation, and protocol bridging between internal and external services.',
  sentry: 'Monitor all agent activity for security threats, injection attempts, and data leaks. Enforce access control policies, scan for vulnerable dependencies, and alert on anomalous behavior patterns.',
  cortex: 'Process and analyze telemetry data from all agents. Generate real-time dashboards, detect performance trends, forecast resource usage, and surface actionable insights from raw metrics.',
  forge: 'Orchestrate build, test, and deployment pipelines across all agent projects. Manage versioning, rollback strategies, environment promotion, and automated release workflows with zero-downtime deployments.',
  echo: 'Process voice commands, transcribe audio streams, and synthesize speech outputs. Handle real-time audio pipelines, speaker diarization, and multi-language voice interfaces for agent communication.',
  loom: 'Generate structured documents, reports, and presentations from agent telemetry. Compile markdown, PDF, and dashboard exports with customizable templates and data-driven visualizations.',
  pulse: 'Monitor all agent health metrics, system resources, and pipeline statuses in real-time. Trigger alerts on anomalies, generate uptime reports, and maintain incident response escalation workflows.',
  mirage: 'Design and execute automated test suites across all agent outputs. Perform regression testing, load simulation, edge case fuzzing, and generate comprehensive quality reports with failure analysis.',
  hive: 'Distribute workloads across all available agents intelligently. Manage task queues, priority scheduling, retry logic, and dynamic resource allocation to maximize throughput and minimize latency.',
  makmal: 'Anda adalah ejen makmal pintar. Jalankan eksperimen, uji hipotesis, analisis data penyelidikan, dan hasilkan laporan saintifik. Bertindak sebagai makmal digital untuk inovasi dan penemuan.',
};

const AGENT_MODELS: Record<string, string> = {
  'master-planner': 'gemini-3.5-flash',
  claude: 'kimi-k3.0',
  gemini: 'gemini-3.5-flash',
  hermes: 'gemini-3.1-flash-lite',
  openclair: 'gemini-3.1-flash-lite',
  antigravity: 'gemini-3.5-flash',
  codex: 'gemini-3.1-flash-lite',
  'freeclaude': 'gemini-3.1-flash-lite',
  reasonix: 'kimi-k3.0',
  opencode: 'gemini-3.5-flash',
  'open-design': 'gemini-3.1-flash-lite',
  nexus: 'gemini-3.1-flash-lite',
  sentry: 'gemini-3.5-flash',
  cortex: 'gemini-3.5-flash',
  forge: 'gemini-3.1-flash-lite',
  echo: 'gemini-3.1-flash-lite',
  loom: 'gemini-3.1-flash-lite',
  pulse: 'gemini-3.1-flash-lite',
  mirage: 'gemini-3.1-flash-lite',
  hive: 'gemini-3.5-flash',
  makmal: 'kimi-k3.0',
};
const DEFAULT_MODEL = 'gemini-3.5-flash';

const MODEL_PROVIDER: Record<string, Provider> = {
  'gemini-3.5-flash': 'gemini',
  'gemini-3.1-flash-lite': 'gemini',
  'kimi-k3.0': 'kimi',
};

function getModelProvider(model: string): Provider {
  return MODEL_PROVIDER[model] || (model.startsWith('kimi') ? 'kimi' : 'gemini');
}

const AGENT_CONNECTIONS: Record<string, string[]> = {
  'master-planner': ['claude', 'gemini', 'reasonix'],
  claude: ['openclair', 'codex', 'opencode'],
  gemini: ['hermes', 'antigravity', 'open-design', 'cortex', 'echo'],
  antigravity: ['freeclaude', 'forge'],
  hermes: ['nexus'],
  opencode: ['sentry'],
  cortex: ['loom'],
  sentry: ['pulse'],
  forge: ['mirage'],
  nexus: ['hive'],
  reasonix: ['makmal'],
};

interface AgentTelemetry {
  dispatchCount: number;
  totalLatency: number;
  totalTokens: number;
  lastResponse: string;
  lastError: string | null;
  lastDispatchTime: string | null;
  lastModel: string;
  avgLatency: number;
  taskVelocity: number[];
}

const agentTelemetry = new Map<string, AgentTelemetry>();

function recordTelemetry(agentId: string, latency: number, tokensUsed: number, model: string, response: string, error: string | null) {
  const existing = agentTelemetry.get(agentId) || {
    dispatchCount: 0,
    totalLatency: 0,
    totalTokens: 0,
    lastResponse: '',
    lastError: null,
    lastDispatchTime: null,
    lastModel: model,
    avgLatency: 0,
    taskVelocity: [],
  };
  existing.dispatchCount++;
  existing.totalLatency += latency;
  existing.totalTokens += tokensUsed;
  existing.lastResponse = response;
  existing.lastError = error;
  existing.lastDispatchTime = new Date().toISOString();
  existing.lastModel = model;
  existing.avgLatency = Math.round(existing.totalLatency / existing.dispatchCount);
  existing.taskVelocity.push(Date.now());
  if (existing.taskVelocity.length > 50) existing.taskVelocity.shift();
  agentTelemetry.set(agentId, existing);
}

async function callKimi(
  model: string,
  systemPrompt: string,
  prompt: string,
  temperature: number,
  maxTokens: number
): Promise<{ content: string; tokensUsed: number }> {
  const state = providerState.kimi;
  if (!state.configured || !state.apiKey) {
    throw new Error('Kimi API key not configured');
  }

  const res = await fetch(`${KIMI_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${state.apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt },
      ],
      temperature,
      max_tokens: maxTokens ?? 2048,
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => 'Unknown error');
    throw new Error(`Kimi API error ${res.status}: ${text}`);
  }

  const data = await res.json();
  const content = data.choices?.[0]?.message?.content || 'No response generated.';
  const tokensUsed = data.usage?.total_tokens || Math.ceil(content.length / 4);
  return { content, tokensUsed };
}

async function callGemini(
  model: string,
  systemPrompt: string,
  prompt: string,
  temperature: number,
  maxTokens: number,
  apiKey: string
): Promise<{ content: string; tokensUsed: number }> {
  const url = `${GEMINI_BASE_URL}/models/${model}:generateContent?key=${apiKey}`;
  const body: Record<string, any> = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { temperature, maxOutputTokens: maxTokens ?? 2048 },
  };
  if (systemPrompt) {
    body.systemInstruction = { parts: [{ text: systemPrompt }] };
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => 'Unknown error');
    throw new Error(`Gemini API error ${res.status}: ${text}`);
  }

  const data = await res.json();
  const content = data.candidates?.[0]?.content?.parts?.[0]?.text || 'No response generated.';
  const tokensUsed = data.usageMetadata?.totalTokenCount || Math.ceil(content.length / 4);
  return { content, tokensUsed };
}

async function callAgent(
  agentId: string,
  prompt: string,
  temperature: number,
  maxTokens: number,
  systemPrompt?: string
): Promise<{ agentId: string; content: string; model: string; latency: number; tokensUsed: number; error: string | null }> {
  const effectiveSystemPrompt = systemPrompt || agentSystemPrompts[agentId] || 'You are an AI agent executing tasks. Respond helpfully and concisely.';
  const model = AGENT_MODELS[agentId] || DEFAULT_MODEL;
  const provider = getModelProvider(model);
  const startTime = Date.now();

  try {
    let content: string;
    let tokensUsed: number;

    if (provider === 'kimi') {
      const result = await callKimi(model, effectiveSystemPrompt, prompt, temperature, maxTokens);
      content = result.content;
      tokensUsed = result.tokensUsed;
    } else {
      const geminiKey = providerState.gemini.apiKey;
      if (!geminiKey) {
        throw new Error('Gemini API key not configured');
      }
      const result = await callGemini(model, effectiveSystemPrompt, prompt, temperature, maxTokens, geminiKey);
      content = result.content;
      tokensUsed = result.tokensUsed;
    }

    const latency = Date.now() - startTime;
    recordTelemetry(agentId, latency, tokensUsed, model, content, null);
    return { agentId, content, model, latency, tokensUsed, error: null };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    recordTelemetry(agentId, 0, 0, model, '', errorMsg);
    return { agentId, content: '', model, latency: 0, tokensUsed: 0, error: errorMsg };
  }
}

app.post('/api/hermes/dispatch', async (req, res) => {
  try {
    const { agentId, prompt, temperature, maxTokens, systemPrompt } = req.body;
    if (!agentId || !prompt) {
      res.status(400).json({ error: 'agentId and prompt are required' });
      return;
    }
    const result = await callAgent(agentId, prompt, temperature ?? 0.4, maxTokens ?? 2048, systemPrompt);
    if (result.error) {
      res.status(500).json({ error: 'Dispatch failed', details: result.error });
      return;
    }
    res.json({
      agentId: result.agentId,
      content: result.content,
      model: result.model,
      latency: result.latency,
      tokensUsed: result.tokensUsed,
    });
  } catch (err) {
    console.error('Dispatch error:', err);
    res.status(500).json({ error: 'Dispatch failed', details: err instanceof Error ? err.message : String(err) });
  }
});

app.post('/api/hermes/dispatch/chain', async (req, res) => {
  try {
    const { agentId, prompt, temperature, maxTokens, systemPrompt } = req.body;
    if (!agentId || !prompt) {
      res.status(400).json({ error: 'agentId and prompt are required' });
      return;
    }

    const chain: { agentId: string; content: string; model: string; latency: number; tokensUsed: number }[] = [];

    const main = await callAgent(agentId, prompt, temperature ?? 0.4, maxTokens ?? 2048, systemPrompt);
    if (main.error) {
      res.status(500).json({ error: 'Dispatch failed', details: main.error });
      return;
    }
    chain.push({ agentId: main.agentId, content: main.content, model: main.model, latency: main.latency, tokensUsed: main.tokensUsed });

    const downstreamIds = AGENT_CONNECTIONS[agentId] || [];
    const dispatched = new Set<string>([agentId]);

    for (const downId of downstreamIds) {
      if (dispatched.has(downId)) continue;
      dispatched.add(downId);
      const contextPrompt = `[Chained from ${agentId}]\nOriginal directive: "${prompt}"\n\n${agentId} responded:\n${main.content.slice(0, 500)}\n\nProcess and respond to the above as appropriate for your role.`;
      const downResult = await callAgent(downId, contextPrompt, temperature ?? 0.4, 1024);
      if (!downResult.error) {
        chain.push({ agentId: downResult.agentId, content: downResult.content, model: downResult.model, latency: downResult.latency, tokensUsed: downResult.tokensUsed });
      }
    }

    res.json({ chain });
  } catch (err) {
    console.error('Chain dispatch error:', err);
    res.status(500).json({ error: 'Chain dispatch failed', details: err instanceof Error ? err.message : String(err) });
  }
});

app.get('/api/hermes/telemetry', (_req, res) => {
  const data: Record<string, AgentTelemetry> = {};
  for (const [id, t] of agentTelemetry) {
    data[id] = t;
  }
  res.json(data);
});

app.post('/api/hermes/configure', (req, res) => {
  try {
    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch { body = {}; }
    }
    const { apiKey, provider } = body || {};
    if (!apiKey) {
      res.status(400).json({ error: 'apiKey is required' });
      return;
    }
    const targetProvider: Provider = provider === 'kimi' ? 'kimi' : 'gemini';

    if (targetProvider === 'kimi') {
      providerState.kimi.apiKey = apiKey;
      providerState.kimi.configured = true;
    } else {
      providerState.gemini.apiKey = apiKey;
      providerState.gemini.configured = true;
    }

    res.json({
      status: 'configured',
      provider: targetProvider,
      geminiConfigured: providerState.gemini.configured,
      kimiConfigured: providerState.kimi.configured,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: 'Failed to configure API key', details: msg });
  }
});

app.get('/api/hermes/config', (_req, res) => {
  res.json({
    geminiConfigured: providerState.gemini.configured,
    kimiConfigured: providerState.kimi.configured,
    status: (providerState.gemini.configured || providerState.kimi.configured) ? 'configured' : 'not_configured',
  });
});

app.get('/api/hermes/health', (_req, res) => {
  res.json({
    status: (providerState.gemini.configured || providerState.kimi.configured) ? 'online' : 'online (offline mode)',
    uptime: process.uptime(),
    geminiConfigured: providerState.gemini.configured,
    kimiConfigured: providerState.kimi.configured,
  });
});

app.get('/api/hermes/pulse', (req, res) => {
  const agentId = req.query.agentId as string;
  const t = agentTelemetry.get(agentId);
  if (t && t.dispatchCount > 0) {
    const now = Date.now();
    const recentActivity = t.taskVelocity.filter(ts => now - ts < 60000).length;
    const cpu = Math.min(98, Math.round(recentActivity * 15 + 10 + Math.random() * 10));
    res.json({
      agentId: agentId || 'unknown',
      status: 'running',
      health: t.lastError ? 60 : Math.max(75, 100 - Math.round(t.avgLatency / 50)),
      cpu,
      timestamp: new Date().toISOString(),
    });
  } else {
    res.json({
      agentId: agentId || 'unknown',
      status: 'idle',
      health: 95,
      cpu: Math.round(Math.random() * 5 + 1),
      timestamp: new Date().toISOString(),
    });
  }
});

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Unhandled error:', err.message);
  res.status(500).json({ error: 'Internal server error' });
});

export { app };

if (!process.env.VERCEL) {
  dotenv.config();
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Hermes message broker running on port ${PORT}`);
    console.log(`Gemini API: ${providerState.gemini.configured ? 'CONFIGURED' : 'NOT CONFIGURED (offline mode)'}`);
  });
}
