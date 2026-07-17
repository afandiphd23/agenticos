export type JarvisIntent =
  | { type: 'wake' }
  | { type: 'status'; target?: string }
  | { type: 'dispatch'; agentId: string; message: string }
  | { type: 'navigate'; tab: string }
  | { type: 'stop' }
  | { type: 'list' }
  | { type: 'unknown'; raw: string };

const AGENT_ALIASES_EN: Record<string, string> = {
  'master planner': 'master-planner',
  claude: 'claude',
  gemini: 'gemini',
  hermes: 'hermes',
  'open clair': 'openclair',
  antigravity: 'antigravity',
  codex: 'codex',
  'free claude': 'freeclaude',
  reasonix: 'reasonix',
  'open code': 'opencode',
  'open design': 'open-design',
  nexus: 'nexus',
  sentry: 'sentry',
  cortex: 'cortex',
  forge: 'forge',
  echo: 'echo',
  loom: 'loom',
  pulse: 'pulse',
  mirage: 'mirage',
  hive: 'hive',
  makmal: 'makmal',
};

const AGENT_ALIASES_MS: Record<string, string> = {
  'perancang utama': 'master-planner',
  klod: 'claude',
  jemini: 'gemini',
  hermes: 'hermes',
  'udara terbuka': 'openclair',
  antigraviti: 'antigravity',
  kodeks: 'codex',
  'klod percuma': 'freeclaude',
  reasonix: 'reasonix',
  'kod terbuka': 'opencode',
  'reka bentuk terbuka': 'open-design',
  nexus: 'nexus',
  sentri: 'sentry',
  korteks: 'cortex',
  tempa: 'forge',
  gema: 'echo',
  tenun: 'loom',
  nadi: 'pulse',
  fatamorgana: 'mirage',
  sarang: 'hive',
  makmal: 'makmal',
};

const TAB_NAMES: Record<string, string> = {
  dashboard: 'dashboard',
  'papan pemuka': 'dashboard',
  org: 'org',
  'carta org': 'org',
  'carta organisasi': 'org',
  graph: 'graph',
  graf: 'graph',
  builds: 'builds',
  binaan: 'builds',
  issues: 'issues',
  isu: 'issues',
  active: 'active',
  aktif: 'active',
  costs: 'costs',
  kos: 'costs',
};

function findAgent(text: string): string | null {
  const lower = text.toLowerCase().trim();

  for (const [alias, id] of Object.entries(AGENT_ALIASES_EN)) {
    if (lower.includes(alias)) return id;
  }
  for (const [alias, id] of Object.entries(AGENT_ALIASES_MS)) {
    if (lower.includes(alias)) return id;
  }
  return null;
}

function extractMessage(text: string, agentAlias: string): string {
  const lower = text.toLowerCase();
  const idx = lower.indexOf(agentAlias);
  if (idx === -1) return text;
  const after = text.slice(idx + agentAlias.length).trim();
  const cleaned = after.replace(/^(to|kepada|ke|about|tentang|pasal|mengenai)\s+/i, '').trim();
  return cleaned || text;
}

export function parseCommand(transcript: string): JarvisIntent {
  const t = transcript.toLowerCase().trim();

  // Stop commands
  if (/^(senyap|tidur|stop|diam|tutup|berhenti|shutdown|sleep|quiet)$/i.test(t)) {
    return { type: 'stop' };
  }

  // List agents
  if (/^(siapa\s+ada|senarai\s+ejen|list\s+agents?|who\s+(is\s+)?(available|there|active)|senarai\s+semua)/i.test(t)) {
    return { type: 'list' };
  }

  // Status
  const statusMatch = t.match(/^(status|keadaan)\s*(\w+)?$/i);
  if (statusMatch) {
    const target = statusMatch[2] ? findAgent(statusMatch[2]) : undefined;
    return { type: 'status', target };
  }

  // Navigate
  for (const [name, tab] of Object.entries(TAB_NAMES)) {
    if (t.includes(name)) {
      if (t.match(/^(buka|go\s*to|show|tunjuk|papar|navigat)/i)) {
        return { type: 'navigate', tab };
      }
    }
  }

  // Dispatch: "dispatch to claude fix the bug" / "hantar kepada hermes apa khabar"
  const dispatchPatterns = [
    /(?:dispatch|send|hantar|suruh|tanya)\s+(?:to|kepada|pada)?\s*(\w[\w\s]*?)\s+(.+)/i,
    /(?:tell|ask)\s+(\w[\w\s]*?)\s+(?:to\s+)?(.+)/i,
  ];

  for (const pattern of dispatchPatterns) {
    const match = t.match(pattern);
    if (match) {
      const agentName = match[1].trim();
      const message = match[2].trim();
      const agentId = findAgent(agentName);
      if (agentId) {
        return { type: 'dispatch', agentId, message: extractMessage(message, agentName) };
      }
    }
  }

  // Try just agent name + message
  const agent = findAgent(t);
  if (agent) {
    const msg = extractMessage(t, Object.entries({ ...AGENT_ALIASES_EN, ...AGENT_ALIASES_MS })
      .find(([alias, id]) => id === agent && t.includes(alias))?.[0] || '');
    return { type: 'dispatch', agentId: agent, message: msg };
  }

  return { type: 'unknown', raw: transcript };
}

export function detectLanguage(text: string): 'en' | 'ms' {
  const msIndicators = [
    'saya', 'awak', 'ini', 'itu', 'dan', 'atau', 'untuk', 'dengan', 'pada',
    'ada', 'tidak', 'boleh', 'nak', 'mahu', 'buat', 'bagi', 'dari', 'ke',
    'hantar', 'kepada', 'senarai', 'ejen', 'papar', 'tunjuk', 'buka',
    'status', 'keadaan', 'senyap', 'tidur', 'diam', 'makmal',
  ];
  const lower = text.toLowerCase();
  let msScore = 0;
  for (const word of msIndicators) {
    if (lower.includes(word)) msScore++;
  }
  return msScore >= 2 ? 'ms' : 'en';
}
