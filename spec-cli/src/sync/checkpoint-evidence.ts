import { isDeepStrictEqual } from 'node:util'
import { assertRejectedOutput, isManagedReservationRejection, structuredDispatchUnstarted, structuredExecutionPolicy, type RejectedStructuredOutput, type StructuredExecution } from '../session-structured-policy.js'
import { nativeWorktreePrompt } from '../native-worktree-runtime.js'
import { assertGrokRejectedFinalSource, assertGrokUnpublishedExitSource, isGrokNativeExitFailure, isGrokPeriodicObservationFailure } from '../grok-structured.js'
import { assertCursorRejectedFinalSource } from '../cursor-structured.js'
import { assertCodexRejectedFinalSource } from '../codex-native-worktree-structured.js'
import { readSessionCreateTermination, sessionIdForCreateKey } from '../sessions.js'
import { readRecord } from '../session-record.js'
import { managedRoute, type ManagedRoute } from '../llm-manager-route.js'
import { contentHash, readEvidence } from './snapshot.js'
import { matchesNativeDispatchModel, type NativeRunCheckpoint, type NativeRunPlan } from './native-run.js'
import { partitionedElaborationCoverageMatches, partitionedElaborationInputDigest } from './elaboration-types.js'
import { hasApprovedElaborationReview } from './elaboration.js'
import type { ElaborationApprovalRequest, ElaborationResult, ElaborationRound } from './elaboration-types.js'
import type { CodeBehaviorAnalysis } from './writeback-types.js'
import { baselineResourceKey, extendsWithUninitializedResources, verifyBaselineSelection } from './composition.js'
import { syncModel } from './model-selection.js'
import type { SyncCoordinatorPlan } from './coordinator-types.js'
import type { BlobRef, ComposedInputRef, FrozenBaselineSelection, SyncAttempt, SyncCheckpointRef, SyncOperation, SyncScope } from './operation-types.js'
import type { FileWriterPlan, ImplementationPlanProposal } from './partition-execution.js'
import type { SyncPartitionPlan } from './partitioning.js'
import type { SyncStore } from './store.js'

type Saved = Omit<ElaborationResult, 'contracts' | 'graph' | 'coverage'>
export type RawFinalEvidence = RejectedStructuredOutput & { ownerInputDigest: string; ownerRequestKey: string }
type StageBasis = { readSetDigest?: string; baselineSelectionRef?: BlobRef }
type Wrapper = StageBasis & { version: string; operationId: string; attemptId: string; inputId: string; policyDigest: string; stage: string; resultRef: BlobRef; composedTree?: string; composedContentDigest?: string }
const checkpointOwner = Symbol('checkpointOwner')
const checkpointSelection = Symbol('checkpointSelection')
type PhaseOperation = SyncOperation & { [checkpointOwner]?: SyncOperation; [checkpointSelection]?: FrozenBaselineSelection }

export function withCheckpointStageBasis(operation: PhaseOperation, readSetDigest: string, baselineSelection?: FrozenBaselineSelection): SyncOperation {
  const phase: PhaseOperation = { ...operation, readSetDigest, ...(baselineSelection ? { baselineSelection, [checkpointSelection]: baselineSelection } : {}), [checkpointOwner]: operation[checkpointOwner] ?? operation }
  return phase
}

export function checkpointStageSelection(operation: PhaseOperation): FrozenBaselineSelection | undefined { return operation[checkpointSelection] }

function fail(message: string): never { throw Object.assign(new Error(message), { code: 'checkpoint_artifact_binding' }) }
const hash = (value: unknown): string => contentHash(JSON.stringify(value))
/** 正式重试沿相同冻结来源、输入、政策与意图回溯。 */
export function* retryOperationLineage(store: SyncStore, operation: SyncOperation): Generator<SyncOperation> {
  const seen = new Set<string>()
  let owner: SyncOperation | null = operation
  while (owner) {
    if (seen.has(owner.id) || owner.input.id !== operation.input.id || !isDeepStrictEqual(owner.input.source, operation.input.source) || owner.policyDigest !== operation.policyDigest || (owner.requestBlob?.sha256 ?? null) !== (operation.requestBlob?.sha256 ?? null) || owner.origin !== operation.origin) {
      throw Object.assign(new Error('重试链不匹配固定来源、输入或政策'), { code: 'retry_provenance_binding' })
    }
    seen.add(owner.id)
    yield owner
    owner = owner.retryOf ? store.readOperation(owner.retryOf) : null
  }
}

export function settledApprovalSource(store: SyncStore, source: SyncOperation): boolean {
  if (source.phase !== 'superseded') return ['failed', 'budget_exhausted', 'cancelled'].includes(source.phase) && store.readRetryEligibility(source.id).eligible
  return store.isSupersededOperationSettled(source.id)
}

export function settledPartitionWriterFailure(store: SyncStore, source: SyncOperation, attempt: SyncAttempt): boolean {
  if (attempt.operationId !== source.id || attempt.failure?.code !== 'partition_binding' || attempt.candidate || attempt.verification
    || !attempt.dispatchPlans.some(dispatch => dispatch.purpose === 'code_generate')) return false
  if (attempt.status !== 'failed' && !(attempt.status === 'superseded' && source.phase === 'superseded' && source.currentAttemptId === attempt.id
    && !source.delivery && !store.hasVerificationOrJournal(source.id))) return false
  return settledApprovalSource(store, source)
}

/** 显式候选交接仅承接已结算的直接父操作及其原冻结授权。 */
export function findReviewHandoffParent(store: SyncStore, operation: SyncOperation): SyncOperation | null {
  if (!operation.inheritRetryBudget) return null
  const parent = operation.retryOf ? store.readOperation(operation.retryOf) : null
  const receipt = store.findIngressReceipt(operation.ingressKey), initialScope = operation.contractScopeExpansions?.[0]
  const selection = store.readBusinessBaselineSelection(operation.id)
  if (!parent || receipt?.operationId !== operation.id || !receipt.inheritRetryBudget || !receipt.baselineSelection || !selection || !settledApprovalSource(store, parent) || syncModel(parent) === syncModel(operation)
    || !isDeepStrictEqual(parent.input, operation.input) || parent.origin !== operation.origin || parent.policyDigest !== operation.policyDigest
    || parent.planBlob?.sha256 !== operation.planBlob?.sha256 || !initialScope && parent.readSetDigest !== operation.readSetDigest || parent.impactDigest !== operation.impactDigest
    || (initialScope ? !(['paths', 'contractIds', 'flowIds'] as const).every(field => parent.scope[field].every(value => operation.scope[field].includes(value))) : !isDeepStrictEqual(parent.scope, operation.scope))
    || !isDeepStrictEqual(store.readBusinessBaselineSelection(parent.id), receipt.baselineSelection)
    || selection.digest !== receipt.baselineSelection.digest && (!initialScope || !extendsWithUninitializedResources(receipt.baselineSelection, selection))
    || initialScope && initialScope.previousBaselineSelectionDigest !== receipt.baselineSelection.digest
    || (parent.requestBlob?.sha256 ?? null) !== (operation.requestBlob?.sha256 ?? null) || (parent.previousBaselinePair?.id ?? null) !== (operation.previousBaselinePair?.id ?? null)
    || parent.delivery || parent.deliveryPlan.baseCommit !== operation.deliveryPlan.baseCommit || parent.recordUnverifiedCoverage !== operation.recordUnverifiedCoverage || parent.automaticSourceAdoption !== operation.automaticSourceAdoption
    || !isDeepStrictEqual(parent.budget, operation.budget) || parent.deadlineAtMs !== operation.deadlineAtMs
    || !parent.dispatchAnchor || operation.dispatchAnchor?.budgetRootOperationId !== parent.dispatchAnchor.budgetRootOperationId
    || store.hasVerificationOrJournal(parent.id)) return null
  return parent
}

