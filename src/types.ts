/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type TabId = 'builds' | 'issues' | 'active' | 'done' | 'org' | 'dashboard' | 'costs' | 'graph';
export type WorkspaceId = 'mission' | 'paperclip' | 'mastermind';

export interface Agent {
  id: string;
  name: string;
  avatar: string;
  color: string;
  bgColor: string;
  borderColor: string;
  status: 'idle' | 'running' | 'paused' | 'failed' | 'success';
  health: number; // 0 to 100
  role: string;
  tasksCount: number;
  cpu: number; // percentage
  memory: string; // e.g. "124 MB"
  tokensSpend: number;
  cost: number; // in USD
  model: string;
  systemPrompt: string;
  statusMessage?: string;
  version?: string;
}

export interface Connection {
  from: string; // agentId
  to: string; // agentId
  label?: string;
}

export interface BuildLog {
  id: string;
  agentId: string;
  agentName: string;
  status: 'success' | 'building' | 'failed';
  version: string;
  timestamp: string;
  trigger: string;
  commit: string;
  duration: string;
  logs: string[];
}

export interface Issue {
  id: string;
  title: string;
  agentId: string;
  status: 'open' | 'in_progress' | 'resolved';
  priority: 'low' | 'medium' | 'high' | 'critical';
  project: string;
  createdAt: string;
}

export interface ActiveLoop {
  id: string;
  agentId: string;
  taskName: string;
  progress: number; // 0 - 100
  steps: {
    title: string;
    status: 'completed' | 'running' | 'pending';
    time?: string;
  }[];
}
