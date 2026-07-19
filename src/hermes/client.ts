import type { AgentResponse, AgentDirective, HermesMessage, HermesPulse, ApiProvider } from './types';

const API_BASE = import.meta.env.VITE_HERMES_API_URL || '/api/hermes';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const url = `${API_BASE}${path}`;
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => 'Unknown error');
    throw new Error(`Hermes API error ${res.status}: ${text}`);
  }
  return res.json();
}

export const hermesClient = {
  dispatch: (directive: AgentDirective): Promise<AgentResponse> =>
    request('/dispatch', {
      method: 'POST',
      body: JSON.stringify(directive),
    }),

  dispatchChain: (directive: AgentDirective): Promise<{ chain: AgentResponse[] }> =>
    request('/dispatch/chain', {
      method: 'POST',
      body: JSON.stringify(directive),
    }),

  getMessages: (agentId: string): Promise<HermesMessage[]> =>
    request(`/messages?agentId=${encodeURIComponent(agentId)}`),

  getPulse: (agentId: string): Promise<HermesPulse> =>
    request(`/pulse?agentId=${encodeURIComponent(agentId)}`),

  getTelemetry: (): Promise<Record<string, any>> =>
    request('/telemetry'),

  health: (): Promise<{ status: string; uptime: number }> =>
    request('/health'),

  configure: (apiKey: string, provider?: ApiProvider): Promise<{ status: string; geminiConfigured: boolean; kimiConfigured: boolean; provider: string }> =>
    request('/configure', {
      method: 'POST',
      body: JSON.stringify({ apiKey, provider: provider || 'gemini' }),
    }),

  getConfig: (): Promise<{ geminiConfigured: boolean; kimiConfigured: boolean; status: string }> =>
    request('/config'),

  streamDispatch: (
    directive: AgentDirective,
    onChunk: (text: string) => void,
    onDone: (full: AgentResponse) => void,
    onError: (err: Error) => void,
  ): AbortController => {
    const controller = new AbortController();

    (async () => {
      try {
        const res = await fetch(`${API_BASE}/dispatch/stream`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...directive, stream: true }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          const text = await res.text().catch(() => 'Unknown error');
          throw new Error(`Hermes stream error ${res.status}: ${text}`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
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
      } catch (err) {
        if (!controller.signal.aborted) {
          onError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    })();

    return controller;
  },
};
