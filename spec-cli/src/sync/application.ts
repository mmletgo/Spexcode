import { p0ReviewDiagnosticEvidence, p0ReviewDiagnosticRef, readP0ReviewChallengeRequest } from './behavior-review-challenge.js'
import { p1ReviewDiagnosticEvidence, p1ReviewDiagnosticRef, readP1ReviewChallengeRequest, readP1ReviewDiagnostic } from './elaboration-review-challenge.js'
import { finiteSyncBudget } from './budget.js'
import { configuredVerificationTransport } from './verification-transport.js'
import { randomUUID } from 'node:crypto'
import { DEFAULT_SYNC_MODEL, configuredSyncModel, resolveSyncModel, syncModel, syncModelBinding } from './model-selection.js'
import { managedRoute } from '../llm-manager-route.js'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { loadSpecs, parseContract, parseParts, processStartToken, readConfig, repoRoot, runtimeRoot } from '@spexcode/spec-core'
import type { SessionProtocol } from '@spexcode/session-protocol'
import { configuredSessionApplication, withoutSessionApplicationExecutionWake } from '../session-application.js'
import { prepareSpecBodyEdit, readSpecBodyEdit } from '../spec-body-edit.js'
import type { SpecBodyEdit } from '../spec-body-edit.js'
import { isSyncInputCurrent, recoverSyncOperationResources, SyncCoordinatorError, prepareP0ReviewChallenge, prepareP1ReviewChallenge, prepareSyncAdmission, readCurrentSyncAnalysis, readP0ReviewChallenges, runSyncOperation, syncPlanDigest } from './coordinator.js'
import type { SyncCoordinatorOptions, SyncCoordinatorPlan, SyncCoordinatorResult } from './coordinator-types.js'
import type { SyncResourceRecoveryResult } from './coordinator.js'
import { migrateSyncStore } from './migrations.js'
import type { BaselinePair, BlobRef, FrozenBaselineSelection, InputSnapshot, PhysicalControl, PhysicalScope, SyncObserverHealth as PersistentObserverHealth, SyncObservation, SyncOperation, VerificationResultBlob, WorktreeIdentity } from './operation-types.js'
import { createSyncApplicationPlanner } from './planning.js'
import { readDecisionAuthority } from './code-behavior.js'
import { readCompositionEvidence, type SelectedCompositionEvidence } from './composition.js'
import { composeAuthoredInput } from './author-input.js'
import { claimFileMutex } from './file-mutex.js'
import { composeControlledRequest, controlledDecisionIdentity, guardControlledRequestPath, prepareControlledDecision, readControlledDecision, prepareControlledRequest, renderControlledDecisionRaw } from './request-input.js'
import type { CodeBehaviorAnalysis, SyncDecisionInput } from './writeback-types.js'
import { freezeDeliveryRuntime } from './runtime-freeze.js'
import { freezeHistoricalCoverage } from './historical-coverage.js'
import { captureInputSnapshot, captureContinuityConfiguration, contentHash, identifyRawWorktree, identifyWorktree, readRawSource, objectGit, readEvidence, readObject, readPhysicalFingerprint, readTree, verifySnapshot, withReadonlySnapshotQuery, writeEvidence } from './snapshot.js'
import { readEnabledRecord, registeredSources as enabledSources, sourceRegistrationLock, sourceRegistrationPath, sourceRegistryDirectory, proveSourceContinuity, writeEnabledRecord, writeRegistrationEvidence, readRegistrationEvidence, type EnabledRecord, type PreviousDevices, type SourceContinuityProof } from './source-registration.js'
import { inspectTrustedRuntime, inspectTrustedRuntimeAsync } from './trusted-hooks.js'
import type { TrustedRuntimeEntry } from './trusted-hooks.js'
import { coveredPath, frozenSyncCanonicalBranch, readSyncSettings, SyncApplicationError } from './settings.js'
import { SyncInputObserver, type SyncObserverHealth } from './observer.js'
import { SyncStore, SyncStoreError } from './store.js'
import { isSyncBlobRef, readManagedQuotaRetryCursor, readSyncCheckpoints } from './checkpoint-evidence.js'
import { prepareHistoryRequest, readHistoryRequest, readReceiptHistoryRestorations } from './history-input.js'
import { readSyncLandingStatus } from './landing-status.js'
import { isSyncSpecPath, readFrozenContracts } from './frozen-contracts.js'
import { assertSourceAdoptionComplete, fastForwardSource, prepareSourceAdoption, settledReceipt, sourceAdoptionScopeCovers, sourceAdoptionMutexPath, type SourceAdoptionPlan } from './source-adoption.js'

export type SyncScopeCoverage = { includedNodeIds: string[]; contextNodeIds: string[]; missingNodeIds: string[]; excludedNodeIds: string[]; totalNodeCount: number }
export type SyncSubmitInput = { nodeId: string; requestId: string; origin?: 'spec' | 'initial' | 'code' | 'combined' | 'decision'; patch?: SpecBodyEdit; retryOf?: string; model?: string; committed?: boolean; recordUnverifiedCoverage?: true; inheritRetryBudget?: true }
export type SyncRevertEligibility = { eligible: true } | { eligible: false; reason: { code: string; message: string } }
export type SyncAdoptEligibility = { eligible: true } | { eligible: false; reason: { code: string; message: string } }
export type SyncOperationDetail = { operation: SyncOperation; physicalControl: PhysicalControl; attempt: ReturnType<SyncStore['readAttempt']> | null; unexecutedContractIds?: string[]; journals: ReturnType<SyncStore['listJournals']>; stale: boolean; sourceSynced: boolean; canonicalSynced: boolean; adoptionEligibility: SyncAdoptEligibility; revertEligibility: SyncRevertEligibility; retryEligibility: ReturnType<SyncStore['readRetryEligibility']>; decisionEligibility: ReturnType<SyncStore['readDecisionEligibility']>; resources: ReturnType<SyncStore['listRecoverableResources']>[number]['resource'][]; decisionContext: { analysisRef: BlobRef; analysis: CodeBehaviorAnalysis } | null; executionAvailability: { status: 'ready' | 'recovery_required'; failure?: { code: string; message: string } } }
export type SyncApplicationOptions = Partial<Pick<SyncCoordinatorOptions, 'runner' | 'verificationDriver' | 'verificationTransport'>> & {
  protocol: SessionProtocol
  runtimeDirectory?: string
  tools?: SyncCoordinatorOptions['tools']
}
type SavedTools = { tools: SyncCoordinatorOptions['tools']; runtimeDigest: string | null } & ({ version: 'sync-tools-v1' } | { version: 'sync-tools-v2'; model: string } | { version: 'sync-tools-v3'; model: string; agentWorkflow: 'native-worktree-v1' })
type ExecutionInputs = { plan: SyncCoordinatorPlan; tools: SyncCoordinatorOptions['tools'] }
function observerProcessAlive(health: PersistentObserverHealth | null): boolean {
  const tokenEnd = health?.instanceId.lastIndexOf('|') ?? -1
  return !!health && tokenEnd > 0 && processStartToken(health.processId) === health.instanceId.slice(0, tokenEnd)
}
const completed = new Set(['workspace_synced', 'awaiting_landing', 'canonical_synced', 'cancelled', 'superseded'])

