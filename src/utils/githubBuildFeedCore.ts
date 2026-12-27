export const GITHUB_FEED_STORAGE_KEY = 'apex_github_build_feed_prefs_v1';
export const GITHUB_FEED_BROADCAST_CHANNEL = 'apex_github_build_feed_live_v1';
export const DEFAULT_GITHUB_REPO = 'vitejs/vite';
export const ALLOWED_POLL_INTERVALS = [15, 30, 60, 300] as const;

export type GitHubFeedSource = 'github' | 'build' | 'module' | 'agency';

export type GitHubFeedEventKind =
  | 'commit'
  | 'release'
  | 'workflow'
  | 'issue'
  | 'pull-request'
  | 'webhook'
  | 'build'
  | 'module'
  | 'agency';

export type GitHubFeedSeverity = 'info' | 'success' | 'warning' | 'error';

export interface GitHubBuildFeedItem {
  id: string;
  source: GitHubFeedSource;
  kind: GitHubFeedEventKind;
  severity: GitHubFeedSeverity;
  repo: string;
  title: string;
  summary: string;
  author: string;
  refLabel: string;
  url: string | null;
  timestampIso: string;
}

export interface GitHubFeedConfig {
  repoSlug: string;
  autoSyncEnabled: boolean;
  pollIntervalSec: (typeof ALLOWED_POLL_INTERVALS)[number];
  includeCommits: boolean;
  includeReleases: boolean;
  includeWorkflows: boolean;
  includeIssues: boolean;
  includeModuleEvents: boolean;
  includeAgencyEvents: boolean;
}

export interface BuildBundleSnapshot {
  packageName: string;
  packageVersion: string;
  distPresent: boolean;
  distFilesCount: number;
  distSizeBytes: number;
  distUpdatedAtIso: string | null;
  checkedAtIso: string;
}

export interface GitHubFeedStatusSnapshot {
  tokenConfigured: boolean;
  webhookSecretConfigured: boolean;
  lastSyncAtIso: string | null;
  lastSyncOk: boolean | null;
  lastSyncMessage: string;
  rateLimitRemaining: number | null;
  rateLimitResetIso: string | null;
  nextPollAtIso: string | null;
  isPolling: boolean;
}

export const DEFAULT_GITHUB_FEED_CONFIG: GitHubFeedConfig = {
  repoSlug: DEFAULT_GITHUB_REPO,
  autoSyncEnabled: true,
  pollIntervalSec: 60,
  includeCommits: true,
  includeReleases: true,
  includeWorkflows: true,
  includeIssues: true,
  includeModuleEvents: true,
  includeAgencyEvents: true,
};

const REPO_SEGMENT_RE = /^[A-Za-z0-9](?:[A-Za-z0-9._-]{0,98}[A-Za-z0-9])?$/;

export function parseGitHubRepoSlug(
  input: unknown
): { ok: true; owner: string; repo: string; slug: string } | { ok: false; error: string } {
  if (typeof input !== 'string') {
    return { ok: false, error: 'Repository must be in owner/repo format.' };
  }
  const trimmed = input
    .trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');
  const parts = trimmed.split('/');
  if (parts.length !== 2) {
    return { ok: false, error: 'Enter a valid GitHub repository as owner/repo (e.g. vitejs/vite).' };
  }
  const [owner, repo] = parts;
  if (
    owner.includes('..') ||
    repo.includes('..') ||
    !REPO_SEGMENT_RE.test(owner) ||
    !REPO_SEGMENT_RE.test(repo)
  ) {
    return {
      ok: false,
      error: 'Repository owner and name may only contain letters, numbers, dots, underscores, and hyphens.',
    };
  }
  return { ok: true, owner, repo, slug: `${owner}/${repo}` };
}

export function isValidGitHubRepoSlug(input: unknown): boolean {
  return parseGitHubRepoSlug(input).ok;
}

export function sanitizeGitHubUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.hostname !== 'github.com' && parsed.hostname !== 'www.github.com') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function sanitizeFeedText(raw: unknown, maxLen = 200): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

