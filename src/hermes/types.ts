export interface HermesMessage {
  id: string;
  from: string;
  to: string;
  type: 'directive' | 'response' | 'broadcast' | 'log' | 'event';
  payload: string;
  timestamp: string;
  metadata?: Record<string, string>;
}

export interface HermesRoute {
  sourceAgentId: string;
  targetAgentId: string;
  label: string;
  active: boolean;
  latency: number;
}

export interface AgentDirective {
  agentId: string;
  prompt: string;
  temperature: number;
  maxTokens: number;
  systemPrompt: string;
}

export interface AgentResponse {
  agentId: string;
  content: string;
  model: string;
  latency: number;
  tokensUsed: number;
}

export type ApiProvider = 'gemini' | 'kimi';

export interface HermesPulse {
  agentId: string;
  status: 'idle' | 'running' | 'paused' | 'failed' | 'success';
  health: number;
  cpu: number;
  timestamp: string;
}
