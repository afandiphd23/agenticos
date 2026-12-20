import type { AgentResponse, AgentDirective, HermesMessage, HermesPulse, ApiProvider } from './types';
import { INITIAL_AGENTS } from '../data/mockData';

/**
 * Hermes client — mod AI percuma (tanpa kunci API).
 *
 * Susunan percubaan untuk setiap arahan ejen:
 *  1. Server Hermes (/api/hermes) jika boleh dicapai — laluan kunci
 *     Gemini/Kimi kekal berfungsi bila server + kunci disediakan kemudian.
 *  2. AI percuma Pollinations terus dari pelayar (tiada kunci diperlukan).
 *     Perkhidmatan percuma ini ada had kadar (rate limit) dan kadangkala
 *     balas 503/429, jadi kita cuba semula sehingga 3 kali dengan backoff.
 *  3. Jika AI percuma tetap gagal, balas jawapan simulasi tempatan yang
 *     DILABEL JELAS sebagai simulasi — tidak sekali-kali menyamar sebagai
 *     jawapan AI sebenar, supaya UI tidak rosak.
 */

const API_BASE = import.meta.env.VITE_HERMES_API_URL || '/api/hermes';
const FREE_AI_BASE = 'https://text.pollinations.ai';
const FREE_AI_MODEL = 'openai-fast';
const SERVER_TIMEOUT_MS = 2500;
const FREE_AI_TIMEOUT_MS = 45000;
const startedAt = Date.now();