/** 仅在正式 null 扩域已核实后，允许同一冻结树按新选择重算合成元数据。 */
export function composedBeforeNullExpansionMatches(before: ComposedInputRef | null, after: ComposedInputRef | null, selectionDigest: string | undefined): boolean {
  return !!before && !!after && before.sourceInputId === after.sourceInputId && before.previousBaselinePairId === after.previousBaselinePairId
    && before.tree === after.tree && before.contentDigest === after.contentDigest && before.baselineSelectionDigest === selectionDigest
    && isDeepStrictEqual(before.manifestBlob, after.manifestBlob) && isDeepStrictEqual(before.requestBlob, after.requestBlob)
}

type DecodedCheckpoint = { value: unknown } | { error: SyntaxError }
const DECODE_CACHE_BYTES = 32 * 1024 * 1024
const decodedCheckpoints = new WeakMap<SyncStore, { operationId: string; commonDir: string; bytes: number; values: Map<string, DecodedCheckpoint> }>()

function readCheckpointJson<T>(store: SyncStore, operation: SyncOperation, ref: BlobRef): T {
  const commonDir = operation.input.source.commonDir, bytes = readEvidence(commonDir, ref)
  let cache = decodedCheckpoints.get(store)
  if (!cache || cache.operationId !== operation.id || cache.commonDir !== commonDir) {
    cache = { operationId: operation.id, commonDir, bytes: 0, values: new Map() }
    decodedCheckpoints.set(store, cache)
  }
  let decoded = cache.values.get(ref.sha256)
  if (!decoded) {
    try { decoded = { value: JSON.parse(bytes.toString('utf8')) as unknown } }
    catch (error) { if (!(error instanceof SyntaxError)) throw error; decoded = { error } }
    if (bytes.length <= DECODE_CACHE_BYTES) {
      if (cache.bytes + bytes.length > DECODE_CACHE_BYTES) {
        cache.values.clear()
        cache.bytes = 0
      }
      cache.values.set(ref.sha256, decoded)
      cache.bytes += bytes.length
    }
  }
  if ('error' in decoded) throw decoded.error
  return decoded.value as T
}

export function isSyncBlobRef(value: unknown): value is BlobRef {
  return !!value && typeof value === 'object' && 'sha256' in value && typeof value.sha256 === 'string'
    && /^[a-f0-9]{64}$/.test(value.sha256) && Object.keys(value).every(key => key === 'sha256' || key === 'artifacts')
}

export function syncCheckpointArtifacts(value: unknown, resultRef: BlobRef): NonNullable<SyncCheckpointRef['artifacts']> {
  const refs = new Map([[resultRef.sha256, resultRef]]), raw = new Set<string>()
  const visit = (entry: unknown): void => {
    if (!entry || typeof entry !== 'object') return
    const packet = entry as Partial<RejectedStructuredOutput>
    if (packet.kind === 'untrusted_final') {
      if (packet.ref) {
        if (typeof packet.text !== 'string' || packet.ref.sha256 !== packet.sha256 || contentHash(packet.text) !== packet.sha256) fail('拒绝final保活引用必须保持精确原文及摘要')
        raw.add(packet.ref.sha256); refs.set(packet.ref.sha256, packet.ref)
      }
      return
    }
    if (isSyncBlobRef(entry)) refs.set(entry.sha256, { sha256: entry.sha256 })
    for (const child of Object.values(entry)) visit(child)
  }
  visit(value)
  return [...refs.values()].map(ref => ({ kind: raw.has(ref.sha256) ? 'untrusted_final' : 'json', ref }))
}

/** 共用原请求、原failed观察和canonical身份；不补字段或改写历史终态。 */
function authenticateNativeDispatch(store: SyncStore, operation: SyncOperation, origin: SyncAttempt, key: string) {
  const read = <T>(ref: BlobRef): T => readCheckpointJson<T>(store, operation, ref)
  const resource = store.findResource(origin.id, key), dispatch = origin.dispatchPlans.find(item => item.key === key)
  if (!resource || !dispatch || origin.operationId !== operation.id || resource.operationId !== operation.id || resource.plan.kind !== 'native_session' || resource.plan.inputId !== operation.input.id) fail('失败缺少原正式Native资源与派发')
  const plan = read<NativeRunPlan>(resource.plan.planBlob), checkpoint = read<NativeRunCheckpoint>(resource.checkpointRef)
  if (dispatch.managedModel !== undefined && !matchesNativeDispatchModel(operation, dispatch, plan.request)) fail('失败的Native路线与派发绑定不匹配')
  if (plan.operationId !== operation.id || plan.attemptId !== origin.id || plan.inputId !== operation.input.id || plan.request.requestKey !== key || plan.request.purpose !== dispatch.purpose || plan.requestDigest !== resource.plan.payloadDigest || plan.requestDigest !== dispatch.requestDigest || hash(plan.request) !== plan.requestDigest || plan.sessionCreateKey !== dispatch.sessionCreateKey || plan.expectedSessionId !== sessionIdForCreateKey(dispatch.sessionCreateKey)) fail('失败的原请求、身份或输入摘要不匹配')
  return { read, plan, checkpoint, resource, dispatch }
}

