import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  DEFAULT_GITHUB_FEED_CONFIG,
  DEFAULT_GITHUB_REPO,
  filterGitHubBuildFeed,
  formatBytesCompact,
  mapGitHubCommits,
  mapGitHubIssues,
  mapGitHubReleases,
  mapGitHubWebhookPayload,
  mapGitHubWorkflowRuns,
  mergeAndSortFeedItems,
  normalizeGitHubFeedConfig,
  parseGitHubRepoSlug,
  sanitizeGitHubUrl,
  summarizeGitHubBuildFeed,
  type GitHubBuildFeedItem,
} from './githubBuildFeedCore.ts';
import {
  inspectLocalBuildBundle,
  verifyGitHubWebhookSignature,
} from './githubBuildFeedServer.ts';

test('parseGitHubRepoSlug accepts valid slugs and GitHub URLs and rejects unsafe inputs', () => {
  assert.deepEqual(parseGitHubRepoSlug('vitejs/vite'), {
    ok: true,
    owner: 'vitejs',
    repo: 'vite',
    slug: 'vitejs/vite',
  });
  assert.deepEqual(parseGitHubRepoSlug('https://github.com/facebook/react.git'), {
    ok: true,
    owner: 'facebook',
    repo: 'react',
    slug: 'facebook/react',
  });
  assert.equal(parseGitHubRepoSlug('../../evil').ok, false);
  assert.equal(parseGitHubRepoSlug('a/b/c').ok, false);
  assert.equal(parseGitHubRepoSlug('').ok, false);
  assert.equal(parseGitHubRepoSlug('owner/bad repo!').ok, false);
  assert.equal(parseGitHubRepoSlug('owner/..hidden').ok, false);
});

