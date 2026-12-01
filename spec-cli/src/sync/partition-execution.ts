import type { TestPathEvidenceBinding } from './cross-freeze-approval.js'
import type { P0ReviewDiagnostic } from './behavior-review-challenge.js'
import type { StageDraftMaterialRequest } from './stage-worktree.js'
import { setImmediate as yieldToControl } from 'node:timers/promises'
import { readStageDraft, stageWorktree, STAGE_READING_INSTRUCTIONS } from './stage-worktree.js'
import { posix, sep } from 'node:path'
import { configPath, parseCodeEntry } from '@spexcode/spec-core'
import { buildContractGraph, contractReferences, parseContract, parseFrontmatter, parseParts } from '@spexcode/spec-core/contracts'
import { analyzeCodeBehavior, CodeBehaviorCrossFreezeAuthorRejectedError, CodeBehaviorReviewRepairError, CodeBehaviorAuthorEvidenceError, compositionConflictPaths, deriveBehaviorAuthorization, partitionBehaviorChangedPaths, uncoveredCompositionConflicts, verifyBehaviorReadBasis } from './code-behavior.js'
import type { CodeBehaviorApprovalBinding, CodeBehaviorApprovalInput, CodeBehaviorCheckpoints, CodeBehaviorInput, CodeBehaviorContinuation, CodeBehaviorMaterialRequest, CodeBehaviorReviewReference } from './code-behavior.js'
import { elaborationSchema, outputErrors } from './elaboration-schema.js'
import { elaborate, freezeElaborationInput, implementationFinding, inspectElaborationGaps, verifyElaborationDraftCache, projectElaborationFlowReadiness, sealPartitionedElaboration, partitionSealRepairContext } from './elaboration.js'
import type { Contract, ContractFinding, ContractItem, Verification } from '@spexcode/spec-core/contracts'
import { sameContractBusinessMeaning } from './contract-evolution.js'
import { ELABORATION_BOUNDARIES, ELABORATION_GENERATION_GUIDANCE, READONLY_SPEC_REPAIR_RENDER_BASE, partitionedElaborationCoverageMatches, partitionedElaborationInputDigest } from './elaboration-types.js'
import type { AnalysisOnlyPartitionEvidence, Applicability, ElaborationGapRepair, ElaborationGapReviewCheckpoint, ElaborationGapReviewEvidence, ElaborationApprovalRequest, ElaborationCrossFreezeAuthor, ElaborationCrossFreezeAuthorProof, ElaborationInput, ElaborationResult, ElaborationRunner, ElaborationTrace, ElaborationSessionRequest, ElaborationSessionResult, ElaborationChange, ElaborationRepairSeed, ElaborationRepairDiagnostics, ElaborationDraft, ElaborationDraftMaterial, InheritedAuthoredParentScope, ReadonlySpecRepair, VerificationOwnershipProjection } from './elaboration-types.js'
import { elaborationTargetBindings, projectVerificationTable, withoutVerificationTables, readonlyFactRepairPreservesTarget, targetHasCurrentChanges } from './elaboration-markdown.js'
import { actualTreeDiff, isHostPrivatePath, verifyCandidate } from './candidate.js'
import type { CandidateChanges } from './candidate.js'
import { freezeGenerationCandidate, freezeGenerationInput, generationBrief, generationStageTree, implementationRepairContext, runGeneration } from './generation.js'
import type { GenerationReadCache } from './generation.js'
import type { GenerationInput, GenerationOptions, GenerationResult, RetainedCandidateRepairSource } from './generation-types.js'
import type { BlobRef, CandidateRef, ComposedInputRef } from './operation-types.js'
import { contentHash, readEvidence, readObject, readTree, validateRepositoryPath, verifySnapshot, writeEvidence } from './snapshot.js'
import { isUtf8Text } from './composition.js'
import { readFrozenContracts } from './frozen-contracts.js'
import { validateFrozenAnchors } from './frozen-anchors.js'
import { projectSyncPartition, rawOnlyInterfaceSeedEvidence } from './partitioning.js'
import { historicalOwnerPaths, historicalRetiredIds, obligationPaths, projectPriorContext } from './prior-context.js'
import type { RawOnlyInterfaceSeedDescendant, RawOnlyInterfaceSeedEvidence, SyncPartition, SyncPartitionPlan } from './partitioning.js'
import type { CodeBehaviorAnalysis, CodeBehaviorEvidence } from './writeback-types.js'
import type { HistoricalCoverageCheck } from './historical-coverage.js'

type PartitionSealRepair = { prior: Omit<ElaborationResult, 'contracts' | 'graph' | 'coverage'>; repair: ReadonlySpecRepair; priorInput?: ElaborationInput; wholeFileSourcePaths?: string[] }
export type PartitionCheckpoints = {
  load<T>(key: string): T | null
  historicalCoverage?(digest: string): HistoricalCoverageCheck
  loadCandidateReviewRepair?(key: string, plan: SyncPartitionPlan, input: GenerationInput, candidate: NonNullable<GenerationResult['candidate']>, cache: GenerationReadCache): Promise<GenerationInput['reviewRepair'] | null>
  loadCrossFreezeImplementationPlan?(key: string, input: ImplementationPlanBasis, marker?: ImplementationPlanInheritance): { native: ElaborationSessionResult; trace: ElaborationTrace; proof: ImplementationPlanInheritance } | null
  loadCrossFreezeBuilder?(key: string, plan: SyncPartitionPlan, input: GenerationInput, request: ElaborationSessionRequest, existing?: GenerationResult['inheritedBuilder']): ReturnType<NonNullable<GenerationOptions['loadBuilder']>>
  loadCompletedCandidateReview?(key: string, plan: SyncPartitionPlan, input: GenerationInput, candidate: NonNullable<GenerationResult['candidate']>, builders: readonly ElaborationTrace[], current: Omit<GenerationResult, 'candidateFiles'> | undefined, cache: GenerationReadCache, specWritePaths: readonly string[]): Omit<GenerationResult, 'candidateFiles'> | null
  elaborationDraftTagged?(key: string, result: Omit<ElaborationResult, 'contracts' | 'graph' | 'coverage'>): boolean
  loadBehaviorDraftMaterial?(key: string, planDigest: string, purpose: string, schemaDigest: string, inputDigest: string, request: CodeBehaviorMaterialRequest, existingDraft?: ElaborationDraft): ElaborationDraftMaterial | null | Promise<ElaborationDraftMaterial | null>
  loadCrossFreezeBehaviorAuthor?(key: string, plan: SyncPartitionPlan, partition: SyncPartition, inputDigest: string, binding: CodeBehaviorApprovalBinding, existing?: CodeBehaviorAnalysis['crossFreezeAuthor']): ReturnType<NonNullable<CodeBehaviorCheckpoints['loadCrossFreezeAuthor']>>
  replayBehaviorDraft?: CodeBehaviorCheckpoints['replayDraft']
  loadBehaviorContinuation?(key: string, planDigest: string, inputDigest: string, analysisSchemaDigest: string): CodeBehaviorContinuation | null
  loadBehaviorReviewFeedback?(key: string, planDigest: string, inputDigest: string): CodeBehaviorReviewReference | null
  loadAcceptedAnalysis?(key: string, plan: SyncPartitionPlan, inputDigest: string, binding: CodeBehaviorApprovalBinding): CodeBehaviorAnalysis | null
  continueAfterSettledGrokExit?(error: unknown): boolean
  auditP0Approvals?(plan: SyncPartitionPlan): P0ApprovalAudit | Promise<P0ApprovalAudit>
  authenticateAnalysisOnly?(plan: SyncPartitionPlan, evidence: CodeBehaviorEvidence, owners: readonly AnalysisOnlyPartitionEvidence[]): boolean
  loadCrossFreezeElaborationAuthor?(key: string, plan: SyncPartitionPlan, partition: SyncPartition, input: ElaborationInput, inputDigest: string, existing?: ElaborationCrossFreezeAuthorProof, authorRequest?: () => ElaborationApprovalRequest): Promise<ElaborationCrossFreezeAuthor | null>
  authenticateCrossFreezeElaboration?(result: Omit<ElaborationResult, 'contracts' | 'graph' | 'coverage'>): boolean
  loadAcceptedElaboration?(key: string, binding: NonNullable<ElaborationInput['partitionBinding']>, inputDigest: string): Omit<ElaborationResult, 'contracts' | 'graph' | 'coverage'> | null
  loadAcceptedInterfaceSeed?(key: string, binding: NonNullable<ElaborationInput['partitionBinding']>, inputDigest: string): Omit<ElaborationResult, 'contracts' | 'graph' | 'coverage'> | null
  loadElaborationDraftMaterial?(key: string, binding: NonNullable<ElaborationInput['partitionBinding']>, schemaDigest?: string, request?: StageDraftMaterialRequest): ElaborationDraftMaterial | null | Promise<ElaborationDraftMaterial | null>
  loadElaborationDraft?(key: string, binding: NonNullable<ElaborationInput['partitionBinding']>, schemaDigest?: string, repairInputDigest?: string): ElaborationDraft | null
  loadElaborationRepairSeed?(key: string, binding: NonNullable<ElaborationInput['partitionBinding']>, inputDigest: string): ElaborationRepairSeed | null
  loadElaborationRepairDiagnostics?(key: string, binding: NonNullable<ElaborationInput['partitionBinding']>, inputDigest: string): ElaborationRepairDiagnostics | null
  readonlyFactRepairSource?(key: string, repair: ReadonlySpecRepair): boolean
  loadReadonlySpecRepair?(key: string, binding: NonNullable<ElaborationInput['partitionBinding']>, inputDigest: string, localInput: ElaborationInput): PartitionSealRepair | null | Promise<PartitionSealRepair | null>
  loadPartitionSealRepair?(key: string, binding: NonNullable<ElaborationInput['partitionBinding']>, inputDigest: string, input: ElaborationInput): PartitionSealRepair | null | Promise<PartitionSealRepair | null>
  loadGapRepair?(key: string, binding: NonNullable<ElaborationInput['partitionBinding']>, inputDigest: string): { prior: Omit<ElaborationResult, 'contracts' | 'graph' | 'coverage'>; repair: ElaborationGapRepair } | null | Promise<{ prior: Omit<ElaborationResult, 'contracts' | 'graph' | 'coverage'>; repair: ElaborationGapRepair } | null>
  save(key: string, value: unknown): BlobRef
}
export type P0ApprovalSource = { operationId: string; attemptId: string; checkpointRef: BlobRef; resultRef: BlobRef }
type P0ApprovalDecision = { source: P0ApprovalSource } & (
  | { status: 'reused'; analysis: CodeBehaviorAnalysis; authenticatedOrigin: { operationId: string; attemptId: string } }
  | { status: 'invalidated'; reason: string; evidence: BlobRef[] }
  | { status: 'blocked'; reason: string }
)
export type P0ApprovalCheck = (input: CodeBehaviorApprovalInput) => P0ApprovalDecision
export type P0ApprovalAudit = ReadonlyMap<string, P0ApprovalCheck>
export class P0ApprovalEvidenceError extends Error {
  readonly code = 'p0_approval_evidence_invalid'
  constructor(message: string, readonly auditRef: BlobRef) { super(message) }
}
export type PartitionAnalysisFailure = { partitionId: string; code: string; message: string; error?: unknown }
export type PartitionAnalysisFailures = { planDigest: string; failures: PartitionAnalysisFailure[] }
const within = (path: string, paths: readonly string[]): boolean => paths.some(parent => path === parent || path.startsWith(`${parent}/`))
const unique = (values: readonly string[]): string[] => [...new Set(values)].sort()
const reject = (message: string): never => { throw Object.assign(new Error(message), { code: 'partition_binding' }) }
function primaryPartitionFailure<T>(values: readonly T[], candidateReview = false): T | undefined {
  const priority = (value: unknown): number => {
    const failure = value as { code?: unknown; status?: unknown; failure?: { code?: unknown } | null } | null | undefined
    const code = failure?.failure?.code ?? failure?.code
    return code === 'cancellation_pending' ? 3 : code === 'unsupported' || failure?.status === 'unsupported' ? 2
      : candidateReview && code === 'llm_manager_route_unavailable' ? 1 : 0
  }
  return values.reduce<T | undefined>((primary, value) => priority(value) > priority(primary) ? value : primary, values[0])
}
function readonlyRepairInput(input: ElaborationInput, repair: ReadonlySpecRepair, inheritFacts = false): ElaborationInput {
  if (repair.renderBase !== undefined && (repair.kind !== 'candidate_review' || repair.renderBase !== READONLY_SPEC_REPAIR_RENDER_BASE)) reject('未知只读返修渲染基线')
  if (repair.kind === 'partition_seal') {
    const repaired = { ...input, readonlySpecRepair: repair }
    partitionSealRepairContext(repaired)
    return repaired
  }
  if (input.worktree && input.historyInput) {
    const generation = JSON.parse(readEvidence(input.historyInput.source.commonDir, repair.generationRef).toString('utf8')) as Pick<GenerationResult, 'candidate'>
    if (!generation.candidate || generation.candidate.digest !== repair.candidateDigest) return reject('只读修复seed必须绑定原真实失败candidate')
    verifyCandidate(input.historyInput.source.commonDir, generation.candidate)
    input = { ...input, worktree: stageWorktree(input.historyInput.source.commonDir, input.historyInput.headCommit, generation.candidate.tree) }
  }
  const sources = new Map(repair.changes.map(change => [change.path, change]))
  if (repair.changes.some(change => !input.targets.some(target => target.nodeId === change.nodeId && target.path === change.path))) reject('只读V1修复不能取得其它owner目标')
  if (repair.kind === 'contract_omission') return { ...input, implementationWritePaths: [], readonlySpecRepair: repair,
    refinement: { candidateDigest: repair.candidateDigest, diagnostics: repair.findings.filter(finding => finding.code === 'candidate-review-contract-omission').map(finding => ({ code: 'contract_boundary_omission', message: finding.message })) },
    targets: input.targets.map(target => { const source = sources.get(target.path)?.source ?? target.source; return { ...target, source, sourceDigest: source === null ? null : contentHash(source) } }),
    files: new Map([...input.files ?? [], ...repair.changes.map(change => [change.path, change.source] as const)]),
  }
  if (repair.kind === 'candidate_review') {
    const targets = inheritFacts && input.generationGuidance === ELABORATION_GENERATION_GUIDANCE && input.phase !== 'interface_seed' ? input.targets.map(target => {
      const accepted = sources.get(target.path)
      if (!accepted || accepted.source === target.source || targetHasCurrentChanges(input, target)) return target
      const ids = new Set(parseContract({ ...target, source: target.source! }).contract!.items.map(item => item.id))
      if (!readonlyFactRepairPreservesTarget(target, accepted.source, ids)) reject('只读事实继承必须逐值保原raw、业务列、身份、AC/VERIFY与绑定')
      return { ...target, source: accepted.source, sourceDigest: contentHash(accepted.source) }
    }) : input.targets
    const inherited = targets.filter(target => target.source !== null && target.source !== input.targets.find(original => original.path === target.path)!.source)
    return { ...input, implementationWritePaths: [], readonlySpecRepair: repair, targets, files: inherited.length ? new Map([...input.files ?? [], ...inherited.map(target => [target.path, target.source!] as const)]) : input.files }
  }
  return { ...input, implementationWritePaths: [], readonlySpecRepair: repair, targets: input.targets.map(target => { const source = sources.get(target.path)?.source ?? target.source; return { ...target, source, sourceDigest: source === null ? null : contentHash(source) } }), files: new Map([...input.files ?? [], ...repair.changes.map(change => [change.path, change.source] as const)]) }
}

