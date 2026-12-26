// SPDX-License-Identifier: MIT
// The kit door: federated repo laws, ratchet codemods, toolchain probes, patch rails, provenance gates, and extension slots.
export { BOOT_FILES, checkLaws, LIMITS, repoFiles, ROLES, shardOf } from './laws.ts';
export type { LawFinding, Role } from './laws.ts';
export { adoptRule, BASELINE_FILE, checkRatchet, countViolations, parseBaseline, planCodemod, readTree, runSync as ratchetSync, serializeBaseline, shrinkBaseline, syncFiles, treeDigest, validateRules, writeInside } from './ratchet-codemod.ts';
export type { Baseline as RatchetBaseline, Counts as RatchetCounts, Edit as CodemodEdit, Regression as RatchetRegression, Rule as RatchetRule, SyncInput, SyncResult } from './ratchet-codemod.ts';
export { TOOLCHAIN, defaultProbe, installHint, main as toolchainMain, probeToolchain, requireTools, toolchainReport } from './toolchain.ts';
export type { LicenseFence, ProbeResult, ToolProbeFn, ToolSpec, ToolStatus, ToolchainTrack } from './toolchain.ts';
export {
  PATCH_SCHEMA, applyPatchesToDisposableCopy, buildReturnPathPacket, parseHomeSums,
  reconcilePatchesWithHomeSums, sha256Bytes, validatePatchManifest, verifyAndApplyPatchContent,
} from './patch-rail.ts';
export type {
  AppliedPatch, ApplyOptions, HomeSum, PatchError, PatchErrorCode, PatchFailure, PatchManifest,
  PatchOutcome, PatchReceipt, Reconciliation, Replacement, ReturnPathHit, ReturnPathOptions,
  ReturnPathPacket, ReturnPathResult,
} from './patch-rail.ts';
export { checkBrandAllowRatchet, evaluateReleaseAudience, parsePartnerLedger } from './provenance-gate.ts';
export type {
  PartnerLedger, PartnerPair, ProvenanceClass, RatchetVerdict, ReleaseCode, ReleaseFile,
  ReleaseFinding, ReleaseInput, ReleaseVerdict,
} from './provenance-gate.ts';
export {
  LEASHES, SlotValidationError, createSlotRegistry, evaluatePolicy, mergeAccessTable, validateHostSlots,
} from './extension-slots.ts';
export type {
  AccessExtensionSlot, AccessRow, AccessTable, AgentBudgetSlot, AskProviderSlot, AtlasPanelSlot,
  AuthAppSlot, ErpColumn, HostSlotRegistry, HostSlotsConfig, HostSlotsOptions, HostTestSuiteSlot,
  Leash, PolicyHooksSlot, PolicyQuestion, RegionConfigSlot, RoleAgentSlot, SlotContext,
  SlotFinding, SlotFindingCode, WebhookSlot,
} from './extension-slots.ts';