export function authenticateNativeFailure(store: SyncStore, operation: SyncOperation, origin: SyncAttempt, key: string, failure: NonNullable<ElaborationResult['failure']>, readNativeRecord: typeof readRecord = readRecord, allowStoppedSource = false): { plan: NativeRunPlan; checkpoint: NativeRunCheckpoint; record: NonNullable<ReturnType<typeof readRecord>>; state: StructuredExecution; observedFailure: boolean; interruptedGrokReview: boolean; unpublishedGrokQuota: boolean } {
  const { read, plan, checkpoint, resource, dispatch } = authenticateNativeDispatch(store, operation, origin, key)
  if (failure.sessionId !== plan.expectedSessionId) fail('失败的原请求、身份或输入摘要不匹配')
  const { request } = plan
  const interruptedReview = allowStoppedSource && request.purpose === 'elaboration_review' && failure.code === 'cancellation_pending'
  const interruptedGrokReview = interruptedReview && request.model?.startsWith('grok:') === true && request.worktree?.mode === 'read'
    && failure.threadId === undefined && failure.turnId === undefined
  const unpublishedGrokQuota = allowStoppedSource && request.purpose === 'elaboration_review' && request.worktree?.mode === 'read'
    && managedRoute(request.model)?.vendor === 'grok' && failure.code === 'provider_quota_exhausted'
    && failure.threadId === undefined && failure.turnId === undefined
  const periodicGrokReview = allowStoppedSource && request.purpose === 'elaboration_review' && request.worktree?.mode === 'read'
    && request.model?.startsWith('grok:') === true && isGrokPeriodicObservationFailure(failure)
    && failure.threadId === undefined && failure.turnId === undefined
  const unpublishedGrok = interruptedGrokReview || unpublishedGrokQuota || periodicGrokReview || allowStoppedSource && request.model?.startsWith('grok:') && isGrokNativeExitFailure(failure)
    && (request.worktree?.mode === 'edit' && (request.purpose === 'code_behavior_analyze' || request.purpose === 'elaboration_generate')
      || request.worktree?.mode === 'read' && request.purpose === 'elaboration_review')
  const sameIdentity = (slot: string | null, expected?: string): boolean => slot === expected || !!unpublishedGrok && slot === null && expected === undefined
  const bound = (item: NativeRunCheckpoint): boolean => item.operationId === operation.id && item.attemptId === origin.id && item.inputId === operation.input.id && item.candidateDigest === plan.candidateDigest && item.candidateDigest === resource.plan.candidateDigest && item.requestDigest === plan.requestDigest && item.expectedSessionId === plan.expectedSessionId && item.session.sessionId === plan.expectedSessionId && sameIdentity(item.session.threadId, failure.threadId) && sameIdentity(item.session.turnId, failure.turnId)
  const unpublishedObservation = (observed: NativeRunCheckpoint): boolean => observed.phase === 'created' && observed.schemaVersion === 1
    && observed.nativeCallRequested === true && observed.nativeStarted === false && observed.status === undefined
    && !observed.result && !observed.failure && !observed.stop && !observed.creationTermination
  const failedIndex = resource.checkpoints.findIndex(({ phase, checkpointRef }) => {
    const observed = read<NativeRunCheckpoint>(checkpointRef)
    return bound(observed) && observed.nativeState === 'failed'
      && (!unpublishedGrokQuota || phase === 'created' && observed.phase === 'created' && observed.nativeCallRequested)
      && (!periodicGrokReview || phase === 'created' && unpublishedObservation(observed))
  })
  const observedFailure = failedIndex >= 0
  if (periodicGrokReview && (!observedFailure || !resource.checkpoints.slice(0, failedIndex).some(({ phase, checkpointRef }) => {
    if (phase !== 'created') return false
    const observed = read<NativeRunCheckpoint>(checkpointRef)
    return bound(observed) && observed.nativeState === 'running' && unpublishedObservation(observed)
  }))) fail('Grok 周期观测失败缺少原未发布独审的运行及失败观察')
  if (interruptedReview && !resource.checkpoints.some(({ phase, checkpointRef }) => {
    if (phase !== 'created') return false
    const observed = read<NativeRunCheckpoint>(checkpointRef)
    return bound(observed) && observed.schemaVersion === 1 && observed.phase === 'created' && observed.nativeState === 'cancelling' && observed.nativeCallRequested
      && observed.nativeStarted === !interruptedGrokReview && !observed.failure && !observed.result && !observed.stop && !observed.creationTermination
  })) fail('独审缺少原正式中断观察')
  if (!bound(checkpoint) || checkpoint.phase !== resource.phase || !observedFailure && !allowStoppedSource) fail('失败缺少原failed资源观察；后续控制不补签旧失败')
  const prompt = plan.request.worktree ? nativeWorktreePrompt(plan.request.prompt, plan.request.worktree) : plan.request.prompt
  const record = readNativeRecord(plan.expectedSessionId), state = record?.structuredExecution, execution = structuredExecutionPolicy(plan.request), base = plan.request.worktree?.baseCommit ?? plan.request.base
  const sameFailure = interruptedReview
    ? state?.state === 'cancelled' && state.errorCode === undefined && state.error === failure.message && state.cancellation?.reason === 'cancelled'
    : (state?.errorCode ?? 'failed') === failure.code && (state?.state !== 'failed' || state.error === failure.message)
  if (!record || !state || record.session !== plan.expectedSessionId || record.createRequestId !== contentHash(plan.sessionCreateKey) || record.createPayloadHash !== hash({ prompt, parent: null, launcher: null, ...(base?.trim() ? { base: base.trim() } : {}), structuredExecution: execution }) || hash(structuredExecutionPolicy(state)) !== hash(execution) || !sameFailure || state.threadId !== failure.threadId || state.turnId !== failure.turnId) fail('失败没有canonical Native record的精确原请求、错误与身份认证')
  if (state.state !== 'failed' && !(state.state === 'cancelled' && resource.phase === 'removed' && state.cancellation?.nativeStopped === true)) fail('失败的后续控制状态没有精确停止证明')
  if (allowStoppedSource && state.cancellation?.nativeStopped && resource.phase === 'removed' && !isDeepStrictEqual(checkpoint.stop, { sessionId: plan.expectedSessionId, state: state.state, ...(!unpublishedGrok || state.threadId !== undefined ? { threadId: state.threadId } : {}), ...(!unpublishedGrok || state.turnId !== undefined ? { turnId: state.turnId } : {}), nativeStopped: true, acknowledged: state.cancellation.acknowledged, nativeStatus: state.cancellation.nativeStatus, ...(state.cancellation.error ? { error: state.cancellation.error } : {}) })) fail('失败的checkpoint与canonical停止原值不一致')
  if (allowStoppedSource && dispatch.session && (dispatch.session.sessionId !== checkpoint.session.sessionId || dispatch.session.threadId !== null && dispatch.session.threadId !== checkpoint.session.threadId || dispatch.session.turnId !== null && dispatch.session.turnId !== checkpoint.session.turnId)) fail('停止来源缺少原派发的精确 Native 身份')
  if (allowStoppedSource && (state.state !== 'cancelled' && !(state.state === 'failed' && observedFailure) || resource.phase !== 'removed' || state.cancellation?.nativeStopped !== true)) fail('停止来源须有原正式取消或已认证失败及资源停止证明')
  if (periodicGrokReview && (!record.stopped || checkpoint.nativeCallRequested !== true || checkpoint.nativeStarted !== false))
    fail('Grok 周期观测失败缺少原独审的正式停止登记')
  if (interruptedGrokReview || unpublishedGrokQuota) {
    if (checkpoint.nativeStarted !== false || record.harness !== 'grok-structured' || !record.stopped || resource.checkpoints.some(({ checkpointRef }) => {
      const observed = read<NativeRunCheckpoint>(checkpointRef)
      return !bound(observed) || observed.nativeStarted || !!observed.result || observed.nativeState === 'completed'
    })) fail('Grok 独审中断与原未发布派发不匹配')
    assertGrokUnpublishedExitSource(record.session, prompt, state, record.worktreePath, 'elaboration_review', unpublishedGrokQuota ? 'quota' : 'cancelled')
  }
  return { plan, checkpoint, record, state, observedFailure, interruptedGrokReview, unpublishedGrokQuota }
}