export function partitionSealRepairOwners(plan: SyncPartitionPlan, aggregate: Pick<ElaborationResult, 'partitionSeal' | 'changes'>, locals: ReadonlyMap<string, Pick<ElaborationResult, 'changes' | 'partitionBinding'>>, includeDeferredImplementation = false): Map<string, ContractFinding[]> {
  const changes = aggregate.partitionSeal!.changes, reviewed = [...locals.values()].flatMap(local => local.changes)
  if (changes.length !== reviewed.length || changes.length !== aggregate.changes.length || new Set(reviewed.map(change => change.path)).size !== reviewed.length || changes.some(change => !reviewed.some(local => local.nodeId === change.nodeId && local.path === change.path && withoutVerificationTables(local.source) === withoutVerificationTables(change.source)) || !aggregate.changes.some(local => local.nodeId === change.nodeId && local.path === change.path && local.beforeDigest === change.beforeDigest && local.source === change.source && local.contentDigest === contentHash(change.source)))) throw Object.assign(new Error('全局seal候选不是所绑定已审局部的真实并集'), { code: 'partition_final_seal_binding' })
  const routed = new Map<string, ContractFinding[]>()
  for (const finding of aggregate.partitionSeal!.findings.filter(finding => finding.severity === 'error' && (includeDeferredImplementation || !implementationFinding(finding)))) {
    const owners = [...locals].filter(([, local]) => local.changes.some(change => change.path === finding.path && change.nodeId === finding.nodeId && (!finding.itemId || parseContract(change).contract?.items.some(item => item.id === finding.itemId))))
    if (owners.length !== 1) throw Object.assign(new Error(`全局seal错误没有唯一可修owner: ${finding.code} ${finding.path} ${finding.itemId ?? ''}`), { code: 'partition_final_seal_unroutable' })
    const [ownerId, local] = owners[0], recipients = new Set([ownerId])
    for (const descendant of local.partitionBinding?.interfaceSeed?.descendants ?? []) {
      // 既有后代的分类证据没有sourcePartitionId，按原node/path反查本轮真实writer。
      const children = [...locals].filter(([id, child]) => (!descendant.sourcePartitionId || descendant.sourcePartitionId === id) && child.changes.some(change => change.path === descendant.path && change.nodeId === descendant.nodeId))
      if (children.length !== 1) throw Object.assign(new Error(`全局seal诊断缺少唯一接口后代owner: ${descendant.path}`), { code: 'partition_final_seal_unroutable' })
      recipients.add(children[0][0])
    }
    for (const edge of plan.dependencies) if (edge.to === ownerId && edge.contractIds.some(id => id === finding.itemId || finding.relatedIds?.includes(id))) recipients.add(edge.from)
    for (const id of recipients) {
      if (!plan.partitions.some(partition => partition.id === id) || !locals.has(id)) throw Object.assign(new Error(`全局seal诊断缺少真实依赖owner: ${id}`), { code: 'partition_final_seal_unroutable' })
      routed.set(id, [...routed.get(id) ?? [], finding])
    }
  }
  return routed
}

function interfaceSeedPartitions(input: ElaborationInput, plan: SyncPartitionPlan): { seeds: Map<string, RawOnlyInterfaceSeedEvidence>; descendants: RawOnlyInterfaceSeedDescendant[] } {
  const sources = [...input.targets.filter((target): target is typeof target & { source: string } => target.source !== null), ...(input.context ?? [])]
  const files = new Map(input.files)
  for (const source of sources) files.set(source.path, source.source)
  const classificationInput = { files, sourcePaths: unique(plan.partitions.flatMap(partition => partition.sourcePaths)),
    contracts: sources.flatMap(source => parseContract(source).contract ?? []), targets: input.targets,
    nodes: sources.map(source => ({ id: source.nodeId, path: source.path, rawSource: parseParts(source.source)?.rawSource })),
  }
  const descendants = (input.analysis?.analysis.newNodes ?? []).flatMap(node => {
    const owners = plan.partitions.filter(partition => partition.sourcePaths.includes(node.codePath))
    if (!input.targets.some(target => target.nodeId === node.nodeId && target.path === node.path)) return []
    if (owners.length !== 1) reject(`新增归属必须精确属于唯一source partition: ${node.codePath}`)
    if (!input.analysis!.analysis.reviewPassed || contentHash(JSON.stringify(input.analysis!.analysis)) !== input.analysis!.ref.sha256) reject('新增后代接口分类缺少完整独审分析绑定')
    return [{ ...node, sourcePartitionId: owners[0].id, sourcePaths: owners[0].sourcePaths }]
  })
  const seeds = new Map<string, RawOnlyInterfaceSeedEvidence>()
  for (const partition of plan.partitions) {
    const target = partition.targets.length === 1 ? input.targets.find(target => target.nodeId === partition.targets[0].nodeId && target.path === partition.targets[0].path) : undefined
    const evidence = target && !partition.sourcePaths.length ? rawOnlyInterfaceSeedEvidence(classificationInput, target, descendants) : null
    if (partition.phase === 'interface_seed' && !evidence) reject(`冻结父接口分区缺少真实纯父证据: ${partition.id}`)
    if (evidence) seeds.set(partition.id, evidence)
  }
  return { seeds, descendants }
}

type AuthoredParentImpact = { seed: RawOnlyInterfaceSeedEvidence; resultRef: BlobRef; changedIds: Set<string> }

/** Only the reviewed parent owner can tie an actual contract delta to the author's frozen raw edit. */
function authoredParentImpact(input: ElaborationInput, partition: SyncPartition, seed: RawOnlyInterfaceSeedEvidence, result: Omit<ElaborationResult, 'contracts' | 'graph' | 'coverage'>): AuthoredParentImpact | undefined {
  const commonDir = input.historyInput!.source.commonDir
  const evidence = input.analysis!
  const owner = evidence.analysis.partitionEvidence?.find(owner => owner.partitionId === partition.id)
  if (!owner?.changedPaths.includes(seed.parentPath) || !partition.changedPaths.includes(seed.parentPath)
    || result.phase !== 'interface_seed' || result.status !== 'interface_seed' || result.failure) return undefined
  const target = input.targets.find(target => target.nodeId === seed.parentNodeId && target.path === seed.parentPath)
  const accepted = result.changes.find(change => change.nodeId === seed.parentNodeId && change.path === seed.parentPath)
  if (!target?.source || !accepted || accepted.beforeDigest !== target.sourceDigest || accepted.contentDigest !== contentHash(accepted.source)) return undefined
  const analysis = partitionAnalysisEvidence(commonDir, evidence, partition.id)!.analysis
  const author = analysis.authorChanges?.find(change => change.nodeId === target.nodeId && change.path === target.path)
  if (!author || author.beforeRaw === author.afterRaw || author.beforeRaw !== parseParts(target.source)?.rawSource || author.afterRaw !== parseParts(accepted.source)?.rawSource) return undefined
  const allowedIds = new Set(analysis.changes.filter(change => change.kind === 'allowed_change' && change.paths.includes(target.path)).flatMap(change => [...change.affectedIds, ...change.ruleIds]))
  const before = parseContract({ ...target, source: target.source }).contract?.items ?? []
  const after = new Map(parseContract(accepted).contract?.items.map(item => [item.id, item]))
  const changedIds = new Set(before.filter(item => {
    if (item.kind !== 'REQ' && item.kind !== 'RULE' || !allowedIds.has(item.id) || !author.changedIds.includes(item.id)) return false
    const next = after.get(item.id)
    return next?.kind === item.kind && !sameContractBusinessMeaning(item, next)
  }).map(item => item.id))
  return changedIds.size ? { seed, resultRef: writeEvidence(commonDir, result), changedIds } : undefined
}

function inheritedParentScope(partition: SyncPartition, targets: ElaborationInput['targets'], parents: readonly AuthoredParentImpact[]): InheritedAuthoredParentScope[] {
  if (!parents.length) return []
  return targets.flatMap(target => {
    if (!target.source || !partition.writePaths.includes(target.path) || !partition.targets.some(owner => owner.nodeId === target.nodeId && owner.path === target.path)) return []
    const references = unique(parseContract({ ...target, source: target.source }).contract?.items.flatMap(item => contractReferences(item).map(reference => reference.id)) ?? [])
    return parents.flatMap(({ seed, resultRef, changedIds }) => {
      if (!within(seed.parentPath, partition.readPaths) || !seed.descendants.some(descendant => descendant.nodeId === target.nodeId && descendant.path === target.path
        && descendant.codePaths.some(path => partition.sourcePaths.includes(path)))) return []
      const affectedIds = references.filter(id => changedIds.has(id))
      return affectedIds.length ? [{ nodeId: target.nodeId, path: target.path, parentResultRef: resultRef, affectedIds }] : []
    })
  })
}

function partitionApplicability(results: readonly Omit<ElaborationResult, 'contracts' | 'graph' | 'coverage'>[]): Applicability[] {
  return ELABORATION_BOUNDARIES.flatMap(boundary => {
    const entries = results.flatMap(result => result.rounds.at(-1)?.candidate?.applicability ?? []).filter(entry => entry.boundary === boundary)
    if (!entries.length) return []
    return [{ boundary, applies: entries.some(entry => entry.applies), basis: unique(entries.map(entry => entry.basis)).join('\n'), affectedIds: unique(entries.flatMap(entry => entry.affectedIds)) }]
  })
}

function partitionReviewedChanges(input: ElaborationInput, results: readonly Pick<ElaborationResult, 'changes' | 'readonlySpecRepair' | 'gapRepair'>[]): ElaborationResult['changes'] {
  return distinct(results.flatMap(result => result.changes.map(change => result.readonlySpecRepair || result.gapRepair ? { ...change, beforeDigest: input.targets.find(target => target.nodeId === change.nodeId && target.path === change.path)!.sourceDigest } : change)), change => change.path, 'target')
}

function interfaceOnlyParentPartitions(partitions: readonly SyncPartition[], contracts: readonly Contract[]): Set<string> {
  const sourceOwners = new Set(partitions.filter(partition => contracts.some(contract => contract.code.length && partition.targets.some(target => target.path === contract.path))).map(partition => partition.id))
  return new Set(partitions.filter(parent => {
    const owned = contracts.filter(contract => parent.targets.some(target => target.path === contract.path))
    if (!owned.length || owned.some(contract => contract.code.length || !contract.items.some(item => ['REQ', 'RULE', 'GAP'].includes(item.kind)) || contract.items.some(item => !['REQ', 'RULE', 'GAP', 'VERIFY'].includes(item.kind)))) return false
    return parent.targets.some(target => {
      const prefix = target.path.slice(0, -'spec.md'.length)
      return partitions.some(child => child.id !== parent.id && sourceOwners.has(child.id) && child.targets.some(childTarget => childTarget.path.startsWith(prefix)))
    })
  }).map(partition => partition.id))
}

/** 预算与执行共享真实实施集合；纯接口父由P1及真实子owner/边证明，不派无源码的实现独审。 */
export function implementationPartitionSelection(plan: SyncPartitionPlan, contracts: readonly Contract[]): { interfaceParents: Set<string>; partitions: SyncPartition[]; dependencies: SyncPartitionPlan['dependencies'] } {
  const interfaceParents = interfaceOnlyParentPartitions(plan.partitions, contracts)
  return { interfaceParents, partitions: plan.partitions.filter(partition => !interfaceParents.has(partition.id)),
    dependencies: plan.dependencies.filter(edge => !interfaceParents.has(edge.from) || !interfaceParents.has(edge.to)),
  }
}

/** 小批调度只限制当前操作在途量；真实容量及原子预算仍由既有 runner/store 控制。 */
export async function mapSyncPartitions<T, R>(items: readonly T[], maxParallel: number, signal: AbortSignal | undefined, run: (item: T, index: number) => Promise<R>): Promise<R[]> {
  if (!Number.isSafeInteger(maxParallel) || maxParallel < 1) throw new TypeError('分区并发数必须是正整数')
  const results: R[] = new Array(items.length)
  let next = 0, failure: unknown, stopped = false
  await Promise.all(Array.from({ length: Math.min(maxParallel, items.length) }, async () => {
    while (!stopped && !signal?.aborted && next < items.length) {
      const index = next++
      try { results[index] = await run(items[index], index) }
      catch (error) { failure = stopped ? primaryPartitionFailure([failure, error]) : error; stopped = true }
      await yieldToControl()
    }
  }))
  if (stopped) throw failure
  if (signal?.aborted) throw Object.assign(new Error('分区执行已取消，不再派发新调用'), { code: 'cancelled' })
  return results
}

function distinct<T>(values: readonly T[], key: (value: T) => string, label: string): T[] {
  const seen = new Map<string, T>()
  for (const value of values) {
    const id = key(value), previous = seen.get(id)
    if (previous !== undefined && JSON.stringify(previous) !== JSON.stringify(value)) reject(`分区${label}身份冲突: ${id}`)
    if (previous !== undefined && ['change', 'finding', 'target', 'newNode', 'resolution'].includes(label)) reject(`分区${label}重复: ${id}`)
    seen.set(id, value)
  }
  return [...seen.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, value]) => value)
}

function independentTraces(traces: readonly ElaborationTrace[]): void {
  if (new Set(traces.map(trace => trace.sessionId)).size !== traces.length || new Set(traces.map(trace => trace.threadId)).size !== traces.length) reject('各分区构建和独审必须保持独立真实会话及线程')
}

export function partitionAnalysisEvidence(commonDir: string, analysis: CodeBehaviorEvidence | undefined, partitionId: string): CodeBehaviorEvidence | undefined {
  if (!analysis) return undefined
  const binding = analysis.analysis.partitionEvidence?.find(item => item.partitionId === partitionId)
  if (!binding) return analysis
  const local = JSON.parse(readEvidence(commonDir, binding.analysisRef).toString('utf8')) as CodeBehaviorAnalysis
  if (!local.reviewPassed || contentHash(JSON.stringify(local)) !== binding.analysisRef.sha256) reject('分区分析原件没有完整独审绑定')
  return { ref: binding.analysisRef, analysis: local }
}