export function normalizeGitHubFeedConfig(
  raw?: Partial<GitHubFeedConfig> | null
): GitHubFeedConfig {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_GITHUB_FEED_CONFIG };
  const parsedRepo = parseGitHubRepoSlug(raw.repoSlug);
  const pollIntervalSec = ALLOWED_POLL_INTERVALS.includes(
    Number(raw.pollIntervalSec) as (typeof ALLOWED_POLL_INTERVALS)[number]
  )
    ? (Number(raw.pollIntervalSec) as (typeof ALLOWED_POLL_INTERVALS)[number])
    : DEFAULT_GITHUB_FEED_CONFIG.pollIntervalSec;

  return {
    repoSlug: parsedRepo.ok ? parsedRepo.slug : DEFAULT_GITHUB_FEED_CONFIG.repoSlug,
    autoSyncEnabled:
      typeof raw.autoSyncEnabled === 'boolean'
        ? raw.autoSyncEnabled
        : DEFAULT_GITHUB_FEED_CONFIG.autoSyncEnabled,
    pollIntervalSec,
    includeCommits:
      typeof raw.includeCommits === 'boolean'
        ? raw.includeCommits
        : DEFAULT_GITHUB_FEED_CONFIG.includeCommits,
    includeReleases:
      typeof raw.includeReleases === 'boolean'
        ? raw.includeReleases
        : DEFAULT_GITHUB_FEED_CONFIG.includeReleases,
    includeWorkflows:
      typeof raw.includeWorkflows === 'boolean'
        ? raw.includeWorkflows
        : DEFAULT_GITHUB_FEED_CONFIG.includeWorkflows,
    includeIssues:
      typeof raw.includeIssues === 'boolean'
        ? raw.includeIssues
        : DEFAULT_GITHUB_FEED_CONFIG.includeIssues,
    includeModuleEvents:
      typeof raw.includeModuleEvents === 'boolean'
        ? raw.includeModuleEvents
        : DEFAULT_GITHUB_FEED_CONFIG.includeModuleEvents,
    includeAgencyEvents:
      typeof raw.includeAgencyEvents === 'boolean'
        ? raw.includeAgencyEvents
        : DEFAULT_GITHUB_FEED_CONFIG.includeAgencyEvents,
  };
}

export function mapGitHubCommits(repoSlug: string, rawList: unknown): GitHubBuildFeedItem[] {
  if (!Array.isArray(rawList)) return [];
  const items: GitHubBuildFeedItem[] = [];
  for (const row of rawList) {
    if (!row || typeof row !== 'object') continue;
    const obj = row as Record<string, any>;
    const sha = typeof obj.sha === 'string' ? obj.sha : '';
    if (!sha) continue;
    const fullMsg = sanitizeFeedText(obj.commit?.message || 'Commit pushed', 240);
    const firstLine = fullMsg.split('\n')[0] || 'Commit pushed';
    const author =
      sanitizeFeedText(obj.author?.login || obj.commit?.author?.name || 'GitHub User', 60) ||
      'GitHub User';
    const ts =
      typeof obj.commit?.author?.date === 'string' && !Number.isNaN(Date.parse(obj.commit.author.date))
        ? obj.commit.author.date
        : new Date().toISOString();
    items.push({
      id: `gh-commit-${repoSlug}-${sha.slice(0, 12)}`,
      source: 'github',
      kind: 'commit',
      severity: 'info',
      repo: repoSlug,
      title: firstLine.slice(0, 110),
      summary: `Commit ${sha.slice(0, 7)} authored by ${author}.`,
      author,
      refLabel: sha.slice(0, 7),
      url: sanitizeGitHubUrl(obj.html_url),
      timestampIso: ts,
    });
  }
  return items;
}

