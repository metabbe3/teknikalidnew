import { test } from 'vitest'; // was node:test on main; T-034 runs the unit suites with vitest
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// launchd plists: no secret value in the repository, and every cron job reads CRON_SECRET from
// cron.env and stops before any request when it is not set (the pattern of PR #4, scripts/com.teknikalid.idx-sync.plist).
// Run: node --import tsx --test tests/plists-no-secret.test.ts   (also part of `npm test`)
// A finding names a file and a line, never a value: a literal is recognised, never printed.

const ROOT = join(import.meta.dirname, '..');
const SECRET_KEYS = ['CRON_SECRET', 'ADMIN_SECRET', 'TELEGRAM_BOT_TOKEN', 'POSTGRES_PASSWORD'];
const BEARER_LITERAL = /Bearer [A-Za-z0-9._~+/=-]{16,}/;
const ENV_VALUE = new RegExp(`<key>(${SECRET_KEYS.join('|')})</key>\\s*<string>([^<]+)</string>`, 'g'); 
const CRON_URL = /\/api\/cron\//;
const READS_ENV_FILE = /\. .*cron\.env /;
const FAILS_CLOSED = /\[ -n "\$\{CRON_SECRET:-\}" \]/;

type Finding = { file: string; line: number; what: string };

/** The plist as a program sees it: XML entities decoded, same lines. */
export function decode(text: string): string {
  return text.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}

export function plistFindings(file: string, raw: string): Finding[] {
  const text = decode(raw);
  const out: Finding[] = [];
  const lineOf = (index: number) => text.slice(0, index).split('\n').length;
  text.split('\n').forEach((line, i) => {
    if (BEARER_LITERAL.test(line)) out.push({ file, line: i + 1, what: 'a Bearer literal (a secret value in the repository)' });
  });
  // the one accepted non-empty value is PR #4's own placeholder word in an archived plist (docs/agent-org/archive)
  for (const m of text.matchAll(ENV_VALUE)) {
    if (m[2] === 'REDACTED') continue;
    out.push({ file, line: lineOf(m.index!), what: `EnvironmentVariables.${m[1]} holds a value` });
  }
  const cron = CRON_URL.exec(text);
  if (cron) {
    if (!READS_ENV_FILE.test(text)) out.push({ file, line: lineOf(cron.index!), what: 'a cron job that does not read cron.env' });
    if (!FAILS_CLOSED.test(text)) out.push({ file, line: lineOf(cron.index!), what: 'a cron job that does not stop when CRON_SECRET is unset' });
  }
  return out;
}

const cronPlist = (program: string[]) => `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>com.teknikalid.fixture</string>
    <key>ProgramArguments</key>
    <array>
${program.map((p) => `        <string>${p}</string>`).join('\n')}
    </array>
</dict>
</plist>`;
const URL = 'http://localhost:3000/api/cron/fixture';
const ENV_READ = '. /Users/x/.config/teknikalid/cron.env &amp;&amp; [ -n "${CRON_SECRET:-}" ] &amp;&amp; ';

test('the checker names a Bearer literal by file and line, without the value', () => {
  const found = plistFindings('f.plist', cronPlist(['/usr/bin/curl', '-sf', '-X', 'POST', '-H', 'Authorization: Bearer fixturetoken0123456789abcdef', URL]));
  const literal = found.find((f) => f.what.startsWith('a Bearer literal'));
  const headerLine = cronPlist(['/usr/bin/curl', '-sf', '-X', 'POST', '-H', 'Authorization: Bearer fixturetoken0123456789abcdef', URL]).split('\n').findIndex((l) => l.includes('Authorization')) + 1;
  assert.equal(literal?.line, headerLine, JSON.stringify(found));
  assert.ok(!JSON.stringify(found).includes('fixturetoken'), 'the value must not be in the finding');
});

test('the checker names a secret held in an EnvironmentVariables dict, on one line or two', () => {
  const one = '<dict><key>EnvironmentVariables</key><dict><key>CRON_SECRET</key><string>fixturetoken0123456789</string></dict></dict>';
  assert.deepEqual(plistFindings('f.plist', one).map((f) => f.what), ['EnvironmentVariables.CRON_SECRET holds a value']);
  const two = '<dict>\n  <key>EnvironmentVariables</key>\n  <dict>\n    <key>TELEGRAM_BOT_TOKEN</key>\n    <string>123:fixturetoken0123456789</string>\n  </dict>\n</dict>';
  assert.deepEqual(plistFindings('f.plist', two).map((f) => [f.line, f.what]), [[4, 'EnvironmentVariables.TELEGRAM_BOT_TOKEN holds a value']]);
  const empty = '<dict><key>EnvironmentVariables</key><dict><key>CRON_SECRET</key><string></string><key>PATH</key><string>/usr/bin</string></dict></dict>';
  assert.deepEqual(plistFindings('f.plist', empty), []);
  assert.deepEqual(plistFindings('f.plist', one.replace('fixturetoken0123456789', 'REDACTED')), [], 'the placeholder word of an archived plist');
});

test('the checker requires a cron job to read cron.env and to fail closed, and passes the fixed form', () => {
  const bare = plistFindings('f.plist', cronPlist(['/usr/bin/curl', '-sf', '-X', 'POST', URL])).map((f) => f.what);
  assert.deepEqual(bare, ['a cron job that does not read cron.env', 'a cron job that does not stop when CRON_SECRET is unset']);
  const fixed = cronPlist(['/bin/sh', '-c', `${ENV_READ}exec /usr/bin/curl -sf -X POST -H "Authorization: Bearer $CRON_SECRET" "${URL}"`]);
  assert.deepEqual(plistFindings('f.plist', fixed), []);
});