/** 每区独立分析及独审，程序只合并真实原件，不合成一次不存在的全局模型审查。 */
export async function analyzeSyncPartitions(input: CodeBehaviorInput, plan: SyncPartitionPlan, maxParallel: number, runner: ElaborationRunner, checkpoints: PartitionCheckpoints, operatorReviewDiagnostics?: ReadonlyMap<string, P0ReviewDiagnostic>): Promise<CodeBehaviorAnalysis> {
  const { signal, ...data } = input
  input = { ...structuredClone(data), signal }; plan = structuredClone(plan)
  const failures: PartitionAnalysisFailure[] = []
  const scopes = new Map<string, string[]>()
  let verified: ReturnType<typeof verifyBehaviorReadBasis> | undefined
  const localInputFor = (partition: SyncPartition): CodeBehaviorInput => {
    const diagnostic = operatorReviewDiagnostics?.get(partition.id)
    // 只把全局授权且本区可读的父Spec交给新叶门禁。
    const authorizedParentSpecPaths = input.plan.version === 'sync-coordinator-v2' && input.plan.direction === 'code_to_spec' && input.plan.sourcePaths !== undefined
      ? input.plan.targets.filter(target => (partition.contextNodeIds.includes(target.nodeId) || partition.targets.some(local => local.nodeId === target.nodeId && local.path === target.path))
        && within(target.path, partition.readPaths) && within(posix.dirname(target.path), input.plan.writePaths)).map(target => target.path).sort()
      : undefined
    const factSourcePaths = input.plan.sourcePaths === undefined
      ? unique(partition.writePaths.filter(path => !path.startsWith('.spec/')))
      : unique(partition.sourcePaths.filter(path => !path.startsWith('.spec/')))
    return { ...input, ...(diagnostic ? { operatorReviewDiagnostic: diagnostic } : {}),
      postGateReview: input.postGateReview?.filter(item => item.partitionId === partition.id),
      repairDiagnostics: input.repairDiagnostics?.filter(item => 'partitionId' in item && item.partitionId === partition.id),
      requestKey: input.requestKey + ':partition:' + partition.id, plan: projectSyncPartition(input.plan, partition),
      partition: { id: partition.id, changedPaths: partition.changedPaths, factSourcePaths, ...(authorizedParentSpecPaths !== undefined ? { authorizedParentSpecPaths } : {}) },
    }
  }

  const audit = input.contextTransport === 'git-json-v6' ? await checkpoints.auditP0Approvals?.(plan) : undefined
  const restored = new Map<string, CodeBehaviorAnalysis>()
  if (audit?.size) {
    const decisions = []
    for (const partition of plan.partitions) {
      if (signal?.aborted) throw Object.assign(new Error('分区审批核验已取消'), { code: 'cancelled' })
      const check = audit.get(partition.id)
      if (!check) {
        decisions.push({ partitionId: partition.id, status: 'unapproved' as const })
        continue
      }
      const localInput = localInputFor(partition)
      const approvalInput = await analyzeCodeBehavior(localInput, null, undefined, undefined, verified ??= verifyBehaviorReadBasis(localInput))
      const decision = check(approvalInput)
      const currentInputDigest = approvalInput.inputDigest
      if (decision.status === 'reused') {
        const { analysis, ...proof } = decision
        restored.set(partition.id, analysis)
        decisions.push({ partitionId: partition.id, currentInputDigest, ...proof })
      } else decisions.push({ partitionId: partition.id, currentInputDigest, ...decision })
      await yieldToControl()
    }
    const auditRef = checkpoints.save('partition:analysis-approval-audit', { version: 'p0-approval-audit-v1', planDigest: plan.digest, decisions })
    const blocked = decisions.filter(decision => decision.status === 'blocked')
    if (blocked.length) throw new P0ApprovalEvidenceError('P0批准证据无法核验，保留原件并停止派发: ' + blocked.map(({ partitionId, reason }) => `${partitionId} ${reason}`).join('；'), auditRef)
  }

  let results: (CodeBehaviorAnalysis | null)[]
  try { results = await mapSyncPartitions(plan.partitions, maxParallel, input.signal, async partition => {
    try {
      const key = 'partition:' + partition.id + ':analysis'
      const localInput = localInputFor(partition)
      const diagnostic = localInput.operatorReviewDiagnostic
      const saved = audit ? null : checkpoints.load<CodeBehaviorAnalysis>(key)
      const paths = partitionBehaviorChangedPaths(localInput)
      scopes.set(partition.id, paths)
      const accepted = audit ? undefined : (inputDigest: string, binding: CodeBehaviorApprovalBinding) =>
        saved?.inputDigest === inputDigest && (!diagnostic || saved.reviewDiagnosticRef?.sha256 === diagnostic.ref.sha256) ? saved
          : checkpoints.loadAcceptedAnalysis?.(key, plan, inputDigest, binding) ?? null
      const continuation: CodeBehaviorCheckpoints = {
        replayDraft: checkpoints.replayBehaviorDraft,
        loadCrossFreezeAuthor: (inputDigest, binding, existing) => checkpoints.loadCrossFreezeBehaviorAuthor?.(key, plan, partition, inputDigest, binding, existing) ?? null,
        loadReviewFeedback: inputDigest => checkpoints.loadBehaviorReviewFeedback?.(key, plan.digest, inputDigest) ?? null,
        loadMaterial: (purpose, schemaDigest, inputDigest, request, existingDraft) => checkpoints.loadBehaviorDraftMaterial?.(key, plan.digest, purpose, schemaDigest, inputDigest, request, existingDraft) ?? null,
        load: (inputDigest, analysisSchemaDigest) => checkpoints.loadBehaviorContinuation?.(key, plan.digest, inputDigest, analysisSchemaDigest) ?? null,
        save: value => { checkpoints.save(`${key}:continuation`, value) },
      }
      let local = restored.get(partition.id)
      if (!local) {
        verified ??= verifyBehaviorReadBasis(localInput)
        try { local = await analyzeCodeBehavior(localInput, runner, accepted, continuation, verified) }
        catch (error) {
          if (!(error instanceof CodeBehaviorCrossFreezeAuthorRejectedError)) throw error
          checkpoints.save(`${key}:cross-freeze-structure-rejection`, { message: error.message })
          local = await analyzeCodeBehavior(localInput, runner, accepted, { ...continuation, loadCrossFreezeAuthor: undefined }, verified)
        }
      }
      if (local.changes.some(change => change.paths.some(path => !paths.includes(path)))) reject(`分析超出本区真实变更集合: ${partition.id}`)
      checkpoints.save(key, local)
      return local
    } catch (error) {
      const issue = error as { code?: string; message?: string }
      failures.push({ partitionId: partition.id, code: issue.code ?? 'behavior_analysis_failed', message: issue.message ?? String(error), error })
      if (error instanceof CodeBehaviorReviewRepairError || error instanceof CodeBehaviorAuthorEvidenceError || issue.code === 'cross_freeze_impact_review_retry' || checkpoints.continueAfterSettledGrokExit?.(error)) return null
      throw error
    }
  })
    if (failures.length) throw failures[0].error
  } catch (error) {
    checkpoints.save('partition:analysis-failures', { planDigest: plan.digest, failures: failures.map(({ error: _error, ...failure }) => failure) } satisfies PartitionAnalysisFailures)
    throw Object.assign(error instanceof Error ? error : new Error(String(error)), { partitionFailures: failures })
  }
  const analyses = results.filter(result => result !== null)
  if (plan.expectedPaths.some(path => plan.partitions.filter(partition => partition.changedPaths.includes(path)).length !== 1) || analyses.some(analysis => !analysis.reviewPassed)) reject('分区并集未唯一覆盖完整变更集合或缺少独审')
  const conflicts = compositionConflictPaths(input)
  if (conflicts.some(path => [...scopes.values()].filter(paths => paths.includes(path)).length !== 1)) reject('组合冲突没有唯一分区归属')
  independentTraces(analyses.flatMap(analysis => analysis.traces))
  const first = analyses[0]
  if (!first) reject('分区计划为空')
  const { reviewDiagnosticRef: _localDiagnostic, crossFreezeAuthor: _localAuthor, inheritedReview: _localReview, ...wholeBasis } = first
  const merged: CodeBehaviorAnalysis = { ...wholeBasis,
    inputDigest: contentHash(JSON.stringify({ partitionPlanDigest: plan.digest, inputs: analyses.map(item => item.inputDigest) })),
    authorChanges: distinct(analyses.flatMap(item => item.authorChanges ?? []), item => item.path, 'author'),
    rawIntegrations: distinct(analyses.flatMap(item => item.rawIntegrations ?? []), item => item.path, 'raw'),
    changes: distinct(analyses.flatMap(item => item.changes), item => item.id, 'change'),
    findings: distinct(analyses.flatMap(item => item.findings), item => item.id, 'finding'),
    facts: distinct(analyses.flatMap(item => item.facts), item => item.source, 'fact'),
    authorizedChanges: distinct(analyses.flatMap(item => item.authorizedChanges), item => item.id, 'authorization'),
    nodeChanges: distinct(analyses.flatMap(item => item.nodeChanges), item => item.from.path, 'lifecycle'),
    newNodes: distinct(analyses.flatMap(item => item.newNodes), item => item.path, 'newNode'),
    resolutions: distinct(analyses.flatMap(item => item.resolutions), item => item.path, 'resolution'),
    decisionAuthorities: distinct(analyses.flatMap(item => item.decisionAuthorities ?? []), item => item.requestRef.sha256, 'authority'),
    traces: analyses.flatMap(item => item.traces), reviewPassed: true,
    partitionCoverage: { planDigest: plan.digest, partitionIds: plan.partitions.map(partition => partition.id), changedPaths: unique([...scopes.values()].flat()) },
    partitionEvidence: analyses.map((analysis, index) => ({ analysis, partitionId: plan.partitions[index].id, changedPaths: scopes.get(plan.partitions[index].id)!, analysisRef: writeEvidence(input.snapshot.source.commonDir, analysis) })),
  }
  const missingConflicts = uncoveredCompositionConflicts(conflicts, merged.findings, merged.resolutions)
  if (missingConflicts.length) reject(`分区合并遗漏组合冲突: ${missingConflicts.join(', ')}`)
  return merged
}

/** 只投影跨owner重复的冻结技术登记，保留所有局部独审原件及非VERIFY源码字节。 */
export function projectPartitionVerificationOwnership(input: ElaborationInput, changes: readonly ElaborationChange[], writablePaths: readonly string[]): { changes: ElaborationChange[]; evidence: VerificationOwnershipProjection } {
  changes = changes.map(({ nodeId, path, beforeDigest, source }) => ({ nodeId, path, beforeDigest, source })).sort((a, b) => a.path.localeCompare(b.path))
  const registrations = [...input.verifications ?? []].sort((a, b) => a.id.localeCompare(b.id))
  const registered = new Map(registrations.map(row => [row.id, row]))
  const bindings = elaborationTargetBindings(input)
  for (const change of changes) if (!bindings.some(target => target.nodeId === change.nodeId && target.path === change.path) || !writablePaths.includes(change.path)) reject(`VERIFY投影目标不是本轮真实可写目标: ${change.path}`)
  const beforeSources = [...input.targets.filter((target): target is typeof target & { source: string } => target.source !== null), ...input.context ?? []]
  const rows = (source: { nodeId: string; path: string; source: string }): Verification[] => {
    const parsed = parseContract(source)
    if (parsed.findings.some(finding => finding.severity === 'error')) reject(`VERIFY投影不能修复非法契约正文: ${source.path}`)
    return parsed.contract?.items.filter((item): item is Verification => item.kind === 'VERIFY') ?? []
  }
  const definition = (row: Pick<Verification, 'id' | 'command' | 'cwd' | 'timeoutMs'>) => ({ id: row.id, command: row.command, cwd: row.cwd, timeoutMs: row.timeoutMs })
  const original = new Map<string, string>()
  for (const source of beforeSources) for (const row of rows(source)) {
    if (original.has(row.id)) reject(`原始VERIFY已有多个physical owner，不能静默修复: ${row.id}`)
    original.set(row.id, source.path)
  }
  const effective = [...changes, ...beforeSources.filter(source => !changes.some(change => change.path === source.path) && !input.nodeChanges?.some(change => change.from.path === source.path))]
  const byId = new Map<string, string[]>(), byPath = new Map<string, Pick<Verification, 'id' | 'command' | 'cwd' | 'timeoutMs'>[]>()
  for (const source of effective) {
    const items = rows(source)
    byPath.set(source.path, items)
    for (const row of items) {
      const policy = registered.get(row.id)
      if (!policy || JSON.stringify(definition(row)) !== JSON.stringify(definition(policy))) reject(`VERIFY投影仅接受精确可信登记: ${row.id}`)
      byId.set(row.id, [...byId.get(row.id) ?? [], source.path])
    }
  }
  const owners: VerificationOwnershipProjection['owners'] = []
  for (const [id, paths] of [...byId].sort(([a], [b]) => a.localeCompare(b))) {
    const priorOwnerPath = original.get(id) ?? null
    const move = priorOwnerPath ? input.nodeChanges?.find(change => change.action === 'move' && change.from.path === priorOwnerPath && beforeSources.some(source => source.path === priorOwnerPath && source.nodeId === change.from.nodeId)) : undefined
    const effectivePriorOwnerPath = move?.action === 'move' ? move.to.path : priorOwnerPath
    if (effectivePriorOwnerPath && !paths.includes(effectivePriorOwnerPath)) reject(`VERIFY投影不能迁移既有physical owner: ${id}`)
    if (paths.length < 2) continue
    const ownerPath = effectivePriorOwnerPath ?? changes.find(change => change.nodeId === input.intent.nodeId)?.path ?? changes[0]?.path
    if (!ownerPath) reject(`VERIFY投影缺少真实可写owner: ${id}`)
    const policy = registered.get(id)!
    for (const path of paths) if (path !== ownerPath) {
      if (!changes.some(change => change.path === path)) reject(`VERIFY投影不能改写只读owner: ${path}`)
      byPath.set(path, byPath.get(path)!.filter(row => row.id !== id))
    }
    if (!byPath.get(ownerPath)?.some(row => row.id === id)) byPath.set(ownerPath, [...byPath.get(ownerPath) ?? [], policy])
    owners.push({ id, definitionDigest: contentHash(JSON.stringify(definition(policy))), priorOwnerPath, reviewedOwnerPaths: [...paths].sort(), ownerPath })
  }
  const projected = changes.map(change => {
    const expected = byPath.get(change.path) ?? []
    const current = rows(change)
    const source = JSON.stringify(current.map(definition)) === JSON.stringify(expected.map(definition)) ? change.source : projectVerificationTable(change.source, expected)
    if (withoutVerificationTables(change.source) !== withoutVerificationTables(source)) reject(`VERIFY投影改变了业务源码: ${change.path}`)
    return { ...change, source }
  })
  return { changes: projected, evidence: { version: 'verification-ownership-v1', registrationDigest: contentHash(JSON.stringify(registrations.map(definition))), owners,
    sources: changes.map((change, index) => ({ path: change.path, beforeDigest: contentHash(change.source), afterDigest: contentHash(projected[index].source), nonVerificationDigest: contentHash(withoutVerificationTables(change.source)) })),
  } }
}


/** 原冻结源码或规范入口配置分区的正式P0可证明无P1写义务。 */
export function analysisOnlyPartitionEvidence(commonDir: string, plan: SyncPartitionPlan, evidence?: CodeBehaviorEvidence): AnalysisOnlyPartitionEvidence[] {
  if (!evidence) return []
  const { analysis, ref } = evidence, coverage = analysis.partitionCoverage, locals = analysis.partitionEvidence
  const settingsPath = configPath('.').split(sep).join('/')
  const candidates = plan.partitions.filter(partition => {
    const settingsOnly = !partition.sourcePaths.length && partition.changedPaths.length === 1 && partition.changedPaths[0] === settingsPath
    const paths = settingsOnly ? partition.changedPaths : partition.sourcePaths
    return !partition.phase && !partition.targets.length && !partition.writePaths.length && !partition.contractIds.length && !partition.flowIds.length
      && paths.length > 0 && paths.length === unique(paths).length
      && JSON.stringify(unique(partition.changedPaths)) === JSON.stringify(unique(paths)) && partition.changedPaths.length === paths.length
      && paths.every(path => (settingsOnly || !path.startsWith('.spec/')) && plan.expectedPaths.includes(path) && plan.partitions.filter(owner => owner.changedPaths.includes(path)).length === 1)
      && !plan.dependencies.some(edge => edge.from === partition.id || edge.to === partition.id)
      && !analysis.newNodes.some(node => paths.includes(node.codePath))
  })
  if (!candidates.length) return []
  const orderedIds = plan.partitions.map(partition => partition.id)
  if (!analysis.reviewPassed || !coverage || coverage.planDigest !== plan.digest || JSON.stringify(coverage.partitionIds) !== JSON.stringify(orderedIds)
    || !locals || JSON.stringify(locals.map(owner => owner.partitionId)) !== JSON.stringify(orderedIds)
    || contentHash(JSON.stringify(analysis)) !== ref.sha256 || !readEvidence(commonDir, ref).equals(Buffer.from(JSON.stringify(analysis)))
    || analysis.inputDigest !== contentHash(JSON.stringify({ partitionPlanDigest: plan.digest, inputs: locals.map(owner => owner.analysis.inputDigest) }))
    || JSON.stringify(analysis.traces) !== JSON.stringify(locals.flatMap(owner => owner.analysis.traces))) return reject('仅分析分区缺少精确全局P0与原冻结计划')
  independentTraces(analysis.traces)
  return candidates.flatMap(partition => {
    const owner = locals.find(item => item.partitionId === partition.id)!, local = owner.analysis
    if (local.authorChanges?.some(change => partition.changedPaths.includes(change.path)) || local.rawIntegrations?.length || local.findings.length || local.authorizedChanges.length || local.nodeChanges.length
      || local.newNodes.length || local.resolutions.length || local.decision || local.decisionAuthorities?.length
      || local.changes.some(change => change.kind !== 'refactor' && change.kind !== 'allowed_change' || change.affectedIds.length || change.ruleIds.length)) return []
    if (!local.reviewPassed || local.partitionCoverage || local.partitionEvidence || local.inputId !== analysis.inputId || local.baselinePairId !== analysis.baselinePairId
      || local.baselineSelectionDigest !== analysis.baselineSelectionDigest || local.policyDigest !== analysis.policyDigest || local.readSetDigest !== analysis.readSetDigest || local.composedDigest !== analysis.composedDigest
      || local.traces.length !== 2 || local.traces[0].purpose !== 'code_behavior_analyze' || local.traces[1].purpose !== 'code_behavior_review'
      || local.traces.some((trace, index) => !trace.sessionId || !trace.threadId || !trace.turnId || !trace.resultDigest
        || trace.inputDigest !== (index === 0 ? local.crossFreezeAuthor?.oldInputDigest ?? local.inputDigest
          : local.inheritedReview && local.crossFreezeAuthor?.version === 'code-behavior-identical-author-v1'
            ? local.crossFreezeAuthor.oldReviewInputDigest ?? local.crossFreezeAuthor.oldInputDigest : local.inputDigest))
      || owner.changedPaths.length !== partition.changedPaths.length || JSON.stringify(unique(owner.changedPaths)) !== JSON.stringify(unique(partition.changedPaths))
      || owner.changedPaths.some(path => !coverage.changedPaths.includes(path))
      || JSON.stringify(unique(local.changes.flatMap(change => change.paths))) !== JSON.stringify(unique(partition.changedPaths))
      || contentHash(JSON.stringify(local)) !== owner.analysisRef.sha256 || !readEvidence(commonDir, owner.analysisRef).equals(Buffer.from(JSON.stringify(local)))) reject(`仅分析分区没有真实已审P0原件及完整覆盖: ${partition.id}`)
    return [{ partitionId: partition.id, analysisRef: owner.analysisRef, wholeAnalysisRef: ref }]
  })
}