export function mapGitHubReleases(repoSlug: string, rawList: unknown): GitHubBuildFeedItem[] {
  if (!Array.isArray(rawList)) return [];
  const items: GitHubBuildFeedItem[] = [];
  for (const row of rawList) {
    if (!row || typeof row !== 'object') continue;
    const obj = row as Record<string, any>;
    const tag = sanitizeFeedText(obj.tag_name || obj.name || '', 60);
    if (!tag) continue;
    const relId = obj.id ?? tag;
    const title = sanitizeFeedText(obj.name || tag, 110);
    const author = sanitizeFeedText(obj.author?.login || 'GitHub Release', 60) || 'GitHub Release';
    const rawDate = obj.published_at || obj.created_at;
    const ts =
      typeof rawDate === 'string' && !Number.isNaN(Date.parse(rawDate))
        ? rawDate
        : new Date().toISOString();
    items.push({
      id: `gh-release-${repoSlug}-${relId}`,
      source: 'github',
      kind: 'release',
      severity: obj.prerelease ? 'warning' : 'success',
      repo: repoSlug,
      title: `Release ${title}`,
      summary: sanitizeFeedText(obj.body || `Published tag ${tag} on ${repoSlug}.`, 180),
      author,
      refLabel: tag,
      url: sanitizeGitHubUrl(obj.html_url),
      timestampIso: ts,
    });
  }
  return items;
}

export function mapGitHubWorkflowRuns(repoSlug: string, rawPayload: unknown): GitHubBuildFeedItem[] {
  const runs =
    rawPayload && typeof rawPayload === 'object' && Array.isArray((rawPayload as any).workflow_runs)
      ? (rawPayload as any).workflow_runs
      : [];
  const items: GitHubBuildFeedItem[] = [];
  for (const row of runs) {
    if (!row || typeof row !== 'object') continue;
    const obj = row as Record<string, any>;
    if (!obj.id) continue;
    const conclusion = sanitizeFeedText(obj.conclusion || obj.status || 'queued', 30).toLowerCase();
    const severity: GitHubFeedSeverity =
      conclusion === 'failure' || conclusion === 'timed_out'
        ? 'error'
        : conclusion === 'success'
        ? 'success'
        : conclusion === 'cancelled'
        ? 'warning'
        : 'info';
    const workflowName = sanitizeFeedText(obj.name || 'CI Workflow', 80);
    const branch = sanitizeFeedText(obj.head_branch || 'main', 40);
    const author = sanitizeFeedText(obj.actor?.login || 'GitHub Actions', 60) || 'GitHub Actions';
    const rawDate = obj.updated_at || obj.created_at;
    const ts =
      typeof rawDate === 'string' && !Number.isNaN(Date.parse(rawDate))
        ? rawDate
        : new Date().toISOString();
    items.push({
      id: `gh-run-${repoSlug}-${obj.id}`,
      source: 'github',
      kind: 'workflow',
      severity,
      repo: repoSlug,
      title: `${workflowName} (${conclusion})`,
      summary: `Branch ${branch} · run #${obj.run_number || obj.id} · ${sanitizeFeedText(obj.display_title || obj.event || 'workflow', 120)}`,
      author,
      refLabel: branch,
      url: sanitizeGitHubUrl(obj.html_url),
      timestampIso: ts,
    });
  }
  return items;
}

export function mapGitHubIssues(repoSlug: string, rawList: unknown): GitHubBuildFeedItem[] {
  if (!Array.isArray(rawList)) return [];
  const items: GitHubBuildFeedItem[] = [];
  for (const row of rawList) {
    if (!row || typeof row !== 'object') continue;
    const obj = row as Record<string, any>;
    if (!obj.number) continue;
    const isPr = Boolean(obj.pull_request);
    const state = sanitizeFeedText(obj.state || 'open', 20).toLowerCase();
    const author = sanitizeFeedText(obj.user?.login || 'GitHub User', 60) || 'GitHub User';
    const rawDate = obj.updated_at || obj.created_at;
    const ts =
      typeof rawDate === 'string' && !Number.isNaN(Date.parse(rawDate))
        ? rawDate
        : new Date().toISOString();
    items.push({
      id: `gh-${isPr ? 'pr' : 'issue'}-${repoSlug}-${obj.number}`,
      source: 'github',
      kind: isPr ? 'pull-request' : 'issue',
      severity: state === 'closed' ? 'success' : 'info',
      repo: repoSlug,
      title: `${isPr ? 'PR' : 'Issue'} #${obj.number}: ${sanitizeFeedText(obj.title || 'Untitled', 90)}`,
      summary: `${state.toUpperCase()} · opened by ${author} (${Number(obj.comments) || 0} comment${Number(obj.comments) === 1 ? '' : 's'})`,
      author,
      refLabel: `#${obj.number}`,
      url: sanitizeGitHubUrl(obj.html_url),
      timestampIso: ts,
    });
  }
  return items;
}

