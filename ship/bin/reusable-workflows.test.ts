// SPDX-License-Identifier: MIT
// Deterministic contract, zero-node_modules entrypoint, and positive + planted-failure proof suite
// for Bedrock's reusable GitHub Actions workflows: basics.yml, drills.yml, and mistakes.yml.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkWorkflowPhysics } from '../../check/gates/v2/ci-physics.ts';
import { checkWorkflow, workflowJobs } from '../../check/teeth/workflow-and-lint-lock.ts';
import { checkWorkflowCredentials } from '../../check/teeth/workflow-credentials.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const WF_DIR = join(ROOT, '.github', 'workflows');
const BASICS_CLI = join(ROOT, 'ship', 'bin', 'siso-basics.ts');
const DRILLS_CLI = join(ROOT, 'check', 'truth', 'bin', 'siso-drills.ts');
const SIGN_IN_SITE = join(ROOT, 'check', 'truth', 'fixtures', 'sign-in-site', 'site.ts');
const SYNTHETIC_TOKEN = ['ghp', '_', 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8'].join('');
const GIT_ID = ['-c', 'user.name=bedrock-test', '-c', 'user.email=test@localhost.invalid'];

const TMP = mkdtempSync(join(tmpdir(), 'bedrock-reusable-wf-'));
after(() => rmSync(TMP, { recursive: true, force: true }));
let seq = 0;

interface InputSpec {
  readonly type: string;
  readonly default?: string;
  readonly required?: string;
  readonly description: string;
}

interface ParsedWorkflowCall {
  readonly name: string;
  readonly inputs: Readonly<Record<string, InputSpec>>;
  readonly hasSecrets: boolean;
  readonly hasOutputs: boolean;
  readonly permissions: Readonly<Record<string, string>>;
  readonly jobNames: readonly string[];
}

function unquote(raw: string): string {
  const s = raw.trim();
  if ((s.startsWith("'") && s.endsWith("'")) || (s.startsWith('"') && s.endsWith('"'))) {
    return s.slice(1, -1);
  }
  return s;
}

/** Deterministic parser for the workflow_call YAML contract (validates UTF-8, indentation, keys, inputs, permissions, jobs). */
function parseWorkflowCall(file: string, raw: Buffer): ParsedWorkflowCall {
  assert.ok(!raw.includes(0), `${file}: contains NUL byte`);
  const text = new TextDecoder('utf-8', { fatal: true }).decode(raw);
  assert.ok(text.trim().length > 0, `${file}: empty YAML`);
  assert.doesNotMatch(text, /^\t+/m, `${file}: tab indentation is invalid YAML`);

  const lines = text.split('\n');
  let name = '';
  let inOn = false;
  let inWorkflowCall = false;
  let inInputs = false;
  let currentInput = '';
  let hasSecrets = false;
  let hasOutputs = false;
  let inPerms = false;
  const inputs: Record<string, { type: string; default?: string; required?: string; description: string }> = {};
  const permissions: Record<string, string> = {};

  for (const fullLine of lines) {
    if (fullLine.trim() === '' || /^\s*#/.test(fullLine)) continue;
    // Strip inline comments that sit outside single-quoted strings.
    const line = fullLine.replace(/^([^'#]*(?:'[^']*'[^'#]*)*?)\s+#.*$/, '$1');
    const indent = /^ */.exec(line)?.[0].length ?? 0;

    if (indent === 0) {
      inOn = false;
      inWorkflowCall = false;
      inInputs = false;
      currentInput = '';
      inPerms = false;
      const top = /^([a-z0-9_-]+):\s*(.*)$/.exec(line);
      assert.ok(top !== null, `${file}: invalid top-level YAML line: ${line}`);
      const [, key = '', val = ''] = top;
      if (key === 'name') name = unquote(val);
      else if (key === 'on') inOn = true;
      else if (key === 'permissions') {
        if (val.trim() === '') inPerms = true;
        else permissions['*'] = unquote(val);
      }
      continue;
    }

    if (inPerms && indent === 2) {
      const m = /^ {2}([a-z0-9_-]+):\s*(.+)$/.exec(line);
      if (m?.[1] && m[2]) permissions[m[1]] = unquote(m[2]);
      continue;
    }

    if (inOn) {
      if (indent === 2) {
        inWorkflowCall = /^ {2}workflow_call:\s*$/.test(line);
        inInputs = false;
        currentInput = '';
      } else if (inWorkflowCall && indent === 4) {
        inInputs = /^ {4}inputs:\s*$/.test(line);
        if (/^ {4}secrets:\s*/.test(line)) hasSecrets = true;
        if (/^ {4}outputs:\s*/.test(line)) hasOutputs = true;
        currentInput = '';
      } else if (inInputs && indent === 6) {
        const m = /^ {6}([a-z0-9_-]+):\s*$/.exec(line);
        assert.ok(m?.[1] !== undefined, `${file}: invalid input key: ${line}`);
        currentInput = m[1];
        inputs[currentInput] = { type: '', description: '' };
      } else if (inInputs && currentInput !== '' && indent === 8) {
        const m = /^ {8}([a-z0-9_-]+):\s*(.*)$/.exec(line);
        assert.ok(m?.[1] !== undefined, `${file}: invalid input property: ${line}`);
        const entry = inputs[currentInput];
        assert.ok(entry !== undefined);
        const prop = m[1];
        const val = unquote(m[2] ?? '');
        if (prop === 'type') entry.type = val;
        else if (prop === 'default') entry.default = val;
        else if (prop === 'required') entry.required = val;
        else if (prop === 'description') entry.description = val;
      }
    }
  }

  const jobs = workflowJobs(text);
  assert.ok(jobs.length > 0, `${file}: parsed zero jobs`);
  return { name, inputs, hasSecrets, hasOutputs, permissions, jobNames: jobs.map((j) => j.name) };
}

function makeGitRepo(baseFiles: Readonly<Record<string, string>>, prFiles: Readonly<Record<string, string>>): {
  readonly repo: string;
  readonly base: string;
  readonly head: string;
} {
  const repo = join(TMP, `consumer-${++seq}`);
  mkdirSync(repo, { recursive: true });
  const git = (...args: string[]): string => {
    const r = spawnSync('git', [...GIT_ID, ...args], { cwd: repo, encoding: 'utf8' });
    assert.equal(r.status, 0, `git ${args.join(' ')} failed: ${r.stderr}`);
    return r.stdout.trim();
  };
  const writeAndCommit = (files: Readonly<Record<string, string>>, msg: string): string => {
    for (const [rel, body] of Object.entries(files)) {
      mkdirSync(dirname(join(repo, rel)), { recursive: true });
      writeFileSync(join(repo, rel), body);
    }
    git('add', '-A');
    git('commit', '-q', '-m', msg, '--allow-empty');
    return git('rev-parse', 'HEAD');
  };
  git('init', '-q', '-b', 'main');
  const base = writeAndCommit(baseFiles, 'base');
  const head = writeAndCommit(prFiles, 'pr');
  return { repo, base, head };
}

function signInServerSource(fault = ''): string {
  const opts = fault === '' ? '{ home, now: () => Date.now(), mail }' : `{ home, now: () => Date.now(), mail }, ${JSON.stringify(fault)}`;
  return [
    "import { scrypt } from 'node:crypto';",
    "import { writeFileSync } from 'node:fs';",
    `import { site } from ${JSON.stringify(SIGN_IN_SITE)};`,
    'void scrypt;',
    'const { PORT, SITE_URL: home, MAIL_URL, DB_FILE } = process.env;',
    "const mail = (to, text) => fetch(MAIL_URL, { method: 'POST', body: 'To: ' + to + '\\n' + text }).then((r) => r.ok, () => false);",
    `const { server, written } = site(${opts});`,
    "server.on('request', () => { writeFileSync(DB_FILE, written()); });",
    "server.listen(Number(PORT), '127.0.0.1');",
    "export const PAGES = ['POST /signup', 'POST /login', 'POST /logout', 'GET /me', 'POST /password', 'POST /forgot', 'POST /reset', 'POST /orders', 'GET /orders'];",
    '',
  ].join('\n');
}

test('reusable workflows preserve exact workflow_call contracts, least privilege, and zero legacy/private refs', () => {
  const expected: Readonly<Record<string, {
    readonly name: string;
    readonly job: string;
    readonly inputs: Readonly<Record<string, { readonly type: string; readonly default?: string; readonly required?: string }>>;
  }>> = {
    'basics.yml': {
      name: 'basics',
      job: 'basics',
      inputs: {
        'runs-on': { type: 'string', default: 'ubuntu-24.04' },
        'blob-cap': { type: 'number', default: '2097152' },
        mode: { type: 'string', default: 'block' },
      },
    },
    'drills.yml': {
      name: 'drills',
      job: 'drills',
      inputs: {
        run: { type: 'string', required: 'true' },
        setup: { type: 'string', default: '' },
        sparse: { type: 'string', default: '' },
        'runs-on': { type: 'string', default: 'ubuntu-24.04' },
        minutes: { type: 'number', default: '15' },
      },
    },
    'mistakes.yml': {
      name: 'mistakes',
      job: 'mistakes',
      inputs: {
        'runs-on': { type: 'string', default: 'ubuntu-24.04' },
        mode: { type: 'string', default: 'block' },
      },
    },
  };

  const repoOnlyRules = new Set(['workflow/missing-test', 'workflow/missing-verify', 'workflow/missing-typecheck', 'workflow/prove-live']);

  for (const [file, want] of Object.entries(expected)) {
    const rel = `.github/workflows/${file}`;
    const raw = readFileSync(join(WF_DIR, file));
    const text = raw.toString('utf8');
    const parsed = parseWorkflowCall(rel, raw);

    assert.equal(parsed.name, want.name, `${rel}: workflow name mismatch`);
    assert.deepEqual(parsed.jobNames, [want.job], `${rel}: job id must stay ${want.job} for required status checks`);
    assert.equal(parsed.hasSecrets, false, `${rel}: must not require secrets`);
    assert.equal(parsed.hasOutputs, false, `${rel}: must match output contract (none)`);
    assert.deepEqual(parsed.permissions, { contents: 'read' }, `${rel}: least-privilege contents: read required`);

    assert.deepEqual(Object.keys(parsed.inputs).toSorted(), Object.keys(want.inputs).toSorted(), `${rel}: input keys changed`);
    for (const [inputName, spec] of Object.entries(want.inputs)) {
      const actual = parsed.inputs[inputName];
      assert.ok(actual !== undefined, `${rel}: missing input ${inputName}`);
      assert.equal(actual.type, spec.type, `${rel}: input ${inputName} type mismatch`);
      assert.equal(actual.default, spec.default, `${rel}: input ${inputName} default mismatch`);
      assert.equal(actual.required, spec.required, `${rel}: input ${inputName} required flag mismatch`);
      assert.ok(actual.description.length > 0, `${rel}: input ${inputName} needs description`);
    }

    assert.doesNotMatch(text, /siso-ecosystem/i, `${rel}: must not reference siso-ecosystem`);
    assert.doesNotMatch(text, /\bpackages\/truth\/|\bpackages\/gates\/|\bbin\/siso\.ts\b/, `${rel}: must not reference legacy paths`);
    assert.doesNotMatch(text, /(?<!ship\/)\bbin\/siso-basics\.ts\b/, `${rel}: siso-basics must point to ship/bin/siso-basics.ts`);
    assert.match(text, /repository:\s*\$\{\{\s*job\.workflow_repository\s*\}\}/, `${rel}: must check out job.workflow_repository`);
    assert.match(text, /ref:\s*\$\{\{\s*job\.workflow_sha\s*\}\}/, `${rel}: must pin provider ref to job.workflow_sha`);
    assert.match(text, /runs-on:\s*\$\{\{\s*inputs\.runs-on\s*\}\}/, `${rel}: must honor caller runs-on input`);
    assert.match(text, /TZ:\s*UTC/, `${rel}: must pin TZ: UTC`);
    assert.match(text, /NODE_COMPILE_CACHE:/, `${rel}: must isolate NODE_COMPILE_CACHE`);

    assert.deepEqual(checkWorkflowPhysics(rel, text), [], `${rel}: failed ci-physics`);
    assert.deepEqual(checkWorkflowCredentials(rel, text), [], `${rel}: failed workflow-credentials`);
    assert.deepEqual(checkWorkflow(rel, text, null).filter((f) => !repoOnlyRules.has(f.rule)), [], `${rel}: failed workflow lock`);
  }

  const gitleaksCfg = readFileSync(join(ROOT, '.github', 'basics-gitleaks.toml'), 'utf8');
  assert.doesNotMatch(gitleaksCfg, /siso-ecosystem/i);
  assert.match(gitleaksCfg, /useDefault\s*=\s*true/);
});

test('every repo-relative script referenced by reusable workflows exists and runs with zero node_modules', () => {
  const referenced = new Set<string>();
  const scriptRe = /(?:siso-basics-engine|bedrock|\$BEDROCK)\/((?:ship|check|parts)\/[\w/.-]+\.ts)/g;
  for (const file of ['basics.yml', 'drills.yml', 'mistakes.yml']) {
    const text = readFileSync(join(WF_DIR, file), 'utf8');
    for (const m of text.matchAll(scriptRe)) {
      if (m[1]) referenced.add(m[1]);
    }
  }
  assert.deepEqual([...referenced].toSorted(), ['check/truth/bin/siso-drills.ts', 'ship/bin/siso-basics.ts']);

  const allBedrockEntries = [
    ...referenced,
    'check/truth/bin/siso-sign-in-drill.ts',
    'check/truth/bin/siso-pay-drill.ts',
    'check/truth/bin/siso-repeat-drill.ts',
    '.github/basics-gitleaks.toml',
  ];
  for (const rel of allBedrockEntries) {
    assert.ok(existsSync(join(ROOT, rel)), `referenced Bedrock file missing: ${rel}`);
  }

  // Simulate GitHub Actions provider checkout (parts/, check/, ship/, .github/, package.json with ZERO node_modules).
  const isolatedProvider = join(TMP, `provider-no-nm-${++seq}`);
  mkdirSync(isolatedProvider, { recursive: true });
  for (const entry of ['parts', 'check', 'ship', '.github', 'package.json']) {
    symlinkSync(join(ROOT, entry), join(isolatedProvider, entry));
  }
  assert.equal(existsSync(join(isolatedProvider, 'node_modules')), false);

  const basicsHelp = spawnSync(process.execPath, [join(isolatedProvider, 'ship', 'bin', 'siso-basics.ts'), '--help'], {
    encoding: 'utf8',
    env: { ...process.env, TZ: 'UTC' },
  });
  assert.equal(basicsHelp.status, 0, basicsHelp.stderr);
  assert.match(basicsHelp.stdout, /^usage: siso-basics\.ts /);

  const drillsHelp = spawnSync(process.execPath, [join(isolatedProvider, 'check', 'truth', 'bin', 'siso-drills.ts'), '--help'], {
    encoding: 'utf8',
    env: { ...process.env, TZ: 'UTC' },
  });
  assert.equal(drillsHelp.status, 0, drillsHelp.stderr);
  assert.match(drillsHelp.stdout, /^usage: siso-drills\.ts /);
});

test('basics.yml proof: passes clean consumer PR and blocks planted secret, workflow, conflict, and report mode', () => {
  const cleanPr = makeGitRepo(
    {
      'package.json': JSON.stringify({ name: 'clean-consumer', type: 'module', scripts: { test: 'node --test "src/*.test.mjs"' } }, null, 2),
      'src/app.mjs': 'export const add = (a, b) => a + b;\n',
      'src/app.test.mjs': "import assert from 'node:assert/strict';\nimport { test } from 'node:test';\nimport { add } from './app.mjs';\ntest('add', () => assert.equal(add(1, 2), 3));\n",
    },
    {
      'src/math.mjs': 'export const double = (n) => n * 2;\n',
      'src/math.test.mjs': "import assert from 'node:assert/strict';\nimport { test } from 'node:test';\nimport { double } from './math.mjs';\ntest('double', () => assert.equal(double(3), 6));\n",
    },
  );
  const cleanSummary = join(TMP, `basics-clean-${++seq}.md`);
  const cleanRes = spawnSync(process.execPath, [
    BASICS_CLI, '--repo', cleanPr.repo, '--base', cleanPr.base, '--blob-cap', '2097152', '--mode', 'block', '--summary', cleanSummary,
  ], { encoding: 'utf8', env: { ...process.env, TZ: 'UTC' } });
  assert.equal(cleanRes.status, 0, `expected clean PR pass:\n${cleanRes.stdout}\n${cleanRes.stderr}`);
  assert.match(cleanRes.stdout, /siso-basics: PASS \(0 error/);
  assert.match(readFileSync(cleanSummary, 'utf8'), /^## siso-basics: PASS/m);

  const cleanDrills = spawnSync(process.execPath, [DRILLS_CLI, cleanPr.repo, '--since', cleanPr.base], {
    encoding: 'utf8',
    env: { ...process.env, TZ: 'UTC' },
  });
  assert.equal(cleanDrills.status, 0, cleanDrills.stderr);
  assert.match(cleanDrills.stdout, /drills: nothing left to do/);

  // Planted-failure #1: real gitleaks catches secret token in PR diff and redacts it.
  const secretPr = makeGitRepo(
    { 'README.md': '# app\n' },
    { 'src/config.mjs': `export const apiToken = "${SYNTHETIC_TOKEN}";\n` },
  );
  const secretSummary = join(TMP, `basics-secret-${++seq}.md`);
  const secretRes = spawnSync(process.execPath, [
    BASICS_CLI, '--repo', secretPr.repo, '--base', secretPr.base, '--blob-cap', '2097152', '--mode', 'block', '--summary', secretSummary,
  ], { encoding: 'utf8', env: { ...process.env, TZ: 'UTC' } });
  assert.equal(secretRes.status, 1, `expected secret PR to fail:\n${secretRes.stdout}\n${secretRes.stderr}`);
  assert.match(secretRes.stdout, /FAIL \[secrets\/github-pat\] src\/config\.mjs:1/);
  assert.ok(!secretRes.stdout.includes(SYNTHETIC_TOKEN), 'stdout must never leak secret value');
  assert.ok(!readFileSync(secretSummary, 'utf8').includes(SYNTHETIC_TOKEN), 'summary must never leak secret value');

  // Planted-failure #2: workflow safety violation + conflict marker, plus report mode verification.
  const lawPr = makeGitRepo(
    { 'README.md': '# app\n' },
    {
      '.github/workflows/unsafe.yml': [
        'name: unsafe',
        'on:',
        '  pull_request_target:',
        'permissions: write-all',
        'jobs:',
        '  run:',
        '    runs-on: ubuntu-24.04',
        '    steps:',
        '      - uses: actions/checkout@v4',
        '      - run: echo ok',
        '',
      ].join('\n'),
      'notes.txt': '<<<<<<< HEAD\nleft\n=======\nright\n>>>>>>> branch\n',
    },
  );
  const lawSummary = join(TMP, `basics-law-${++seq}.md`);
  const lawBlock = spawnSync(process.execPath, [
    BASICS_CLI, '--repo', lawPr.repo, '--base', lawPr.base, '--blob-cap', '2097152', '--mode', 'block', '--summary', lawSummary,
  ], { encoding: 'utf8', env: { ...process.env, TZ: 'UTC' } });
  assert.equal(lawBlock.status, 1, lawBlock.stdout);
  assert.match(lawBlock.stdout, /FAIL \[workflows\/pull-request-target\]/);
  assert.match(lawBlock.stdout, /FAIL \[ci-physics\/floating-action-ref\]/);
  assert.match(lawBlock.stdout, /FAIL \[hygiene\/conflict-marker\]/);

  const lawReportSummary = join(TMP, `basics-report-${++seq}.md`);
  const lawReport = spawnSync(process.execPath, [
    BASICS_CLI, '--repo', lawPr.repo, '--base', lawPr.base, '--blob-cap', '2097152', '--mode', 'report', '--summary', lawReportSummary,
  ], { encoding: 'utf8', env: { ...process.env, TZ: 'UTC' } });
  assert.equal(lawReport.status, 0, lawReport.stderr);
  assert.match(readFileSync(lawReportSummary, 'utf8'), /^## siso-basics: REPORT-FINDINGS/m);
});

test('drills.yml proof: passes clean consumer sign-in app and fails planted auth bug (direct + --since)', () => {
  const pkgJson = JSON.stringify({ name: 'auth-consumer', type: 'module', scripts: { start: 'node src/server.mjs' } }, null, 2);

  // Clean consumer repo run through exact drills.yml shell invocation (`BEDROCK=... bash -euo pipefail -c "$RUN"`).
  const cleanAuth = makeGitRepo(
    { 'package.json': pkgJson, 'src/server.mjs': signInServerSource(), 'src/other.mjs': 'export const ok = 1;\n' },
    { 'src/other.mjs': 'export const ok = 2;\n' },
  );
  const drillsCmd = 'node "$BEDROCK/check/truth/bin/siso-drills.ts" .';
  const cleanDrill = spawnSync('bash', ['-euo', 'pipefail', '-c', drillsCmd], {
    cwd: cleanAuth.repo,
    encoding: 'utf8',
    env: { ...process.env, TZ: 'UTC', BEDROCK: ROOT },
  });
  assert.equal(cleanDrill.status, 0, `expected clean sign-in drill pass:\n${cleanDrill.stdout}\n${cleanDrill.stderr}`);
  const rightCount = /sign-in-drill: all (\d+) right/.exec(cleanDrill.stdout);
  assert.ok(rightCount !== null && Number(rightCount[1]) >= 20, `expected >= 20 passing sign-in checks:\n${cleanDrill.stdout}`);
  assert.match(cleanDrill.stdout, /drills: nothing left to do/);

  // Planted-failure consumer repo: auth server drops HttpOnly/SameSite flags ('bare-cookie').
  const badAuth = makeGitRepo(
    { 'package.json': pkgJson, 'src/server.mjs': signInServerSource() },
    { 'src/server.mjs': signInServerSource('bare-cookie') },
  );
  const badDrill = spawnSync('bash', ['-euo', 'pipefail', '-c', drillsCmd], {
    cwd: badAuth.repo,
    encoding: 'utf8',
    env: { ...process.env, TZ: 'UTC', BEDROCK: ROOT },
  });
  assert.equal(badDrill.status, 1, `expected planted auth bug to fail drills.yml:\n${badDrill.stdout}\n${badDrill.stderr}`);
  assert.match(badDrill.stdout, /WRONG {2}the cookie:/);
  assert.match(badDrill.stdout, /drills: red until the program does these right: the cookie/);

  // Also prove basics.yml's --since step catches the planted PR regression on touched sign-in code.
  const sinceFail = spawnSync(process.execPath, [DRILLS_CLI, badAuth.repo, '--since', badAuth.base], {
    encoding: 'utf8',
    env: { ...process.env, TZ: 'UTC' },
  });
  assert.equal(sinceFail.status, 1, `expected --since drill to catch planted auth regression:\n${sinceFail.stdout}\n${sinceFail.stderr}`);
  assert.match(sinceFail.stdout, /WRONG {2}the cookie:/);
});

test('mistakes.yml proof: passes clean PR and fails planted locking migration + symlink-broken CLI from git objects', () => {
  const cleanPr = makeGitRepo(
    { 'README.md': '# service\n' },
    {
      'db/migrations/001_init.sql': 'CREATE TABLE items (id bigint PRIMARY KEY, name text NOT NULL);\n',
      'src/cli.mjs': [
        "import { realpathSync } from 'node:fs';",
        "import { resolve } from 'node:path';",
        "import { fileURLToPath } from 'node:url';",
        'function main() { return 0; }',
        'if (process.argv[1] && realpathSync(resolve(process.argv[1])) === realpathSync(fileURLToPath(import.meta.url))) main();',
        '',
      ].join('\n'),
      'src/client.mjs': 'export const load = (url, signal) => fetch(url, { signal });\n',
    },
  );
  // Delete working-tree source files to match mistakes.yml's `filter: tree:0` + `sparse-checkout: .github`.
  rmSync(join(cleanPr.repo, 'db'), { recursive: true, force: true });
  rmSync(join(cleanPr.repo, 'src'), { recursive: true, force: true });

  const cleanSummary = join(TMP, `mistakes-clean-${++seq}.md`);
  const cleanRes = spawnSync(process.execPath, [
    BASICS_CLI, '--repo', cleanPr.repo, '--base', cleanPr.base, '--only', 'mistakes', '--mode', 'block', '--summary', cleanSummary,
  ], { encoding: 'utf8', env: { ...process.env, TZ: 'UTC' } });
  assert.equal(cleanRes.status, 0, `expected clean mistakes PR pass:\n${cleanRes.stdout}\n${cleanRes.stderr}`);
  assert.match(cleanRes.stdout, /siso-basics: PASS \(0 error/);
  assert.match(readFileSync(cleanSummary, 'utf8'), /^## siso-basics: PASS/m);

  // Planted-failure PR: locking migration + never-starts CLI guard, read purely from git history (files removed from worktree).
  const badPr = makeGitRepo(
    { 'README.md': '# service\n' },
    {
      'db/migrations/002_lock.sql': 'ALTER TABLE orders ALTER COLUMN email SET NOT NULL;\n',
      'src/start.mjs': 'if (process.argv[1] === import.meta.filename) main();\n',
    },
  );
  rmSync(join(badPr.repo, 'db'), { recursive: true, force: true });
  rmSync(join(badPr.repo, 'src'), { recursive: true, force: true });

  const badSummary = join(TMP, `mistakes-bad-${++seq}.md`);
  const badBlock = spawnSync(process.execPath, [
    BASICS_CLI, '--repo', badPr.repo, '--base', badPr.base, '--only', 'mistakes', '--mode', 'block', '--summary', badSummary,
  ], { encoding: 'utf8', env: { ...process.env, TZ: 'UTC' } });
  assert.equal(badBlock.status, 1, `expected planted mistakes to fail:\n${badBlock.stdout}\n${badBlock.stderr}`);
  assert.match(badBlock.stdout, /FAIL \[mistakes\/locks-the-table\] db\/migrations\/002_lock\.sql:1/);
  assert.match(badBlock.stdout, /FAIL \[mistakes\/never-starts\] src\/start\.mjs:1/);
  assert.match(readFileSync(badSummary, 'utf8'), /^## siso-basics: FAIL/m);

  const reportSummary = join(TMP, `mistakes-report-${++seq}.md`);
  const badReport = spawnSync(process.execPath, [
    BASICS_CLI, '--repo', badPr.repo, '--base', badPr.base, '--only', 'mistakes', '--mode', 'report', '--summary', reportSummary,
  ], { encoding: 'utf8', env: { ...process.env, TZ: 'UTC' } });
  assert.equal(badReport.status, 0, badReport.stderr);
  assert.match(readFileSync(reportSummary, 'utf8'), /^## siso-basics: REPORT-FINDINGS/m);
});