/** 真实composed只补程序全图校验与完整候选复核，不扩大局部生成输入。 */
async function partitionSealInput(input: ElaborationInput, plan: SyncPartitionPlan, composed?: ComposedInputRef): Promise<ElaborationInput> {
  const commonDir = input.historyInput!.source.commonDir
  let sealInput = input
  if (composed) {
    const files = new Map(input.files), readPaths = unique(plan.partitions.flatMap(partition => partition.readPaths))
    for (const entry of readTree(commonDir, composed.tree)) {
      if (files.has(entry.path) || within(entry.path, readPaths) || isHostPrivatePath(entry.path) || entry.mode === '120000') continue
      const bytes = readObject(commonDir, entry.oid)
      if (isUtf8Text(bytes)) files.set(entry.path, bytes.toString('utf8'))
    }
    const frozen = await readFrozenContracts(input.root, files)
    const excluded = new Set([...input.targets, ...input.context ?? []].map(source => source.path))
    for (const change of input.nodeChanges ?? []) { excluded.add(change.from.path); if (change.action === 'move') excluded.add(change.to.path) }
    sealInput = { ...input, files, context: [...input.context ?? [], ...frozen.nodes.filter(node => !excluded.has(node.path)).map(node => ({ nodeId: node.id, path: node.path, source: files.get(node.path)! }))] }
  }
  return sealInput
}

/** 纯父按祖先层级先审自身原意接口；叶继承只读接口，新归属按真实 codePath 唯一分区。 */
export async function elaborateSyncPartitions(input: ElaborationInput, plan: SyncPartitionPlan, maxParallel: number, checkpoints: PartitionCheckpoints, runner: ElaborationRunner, composed?: ComposedInputRef): Promise<ElaborationResult> {
  const { signal, ...data } = input
  input = { ...structuredClone(data), signal }; plan = structuredClone(plan); composed = composed && structuredClone(composed)
  const commonDir = input.historyInput!.source.commonDir, sealInput = await partitionSealInput(input, plan, composed)
  const { seeds, descendants } = interfaceSeedPartitions(input, plan)
  const analysisOnlyPartitions = analysisOnlyPartitionEvidence(commonDir, plan, input.analysis)
  if (analysisOnlyPartitions.length && !checkpoints.authenticateAnalysisOnly?.(plan, input.analysis!, analysisOnlyPartitions)) reject('仅分析分区缺少原正式P0与独审派发证明')
  const writers = plan.partitions.filter(partition => !analysisOnlyPartitions.some(owner => owner.partitionId === partition.id))

  const settledSources = new Map<string, string>(), factBaselines = new Map<string, string>()
  const parents: AuthoredParentImpact[] = [], inherited = new Map<string, InheritedAuthoredParentScope[]>()
  const behavior = input.analysis?.analysis
  const propagate = input.propagateAuthoredParentScope && behavior?.reviewPassed && behavior.partitionCoverage?.planDigest === plan.digest
    && behavior.inputId === input.historyInput!.id && contentHash(JSON.stringify(behavior)) === input.analysis!.ref.sha256
  const run = async (partition: SyncPartition): Promise<Omit<ElaborationResult, 'contracts' | 'graph' | 'coverage'>> => {
    const interfaceSeed = seeds.get(partition.id)
    const partitionBinding = { planDigest: plan.digest, partitionId: partition.id, ...(input.analysis ? { analysisRef: input.analysis.ref } : {}), ...(interfaceSeed ? { interfaceSeed } : {}) }
    const key = `partition:${partition.id}:elaboration`, saved = checkpoints.load<Omit<ElaborationResult, 'contracts' | 'graph' | 'coverage'>>(key)
    if (saved && JSON.stringify(saved.partitionBinding) !== JSON.stringify(partitionBinding)) reject(`局部细化原件没有绑定当前分区分类: ${partition.id}`)
    const analysis = partitionAnalysisEvidence(commonDir, input.analysis, partition.id)
    const newPaths = descendants.filter(node => node.sourcePartitionId === partition.id).map(node => node.path)
    const targets = input.targets.filter(target => partition.targets.some(local => local.path === target.path || input.nodeChanges?.some(change => change.action === 'move' && change.from.path === target.path && change.to.path === local.path)) || newPaths.includes(target.path))
    if (!targets.length) reject(`分区缺少可写细化目标: ${partition.id}`)
    const readPaths = unique([...partition.readPaths, ...targets.map(target => target.path)])
    const sources = [...input.targets.filter((target): target is typeof target & { source: string } => target.source !== null), ...(input.context ?? [])].map(source => ({ ...source, source: settledSources.get(source.path) ?? source.source }))
    const context = sources.filter(source => within(source.path, readPaths) && !targets.some(target => target.path === source.path))
    const ids = new Set([...targets, ...context].flatMap(source => source.source ? parseContract({ nodeId: source.nodeId, path: source.path, source: source.source }).contract?.items.map(item => item.id) ?? [] : []))
    const seedTarget = interfaceSeed ? targets[0] : undefined
    const intent = seedTarget && seedTarget.nodeId !== input.intent.nodeId ? { nodeId: seedTarget.nodeId, rawSource: parseParts(seedTarget.source ?? '')?.rawSource ?? seedTarget.rawSource! } : input.intent
    const localInput: ElaborationInput = { ...input, requestKey: `${input.requestKey}:partition:${partition.id}`, intent, targets, context,
      contextVerifications: undefined,
      historicalCoverageDigest: undefined,
      partitionBinding,
      inheritedAuthoredParentScope: undefined,
      files: new Map([...input.files ?? []].filter(([path]) => within(path, readPaths)).map(([path, source]) => [path, settledSources.get(path) ?? source])), analysis,
      validationScope: 'partition_local',
      facts: [...input.facts ?? []].filter(fact => (!fact.source.startsWith('code:') || within(fact.source.slice(5).split('#')[0], readPaths)) && (!fact.source.startsWith('derived:') || ids.has(fact.source.slice(8)))),
      nodeChanges: input.nodeChanges?.filter(change => targets.some(target => target.path === change.from.path)),
      authorizedChanges: [...(input.authorizedChanges ?? []).filter(change => !analysis?.analysis.authorizedChanges.some(local => local.id === change.id) && (change.action === 'restore' || ids.has(change.id))), ...(analysis ? deriveBehaviorAuthorization(analysis.analysis, analysis.ref) : [])],
      implementationWritePaths: input.implementationWritePaths?.length === 0 ? [] : partition.writePaths, readonlyTestPaths: input.readonlyTestPaths?.filter(path => within(path, readPaths)),
      phase: interfaceSeed ? 'interface_seed' : undefined,
      recordUnverifiedCoverage: interfaceSeed ? undefined : input.recordUnverifiedCoverage,
    }
    if (parents.length) {
      const inheritedScope = inheritedParentScope(partition, targets.filter(target => !targetHasCurrentChanges(localInput, target)), parents)
      if (inheritedScope.length) {
        inherited.set(partition.id, inheritedScope)
        localInput.inheritedAuthoredParentScope = inheritedScope
      }
    }
    let cacheDraft: ElaborationDraft | undefined
    const reusableCache = async (cachedInput: ElaborationInput, cached: Omit<ElaborationResult, 'contracts' | 'graph' | 'coverage'>): Promise<boolean> => {
      const proof = cached.rounds.find(round => round.crossFreezeAuthor)?.crossFreezeAuthor
      const source = proof ? await checkpoints.loadCrossFreezeElaborationAuthor?.(key, plan, partition, cachedInput, cached.inputDigest, proof) : undefined
      if (proof && (!source || cached.reviewPassed && !checkpoints.authenticateCrossFreezeElaboration?.(cached)))
        throw Object.assign(new Error(`跨冻结 P1 检查点缺少同一原稿、影响复核或当前正式独审: ${partition.id}`), { code: 'cross_freeze_p1_approval_binding' })
      const reusable = verifyElaborationDraftCache(cachedInput, cached, checkpoints.elaborationDraftTagged?.(key, cached), source ?? undefined)
      const draft = cached.rounds.at(-1)?.draft
      if (!reusable && !cacheDraft && draft) cacheDraft = { ...draft, errors: [...draft.errors, { code: 'rows_patch', message: '已审草稿超出本轮局部owner范围；恢复未受影响目标并重新独审' }] }
      return reusable
    }
    const loadDraft = localInput.draftProtocol ? (schemaDigest: string, repairInputDigest?: string): ElaborationDraft | null => {
      const draft = checkpoints.loadElaborationDraft?.(key, partitionBinding, schemaDigest, repairInputDigest) ?? null
      return draft && cacheDraft ? { ...draft, errors: [...draft.errors, ...cacheDraft.errors] } : draft
    } : undefined
    const inputDigest = freezeElaborationInput(localInput).inputDigest
    const readonlyRepair = await checkpoints.loadReadonlySpecRepair?.(key, partitionBinding, inputDigest, localInput) ?? await checkpoints.loadPartitionSealRepair?.(key, partitionBinding, inputDigest, localInput)
    const gapRepair = readonlyRepair ? null : await checkpoints.loadGapRepair?.(key, partitionBinding, inputDigest)
    if (readonlyRepair || gapRepair) {
      const prior = (readonlyRepair ?? gapRepair)!.prior
      const priorBase = readonlyRepair?.priorInput ?? localInput
      const priorInput = prior.gapRepair ? { ...priorBase, gapRepair: prior.gapRepair } : prior.readonlySpecRepair ? readonlyRepairInput(priorBase, prior.readonlySpecRepair, checkpoints.readonlyFactRepairSource?.(key, prior.readonlySpecRepair) === true) : priorBase
      if (freezeElaborationInput(priorInput).inputDigest !== prior.inputDigest) reject('只读修复的已审owner不匹配当前完整局部输入')
      const originalRepairInput = gapRepair ? { ...localInput, gapRepair: gapRepair.repair } : readonlyRepairInput(localInput, readonlyRepair!.repair, checkpoints.readonlyFactRepairSource?.(key, readonlyRepair!.repair) === true)
      const originalRepairDigest = freezeElaborationInput(originalRepairInput).inputDigest
      const wholeFileSourcePaths = readonlyRepair?.wholeFileSourcePaths
      const repairedInput = wholeFileSourcePaths?.length
        ? { ...originalRepairInput, readonlySpecRepair: { ...readonlyRepair!.repair, wholeFileSourcePaths } }
        : originalRepairInput
      const usesWholeFiles = repairedInput !== originalRepairInput
      const repairInputDigest = usesWholeFiles ? freezeElaborationInput(repairedInput).inputDigest : originalRepairDigest
      const repairInputs = [{ input: originalRepairInput, digest: originalRepairDigest }]
      if (usesWholeFiles) repairInputs.push({ input: repairedInput, digest: repairInputDigest })
      for (const target of readonlyRepair?.repair.kind === 'candidate_review' ? repairedInput.targets : []) if (target.source !== null && target.source !== localInput.targets.find(original => original.path === target.path)!.source) factBaselines.set(target.path, target.source)
      const cached = saved && repairInputs.find(item => saved.inputDigest === item.digest && JSON.stringify(saved.readonlySpecRepair) === JSON.stringify(item.input.readonlySpecRepair) && JSON.stringify(saved.gapRepair) === JSON.stringify(item.input.gapRepair))
      if (cached && await reusableCache(cached.input, saved)) return saved
      if (saved && !cached && contentHash(JSON.stringify(saved)) !== (readonlyRepair?.repair.acceptedRef ?? gapRepair!.repair.acceptedRef).sha256) reject('只读修复不能绕过另一份当前局部原件')
      for (const { input, digest } of repairInputs) {
        const accepted = (interfaceSeed ? checkpoints.loadAcceptedInterfaceSeed : checkpoints.loadAcceptedElaboration)?.(key, partitionBinding, digest)
        if (accepted) {
          if (JSON.stringify(accepted.readonlySpecRepair) !== JSON.stringify(input.readonlySpecRepair) || JSON.stringify(accepted.gapRepair) !== JSON.stringify(input.gapRepair)) reject('只读修复承接不能改变原诊断来源')
          if (await reusableCache(input, accepted)) return accepted
        }
      }
      const seed = checkpoints.loadElaborationRepairSeed?.(key, partitionBinding, repairInputDigest) ?? undefined
      const schemaPurpose = localInput.phase === 'interface_seed' ? 'interface_seed' : 'generation'
      const oldSchemaDigest = usesWholeFiles ? contentHash(JSON.stringify(elaborationSchema(originalRepairInput, { purpose: schemaPurpose }))) : undefined
      const approvedDraft = prior.rounds.at(-1)?.draft
      const citationDraft = readonlyRepair && !readonlyRepair.repair.kind && approvedDraft?.schemaDigest === contentHash(JSON.stringify(elaborationSchema(repairedInput, { purpose: schemaPurpose }))) ? approvedDraft : undefined
      const { contracts: _contracts, graph: _graph, coverage: _coverage, ...compact } = await elaborate(repairedInput, {
        runner, partitionSealFiles: sealInput.files, seed,
        draft: oldSchemaDigest && cacheDraft?.schemaDigest === oldSchemaDigest ? undefined : cacheDraft ?? (gapRepair || prior.gapRepair ? approvedDraft : citationDraft),
        loadDraft: loadDraft ? schemaDigest => loadDraft(schemaDigest, repairInputDigest) : undefined,
        loadDraftMaterial: localInput.draftProtocol ? async (schemaDigest, request) => {
          const material = await checkpoints.loadElaborationDraftMaterial?.(key, partitionBinding, schemaDigest, request)
          if (material || !oldSchemaDigest || request?.existingDraft) return material ?? null
          const priorDraft = loadDraft?.(oldSchemaDigest, originalRepairDigest) ?? cacheDraft
          if (priorDraft?.schemaDigest !== oldSchemaDigest) return null
          const source = readStageDraft(commonDir, priorDraft, { ...priorDraft, sourceInputId: originalRepairInput.historyInput!.id })
          return { source, errors: priorDraft.errors }
        } : undefined,
        repairDiagnostics: checkpoints.loadElaborationRepairDiagnostics?.(key, partitionBinding, repairInputDigest) ?? undefined,
      })
      checkpoints.save(key, compact)
      return compact
    }
    const cachedInput = (cached: Omit<ElaborationResult, 'contracts' | 'graph' | 'coverage'>): ElaborationInput => {
      if (cached.gapRepair) {
        const restored = { ...localInput, gapRepair: cached.gapRepair }
        if (freezeElaborationInput(restored).inputDigest !== cached.inputDigest) reject('已审GAP续稿原件不匹配当前完整局部输入')
        return restored
      }
      if (!cached.readonlySpecRepair) return localInput
      const restored = readonlyRepairInput(localInput, cached.readonlySpecRepair, checkpoints.readonlyFactRepairSource?.(key, cached.readonlySpecRepair) === true)
      if (freezeElaborationInput(restored).inputDigest !== cached.inputDigest) reject('已审只读owner续修原件不匹配当前唯一冻结摘要')
      for (const target of cached.readonlySpecRepair.kind === 'candidate_review' ? restored.targets : []) if (target.source !== null && target.source !== localInput.targets.find(original => original.path === target.path)!.source) factBaselines.set(target.path, target.source)
      return restored
    }
    if (saved && await reusableCache(cachedInput(saved), saved)) return saved
    const accepted = interfaceSeed ? checkpoints.loadAcceptedInterfaceSeed?.(key, partitionBinding, inputDigest) : checkpoints.loadAcceptedElaboration?.(key, partitionBinding, inputDigest)
    if (accepted) {
      if (await reusableCache(cachedInput(accepted), accepted)) return accepted
    }
    const seed = checkpoints.loadElaborationRepairSeed?.(key, partitionBinding, inputDigest) ?? undefined
    const repairDiagnostics = checkpoints.loadElaborationRepairDiagnostics?.(key, partitionBinding, inputDigest) ?? undefined
    const result = await elaborate(localInput, {
      runner, seed, draft: cacheDraft, loadDraft,
      loadCrossFreezeAuthor: (digest, _binding, request) => checkpoints.loadCrossFreezeElaborationAuthor?.(key, plan, partition, localInput, digest, repairDiagnostics?.round.crossFreezeAuthor, request) ?? null,
      loadDraftMaterial: localInput.draftProtocol ? (schemaDigest, request) => checkpoints.loadElaborationDraftMaterial?.(key, partitionBinding, schemaDigest, request) ?? null : undefined,
      repairDiagnostics,
    })
    const { contracts: _contracts, graph: _graph, coverage: _coverage, ...compact } = result
    checkpoints.save(key, compact)
    return compact
  }
  const byPartition = new Map<string, Omit<ElaborationResult, 'contracts' | 'graph' | 'coverage'>>()
  let pending = writers.filter(partition => seeds.has(partition.id))
  while (pending.length) {
    const layer = pending.filter(partition => !pending.some(ancestor => ancestor.id !== partition.id && seeds.get(partition.id)!.parentPath.startsWith(seeds.get(ancestor.id)!.parentPath.slice(0, -'spec.md'.length))))
    const results = await mapSyncPartitions(layer, maxParallel, input.signal, run)
    for (let index = 0; index < layer.length; index++) byPartition.set(layer[index].id, results[index])
    const failed = primaryPartitionFailure(results.filter(result => !result.structurePassed || !result.reviewPassed))
    if (failed) return { ...failed, contracts: [], graph: null, coverage: null, partitionEvidence: writers.filter(partition => byPartition.has(partition.id)).map(partition => ({ partitionId: partition.id, resultRef: writeEvidence(commonDir, byPartition.get(partition.id)!) })) }
    for (const [index, result] of results.entries()) {
      for (const change of result.changes) settledSources.set(change.path, change.source)
      if (propagate) {
        const partition = layer[index], impact = authoredParentImpact(input, partition, seeds.get(partition.id)!, result)
        if (impact) parents.push(impact)
      }
    }
    pending = pending.filter(partition => !byPartition.has(partition.id))
  }
  const remaining = writers.filter(partition => !byPartition.has(partition.id))
  const impactFailures: Error[] = []
  const parallel = await mapSyncPartitions(remaining, maxParallel, input.signal, async partition => {
    try { return await run(partition) }
    catch (error) {
      if (!(error instanceof Error) || !('code' in error) || error.code !== 'cross_freeze_impact_review_retry') throw error
      impactFailures.push(error)
      return null
    }
  })
  if (impactFailures.length) throw impactFailures[0]
  for (const [index, result] of parallel.entries()) if (result) byPartition.set(remaining[index].id, result)
  const results = writers.map(partition => byPartition.get(partition.id)!)
  const first = results[0]
  if (!first) reject('分区细化结果为空')
  independentTraces(results.flatMap(result => result.rounds.flatMap(round => round.traces)))
  const reviewedChanges = partitionReviewedChanges(input, results)
  const partitionEvidence = results.map((result, index) => ({ partitionId: writers[index].id, resultRef: writeEvidence(commonDir, result) }))
  const projection = input.verifications && results.every(result => result.structurePassed && result.reviewPassed)
    ? projectPartitionVerificationOwnership(input, reviewedChanges, elaborationTargetBindings(input).filter(binding => plan.partitions.some(partition => partition.targets.some(target => target.path === input.targets[binding.targetIndex].path)) || descendants.some(node => node.path === binding.path)).map(binding => binding.path)) : null
  const verificationProjectionRef = projection ? checkpoints.save('partition:verification-ownership', { ...projection.evidence, partitionPlanDigest: plan.digest, partitionEvidence }) : undefined
  const candidateChanges = (projection?.changes ?? reviewedChanges).map(({ nodeId, path, beforeDigest, source }) => ({ nodeId, path, beforeDigest, source }))
  const changes = candidateChanges.map(change => ({ ...change, contentDigest: contentHash(change.source) }))
  const applicability = partitionApplicability(results)
  const inheritedAuthoredParentScope = writers.flatMap(partition => inherited.get(partition.id) ?? [])
  const scopedSealInput = inheritedAuthoredParentScope.length ? { ...sealInput, inheritedAuthoredParentScope } : sealInput
  const seal = sealPartitionedElaboration(scopedSealInput, candidateChanges, applicability, results.flatMap(result => result.readonlySpecRepair && ['candidate_review', 'contract_omission'].includes(result.readonlySpecRepair.kind ?? '') ? [result.readonlySpecRepair] : []), factBaselines, input.historicalCoverageDigest ? checkpoints.historicalCoverage?.(input.historicalCoverageDigest) : undefined)
  const readiness = seal.seal.passed ? projectElaborationFlowReadiness(seal.graph, seal.coverage) : { readyFlowIds: [], blockedFlows: [] }
  const gaps = seal.contracts.flatMap(contract => contract.items.filter((item): item is import('@spexcode/spec-core/contracts').Gap => item.kind === 'GAP'))
  const localStructurePassed = results.every(result => result.structurePassed)
  const reviewPassed = results.every(result => result.reviewPassed)
  const structurePassed = localStructurePassed && seal.seal.passed
  const failed = primaryPartitionFailure(results.filter(result => !result.structurePassed || !result.reviewPassed || result.failure))
  const status = !structurePassed || !reviewPassed
    ? failed?.status ?? 'failed'
    : gaps.some(gap => gap.gapKind === 'conflict') ? 'conflict' : gaps.length ? 'needs_input' : 'complete'
  const failure = failed?.failure ?? (!seal.seal.passed ? { code: 'partition_final_seal_failed', message: JSON.stringify(seal.seal.findings.map(({ code, itemId, message }) => ({ code, itemId, message }))) } : null)
  const compact = { ...first, partitionBinding: undefined, readonlySpecRepair: undefined, gapRepair: undefined, repairDiagnostics: undefined, phase: 'partitioned_final' as const, inputDigest: partitionedElaborationInputDigest(plan.digest, results.map(result => result.inputDigest), analysisOnlyPartitions), candidateDigest: seal.seal.candidateDigest, changes,
    readyIds: structurePassed ? seal.coverage.items.filter(item => item.blockedBy.length === 0 && item.kind !== 'GAP').map(item => item.id) : [], readyFlowIds: readiness.readyFlowIds,
    blockedIds: seal.coverage.items.filter(item => item.blockedBy.length > 0).map(item => item.id), blockedFlows: readiness.blockedFlows,
    retiredIds: unique([...results.flatMap(result => result.retiredIds), ...seal.resolvedGapIds]), nodeChanges: [...input.nodeChanges ?? []],
    gaps, rounds: results.flatMap(result => result.rounds),
    deferredImplementationFindings: results.flatMap(result => result.deferredImplementationFindings), blockedStructureFindings: results.flatMap(result => result.blockedStructureFindings),
    structurePassed, reviewPassed, status, failure,
    contracts: seal.contracts, graph: seal.graph, coverage: seal.coverage, partitionSeal: seal.seal,
    partitionEvidence, ...(analysisOnlyPartitions.length ? { analysisOnlyPartitions } : {}), ...(verificationProjectionRef ? { verificationProjectionRef } : {}),
  }
  return compact
}