/** 未启动的只读独审可以沿原请求续审；原失败不是验证结论。 */
export function authenticateUnstartedElaborationReview(store: SyncStore, operation: SyncOperation, origin: SyncAttempt, key: string, failure: NonNullable<ElaborationResult['failure']>, candidateDigest: string): { request: NativeRunPlan['request']; archivedSessionId?: string } | undefined {
  const persisted = store.findResource(origin.id, key)
  if (!persisted) return
  const saved = readCheckpointJson<NativeRunCheckpoint>(store, operation, persisted.checkpointRef)
  if (saved.nativeStarted || !saved.nativeCallRequested) return
  const { read, plan, checkpoint, resource, dispatch } = authenticateNativeDispatch(store, operation, origin, key)
  const { request, expectedSessionId } = plan
  const session = { sessionId: expectedSessionId, threadId: null, turnId: null }
  const rejectedReservation = failure.code === 'llm_manager_route_unavailable', terminal = rejectedReservation ? 'failed' : 'cancelled'
  const stop = { sessionId: expectedSessionId, state: terminal, nativeStopped: true, acknowledged: false, nativeStatus: 'notStarted' }
  const expectedFailure = rejectedReservation ? { code: failure.code, message: failure.message } : undefined
  const bound = (item: NativeRunCheckpoint): boolean => item.schemaVersion === 1 && item.operationId === plan.operationId && item.attemptId === plan.attemptId
    && item.inputId === plan.inputId && item.candidateDigest === plan.candidateDigest && item.expectedSessionId === expectedSessionId
    && item.requestDigest === plan.requestDigest && isDeepStrictEqual(item.session, session) && item.nativeCallRequested && !item.nativeStarted
    && !item.result
  if (!rejectedReservation && failure.code !== 'failed' || failure.threadId !== undefined || failure.turnId !== undefined || request.purpose !== 'elaboration_review'
    || request.worktree?.mode !== 'read' || plan.schemaVersion !== 1 || plan.candidateDigest !== resource.plan.candidateDigest
    || plan.candidateDigest !== null && plan.candidateDigest !== candidateDigest
    || resource.attemptId !== origin.id || resource.generation !== origin.generation || resource.plan.key !== key || resource.phase !== 'removed'
    || checkpoint.phase !== 'removed' || checkpoint.status !== terminal || !bound(checkpoint) || !isDeepStrictEqual(checkpoint.failure, expectedFailure)
    || dispatch.session && !isDeepStrictEqual(dispatch.session, session) || !isDeepStrictEqual(checkpoint.stop, stop))
    fail('未启动独审缺少原只读派发及精确结算证明')
  const execution = structuredExecutionPolicy(request), base = request.worktree.baseCommit
  const requestDigest = contentHash(plan.sessionCreateKey)
  const payloadHash = hash({ prompt: nativeWorktreePrompt(request.prompt, request.worktree), parent: null, launcher: null, base, structuredExecution: execution })
  if (checkpoint.creationTermination) {
    const receipt = readSessionCreateTermination(plan.sessionCreateKey)
    if (rejectedReservation || failure.sessionId !== undefined || checkpoint.nativeState !== 'unpublished' || !receipt
      || receipt.sessionId !== expectedSessionId || receipt.requestDigest !== requestDigest || receipt.payloadHash !== payloadHash
      || receipt.code !== 'session_create_cancelled' || !isDeepStrictEqual(receipt, checkpoint.creationTermination)
      || readRecord(expectedSessionId)) fail('独审创建取消缺少原请求的未启动证明')
    return { request }
  }
  const observedFailure = resource.checkpoints.some(({ phase, checkpointRef }) => {
    if (phase !== 'created') return false
    const item = read<NativeRunCheckpoint>(checkpointRef)
    return item.phase === 'created' && item.nativeState === 'failed' && bound(item) && !item.failure && !item.stop && !item.creationTermination
  })
  const record = readRecord(expectedSessionId), state = record?.structuredExecution
  if (failure.sessionId !== expectedSessionId || checkpoint.nativeState !== terminal || !observedFailure || !record || !state
    || !record.archived || !record.stopped || record.harnessSessionId !== null || record.createRequestId !== requestDigest || record.createPayloadHash !== payloadHash
    || record.session !== expectedSessionId || record.base !== base || record.forkCommit !== base || hash(structuredExecutionPolicy(state)) !== hash(execution)
    || state.state !== terminal || (state.errorCode ?? 'failed') !== failure.code || state.error !== failure.message || !structuredDispatchUnstarted(state)
    || rejectedReservation && (!isManagedReservationRejection(state) || !dispatch.session)
    || state.cancellation?.reason !== 'cancelled' || state.cancellation.nativeStopped !== true
    || state.cancellation.nativeStatus !== 'notStarted' || state.cancellation.acknowledged !== false || state.cancellation.error !== undefined)
    fail('未启动独审缺少原失败、canonical Native记录及精确停止')
  return { request, archivedSessionId: expectedSessionId }
}

/** 额度后继必须来自实际派发及其已结算的原生身份。 */
export function managedQuotaDispatch(store: SyncStore, operation: SyncOperation, attempt: SyncAttempt, key: string): { route: ManagedRoute; ref: BlobRef; failedSessionId: string } | undefined {
  const dispatch = attempt.dispatchPlans.find(item => item.key === key)
  const resource = store.findResource(attempt.id, key)
  if (!dispatch?.session || resource?.phase !== 'removed' || attempt.operationId !== operation.id || resource.operationId !== operation.id || resource.attemptId !== attempt.id
    || resource.generation !== attempt.generation || resource.plan.kind !== 'native_session' || resource.plan.key !== key || resource.plan.inputId !== operation.input.id
    || resource.plan.payloadDigest !== dispatch.requestDigest) return
  const plan = readCheckpointJson<NativeRunPlan>(store, operation, resource.plan.planBlob)
  const checkpoint = readCheckpointJson<NativeRunCheckpoint>(store, operation, resource.checkpointRef)
  if (checkpoint.schemaVersion !== 1 || checkpoint.failure?.code !== 'provider_quota_exhausted' || checkpoint.phase !== 'removed'
    || checkpoint.status !== 'failed' || checkpoint.nativeState !== 'failed' || !checkpoint.nativeCallRequested
    || checkpoint.stop?.nativeStopped !== true || checkpoint.stop.state !== 'failed' || checkpoint.stop.sessionId !== dispatch.session.sessionId
    || (checkpoint.stop.threadId ?? null) !== dispatch.session.threadId || (checkpoint.stop.turnId ?? null) !== dispatch.session.turnId
    || checkpoint.operationId !== operation.id || checkpoint.attemptId !== attempt.id || checkpoint.inputId !== operation.input.id
    || checkpoint.expectedSessionId !== dispatch.session.sessionId || checkpoint.requestDigest !== dispatch.requestDigest
    || !isDeepStrictEqual(checkpoint.session, dispatch.session) || checkpoint.candidateDigest !== resource.plan.candidateDigest
    || plan.schemaVersion !== 1 || plan.candidateDigest !== resource.plan.candidateDigest
    || plan.operationId !== operation.id || plan.attemptId !== attempt.id || plan.inputId !== operation.input.id
    || plan.request.requestKey !== key || plan.request.purpose !== dispatch.purpose || plan.requestDigest !== dispatch.requestDigest
    || hash(plan.request) !== dispatch.requestDigest || plan.sessionCreateKey !== dispatch.sessionCreateKey
    || plan.expectedSessionId !== dispatch.session.sessionId || plan.expectedSessionId !== sessionIdForCreateKey(dispatch.sessionCreateKey)
    || !matchesNativeDispatchModel(operation, dispatch, plan.request)) return
  const route = managedRoute(plan.request.model)
  if (route) return { route, ref: resource.checkpointRef, failedSessionId: dispatch.session.sessionId }
}

/** 额度重试沿协调器实际采用的失败会话取得原 Manager 游标。 */
export function managedQuotaFailureRef(store: SyncStore, operation: SyncOperation, attempt: SyncAttempt, failure: { code?: string; sessionId?: string } | null | undefined): BlobRef | undefined {
  if (failure?.code !== 'provider_quota_exhausted' || !failure.sessionId || !managedRoute(operation.model)) return
  const dispatch = attempt.dispatchPlans.find(item => item.session?.sessionId === failure.sessionId)
  return dispatch && managedQuotaDispatch(store, operation, attempt, dispatch.key)?.ref
}

/** 只有原已结算额度资源能提供游标；动态派发还要匹配正式选定的失败引用。 */
export function readManagedQuotaRetryCursor(store: SyncStore, operation: SyncOperation, attempt: SyncAttempt): { route: ManagedRoute; failedSessionId: string } | undefined {
  if (!managedRoute(operation.model) || attempt.failure?.code !== 'provider_quota_exhausted') return
  const requireFailureRef = attempt.dispatchPlans.some(item => item.managedModel !== undefined)
  const refs = new Set(attempt.failure.evidenceRefs.map(ref => ref.sha256))
  const sources = store.listResources(attempt.id).flatMap(item => {
    if (item.plan.kind !== 'native_session' || requireFailureRef && !refs.has(item.checkpointRef.sha256)) return []
    const quota = managedQuotaDispatch(store, operation, attempt, item.plan.key)
    return quota ? [{ route: quota.route, failedSessionId: quota.failedSessionId }] : []
  })
  if (sources.length === 1) return sources[0]
}

