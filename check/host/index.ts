// SPDX-License-Identifier: MIT
// The host probe door: read-only probes of the machine a check runs on (tool lookup, git reads, light TS source walk).
// Disk and host-pressure operations live in siso-os/bedrock-machine (ADR-012).
export { askOnce, findHostTool, findOnPath, formatProbe, probeTool } from './tool-probe.ts';
export type { MiseInstall, ToolProbe, ToolStatus } from './tool-probe.ts';
export { keptRun, upwards } from './kept-run.ts';
export type { Said } from './kept-run.ts';
export { askGitHub, type Ask } from './github.ts';
export { checkoutTree, gitRead, revParseCommit, safeRepoPath } from './git-read.ts';
export { importClosures, isSourceTs, lineAt, moduleInfo, stripCode, TEST_FILE, walkTs } from './ts-source.ts';
export type { ModuleInfo } from './ts-source.ts';