export function mapGitHubWebhookPayload(
  eventName: string,
  payload: unknown,
  deliveryId?: string
): GitHubBuildFeedItem | null {
  if (!payload || typeof payload !== 'object') return null;
  const obj = payload as Record<string, any>;
  const repoSlug = parseGitHubRepoSlug(obj.repository?.full_name).ok
    ? String(obj.repository.full_name)
    : DEFAULT_GITHUB_REPO;
  const sender = sanitizeFeedText(obj.sender?.login || 'GitHub Webhook', 60) || 'GitHub Webhook';
  const idSuffix = deliveryId?.trim() || `${eventName}-${Date.now()}`;
  const ts = new Date().toISOString();

  if (eventName === 'push') {
    const branch = sanitizeFeedText(String(obj.ref || '').replace('refs/heads/', '') || 'main', 40);
    const count = Array.isArray(obj.commits) ? obj.commits.length : 0;
    const headMsg = sanitizeFeedText(obj.head_commit?.message || 'Push received', 110);
    return {
      id: `gh-wh-${idSuffix}`,
      source: 'github',
      kind: 'commit',
      severity: 'info',
      repo: repoSlug,
      title: headMsg || `Push to ${branch}`,
      summary: `${count} commit${count === 1 ? '' : 's'} pushed to ${branch} via webhook.`,
      author: sender,
      refLabel: branch,
      url: sanitizeGitHubUrl(obj.compare || obj.head_commit?.url || obj.repository?.html_url),
      timestampIso: ts,
    };
  }

  if (eventName === 'workflow_run') {
    const run = obj.workflow_run || {};
    const conclusion = sanitizeFeedText(run.conclusion || run.status || obj.action || 'updated', 30);
    const severity: GitHubFeedSeverity =
      conclusion === 'failure' ? 'error' : conclusion === 'success' ? 'success' : 'info';
    return {
      id: `gh-wh-${idSuffix}`,
      source: 'github',
      kind: 'workflow',
      severity,
      repo: repoSlug,
      title: `${sanitizeFeedText(run.name || 'Workflow Run', 80)} (${conclusion})`,
      summary: `Webhook workflow event on ${sanitizeFeedText(run.head_branch || 'main', 40)}.`,
      author: sender,
      refLabel: sanitizeFeedText(run.head_branch || 'ci', 30),
      url: sanitizeGitHubUrl(run.html_url || obj.repository?.html_url),
      timestampIso: ts,
    };
  }

  if (eventName === 'release') {
    const rel = obj.release || {};
    const tag = sanitizeFeedText(rel.tag_name || 'release', 40);
    return {
      id: `gh-wh-${idSuffix}`,
      source: 'github',
      kind: 'release',
      severity: 'success',
      repo: repoSlug,
      title: `Release ${sanitizeFeedText(rel.name || tag, 90)} (${sanitizeFeedText(obj.action || 'published', 20)})`,
      summary: sanitizeFeedText(rel.body || `Release ${tag} received via webhook.`, 180),
      author: sender,
      refLabel: tag,
      url: sanitizeGitHubUrl(rel.html_url || obj.repository?.html_url),
      timestampIso: ts,
    };
  }

  if (eventName === 'pull_request' || eventName === 'issues') {
    const isPr = eventName === 'pull_request';
    const record = (isPr ? obj.pull_request : obj.issue) || {};
    const number = record.number || obj.number || '';
    return {
      id: `gh-wh-${idSuffix}`,
      source: 'github',
      kind: isPr ? 'pull-request' : 'issue',
      severity: 'info',
      repo: repoSlug,
      title: `${isPr ? 'PR' : 'Issue'} #${number}: ${sanitizeFeedText(record.title || obj.action || 'Updated', 90)}`,
      summary: `Webhook action: ${sanitizeFeedText(obj.action || 'updated', 30)} by ${sender}.`,
      author: sender,
      refLabel: number ? `#${number}` : eventName,
      url: sanitizeGitHubUrl(record.html_url || obj.repository?.html_url),
      timestampIso: ts,
    };
  }

  return {
    id: `gh-wh-${idSuffix}`,
    source: 'github',
    kind: 'webhook',
    severity: 'info',
    repo: repoSlug,
    title: `Webhook: ${sanitizeFeedText(eventName || 'event', 60)}`,
    summary: `Action "${sanitizeFeedText(obj.action || 'ping', 40)}" received from ${sender}.`,
    author: sender,
    refLabel: sanitizeFeedText(eventName || 'hook', 20),
    url: sanitizeGitHubUrl(obj.repository?.html_url),
    timestampIso: ts,
  };
}

