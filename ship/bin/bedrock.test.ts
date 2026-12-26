// SPDX-License-Identifier: MIT
// CLI tests for ship/bin/bedrock.ts and ship/bin/bedrock-bench.ts (shebang, symlink safety, verbs, exit codes).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { isRecord, parseJson } from '../../parts/contract/contract.api.ts';
import { bedrockMain } from './bedrock.ts';
import { main as benchMain } from './bedrock-bench.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const BENCH_CLI = join(REPO_ROOT, 'ship/bin/bedrock-bench.ts');
const BEDROCK_CLI = join(REPO_ROOT, 'ship/bin/bedrock.ts');
const TMP = mkdtempSync(join(tmpdir(), 'bedrock-cli-test-'));
after(() => rmSync(TMP, { recursive: true, force: true }));

test('ship/bin/bedrock-bench.ts has shebang, exports main, and works through a symlink', () => {
  assert.ok(readFileSync(BENCH_CLI, 'utf8').startsWith('#!/usr/bin/env node\n'));
  let out = '';
  assert.equal(benchMain(['--help'], { out: (s) => { out += s; }, err: () => {} }), 0);
  assert.match(out, /^usage: bedrock-bench/);

  const link = join(TMP, 'bedrock-bench-link.ts');
  symlinkSync(BENCH_CLI, link);
  const res = spawnSync(process.execPath, [link, '--help'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env: { ...process.env, TZ: 'UTC' },
  });
  assert.equal(res.status, 0, res.stderr);
  assert.match(res.stdout, /^usage: bedrock-bench/);
});

test('ship/bin/bedrock.ts supports --help, --json, parts, scars, and unknown verb exit 2', () => {
  assert.ok(readFileSync(BEDROCK_CLI, 'utf8').startsWith('#!/usr/bin/env node\n'));

  const run = (args: readonly string[]): { readonly status: number; readonly stdout: string; readonly stderr: string } => {
    let stdout = '';
    let stderr = '';
    const status = bedrockMain(args, { out: (s) => { stdout += s; }, err: (s) => { stderr += s; } });
    return { status, stdout, stderr };
  };

  assert.equal(run(['--help']).status, 0);
  const info = run(['--json']);
  assert.equal(info.status, 0);
  const infoObj = parseJson(info.stdout);
  assert.ok(isRecord(infoObj) && infoObj['name'] === '@siso-os/bedrock');

  const parts = run(['parts', '--json']);
  assert.equal(parts.status, 0);
  const partsObj = parseJson(parts.stdout);
  assert.ok(isRecord(partsObj) && partsObj['count'] === 6);

  const scars = run(['scars', '--json']);
  assert.equal(scars.status, 0, scars.stderr);
  const scarsObj = parseJson(scars.stdout);
  assert.ok(isRecord(scarsObj) && Number(scarsObj['total']) > 0);

  assert.equal(run(['no-such-verb']).status, 2);
});