test('every tracked launchd plist: no secret value, every cron job reads cron.env and fails closed', () => {
  const files = execFileSync('git', ['ls-files', '*.plist'], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n').filter(Boolean);
  assert.ok(files.length > 0, 'no plist tracked');
  const findings = files.flatMap((file) => plistFindings(file, readFileSync(join(ROOT, file), 'utf8')));
  const listed = findings.map((f) => `${f.file}:${f.line} ${f.what}`);
  assert.equal(listed.length, 0, `secret values / cron jobs without the env read:\n${listed.join('\n')}`);
});

const trackedPlists = () => execFileSync('git', ['ls-files', '*.plist'], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n').filter(Boolean);
const ENV_FILE = '. /Users/nicholasandriansurjadi/.config/teknikalid/cron.env';

/**
 * The command of every tracked cron plist, XML entities decoded: the exact `sh -c` text after the fix; on a plist
 * that still runs curl directly, the ProgramArguments joined as a shell would read them (so the behaviour tests
 * are red on the literal form: it sends without any env file and its header is the literal, not the env value).
 */
function cronCommands(): { file: string; cmd: string }[] {
  return trackedPlists()
    .map((file) => ({ file, text: decode(readFileSync(join(ROOT, file), 'utf8')) }))
    .filter(({ text }) => CRON_URL.test(text))
    .map(({ file, text }) => {
      const c = /<string>-c<\/string>\s*<string>(.*?)<\/string>/.exec(text);
      if (c) return { file, cmd: c[1] };
      const block = /<key>ProgramArguments<\/key>\s*<array>([\s\S]*?)<\/array>/.exec(text)?.[1];
      assert.ok(block, `${file}: no ProgramArguments array`);
      const items = [...block.matchAll(/<string>(.*?)<\/string>/g)].map((m) => m[1]);
      return { file, cmd: items.map((it) => (BARE.test(it) ? it : `'${it.replace("'", "'\"'\"'")}'`)).join(' ').replace(/\/usr\/bin\/curl /, '/usr/bin/curl ') };
    });
}
const BARE = /^[A-Za-z0-9_.\/:=+-]+$/;

/** A fake curl that records only that it was called and whether the header equals EXPECT (never the header). */
function withFakeCurl<T>(fn: (dir: string, curl: string) => T): T {
  const dir = mkdtempSync(join(tmpdir(), 'plist-cron-'));
  const curl = join(dir, 'curl');
  // records only that it was called and whether the Authorization header equals the test's token; never the header
  writeFileSync(curl, '#!/bin/sh\nh=none\nwhile [ $# -gt 0 ]; do case "$1" in -H) h="$2"; shift 2 ;; *) shift ;; esac; done\n[ "$h" = "Authorization: Bearer $EXPECT" ] && m=yes || m=no\necho "called=yes header-is-env=$m" >> "$FAKE_CURL_LOG"\nexit 0\n');
  chmodSync(curl, 0o755);
  try { return fn(dir, curl); } finally { rmSync(dir, { recursive: true, force: true }); }
}

test('every cron plist command fails closed: without cron.env the job exits non-zero and sends nothing', () => {
  const commands = cronCommands();
  assert.ok(commands.length >= 1, 'no cron plist');
  const results = withFakeCurl((dir, curl) => commands.map(({ file, cmd }) => {
    // only the curl binary path is substituted (the fake); the env file path is the plist's own, absent on this computer
    const text = cmd.replace('/usr/bin/curl', curl);
    const log = join(dir, 'log');
    // NODE_ENV: the ProcessEnv type (Next's) requires it; nothing in the chain reads it
    const r = spawnSync('/bin/sh', ['-c', text], { env: { PATH: dir, FAKE_CURL_LOG: log, EXPECT: 'unit-test-token', NODE_ENV: 'test' }, encoding: 'utf8' });
    return { file, status: r.status, sent: existsSync(log) };
  }));
  assert.deepEqual(results.filter((r) => r.status === 0 || r.sent), [], 'a job that ran or sent without cron.env');
  for (const r of results) assert.notEqual(r.status, 0, `${r.file}: exit 0 without cron.env`);
});

test('every cron plist command sends the header from cron.env when the file holds the value', () => {
  const commands = cronCommands();
  const results = withFakeCurl((dir, curl) => {
    const envFile = join(dir, 'cron.env');
    writeFileSync(envFile, 'export CRON_SECRET=unit-test-token\n');
    return commands.map(({ file, cmd }, i) => {
      // two substitutions only: the env file path and the curl binary; the chain and the header are the plist's own
      const text = cmd.replace(ENV_FILE, `. ${envFile}`).replace('/usr/bin/curl', curl);
      const log = join(dir, `log-${i}`);
      const r = spawnSync('/bin/sh', ['-c', text], { env: { PATH: dir, FAKE_CURL_LOG: log, EXPECT: 'unit-test-token', NODE_ENV: 'test' }, encoding: 'utf8' });
      return { file, status: r.status, log: existsSync(log) ? readFileSync(log, 'utf8').trim() : 'no request' };
    });
  });
  assert.deepEqual(results.filter((r) => r.status !== 0 || r.log !== 'called=yes header-is-env=yes'), [], 'a job that did not send the env value');
});