/** 完整候选复核沿原分区覆盖取证；协调器认证正式来源，输出不代替原批准。 */
export async function inspectPartitionedElaborationGaps(input: ElaborationInput, plan: SyncPartitionPlan, aggregateRef: BlobRef, runner: ElaborationRunner, composed?: ComposedInputRef, previous?: { ref: BlobRef; evidence: ElaborationGapReviewEvidence; traces: readonly ElaborationTrace[] }, checkpoints: Pick<PartitionCheckpoints, 'historicalCoverage'> = {}): Promise<ElaborationGapReviewEvidence | null> {
  if (!input.historyInput) reject('GAP复核缺少冻结输入')
  input = await partitionSealInput(input, plan, composed)
  const commonDir = input.historyInput!.source.commonDir
  const aggregate = JSON.parse(readEvidence(commonDir, aggregateRef).toString('utf8')) as Omit<ElaborationResult, 'contracts' | 'graph' | 'coverage'>
  const seal = aggregate.partitionSeal
  if (aggregate.phase !== 'partitioned_final' || !aggregate.structurePassed || !aggregate.reviewPassed || aggregate.failure || !seal?.passed
    || aggregate.candidateDigest !== seal.candidateDigest || aggregate.candidateDigest !== contentHash(JSON.stringify({ inputDigest: seal.inputDigest, changes: seal.changes, applicability: seal.applicability, nodeChanges: seal.nodeChanges }))) reject('GAP复核必须绑定原已审完整候选和通过的封口摘要')
  const ownerRefs = aggregate.partitionEvidence ?? []
  const locals = ownerRefs.map(owner => {
    const local = JSON.parse(readEvidence(commonDir, owner.resultRef).toString('utf8')) as Omit<ElaborationResult, 'contracts' | 'graph' | 'coverage'>
    if (!plan.partitions.some(partition => partition.id === owner.partitionId) || local.partitionBinding?.planDigest !== plan.digest || local.partitionBinding.partitionId !== owner.partitionId || !local.structurePassed || !local.reviewPassed || local.failure) reject('GAP复核局部原件不属于同一已审分区计划')
    return local
  })
  if (!partitionedElaborationCoverageMatches(plan.partitions.map(partition => partition.id), ownerRefs.map(owner => owner.partitionId), aggregate.analysisOnlyPartitions?.map(owner => owner.partitionId) ?? [])
    || JSON.stringify(aggregate.analysisOnlyPartitions ?? []) !== JSON.stringify(analysisOnlyPartitionEvidence(commonDir, plan, input.analysis))
    || aggregate.inputDigest !== partitionedElaborationInputDigest(plan.digest, locals.map(local => local.inputDigest), aggregate.analysisOnlyPartitions)) reject('GAP复核缺少完整且唯一的P1/P0 owner原件')
  const changes = partitionReviewedChanges(input, locals)
  if (changes.length !== seal!.changes.length || new Set(changes.map(change => change.path)).size !== changes.length
    || seal!.changes.some(change => !changes.some(local => local.path === change.path && local.nodeId === change.nodeId && local.beforeDigest === change.beforeDigest && withoutVerificationTables(local.source) === withoutVerificationTables(change.source)))
    || aggregate.changes.some(change => change.contentDigest !== contentHash(change.source) || !seal!.changes.some(sealed => sealed.path === change.path && sealed.nodeId === change.nodeId && sealed.beforeDigest === change.beforeDigest && sealed.source === change.source))
    || aggregate.changes.length !== seal!.changes.length) reject('GAP复核并集与原已审owner正文不一致')
  const existing = new Set([...input.targets, ...input.context ?? []].flatMap(target => target.source ? parseContract({ ...target, source: target.source }).contract?.items.map(item => item.id) ?? [] : []))
  const reviewed = new Set(locals.flatMap(local => local.gapRepair ? (JSON.parse(readEvidence(commonDir, local.gapRepair.reviewRef).toString('utf8')) as ElaborationGapReviewCheckpoint).gapIds : []))
  const gapIds = seal!.changes.flatMap(change => parseContract(change).contract!.items).filter(item => item.kind === 'GAP' && item.gapKind === 'missing_fact' && ['code', 'derived'].includes(item.source.kind) && !existing.has(item.id) && !reviewed.has(item.id)).map(item => item.id)
  if (!gapIds.length) return null
  const candidate = { inputDigest: seal!.inputDigest, changes: seal!.changes, applicability: seal!.applicability, nodeChanges: seal!.nodeChanges }
  return inspectElaborationGaps(input, candidate, gapIds, { aggregateRef, partitionPlanDigest: plan.digest, ownerRefs, ...(previous ? { previousReviewRef: previous.ref } : {}) }, [...locals.flatMap(local => local.rounds.flatMap(round => round.traces)), ...previous?.traces ?? []], runner, previous?.evidence, input.historicalCoverageDigest ? checkpoints.historicalCoverage?.(input.historicalCoverageDigest) : undefined)
}

/** P1新身份与实际依赖完成后冻结候选审查覆盖；沿用原分区身份及原独审原件。 */
export function completeSyncPartitionPlan(plan: SyncPartitionPlan, contracts: readonly Contract[], files: ReadonlyMap<string, string>, authorization: { writePaths: readonly string[]; readonlyPaths: readonly string[] }, analysis?: CodeBehaviorEvidence): SyncPartitionPlan {
  const partitions = plan.partitions.map(partition => {
    const added = analysis?.analysis.newNodes.filter(node => within(node.codePath, partition.sourcePaths)).map(node => ({ nodeId: node.nodeId, path: node.path, rawSource: node.rawSource })) ?? []
    const targets = [...partition.targets, ...added]
    const owned = contracts.filter(contract => targets.some(target => target.path === contract.path))
    const approvedWrites = owned.flatMap(contract => [...contract.code, ...contract.items.flatMap(item => item.kind === 'AC' ? [item.test] : [])]).map(anchor => anchor.split('#')[0]).filter(path => within(path, authorization.writePaths) && !authorization.readonlyPaths.some(oracle => within(path, [oracle]) || within(oracle, [path])))
    const readPaths = new Set([...partition.readPaths, ...targets.map(target => target.path)])
    for (const contract of owned) {
      for (const anchor of [...contract.code, ...contract.related]) readPaths.add(anchor.split('#')[0])
      for (const item of contract.items) { if (item.kind === 'AC') readPaths.add(item.test.split('#')[0]); if (item.kind !== 'VERIFY' && item.source.kind === 'code') readPaths.add(item.source.ref.split('#')[0]) }
    }
    const needed = new Set(owned.flatMap(contract => contract.items.flatMap(item => contractReferences(item).map(ref => ref.id))))
    let changed = true
    while (changed) { changed = false; for (const contract of contracts) if (contract.items.some(item => needed.has(item.id))) {
      if (!readPaths.has(contract.path)) { readPaths.add(contract.path); changed = true }
      for (const item of contract.items) for (const ref of contractReferences(item)) if (!needed.has(ref.id)) { needed.add(ref.id); changed = true }
    } }
    const bodies = new Map<string, number>()
    for (const [path, source] of files) if (within(path, [...readPaths])) bodies.set(contentHash(source), Buffer.byteLength(source))
    return { ...partition, targets, readPaths: [...readPaths].sort(), writePaths: unique([...partition.writePaths, ...added.map(target => target.path), ...approvedWrites]), readBytes: [...bodies.values()].reduce((sum, size) => sum + size, 0) }
  })
  const owner = new Map<string, string>()
  for (const partition of partitions) for (const contract of contracts.filter(contract => partition.targets.some(target => target.path === contract.path))) for (const item of contract.items) {
    if (owner.has(item.id)) reject(`业务身份存在多个分区writer: ${item.id}`)
    owner.set(item.id, partition.id)
  }
  const dependencies = new Map(plan.dependencies.map(edge => [`${edge.from}\0${edge.to}`, { ...edge, contractIds: [...edge.contractIds], paths: [...edge.paths] }]))
  for (const contract of contracts) for (const item of contract.items) for (const ref of contractReferences(item)) {
    const from = owner.get(item.id), to = owner.get(ref.id)
    if (!from || !to || from === to) continue
    const key = `${from}\0${to}`, edge = dependencies.get(key) ?? { from, to, contractIds: [], paths: [] }
    edge.contractIds = unique([...edge.contractIds, item.id, ref.id]); edge.paths = unique([...edge.paths, contract.path, ...contracts.filter(candidate => candidate.items.some(candidate => candidate.id === ref.id)).map(candidate => candidate.path)])
    dependencies.set(key, edge)
  }
  const completed = { ...plan, partitions, dependencies: [...dependencies.values()].sort((a, b) => `${a.from}:${a.to}`.localeCompare(`${b.from}:${b.to}`)) }
  return { ...completed, digest: contentHash(JSON.stringify({ parentPlanDigest: plan.digest, ...completed, digest: undefined })) }
}