/** 原文另核其packet、SHA及CAS字节；Git材料不借raw权限。 */
export function authenticateNativeRejectedFinal(store: SyncStore, operation: SyncOperation, origin: SyncAttempt, key: string, failure: NonNullable<ElaborationResult['failure']>, packet: RejectedStructuredOutput, readNativeRecord: typeof readRecord = readRecord): StructuredExecution {
  const { plan, record, state } = authenticateNativeFailure(store, operation, origin, key, failure, readNativeRecord)
  const prompt = plan.request.worktree ? nativeWorktreePrompt(plan.request.prompt, plan.request.worktree) : plan.request.prompt
  if (failure.threadId !== packet.threadId || failure.turnId !== packet.turnId) fail('raw的原失败身份不匹配')
  assertRejectedOutput(packet, prompt, structuredExecutionPolicy(plan.request), packet)
  if (!state.rejectedOutput || !isDeepStrictEqual({ ...state.rejectedOutput, ref: undefined }, { ...packet, ref: undefined })) fail('raw没有canonical Native record的精确原final认证')
  if (packet.ref && readEvidence(operation.input.source.commonDir, packet.ref).toString('utf8') !== packet.text) fail('raw原CAS字节不匹配typed失败原文')
  if (plan.request.model?.startsWith('grok:')) {
    if (record.harness !== 'grok-structured') fail('Grok拒绝结果没有原结构化执行器身份')
    assertGrokRejectedFinalSource(prompt, state, record.worktreePath)
  }
  if (plan.request.model?.startsWith('cursor:')) {
    if (record.harness !== 'cursor-structured') fail('Cursor 拒绝结果没有原结构化执行器身份')
    assertCursorRejectedFinalSource(prompt, state, record.worktreePath)
  }
  if (plan.request.model?.startsWith('codex:') && state.version === 6) {
    if (record.harness !== 'codex-headless') fail('Codex 拒绝结果没有原结构化执行器身份')
    assertCodexRejectedFinalSource(record.session, prompt, state, record.worktreePath)
  }
  return state
}

export type SyncCheckpointStageView = { json: { ref: BlobRef; value: unknown }[]; raw: { has(sha256: string): boolean } }
type ScannedCheckpoints = SyncCheckpointStageView & { raw: Map<string, RawFinalEvidence> }

