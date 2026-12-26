#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// bedrock: thin CLI dispatcher for the SISO Labs Bedrock code kernel.
// Verbs: bench, check, parts, scars, site-facts, --help, --json.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unifiedBenchMain } from '../../check/bench/index.ts';
import { isRecord, parseJson } from '../../parts/contract/contract.api.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const USAGE = [
  'usage: bedrock <command> [options]',
  '',
  'commands:',
  '  bench [dir] [--fast|--full] [--json] [--agent] [--min-score N]  Run unified 7-dimension scorecard',
  '  check [--root <dir>]                                            Run repo layout, layer DAG, and privacy guard',
  '  parts [--json]                                                  List Layer-0 zero-dep runtime parts',
  '  scars [--json]                                                  List SCARS.json planted-bug guards',
  '  site-facts [--check|--stdout]                                   Emit or verify site-facts.json',
  '',
  'options:',
  '  --help, -h   Show this help message',
  '  --json       Emit machine-readable JSON output',
  '',
].join('\n');

interface BedrockIo {
  readonly out: (s: string) => void;
  readonly err: (s: string) => void;
}
const DEFAULT_IO: BedrockIo = {
  out: (s) => { process.stdout.write(s); },
  err: (s) => { process.stderr.write(s); },
};

function runPython(scriptRel: string, args: readonly string[], io: BedrockIo): number {
  const script = join(REPO_ROOT, scriptRel);
  const res = spawnSync('python3', [script, ...args], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    env: { ...process.env, TZ: 'UTC', PYTHONDONTWRITEBYTECODE: '1' },
  });
  if (res.stdout) io.out(res.stdout);
  if (res.stderr) io.err(res.stderr);
  return res.status ?? 1;
}

function listParts(jsonMode: boolean, io: BedrockIo): number {
  const partsDir = join(REPO_ROOT, 'parts');
  const entries = readdirSync(partsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('.'))
    .map((d) => {
      const dir = join(partsDir, d.name);
      return {
        name: d.name,
        path: `parts/${d.name}`,
        hasAppPlug: existsSync(join(dir, 'app.ts')),
        hasIndex: existsSync(join(dir, 'index.ts')),
      };
    })
    .toSorted((a, b) => a.name.localeCompare(b.name));
  if (jsonMode) {
    io.out(`${JSON.stringify({ schema: 'siso.bedrock-parts/1', count: entries.length, parts: entries }, null, 2)}\n`);
  } else {
    io.out(`Bedrock Layer-0 parts (${entries.length}, zero runtime deps):\n`);
    for (const p of entries) {
      io.out(`  - ${p.path}${p.hasAppPlug ? ' (app plug)' : ''}\n`);
    }
  }
  return 0;
}

function listScars(jsonMode: boolean, io: BedrockIo): number {
  const scarsFile = join(REPO_ROOT, 'SCARS.json');
  if (!existsSync(scarsFile)) {
    io.err('bedrock: SCARS.json not found\n');
    return 1;
  }
  const parsed = parseJson(readFileSync(scarsFile, 'utf8'));
  const rawList = isRecord(parsed) && Array.isArray(parsed['scars']) ? parsed['scars'] : [];
  const rows = rawList.filter(isRecord).map((row) => {
    const id = typeof row['id'] === 'string' ? row['id'] : 'SCAR';
    const title = typeof row['title'] === 'string' ? row['title'] : '';
    const guard = typeof row['machineGuard'] === 'string' ? row['machineGuard'] : '';
    const plant = isRecord(row['plant']) && typeof row['plant']['file'] === 'string' ? row['plant']['file'] : '';
    return {
      id,
      title,
      machineGuard: guard,
      guardExists: guard !== '' && existsSync(join(REPO_ROOT, guard)),
      plantFile: plant,
      plantExists: plant !== '' && existsSync(join(REPO_ROOT, plant)),
    };
  });
  if (jsonMode) {
    io.out(`${JSON.stringify({ schema: 'siso.scars-summary/1', total: rows.length, scars: rows }, null, 2)}\n`);
  } else {
    io.out(`Bedrock scars (${rows.length}):\n`);
    for (const s of rows) {
      const ok = s.guardExists && s.plantExists ? 'OK' : 'MISSING';
      io.out(`  [${ok}] ${s.id}: ${s.title}\n`);
    }
  }
  return rows.every((s) => s.guardExists && s.plantExists) ? 0 : 1;
}

export function bedrockMain(argv: readonly string[], io: BedrockIo = DEFAULT_IO): number {
  const [cmd, ...rest] = argv;
  if (cmd === undefined || cmd === '--help' || cmd === '-h' || cmd === 'help') {
    io.out(USAGE);
    return 0;
  }
  if (cmd === '--json') {
    const info = {
      schema: 'siso.bedrock-cli/1',
      name: '@siso-os/bedrock',
      verbs: ['bench', 'check', 'parts', 'scars', 'site-facts'],
    };
    io.out(`${JSON.stringify(info, null, 2)}\n`);
    return 0;
  }
  if (cmd === 'bench') return unifiedBenchMain(rest, io);
  if (cmd === 'check') return runPython('ship/bin/check-repo.py', rest, io);
  if (cmd === 'parts') return listParts(rest.includes('--json'), io);
  if (cmd === 'scars') return listScars(rest.includes('--json'), io);
  if (cmd === 'site-facts') return runPython('ship/bin/emit-site-facts.py', rest, io);
  io.err(`bedrock: unknown command "${cmd}"\n${USAGE}`);
  return 2;
}

export const main = bedrockMain;

if (process.argv[1] !== undefined && realpathSync(resolve(process.argv[1])) === realpathSync(fileURLToPath(import.meta.url))) {
  process.stdout.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EPIPE') process.exit(0);
    throw err;
  });
  process.exitCode = bedrockMain(process.argv.slice(2));
}