export function mergeAndSortFeedItems(
  existing: ReadonlyArray<GitHubBuildFeedItem>,
  incoming: ReadonlyArray<GitHubBuildFeedItem>,
  maxItems = 120
): GitHubBuildFeedItem[] {
  const byId = new Map<string, GitHubBuildFeedItem>();
  for (const item of existing) {
    byId.set(item.id, item);
  }
  for (const item of incoming) {
    byId.set(item.id, item);
  }
  return Array.from(byId.values())
    .sort((a, b) => (Date.parse(b.timestampIso) || 0) - (Date.parse(a.timestampIso) || 0))
    .slice(0, Math.max(1, maxItems));
}

export function filterGitHubBuildFeed(
  items: ReadonlyArray<GitHubBuildFeedItem>,
  sourceFilter: 'all' | GitHubFeedSource,
  kindFilter: 'all' | GitHubFeedEventKind,
  query: string
): GitHubBuildFeedItem[] {
  const q = query.trim().toLowerCase();
  return items.filter((item) => {
    if (sourceFilter !== 'all' && item.source !== sourceFilter) return false;
    if (kindFilter !== 'all' && item.kind !== kindFilter) return false;
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q) ||
      item.author.toLowerCase().includes(q) ||
      item.repo.toLowerCase().includes(q) ||
      item.refLabel.toLowerCase().includes(q) ||
      item.kind.toLowerCase().includes(q)
    );
  });
}

export function summarizeGitHubBuildFeed(items: ReadonlyArray<GitHubBuildFeedItem>) {
  let githubCount = 0;
  let buildCount = 0;
  let moduleCount = 0;
  let agencyCount = 0;
  let errorCount = 0;
  let commitCount = 0;
  let workflowCount = 0;
  let releaseCount = 0;

  for (const item of items) {
    if (item.source === 'github') githubCount += 1;
    else if (item.source === 'build') buildCount += 1;
    else if (item.source === 'module') moduleCount += 1;
    else if (item.source === 'agency') agencyCount += 1;

    if (item.severity === 'error') errorCount += 1;
    if (item.kind === 'commit') commitCount += 1;
    else if (item.kind === 'workflow') workflowCount += 1;
    else if (item.kind === 'release') releaseCount += 1;
  }

  return {
    total: items.length,
    githubCount,
    buildCount,
    moduleCount,
    agencyCount,
    errorCount,
    commitCount,
    workflowCount,
    releaseCount,
  };
}

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatFeedKindLabel(kind: GitHubFeedEventKind): string {
  switch (kind) {
    case 'commit':
      return 'Commit';
    case 'release':
      return 'Release';
    case 'workflow':
      return 'CI Run';
    case 'issue':
      return 'Issue';
    case 'pull-request':
      return 'PR';
    case 'webhook':
      return 'Webhook';
    case 'build':
      return 'Snapshot';
    case 'module':
      return 'Bridge';
    case 'agency':
      return 'Agency';
  }
}