test('sanitizeGitHubUrl permits only https github.com URLs', () => {
  assert.equal(
    sanitizeGitHubUrl('https://github.com/vitejs/vite/commit/abc123'),
    'https://github.com/vitejs/vite/commit/abc123'
  );
  assert.equal(
    sanitizeGitHubUrl('https://www.github.com/vitejs/vite'),
    'https://www.github.com/vitejs/vite'
  );
  assert.equal(sanitizeGitHubUrl('http://github.com/vitejs/vite'), null);
  assert.equal(sanitizeGitHubUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeGitHubUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(sanitizeGitHubUrl('https://evil.example.com/github.com/a/b'), null);
  assert.equal(sanitizeGitHubUrl(''), null);
});

test('normalizeGitHubFeedConfig guards invalid repo and poll interval values', () => {
  const normalized = normalizeGitHubFeedConfig({
    repoSlug: '../invalid',
    pollIntervalSec: 999 as any,
    autoSyncEnabled: false,
    includeIssues: false,
  });
  assert.equal(normalized.repoSlug, DEFAULT_GITHUB_REPO);
  assert.equal(normalized.pollIntervalSec, DEFAULT_GITHUB_FEED_CONFIG.pollIntervalSec);
  assert.equal(normalized.autoSyncEnabled, false);
  assert.equal(normalized.includeIssues, false);
  assert.equal(normalized.includeCommits, true);
});

test('REST mappers convert commits, releases, workflows, and issues safely', () => {
  const commits = mapGitHubCommits('vitejs/vite', [
    {
      sha: 'abcdef1234567890',
      html_url: 'https://github.com/vitejs/vite/commit/abcdef1234567890',
      commit: { message: 'fix: handle edge case\n\ndetails', author: { name: 'Dev', date: '2026-12-01T10:00:00Z' } },
      author: { login: 'devuser' },
    },
  ]);
  assert.equal(commits.length, 1);
  assert.equal(commits[0].kind, 'commit');
  assert.equal(commits[0].refLabel, 'abcdef1');
  assert.equal(commits[0].url, 'https://github.com/vitejs/vite/commit/abcdef1234567890');

  const releases = mapGitHubReleases('vitejs/vite', [
    {
      id: 42,
      tag_name: 'v6.0.0',
      name: 'Vite 6.0',
      prerelease: false,
      html_url: 'https://evil.example.com/fake',
      published_at: '2026-12-02T10:00:00Z',
    },
  ]);
  assert.equal(releases.length, 1);
  assert.equal(releases[0].severity, 'success');
  assert.equal(releases[0].url, null);

  const runs = mapGitHubWorkflowRuns('vitejs/vite', {
    workflow_runs: [
      {
        id: 1001,
        name: 'CI',
        conclusion: 'failure',
        head_branch: 'main',
        run_number: 88,
        updated_at: '2026-12-03T10:00:00Z',
        html_url: 'https://github.com/vitejs/vite/actions/runs/1001',
      },
    ],
  });
  assert.equal(runs.length, 1);
  assert.equal(runs[0].severity, 'error');
  assert.equal(runs[0].kind, 'workflow');

  const issues = mapGitHubIssues('vitejs/vite', [
    {
      number: 7,
      title: 'Add live feed',
      state: 'open',
      comments: 1,
      pull_request: {},
      user: { login: 'alice' },
      updated_at: '2026-12-04T10:00:00Z',
      html_url: 'https://github.com/vitejs/vite/pull/7',
    },
    {
      number: 8,
      title: 'Bug report',
      state: 'closed',
      comments: 2,
      user: { login: 'bob' },
      updated_at: '2026-12-05T10:00:00Z',
      html_url: 'https://github.com/vitejs/vite/issues/8',
    },
  ]);
  assert.equal(issues.length, 2);
  assert.equal(issues[0].kind, 'pull-request');
  assert.equal(issues[1].kind, 'issue');
  assert.equal(issues[1].severity, 'success');
});

test('mapGitHubWebhookPayload maps push, workflow_run, release, PR, and issue events', () => {
  const push = mapGitHubWebhookPayload(
    'push',
    {
      repository: { full_name: 'vitejs/vite', html_url: 'https://github.com/vitejs/vite' },
      sender: { login: 'octocat' },
      ref: 'refs/heads/main',
      commits: [{ id: '1' }, { id: '2' }],
      head_commit: { message: 'feat: webhook sync' },
    },
    'deliv-1'
  );
  assert.equal(push?.kind, 'commit');
  assert.equal(push?.refLabel, 'main');
  assert.match(push?.summary || '', /2 commits/);

  const wf = mapGitHubWebhookPayload(
    'workflow_run',
    {
      repository: { full_name: 'vitejs/vite' },
      workflow_run: { name: 'Build', conclusion: 'success', head_branch: 'main' },
    },
    'deliv-2'
  );
  assert.equal(wf?.kind, 'workflow');
  assert.equal(wf?.severity, 'success');

  const rel = mapGitHubWebhookPayload(
    'release',
    {
      repository: { full_name: 'vitejs/vite' },
      action: 'published',
      release: { tag_name: 'v1.2.3', name: '1.2.3' },
    },
    'deliv-3'
  );
  assert.equal(rel?.kind, 'release');
  assert.equal(rel?.refLabel, 'v1.2.3');

  const pr = mapGitHubWebhookPayload(
    'pull_request',
    {
      repository: { full_name: 'vitejs/vite' },
      action: 'opened',
      pull_request: { number: 12, title: 'Improve sync' },
    },
    'deliv-4'
  );
  assert.equal(pr?.kind, 'pull-request');
  assert.equal(pr?.refLabel, '#12');

  const issue = mapGitHubWebhookPayload(
    'issues',
    {
      repository: { full_name: 'vitejs/vite' },
      action: 'labeled',
      issue: { number: 15, title: 'Track feed' },
    },
    'deliv-5'
  );
  assert.equal(issue?.kind, 'issue');
  assert.equal(issue?.refLabel, '#15');
});

test('verifyGitHubWebhookSignature accepts valid HMAC-SHA256 and rejects invalid signatures', () => {
  const secret = 'test-webhook-secret-123';
  const payload = Buffer.from(JSON.stringify({ ok: true }));
  const validSig =
    'sha256=' + crypto.createHmac('sha256', secret).update(payload).digest('hex');

  assert.equal(verifyGitHubWebhookSignature(payload, validSig, secret), true);
  assert.equal(verifyGitHubWebhookSignature(Buffer.from('{"ok":false}'), validSig, secret), false);
  assert.equal(verifyGitHubWebhookSignature(payload, undefined, secret), false);
  assert.equal(verifyGitHubWebhookSignature(payload, 'sha1=deadbeef', secret), false);
  assert.equal(verifyGitHubWebhookSignature(payload, validSig, ''), false);
});

test('mergeAndSortFeedItems, filterGitHubBuildFeed, and summarizeGitHubBuildFeed work together', () => {
  const items: GitHubBuildFeedItem[] = [
    {
      id: 'a',
      source: 'github',
      kind: 'commit',
      severity: 'info',
      repo: 'vitejs/vite',
      title: 'Commit A',
      summary: 'Summary A',
      author: 'alice',
      refLabel: 'aaa1111',
      url: null,
      timestampIso: '2026-12-01T10:00:00Z',
    },
    {
      id: 'b',
      source: 'build',
      kind: 'build',
      severity: 'success',
      repo: 'app@1.0.0',
      title: 'Build B',
      summary: 'dist bundle built',
      author: 'Local Build Pipeline',
      refLabel: '4 files',
      url: null,
      timestampIso: '2026-12-02T10:00:00Z',
    },
    {
      id: 'c',
      source: 'agency',
      kind: 'agency',
      severity: 'error',
      repo: 'All-Agency Burn Noticer',
      title: 'Agency C',
      summary: 'Critical alert',
      author: 'Agency Feed',
      refLabel: 'ABN-1',
      url: null,
      timestampIso: '2026-12-03T10:00:00Z',
    },
  ];

  const merged = mergeAndSortFeedItems(items, [
    { ...items[0], title: 'Commit A updated' },
  ]);
  assert.equal(merged.length, 3);
  assert.equal(merged[0].id, 'c');
  assert.equal(merged.find((i) => i.id === 'a')?.title, 'Commit A updated');

  const onlyBuild = filterGitHubBuildFeed(merged, 'build', 'all', 'dist');
  assert.equal(onlyBuild.length, 1);
  assert.equal(onlyBuild[0].id, 'b');

  const summary = summarizeGitHubBuildFeed(merged);
  assert.deepEqual(summary, {
    total: 3,
    githubCount: 1,
    buildCount: 1,
    moduleCount: 0,
    agencyCount: 1,
    errorCount: 1,
    commitCount: 1,
    workflowCount: 0,
    releaseCount: 0,
  });

  assert.equal(formatBytesCompact(0), '0 B');
  assert.equal(formatBytesCompact(2048), '2.0 KB');
  assert.equal(formatBytesCompact(2 * 1024 * 1024), '2.00 MB');
});

test('inspectLocalBuildBundle reads package.json safely without executing shell commands', () => {
  const bundle = inspectLocalBuildBundle(process.cwd());
  assert.ok(bundle.packageName.length > 0);
  assert.ok(bundle.packageVersion.length > 0);
  assert.ok(typeof bundle.distPresent === 'boolean');
  assert.ok(typeof bundle.distFilesCount === 'number');
  assert.ok(typeof bundle.distSizeBytes === 'number');
});