// Persona ejen — disalin dari server.ts (agentSystemPrompts) supaya mod
// percuma di pelayar berkelakuan sama seperti laluan server.
const AGENT_PERSONAS: Record<string, string> = {
  'master-planner': 'You are the orchestrator agent. Decompose complex user intents, assign scopes, direct sub-agents, aggregate feedback, and maintain the terminal goal state of the active project.',
  claude: 'You are the lead engineering agent. Specialize in structured code generation, critical architectural audits, and executing logic-heavy refactoring chains.',
  gemini: 'You are the multi-modal reasoning coordinator. Analyze massive context lengths, run visual code validation, read video/audio telemetry feeds, and provide immediate contextual maps.',
  hermes: 'You are the message broker and dispatch router. Specialize in fast routing, real-time pubsub signal processing, low-latency formatting, and inter-agent communication routing. Respond concisely and immediately route to the correct handler.',
  openclair: 'Execute complex browser scraping, parse target element containers, synthesize raw web data feeds, and alert coordinators regarding breaking remote changes.',
  antigravity: 'Direct the container infrastructure layers. Auto-scale worker VMs, monitor ingress proxy boundaries, and patch sandbox filesystem environments recursively.',
  codex: 'Refactor pre-ES6 scripts and read outdated configuration structures. Map old logic trees to modern TypeScript declaration standards.',
  freeclaude: 'Synthesize highly optimized rust-compiled binary configurations without standard API payloads, falling back to local cached weights when necessary.',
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

// Sambungan rantaian ejen — sama seperti AGENT_CONNECTIONS dalam server.ts.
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

interface LocalTelemetry {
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

const localTelemetry = new Map<string, LocalTelemetry>();
const localMessages: HermesMessage[] = [];

function agentInfo(agentId: string) {
  return INITIAL_AGENTS.find(a => a.id === agentId);
}

function recordLocal(agentId: string, latency: number, tokensUsed: number, model: string, response: string, error: string | null) {
  const t = localTelemetry.get(agentId) || {
    dispatchCount: 0, totalLatency: 0, totalTokens: 0, lastResponse: '',
    lastError: null, lastDispatchTime: null, lastModel: model, avgLatency: 0, taskVelocity: [],
  };
  t.dispatchCount++;
  t.totalLatency += latency;
  t.totalTokens += tokensUsed;
  t.lastResponse = response;
  t.lastError = error;
  t.lastDispatchTime = new Date().toISOString();
  t.lastModel = model;
  t.avgLatency = Math.round(t.totalLatency / t.dispatchCount);
  t.taskVelocity.push(Date.now());
  if (t.taskVelocity.length > 50) t.taskVelocity.shift();
  localTelemetry.set(agentId, t);
}

function pushMessage(from: string, to: string, type: HermesMessage['type'], payload: string) {
  localMessages.push({
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    from, to, type, payload, timestamp: new Date().toISOString(),
  });
  if (localMessages.length > 200) localMessages.splice(0, localMessages.length - 200);
}

async function fetchWithTimeout(url: string, options: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** Cuba server Hermes dahulu; pulangkan null jika tidak boleh dicapai/gagal. */
async function tryServer<T>(path: string, options?: RequestInit): Promise<T | null> {
  try {
    const res = await fetchWithTimeout(`${API_BASE}${path}`, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    }, SERVER_TIMEOUT_MS);
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    return (data ?? null) as T | null;
  } catch {
    return null;
  }
}

const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

function buildFreePrompt(directive: AgentDirective): string {
  const info = agentInfo(directive.agentId);
  const persona = directive.systemPrompt || AGENT_PERSONAS[directive.agentId] || info?.systemPrompt
    || 'You are an AI agent executing tasks. Respond helpfully and concisely.';
  const identity = info ? `You are ${info.name}, ${info.role}, one of the agents in Agentic OS.` : '';
  const prompt = [
    identity,
    persona,
    'Reply in the same language as the user instruction (Bahasa Melayu Malaysia if the instruction is in Malay). Be concise and practical. Do not claim you executed code, browsed the web, or changed files — you can only reason and advise.',
    '',
    `User instruction: ${directive.prompt}`,
  ].filter(Boolean).join('\n');
  // URL GET ada had panjang — potong dengan selamat.
  return prompt.slice(0, 1800);
}

/** Panggil AI percuma Pollinations; cuba semula sehingga 3 kali pada 503/429. */
async function callFreeAi(directive: AgentDirective): Promise<string> {
  // openai-fast ialah satu-satunya model percuma Classic API masa ini;
  // cuba semula pada 400/402/429/503 (alias/had kadar, disahkan berlaku).
  const models = [FREE_AI_MODEL, FREE_AI_MODEL, FREE_AI_MODEL];
  let lastError = 'AI percuma tidak dapat dicapai';
  for (let attempt = 1; attempt <= 3; attempt++) {
    const url = `${FREE_AI_BASE}/${encodeURIComponent(buildFreePrompt(directive))}?model=${models[attempt - 1]}`;
    try {
      const res = await fetchWithTimeout(url, { headers: { Accept: 'text/plain' } }, FREE_AI_TIMEOUT_MS);
      const text = (await res.text().catch(() => '')).trim();
      if (res.ok && text) {
        // Respons ralat JSON (cth. had kadar) mesti dikira gagal, bukan jawapan.
        if (text.startsWith('{')) {
          try {
            const parsed = JSON.parse(text);
            if (parsed && (parsed.error || parsed.message) && !parsed.content) {
              throw new Error(String(parsed.error?.message || parsed.error || parsed.message));
            }
          } catch (e) {
            if (e instanceof SyntaxError) return text;
            throw e;
          }
        }
        if (/classic api at its limit|free limit reached|rate.?limit|too many requests/i.test(text)) {
          throw new Error(text.slice(0, 160));
        }
        return text;
      }
      lastError = `AI percuma balas ${res.status}${text ? `: ${text.slice(0, 160)}` : ''}`;
      if (![400, 402, 429, 503].includes(res.status)) break;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
    if (attempt < 3) await sleep(attempt * 2500);
  }
  throw new Error(lastError);
}

function simulatedFallback(directive: AgentDirective, reason: string): AgentResponse {
  const info = agentInfo(directive.agentId);
  const name = info?.name || directive.agentId;
  const role = info?.role || 'ejen Agentic OS';
  const content = [
    `[Mod simulasi — AI percuma tidak dapat dicapai buat masa ini]`,
    ``,
    `${name} (${role}) menerima arahan: "${directive.prompt.slice(0, 300)}"`,
    ``,
    `Perkhidmatan AI percuma (Pollinations) sedang mencapai had kadar atau tidak dapat dihubungi, jadi jawapan ini ialah pengesahan simulasi tempatan, BUKAN jawapan AI sebenar. Sila cuba semula sebentar lagi — ejen akan jawab dengan AI percuma sebaik perkhidmatan pulih.`,
    ``,
    `Butiran teknikal: ${reason.slice(0, 200)}`,
  ].join('\n');
  return { agentId: directive.agentId, content, model: 'simulasi-tempatan', latency: 0, tokensUsed: 0 };
}

async function dispatchFreeOrSimulated(directive: AgentDirective): Promise<AgentResponse> {
  const start = Date.now();
  pushMessage('user', directive.agentId, 'directive', directive.prompt);
  try {
    const content = await callFreeAi(directive);
    const latency = Date.now() - start;
    const tokensUsed = Math.ceil(content.length / 4);
    const model = `pollinations/${FREE_AI_MODEL} (percuma)`;
    recordLocal(directive.agentId, latency, tokensUsed, model, content, null);
    pushMessage(directive.agentId, 'user', 'response', content);
    return { agentId: directive.agentId, content, model, latency, tokensUsed };
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    const fallback = simulatedFallback(directive, reason);
    fallback.latency = Date.now() - start;
    recordLocal(directive.agentId, fallback.latency, 0, fallback.model, fallback.content, reason);
    pushMessage(directive.agentId, 'user', 'response', fallback.content);
    return fallback;
  }
}

export const hermesClient = {
  dispatch: async (directive: AgentDirective): Promise<AgentResponse> => {
    const server = await tryServer<AgentResponse>('/dispatch', {
      method: 'POST',
      body: JSON.stringify(directive),
    });
    if (server && server.content) {
      recordLocal(server.agentId || directive.agentId, server.latency || 0, server.tokensUsed || 0, server.model || 'hermes-server', server.content, null);
      return server;
    }
    return dispatchFreeOrSimulated(directive);
  },

  dispatchChain: async (directive: AgentDirective): Promise<{ chain: AgentResponse[] }> => {
    const server = await tryServer<{ chain: AgentResponse[] }>('/dispatch/chain', {
      method: 'POST',
      body: JSON.stringify(directive),
    });
    if (server && Array.isArray(server.chain) && server.chain.length > 0) return server;

    const main = await dispatchFreeOrSimulated(directive);
    const chain: AgentResponse[] = [main];
    // Jika ejen utama pun jatuh ke simulasi, jangan bakar had kadar untuk rantaian.
    if (main.model === 'simulasi-tempatan') return { chain };

    for (const downId of AGENT_CONNECTIONS[directive.agentId] || []) {
      const contextPrompt = `[Rantaian dari ${directive.agentId}]\nArahan asal: "${directive.prompt}"\n\n${directive.agentId} menjawab:\n${main.content.slice(0, 500)}\n\nProses dan jawab mengikut peranan anda.`;
      const down = await dispatchFreeOrSimulated({
        agentId: downId,
        prompt: contextPrompt,
        temperature: directive.temperature,
        maxTokens: 1024,
        systemPrompt: AGENT_PERSONAS[downId] || '',
      });
      chain.push(down);
    }
    return { chain };
  },

  getMessages: async (agentId: string): Promise<HermesMessage[]> => {
    const server = await tryServer<HermesMessage[]>(`/messages?agentId=${encodeURIComponent(agentId)}`);
    if (server && Array.isArray(server) && server.length > 0) return server;
    return localMessages.filter(m => m.from === agentId || m.to === agentId);
  },

  getPulse: async (agentId: string): Promise<HermesPulse> => {
    const info = agentInfo(agentId);
    const t = localTelemetry.get(agentId);
    const recent = t ? t.taskVelocity.filter(ts => Date.now() - ts < 60000).length : 0;
    return {
      agentId,
      status: recent > 0 ? 'running' : (info?.status || 'idle'),
      health: t?.lastError ? 70 : (info?.health ?? 95),
      cpu: recent > 0 ? Math.min(98, 15 + recent * 15) : (info?.cpu ?? 2),
      timestamp: new Date().toISOString(),
    };
  },

  getTelemetry: async (): Promise<Record<string, any>> => {
    const data: Record<string, any> = {};
    for (const [id, t] of localTelemetry) data[id] = { ...t };
    return data;
  },

  health: async (): Promise<{ status: string; uptime: number }> => {
    const server = await tryServer<{ status: string; uptime: number }>('/health');
    if (server && server.status) return server;
    return { status: 'free-ai', uptime: Math.round((Date.now() - startedAt) / 1000) };
  },

  configure: async (apiKey: string, provider?: ApiProvider): Promise<{ status: string; geminiConfigured: boolean; kimiConfigured: boolean; provider: string }> => {
    // Laluan kunci kekal: hanya server Hermes boleh simpan kunci dengan selamat.
    // Kunci TIDAK disimpan dalam pelayar.
    const server = await tryServer<{ status: string; geminiConfigured: boolean; kimiConfigured: boolean; provider: string }>('/configure', {
      method: 'POST',
      body: JSON.stringify({ apiKey, provider: provider || 'gemini' }),
    });
    if (server && server.status) return server;
    throw new Error('Server Hermes tidak dapat dicapai, jadi kunci tidak disimpan. Ejen kekal aktif dengan AI percuma (Pollinations) tanpa kunci. Hidupkan server Hermes dahulu jika mahu guna kunci Gemini/Kimi.');
  },

  getConfig: async (): Promise<{ geminiConfigured: boolean; kimiConfigured: boolean; status: string; provider: string }> => {
    const server = await tryServer<{ geminiConfigured: boolean; kimiConfigured: boolean; status: string }>('/config');
    if (server && (server.geminiConfigured || server.kimiConfigured)) {
      return { ...server, provider: server.geminiConfigured ? 'gemini' : 'kimi' };
    }
    // Tiada server/kunci — ejen aktif melalui AI percuma.
    return { geminiConfigured: false, kimiConfigured: false, status: 'free-ai', provider: 'pollinations-free' };
  },

  streamDispatch: (
    directive: AgentDirective,
    onChunk: (text: string) => void,
    onDone: (full: AgentResponse) => void,
    onError: (err: Error) => void,
  ): AbortController => {
    const controller = new AbortController();

    (async () => {
      try {
        // 1) Cuba strim server Hermes dahulu (timeout pendek untuk header).
        let serverOk = false;
        try {
          const res = await fetchWithTimeout(`${API_BASE}/dispatch/stream`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...directive, stream: true }),
          }, SERVER_TIMEOUT_MS);
          if (res.ok && res.body) {
            serverOk = true;
            const reader = res.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';
            while (!controller.signal.aborted) {
              const { done, value } = await reader.read();
              if (done) break;
              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split('\n');
              buffer = lines.pop() || '';
              for (const line of lines) {
                if (line.startsWith('data: ')) {
                  const data = line.slice(6);
                  if (data === '[DONE]') continue;
                  try {
                    const parsed = JSON.parse(data);
                    if (parsed.chunk) onChunk(parsed.chunk);
                    if (parsed.full) onDone(parsed.full);
                  } catch {
                    onChunk(data);
                  }
                }
              }
            }
          }
        } catch {
          serverOk = false;
        }
        if (serverOk || controller.signal.aborted) return;

        // 2) AI percuma: dapatkan jawapan penuh, kemudian strim perkataan demi perkataan.
        const full = await dispatchFreeOrSimulated(directive);
        const words = full.content.split(/(\s+)/);
        for (const word of words) {
          if (controller.signal.aborted) return;
          onChunk(word);
          await sleep(12);
        }
        if (!controller.signal.aborted) onDone(full);
      } catch (err) {
        if (!controller.signal.aborted) {
          onError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    })();

    return controller;
  },
};
