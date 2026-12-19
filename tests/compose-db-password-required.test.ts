import { test } from 'vitest';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// docker-compose.yml: the database password fails closed (T-046). POSTGRES_PASSWORD and DOCKER_DATABASE_URL
// have no default: with a key unset, `docker compose config` exits non-zero before any container is
// created, so a deploy can never run on the weak default that was public on main until 2026-12-19.
// Run: npx vitest run tests/compose-db-password-required.test.ts   (also part of `npm test`)
// The proof is docker compose's own rendering, never a re-implementation of its interpolation: the compose
// v2 plugin on PATH is required (CI has it; no daemon is needed) and a missing compose is a failed test,
// never a skip. A finding names a file, a line and a key, never a value.

const ROOT = join(import.meta.dirname, '..');
const FILE = 'docker-compose.yml';
const KEYS = ['POSTGRES_PASSWORD', 'DOCKER_DATABASE_URL'] as const;
const TEST_PASSWORD = 't046-test-only-password-value';
// the live .env's shape: scheme postgresql, user, password, host db:5432, database teknikalid
const TEST_URL = `postgresql://teknikalid:${TEST_PASSWORD}@db:5432/teknikalid`;

const lines = () => readFileSync(join(ROOT, FILE), 'utf8').split('\n');

/** Every `${KEY...}` use in the compose file: its line and its exact form. */
function uses(key: string): { line: number; form: string }[] {
  const out: { line: number; form: string }[] = [];
  lines().forEach((line, i) => {
    for (const m of line.matchAll(new RegExp(`\\$\\{${key}[^}]*\\}`, 'g'))) out.push({ line: i + 1, form: m[0] });
  });
  return out;
}

/** The real tool, or a failed test: a guard that cannot run must not pass. */
function requireCompose(): void {
  const v = spawnSync('docker', ['compose', 'version', '--short'], { encoding: 'utf8' });
  const why = v.error?.message ?? (v.status === 0 ? '' : v.stderr.trim());
  if (why) throw new Error(`docker compose (the v2 CLI plugin, no daemon needed) is required on PATH: ${why}`);
}

/** `docker compose config` with a controlled environment: the project .env is never read, nothing is created. */
function composeConfig(vars: Record<string, string>) {
  requireCompose();
  const dir = mkdtempSync(join(tmpdir(), 'compose-guard-'));
  writeFileSync(join(dir, 'env'), '');
  const r = spawnSync(
    'docker',
    ['compose', '--project-directory', ROOT, '--env-file', join(dir, 'env'), '-f', join(ROOT, FILE), 'config', '--format', 'json'],
    { cwd: dir, env: { PATH: process.env.PATH ?? '', HOME: process.env.HOME ?? dir, ...vars }, encoding: 'utf8' },
  );
  rmSync(dir, { recursive: true, force: true });
  return r;
}

test('docker-compose.yml: POSTGRES_PASSWORD and DOCKER_DATABASE_URL have no default', () => {
  const findings: string[] = [];
  for (const key of KEYS) {
    const found = uses(key);
    if (found.length === 0) findings.push(`${FILE}: ${key} is not declared`);
    for (const u of found) {
      if (!u.form.startsWith(`\${${key}:?`)) findings.push(`${FILE}:${u.line}: ${key} has a default; it must be \${${key}:?...}`);
    }
  }
  assert.deepEqual(findings, []);
});

test('docker-compose.yml: no database URL literal and no masked password literal', () => {
  const findings: string[] = [];
  lines().forEach((line, i) => {
    if (/postgres(ql)?:\/\//.test(line)) findings.push(`${FILE}:${i + 1}: a literal database URL`);
    if (/:\*\*\*@/.test(line)) findings.push(`${FILE}:${i + 1}: a masked password literal`);
  });
  assert.deepEqual(findings, []);
});

test('compose config fails closed when the database keys are unset', () => {
  const r = composeConfig({ AUTH_SECRET: 'test-only' });
  assert.notEqual(r.status, 0, 'compose config rendered the file with the database keys unset');
  assert.match(r.stderr, /required variable (DOCKER_DATABASE_URL|POSTGRES_PASSWORD) is missing/);
});

test('compose config fails closed when only DOCKER_DATABASE_URL is set', () => {
  const r = composeConfig({ AUTH_SECRET: 'test-only', DOCKER_DATABASE_URL: TEST_URL });
  assert.notEqual(r.status, 0, 'compose config rendered the file with POSTGRES_PASSWORD unset');
  assert.match(r.stderr, /required variable POSTGRES_PASSWORD is missing/);
});

test('compose config fails closed when only POSTGRES_PASSWORD is set', () => {
  const r = composeConfig({ AUTH_SECRET: 'test-only', POSTGRES_PASSWORD: TEST_PASSWORD });
  assert.notEqual(r.status, 0, 'compose config rendered the file with DOCKER_DATABASE_URL unset');
  assert.match(r.stderr, /required variable DOCKER_DATABASE_URL is missing/);
});

test('compose config renders the live-shaped URL and the password when both keys are set', () => {
  const r = composeConfig({ AUTH_SECRET: 'test-only', POSTGRES_PASSWORD: TEST_PASSWORD, DOCKER_DATABASE_URL: TEST_URL });
  assert.equal(r.status, 0, r.stderr);
  const config = JSON.parse(r.stdout);
  assert.equal(config.services.app.environment.DATABASE_URL, TEST_URL);
  assert.equal(config.services.worker.environment.DATABASE_URL, TEST_URL);
  assert.equal(config.services.db.environment.POSTGRES_PASSWORD, TEST_PASSWORD);
  assert.ok(!r.stdout.includes('***'), 'a masked password literal is still rendered');
});
