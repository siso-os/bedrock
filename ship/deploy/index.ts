// SPDX-License-Identifier: MIT
// The deploy door: release gate state machine, crash recovery decision core, pull-deploy manifest helpers,
// shadow traffic diff, and signed release receipts.
export { activeLevels, broken, CONFIG_LIMITS, createGate, DRIFT_CAP, enabled, FORWARD, HB_LIMIT, initial, INVARIANTS, KILL_OFF, KINDS, killedFor, loadReleaseConfig, parseReleaseConfig, SAFE_CONFIG, SPEC_TARGET, step, syncKillSwitch, WAYS_BACK } from './release-gate.ts';
export type { ConfigLoad, Context, Event, Fault, Fence, Gate, KillSwitch, Kind, ReleaseConfig, State, Step, Target } from './release-gate.ts';
export { askReleaseCrashCore, decideReleaseCrash, isReleaseFrameValid, releaseFrameChecksum } from './release-crash.ts';
export type { ReleaseCrashAnswer, ReleaseCrashDiskState, ReleaseCrashInput } from './release-crash.ts';
export { fetchWithRetry, parseDeployConfig, pollOnce as pullDeploy, rollback as pullDeployRollback, withDeployEvent } from './pull-deploy.ts';
export type { DeployConfig, PollResult } from './pull-deploy.ts';
export { diffSamples, renderNginxMirror, renderShadowWorker, shadowDiff as shadowMirror } from './swarm-and-shadow.ts';
export { evaluateReleaseReceipt, signReleaseRun } from './release-receipt.ts';
export type { ReleaseRun, ReleaseStep, ReleaseWanted, SignedRelease } from './release-receipt.ts';
export { evaluateCutoverEvidence, evaluateRestartContinuity } from '../../check/rewrite-gates/index.ts';
export type {
  CutoverInput,
  EntryClass,
  GateVerdict,
  ReceiverSample,
  RegistryEntry,
  RestartInput,
  SettingDisposition,
  StepReceipt,
} from '../../check/rewrite-gates/index.ts';
export { runMultistreamGate } from '../../check/vaccines/index.ts';
export type { MultistreamEvidence } from '../../check/vaccines/index.ts';