function scanSyncCheckpoints(store: SyncStore, operation: PhaseOperation, attempt: SyncAttempt, readNativeRecord: typeof readRecord): ScannedCheckpoints {
  operation = operation[checkpointOwner] ?? operation
  const raw = new Map<string, RawFinalEvidence>()
  const roots = [...attempt.checkpointRefs].reverse(), refs = new Map<string, BlobRef>()
  for (const root of roots) { refs.set(root.sha256, root); for (const artifact of root.artifacts ?? []) refs.set(artifact.ref.sha256, artifact.ref) }
  const json = new Map<string, unknown>(), syntax = new Map<string, SyntaxError>(), proofs = new Set<string>(), decoded = new Map<string, unknown>()
  const read = <T>(ref: BlobRef): T => {
    if (!decoded.has(ref.sha256)) decoded.set(ref.sha256, readCheckpointJson(store, operation, ref))
    return decoded.get(ref.sha256) as T
  }
  const stageResult = (owner: SyncOperation, source: SyncAttempt, key: string, digest?: string, basis: StageBasis | null = { readSetDigest: owner.readSetDigest }): Wrapper | null => {
    for (const root of [...source.checkpointRefs].reverse()) {
      if (!root.artifacts?.some(artifact => artifact.kind === 'json')) continue
      const wrapper = read<Partial<Wrapper>>(root)
      const ref = wrapper?.resultRef
      if (wrapper?.version === 'sync-stage-v1' && wrapper.stage === key && wrapper.operationId === owner.id && wrapper.attemptId === source.id
        && wrapper.inputId === owner.input.id && wrapper.policyDigest === owner.policyDigest && isSyncBlobRef(ref)
        && (!basis || (wrapper.readSetDigest === basis.readSetDigest || (key.endsWith(':provenance') || key.endsWith(':repair-diagnostics-provenance')) && wrapper.readSetDigest === undefined && !owner.baselineSelection)
          && (!basis.baselineSelectionRef || wrapper.baselineSelectionRef?.sha256 === basis.baselineSelectionRef.sha256 && root.artifacts.some(artifact => artifact.kind === 'json' && artifact.ref.sha256 === basis.baselineSelectionRef!.sha256)))
        && (digest === undefined || ref.sha256 === digest) && root.artifacts.some(artifact => artifact.kind === 'json' && artifact.ref.sha256 === ref.sha256)) return wrapper as Wrapper
    }
    return null
  }
  const lineages = new Map<string, SyncOperation[]>()
  const handoffParents = new Map<string, SyncOperation>()
  const sealedDiagnosticBasis = (parent: SyncOperation, prior: SyncAttempt, key: string, saved: Saved, resultDigest: string): StageBasis | null => {
    const selected = store.readBusinessBaselineSelection(parent.id), local = stageResult(parent, prior, key, resultDigest, null)
    if (!selected || !local?.readSetDigest || !local.baselineSelectionRef || !parent.planBlob || parent.planBlob.sha256 !== parent.policyDigest || !prior.composedInput) return null
    const before = read<FrozenBaselineSelection>(local.baselineSelectionRef), ingress = store.findIngressReceipt(parent.ingressKey)
    if (ingress?.operationId !== parent.id || ingress.payloadDigest !== parent.payloadDigest || !isDeepStrictEqual(ingress.baselineSelection, before)) return null
    const basis = { readSetDigest: local.readSetDigest, baselineSelectionRef: local.baselineSelectionRef }
    const plan = read<SyncCoordinatorPlan>(parent.planBlob), partitionPlan = stageResult(parent, prior, 'partition-plan', undefined, basis)
    const p0 = stageResult(parent, prior, 'analysis', saved.partitionBinding?.analysisRef?.sha256, basis)
    if (plan.version !== 'sync-coordinator-v2' || plan.direction === 'code_to_spec' || !plan.agentWorkflow || !plan.executionScope
      || !partitionPlan || !p0 || !saved.partitionBinding?.analysisRef || read<SyncPartitionPlan>(partitionPlan.resultRef).digest !== saved.partitionBinding.planDigest) return null
    const [p1, writers, ...extra] = parent.contractScopeExpansions ?? []
    const seal = p1 && stageResult(parent, prior, 'elaboration', p1.evidenceRef.sha256, basis)
    const approved = seal && read<Saved>(seal.resultRef), proof = approved?.partitionSeal
    if (!p1 || extra.length || p1.previousBaselineSelectionDigest !== before.digest || !seal || seal.composedTree !== prior.composedInput.tree
      || seal.composedContentDigest !== prior.composedInput.contentDigest || !approved?.structurePassed || !approved.reviewPassed || approved.failure
      || approved.phase !== 'partitioned_final' || !proof?.passed || approved.candidateDigest !== proof.candidateDigest
      || proof.candidateDigest !== hash({ inputDigest: proof.inputDigest, changes: proof.changes, applicability: proof.applicability, nodeChanges: proof.nodeChanges })
      || approved.partitionEvidence?.filter(member => member.partitionId === saved.partitionBinding?.partitionId && member.resultRef.sha256 === resultDigest).length !== 1) return null
    const p1Scope: SyncScope = { paths: p1.paths ?? plan.executionScope.paths, contractIds: p1.contractIds, flowIds: p1.flowIds }
    if ((['paths', 'contractIds', 'flowIds'] as const).some(field => plan.executionScope![field].some(value => !p1Scope[field].includes(value)))) return null
    const scopeSelection = (from: FrozenBaselineSelection, to: FrozenBaselineSelection, scope: SyncScope) => extendsWithUninitializedResources(from, to)
      && isDeepStrictEqual([...new Set([...from.bindings.map(baselineResourceKey), ...scope.paths.map(path => `path:${path}`),
        ...scope.contractIds.map(id => `contract:${id}`), ...scope.flowIds.map(id => `flow:${id}`)])].sort(), to.bindings.map(baselineResourceKey).sort())
    verifyBaselineSelection(parent.input, before)
    verifyBaselineSelection(parent.input, selected)
    if (!writers) return p1.baselineSelectionDigest === selected.digest && isDeepStrictEqual(p1Scope, parent.scope) && scopeSelection(before, selected, p1Scope) ? basis : null
    const writerStage = stageResult(parent, prior, 'file-writer-plan', writers.evidenceRef.sha256, null)
    if (!writerStage?.baselineSelectionRef || !writerStage.readSetDigest || writers.previousBaselineSelectionDigest !== p1.baselineSelectionDigest
      || writers.baselineSelectionDigest !== selected.digest || !isDeepStrictEqual(writers.paths, parent.scope.paths)
      || !isDeepStrictEqual(writers.contractIds, p1Scope.contractIds) || !isDeepStrictEqual(writers.flowIds, p1Scope.flowIds)
      || !isDeepStrictEqual(writers.contractIds, parent.scope.contractIds) || !isDeepStrictEqual(writers.flowIds, parent.scope.flowIds)) return null
    const intermediate = read<FrozenBaselineSelection>(writerStage.baselineSelectionRef), writerPlan = read<FileWriterPlan>(writerStage.resultRef)
    verifyBaselineSelection(parent.input, intermediate)
    if (intermediate.digest !== p1.baselineSelectionDigest || !scopeSelection(before, intermediate, p1Scope) || !scopeSelection(intermediate, selected, parent.scope)
      || writerPlan.version !== 'sync-file-writers-v1' || writerPlan.writers.length !== writerPlan.traces.length) return null
    const paths = writerPlan.writers.flatMap(writer => writer.paths)
    const within = (path: string, names: readonly string[]) => names.some(name => path === name || path.startsWith(`${name}/`))
    if (paths.some(path => !within(path, plan.writePaths) || plan.mandatoryTests.some(test => within(path, [test.testPath]) || within(test.testPath, [path])))
      || !isDeepStrictEqual([...new Set([...p1Scope.paths, ...paths.filter(path => !within(path, p1Scope.paths))])].sort(), [...parent.scope.paths].sort())) return null
    const writerBasis = { readSetDigest: writerStage.readSetDigest, baselineSelectionRef: writerStage.baselineSelectionRef }
    return writerPlan.writers.every((writer, index) => {
      const wrapper = stageResult(parent, prior, `partition:${writer.partitionId}:implementation-plan`, undefined, writerBasis)
      const proposal = wrapper && read<ImplementationPlanProposal>(wrapper.resultRef)
      return proposal && proposal.trace.purpose === 'implementation_plan' && isDeepStrictEqual(proposal.paths, writer.paths) && isDeepStrictEqual(proposal.trace, writerPlan.traces[index])
    }) ? basis : null
  }
  const inheritedDiagnosticOwner = (carrier: SyncOperation, carrierAttempt: SyncAttempt, saved: Saved, original: Saved, diagnostic: NonNullable<Saved['repairDiagnostics']>, origin: SyncAttempt): SyncOperation => {
    if (!saved.structurePassed || !isDeepStrictEqual(saved.partitionBinding, original.partitionBinding)
      || saved.inputDigest !== original.inputDigest) fail('跨重试raw诊断必须来自同一局部业务输入')
    const partitionId = saved.partitionBinding?.partitionId
    const key = partitionId ? `partition:${partitionId}:elaboration` : 'elaboration', digest = hash(saved)
    if (diagnostic.requestKey !== `sync:${origin.id}:elaborate${partitionId ? `:partition:${partitionId}` : ''}`) fail('跨重试raw诊断不匹配原失败owner')
    let basis: StageBasis = { readSetDigest: carrier.readSetDigest }, scope = carrier.scope
    let expectedSelection = carrierAttempt.baselineSelectionDigest, expectedComposition = carrierAttempt.composedInput
    let expandedAt: string | undefined, rebasedOwnerId: string | undefined, expansionOwnerId = carrier.id
    let lineage = lineages.get(carrier.id)
    if (!lineage) { lineage = [...retryOperationLineage(store, carrier)]; lineages.set(carrier.id, lineage) }
    let owner = carrier, source = carrierAttempt, position = 0
    for (;;) {
      if (!stageResult(owner, source, key, digest, basis)) {
        if (rebasedOwnerId === owner.id || owner.id !== expansionOwnerId) fail('跨重试raw诊断缺少原批准resultRef')
        const local = stageResult(owner, source, key, digest, null)
        if (!local?.readSetDigest || !local.baselineSelectionRef || !owner.baselineSelection || !expectedComposition || owner.planBlob?.sha256 !== owner.policyDigest) fail('跨重试raw诊断缺少原批准resultRef')
        const before = read<FrozenBaselineSelection>(local.baselineSelectionRef)
        basis = { readSetDigest: local.readSetDigest, baselineSelectionRef: local.baselineSelectionRef }
        const originalScope = read<SyncCoordinatorPlan>(owner.planBlob).executionScope
        const expansion = owner.contractScopeExpansions?.find(item => item.previousBaselineSelectionDigest === before.digest && item.baselineSelectionDigest === owner.baselineSelection!.digest)
        const earlierAttempt = source.baselineSelectionDigest === before.digest && expectedComposition.baselineSelectionDigest === before.digest
        const seal = !earlierAttempt && expansion && stageResult(owner, source, 'elaboration', expansion.evidenceRef.sha256, basis)
        const whole = seal && read<Saved>(seal.resultRef)
        if (!originalScope || !expansion || !isDeepStrictEqual(expansion.paths, owner.scope.paths)
          || !isDeepStrictEqual(expansion.contractIds, owner.scope.contractIds) || !isDeepStrictEqual(expansion.flowIds, owner.scope.flowIds)
          || !stageResult(owner, source, key, digest, basis)) fail('跨重试raw诊断缺少同阶段批准及正式扩域证明')
        if (!earlierAttempt && (source.baselineSelectionDigest !== owner.baselineSelection.digest
          || !seal || seal.composedTree !== expectedComposition.tree || seal.composedContentDigest !== expectedComposition.contentDigest
          || !whole || !whole.structurePassed || !whole.reviewPassed || whole.failure || whole.phase !== 'partitioned_final'
          || !whole.partitionEvidence?.some(member => member.partitionId === partitionId && member.resultRef.sha256 === digest))) fail('跨重试raw诊断缺少同阶段批准及正式扩域证明')
        verifyBaselineSelection(owner.input, before)
        if (!extendsWithUninitializedResources(before, owner.baselineSelection)) fail('跨重试raw诊断扩域改变原冻结选择')
        scope = originalScope
        expectedSelection = before.digest
        rebasedOwnerId = owner.id
        if (!earlierAttempt) expandedAt = source.id
      }
      if (owner.id === origin.operationId) {
        if (origin.number >= source.number || !stageResult(owner, origin, key, diagnostic.resultRef.sha256, basis)) fail('跨重试raw诊断缺少原失败resultRef')
        return owner
      }
      const continuation = stageResult(owner, source, `${key}:repair-diagnostics-provenance`, undefined, basis)
      const wrapper = continuation ?? stageResult(owner, source, `${key}:provenance`, undefined, basis)
      if (!wrapper) fail('跨重试raw诊断缺少已审复用来源')
      const proof = read<{ fromOperationId?: string; fromAttemptId: string; resultRef: BlobRef }>(wrapper.resultRef)
      const nextPosition = lineage.findIndex(prior => prior.id === (proof.fromOperationId ?? owner.id))
      if (nextPosition < position || proof.resultRef?.sha256 !== (continuation ? diagnostic.resultRef.sha256 : digest))
        fail('跨重试raw诊断复用来源不匹配原resultRef')
      const previous = store.readAttempt(proof.fromAttemptId), previousOwner = lineage[nextPosition]
      const composed = previous.composedInput
      const unchangedComposition = source.id === expandedAt
        ? composedBeforeNullExpansionMatches(composed, expectedComposition, expectedSelection)
        : isDeepStrictEqual(composed, expectedComposition)
      if (previous.operationId !== previousOwner.id || nextPosition === position && previous.number >= source.number || !['failed', 'superseded', 'settled'].includes(previous.status)
        || (previousOwner.id !== rebasedOwnerId && (previousOwner.readSetDigest !== basis.readSetDigest || !isDeepStrictEqual(previousOwner.scope, scope)))
        || previous.baselineSelectionDigest !== expectedSelection || !unchangedComposition) fail('跨重试raw诊断的原attempt或冻结范围失配')
      const analysisWrapper = !continuation && owner.id === carrier.id && partitionId && owner.retryOf === previousOwner.id
        && stageResult(owner, source, 'analysis-provenance', undefined, basis)
      const sealed = analysisWrapper && read<{ sealedWriterRetry?: true; fromOperationId: string; fromAttemptId: string; analysisRef: BlobRef }>(analysisWrapper.resultRef)
      if (sealed && sealed.sealedWriterRetry === true) {
        if (sealed.fromOperationId !== previousOwner.id || sealed.fromAttemptId !== previous.id || sealed.analysisRef?.sha256 !== saved.partitionBinding?.analysisRef?.sha256
          || !sealed.analysisRef || !stageResult(owner, source, 'analysis', sealed.analysisRef.sha256, null)
          || previous.operationId !== origin.operationId || origin.number >= previous.number || !['failed', 'superseded', 'settled'].includes(origin.status)
          || !settledPartitionWriterFailure(store, previousOwner, previous) || syncModel(owner) !== syncModel(previousOwner)
          || !isDeepStrictEqual(store.readBusinessBaselineSelection(owner.id), store.readBusinessBaselineSelection(previousOwner.id)) || !hasApprovedElaborationReview(saved))
          fail('跨重试raw诊断缺少有效的原已审封口来源')
        const originalBasis = sealedDiagnosticBasis(previousOwner, previous, key, saved, digest)
        if (!originalBasis?.baselineSelectionRef || !stageResult(previousOwner, origin, key, diagnostic.resultRef.sha256, originalBasis)
          || origin.baselineSelectionDigest !== read<FrozenBaselineSelection>(originalBasis.baselineSelectionRef).digest
          || !composedBeforeNullExpansionMatches(origin.composedInput, previous.composedInput, origin.baselineSelectionDigest))
          fail('跨重试raw诊断缺少原失败resultRef及精确封口扩域证明')
        return previousOwner
      }
      if (!continuation && (!partitionId || !saved.reviewPassed || saved.failure || saved.rounds.at(-1)?.review?.verdict !== 'accept'))
        fail('跨重试raw诊断缺少有效的已审复用或续审来源')
      if (continuation) {
        const produced = saved.rounds[0]
        if (previous.id !== origin.id || previousOwner.id === owner.id || !settledApprovalSource(store, previousOwner)
          || !stageResult(previousOwner, previous, key, diagnostic.resultRef.sha256, basis)
          || !original.structurePassed || original.reviewPassed || original.status !== 'failed'
          || !diagnostic.round.candidate || diagnostic.round.candidateDigest !== produced?.candidateDigest
          || !isDeepStrictEqual(diagnostic.round.candidate, produced.candidate)
          || diagnostic.round.rejectedOutput && diagnostic.round.rejectedOutput.purpose !== 'elaboration_review')
          fail('跨重试raw诊断缺少原合格候选和已结算续审来源')
        return previousOwner
      }
      if (owner.id === expansionOwnerId && owner.inheritRetryBudget && owner.retryOf === previousOwner.id) {
        const parent = handoffParents.get(owner.id) ?? findReviewHandoffParent(store, owner)
        if (parent?.id !== previousOwner.id || previousOwner.baselineSelection?.digest !== expectedSelection) fail('跨重试raw诊断的正式换模型交接失配')
        handoffParents.set(owner.id, parent)
        expansionOwnerId = previousOwner.id
      }
      expectedComposition = composed
      owner = previousOwner; source = previous; position = nextPosition
    }
  }
  const authenticate = (owner: SyncOperation, saved: Saved, round: ElaborationRound): void => {
    const packet = round.rejectedOutput
    if (!packet?.ref) return
    if (!['failed', 'structured_output_format_invalid', 'structured_output_retries_exhausted'].includes(saved.failure?.code ?? '') || saved.status !== 'failed' || packet.ownerInputDigest !== saved.inputDigest || !Number.isInteger(round.index)) fail('raw缺少对应失败owner及round绑定')
    const originId = packet.ownerRequestKey.split(':')[1], origin = store.readAttempt(originId)
    const ownerKey = `sync:${origin.id}:elaborate${saved.partitionBinding ? `:partition:${saved.partitionBinding.partitionId}` : ''}`
    if (origin.operationId !== owner.id || packet.ownerRequestKey !== ownerKey || !['elaboration_generate', 'elaboration_review'].includes(packet.purpose) || packet.purpose === 'elaboration_generate' && (round.output !== null || round.candidate !== null || round.candidateDigest !== null) || packet.purpose === 'elaboration_review' && (round.reviewOutput !== null || round.review !== null)) fail('raw不能成为成功候选或其它owner的证据')
    const key = `${ownerKey}:${round.index}:${packet.purpose}`
    const { ownerInputDigest: _ownerInputDigest, ownerRequestKey: _ownerRequestKey, ...original } = packet
    authenticateNativeRejectedFinal(store, owner, origin, key, saved.failure!, original, readNativeRecord)
    raw.set(packet.ref.sha256, packet)
  }
  const inspect = (ref: BlobRef, owner = operation, current = attempt): void => {
    const proofKey = `${current.id}:${ref.sha256}`
    if (proofs.has(proofKey)) return
    proofs.add(proofKey)
    const walk = (value: unknown): void => {
      if (!value || typeof value !== 'object') return
      const saved = value as Saved
      const owners = Array.isArray(saved.rounds) ? saved.partitionEvidence : undefined
      const analysisOnly = Array.isArray(saved.rounds) ? saved.analysisOnlyPartitions : undefined
      if (analysisOnly !== undefined && (!owners || !Array.isArray(analysisOnly) || !analysisOnly.length || saved.partitionBinding || saved.phase !== 'partitioned_final')) fail('仅分析分区必须附在真实P1全局聚合')
      if (owners) {
        const locals = owners.map(owner => read<Saved>(owner.resultRef))
        if (!locals.length || new Set(owners.map(owner => owner.partitionId)).size !== owners.length || locals.some((local, index) => local.partitionBinding?.partitionId !== owners[index].partitionId || !local.partitionBinding?.planDigest) || !isDeepStrictEqual(saved.rounds, locals.flatMap(local => local.rounds))) fail('聚合rounds必须是原partitionEvidence局部结果的精确有序并集')
        const planDigest = locals[0].partitionBinding!.planDigest
        if (analysisOnly) {
          if (analysisOnly.some(owner => !owner?.partitionId || !owner.analysisRef?.sha256 || !owner.wholeAnalysisRef?.sha256)) fail('仅分析分区缺少原P0引用')
          const wholeRef = analysisOnly[0].wholeAnalysisRef, whole = read<CodeBehaviorAnalysis>(wholeRef), coverage = whole.partitionCoverage
          if (!whole.reviewPassed || whole.inputId !== operation.input.id || whole.policyDigest !== operation.policyDigest || coverage?.planDigest !== planDigest
            || locals.some(local => local.partitionBinding!.analysisRef?.sha256 !== wholeRef.sha256)
            || !partitionedElaborationCoverageMatches(coverage.partitionIds, owners.map(owner => owner.partitionId), analysisOnly.map(owner => owner.partitionId))) fail('仅分析与真实P1分区必须精确覆盖原全局P0计划')
          for (const owner of analysisOnly) {
            const original = whole.partitionEvidence?.find(member => member.partitionId === owner.partitionId)
            const local = read<CodeBehaviorAnalysis>(owner.analysisRef)
            if (owner.wholeAnalysisRef.sha256 !== wholeRef.sha256 || original?.analysisRef.sha256 !== owner.analysisRef.sha256 || !local.reviewPassed
              || !isDeepStrictEqual(original.analysis, local)) fail('仅分析分区引用必须匹配原已审P0局部')
          }
        }
        const inputMatches = saved.partitionBinding
          ? owners.length === 1 && isDeepStrictEqual(saved.partitionBinding, locals[0].partitionBinding) && saved.inputDigest === locals[0].inputDigest
          : saved.phase === 'partitioned_final' && locals.every(local => local.partitionBinding!.planDigest === planDigest) && saved.inputDigest === partitionedElaborationInputDigest(planDigest, locals.map(local => local.inputDigest), analysisOnly)
        if (!inputMatches) fail('聚合诊断必须保留原局部身份或精确重算全局输入，不能替代原owner认证')
        if (saved.repairDiagnostics && (!saved.partitionBinding || !isDeepStrictEqual(saved.repairDiagnostics, locals[0].repairDiagnostics))) fail('聚合的续审诊断必须是原局部诊断的精确副本')
        for (const member of owners) inspect(member.resultRef, owner, current)
      } else for (const round of Array.isArray(saved.rounds) ? saved.rounds : []) {
        const marker = round.crossFreezeAuthor
        if (round.inheritedReview && marker?.version !== 'elaboration-identical-author-v1') fail('继承P1批准缺少等价作者证明')
        if (marker?.version === 'elaboration-identical-author-v1') {
          if (marker.oldPartitionId !== saved.partitionBinding?.partitionId || marker.oldOperationId === owner.id
            || !isDeepStrictEqual(round.draft?.sourceInputId, marker.oldInputId) || round.traces[0]?.inputDigest !== marker.oldAuthorRequestDigest) fail('P1等价证明必须绑定精确旧作者和当前owner')
          const verifyRequest = (ref: BlobRef, purpose: string, mode: 'read' | 'edit') => {
            const request = read<ElaborationApprovalRequest>(ref)
            if (request.purpose !== purpose || request.worktree?.mode !== mode
              || request.inputDigest !== contentHash(JSON.stringify({ inputDigest: saved.inputDigest, purpose, prompt: request.prompt, schema: request.schema, worktree: request.worktree }))) fail('P1等价证明缺少当前完整请求及Git seed')
          }
          verifyRequest(marker.authorRequestRef, 'elaboration_generate', 'edit')
          if (round.inheritedReview) {
            const prior = read<Saved>(marker.oldResultRef), original = prior.rounds.at(-1)
            if (saved.rounds.at(-1) !== round || !saved.reviewPassed || !prior.reviewPassed
              || prior.partitionBinding?.partitionId !== marker.oldPartitionId || !original?.review || !round.review
              || !isDeepStrictEqual(original.review, round.review) || !isDeepStrictEqual(original.reviewOutput, round.reviewOutput)
              || !isDeepStrictEqual(original.traces[1], round.traces[1])) fail('P1继承批准须保留原独审输入和真实结论')
            verifyRequest(round.inheritedReview.requestRef, 'elaboration_review', 'read')
          }
        }
        if (round.rejectedOutput) authenticate(owner, saved, round)
      }
      const diagnostic = !owners && Array.isArray(saved.rounds) ? saved.repairDiagnostics : undefined
      if (diagnostic) {
        const original = read<Saved>(diagnostic.resultRef), last = original.rounds.at(-1)
        if (original.inputDigest !== diagnostic.inputDigest || !isDeepStrictEqual(original.failure, diagnostic.failure) || !isDeepStrictEqual(last, diagnostic.round)) fail('历史raw诊断不能改写原失败round')
        let diagnosticOwner = owner, diagnosticAttempt = current
        if (owner.retryOf && (diagnostic.round.rejectedOutput?.ref || original.repairDiagnostics)) {
          diagnosticAttempt = store.readAttempt(diagnostic.requestKey.split(':')[1])
          if (diagnosticAttempt.operationId !== owner.id)
            diagnosticOwner = inheritedDiagnosticOwner(owner, current, saved, original, diagnostic, diagnosticAttempt)
        }
        inspect(diagnostic.resultRef, diagnosticOwner, diagnosticAttempt)
      }
      for (const child of Object.values(value)) walk(child)
    }
    walk(read(ref))
  }
  for (const root of roots) {
    if (raw.has(root.sha256)) continue
    let value: unknown
    try { value = read(root) }
    catch (error) {
      if (!(error instanceof SyntaxError)) throw error
      // 旧flat pin可能先于完整失败wrapper被观察；未得到精确typed原件认证的错误最终仍抛出。
      syntax.set(root.sha256, error); continue
    }
    json.set(root.sha256, value)
    const wrapper = value as Partial<Wrapper> | null
    if (wrapper?.version === 'sync-stage-v1' && wrapper.operationId === operation.id && wrapper.attemptId === attempt.id && wrapper.inputId === operation.input.id && wrapper.policyDigest === operation.policyDigest && typeof wrapper.stage === 'string' && wrapper.resultRef && refs.has(wrapper.resultRef.sha256)) inspect(wrapper.resultRef)
    for (const artifact of root.artifacts ?? []) {
      if (artifact.kind === 'json' && !raw.has(artifact.ref.sha256)) json.set(artifact.ref.sha256, read(artifact.ref))
    }
  }
  for (const root of roots) for (const artifact of root.artifacts ?? []) if (artifact.kind === 'untrusted_final' && !raw.has(artifact.ref.sha256)) fail('raw role没有真实失败原件，不能隐藏损坏checkpoint')
  for (const [sha256, error] of syntax) if (!raw.has(sha256)) throw error
  return { json: [...json].filter(([sha256]) => !raw.has(sha256)).map(([sha256, value]) => ({ ref: { sha256 }, value })), raw }
}

/** 先核失败原件与原生资源；JSON外形和checkpoint上的role都不能自行授予stage权限。 */
export function readSyncCheckpoints(store: SyncStore, operation: SyncOperation, attempt: SyncAttempt, readNativeRecord: typeof readRecord = readRecord): ScannedCheckpoints {
  return structuredClone(scanSyncCheckpoints(store, operation, attempt, readNativeRecord))
}

/** 历史阶段查询只保留已核根wrapper与raw摘要；正文按所需resultRef读取。 */
export function readSyncCheckpointStageIndex(store: SyncStore, operation: SyncOperation, attempt: SyncAttempt, readNativeRecord: typeof readRecord = readRecord): SyncCheckpointStageView {
  const { json, raw } = scanSyncCheckpoints(store, operation, attempt, readNativeRecord)
  const roots = new Set(attempt.checkpointRefs.map(ref => ref.sha256))
  const wrappers = json.filter(({ ref, value }) => roots.has(ref.sha256) && (value as Partial<Wrapper> | null)?.version === 'sync-stage-v1')
  return { json: structuredClone(wrappers), raw: new Set(raw.keys()) }
}