function localGeneration(input: GenerationInput, partition: SyncPartition, commonDir: string, repair?: GenerationOptions['implementationRepair']): GenerationInput {
  const lifecyclePaths = input.nodeChanges?.filter(change => partition.targets.some(target => target.path === change.from.path || change.action === 'move' && target.path === change.to.path)).map(change => change.from.path) ?? []
  const oldTests = input.existingAcceptance.filter(item => partition.targets.some(target => target.path === item.path) || lifecyclePaths.includes(item.path)).map(item => item.test.split('#')[0])
  const readPaths = unique([...partition.readPaths, ...lifecyclePaths, ...oldTests, ...input.elaboratedSpecs.filter(spec => partition.targets.some(target => target.path === spec.path) || input.analysis?.analysis.newNodes.some(node => node.path === spec.path && partition.sourcePaths.includes(node.codePath))).map(spec => spec.path)])
  const ownerPaths = historicalOwnerPaths(input, partition.targets)
  const priorPaths = new Set(readPaths)
  for (const prior of input.priorContext ?? []) for (const ownerPath of ownerPaths) {
    const source = prior.files.get(ownerPath)
    if (!source) continue
    const actualPaths = [...prior.entries.map(entry => entry.path), ...prior.objects.map(object => object.entry.path)]
    for (const path of obligationPaths(source, ownerPath, actualPaths)) priorPaths.add(path)
  }
  const files = new Map([...input.files].filter(([path]) => within(path, readPaths)))
  const contracts = input.contracts.filter(contract => within(contract.path, readPaths))
  const owned = new Set([...partition.contractIds, ...partition.flowIds, ...contracts.filter(contract => partition.targets.some(target => target.path === contract.path) || input.analysis?.analysis.newNodes.some(node => node.path === contract.path && partition.sourcePaths.includes(node.codePath))).flatMap(contract => contract.items.map(item => item.id)), ...historicalRetiredIds(input, partition.targets)])
  const ownedSpecPaths = new Set([...partition.targets.map(target => target.path), ...input.nodeChanges?.filter(change => lifecyclePaths.includes(change.from.path)).flatMap(change => change.action === 'move' ? [change.from.path, change.to.path] : [change.from.path]) ?? [], ...input.elaboratedSpecs.filter(spec => input.analysis?.analysis.newNodes.some(node => node.path === spec.path && partition.sourcePaths.includes(node.codePath))).map(spec => spec.path)])
  const writablePaths = unique([...partition.writePaths.filter(path => within(path, input.allowedScope.paths)), ...input.allowedScope.paths.filter(path => within(path, partition.writePaths))])
  return { ...input, requestKey: `${input.requestKey}:partition:${partition.id}`, files, contracts, priorContext: projectPriorContext(input.priorContext, [...priorPaths]), readonlyContractPaths: contracts.filter(contract => !partition.targets.some(target => target.path === contract.path)).map(contract => contract.path),
    readyIds: input.readyIds.filter(id => owned.has(id)), blockedIds: input.blockedIds.filter(id => owned.has(id)),
    retiredIds: input.retiredIds?.filter(id => owned.has(id)), retiredOwners: input.retiredOwners?.filter(item => owned.has(item.id)),
    elaboratedSpecs: input.elaboratedSpecs.filter(spec => partition.targets.some(target => target.path === spec.path) || input.analysis?.analysis.newNodes.some(node => node.path === spec.path && partition.sourcePaths.includes(node.codePath))),
    analysis: partitionAnalysisEvidence(commonDir, input.analysis, partition.id),
    facts: input.facts.filter(fact => (!fact.source.startsWith('code:') || within(fact.source.slice(5).split('#')[0], readPaths)) && (!fact.source.startsWith('derived:') || contracts.some(contract => contract.items.some(item => item.id === fact.source.slice(8))))),
    existingAcceptance: input.existingAcceptance.filter(item => within(item.path, readPaths)),
    mandatoryTests: input.mandatoryTests.filter(test => within(test.testPath, readPaths)),
    nodeChanges: input.nodeChanges?.filter(change => partition.targets.some(target => target.path === change.from.path || change.action === 'move' && target.path === change.to.path)),
    ...(repair && { repairContext: implementationRepairContext(repair.previous, repair.findings.filter(finding => finding.relatedIds?.some(id => owned.has(id)))) }),
    allowedScope: { paths: writablePaths.filter(path => path !== '.spec' && !path.startsWith('.spec/') || ownedSpecPaths.has(path)), contractIds: input.allowedScope.contractIds.filter(id => owned.has(id)), flowIds: input.allowedScope.flowIds.filter(id => owned.has(id)) },
  }
}

type LocalGeneration = { partition: SyncPartition; input: GenerationInput }
export type RetainedCandidateRepairOwner = { partitionId: string; specPaths: string[]; codePaths: string[]; repairContext: NonNullable<GenerationInput['repairContext']> }
export type RetainedCandidateRepair = { source: RetainedCandidateRepairSource; candidate: CandidateRef; owners: RetainedCandidateRepairOwner[]; traces: ElaborationTrace[]; filePlan: FileWriterPlan }

export function retainedCandidateRepairPaths(source: RetainedCandidateRepairSource, owner: RetainedCandidateRepairOwner): readonly string[] {
  return source.version === 'candidate-mapping-repair-v1' ? owner.specPaths : owner.codePaths
}
export const IMPLEMENTATION_PLAN_SCHEMA: Record<string, unknown> = { type: 'object', additionalProperties: false, required: ['version', 'paths'], properties: { version: { type: 'string', enum: ['sync-implementation-plan-v1'] }, paths: { type: 'array', items: { type: 'string', minLength: 1 } } } }
export type ImplementationPlanBasis = {
  request: Omit<ElaborationSessionRequest, 'signal'>
  context: Record<string, unknown> & { partitionId: string; inputId: string; policy: GenerationInput['policy']; files: [string, string][] }
  sourceTree: string
  composedTree: string
}
export type ImplementationPlanInheritance = TestPathEvidenceBinding & { version: 'implementation-plan-inheritance-v1'; bindingRef: BlobRef; fromOperationId: string; fromAttemptId: string; resultRef: BlobRef; omittedTestPaths?: readonly string[]; omittedSourcePaths?: readonly string[]; sourceScopeRef?: BlobRef }
export type ImplementationPlanProposal = { paths: string[]; trace: ElaborationTrace; inheritedPlan?: ImplementationPlanInheritance }
export type FileWriterPlan = {
  version: 'sync-file-writers-v1'
  writers: { partitionId: string; paths: string[] }[]
  traces: ElaborationTrace[]
  inheritedPlans?: { partitionId: string; resultRef: BlobRef }[]
}

export function partitionsWithFileWriters(plan: SyncPartitionPlan, filePlan: FileWriterPlan): SyncPartitionPlan {
  return { ...plan, partitions: plan.partitions.map(partition => {
    const paths = filePlan.writers.find(writer => writer.partitionId === partition.id)?.paths ?? []
    return { ...partition, readPaths: unique([...partition.readPaths, ...paths]), writePaths: unique([...partition.writePaths, ...paths]) }
  }) }
}

export function mappingRepairOwners(commonDir: string, plan: SyncPartitionPlan, candidate: CandidateRef, findings: readonly ContractFinding[], specs: GenerationInput['elaboratedSpecs'], sourcePaths: readonly string[], oraclePaths: readonly string[]): RetainedCandidateRepairOwner[] | null {
  const entries = new Map(verifyCandidate(commonDir, candidate).map(entry => [entry.path, entry]))
  const implementedPaths = actualTreeDiff(readTree(commonDir, candidate.baseTree), [...entries.values()]).map(change => change.path)
  const owners = new Map<string, RetainedCandidateRepairOwner>()
  for (const finding of findings) {
    const matches = plan.partitions.filter(partition => partition.targets.some(target => target.path === finding.path && target.nodeId === finding.nodeId) && within(finding.path, partition.writePaths))
    const [local] = matches, entry = entries.get(finding.path)
    if (finding.code !== 'missing-implementation' || finding.severity !== 'error' || !finding.itemId || !candidate.coveredScope.contractIds.includes(finding.itemId)
      || !candidate.coveredScope.paths.includes(finding.path) || matches.length !== 1 || !entry || entry.mode === '120000') return null
    const source = readObject(commonDir, entry.oid).toString('utf8'), contract = parseContract({ nodeId: finding.nodeId, path: finding.path, source }).contract
    if (!contract || contract.code.length || Object.hasOwn(parseFrontmatter(source).fm, 'code') || !contract.items.some(item => item.id === finding.itemId && ['REQ', 'RULE', 'TR'].includes(item.kind)) || !specs.some(spec => spec.path === finding.path && spec.source === source)) return null
    const codePaths = implementedPaths.filter(path => !isHostPrivatePath(path) && within(path, sourcePaths) && within(path, local.writePaths) && entries.has(path) && entries.get(path)!.mode !== '120000' && !within(path, oraclePaths))
    if (!codePaths.length || codePaths.some(path => plan.partitions.some(other => other !== local && within(path, other.writePaths)))) return null
    const owner = owners.get(local.id) ?? { partitionId: local.id, specPaths: [], codePaths, repairContext: { previousOutput: null, diagnostics: [] } }
    owner.specPaths = unique([...owner.specPaths, finding.path])
    const diagnostic = { ...finding, codePaths }
    owner.repairContext = implementationRepairContext(owner.repairContext, [diagnostic])!
    owners.set(owner.partitionId, owner)
  }
  if (!owners.size || plan.dependencies.some(edge => owners.has(edge.from) && owners.has(edge.to))) return null
  return plan.partitions.flatMap(partition => owners.get(partition.id) ?? [])
}

type SemanticRepairVerification = Pick<GenerationInput, 'mandatoryTests' | 'verifications'>

function crossOwnerRepairBridge(edge: SyncPartitionPlan['dependencies'][number], source: { partition: SyncPartition; contract: Contract; rule: ContractItem },
  target: { partition: SyncPartition; contract: Contract; affected: readonly ContractItem[] }, items: readonly ContractItem[], checked: readonly string[], verification: SemanticRepairVerification): boolean {
  const crosses = (from: SyncPartition, to: SyncPartition, a: string, b: string) =>
    edge.from === from.id && edge.to === to.id && edge.contractIds.includes(a) && edge.contractIds.includes(b)
  const connected = (item: ContractItem) => item.kind !== 'VERIFY' &&
    (crosses(source.partition, target.partition, source.rule.id, item.id) && contractReferences(source.rule).some(ref => ref.id === item.id && ref.kinds.includes(item.kind))
     || crosses(target.partition, source.partition, item.id, source.rule.id) && contractReferences(item).some(ref => ref.id === source.rule.id && ref.kinds.includes(source.rule.kind)))
  if (target.affected.length ? target.affected.every(connected) : target.contract.items.some(connected)) return true
  return source.contract.items.some(a => {
    if (a.kind !== 'AC' || !a.covers.includes(source.rule.id) || !checked.includes(a.id)) return false
    const { path, anchor } = parseCodeEntry(a.test)
    const definitions = items.filter((item): item is Verification => item.kind === 'VERIFY' && item.id === a.command)
    if (!anchor || definitions.length !== 1 || !verification.mandatoryTests.some(test => test.verificationId === a.command && test.testPath === path && test.testId === anchor)) return false
    const definition = definitions[0]
    const registered = verification.verifications.filter(item => item.id === definition.id)
    if (registered.length !== 1 || registered[0].cwd !== definition.cwd || registered[0].timeoutMs !== definition.timeoutMs || JSON.stringify(registered[0].command) !== JSON.stringify(definition.command)) return false
    return target.contract.items.some(b => b.kind === 'AC' && b.test === a.test && b.command === a.command
      && target.affected.every(item => item.id === b.id || b.covers.includes(item.id))
      && (definition.path === source.contract.path && crosses(target.partition, source.partition, b.id, definition.id)
       || definition.path === target.contract.path && crosses(source.partition, target.partition, a.id, definition.id)))
  })
}