/** HTTP 与 CLI 共用持久协调入口；应用只持有进程生命周期，不复制协调状态机。 */
export class SyncApplication {
  readonly store: SyncStore
  private readonly sourceAtCreation: WorktreeIdentity
  private readonly root: string
  private readonly repositoryId: string
  private readonly runtime: string
  private readonly managedRoot: string
  private readonly artifactRoot: string
  private readonly enabledPath: string
  private observerIdentity: { instanceId: string; source: WorktreeIdentity; startedAtMs: number } | null = null
  private stopped = false
  private observer: SyncInputObserver | null = null
  private observerHealth: SyncObserverHealth = { status: 'offline', watchOnline: false, reason: { code: 'sync_service_offline', message: '同步观察服务未运行' }, lastScanAtMs: null }
  private latestObservation: SyncObservation | null = null
  private latestSnapshot: InputSnapshot | null = null
  private scopeCoverage = { includedNodeIds: [] as string[], contextNodeIds: [] as string[], missingNodeIds: [] as string[], excludedNodeIds: [] as string[], totalNodeCount: 0 }
  private readonly registeredNodes = new Set<string>()
  private readonly observedPlans = new Map<string, { direction: 'spec_to_code' | 'code_to_spec' | 'combined'; inputId: string; headsDigest: string; plan: SyncCoordinatorPlan; selection: FrozenBaselineSelection }>()
  private readonly observedDifferences = new Map<string, { key: string; changed: boolean; specChanged: boolean; codeChanged: boolean; latestDifferenceDigest: string }>()
  private routing: Promise<void> | null = null
  private readonly running = new Map<string, { controller: AbortController; finished: Promise<SyncCoordinatorResult> }>()
  private constructor(root: string, private readonly options: SyncApplicationOptions, registeredSource?: WorktreeIdentity) {
    const source = registeredSource ?? identifyWorktree(root)
    this.sourceAtCreation = source
    this.root = source.canonicalRoot
    this.repositoryId = source.repositoryId
    const directory = options.runtimeDirectory ?? join(runtimeRoot(registeredSource ? repoRoot() : root), 'sync')
    mkdirSync(directory, { recursive: true, mode: 0o700 })
    this.runtime = realpathSync(directory)
    this.managedRoot = join(this.runtime, 'managed')
    this.artifactRoot = join(this.runtime, 'artifacts')
    for (const owned of [this.runtime, this.managedRoot, this.artifactRoot]) {
      mkdirSync(owned, { recursive: true, mode: 0o700 })
      const stat = lstatSync(owned)
      if (!stat.isDirectory() || stat.isSymbolicLink() || stat.uid !== process.getuid?.() || (stat.mode & 0o077) !== 0) throw new SyncApplicationError('sync_runtime_unsafe', '同步 runtime 必须是当前用户拥有的独占 0700 目录')
    }
    if (this.runtime === this.root || this.runtime.startsWith(`${this.root}/`)) throw new SyncApplicationError('sync_runtime_unsafe', '同步运行资料不能写入源码树')
    this.enabledPath = join(this.runtime, `enabled-${contentHash(this.root)}.json`)
    this.store = new SyncStore(options.protocol, { readBlob: ref => readEvidence(source.commonDir, ref) })
  }
  static async create(root: string, options: SyncApplicationOptions, registeredSource?: WorktreeIdentity): Promise<SyncApplication> {
    await migrateSyncStore(options.protocol)
    const application = new SyncApplication(root, options, registeredSource)
    applicationOwners.set(`${options.protocol.databasePath}\0${application.repositoryId}\0${application.root}`, application)
    return application
  }
  static hasActiveSourceOwner(commonDir: string): boolean {
    return [...applicationOwners.values()].some(owner => owner.sourceAtCreation.commonDir === commonDir && (owner.observer !== null || owner.running.size > 0))
  }
  /** 资源清理独立于服务owner注册，不启动观察器或自动派发。 */
  static async createResourceRecovery(root: string, options: SyncApplicationOptions): Promise<SyncApplication> {
    await migrateSyncStore(options.protocol)
    return new SyncApplication(root, options, identifyRawWorktree(root))
  }
  /** 显式资源入口不查询业务detail，不借清理绕过正常source身份门。 */
  async recoverResources(id: string, inputId: string): Promise<SyncResourceRecoveryResult> {
    try { return await recoverSyncOperationResources(this.store, id, { root: this.root, inputId, artifactRoot: this.artifactRoot, verificationDriver: this.options.verificationDriver, verificationTransport: this.options.verificationTransport }) }
    catch (error) {
      if (error instanceof SyncCoordinatorError && ['resource_recovery_input', 'resource_recovery_source'].includes(error.code)) throw new SyncApplicationError(error.code, error.message, error.code === 'resource_recovery_source' ? 404 : 409)
      throw error
    }
  }
  private enabled(snapshot: InputSnapshot): EnabledRecord | null {
    if (!existsSync(this.enabledPath)) return null
    let record: EnabledRecord
    try { record = readEnabledRecord(this.enabledPath)!.record }
    catch { throw new SyncApplicationError('sync_activation_invalid', '同步启用记录无法读取，请重新启用当前授权') }
    if (JSON.stringify(record.source) !== JSON.stringify(snapshot.source)) throw new SyncApplicationError('sync_source_changed', '启用时的输入工作树身份已变化，请重新启用')
    return record
  }
  private settingsFromSnapshot(snapshot: InputSnapshot): Awaited<ReturnType<SyncApplication['readSettings']>> {
    const activated = existsSync(this.enabledPath)
    const base = { input: snapshot.source, deliveryRoot: this.managedRoot, capabilities: { origins: ['spec', 'initial', 'code', 'combined'] as ['spec', 'initial', 'code', 'combined'], externalWatcher: true as const, verification: 'docker-node-test' as const } }
    try {
      const { settings, configDigest } = readSyncSettings(snapshot), record = this.enabled(snapshot)
      const enabled = record?.configDigest === configDigest
      return { ...base, activation: enabled ? 'enabled' : activated ? 'invalidated' : 'disabled', enabled, configuration: settings, configDigest, configurationError: record && record.configDigest !== configDigest ? { code: 'sync_configuration_changed', message: '授权配置已变化，请重新启用' } : null }
    } catch (error) {
      if (!(error instanceof SyncApplicationError)) throw error
      return { ...base, activation: activated ? 'invalidated' : 'disabled', enabled: false, configuration: null, configDigest: null, configurationError: { code: error.code, message: error.message } }
    }
  }
  async readSettings(): Promise<{ activation: 'disabled' | 'enabled' | 'invalidated'; enabled: boolean; configuration: ReturnType<typeof readSyncSettings>['settings'] | null; configDigest: string | null; input: WorktreeIdentity; deliveryRoot: string; capabilities: { origins: ['spec', 'initial', 'code', 'combined']; externalWatcher: true; verification: 'docker-node-test' }; configurationError: { code: string; message: string } | null }> {
    if (!existsSync(this.root)) return { activation: existsSync(this.enabledPath) ? 'invalidated' : 'disabled', enabled: false, configuration: null, configDigest: null, input: this.sourceAtCreation, deliveryRoot: this.managedRoot, capabilities: { origins: ['spec', 'initial', 'code', 'combined'], externalWatcher: true, verification: 'docker-node-test' }, configurationError: { code: 'sync_source_missing', message: '已注册输入工作树不存在' } }
    return this.settingsFromSnapshot(await captureInputSnapshot(this.root))
  }
  /** 仅授权当前已版本化配置；可选摘要防止用户阅读后配置已经被另一编辑者改变。 */
  async enable(expectedConfigDigest?: string): ReturnType<SyncApplication['readSettings']> {
    const mutex = sourceRegistrationLock(readRawSource(this.root).source.commonDir, this.root, this.runtime)
    try {
      const snapshot = await captureInputSnapshot(this.root, { committed: true }), { configDigest, settings } = readSyncSettings(snapshot)
      if (expectedConfigDigest && expectedConfigDigest !== configDigest) throw new SyncApplicationError('sync_configuration_changed', '启用请求的配置摘要已过期')
      const nodes = await this.frozenNodes(snapshot)
      const roots = this.selectRegisteredNodes(nodes, settings, snapshot)
      if (!roots.length) throw new SyncApplicationError('sync_scope_unregistered', '没有受授权源码/测试治理的节点；新需求请在 sync.nodeIds 明确登记意图节点')
      const previous = readEnabledRecord(this.enabledPath)
      const record: EnabledRecord = { source: snapshot.source, configDigest, enabledAtMs: Date.now(), registeredNodeIds: roots.map(node => node.id), ...(previous?.record.version === 2 ? { version: 2, continuity: previous.record.continuity } : { version: 1 }) }
      mutex.assertHeld(); writeEnabledRecord(this.enabledPath, record, previous?.digest ?? null)
    } finally { mutex.release() }
    const snapshot = await captureInputSnapshot(this.root, { committed: true })
    if (this.observerIdentity && this.observerIdentity.source.physicalFingerprint !== snapshot.source.physicalFingerprint) await this.stopService()
    if (syncServicesOnline && !this.observer) await this.startService()
    else if (this.observer) await this.observer.scanNow()
    return this.readSettings()
  }
  private requireEnabled(snapshot: InputSnapshot, operation?: SyncOperation): void {
    const record = this.enabled(snapshot), { configDigest } = readSyncSettings(snapshot)
    if (!record) throw new SyncApplicationError('sync_disabled', '请先启用 Spec 驱动同步')
    if (record.configDigest !== configDigest) throw new SyncApplicationError('sync_configuration_changed', '同步授权配置已变化，请重新启用')
    if (operation && readSyncSettings(operation.input).configDigest !== configDigest) throw new SyncApplicationError('sync_configuration_changed', '原操作的可信配置已变化，请为当前配置发起新请求')
  }
  async status(options: { nodeId?: string; limit?: number } = {}): Promise<{ settings: Awaited<ReturnType<SyncApplication['readSettings']>>; operations: SyncOperationDetail[]; observation: ReturnType<SyncApplication['observationStatus']>; sources: ReturnType<SyncApplication['registeredSources']> }> {
    if (!existsSync(this.root)) {
      const operations = await Promise.all(this.store.listOperations(this.repositoryId, { sourceRoot: this.root, limit: options.limit ?? 30 }).filter(operation => !options.nodeId || operation.scope.contractIds.includes(options.nodeId)).map(operation => this.detail(operation, this.latestSnapshot ?? operation.input)))
      return { settings: await this.readSettings(), operations, observation: this.observationStatus(), sources: this.registeredSources() }
    }
    const snapshot = await captureInputSnapshot(this.root)
    const node = options.nodeId ? (await this.frozenNodes(snapshot)).find(node => node.id === options.nodeId) : null
    const listed = this.store.listOperations(snapshot.source.repositoryId, { sourceRoot: this.root, limit: options.limit ?? 30 })
      .filter(operation => !options.nodeId || operation.scope.contractIds.includes(options.nodeId) || !!node && coveredPath(node.path, operation.scope.paths))
    const committed = listed.some(operation => operation.input.captureKind === 'commit') ? await captureInputSnapshot(this.root, { committed: true }) : null
    const operations = await Promise.all(listed.map(operation => this.detail(operation, snapshot, committed ?? undefined)))
    return { settings: this.settingsFromSnapshot(snapshot), operations, observation: this.observationStatus(), sources: this.registeredSources() }
  }
  registeredSources(): { source: WorktreeIdentity; configDigest: string; registeredNodeIds: string[]; exists: boolean; watchOnline: boolean; health: PersistentObserverHealth | null; control: PhysicalControl; latest: SyncObservation | null }[] {
    return enabledSources(this.runtime).filter(record => record.source.repositoryId === this.repositoryId).map(record => {
      const scope = this.physicalScope(record.source), health = this.store.readObserverHealth(scope)
      return { source: record.source, configDigest: record.configDigest, registeredNodeIds: record.registeredNodeIds ?? [], exists: existsSync(record.source.canonicalRoot), watchOnline: health?.status === 'watching' && observerProcessAlive(health), health, control: this.store.readPhysicalControl(scope), latest: this.store.readLatestObservation(record.source) }
    })
  }
  private async frozenNodes(snapshot: InputSnapshot): Promise<Awaited<ReturnType<typeof loadSpecs>>> {
    const files = new Map(verifySnapshot(snapshot).filter(entry => entry.mode !== '120000' && isSyncSpecPath(entry.path)).map(entry => [entry.path, readObject(snapshot.source.commonDir, entry.oid).toString('utf8')]))
    return loadSpecs(this.root, { tip: snapshot.headCommit, history: null, drift: null, snapshot: { tip: snapshot.headCommit, files } })
  }
  private selectRegisteredNodes(nodes: Awaited<ReturnType<typeof loadSpecs>>, settings: ReturnType<typeof readSyncSettings>['settings'], snapshot: InputSnapshot): Awaited<ReturnType<typeof loadSpecs>> {
    const entries = new Map(verifySnapshot(snapshot).map(entry => [entry.path, entry]))
    const authorized = [...settings.sourcePaths, ...settings.testPaths]
    const candidates = settings.nodeIds ? settings.nodeIds.map(id => {
      const node = nodes.find(node => node.id === id)
      if (!node) throw new SyncApplicationError('sync_node_unknown', `登记的意图节点不存在：${id}`, 404)
      return node
    }) : nodes.filter(node => {
      if (node.code.some(path => coveredPath(path.split('#')[0], authorized))) return true
      const entry = entries.get(node.path)
      if (!entry || node.contractSchema !== 'sync-v1') return false
      const contract = parseContract({ nodeId: node.id, path: node.path, source: readObject(snapshot.source.commonDir, entry.oid).toString('utf8') }).contract
      return contract?.items.some(item => item.kind === 'AC' && coveredPath(item.test.split('#')[0], authorized)) ?? false
    })
    return candidates.filter(node => !candidates.some(parent => parent.id !== node.id && node.path.startsWith(`${parent.path.slice(0, -'spec.md'.length)}`)))
  }
  private async requireNodeAuthorized(snapshot: InputSnapshot, nodeId: string): Promise<void> {
    const { settings } = readSyncSettings(snapshot)
    if (!settings.nodeIds || settings.nodeIds.includes(nodeId)) return
    const nodes = await this.frozenNodes(snapshot), node = nodes.find(node => node.id === nodeId)
    if (!node) throw new SyncApplicationError('sync_node_unknown', `不存在 Spec 节点 ${nodeId}`, 404)
    const roots = this.selectRegisteredNodes(nodes, settings, snapshot)
    if (!roots.some(root => root.id === node.id || node.path.startsWith(root.path.slice(0, -'spec.md'.length)))) throw new SyncApplicationError('sync_scope_unauthorized', `节点 ${nodeId} 未在 sync.nodeIds 授权作用域内`)
  }
  private physicalScope(source: WorktreeIdentity): PhysicalScope {
    return { repositoryId: source.repositoryId, canonicalRoot: source.canonicalRoot, physicalFingerprint: source.physicalFingerprint }
  }
  observationStatus(): { health: SyncObserverHealth; persistedHealth: PersistentObserverHealth | null; control: PhysicalControl; latestSnapshot: InputSnapshot | null; latest: SyncObservation | null; latestDifference: unknown; registeredNodes: string[]; coverage: SyncScopeCoverage } {
    const source = this.latestSnapshot?.source ?? this.sourceAtCreation, scope = this.physicalScope(source)
    const persistedHealth = this.store.readObserverHealth(scope), latest = this.latestObservation ?? this.store.readLatestObservation(source)
    const alive = observerProcessAlive(persistedHealth)
    const watchOnline = alive && persistedHealth?.status === 'watching'
    const health = this.observer ? { ...this.observerHealth, watchOnline } : { ...this.observerHealth, watchOnline, status: watchOnline ? 'watching' as const : 'offline' as const }
    let latestDifference: unknown = null
    if (latest) {
      try { latestDifference = JSON.parse(readEvidence(latest.input.source.commonDir, { sha256: latest.latestDifferenceDigest }).toString('utf8')) as unknown }
      catch (error) { latestDifference = { availability: 'unavailable', reference: { sha256: latest.latestDifferenceDigest }, failure: { code: 'sync_observation_evidence_unavailable', message: error instanceof Error ? error.message : String(error) } } }
    }
    return { health, persistedHealth, control: this.store.readPhysicalControl(scope), latestSnapshot: this.latestSnapshot ?? latest?.input ?? null, latest, latestDifference, registeredNodes: [...this.registeredNodes].sort(), coverage: this.scopeCoverage }
  }
  private ownsObservation(): boolean {
    return !!this.observerIdentity && this.store.readObserverHealth(this.physicalScope(this.observerIdentity.source))?.instanceId === this.observerIdentity.instanceId
  }
  private automaticSourceAdoption(snapshot: InputSnapshot): SyncOperation['automaticSourceAdoption'] {
    const branch = frozenSyncCanonicalBranch(snapshot)
    return snapshot.source.branch === branch && branch === `refs/heads/${readConfig(this.root).mainBranch?.trim() || 'main'}` ? 'canonical-source-v1' : undefined
  }
  private async adoptReadySource(snapshot: InputSnapshot): Promise<InputSnapshot> {
    if (this.stopped || !this.ownsObservation() || !this.automaticSourceAdoption(snapshot) || this.store.readPhysicalControl(this.physicalScope(snapshot.source)).control !== 'run') return snapshot
    const operation = this.store.listAutomaticAdoptionCandidates(snapshot.source, snapshot.headCommit)[0]
    if (!operation) return snapshot
    try {
      await this.adoptSource(operation.id, snapshot.headCommit)
    } catch (error) {
      if (!(error instanceof SyncApplicationError) || !['sync_adoption_source_dirty', 'sync_source_paused', 'sync_resources_unsettled', 'sync_adoption_busy', 'sync_automatic_adoption_changed', 'sync_source_changed'].includes(error.code)) throw error
      return snapshot
    }
    const adopted = await captureInputSnapshot(this.root, { committed: true })
    if (adopted.headCommit !== snapshot.headCommit) void this.observer?.scanNow()
    return adopted
  }
  private recordObserverHealth(health: SyncObserverHealth): void {
    this.observerHealth = health
    if (!this.observerIdentity) return
    if (!this.ownsObservation()) {
      this.observerHealth = { ...health, status: 'offline', watchOnline: false, reason: { code: 'sync_observer_replaced', message: '观察职责已由新服务实例接管' } }
      return
    }
    const { instanceId, source, startedAtMs } = this.observerIdentity
    this.store.recordObserverHealth({ scope: this.physicalScope(source), instanceId, processId: process.pid, startedAtMs, updatedAtMs: Date.now(), status: health.status === 'offline' ? 'stopped' : health.status === 'watching' || health.status === 'starting' ? health.status : 'degraded', ...(health.reason ? { failure: { ...health.reason, kind: 'environment', evidenceRefs: [] } } : {}) }, instanceId)
  }
  /** 正式后端生命周期持有观察，无浏览器和 HTTP 请求时仍扫描已启用来源。 */
  async startService(options: { compensationMs?: number; debounceMs?: number } = {}): Promise<void> {
    if (this.observer || !existsSync(this.enabledPath)) return
    this.stopped = false
    const source = existsSync(this.root) ? identifyWorktree(this.root) : this.sourceAtCreation, scope = this.physicalScope(source), token = processStartToken(process.pid)
    if (!token) throw new SyncApplicationError('sync_service_identity_unknown', '无法确认同步服务的真实进程身份')
    const current = this.store.readObserverHealth(scope)
    const identity = { instanceId: `${token}|${randomUUID()}`, source, startedAtMs: Date.now() }
    this.store.recordObserverHealth({ scope, instanceId: identity.instanceId, processId: process.pid, startedAtMs: identity.startedAtMs, updatedAtMs: identity.startedAtMs, status: 'starting' }, current?.instanceId ?? null)
    this.observerIdentity = identity
    this.observer = new SyncInputObserver({ root: this.root, gitDir: source.gitDir, commonDir: source.commonDir, ...options,
      scan: () => this.scanObservedInput(), health: health => this.recordObserverHealth(health),
    })
    await this.observer.start()
    if ((await this.readSettings()).enabled) this.startNextDispatch()
  }
  async stopService(): Promise<void> {
    this.stopped = true
    const observer = this.observer; this.observer = null
    for (const flight of this.running.values()) flight.controller.abort()
    await observer?.stop()
    this.observerIdentity = null
    await Promise.all([...this.running.values()].map(flight => flight.finished))
  }
  /** 版本回退前持久暂停物理来源，停止执行者并保留所有未结算恢复记录。 */
  async stopWriter(): Promise<{ stopped: true; control: PhysicalControl; operations: SyncOperationDetail[] }> {
    const source = existsSync(this.root) ? identifyWorktree(this.root) : this.sourceAtCreation, scope = this.physicalScope(source), control = this.store.readPhysicalControl(scope)
    this.store.requestPhysicalControl(scope, 'pause', control.revision)
    const owners = [...new Set([this, ...applicationOwners.values()])].filter(owner => owner.root === this.root && owner.repositoryId === this.repositoryId && owner.options.protocol.databasePath === this.options.protocol.databasePath)
    await Promise.all(owners.map(owner => owner.stopService()))
    const ids = new Set([...this.store.listRecoverable().filter(item => item.operation.input.source.canonicalRoot === this.root && item.operation.input.source.repositoryId === this.repositoryId).map(item => item.operation.id), ...this.store.listRecoverableResources().filter(item => item.operation.input.source.canonicalRoot === this.root && item.operation.input.source.repositoryId === this.repositoryId).map(item => item.operation.id)])
    const operations = await Promise.all([...ids].map(id => this.readOperation(id)))
    return { stopped: true, control: this.store.readPhysicalControl(scope), operations }
  }
  /** 暂停属于物理输入门禁；取消仍只控制指定操作。恢复先补偿最新输入。 */
  async automaticControl(action: 'pause' | 'resume'): Promise<ReturnType<SyncApplication['observationStatus']>> {
    if (action !== 'pause' && action !== 'resume') throw new SyncApplicationError('sync_control_invalid', '自动控制仅接受 pause 或 resume', 400)
    const source = identifyWorktree(this.root), scope = this.physicalScope(source), current = this.store.readPhysicalControl(scope)
    if (action === 'pause') {
      this.store.requestPhysicalControl(scope, 'pause', current.revision)
      for (const flight of this.running.values()) flight.controller.abort()
    } else {
      if (this.stopped) await this.startService()
      await this.observer?.scanNow()
      await Promise.all([...this.running.values()].map(flight => flight.finished))
      await this.observer?.scanNow()
      this.requireEnabled(await captureInputSnapshot(this.root, { committed: true }))
      this.store.requestPhysicalControl(scope, 'run', current.revision)
      await this.observer?.scanNow()
      this.startNextDispatch()
    }
    return this.observationStatus()
  }
  private async scanObservedInput(): Promise<void> {
    if (!this.ownsObservation()) return
    const registered = JSON.parse(readFileSync(this.enabledPath, 'utf8')) as EnabledRecord
    if (readPhysicalFingerprint(this.root, registered.source.gitDir, registered.source.commonDir) !== registered.source.physicalFingerprint) throw new SyncApplicationError('sync_source_changed', '输入工作树被删除重建或仓库身份变化，请明确重新启用')
    const captured = await captureInputSnapshot(this.root, { committed: true })
    this.latestSnapshot = captured
    this.latestObservation = this.store.readLatestObservation(captured.source)
    if (!existsSync(this.enabledPath)) return
    this.requireEnabled(captured)
    const snapshot = await this.adoptReadySource(captured)
    if (snapshot !== captured) {
      this.latestSnapshot = snapshot
      this.latestObservation = this.store.readLatestObservation(snapshot.source)
      this.requireEnabled(snapshot)
    }
    const { settings } = readSyncSettings(snapshot), nodes = await this.frozenNodes(snapshot)
    const record = this.enabled(snapshot)!
    const currentRoots = settings.nodeIds ? nodes.filter(node => settings.nodeIds!.includes(node.id)) : this.selectRegisteredNodes(nodes, settings, snapshot)
    const rootIds = settings.nodeIds ?? record.registeredNodeIds ?? currentRoots.map(node => node.id)
    const roots = nodes.filter(node => rootIds.includes(node.id))
    const included = nodes.filter(node => roots.some(root => root.id === node.id || node.path.startsWith(root.path.slice(0, -'spec.md'.length))))
    this.scopeCoverage = { includedNodeIds: included.map(node => node.id), missingNodeIds: rootIds.filter(id => !nodes.some(node => node.id === id)), contextNodeIds: nodes.filter(node => !included.some(member => member.id === node.id) && roots.some(root => root.path.startsWith(node.path.slice(0, -'spec.md'.length)))).map(node => node.id), excludedNodeIds: nodes.filter(node => !included.some(member => member.id === node.id)).map(node => node.id), totalNodeCount: nodes.length }
    this.registeredNodes.clear()
    for (const rootId of rootIds) this.registeredNodes.add(rootId)
    for (const nodeId of this.registeredNodes) await this.observeNode(snapshot, nodeId)
  }
  private async freezeNodePlan(snapshot: InputSnapshot, nodeId: string, reuseObserved = false, direction: 'spec_to_code' | 'code_to_spec' | 'combined' = 'spec_to_code', commitTrigger?: { before: InputSnapshot | null; paths: readonly string[] }): Promise<{ plan: SyncCoordinatorPlan; selection: FrozenBaselineSelection }> {
    const resourcesInStore = this.store.listBaselineResources(snapshot.source)
    let heads = this.store.readBaselineSelection(snapshot.source, resourcesInStore)
    if ('failure' in heads && heads.failure.code === 'SYNC_BASELINE_LEGACY_UNKNOWN') {
      const known = resourcesInStore.filter(resource => 'selection' in this.store.readBaselineSelection(snapshot.source, [resource]))
      heads = this.store.readBaselineSelection(snapshot.source, known)
    }
    if ('failure' in heads) throw Object.assign(new SyncApplicationError(heads.failure.code, heads.failure.message), { syncFailure: heads.failure })
    const headsDigest = contentHash(JSON.stringify({ resources: resourcesInStore, selection: heads.selection.digest }))
    const cacheKey = `${nodeId}:${direction}:${commitTrigger ? contentHash(JSON.stringify({ before: commitTrigger.before?.id ?? null, paths: commitTrigger.paths })) : ''}`, cached = reuseObserved ? this.observedPlans.get(cacheKey) : null
    if (cached?.inputId === snapshot.id && cached.headsDigest === headsDigest && cached.direction === direction) return { plan: structuredClone(cached.plan), selection: cached.selection }
    const discoverySelection = heads.selection, planningOptions = { discoverySelection, direction, ...(commitTrigger ? { commitTrigger } : {}) }
    const frozen = await withReadonlySnapshotQuery(async () => {
      const planner = createSyncApplicationPlanner(snapshot)
      const provisional = await planner.build(nodeId, discoverySelection, planningOptions)
      const resources = await planner.resources(provisional, discoverySelection)
      const selected = this.store.readBaselineSelection(snapshot.source, resources)
      if ('failure' in selected) throw Object.assign(new SyncApplicationError(selected.failure.code, selected.failure.message), { syncFailure: selected.failure })
      const selectedPlan = await planner.build(nodeId, selected.selection, planningOptions)
      const exact = this.store.readBaselineSelection(snapshot.source, await planner.resources(selectedPlan, selected.selection))
      if ('failure' in exact) throw Object.assign(new SyncApplicationError(exact.failure.code, exact.failure.message), { syncFailure: exact.failure })
      const plan = await planner.build(nodeId, exact.selection, planningOptions)
      plan.agentWorkflow = 'native-worktree-v1'
      const historicalCoverage = await freezeHistoricalCoverage(this.store, snapshot, plan.executionScope, discoverySelection)
      if (historicalCoverage) plan.historicalCoverage = historicalCoverage
      return { plan, selection: exact.selection }
    })
    if (reuseObserved) this.observedPlans.set(cacheKey, { direction, inputId: snapshot.id, headsDigest, plan: structuredClone(frozen.plan), selection: frozen.selection })
    return frozen
  }
  private observationChanges(snapshot: InputSnapshot, plan: SyncCoordinatorPlan, selection: FrozenBaselineSelection, evidence: SelectedCompositionEvidence): { changed: boolean; specChanged: boolean; codeChanged: boolean; readonlyContext: { path: string; oid: string | null; mode: string | null }[] } {
    const scope = plan.executionScope!
    const owns = (binding: FrozenBaselineSelection['bindings'][number]): boolean => binding.resource.kind === 'path' ? coveredPath(binding.resource.path, scope.paths) : binding.resource.kind === 'contract' ? scope.contractIds.includes(binding.resource.id) : scope.flowIds.includes(binding.resource.id)
    const actualSource = new Map(readTree(snapshot.source.commonDir, snapshot.immutableTree).map(entry => [entry.path, entry]))
    const intentPairs = new Map(selection.bindings.flatMap(binding => 'intentPair' in binding && binding.intentPair ? [[binding.intentPair.id, binding.intentPair] as const] : []))
    const intentSources = new Map<string, ReturnType<typeof readTree>>()
    const consumedPath = (path: SelectedCompositionEvidence['paths'][number]): boolean => {
      const artifacts = evidence.artifacts.filter(artifact => artifact.path === path.path)
      const intents = evidence.intents.filter(intent => intent.before?.path === path.path || intent.source?.path === path.path || artifacts.some(artifact => artifact.resource.kind === intent.resource.kind && artifact.resource.id === intent.resource.id))
      if (!intents.length || intents.some(intent => intent.changed || !intent.pairId) || artifacts.some(artifact => artifact.changed || !artifact.pairId)) return false
      const current = actualSource.get(path.path)
      return intents.every(intent => {
        const pair = intentPairs.get(intent.pairId!)!
        let entries = intentSources.get(pair.id)
        if (!entries) { entries = readTree(snapshot.source.commonDir, pair.sourceInput.immutableTree); intentSources.set(pair.id, entries) }
        const before = entries.find(entry => entry.path === path.path)
        return before?.oid === current?.oid && before?.mode === current?.mode
      })
    }
    const changedPaths = evidence.paths.filter(path => coveredPath(path.path, scope.paths) && (path.base?.oid !== path.source?.oid || path.base?.mode !== path.source?.mode) && !consumedPath(path))
    const residualPaths = evidence.residualPaths.filter(path => coveredPath(path, scope.paths))
    const intentChanged = evidence.intents.some(intent => (intent.resource.kind === 'contract' ? scope.contractIds : scope.flowIds).includes(intent.resource.id) && intent.changed)
    const readonlyContext = evidence.paths.filter(path => !coveredPath(path.path, scope.paths)).map(path => ({ path: path.path, oid: path.source?.oid ?? null, mode: path.source?.mode ?? null }))
    const pairs = new Map(selection.bindings.filter(owns).flatMap(binding => { const pair = 'bytePair' in binding ? binding.bytePair : binding.intentPair; return pair ? [[pair.id, pair] as const] : [] }))
    const contextChanged = [...pairs.values()].some(pair => {
      const canonical = composeAuthoredInput(pair.sourceInput).composed!
      const prior = new Map(readTree(snapshot.source.commonDir, canonical.tree).map(entry => [entry.path, entry]))
      return readonlyContext.some(entry => entry.oid !== (prior.get(entry.path)?.oid ?? null) || entry.mode !== (prior.get(entry.path)?.mode ?? null))
    })
    return { changed: changedPaths.length > 0 || residualPaths.length > 0 || intentChanged || contextChanged, specChanged: intentChanged || changedPaths.some(path => path.path.startsWith('.spec/')), codeChanged: contextChanged || changedPaths.some(path => !path.path.startsWith('.spec/')) || residualPaths.some(path => !path.startsWith('.spec/')), readonlyContext }
  }
  private committedTrigger(snapshot: InputSnapshot, nodeId: string, plan: SyncCoordinatorPlan): { origin: SyncOperation['origin'] | null; commitTrigger: { before: InputSnapshot | null; paths: string[] } } {
    const consumed = this.store.listCommittedObservationFrontiers(snapshot.source).find(observation => {
      const difference = JSON.parse(readEvidence(snapshot.source.commonDir, { sha256: observation.latestDifferenceDigest }).toString('utf8')) as { nodeId: string; consumption?: string }
      if (difference.nodeId !== nodeId) return false
      return !!observation.operationId && ['admitted', 'coalesced', 'duplicate'].includes(observation.outcome) || difference.consumption === 'baseline' && !!observation.baseline && observation.baseline.resourceCount > observation.baseline.missingResources.length
    })
    const accepted = this.store.findOperationByIngressKey(`observation:${snapshot.source.repositoryId}:${snapshot.id}:${nodeId}`)
    const before = consumed?.input ?? null
    const paths = before ? objectGit(snapshot.source.commonDir, ['diff', '--name-only', '-z', '--no-renames', before.immutableTree, snapshot.immutableTree]).toString('utf8').split('\0').filter(Boolean) : verifySnapshot(snapshot).map(entry => entry.path)
    const priorPaths = consumed?.baseline?.pathResources ?? []
    const relevant = paths.filter(path => coveredPath(path, [...plan.executionScope!.paths, ...plan.readPaths, ...priorPaths]))
    const spec = relevant.some(isSyncSpecPath), code = relevant.some(path => !path.startsWith('.spec/'))
    const origin = accepted?.origin ?? (!before ? 'initial' : spec && code ? 'combined' : code ? 'code' : spec ? 'spec' : null)
    return { origin, commitTrigger: { before, paths } }
  }
  private async consumedAdoptedPublication(snapshot: InputSnapshot, before: InputSnapshot, selection: FrozenBaselineSelection): Promise<boolean> {
    const pairs = new Map(selection.bindings.flatMap(binding => { const pair = 'bytePair' in binding ? binding.bytePair : binding.intentPair; return pair ? [[pair.receiptId, pair] as const] : [] }))
    for (const pair of pairs.values()) {
      if (pair.verifiedDelivery.headCommit !== snapshot.headCommit || pair.verifiedDelivery.immutableTree !== snapshot.immutableTree || !pair.receiptId.startsWith('receipt-')) continue
      const journal = this.store.readJournal(pair.receiptId.slice('receipt-'.length)), operation = this.store.readOperation(journal.operationId)
      const journals = this.store.listJournals(operation.id), last = journals.at(-1)
      if (last?.receipt?.id !== pair.receiptId || last.attemptId !== operation.currentAttemptId || pair.sourceInput.id !== operation.input.id || pair.verifiedDelivery.id !== last.receipt.deliverySnapshot.id || JSON.stringify(pair.coveredScope) !== JSON.stringify(journal.plan.coveredScope) || !['workspace_synced', 'awaiting_landing', 'canonical_synced'].includes(operation.phase)) continue
      this.assertSource(operation); this.requireEnabled(snapshot, operation); assertSourceAdoptionComplete(operation)
      const plan = this.operationPlan(operation)
      await this.requireNodeAuthorized(snapshot, plan.intentNodeId)
      const receipts = journals.map(item => settledReceipt(this.store, operation, item)), latest = receipts.at(-1)!
      const covered = { paths: journals.flatMap(item => item.plan.coveredScope.paths), contractIds: journals.flatMap(item => item.plan.coveredScope.contractIds), flowIds: journals.flatMap(item => item.plan.coveredScope.flowIds) }
      if (!sourceAdoptionScopeCovers(covered, operation.scope) || latest.receipt.actualCommit !== snapshot.headCommit || latest.receipt.actualTree !== snapshot.immutableTree || !readSyncLandingStatus(operation, snapshot, journals, { canonicalBranch: `refs/heads/${readConfig(this.root).mainBranch?.trim() || 'main'}`, readPaths: plan.readPaths }).sourceSynced) continue
      const commonDir = snapshot.source.commonDir, parentTree = objectGit(commonDir, ['rev-parse', `${latest.intent.parent}^{tree}`]).toString().trim()
      const parent = readTree(commonDir, parentTree).find(entry => entry.path === '.spec/spexcode.json')
      const input = readSyncSettings(operation.input), current = readSyncSettings(snapshot)
      const modes = [verifySnapshot(operation.input), verifySnapshot(snapshot)].map(entries => entries.find(entry => entry.path === '.spec/spexcode.json')!.mode)
      if (!parent || parent.mode === '120000' || modes.some(mode => mode !== parent.mode) || parent.digest !== input.configDigest || current.configDigest !== input.configDigest) continue
      if (before.id === snapshot.id) return true
      const paths = objectGit(commonDir, ['diff', '--name-only', '-z', '--no-renames', before.immutableTree, parentTree]).toString('utf8').split('\0').filter(Boolean)
      if (paths.some(path => path !== '.spec/spexcode.json')) continue
      const prior = verifySnapshot(before).find(entry => entry.path === '.spec/spexcode.json')
      if (!prior || prior.mode !== parent.mode) continue
      readSyncSettings(before)
      return true
    }
    return false
  }
  private async observeNode(snapshot: InputSnapshot, nodeId: string): Promise<void> {
    const { settings, configDigest } = readSyncSettings(snapshot)
    const configRef = writeEvidence(snapshot.source.commonDir, { version: 'sync-observed-configuration-v1', configDigest, settings })
    const control = this.store.readPhysicalControl(this.physicalScope(snapshot.source))
    let selection: FrozenBaselineSelection | null = null
    try {
      let frozen = await this.freezeNodePlan(snapshot, nodeId, true)
      const trigger = snapshot.captureKind === 'commit' ? this.committedTrigger(snapshot, nodeId, frozen.plan) : null
      const origin = trigger?.origin ?? null
      const hasImplementation = verifySnapshot(snapshot).some(entry => entry.mode !== '120000' && coveredPath(entry.path, settings.sourcePaths) && coveredPath(entry.path, frozen.plan.readPaths))
      const direction = origin === 'combined' ? 'combined' : origin === 'code' || origin === 'initial' && hasImplementation ? 'code_to_spec' : 'spec_to_code'
      if (trigger || direction !== 'spec_to_code') frozen = await this.freezeNodePlan(snapshot, nodeId, true, direction, trigger?.commitTrigger)
      const committedIngress = trigger ? `observation:${snapshot.source.repositoryId}:${snapshot.id}:${nodeId}` : null
      const admittedCommit = committedIngress && this.store.findOperationByIngressKey(committedIngress)
      const initial = origin && !admittedCommit && control.control === 'run'
        ? await this.freezeNodePlan(snapshot, nodeId, true, this.initialDirection(snapshot, settings.sourcePaths)) : null
      const initialBasis = initial ? { policyDigest: syncPlanDigest(initial.plan), selectionDigest: initial.selection.digest } : undefined
      const explicit = initialBasis && this.store.findExplicitCommittedInitial(snapshot, initialBasis.policyDigest, initialBasis.selectionDigest)
      if (explicit && initial) frozen = initial
      const plan = frozen.plan
      selection = frozen.selection
      const differenceKey = `${snapshot.id}:${selection.digest}:${syncPlanDigest(plan)}`
      let cachedDifference = this.observedDifferences.get(nodeId)
      if (cachedDifference?.key !== differenceKey) {
        const composed = composeAuthoredInput(snapshot, selection, { retainConflicts: true, executionPaths: plan.executionScope!.paths, contextPaths: plan.readPaths }).composed!
        const evidence = readCompositionEvidence(snapshot, composed, selection)
        const changes = this.observationChanges(snapshot, plan, selection, evidence)
        const consumedPublication = changes.changed && trigger?.commitTrigger.before && !evidence.intents.some(intent => intent.changed) && !evidence.residualPaths.length && !evidence.conflicts.length && await this.consumedAdoptedPublication(snapshot, trigger.commitTrigger.before, selection)
        const { specChanged, codeChanged, readonlyContext } = changes, changed = changes.changed && !consumedPublication
        const difference = { nodeId, ...(!changed && selection.bindings.some(binding => 'bytePair' in binding ? binding.bytePair : binding.intentPair) ? { consumption: 'baseline' } : {}), readonlyContext, selection: selection.digest, configDigest, policyDigest: syncPlanDigest(plan), paths: evidence.paths.map(path => ({ path: path.path, base: path.base?.oid ?? null, baseMode: path.base?.mode ?? null, source: path.source?.oid ?? null, sourceMode: path.source?.mode ?? null })), intents: evidence.intents.map(intent => ({ resource: intent.resource, changed: intent.changed, before: intent.before?.semanticDigest ?? null, source: intent.source?.semanticDigest ?? null })), residualPaths: evidence.residualPaths, conflicts: evidence.conflicts }
        cachedDifference = { key: differenceKey, changed, specChanged, codeChanged, latestDifferenceDigest: writeEvidence(snapshot.source.commonDir, difference).sha256 }
        this.observedDifferences.set(nodeId, cachedDifference)
      }
      const { changed, specChanged, codeChanged, latestDifferenceDigest } = cachedDifference
      const observation = { input: snapshot, configRef, selection, latestDifferenceDigest }
      const previouslyAdmitted = changed && this.store.hasAdmittedObservation(snapshot.source, configRef, latestDifferenceDigest)
      const ingressKey = committedIngress ?? `observation:${snapshot.source.repositoryId}:${snapshot.id}:${nodeId}:${latestDifferenceDigest}`
      const observedOrigin = explicit?.origin ?? (committedIngress ? origin : !selection.bindings.some(binding => ('bytePair' in binding ? binding.bytePair : binding.intentPair)) ? 'initial' : specChanged && codeChanged ? 'combined' : codeChanged ? 'code' : 'spec')
      if ((!explicit && !changed) || !observedOrigin || control.control === 'pause' || previouslyAdmitted || (committedIngress ? admittedCommit : this.store.findOperationByIngressKey(ingressKey))) {
        this.latestObservation = this.store.recordObservation(observation, { controlRevision: control.revision, selectionDigest: selection.digest }); return
      }
      const model = explicit ? syncModel(explicit) : await this.resolveDefaultModel(settings, Boolean(plan.agentWorkflow))
      const admission = await prepareSyncAdmission(snapshot, plan, { ingressKey, rootCauseId: ingressKey, origin: observedOrigin, ...syncModelBinding(model), budget: settings.budget, managedRoot: this.managedRoot, baselineSelection: selection, automaticSourceAdoption: this.automaticSourceAdoption(snapshot) })
      if (!this.ownsObservation()) return
      if (!explicit) this.prepareTools(ingressKey, this.store.findOperationByIngressKey(ingressKey), model, plan.agentWorkflow)
      const result = this.store.observeAndAdmit(observation, admission, { controlRevision: control.revision, selectionDigest: selection.digest, ...(initialBasis ? { explicitInitial: { ...initialBasis, operationId: explicit?.id } } : {}) })
      this.latestObservation = result.observation
      if (result.outcome !== 'blocked') this.start(result.operation.id)
    } catch (error) {
      const failure = (error as { syncFailure?: NonNullable<SyncObservation['failure']> }).syncFailure ?? { code: error instanceof SyncApplicationError || error instanceof SyncStoreError ? error.code : 'sync_observation_planning_failed', message: error instanceof Error ? error.message : String(error), kind: 'unsupported' as const, evidenceRefs: [] }
      this.latestObservation = this.store.recordObservation({ input: snapshot, configRef, selection, latestDifferenceDigest: writeEvidence(snapshot.source.commonDir, { nodeId, configDigest, selection: selection?.digest ?? null, failure, content: snapshot.contentDigest }).sha256, failure }, { controlRevision: control.revision, selectionDigest: selection?.digest ?? null })
    }
  }
  private initialDirection(snapshot: InputSnapshot, sourcePaths: readonly string[]): 'code_to_spec' | 'spec_to_code' {
    return verifySnapshot(snapshot).some(entry => entry.mode !== '120000' && coveredPath(entry.path, sourcePaths)) ? 'code_to_spec' : 'spec_to_code'
  }
  private resolveDefaultModel(settings: { model?: string }, nativeWorkflow: boolean): Promise<string> {
    const testRunner = this.options.runner !== undefined
    return resolveSyncModel(configuredSyncModel(settings, nativeWorkflow, testRunner), nativeWorkflow, { testRunner })
  }
  private async retryEligibility(operation: SyncOperation, snapshot: InputSnapshot, currentness?: boolean): Promise<SyncOperationDetail['retryEligibility']> {
    const eligibility = this.store.readRetryEligibility(operation.id)
    if (!eligibility.eligible) return eligibility
    if (!['spec', 'initial', 'code', 'combined', 'decision'].includes(operation.origin)) return { eligible: false, reason: { code: 'sync_origin_unsupported', message: '当前入口接受 Spec 输入，原操作来源不能在此重试' } }
    try {
      this.requireEnabled(snapshot, operation)
      if (!(currentness ?? await isSyncInputCurrent(operation, snapshot, this.operationPlan(operation), this.store.readBusinessBaselineSelection(operation.id)))) return { eligible: false, reason: { code: 'sync_retry_stale', message: '原输入已变化，请为当前 Spec 发起新操作' } }
    }
    catch (error) { return { eligible: false, reason: { code: error instanceof SyncApplicationError ? error.code : 'sync_retry_plan_unavailable', message: error instanceof Error ? error.message : String(error) } } }
    return eligibility
  }
  private async detail(operation: SyncOperation, snapshot: InputSnapshot, committedSnapshot?: InputSnapshot): Promise<SyncOperationDetail> {
    const currentSnapshot = operation.input.captureKind === 'commit' && snapshot.captureKind !== 'commit' && existsSync(this.root) ? committedSnapshot ?? await captureInputSnapshot(this.root, { committed: true }) : snapshot
    const sourceSnapshot = snapshot.captureKind === 'commit' && existsSync(this.root) ? await captureInputSnapshot(this.root) : snapshot
    let executionAvailability: SyncOperationDetail['executionAvailability']
    let execution: ExecutionInputs | undefined
    try { execution = await this.executionInputsAsync(operation); executionAvailability = { status: 'ready' } }
    catch (error) { executionAvailability = { status: 'recovery_required', failure: { code: 'sync_execution_metadata_unavailable', message: error instanceof Error ? error.message : String(error) } } }
    const attempt = operation.currentAttemptId ? this.store.readAttempt(operation.currentAttemptId) : null
    let unexecutedContractIds: string[] | undefined
    if (operation.recordUnverifiedCoverage && attempt?.verification?.passed) {
      const verification = attempt.verification
      try {
        const result = JSON.parse(readEvidence(operation.input.source.commonDir, verification.resultBlob).toString('utf8')) as VerificationResultBlob
        const keys = ['inputId', 'candidateDigest', 'policyDigest', 'readSetDigest', 'baselineSelectionDigest', 'environmentDigest', 'contextDigest'] as const
        if (attempt.operationId !== operation.id || attempt.candidate?.sourceInputId !== operation.input.id || attempt.candidate?.digest !== verification.candidateDigest ||
          verification.inputId !== operation.input.id || verification.policyDigest !== operation.policyDigest || verification.readSetDigest !== operation.readSetDigest ||
          verification.baselineSelectionDigest !== operation.baselineSelection?.digest || result.schemaVersion !== 1 || keys.some(key => result[key] !== verification[key]) ||
          JSON.stringify(result.coveredScope) !== JSON.stringify(verification.coveredScope) || !Array.isArray(result.unexecutedContractIds)) {
          throw new SyncApplicationError('sync_verification_evidence_invalid', '未执行验收覆盖与当前候选及正式验证绑定不一致')
        }
        unexecutedContractIds = result.unexecutedContractIds
      } catch (error) { executionAvailability = { status: 'recovery_required', failure: { code: 'sync_verification_evidence_invalid', message: error instanceof Error ? error.message : String(error) } } }
    }
    const journals = this.store.listJournals(operation.id), resources = this.store.listRecoverableResources().filter(item => item.operation.id === operation.id).map(item => item.resource)
    const stopped = operation.control !== 'run' || completed.has(operation.phase) || ['paused', 'failed', 'budget_exhausted', 'needs_input', 'conflicted', 'recovery_required'].includes(operation.phase)
    if (executionAvailability.status === 'ready' && stopped && (resources.length || journals.some(journal => journal.status !== 'settled'))) executionAvailability = { status: 'recovery_required', failure: { code: 'sync_resources_unsettled', message: '操作仍有未结算资源或交付日志，请先恢复清理再重试' } }
    const available = existsSync(this.root) && executionAvailability.status === 'ready'
    const plan = available ? this.operationPlan(operation) : null
    let landing = { sourceSynced: false, canonicalSynced: false, phase: operation.phase }
    try { if (available) landing = readSyncLandingStatus(operation, sourceSnapshot, journals, { canonicalBranch: `refs/heads/${readConfig(this.root).mainBranch?.trim() || 'main'}`, readPaths: plan!.readPaths }) }
    catch (error) { executionAvailability = { status: 'recovery_required', failure: { code: 'sync_delivery_evidence_invalid', message: error instanceof Error ? error.message : String(error) } } }
    const currentness = available && !landing.sourceSynced ? await isSyncInputCurrent(operation, currentSnapshot, plan!, this.store.readBusinessBaselineSelection(operation.id)) : undefined
    const current = available && (landing.sourceSynced || currentness)
    return { operation: landing.phase === operation.phase ? operation : { ...operation, phase: landing.phase }, physicalControl: this.store.readPhysicalControl(this.physicalScope(operation.input.source)), decisionContext: existsSync(operation.input.source.commonDir) ? this.decisionContext(operation) : null, attempt, ...(unexecutedContractIds ? { unexecutedContractIds } : {}), journals, resources, stale: !current, sourceSynced: landing.sourceSynced, canonicalSynced: landing.canonicalSynced, adoptionEligibility: await this.adoptionEligibility(operation, sourceSnapshot, execution), revertEligibility: await this.revertEligibility(operation, sourceSnapshot, journals, resources), retryEligibility: await this.retryEligibility(operation, currentSnapshot, currentness), decisionEligibility: this.store.readDecisionEligibility(operation.id), executionAvailability }
  }
  private async adoptionPlan(operation: SyncOperation, snapshot: InputSnapshot, execution: ExecutionInputs, refresh?: () => Promise<InputSnapshot>): Promise<SourceAdoptionPlan> {
    try {
      assertSourceAdoptionComplete(operation)
      this.assertSource(operation)
      this.requireEnabled(snapshot, operation)
      const { plan, tools } = execution
      await this.requireNodeAuthorized(snapshot, plan.intentNodeId)
      if (refresh) {
        const current = await refresh()
        if (current.id !== snapshot.id) throw new SyncApplicationError('sync_source_changed', '采纳授权检查期间原来源内容、index 或 HEAD 已变化')
        snapshot = current
        const latest = this.store.readOperation(operation.id)
        if (latest.revision !== operation.revision) throw new SyncApplicationError('sync_source_changed', '采纳检查期间原交付已变化')
        this.requireEnabled(snapshot, latest)
      }
      return prepareSourceAdoption(this.store, operation, snapshot, { tools, canonicalBranch: `refs/heads/${readConfig(this.root).mainBranch?.trim() || 'main'}`, readPaths: plan.readPaths })
    } catch (error) {
      if (error instanceof SyncApplicationError) throw error
      throw new SyncApplicationError('sync_adoption_evidence_invalid', error instanceof Error ? error.message : String(error))
    }
  }
  private async adoptionEligibility(operation: SyncOperation, snapshot: InputSnapshot, checkedInputs?: ExecutionInputs): Promise<SyncAdoptEligibility> {
    try {
      assertSourceAdoptionComplete(operation)
      await this.adoptionPlan(operation, snapshot, checkedInputs ?? await this.executionInputsAsync(operation))
      return { eligible: true }
    }
    catch (error) { return { eligible: false, reason: { code: error instanceof SyncApplicationError ? error.code : 'sync_adoption_evidence_invalid', message: error instanceof Error ? error.message : String(error) } } }
  }
  /** 只采纳完整已验证提交；资格与详情共用，来源发布锁内再次核实真实 Git 状态。 */
  async adopt(operationId: string): Promise<SyncOperationDetail> {
    await this.adoptSource(operationId)
    const detail = await this.readOperation(operationId)
    if (!detail.sourceSynced) throw new SyncApplicationError('sync_adoption_result_changed', 'Git 快进已执行，但当前工作文件、index 或读取闭包未保持已验证交付；请读取当前状态')
    return detail
  }
  private async adoptSource(operationId: string, automaticParent?: string): Promise<void> {
    const operation = this.store.readOperation(operationId)
    assertSourceAdoptionComplete(operation)
    const path = sourceAdoptionMutexPath(this.artifactRoot, operation.input.source)
    mkdirSync(join(this.artifactRoot, '.publication-locks'), { recursive: true, mode: 0o700 })
    const mutex = claimFileMutex(path)
    if (!mutex) throw new SyncApplicationError('sync_adoption_busy', '同一来源正在发布或采纳，请稍后重试')
    try {
      const current = this.store.readOperation(operationId)
      const execution = await this.executionInputsAsync(current)
      const snapshot = await captureInputSnapshot(this.root)
      const plan = await this.adoptionPlan(current, snapshot, execution, () => captureInputSnapshot(this.root))
      const canonicalBranch = `refs/heads/${readConfig(this.root).mainBranch?.trim() || 'main'}`
      if (this.store.readPhysicalControl(this.physicalScope(snapshot.source)).control !== 'run') throw new SyncApplicationError('sync_source_paused', '原输入工作树已暂停写入，请先恢复')
      if (automaticParent !== undefined) {
        if (plan.alreadyAdopted) return
        if (this.stopped || !this.ownsObservation() || snapshot.headCommit !== automaticParent || !this.automaticSourceAdoption(snapshot) ||
          !this.store.listAutomaticAdoptionCandidates(snapshot.source, snapshot.headCommit).some(candidate => candidate.id === current.id && candidate.currentAttemptId === current.currentAttemptId)) {
          throw new SyncApplicationError('sync_automatic_adoption_changed', '自动采纳的来源、真实父提交或原交付已变化，请重新观察')
        }
      }
      mutex.assertHeld()
      fastForwardSource(plan)
      const actual = await captureInputSnapshot(this.root)
      if (!readSyncLandingStatus(current, actual, this.store.listJournals(operationId), { canonicalBranch, readPaths: execution.plan.readPaths }).sourceSynced) throw new SyncApplicationError('sync_adoption_result_changed', 'Git 快进已执行，但当前工作文件、index 或读取闭包未保持已验证交付；请读取当前状态')
    } finally { mutex.release() }
  }
  private async revertEligibility(operation: SyncOperation, snapshot: InputSnapshot, journals: SyncOperationDetail['journals'], resources: SyncOperationDetail['resources']): Promise<SyncRevertEligibility> {
    const refused = (code: string, message: string): SyncRevertEligibility => ({ eligible: false, reason: { code, message } })
    if (resources.length || journals.some(journal => journal.status !== 'settled')) return refused('sync_resources_unsettled', '原交付仍有未结算资源或 journal，请先恢复')
    try {
      this.requireEnabled(snapshot)
      const plan = this.operationPlan(operation)
      await this.requireNodeAuthorized(snapshot, plan.intentNodeId)
      const landing = readSyncLandingStatus(operation, snapshot, journals, { canonicalBranch: `refs/heads/${readConfig(this.root).mainBranch?.trim() || 'main'}`, readPaths: plan.readPaths })
      if (!landing.actualCommit) return refused('sync_revert_not_landed', '只有当前来源已采纳的完整结算交付可撤销')
      if (objectGit(snapshot.source.commonDir, ['show', '-s', '--format=%P', landing.actualCommit]).toString().trim().split(' ').filter(Boolean).length !== 1) return refused('sync_revert_parent_unsupported', '仅支持唯一 parent 的真实交付提交')
      return { eligible: true }
    } catch (error) { return refused(error instanceof SyncApplicationError ? error.code : 'sync_revert_unavailable', error instanceof Error ? error.message : String(error)) }
  }
  /** 只有原操作当前 attempt 的可信分析检查点能成为业务裁决对象。 */
  private decisionContext(operation: SyncOperation): SyncOperationDetail['decisionContext'] {
    const evidence = readCurrentSyncAnalysis(this.store, operation)
    return evidence ? { analysisRef: evidence.ref, analysis: evidence.analysis } : null
  }
  async readOperation(id: string): Promise<SyncOperationDetail> {
    const operation = this.store.readOperation(id)
    this.assertSource(operation)
    return this.detail(operation, existsSync(this.root) ? await captureInputSnapshot(this.root) : this.latestSnapshot ?? operation.input)
  }
  private assertSource(operation: SyncOperation): void {
    const current = identifyWorktree(this.root)
    if ((['repositoryId', 'commonDir', 'canonicalRoot', 'gitDir', 'branch', 'physicalFingerprint'] as const).some(key => operation.input.source[key] !== current[key])) throw new SyncApplicationError('sync_operation_wrong_source', '操作不属于当前输入工作树', 404)
  }
  private operationPlan(operation: SyncOperation): SyncCoordinatorPlan {
    if (!operation.planBlob) throw new SyncApplicationError('sync_plan_unavailable', '旧操作缺少持久固定计划，不能猜测恢复')
    const plan = JSON.parse(readEvidence(operation.input.source.commonDir, operation.planBlob).toString('utf8')) as SyncCoordinatorPlan
    if (syncPlanDigest(plan) !== operation.policyDigest) throw new SyncApplicationError('sync_plan_conflict', '持久应用计划摘要不符')
    return plan
  }
  private executionInputs(operation: SyncOperation): ExecutionInputs {
    const plan = this.operationPlan(operation)
    const { tools } = this.readSavedTools(this.toolsRef(operation.ingressKey), syncModel(operation), plan.agentWorkflow)
    this.checkRuntimeDirectories()
    return { plan, tools }
  }
  private async executionInputsAsync(operation: SyncOperation): Promise<ExecutionInputs> {
    const plan = this.operationPlan(operation)
    const { tools } = await this.readSavedToolsAsync(this.toolsRef(operation.ingressKey), syncModel(operation), plan.agentWorkflow)
    this.checkRuntimeDirectories()
    return { plan, tools }
  }
  private checkRuntimeDirectories(): void {
    for (const owned of [this.runtime, this.managedRoot, this.artifactRoot]) {
      const stat = lstatSync(owned)
      if (!stat.isDirectory() || stat.isSymbolicLink() || stat.uid !== process.getuid?.() || (stat.mode & 0o077) !== 0) throw new SyncApplicationError('sync_runtime_unsafe', '同步运行目录不再是当前用户独占 0700 目录')
    }
  }
  private toolsRef(ingressKey: string): string { return join(this.artifactRoot, `application-runtime-${contentHash(ingressKey)}.json`) }
  private toolsBackup(ingressKey: string): string { return join(this.runtime, 'runtimes', contentHash(ingressKey), 'tools.json') }
  private readSavedToolsMetadata(path: string, model: string, agentWorkflow?: SyncCoordinatorPlan['agentWorkflow']): SavedTools {
    const saved = JSON.parse(readFileSync(path, 'utf8')) as SavedTools
    if (!['sync-tools-v1', 'sync-tools-v2', 'sync-tools-v3'].includes(saved?.version) || saved.version !== 'sync-tools-v1' && (typeof saved.model !== 'string' || !saved.model || saved.model !== saved.model.trim()) || !saved.tools || ![saved.tools.trustedRuntimeRoot, saved.tools.toolEntry, saved.tools.canonicalHooksDir].every(path => typeof path === 'string' && path.startsWith('/'))) throw new SyncApplicationError('sync_execution_metadata_invalid', '固定 runtime 描述不合法')
    if ((saved.version === 'sync-tools-v3' ? saved.agentWorkflow : undefined) !== agentWorkflow) throw new SyncApplicationError('sync_execution_workflow_conflict', '固定runtime与操作工作流不同，禁止热迁移旧执行')
    if ((saved.version === 'sync-tools-v1' ? DEFAULT_SYNC_MODEL : saved.model) !== model) throw new SyncApplicationError('sync_execution_model_conflict', '固定 runtime 与请求的模型不同，禁止替换原选择')
    if (saved.runtimeDigest === null) {
      if (!this.options.tools) throw new SyncApplicationError('sync_execution_metadata_invalid', '生产固定 runtime 缺少完整 manifest 摘要')
    } else if (!/^[a-f0-9]{64}$/.test(saved.runtimeDigest)) throw new SyncApplicationError('sync_execution_runtime_changed', '固定 runtime 实际 manifest 已变化，禁止沿用旧证据')
    return saved
  }
  private checkSavedRuntime(saved: SavedTools, manifest: TrustedRuntimeEntry[]): void {
    if (contentHash(JSON.stringify(manifest)) !== saved.runtimeDigest) throw new SyncApplicationError('sync_execution_runtime_changed', '固定 runtime 实际 manifest 已变化，禁止沿用旧证据')
  }
  private readSavedTools(path: string, model: string, agentWorkflow?: SyncCoordinatorPlan['agentWorkflow']): SavedTools {
    const saved = this.readSavedToolsMetadata(path, model, agentWorkflow)
    if (saved.runtimeDigest !== null) this.checkSavedRuntime(saved, inspectTrustedRuntime(saved.tools.trustedRuntimeRoot))
    return saved
  }
  private async readSavedToolsAsync(path: string, model: string, agentWorkflow?: SyncCoordinatorPlan['agentWorkflow']): Promise<SavedTools> {
    const saved = this.readSavedToolsMetadata(path, model, agentWorkflow)
    if (saved.runtimeDigest !== null) this.checkSavedRuntime(saved, await inspectTrustedRuntimeAsync(saved.tools.trustedRuntimeRoot))
    return saved
  }
  private prepareTools(ingressKey: string, prior: SyncOperation | null, model = syncModel(prior ?? {}), agentWorkflow?: SyncCoordinatorPlan['agentWorkflow']): void {
    const path = this.toolsRef(ingressKey)
    if (existsSync(path)) { this.readSavedTools(path, model, agentWorkflow); return }
    const backup = this.toolsBackup(ingressKey)
    if (existsSync(backup)) {
      const saved = this.readSavedTools(backup, model, agentWorkflow)
      writeFileSync(path, JSON.stringify(saved), { mode: 0o600, flag: 'wx' })
      return
    }
    if (prior && (prior.currentAttemptId !== null || prior.phase !== 'queued')) throw new SyncApplicationError('sync_execution_metadata_unavailable', '已派发操作缺失原固定工具描述，禁止用当前 runtime 替换旧运行证据')
    const runtimeParent = join(this.runtime, 'runtimes', contentHash(ingressKey)); mkdirSync(runtimeParent, { recursive: true, mode: 0o700 })
    const slot = mkdtempSync(join(runtimeParent, 'trusted-'))
    const frozen = this.options.tools ? null : freezeDeliveryRuntime(join(slot, 'package'))
    const saved: SavedTools = { ...(agentWorkflow ? { version: 'sync-tools-v3' as const, model, agentWorkflow } : model === DEFAULT_SYNC_MODEL ? { version: 'sync-tools-v1' as const } : { version: 'sync-tools-v2' as const, model }), tools: this.options.tools ?? frozen!, runtimeDigest: frozen?.digest ?? null }
    const bytes = JSON.stringify(saved)
    writeFileSync(backup, bytes, { mode: 0o600, flag: 'wx' })
    writeFileSync(path, bytes, { mode: 0o600, flag: 'wx' })
  }
  private async requestMutex(ingressKey: string, timeoutMs: number) {
    const locks = join(this.artifactRoot, '.application-locks'); mkdirSync(locks, { recursive: true, mode: 0o700 })
    const deadline = Date.now() + Math.min(30000, timeoutMs)
    let mutex = claimFileMutex(join(locks, `${contentHash(ingressKey)}.sqlite`))
    while (!mutex) {
      if (Date.now() >= deadline) throw new SyncApplicationError('sync_request_busy', '相同请求正在准备，请使用相同 requestId 重试')
      await new Promise(resolve => setTimeout(resolve, 25))
      mutex = claimFileMutex(join(locks, `${contentHash(ingressKey)}.sqlite`))
    }
    return mutex
  }
  /** 用户请求独立保存为不可变差量，no-op 不建操作；其它请求直接进入真实 pipeline。 */
  async submit(input: SyncSubmitInput): Promise<{ changed: boolean; operation: SyncOperation | null }> {
    if (!input || typeof input.nodeId !== 'string' || !input.nodeId.trim() || typeof input.requestId !== 'string' || !input.requestId.trim()) throw new SyncApplicationError('sync_request_invalid', '请求需要 nodeId 与稳定 requestId', 400)
    if (input.model !== undefined && (typeof input.model !== 'string' || !input.model || input.model !== input.model.trim())) throw new SyncApplicationError('sync_model_invalid', '模型需要非空精确 ID', 400)
    if (input.retryOf !== undefined && (typeof input.retryOf !== 'string' || !input.retryOf.trim())) throw new SyncApplicationError('sync_retry_invalid', '显式重试需要完整旧 operation ID', 400)
    if (input.inheritRetryBudget !== undefined && (input.inheritRetryBudget !== true || !input.retryOf || !input.model)) throw new SyncApplicationError('sync_retry_budget_invalid', '候选续审交接需要明确的原 operation 与新模型', 400)
    if (input.retryOf && input.patch) throw new SyncApplicationError('sync_retry_changed', '显式重试沿用原正文意图；新的正文修改请发起新请求', 400)
    if (input.origin !== undefined && !['spec', 'initial', 'code', 'combined'].includes(input.origin) && !(input.retryOf && input.origin === 'decision')) throw new SyncApplicationError('sync_origin_unsupported', '输入来源必须为 spec、initial、code 或 combined', 400)
    if (input.committed !== undefined && typeof input.committed !== 'boolean' || input.committed && (input.origin !== 'initial' || input.retryOf || input.patch)) throw new SyncApplicationError('sync_committed_initial_invalid', '提交快照选项只用于无正文修改、无retryOf的initial新操作', 400)
    if (input.recordUnverifiedCoverage !== undefined && input.recordUnverifiedCoverage !== true) throw new SyncApplicationError('sync_coverage_invalid', 'recordUnverifiedCoverage 须为 true', 400)
    const retry = input.retryOf ? this.store.readOperation(input.retryOf) : null
    const origin = input.origin ?? retry?.origin ?? 'spec'
    const recordUnverifiedCoverage = input.recordUnverifiedCoverage ?? retry?.recordUnverifiedCoverage
    if (recordUnverifiedCoverage && (input.patch || retry?.requestBlob || !['initial', 'code'].includes(origin))) throw new SyncApplicationError('sync_coverage_invalid', '记录未执行验收覆盖只用于无正文差量的手动 initial 或 code', 400)
    const committed = input.committed === true || retry?.input.captureKind === 'commit'
    let snapshot = await captureInputSnapshot(this.root, { committed })
    this.requireEnabled(snapshot)
    await this.requireNodeAuthorized(snapshot, input.nodeId)
    if (retry) {
      this.assertSource(retry)
      const replay = this.store.findOperationByIngressKey(`application:${snapshot.source.repositoryId}:${this.root}:${input.requestId}`)
      if (!replay) {
        const eligibility = await this.retryEligibility(retry, snapshot)
        if (!eligibility.eligible) throw new SyncApplicationError(eligibility.reason!.code, eligibility.reason!.message)
      }
      if (this.operationPlan(retry).intentNodeId !== input.nodeId) throw new SyncApplicationError('sync_retry_changed', '显式重试不能改为另一个节点')
      if (retry.baselineSelection) snapshot = retry.input
    }
    const { settings } = readSyncSettings(snapshot)
    const ingressKey = `application:${snapshot.source.repositoryId}:${this.root}:${input.requestId}`
    const mutex = await this.requestMutex(ingressKey, finiteSyncBudget(settings.budget)?.timeoutMs ?? 30000)
    try {
      const prior = this.store.findOperationByIngressKey(ingressKey), ingress = this.store.findIngressReceipt(ingressKey)
      const automaticSourceAdoption = prior ? (ingress ?? prior).automaticSourceAdoption : retry ? retry.automaticSourceAdoption : this.automaticSourceAdoption(snapshot)
      if (prior && (ingress ?? prior).recordUnverifiedCoverage !== recordUnverifiedCoverage) throw new SyncStoreError('SYNC_IDEMPOTENCY_CONFLICT', ingressKey)
      if (prior && (ingress ?? prior).inheritRetryBudget !== input.inheritRetryBudget) throw new SyncStoreError('SYNC_IDEMPOTENCY_CONFLICT', ingressKey)
      const priorInput = ingress?.input ?? prior?.input
      if (origin === 'initial' && !retry && priorInput && committed !== (priorInput.captureKind === 'commit')) throw new SyncStoreError('SYNC_IDEMPOTENCY_CONFLICT', ingressKey)
      if (prior?.baselineSelection) {
        if (prior.input.captureKind === 'commit' && snapshot.captureKind !== 'commit') snapshot = await captureInputSnapshot(this.root, { committed: true })
        this.requireEnabled(snapshot, prior)
        if (!await isSyncInputCurrent(prior, snapshot, this.operationPlan(prior), this.store.readBusinessBaselineSelection(prior.id))) throw new SyncStoreError('SYNC_IDEMPOTENCY_CONFLICT', ingressKey)
        snapshot = ingress?.input ?? prior.input
      }
      const previousBaselinePair = prior ? (ingress ?? prior).previousBaselinePair : retry ? retry.previousBaselinePair : null
      const revalidation = retry && ['workspace_synced', 'awaiting_landing'].includes(retry.phase)
      if (revalidation && input.inheritRetryBudget) throw new SyncApplicationError('sync_retry_budget_invalid', '候选续审交接只处理未交付候选', 400)
      if (revalidation && retry.recordUnverifiedCoverage !== recordUnverifiedCoverage) throw new SyncApplicationError('sync_retry_changed', '重验已交付的候选须保留原验收覆盖选择')
      const oldSelection = (ingress ?? prior)?.baselineSelection ?? (revalidation ? this.store.readRevalidationSelection(retry.id) : retry?.baselineSelection)
      const businessSelection = prior ? this.store.readBusinessBaselineSelection(prior.id) : retry ? this.store.readBusinessBaselineSelection(retry.id) : oldSelection
      const direction = origin === 'initial' ? this.initialDirection(snapshot, settings.sourcePaths) : origin === 'combined' ? 'combined' : origin === 'code' ? 'code_to_spec' : 'spec_to_code'
      const frozen = oldSelection ? { plan: this.operationPlan(prior ?? retry!), selection: oldSelection } : prior || retry ? null : await this.freezeNodePlan(snapshot, input.nodeId, false, direction)
      const plan = frozen?.plan ?? this.operationPlan((prior ?? retry)!)
      if (recordUnverifiedCoverage && (plan.version !== 'sync-coordinator-v2' || !plan.agentWorkflow || plan.direction !== 'code_to_spec' || !plan.mandatoryTests.length)) throw new SyncApplicationError('sync_coverage_invalid', '记录未执行验收覆盖需要原生工作树、只读代码同步及冻结保护测试', 400)
      if (prior && input.nodeId !== plan.intentNodeId) throw new SyncStoreError('SYNC_IDEMPOTENCY_CONFLICT', ingressKey)
      if (retry && (origin !== retry.origin || syncPlanDigest(plan) !== retry.policyDigest)) throw new SyncApplicationError('sync_retry_changed', '显式重试必须沿用原来源和授权计划；新的输入请发起新请求')
      let requestBlob: BlobRef | undefined = retry?.requestBlob
      if (input.patch) {
        const target = plan.targets.find(target => target.nodeId === input.nodeId)!
        guardControlledRequestPath(snapshot, target.path)
        const prepared = await prepareSpecBodyEdit(this.root, input.nodeId, readSpecBodyEdit(input.patch))
        const request = prepareControlledRequest(snapshot, prepared, { kind: 'user_edit', requestId: input.requestId, nodeId: input.nodeId, intent: input.patch.reason?.trim() || `更新 ${input.nodeId} 正文 ${input.patch.startLine}-${input.patch.endLine} 行：${input.patch.replacement}` })
        if (!request.changed) return { changed: false, operation: null }
        requestBlob = request.requestBlob
      }
      const nativeWorkflow = Boolean(plan.agentWorkflow), testRunner = this.options.runner !== undefined
      const configuredModel = configuredSyncModel(settings, nativeWorkflow, testRunner)
      const inheritedRetry = input.model === undefined && retry && (configuredModel !== 'llm-manager' || managedRoute(syncModel(retry))) ? retry : undefined
      const inherited = prior ?? inheritedRetry
      const requested = input.model ?? (inherited ? syncModel(inherited) : configuredModel)
      const previous = !prior && retry && input.model === 'llm-manager' && retry.currentAttemptId
        ? this.store.readAttempt(retry.currentAttemptId) : undefined
      const quotaRetry = retry && previous?.status === 'failed' && previous.failure?.code === 'provider_quota_exhausted'
      const quotaCursor = quotaRetry ? readManagedQuotaRetryCursor(this.store, retry, previous) : undefined
      if (quotaRetry && managedRoute(syncModel(retry)) && !quotaCursor)
        throw new SyncApplicationError('sync_llm_manager_quota_binding', '正式额度重试缺少实际失败派发的 Manager 路线或会话身份')
      const groupAnchor = retry && input.model === 'llm-manager' ? managedRoute(syncModel(retry)) : undefined
      const model = await resolveSyncModel(requested, nativeWorkflow, { previouslyBound: inherited ? syncModel(inherited) : undefined, quotaRetry: quotaCursor, sameGroupAs: groupAnchor, testRunner })
      if (prior && (syncModel(prior) !== model || (ingress?.origin ?? prior.origin) !== origin || (prior.retryOf ?? null) !== (retry?.id ?? null) || (ingress?.input ?? prior.input).id !== snapshot.id || JSON.stringify((ingress?.input ?? prior.input).source) !== JSON.stringify(snapshot.source) || prior.policyDigest !== syncPlanDigest(plan) || ((ingress ?? prior).requestBlob?.sha256 ?? null) !== (requestBlob?.sha256 ?? null))) throw new SyncStoreError('SYNC_IDEMPOTENCY_CONFLICT', ingressKey)
      const admission = await prepareSyncAdmission(snapshot, plan, { ingressKey, rootCauseId: input.requestId, origin, ...syncModelBinding(model), ...(input.inheritRetryBudget ? { inheritRetryBudget: true } : {}), ...(recordUnverifiedCoverage ? { recordUnverifiedCoverage } : {}), ...(retry ? { retryOf: retry.id, ...(retry.baselineSelection ? { executionScope: retry.scope, impactDigest: retry.impactDigest } : {}) } : {}), budget: retry && (revalidation || input.inheritRetryBudget || readP0ReviewChallenges(this.store, retry).size) ? retry.budget : settings.budget, managedRoot: this.managedRoot, ...(requestBlob ? { requestBlob } : {}), previousBaselinePair, ...(frozen ? { baselineSelection: frozen.selection } : {}), automaticSourceAdoption }, businessSelection)
      if (quotaCursor || (ingress ?? prior)?.managedQuotaRetry) admission.managedQuotaRetry = true
      if (prior) { admission.deliveryPlan = (ingress ?? prior).deliveryPlan; admission.budget = (ingress ?? prior).budget }
      this.prepareTools(admission.ingressKey, prior, model, plan.agentWorkflow)
      const operation = this.store.admitAndEnqueue(admission)
      this.start(operation.id)
      return { changed: true, operation: this.store.readOperation(operation.id) }
    } finally { mutex.release() }
  }
  /** 用户撤销真实已采纳交付；完整补偿只作为同一协调器的新受控输入。 */
  async revert(input: { operationId: string; requestId: string }): Promise<{ changed: boolean; operation: SyncOperation | null }> {
    if (!input || ![input.operationId, input.requestId].every(value => typeof value === 'string' && value.trim())) throw new SyncApplicationError('sync_revert_invalid', '撤销需要 operationId 与稳定 requestId', 400)
    const original = this.store.readOperation(input.operationId); this.assertSource(original)
    const snapshot = await captureInputSnapshot(this.root); this.requireEnabled(snapshot)
    const nodeId = this.operationPlan(original).intentNodeId
    await this.requireNodeAuthorized(snapshot, nodeId)
    const { settings } = readSyncSettings(snapshot), ingressKey = `application:${snapshot.source.repositoryId}:${this.root}:${input.requestId}`
    const mutex = await this.requestMutex(ingressKey, finiteSyncBudget(settings.budget)?.timeoutMs ?? 30000)
    try {
      const prior = this.store.findOperationByIngressKey(ingressKey), ingress = this.store.findIngressReceipt(ingressKey)
      if (prior) {
        const ref = (ingress ?? prior).requestBlob
        if (!ref) throw new SyncStoreError('SYNC_IDEMPOTENCY_CONFLICT', ingressKey)
        const request = readHistoryRequest((ingress?.input ?? prior.input), ref)
        if (request.operationId !== original.id || prior.origin !== 'combined') throw new SyncStoreError('SYNC_IDEMPOTENCY_CONFLICT', ingressKey)
        return { changed: true, operation: prior }
      }
      const detail = await this.detail(original, snapshot), journals = this.store.listJournals(original.id)
      if (!detail.revertEligibility.eligible) throw new SyncApplicationError(detail.revertEligibility.reason.code, detail.revertEligibility.reason.message)
      const receipt = journals.at(-1)!.receipt!
      if (!receipt.actualCommit) throw new SyncApplicationError('sync_revert_commit_missing', '交付缺少真实 Git commit，不能推测补偿')
      const requestBlob = prepareHistoryRequest(snapshot, { ...input, nodeId, receiptId: receipt.id, featureCommit: receipt.actualCommit }), request = readHistoryRequest(snapshot, requestBlob)
      if (!request.changes.length) return { changed: false, operation: null }
      const frozen = await this.freezeNodePlan(snapshot, nodeId), plan = frozen.plan
      const historicalFiles = new Set(journals.flatMap(journal => journal.plan.files.map(file => file.path)))
      const historicalSpecPaths = request.changes.map(change => change.path).filter(path => /^\.spec\/.+\/spec\.md$/.test(path) && historicalFiles.has(path))
      plan.writePaths = [...new Set([...plan.writePaths, ...historicalSpecPaths])].sort()
      for (const change of request.changes) if (!coveredPath(change.path, plan.writePaths) || settings.mandatoryTests.some(test => test.testPath === change.path)) throw new SyncApplicationError('sync_scope_unauthorized', `补偿文件不在当前可信写入授权内：${change.path}`)
      const beforeFiles = new Map(verifySnapshot(snapshot).filter(entry => entry.path.startsWith('.spec/') && entry.path.endsWith('/spec.md') && entry.mode !== '120000').map(entry => [entry.path, readObject(snapshot.source.commonDir, entry.oid).toString('utf8')]))
      const afterFiles = new Map(readTree(snapshot.source.commonDir, request.requestTree).filter(entry => entry.path.startsWith('.spec/') && entry.path.endsWith('/spec.md') && entry.mode !== '120000').map(entry => [entry.path, readObject(snapshot.source.commonDir, entry.oid).toString('utf8')]))
      const before = await readFrozenContracts(this.root, beforeFiles), after = await readFrozenContracts(this.root, afterFiles)
      plan.targets = plan.targets.map(target => {
        const requested = after.nodes.find(node => node.id === target.nodeId), previous = before.nodes.find(node => node.id === target.nodeId)
        if (!request.changes.some(change => change.path === target.path || change.path === requested?.path)) return target
        const rawSource = requested?.rawSource ?? previous?.rawSource
        return rawSource ? { ...target, rawSource } : target
      })
      const restorations = readReceiptHistoryRestorations(snapshot, requestBlob, original, journals)
      for (const restored of restorations) if (!plan.targets.some(target => target.path === restored.path)) {
        const node = after.nodes.find(node => node.path === restored.path)
        if (!node || node.id !== restored.nodeId || !node.rawSource) throw new SyncApplicationError('sync_restore_identity', '历史恢复节点身份与固定请求不一致')
        plan.targets = [...plan.targets, { nodeId: node.id, path: node.path, rawSource: node.rawSource }]
      }
      const paths = [...new Set([...plan.executionScope!.paths, ...request.changes.map(change => change.path)])].sort()
      plan.executionScope = { ...plan.executionScope!, paths }
      plan.readPaths = [...new Set([...plan.readPaths, ...paths])].sort()
      plan.authorizedChanges = [...plan.authorizedChanges ?? [], ...[...before.graph.items.values()].filter(item => request.changes.some(change => change.path === item.path) && !after.graph.items.has(item.id)).map(item => ({ id: item.id, action: 'retire' as const, source: 'user:raw' as const, reason: `用户明确撤销交付 ${original.id} 的提交 ${request.featureCommit}；固定输入 ${snapshot.id} 的成组补偿删除该身份，仍须当前业务独审与完整验证` }))]
      plan.authorizedChanges = [...plan.authorizedChanges, ...restorations.map(restored => ({ id: restored.id, action: 'restore' as const, source: 'user:raw' as const, reason: `用户明确撤销交付 ${original.id}；仅恢复提交 ${request.featureCommit} 的 parent 中同一历史业务身份`, history: { inputId: snapshot.id, requestBlob } }))]
      const resources = new Map(frozen.selection.bindings.map(binding => [JSON.stringify(binding.resource), binding.resource]))
      for (const path of paths) resources.set(JSON.stringify({ kind: 'path', path }), { kind: 'path', path })
      for (const restored of restorations) { const resource = restored.item?.kind === 'FLOW' ? { kind: 'flow' as const, id: restored.id } : { kind: 'contract' as const, id: restored.id }; resources.set(JSON.stringify(resource), resource) }
      for (const item of after.graph.items.values()) if (paths.includes(item.path) && item.kind !== 'VERIFY') { const resource = item.kind === 'FLOW' ? { kind: 'flow' as const, id: item.id } : { kind: 'contract' as const, id: item.id }; resources.set(JSON.stringify(resource), resource) }
      const selected = this.store.readBaselineSelection(snapshot.source, [...resources.values()])
      if ('failure' in selected) throw new SyncApplicationError(selected.failure.code, selected.failure.message)
      const model = await this.resolveDefaultModel(settings, Boolean(plan.agentWorkflow))
      const admission = await prepareSyncAdmission(snapshot, plan, { ingressKey, rootCauseId: original.rootCauseId, origin: 'combined', ...syncModelBinding(model), budget: settings.budget, managedRoot: this.managedRoot, requestBlob, baselineSelection: selected.selection })
      this.prepareTools(ingressKey, null, model, plan.agentWorkflow)
      const operation = this.store.admitAndEnqueue(admission)
      this.start(operation.id)
      return { changed: true, operation: this.store.readOperation(operation.id) }
    } finally { mutex.release() }
  }
  private decorateDecisionPlan(plan: SyncCoordinatorPlan, snapshot: InputSnapshot, input: SyncDecisionInput, analysis: CodeBehaviorAnalysis, requestRef: BlobRef, previousBaselinePair: BaselinePair | FrozenBaselineSelection | null): void {
    const findingIds = [...input.findingIds].sort(), decisionId = controlledDecisionIdentity(input)
    const findings = findingIds.map(id => analysis.findings.find(finding => finding.id === id))
    const selectedRules = [...new Set(findings.flatMap(finding => finding!.ruleIds))].sort()
    const affectedIds = new Set(findings.flatMap(finding => [...finding!.ruleIds, ...finding!.affectedIds]))
    const authority = readDecisionAuthority(snapshot.source.commonDir, requestRef)
    if (plan.version === 'sync-coordinator-v2') plan.direction = 'combined'
    plan.decisionAuthorities = [...(plan.decisionAuthorities ?? []).filter(prior => prior.stableDecisionId !== decisionId), authority]
    const boundary = `本次裁决仅适用于分歧 ${findingIds.join(', ')}，业务规则 ${selectedRules.join(', ') || '该分歧明确指出的未覆盖行为'}；未选中的原需求、其他规则与全部验证政策保持有效。`
    const decisionText = input.decision.choice === 'new_rule' ? input.decision.rule : input.decision.choice === 'keep_intent' ? findings.map(finding => `保持需求：${finding!.originalIntent}；修复与需求不符的代码：${finding!.sourceBehavior}`).join('\n') : findings.map(finding => `采用当前行为并更新需求：${finding!.sourceBehavior}；原需求：${finding!.originalIntent}`).join('\n')
    plan.facts = [...plan.facts, { source: `decision:${decisionId}`, text: `${boundary}\n${decisionText}` }]
    if (input.decision.choice !== 'keep_intent') {
      const authored = composeAuthoredInput(snapshot, previousBaselinePair ?? undefined, { retainConflicts: true }).composed!
      const composed = composeControlledRequest(snapshot, authored, requestRef, { retainConflicts: true, ...(previousBaselinePair && 'version' in previousBaselinePair ? { baselineSelection: previousBaselinePair } : {}) }).composed!
      const entries = readTree(snapshot.source.commonDir, composed.tree)
      const overlaps = composed.compositionEvidenceBlob ? (JSON.parse(readEvidence(snapshot.source.commonDir, composed.compositionEvidenceBlob).toString('utf8')) as { conflicts: { path: string }[] }).conflicts : []
      plan.targets = plan.targets.map(target => {
        const entry = entries.find(entry => entry.path === target.path)
        if (!entry) return target
        // 重叠处暂选作者字节只供分析，不覆盖随后独审整合的完整正文。
        if (overlaps.some(conflict => conflict.path === target.path)) return target
        const source = readObject(snapshot.source.commonDir, entry.oid).toString('utf8')
        const contract = parseContract({ nodeId: target.nodeId, path: target.path, source }).contract
        if (target.nodeId !== plan.intentNodeId && !affectedIds.has(target.nodeId) && !contract?.items.some(item => affectedIds.has(item.id))) return target
        const raw = target.rawSource ?? parseParts(source)?.rawSource
        if (!raw) throw new SyncApplicationError('sync_decision_intent', '原需求正文不可读取，不能猜测新需求')
        return { ...target, rawSource: renderControlledDecisionRaw(raw, input, analysis) }
      })
    }
  }
  /** 具体分歧的用户选择建立新协调操作，保留原冲突和 root cause 证据链。 */
  async decide(input: SyncDecisionInput): Promise<{ changed: true; operation: SyncOperation }> {
    if (!input || typeof input.operationId !== 'string') throw new SyncApplicationError('sync_decision_invalid', '裁决需要原 operation ID', 400)
    const original = this.store.readOperation(input.operationId); this.assertSource(original)
    const current = await captureInputSnapshot(this.root, { committed: original.input.captureKind === 'commit' }); this.requireEnabled(current, original)
    if (!await isSyncInputCurrent(original, current, this.operationPlan(original), this.store.readBusinessBaselineSelection(original.id)) || input.inputId !== original.input.id) throw new SyncApplicationError('sync_decision_stale', '原输入已变化，不能对旧分歧裁决')
    const snapshot = original.baselineSelection ? original.input : current
    const context = this.decisionContext(original)
    if (!context || context.analysisRef.sha256 !== input.analysisRef?.sha256) throw new SyncApplicationError('sync_decision_analysis', '裁决分析必须属于原操作的可信当前检查点', 400)
    let requestBlob: BlobRef
    try {
      let originalRequestBlob = original.requestBlob
      if (originalRequestBlob) {
        const saved = JSON.parse(readEvidence(snapshot.source.commonDir, originalRequestBlob).toString('utf8')) as { type?: string }
        if (saved.type === 'sync.decision') originalRequestBlob = readControlledDecision(snapshot, originalRequestBlob).originalRequestBlob
      }
      requestBlob = prepareControlledDecision(snapshot, input, originalRequestBlob)
    }
    catch (error) { throw new SyncApplicationError('sync_decision_invalid', error instanceof Error ? error.message : String(error), 400) }
    const findings = input.findingIds.map(id => context.analysis.findings.find(finding => finding.id === id))
    if (findings.some(finding => !finding)) throw new SyncApplicationError('sync_decision_finding', '裁决只能选择分析中真实存在的分歧', 400)
    const ingressKey = `application:${snapshot.source.repositoryId}:${this.root}:${input.requestId}`
    const { settings } = readSyncSettings(snapshot)
    const mutex = await this.requestMutex(ingressKey, finiteSyncBudget(settings.budget)?.timeoutMs ?? 30000)
    try {
      const prior = this.store.findOperationByIngressKey(ingressKey), ingress = this.store.findIngressReceipt(ingressKey)
      if (prior) {
        if (prior.origin !== 'decision' || ((ingress ?? prior).requestBlob?.sha256 ?? null) !== requestBlob.sha256) throw new SyncStoreError('SYNC_IDEMPOTENCY_CONFLICT', ingressKey)
        return { changed: true, operation: prior }
      }
      const eligibility = this.store.readDecisionEligibility(original.id)
      if (!eligibility.eligible) throw new SyncApplicationError(eligibility.reason!.code === 'SYNC_DECISION_RESOURCE_PENDING' ? 'sync_resources_unsettled' : 'sync_decision_not_needed', eligibility.reason!.message)
      const detail = await this.detail(original, snapshot)
      if (detail.executionAvailability.status !== 'ready') throw new SyncApplicationError('sync_resources_unsettled', '请先恢复原操作的未结算资源')
      const previousBaselinePair = original.baselineSelection ? null : this.store.readBaseline(snapshot.source) ?? original.previousBaselinePair
      const selected = original.baselineSelection ? this.store.readBaselineSelection(snapshot.source, original.baselineSelection.bindings.map(binding => binding.resource)) : null
      if (selected && 'failure' in selected) throw Object.assign(new SyncApplicationError(selected.failure.code, selected.failure.message), { syncFailure: selected.failure })
      const selection = selected?.selection, plan = this.operationPlan(original)
      plan.agentWorkflow = 'native-worktree-v1'
      const model = await this.resolveDefaultModel(settings, true)
      this.decorateDecisionPlan(plan, snapshot, input, context.analysis, requestBlob, selection ?? previousBaselinePair)
      const admission = await prepareSyncAdmission(snapshot, plan, { ingressKey, rootCauseId: original.rootCauseId, origin: 'decision', ...syncModelBinding(model), budget: settings.budget, managedRoot: this.managedRoot, requestBlob, previousBaselinePair, ...(selection ? { baselineSelection: selection, executionScope: original.scope, impactDigest: original.impactDigest } : {}) })
      this.prepareTools(ingressKey, null, model, plan.agentWorkflow)
      const operation = this.store.admitAndEnqueue(admission)
      if (operation.ingressKey === ingressKey) this.start(operation.id)
      return { changed: true, operation: this.store.readOperation(operation.id) }
    } finally { mutex.release() }
  }
  /** 登记一个已结算原生 P0 owner 的待核复审；后续派发沿已有 resume。 */
  async challengeP0(supplied: unknown): Promise<ReturnType<SyncStore['authorizeP0ReviewChallenge']>> {
    const input = readP0ReviewChallengeRequest(supplied)
    const mutex = await this.requestMutex(`p0-review:${this.repositoryId}:${this.root}:${input.operationId}`, 30000)
    try {
      const operation = this.store.readOperation(input.operationId)
      this.assertSource(operation)
      const prior = operation.p0ReviewChallenges?.find(item => item.requestId === input.requestId)
      if (prior) {
        if (prior.diagnosticRef.sha256 !== p0ReviewDiagnosticRef(input).sha256) throw new SyncStoreError('SYNC_IDEMPOTENCY_CONFLICT', input.requestId)
        return { operation, challenge: prior }
      }
      if (!input.evidencePaths) throw new SyncApplicationError('sync_p0_challenge_invalid', '新复审须指定非空证据文件路径', 400)
      const current = await captureInputSnapshot(this.root, { committed: operation.input.captureKind === 'commit' })
      this.requireEnabled(current, operation)
      const plan = this.operationPlan(operation)
      if (current.id !== operation.input.id || input.inputId !== operation.input.id) throw new SyncApplicationError('sync_p0_challenge_stale', '复审需要原冻结 source/input，当前输入已变化')
      let challenge: Awaited<ReturnType<typeof prepareP0ReviewChallenge>>
      try { challenge = await withReadonlySnapshotQuery(() => prepareP0ReviewChallenge(this.store, operation, plan, input)) }
      catch (error) { if (error instanceof SyncCoordinatorError) throw new SyncApplicationError(error.code, error.message); throw error }
      mutex.assertHeld()
      const diagnosticRef = writeEvidence(operation.input.source.commonDir, p0ReviewDiagnosticEvidence(input))
      return this.store.authorizeP0ReviewChallenge(operation.id, { ...challenge, diagnosticRef })
    } finally { mutex.release() }
  }
  async challengeP1(supplied: unknown): Promise<ReturnType<SyncStore['authorizeP1ReviewChallenge']>> {
    const input = readP1ReviewChallengeRequest(supplied)
    const mutex = await this.requestMutex(`p1-review:${this.repositoryId}:${this.root}:${input.operationId}`, 30000)
    try {
      const operation = this.store.readOperation(input.operationId)
      this.assertSource(operation)
      const prior = operation.p1ReviewChallenges?.find(item => item.requestId === input.requestId)
      if (prior) {
        if (prior.diagnosticRef.sha256 !== p1ReviewDiagnosticRef(input).sha256) throw new SyncStoreError('SYNC_IDEMPOTENCY_CONFLICT', input.requestId)
        readP1ReviewDiagnostic(operation.input.source.commonDir, prior, operation.id)
        return { operation, challenge: prior }
      }
      const current = await captureInputSnapshot(this.root, { committed: operation.input.captureKind === 'commit' })
      this.requireEnabled(current, operation)
      if (current.id !== operation.input.id || input.inputId !== operation.input.id) throw new SyncApplicationError('sync_p1_challenge_stale', '复审需要原冻结 source/input，当前输入已变化')
      let challenge: Awaited<ReturnType<typeof prepareP1ReviewChallenge>>
      try { challenge = await withReadonlySnapshotQuery(() => prepareP1ReviewChallenge(this.store, operation, this.operationPlan(operation), input)) }
      catch (error) { if (error instanceof SyncCoordinatorError) throw new SyncApplicationError(error.code, error.message); throw error }
      mutex.assertHeld()
      const diagnosticRef = writeEvidence(operation.input.source.commonDir, p1ReviewDiagnosticEvidence(input))
      return this.store.authorizeP1ReviewChallenge(operation.id, { ...challenge, diagnosticRef })
    } finally { mutex.release() }
  }
  /** 长流程附着于后端进程；拒绝和环境失败必须持久结算，不能成为悬空 Promise。 */
  start(id: string): void {
    this.assertSource(this.store.readOperation(id))
    if (!this.startNextDispatch()) this.launch(id)
  }
  /** 先沿真实仓库 FIFO，再恢复 canonical store 中已出队的 queued 操作。 */
  private startNextDispatch(): boolean {
    if (this.stopped) return false
    if (this.routing) return true
    let head = this.store.nextDispatch(this.repositoryId)
    while (head) {
      this.store.ackDispatch(this.repositoryId, head.messageId)
      head = this.store.nextDispatch(this.repositoryId)
    }
    const queued = this.store.nextQueued(this.repositoryId)
    const checkpoint = this.store.listRecoverable().filter(({ operation, attempt }) => operation.input.source.repositoryId === this.repositoryId && operation.control === 'run' && !!operation.dispatchAnchor && !!attempt && (!attempt.failure || attempt.failure.kind === 'repairable') && ['analyzing', 'elaborating', 'generating', 'verifying', 'repairing', 'ready_to_apply'].includes(operation.phase) && this.store.readPhysicalControl(this.physicalScope(operation.input.source)).control === 'run' && !applicationOwners.get(this.ownerKey(operation.input.source.canonicalRoot))?.running.has(operation.id)).sort((a, b) => a.operation.dispatchAnchor!.firstEnqueueSeq - b.operation.dispatchAnchor!.firstEnqueueSeq)[0]?.operation
    const operation = checkpoint && (!queued || checkpoint.dispatchAnchor!.firstEnqueueSeq < queued.dispatchAnchor!.firstEnqueueSeq) ? checkpoint : queued
    if (!operation) return false
    const sourceRoot = operation.input.source.canonicalRoot
    const owner = applicationOwners.get(this.ownerKey(sourceRoot))
    if (owner) owner.launch(operation.id)
    else {
      const id = operation.id
      const routing = configuredSyncApplication(sourceRoot).then(application => application.launch(id)).finally(() => { this.routing = null })
      this.routing = routing
      void routing.catch((error: unknown) => console.error(`sync FIFO ${id} 来源服务不可恢复：`, error))
    }
    return true
  }
  private ownerKey(root: string): string { return `${this.options.protocol.databasePath}\0${this.repositoryId}\0${root}` }
  private launch(id: string, recoveryOnly = false): void {
    const operation = this.store.readOperation(id); this.assertSource(operation)
    if (this.running.has(id) || !recoveryOnly && (this.stopped || completed.has(operation.phase) || ['failed', 'budget_exhausted', 'conflicted', 'needs_input', 'recovery_required', 'paused'].includes(operation.phase) || operation.control !== 'run' || this.store.readPhysicalControl(this.physicalScope(operation.input.source)).control === 'pause')) return
    const controller = new AbortController()
    const { plan, tools } = this.executionInputs(operation)
    const { settings } = readSyncSettings(operation.input)
    let advance = false
    const finished = runSyncOperation(this.store, id, { plan, ...(recoveryOnly ? { recoveryOnly: true } : {}), readCurrentPlan: async () => {
      const current = await captureInputSnapshot(this.root, { committed: operation.input.captureKind === 'commit' }); this.requireEnabled(current, operation)
      return plan
    }, managedRoot: this.managedRoot, artifactRoot: this.artifactRoot, tools, nativeExecution: { requireManagedRoute: true },
    runner: this.options.runner, verificationDriver: this.options.verificationDriver, verificationTransport: this.options.verificationTransport,
    signal: controller.signal, callTimeoutMs: settings.callTimeoutMs }).then(async result => {
      advance = !recoveryOnly && result.status !== 'busy' && result.operation.phase !== 'queued'
      if (advance && result.status === 'workspace_synced' && result.receipt && result.operation.automaticSourceAdoption) await this.observer?.scanNow()
      return result
    }).finally(() => {
      this.running.delete(id)
      if (advance) {
        try { this.startNextDispatch() }
        catch (error) { console.error('sync FIFO 后继操作无法启动，需查询其运行资料恢复诊断：', error) }
      }
    })
    this.running.set(id, { controller, finished })
    // 结算失败本身不能吞掉；后端会得到明确诊断，操作仍保留在 canonical store。
    void finished.catch((error: unknown) => console.error(`sync operation ${id} 无法持久结算：`, error))
  }
  async wait(id: string): Promise<SyncOperationDetail> {
    this.assertSource(this.store.readOperation(id))
    const owners = (): SyncApplication[] => [...applicationOwners.values()].filter(owner => owner.repositoryId === this.repositoryId && owner.options.protocol.databasePath === this.options.protocol.databasePath)
    for (;;) {
      await Promise.all(owners().map(owner => owner.routing))
      const own = this.running.get(id)
      if (own) await own.finished
      const operation = this.store.readOperation(id)
      if (operation.phase !== 'queued' || operation.control !== 'run') return this.readOperation(id)
      const preceding = owners().flatMap(owner => [...owner.running.values()].map(flight => flight.finished))
      if (!preceding.length) return this.readOperation(id)
      await Promise.race(preceding)
    }
  }
  async control(id: string, action: 'pause' | 'resume' | 'cancel' | 'recover'): Promise<SyncOperationDetail> {
    const operation = this.store.readOperation(id); this.assertSource(operation)
    if (!['pause', 'resume', 'cancel', 'recover'].includes(action)) throw new SyncApplicationError('sync_control_invalid', '不支持的同步控制', 400)
    if (action === 'recover') {
      await this.running.get(id)?.finished
      this.launch(id, true)
      const result = await this.running.get(id)!.finished
      if (result.failure) throw new SyncApplicationError(result.failure.code, result.failure.message)
      if (result.status === 'recovery_required') throw new SyncApplicationError('sync_resources_unsettled', '已有资源或交付日志尚未确认结算，请查询实际记录后继续恢复')
    } else if (action === 'resume') {
      await this.running.get(id)?.finished
      const current = await captureInputSnapshot(this.root, { committed: operation.input.captureKind === 'commit' }); this.requireEnabled(current, operation)
      if (!await isSyncInputCurrent(operation, current, this.operationPlan(operation), this.store.readBusinessBaselineSelection(operation.id))) throw new SyncApplicationError('sync_input_stale', '恢复输入已变化，请为最新 Spec 发起新操作')
      this.store.requestControl(id, 'run')
      this.start(id)
    } else {
      this.store.requestControl(id, action === 'pause' ? 'pause' : 'cancel')
      this.running.get(id)?.controller.abort()
    }
    return this.readOperation(id)
  }
  async readEvidence(id: string, ref: BlobRef): Promise<unknown> {
    const detail = await this.readOperation(id)
    if (!/^[a-f0-9]{64}$/.test(ref.sha256)) throw new SyncApplicationError('sync_evidence_unrelated', '证据摘要不合法', 400)
    const raw = new Map(this.store.listAttempts(id).flatMap(attempt => [...readSyncCheckpoints(this.store, detail.operation, attempt).raw]))
    const references = (value: unknown): string[] => {
      if (!value || typeof value !== 'object') return []
      if ('kind' in value && value.kind === 'untrusted_final') return 'ref' in value ? references(value.ref) : []
      return [...(isSyncBlobRef(value) ? [value.sha256] : []), ...Object.values(value).flatMap(references)]
    }
    const queue = references(detail), seen = new Set<string>()
    let belongs = false
    for (let at = 0; at < queue.length; at++) {
      const hash = queue[at]
      if (seen.has(hash)) continue
      seen.add(hash)
      if (hash === ref.sha256) { belongs = true; break }
      if (raw.has(hash)) continue
      queue.push(...references(JSON.parse(readEvidence(detail.operation.input.source.commonDir, { sha256: hash }).toString('utf8')) as unknown))
    }
    if (!belongs) throw new SyncApplicationError('sync_evidence_unrelated', '证据不属于此操作的可查询结果', 404)
    if (raw.has(ref.sha256)) return raw.get(ref.sha256)
    return JSON.parse(readEvidence(detail.operation.input.source.commonDir, ref).toString('utf8')) as unknown
  }
}
const applicationOwners = new Map<string, SyncApplication>()
const applications = new Map<string, Promise<SyncApplication>>()
/** 生产入口只使用现有 canonical session protocol；不新建队列或数据库。 */
export function configuredSyncApplication(root: string, registeredSource?: WorktreeIdentity): Promise<SyncApplication> {
  const identity = registeredSource ?? identifyWorktree(root), key = `${identity.repositoryId}:${identity.canonicalRoot}`
  if (identity.commonDir !== identifyWorktree(repoRoot()).commonDir) throw new SyncApplicationError('sync_project_mismatch', '输入工作树不属于当前后端项目')
  let application = applications.get(key)
  if (!application) {
    application = SyncApplication.create(identity.canonicalRoot, { protocol: configuredSessionApplication().protocol, verificationTransport: configuredVerificationTransport() }, registeredSource)
    if (syncServicesOnline) application = application.then(async owner => { await owner.startService(); return owner })
    applications.set(key, application)
    void application.catch(() => applications.delete(key))
  }
  return application
}

