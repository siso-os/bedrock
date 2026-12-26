// SPDX-License-Identifier: MIT
// Enforcement plane constants shared by check/teeth lock checks (decoupled from Agent OS hooks).
const BASH = ['live-and-secret-guard', 'generated-file-guard', 'worktree-guard', 'tamper-guard'] as const;
export const GUARDS = [...BASH, 'bash-guard', 'stop-verify'] as const;
export type Guard = (typeof GUARDS)[number];

const READ_GUARDS = ['live-and-secret-guard'] as const;
const WRITE_GUARDS = ['generated-file-guard'] as const;

export const PLANE: Readonly<Record<string, readonly Guard[]>> = {
  Bash: ['bash-guard'],
  Read: READ_GUARDS,
  Grep: READ_GUARDS,
  Glob: READ_GUARDS,
  Write: WRITE_GUARDS,
  Edit: WRITE_GUARDS,
  MultiEdit: WRITE_GUARDS,
  NotebookEdit: WRITE_GUARDS,
};

export const ENFORCEMENT_PLANE: readonly string[] = [
  '.github/', '.git/hooks/', '.git/config', '.gitattributes',
  'layers.json', 'SOURCES.json', 'SCARS.json', 'site-facts.json', '.gitleaks.toml',
  'check/lint/', 'check/gates/', 'check/teeth/', 'check/testloop/', 'check/formal/',
  'check/truth/', 'check/docgc/', 'check/engine/', 'check/vaccines/', 'check/bench/',
  'parts/contract/secret-patterns.ts',
  'ship/bin/check-repo.py', 'ship/bin/emit-site-facts.py', 'ship/bin/bedrock-bench.ts',
  'docs/receipts/',
];