export async function semanticRepairOwners(commonDir: string, plan: SyncPartitionPlan, candidate: CandidateRef, reviews: NonNullable<GenerationResult['partitionEvidence']>, sourcePaths: readonly string[], oraclePaths: readonly string[], verification?: SemanticRepairVerification): Promise<RetainedCandidateRepairOwner[] | null> {
  const entries = new Map(verifyCandidate(commonDir, candidate).map(entry => [entry.path, entry]))
  const contracts = [...entries.values()].filter(entry => entry.path.startsWith('.spec/') && entry.path.endsWith('/spec.md') && entry.mode !== '120000')
    .flatMap(entry => parseContract({ path: entry.path, nodeId: entry.path.split('/').at(-2)!, source: readObject(commonDir, entry.oid).toString('utf8') }).contract ?? [])
  const items = contracts.flatMap(contract => contract.items)
  const protectedTests = [...oraclePaths, ...items.flatMap(item => item.kind === 'AC' ? [parseCodeEntry(item.test).path] : [])]
  const covered = new Set([...candidate.coveredScope.contractIds, ...candidate.coveredScope.flowIds])
  const owns = (partition: SyncPartition, location: { path: string; nodeId: string }) =>
    partition.targets.some(target => target.path === location.path && target.nodeId === location.nodeId)
  const ownerOf = (location: { path: string; nodeId: string }) => {
    const matches = plan.partitions.filter(partition => owns(partition, location))
    return matches.length === 1 ? matches[0] : undefined
  }
  if (new Set(reviews.map(member => member.partitionId)).size !== reviews.length) return null
  const owners = new Map<string, RetainedCandidateRepairOwner>()
  for (const member of reviews) {
    const { review } = member
    if (member.candidateDigest !== candidate.digest || review.candidateDigest !== candidate.digest || review.inputId !== candidate.sourceInputId) return null
    if (review.verdict === 'accept' && !review.findings.length) continue
    const partition = plan.partitions.find(item => item.id === member.partitionId)
    const reviewEdges = verification ? plan.dependencies.filter(edge => `edge:${edge.from}:${edge.to}` === member.partitionId) : []
    if (reviewEdges.length > 1) return null
    const edgeReview = reviewEdges[0]
    if (!partition && !edgeReview || review.verdict !== 'repair' || !review.findings.length) return null
    for (const finding of review.findings) {
      const rule = /^(?:contract:)?(\.spec\/[^#\r\n]+\/spec\.md)#([\w-]+)$/.exec(finding.ruleLocation)
      const position = /^([^:#\r\n]+):([1-9]\d*)(?::([1-9]\d*))?$/.exec(finding.codeLocation)
      if (finding.kind !== 'repair' || !rule || !position || !finding.affectedIds.includes(rule[2]) || new Set(finding.affectedIds).size !== finding.affectedIds.length) return null
      const [, path, line, column] = position, entry = entries.get(path)
      const contract = contracts.find(item => item.path === rule[1])
      const affected = items.filter(item => finding.affectedIds.includes(item.id))
      if (!contract || finding.affectedIds.some(id => !covered.has(id) || affected.filter(item => item.id === id).length !== 1)
        || !entry || entry.mode === '120000' || !candidate.coveredScope.paths.includes(path) || !within(path, sourcePaths)
        || isHostPrivatePath(path) || path.startsWith('.spec/') || within(path, protectedTests)) return null
      const writers = plan.partitions.filter(writer => within(path, writer.writePaths))
      if (writers.length !== 1) return null
      const writer = writers[0]
      const bytes = readObject(commonDir, entry.oid)
      const actual = isUtf8Text(bytes) ? bytes.toString('utf8').split(/\r?\n/)[Number(line) - 1] : undefined
      if (!actual?.trim() || column && Number(column) > actual.length) return null
      if (!verification) {
        if (writer !== partition || !owns(writer, contract) || !contract.code.some(anchor => parseCodeEntry(anchor).path === path) || affected.some(item => !owns(writer, item))) return null
      } else {
        const source = ownerOf(contract), ruleItem = contract.items.find(item => item.id === rule[2])
        const endpoints = edgeReview && [edgeReview.from, edgeReview.to]
        if (!source || !ruleItem || !review.checkedIds.includes(ruleItem.id)
          || partition && source !== partition || endpoints && (!endpoints.includes(source.id) || !endpoints.includes(writer.id))) return null
        if (source === writer) {
          if (!contract.code.some(anchor => parseCodeEntry(anchor).path === path) || affected.some(item => !owns(writer, item) || !review.checkedIds.includes(item.id))) return null
        } else {
          const sourceItems = affected.filter(item => item.path === contract.path)
          const targetItems = affected.filter(item => item.path !== contract.path)
          const targetContracts = contracts.filter(item => item.code.some(anchor => parseCodeEntry(anchor).path === path))
          const target = targetContracts[0]
          if (targetContracts.length !== 1 || ownerOf(target) !== writer || !writer.writePaths.includes(path)
            || !edgeReview && (!within(path, source.readPaths) || !within(target.path, source.readPaths))
            || sourceItems.some(item => !review.checkedIds.includes(item.id)) || targetItems.some(item => item.path !== target.path)) return null
          const bridges = (edgeReview ? [edgeReview] : plan.dependencies).filter(edge =>
            edge.paths.includes(contract.path) && edge.paths.includes(target.path) && crossOwnerRepairBridge(edge,
              { partition: source, contract, rule: ruleItem }, { partition: writer, contract: target, affected: targetItems }, items, review.checkedIds, verification))
          if (bridges.length !== 1) return null
          const anchors = target.code.filter(anchor => parseCodeEntry(anchor).path === path)
          const evidence = await validateFrozenAnchors(buildContractGraph([{ ...target, code: anchors, related: [], items: [] }]), new Map([[path, bytes.toString('utf8')]]))
          if (evidence.findings.some(finding => finding.severity === 'error')
            || evidence.anchors.filter(anchor => anchor.unit && !anchor.unit.typeOnly && anchor.unit.start <= Number(line) && anchor.unit.end >= Number(line)).length !== 1) return null
        }
      }
      const owner: RetainedCandidateRepairOwner = owners.get(writer.id) ?? { partitionId: writer.id, specPaths: [], codePaths: [], repairContext: { previousOutput: null, diagnostics: [] } }
      owner.codePaths = unique([...owner.codePaths, path])
      owner.repairContext.diagnostics = [...owner.repairContext.diagnostics, { code: finding.kind, message: JSON.stringify(finding) }]
      owners.set(writer.id, owner)
    }
  }
  return owners.size ? plan.partitions.flatMap(partition => owners.get(partition.id) ?? []) : null
}

function candidateFileChanges(commonDir: string, candidate: CandidateRef): CandidateChanges['changes'] {
  const entries = new Map(verifyCandidate(commonDir, candidate).map(entry => [entry.path, entry]))
  return actualTreeDiff(readTree(commonDir, candidate.baseTree), [...entries.values()]).map(change => ({ path: change.path, beforeDigest: change.preDigest, beforeMode: change.preMode as CandidateChanges['changes'][number]['beforeMode'], content: entries.has(change.path) ? readObject(commonDir, entries.get(change.path)!.oid).toString('utf8') : null, mode: change.postMode as CandidateChanges['changes'][number]['mode'] }))
}

export function retainedCandidateRepairMatches(commonDir: string, repair: Pick<RetainedCandidateRepair, 'source' | 'candidate' | 'owners'>, candidate: CandidateRef): boolean {
  const before = new Map(verifyCandidate(commonDir, repair.candidate).map(entry => [entry.path, entry]))
  const after = new Map(verifyCandidate(commonDir, candidate).map(entry => [entry.path, entry]))
  const changed = actualTreeDiff([...before.values()], [...after.values()])
  const paths = repair.owners.flatMap(owner => retainedCandidateRepairPaths(repair.source, owner))
  return candidate.baseTree === repair.candidate.baseTree && candidate.sourceInputId === repair.candidate.sourceInputId
    && JSON.stringify(candidate.coveredScope) === JSON.stringify(repair.candidate.coveredScope) && changed.length === paths.length
    && changed.every(change => {
      const owner = repair.owners.find(owner => retainedCandidateRepairPaths(repair.source, owner).includes(change.path))
      const previous = before.get(change.path), written = after.get(change.path)
      if (!owner || !previous || !written || previous.mode !== written.mode || written.mode === '120000') return false
      if (repair.source.version !== 'candidate-mapping-repair-v1') return true
      const original = readObject(commonDir, previous.oid).toString('utf8'), repaired = readObject(commonDir, written.oid).toString('utf8')
      const header = /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/.exec(repaired)?.[0]
      if (!header || header.replace(/^code:[^\r\n]*(?:\r?\n[ \t]+-[ \t]+[^\r\n]*)*\r?\n/m, '') + repaired.slice(header.length) !== original) return false
      const { code } = parseFrontmatter(repaired).fm
      const anchors = Array.isArray(code) ? code : typeof code === 'string' ? [code] : []
      return anchors.length > 0 && anchors.every(value => { const anchor = parseCodeEntry(value); return Boolean(anchor.anchor) && owner.codePaths.includes(anchor.path) })
    })
}

export function implementationPlanningPartitions(partitions: readonly SyncPartition[], contracts: readonly Contract[], nodeChanges: GenerationInput['nodeChanges'] = []): string[] {
  return partitions.filter(partition => {
    const ownsSource = contracts.some(contract => contract.code.length && partition.targets.some(target => target.path === contract.path))
    const parentOnly = partition.targets.some(target => partitions.some(other => other.id !== partition.id && other.targets.some(child => child.path.startsWith(`${target.path.slice(0, -'spec.md'.length)}`))))
    const retiredOnly = partition.targets.length > 0 && partition.targets.every(target => nodeChanges?.some(change => change.action === 'retire' && change.from.path === target.path))
    return !ownsSource && !parentOnly && !retiredOnly
  }).map(partition => partition.id)
}

/** 从真实局部/跨边输入投影尚需派发的阶段，预算和最终独审共用同一业务集合。 */
export function implementationGenerationDispatch(input: GenerationInput, plan: SyncPartitionPlan, specOnly: boolean, options?: Pick<GenerationOptions, 'implementationRepair' | 'specOnlyAuthorGuidance'>): { interfaceParents: Set<string>; locals: LocalGeneration[]; reviews: { id: string; input: GenerationInput }[]; planningIds: string[]; requiredKeys: string[]; specWritePaths: string[] } {
  const commonDir = input.snapshot.source.commonDir
  const repair = options?.implementationRepair
  const selection = implementationPartitionSelection(plan, input.contracts)
  const locals = selection.partitions.map(partition => ({ partition, input: localGeneration(input, partition, commonDir, repair) })).filter(local => local.input.readyIds.length)
  const reviews = [...locals.map(local => ({ id: local.partition.id, input: local.input })), ...selection.dependencies.map((edge, index) => {
    const endpoints = plan.partitions.filter(partition => [edge.from, edge.to].includes(partition.id))
    const paths = unique(endpoints.flatMap(partition => partition.readPaths)), targets = endpoints.flatMap(partition => partition.targets)
    const combined = { ...endpoints[0], id: `edge-${index}`, readPaths: paths, writePaths: unique(endpoints.flatMap(partition => partition.writePaths)), sourcePaths: unique(endpoints.flatMap(partition => partition.sourcePaths)), targets }
    const projected = { ...localGeneration(input, combined, commonDir, repair), analysisEvidence: endpoints.flatMap(partition => { const evidence = partitionAnalysisEvidence(commonDir, input.analysis, partition.id); return evidence ? [evidence] : [] }) }
    return { id: `edge:${edge.from}:${edge.to}`, input: { ...projected, readyIds: input.readyIds.filter(id => edge.contractIds.includes(id) || projected.retiredIds?.includes(id)) } }
  })].filter(local => local.input.readyIds.length)
  const activeIds = new Set(locals.map(local => local.partition.id))
  const planningIds = specOnly ? [] : implementationPlanningPartitions(plan.partitions, input.contracts, input.nodeChanges).filter(id => activeIds.has(id))
  const requiredKeys = [
    ...specOnly ? [] : locals.map(local => `${input.requestKey}:partition:${local.partition.id}:code_generate`),
    ...planningIds.map(id => `${input.requestKey}:partition:${id}:implementation_plan`),
    ...reviews.map(local => `${input.requestKey}:final:${local.id}:code_review`),
  ]
  const specWritePaths = specOnly ? [] : input.elaboratedSpecs.filter(spec => locals.some(local => within(spec.path, local.input.allowedScope.paths) && !local.input.readonlyContractPaths?.includes(spec.path))).map(spec => spec.path)
  const authorGuidance = options?.specOnlyAuthorGuidance
  const authors = !specOnly && input.nativeWorktree && authorGuidance ? locals.map(local => {
    const paths = local.input.allowedScope.paths
    return paths.length && paths.every(path => path.startsWith('.spec/') && path.endsWith('/spec.md'))
      ? { ...local, input: { ...local.input, specOnlyAuthorGuidance: authorGuidance } } : local
  }) : locals
  return { interfaceParents: selection.interfaceParents, locals: authors, reviews, planningIds, requiredKeys, specWritePaths: unique(specWritePaths) }
}

async function implementationFileWriters(input: GenerationInput, locals: readonly LocalGeneration[], planningIds: readonly string[], maxParallel: number, options: GenerationOptions, checkpoints: PartitionCheckpoints): Promise<FileWriterPlan> {
  const commonDir = input.snapshot.source.commonDir
  const owner = new Map<string, string>()
  for (const local of locals) for (const path of local.input.allowedScope.paths) {
    if ([...owner].some(([owned, id]) => id !== local.partition.id && (within(path, [owned]) || within(owned, [path])))) throw Object.assign(new Error(`P1分区争用实现writer: ${path}; 需要互不重叠的文件规划`), { code: 'implementation_plan_conflict' })
    owner.set(path, local.partition.id)
  }
  const saved = checkpoints.load<FileWriterPlan>('file-writer-plan')
  if (saved && !saved.inheritedPlans?.length) return saved
  const needs = new Set(planningIds)
  const proposed = await mapSyncPartitions(locals.filter(local => needs.has(local.partition.id)), maxParallel, input.signal, async local => {
    const key = `partition:${local.partition.id}:implementation-plan`, prior = checkpoints.load<ImplementationPlanProposal>(key)
    if (prior && !prior.inheritedPlan) return { partitionId: local.partition.id, ...prior }
    const policy = options.implementationPolicy
    if (!policy) return reject('新功能分区缺少冻结的实现文件规划授权')
    const context = { partitionId: local.partition.id, inputId: input.snapshot.id, policy: input.policy, intent: local.input.intent, specs: local.input.elaboratedSpecs, contracts: local.input.contracts, facts: local.input.facts, files: [...local.input.files], authorizedWritePaths: policy.writePaths.filter(path => !path.startsWith('.spec/')), sourcePaths: policy.sourcePaths, readonlyTests: local.input.mandatoryTests, repairContext: local.input.repairContext }
    const worktree = input.nativeWorktree ? stageWorktree(commonDir, input.snapshot.headCommit, generationStageTree(input)) : undefined
    const inputDigest = contentHash(JSON.stringify(worktree ? { context, worktree } : context)), purpose = 'implementation_plan'
    if (input.signal?.aborted) throw Object.assign(new Error('文件规划已取消'), { code: 'cancelled' })
    const request: ElaborationSessionRequest = { root: input.root, base: worktree?.baseCommit ?? input.snapshot.headCommit, ...(worktree ? { worktree } : {}), requestKey: `${input.requestKey}:partition:${local.partition.id}:${purpose}`, purpose, inputDigest, prompt: worktree ? `${STAGE_READING_INSTRUCTIONS} 只读规划本区已审需求所需的精确源码/测试文件路径；只返回schema paths，不改文件、不新增业务或政策。只能选authorizedWritePaths内文件，readonlyTests不可改；不能选目录、通配符或其它区Spec。先读取现有实现并复用，确无变更则paths=[]。\n任务:\n${JSON.stringify({ ...generationBrief(local.input), partitionId: local.partition.id, authorizedWritePaths: policy.writePaths.filter(path => !path.startsWith('.spec/')), sourcePaths: policy.sourcePaths })}` : `只规划本区已批准需求所需的精确源码/测试文件路径，不返回正文、不新增业务、政策或Spec目标。新文件只能在authorizedWritePaths中；已有文件必须已在本区files完整读取，readonlyTests不可改。不能选目录、通配符或其它区的Spec；优先复用本区已有实现。若本区没有实现/测试变更可返回空paths。只返回schema JSON。\n冻结局部输入:\n${JSON.stringify(context)}`, schema: structuredClone(IMPLEMENTATION_PLAN_SCHEMA), timeoutMs: input.timeoutMs, signal: input.signal, model: input.model, effort: input.effort }
    const { signal: dispatchSignal, ...serializable } = request
    const basis: ImplementationPlanBasis = { request: serializable, context, sourceTree: input.snapshot.immutableTree,
      composedTree: input.composed?.tree ?? input.snapshot.immutableTree }
    const inherited = worktree && !input.repairContext && !input.priorContext?.length
      ? checkpoints.loadCrossFreezeImplementationPlan?.(key, basis, prior?.inheritedPlan) : null
    if (prior?.inheritedPlan && !inherited)
      throw Object.assign(new Error('已继承的文件规划缺少旧 Native 或精确任务原件'), { code: 'accepted_implementation_plan_binding' })
    if (!inherited) await options.onDispatch?.({ ...structuredClone(serializable), signal: dispatchSignal })
    if (input.signal?.aborted) throw Object.assign(new Error('文件规划已取消'), { code: 'cancelled' })
    const native = inherited?.native ?? await options.runner(request)
    if (input.signal?.aborted) throw Object.assign(new Error('文件规划结果已取消'), { code: 'cancelled' })
    const output = structuredClone(native.output)
    if (!native.sessionId || !native.threadId || !native.turnId || native.resultDigest !== contentHash(JSON.stringify(output)) || outputErrors(output, IMPLEMENTATION_PLAN_SCHEMA).length) reject('实现文件计划的schema/native身份/摘要不合法')
    const paths = (output as { paths: string[] }).paths
    if (new Set(paths).size !== paths.length) reject('实现文件计划不能重复路径')
    for (const path of paths) {
      validateRepositoryPath(path)
      if (isHostPrivatePath(path) || path.startsWith('.spec/') || /[*?\[\]]/.test(path) || !within(path, policy.writePaths) || input.mandatoryTests.some(test => path === test.testPath) || input.manifest.entries.some(entry => entry.path.startsWith(`${path}/`)) || !input.nativeWorktree && input.manifest.entries.some(entry => entry.path === path) && !local.input.files.has(path)) reject(`实现文件计划越过本区完整读取或原授权: ${path}`)
    }
    const result: ImplementationPlanProposal = { paths: [...paths].sort(),
      trace: inherited?.trace ?? { purpose, sessionId: native.sessionId, threadId: native.threadId, turnId: native.turnId, resultDigest: native.resultDigest, inputDigest },
      ...(inherited && { inheritedPlan: inherited.proof }) }
    if (prior) {
      if (JSON.stringify(prior) !== JSON.stringify(result)) throw Object.assign(new Error('继承文件规划变化'), { code: 'accepted_implementation_plan_binding' })
    } else {
      if (inherited) checkpoints.save(`${key}:input`, basis)
      checkpoints.save(key, result)
    }
    return { partitionId: local.partition.id, ...result }
  })
  for (const proposal of proposed) for (const path of proposal.paths) {
    if ([...owner].some(([owned, id]) => id !== proposal.partitionId && (within(path, [owned]) || within(owned, [path])))) throw Object.assign(new Error(`多个分区提出同一实现writer: ${path}; 请在原预算内规划互不重叠的对应模块文件`), { code: 'implementation_plan_conflict' })
    owner.set(path, proposal.partitionId)
  }
  const inheritedPlans = proposed.flatMap(({ partitionId, ...proposal }) => proposal.inheritedPlan ? [{ partitionId, resultRef: writeEvidence(commonDir, proposal) }] : [])
  const result: FileWriterPlan = { version: 'sync-file-writers-v1', writers: proposed.map(({ partitionId, paths }) => ({ partitionId, paths })),
    traces: proposed.map(proposal => proposal.trace), ...(inheritedPlans.length ? { inheritedPlans } : {}) }
  if (saved && JSON.stringify(saved) !== JSON.stringify(result))
    throw Object.assign(new Error('文件计划的继承原件集合变化'), { code: 'accepted_implementation_plan_binding' })
  if (!saved) checkpoints.save('file-writer-plan', result)
  return saved ?? result
}

/** 各区只构建结构化补丁，唯一写者/CAS核验后一次冻结，再按区及跨区边独审同一树。 */
export async function generateSyncPartitions(input: GenerationInput, plan: SyncPartitionPlan, maxParallel: number, specOnly: boolean, options: GenerationOptions, checkpoints: PartitionCheckpoints, retainedRepair?: RetainedCandidateRepair): Promise<GenerationResult> {
  const { signal, ...data } = input
  input = { ...structuredClone(data), signal }; plan = structuredClone(plan)
  if (retainedRepair) {
    input = { ...input, repairContext: undefined }
    options = { ...options, implementationRepair: undefined }
  }
  const commonDir = input.snapshot.source.commonDir
  let generationPartitions = plan.partitions
  let dispatch = implementationGenerationDispatch(input, plan, specOnly, options)
  const interfaceParents = dispatch.interfaceParents
  let locals = dispatch.locals
  let planned: FileWriterPlan = { version: 'sync-file-writers-v1', writers: [], traces: [] }
  try {
    if (retainedRepair) {
      verifyCandidate(commonDir, retainedRepair.candidate)
      if (retainedRepair.candidate.sourceInputId !== input.snapshot.id || !retainedRepair.owners.length) reject('候选定向返修缺少同一冻结输入和真实写者')
      planned = retainedRepair.filePlan
      const saved = checkpoints.load<FileWriterPlan>('file-writer-plan')
      if (saved && JSON.stringify(saved) !== JSON.stringify(planned)) reject('候选映射返修的原文件写者计划改变')
      if (!saved) checkpoints.save('file-writer-plan', planned)
    } else if (options.reviewCandidate) {
      const saved = checkpoints.load<FileWriterPlan>('file-writer-plan')
      planned = saved ?? reject('原候选续审缺少原file-writer-plan')
    } else if (!specOnly) planned = await implementationFileWriters(input, locals, dispatch.planningIds, maxParallel, options, checkpoints)
    const plannedPaths = unique(planned.writers.flatMap(writer => writer.paths))
    const authorization = await options.beforePartitionGeneration?.(plannedPaths, writeEvidence(commonDir, planned))
    if (authorization) { input = { ...input, allowedScope: authorization.scope, composed: authorization.composed ?? input.composed } }
    generationPartitions = partitionsWithFileWriters(plan, planned).partitions
    if (input.nativeWorktree) input = { ...input, stageTree: generationStageTree(input) }
    dispatch = implementationGenerationDispatch(input, { ...plan, partitions: generationPartitions }, specOnly, options)
    locals = dispatch.locals
  } catch (error) {
    const cause = error as { code?: string; message?: string; sessionId?: string; threadId?: string; turnId?: string; requestKey?: string; inputDigest?: string }
    return { status: input.signal?.aborted ? 'cancelled' : cause.code === 'unsupported' ? 'unsupported' : 'repair', inputId: input.snapshot.id, inputDigest: '', candidate: null, candidateFiles: null, output: planned, reviewOutput: null, review: null, validationFindings: [], traces: planned.traces, candidateValidated: false, reviewPassed: false, runtimeVerification: 'not_run', delivery: 'not_applied', failure: { code: cause.code ?? 'implementation_plan_invalid', message: cause.message ?? String(error), ...(cause.sessionId ? { sessionId: cause.sessionId, ...(cause.threadId ? { threadId: cause.threadId } : {}), ...(cause.turnId ? { turnId: cause.turnId } : {}), ...(cause.requestKey ? { requestKey: cause.requestKey, inputDigest: cause.inputDigest } : {}) } : {}) } }
  }
  if (retainedRepair) locals = locals.flatMap(local => {
    const owner = retainedRepair.owners.find(owner => owner.partitionId === local.partition.id)
    const guidance = retainedRepair.source.version !== 'candidate-mapping-repair-v1' ? { semanticRepairCandidate: retainedRepair.candidate.digest }
      : { specOnlyAuthorGuidance: 'spec-only-v1' as const, mappingRepairCandidate: retainedRepair.candidate.digest }
    return !owner ? [] : [{ ...local, input: { ...local.input,
      ...guidance, stageTree: retainedRepair.candidate.tree,
      allowedScope: { ...local.input.allowedScope, paths: [...retainedCandidateRepairPaths(retainedRepair.source, owner)] }, repairContext: owner.repairContext,
    } }]
  })
  const prepared = specOnly || options.reviewCandidate ? [] : await mapSyncPartitions(locals, maxParallel, input.signal, async local => {
    const key = `partition:${local.partition.id}:generation`, saved = checkpoints.load<Omit<GenerationResult, 'candidateFiles'>>(key)
    if (saved && !saved.inheritedBuilder) return saved
    const result = await runGeneration(local.input, { ...options, beforeFreezeCandidate: undefined, prepareOnly: true,
      ...(saved ? { runner: async () => { throw Object.assign(new Error('已记录的跨冻结构建缺少原 Git、Native 或等价任务证明'), { code: 'accepted_builder_binding' }) } } : {}),
      loadBuilder: retainedRepair ? undefined : (frozen, request) => checkpoints.loadCrossFreezeBuilder?.(key, plan, frozen, request, saved?.inheritedBuilder) ?? Promise.resolve(null),
    })
    if (result.status === 'prepared') for (const change of result.preparedChanges!.changes) {
      if (!within(change.path, local.input.allowedScope.paths) || !input.nativeWorktree && change.beforeDigest !== null && !local.input.files.has(change.path)) reject(`分区补丁越过读取/写入范围: ${change.path}`)
      if (change.path.startsWith('.spec/') && !local.input.elaboratedSpecs.some(spec => spec.path === change.path) && !local.input.nodeChanges?.some(item => item.from.path === change.path || item.action === 'move' && item.to.path === change.path)) reject(`分区不能改写只读Spec: ${change.path}`)
    }
    const { candidateFiles: _files, ...compact } = result
    if (saved) {
      if (contentHash(JSON.stringify(saved)) !== contentHash(JSON.stringify(compact)))
        throw Object.assign(new Error('跨冻结构建检查点缺少原 Git、Native 或同一程序导入差量'), { code: 'accepted_builder_binding' })
      return saved
    }
    if (compact.inheritedBuilder || retainedRepair) checkpoints.save(`${key}:input`, freezeGenerationInput(local.input, false).inputEvidence)
    checkpoints.save(key, compact)
    return compact
  })
  const failed = primaryPartitionFailure(prepared.filter(result => result.status !== 'prepared'))
  if (failed) return { ...failed, candidateFiles: null }
  const interfaceSpecChanges = input.elaboratedSpecs.filter(spec => interfaceParents.has(generationPartitions.find(partition => partition.targets.some(target => target.path === spec.path))?.id ?? '') && input.files.get(spec.path) !== spec.source).map(spec => {
    const before = input.manifest.entries.find(entry => entry.path === spec.path)
    return { path: spec.path, beforeDigest: before?.digest ?? null, beforeMode: before?.mode ?? null, content: spec.source, mode: null }
  })
  const changes: CandidateChanges['changes'] = options.reviewCandidate
    ? candidateFileChanges(commonDir, options.reviewCandidate)
    : retainedRepair
    ? [...new Map([...candidateFileChanges(commonDir, retainedRepair.candidate), ...prepared.flatMap(result => result.preparedChanges!.changes)].map(change => [change.path, change])).values()]
    : specOnly
    ? input.elaboratedSpecs.filter(spec => input.files.get(spec.path) !== spec.source).map(spec => { const before = input.manifest.entries.find(entry => entry.path === spec.path); return { path: spec.path, beforeDigest: before?.digest ?? null, beforeMode: before?.mode ?? null, content: spec.source, mode: null } })
    : [...prepared.flatMap(result => result.preparedChanges!.changes), ...interfaceSpecChanges]
  const seen = new Set<string>()
  for (const change of changes) {
    if (seen.has(change.path)) reject(`候选文件存在多个写者: ${change.path}`)
    seen.add(change.path)
    if (specOnly && (!change.path.startsWith('.spec/') || !change.path.endsWith('/spec.md'))) reject('代码到Spec方向不得修改代码或测试')
    if (input.mandatoryTests.some(test => test.testPath === change.path)) reject(`禁止改写独立oracle: ${change.path}`)
  }
  let candidate = options.reviewCandidate ?? checkpoints.load<NonNullable<GenerationResult['candidate']>>('partition:candidate')
  if (!candidate) { candidate = await freezeGenerationCandidate(input, { version: 'sync-files-v1', changes: changes.sort((a, b) => a.path.localeCompare(b.path)) }, options); if (!retainedRepair) checkpoints.save('partition:candidate', candidate) }
  if (options.reviewCandidate) {
    const publication = await options.beforeFreezeCandidate?.()
    if (publication && publication.tree !== candidate.baseTree) reject('原候选发布基树已改变，不能借续审覆盖新发布')
    checkpoints.save('partition:candidate', candidate)
  }
  if (retainedRepair && (!retainedCandidateRepairMatches(commonDir, retainedRepair, candidate) || !options.reviewCandidate && prepared.length !== retainedRepair.owners.length)) reject(retainedRepair.source.version !== 'candidate-mapping-repair-v1'
    ? '候选语义返修必须只改变获授权的现存源码，并保持其它原 Git 对象' : '候选映射返修必须只补命中 Spec 的真实 code 治理映射，并保持其它原 Git 对象')
  if (retainedRepair) checkpoints.save('partition:candidate', candidate)
  if (specOnly && actualTreeDiff(verifySnapshot(input.snapshot), verifyCandidate(commonDir, candidate)).some(change => !input.elaboratedSpecs.some(spec => spec.path === change.path))) reject('代码提交方向只能替换本次已审Spec；组合基树改变其它真实source/tests或配置时先结算冲突，禁止反向写代码或测试')
  const validationFindings = [...await options.validateCandidate(candidate)]
  const builders = options.builderTraces ? [...options.builderTraces] : [...(retainedRepair?.traces.filter(trace => trace.purpose !== 'code_review') ?? planned.traces), ...prepared.flatMap(result => result.traces)]
  const inheritedBuilders = options.inheritedBuilders ?? prepared.flatMap((result, index) => result.inheritedBuilder
    ? [{ partitionId: locals[index].partition.id, resultRef: writeEvidence(commonDir, result) }] : [])
  const repairEvidence = !retainedRepair ? {} : retainedRepair.source.version === 'candidate-mapping-repair-v1' ? { mappingRepair: retainedRepair.source } : { semanticRepair: retainedRepair.source }
  const base: GenerationResult = { ...(inheritedBuilders.length ? { inheritedBuilders } : {}), ...repairEvidence,
    fileWriterPlanRef: writeEvidence(commonDir, planned), status: 'repair', inputId: input.snapshot.id, inputDigest: contentHash(JSON.stringify({ partitionPlanDigest: plan.digest, candidateDigest: candidate.digest })), candidate, candidateFiles: null, output: { version: 'sync-files-v1', changes }, reviewOutput: null, review: null, validationFindings, traces: builders, candidateValidated: false, reviewPassed: false, runtimeVerification: 'not_run', delivery: 'not_applied', failure: null }
  if (validationFindings.some(finding => finding.severity === 'error')) return base
  base.candidateValidated = true
  const reviews = dispatch.reviews
  const settledReviewTraces = [...builders]
  const reviewCache: GenerationReadCache = { trees: new Map(), textByRepository: new Map() }
  const preparedReviews = await mapSyncPartitions(reviews, 1, input.signal, async local => {
    const key = `partition:${local.id}:candidate-review`, saved = checkpoints.load<GenerationResult>(key)
    const baseInput: GenerationInput = { ...local.input, requestKey: `${input.requestKey}:final:${local.id}`,
      ...(retainedRepair?.source.version === 'candidate-semantic-repair-v2' ? { boundaryReviewGuidance: 'rejected-input-effects-v1' } : {}) }
    const repair = await checkpoints.loadCandidateReviewRepair?.(key, plan, baseInput, candidate, reviewCache)
    const reviewInput = repair ? { ...baseInput, reviewRepair: repair } : baseInput
    if (saved) {
      if (JSON.stringify(saved.candidate) !== JSON.stringify(candidate)) reject('分区独审绑定了另一候选')
      const current = saved.review ? checkpoints.loadCompletedCandidateReview?.(key, plan, reviewInput, candidate, settledReviewTraces, saved, reviewCache, dispatch.specWritePaths) ?? saved : saved
      settledReviewTraces.push(...current.traces); return { result: current }
    }
    const completed = checkpoints.loadCompletedCandidateReview?.(key, plan, reviewInput, candidate, settledReviewTraces, undefined, reviewCache, dispatch.specWritePaths)
    if (completed) { settledReviewTraces.push(...completed.traces); return { result: completed } }
    checkpoints.save(`${key}:input`, freezeGenerationInput(reviewInput).inputEvidence)
    return { key, input: reviewInput }
  })
  const checked = await mapSyncPartitions(preparedReviews, maxParallel, input.signal, async review => {
    if (review.result) return review.result
    const result = await runGeneration(review.input, { ...options, beforeFreezeCandidate: undefined, reviewCandidate: candidate, reviewSpecWritePaths: dispatch.specWritePaths, builderTraces: builders, validateCandidate: async () => validationFindings }, reviewCache)
    const { candidateFiles: _files, ...compact } = { ...result, p2SpecWritePaths: dispatch.specWritePaths }
    checkpoints.save(review.key, compact)
    return compact
  })
  if (!checked.length) reject('最终候选缺少分区独审覆盖')
  base.traces = [...builders, ...checked.flatMap(result => result.traces)]
  independentTraces(base.traces)
  base.partitionEvidence = checked.flatMap((result, index) => result.review ? [{ partitionId: reviews[index].id, candidateDigest: candidate.digest, review: result.review, traces: result.traces,
    ...(result.inheritedReview ? { inheritedReview: result.inheritedReview } : {}) }] : [])
  const rejected = primaryPartitionFailure(checked.filter(result => !result.reviewPassed), true)
  if (rejected) return { ...base, status: rejected.status, failure: rejected.failure, review: rejected.review }
  const checkedIds = unique(checked.flatMap(result => result.review!.checkedIds))
  if (input.readyIds.some(id => !checkedIds.includes(id))) reject('最终候选独审并集遗漏预定业务ID')
  // review 留空：各独立原件及覆盖集合才是 V2，不伪造一个全仓模型 accept。
  return { ...base, status: 'reviewed', reviewPassed: true }
}