/** 离线CLI与专用API只打开既有协议，不进入缓存服务或自动队列。 */
export function configuredSyncResourceRecoveryApplication(root: string): Promise<SyncApplication> {
  const identity = identifyRawWorktree(root)
  if (identity.commonDir !== identifyRawWorktree(repoRoot()).commonDir) throw new SyncApplicationError('sync_project_mismatch', '输入工作树不属于当前项目')
  return SyncApplication.createResourceRecovery(identity.canonicalRoot, { protocol: configuredSessionApplication().protocol, verificationTransport: configuredVerificationTransport() })
}

export type SourceContinuityInput = { operationId: string; inputId: string; revision: number; enabledDigest: string; previousDevices: PreviousDevices }
/** 离线显式登记不启动application/service；原操作与CAS证据不改。 */
export async function registerSourceContinuity(root: string, input: SourceContinuityInput, options: { protocol: SessionProtocol; runtimeDirectory?: string }): Promise<{ source: WorktreeIdentity; proofRef: BlobRef; enabledDigest: string; status: 'registered' | 'already_registered'; control: PhysicalControl }> {
  return withoutSessionApplicationExecutionWake(async () => {
    if (!input.operationId?.trim() || !input.inputId?.trim() || !Number.isSafeInteger(input.revision) || input.revision < 1 || !/^[a-f0-9]{64}$/.test(input.enabledDigest)) throw new SyncApplicationError('sync_continuity_input_invalid', '登记需要原operation/input/revision和enabled原字节SHA', 400)
    const first = readRawSource(root), runtime = options.runtimeDirectory ?? sourceRegistryDirectory(first.source.commonDir)
    if (runtime === first.source.canonicalRoot || runtime.startsWith(`${first.source.canonicalRoot}/`)) throw new SyncApplicationError('sync_runtime_unsafe', '连续性运行资料不能位于源码树')
    await migrateSyncStore(options.protocol)
    const store = new SyncStore(options.protocol, { readBlob: ref => readEvidence(first.source.commonDir, ref) })
    const mutex = sourceRegistrationLock(first.source.commonDir, first.source.canonicalRoot, runtime)
    try {
      const path = sourceRegistrationPath(first.source.commonDir, first.source.canonicalRoot, runtime), saved = readEnabledRecord(path)
      if (!saved) throw new SyncApplicationError('sync_disabled', '缺少原启用记录，不能推测旧授权')
      const operation = store.readOperation(input.operationId), source = operation.input.source
      const sameSource = (a: WorktreeIdentity, b: WorktreeIdentity): boolean => (['repositoryId', 'commonDir', 'canonicalRoot', 'gitDir', 'branch', 'physicalFingerprint'] as const).every(key => a[key] === b[key])
      const assertOriginal = (): void => {
        const latest = store.readOperation(input.operationId)
        if (latest.input.id !== input.inputId || latest.revision !== input.revision || !sameSource(latest.input.source, source)) throw new SyncApplicationError('sync_continuity_stale', '原operation/input/revision已变化')
        if (readEnabledRecord(path)?.digest !== saved.digest) throw new SyncApplicationError('sync_source_registration_stale', '启用原件在登记期间变化')
      }
      assertOriginal()
      if (!sameSource(source, saved.record.source)) throw new SyncApplicationError('sync_continuity_source', '原操作与启用记录不是同一完整来源')
      proveSourceContinuity(source, first.source, first.stats, input.previousDevices)
      const config = readSyncSettings(captureContinuityConfiguration(root)).configDigest
      if (config !== saved.record.configDigest || readSyncSettings(operation.input).configDigest !== config) throw new SyncApplicationError('sync_configuration_changed', '登记当刻配置必须仍为原授权配置')
      const quiescent = (): void => {
        const state = store.sourceContinuityState(source.commonDir)
        const sources = [...state.sources, ...enabledSources(runtime).filter(record => record.source.commonDir === source.commonDir).map(record => record.source)]
        if (state.activeAttemptIds.length || state.leasedOperationIds.length || state.resourceIds.length || state.journalIds.length
          || sources.some(item => { const health = store.readObserverHealth(item); return health?.status !== 'stopped' && observerProcessAlive(health) })
          || SyncApplication.hasActiveSourceOwner(source.commonDir)) throw new SyncApplicationError('sync_continuity_not_quiescent', '同commonDir仍有有效执行权、observer或未结算资源/journal；请先离线停稳并正式清理')
      }
      quiescent()
      const stable = (): void => {
        const current = readRawSource(root)
        if (!sameSource(current.source, first.source) || JSON.stringify(current.stats) !== JSON.stringify(first.stats) || readSyncSettings(captureContinuityConfiguration(root)).configDigest !== config) throw new SyncApplicationError('sync_continuity_unstable', '登记期间stat、Git登记、分支或配置变化')
        assertOriginal(); mutex.assertHeld(); quiescent()
      }
      stable()
      if (saved.record.version === 2 && saved.record.continuity.previousRecordRef.sha256 === input.enabledDigest) {
        const proof = JSON.parse(readRegistrationEvidence(source.commonDir, saved.record.continuity.proofRef, runtime).toString('utf8')) as SourceContinuityProof
        if (proof.operationId !== input.operationId || proof.inputId !== input.inputId || proof.operationRevision !== input.revision || JSON.stringify(proof.observed) !== JSON.stringify(first.stats) || JSON.stringify(proof.previousDevices) !== JSON.stringify(input.previousDevices)) throw new SyncApplicationError('sync_continuity_stale', '已有登记与本次显式证明不一致')
        const control = store.readPhysicalControl(source)
        if (control.control !== 'pause') throw new SyncApplicationError('sync_continuity_already_registered', '已登记且已恢复运行，请读取当前状态，不重复登记')
        return { source, proofRef: saved.record.continuity.proofRef, enabledDigest: saved.digest, status: 'already_registered', control }
      }
      if (saved.digest !== input.enabledDigest) throw new SyncApplicationError('sync_source_registration_stale', 'enabled原字节SHA已变化')
      const previousRecordRef = writeRegistrationEvidence(source.commonDir, saved.bytes, runtime)
      const previousControl = store.readPhysicalControl(source)
      const control = previousControl.control === 'pause' ? previousControl : store.requestPhysicalControl(source, 'pause', previousControl.revision)
      stable()
      if (store.readPhysicalControl(source).revision !== control.revision || store.readPhysicalControl(source).control !== 'pause') throw new SyncApplicationError('sync_continuity_stale', '物理暂停CAS在登记期间变化')
      const proof: SourceContinuityProof = { version: 1, operationId: input.operationId, inputId: input.inputId, operationRevision: input.revision, source, observed: first.stats, previousDevices: input.previousDevices, previousRecordRef, enabledDigest: saved.digest, configDigest: config, pausedControlRevision: control.revision, registeredAtMs: Date.now() }
      const proofRef = writeRegistrationEvidence(source.commonDir, Buffer.from(JSON.stringify(proof)), runtime)
      stable()
      writeEnabledRecord(path, { ...saved.record, version: 2, continuity: { version: 1, proofRef, previousRecordRef } }, saved.digest)
      return { source, proofRef, enabledDigest: readEnabledRecord(path)!.digest, status: 'registered', control }
    } finally { mutex.release() }
  })
}

let syncServicesOnline = false
/** 启动只恢复本机明确 enable 记录，不遍历工作树自动授予授权。 */
export async function startConfiguredSyncServices(root: string): Promise<void> {
  syncServicesOnline = true
  const runtime = join(runtimeRoot(root), 'sync')
  if (!existsSync(runtime)) return
  for (const record of enabledSources(runtime)) {
    if (record.source.repositoryId !== identifyWorktree(root).repositoryId) continue
    await (await configuredSyncApplication(record.source.canonicalRoot, record.source)).startService()
  }
}
export async function closeConfiguredSyncServices(): Promise<void> {
  syncServicesOnline = false
  await Promise.all([...applicationOwners.values()].map(application => application.stopService()))
}
