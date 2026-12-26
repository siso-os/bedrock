#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// bedrock-bench: ONE unified 7-dimension benchmark & scorecard CLI for any repository.
// Exit: 0 pass, 1 score below --min-score, 2 bad usage or unreadable target.
import { realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unifiedBenchMain } from '../../check/bench/index.ts';

export const main = unifiedBenchMain;

if (process.argv[1] !== undefined && realpathSync(resolve(process.argv[1])) === realpathSync(fileURLToPath(import.meta.url))) {
  process.stdout.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EPIPE') process.exit(0);
    throw err;
  });
  process.exitCode = unifiedBenchMain(process.argv.slice(2));
}
