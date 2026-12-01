import { createHash } from 'node:crypto'
import type { SyncOperation, SyncDispatchEnvelope } from './operation-types.js'
import { applyComponentMigrations, type ComponentMigration, type SessionProtocol } from '@spexcode/session-protocol'

export const SYNC_COMPONENT = 'spec-sync'
export const SYNC_COORDINATOR_ADDRESS = 'spec-sync-coordinator'
export const syncCoordinatorAddress = (repositoryId: string): string => `spec-sync-coordinator-${createHash('sha256').update(repositoryId).digest('hex')}`
export function syncSemanticDigest(input: Pick<SyncOperation, 'input' | 'origin' | 'requestBlob' | 'policyDigest' | 'scope' | 'retryOf' | 'baselineSelection' | 'recordUnverifiedCoverage' | 'automaticSourceAdoption' | 'inheritRetryBudget' | 'managedQuotaRetry' | 'model'>): string {
  const identity = {
    inputId: input.input.id,
    source: input.input.source,
    origin: input.origin,
    requestBlob: input.requestBlob?.sha256 ?? null,
    policyDigest: input.policyDigest,
    paths: [...new Set(input.scope.paths)].sort(),
    ...(input.baselineSelection ? {
      baselineSelectionDigest: input.baselineSelection.digest,
      contractIds: [...new Set(input.scope.contractIds)].sort(),
      flowIds: [...new Set(input.scope.flowIds)].sort(),
    } : {}),
    retryOf: input.retryOf ?? null,
    ...(input.recordUnverifiedCoverage ? { recordUnverifiedCoverage: true } : {}),
    ...(input.automaticSourceAdoption ? { automaticSourceAdoption: input.automaticSourceAdoption } : {}),
    ...(input.inheritRetryBudget ? { handoffModel: input.model } : {}),
    ...(input.managedQuotaRetry ? { quotaSuccessor: input.model } : {}),
  }
  return createHash('sha256').update(JSON.stringify(identity, (_key, entry: unknown) => entry && typeof entry === 'object' && !Array.isArray(entry) ? Object.fromEntries(Object.entries(entry).sort(([a], [b]) => a.localeCompare(b))) : entry)).digest('hex')
}
export const SYNC_MIGRATIONS: readonly ComponentMigration[] = [{ version: 1, sql: `
CREATE TABLE sync_operations (
 id TEXT PRIMARY KEY, ingress_key TEXT NOT NULL UNIQUE, ingress_aliases_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(ingress_aliases_json)), payload_digest TEXT NOT NULL UNIQUE,
 repository_id TEXT NOT NULL, source_key TEXT NOT NULL, source_root TEXT NOT NULL,
 generation INTEGER NOT NULL, phase TEXT NOT NULL, control TEXT NOT NULL,
 current_attempt_id TEXT, updated_at_ms INTEGER NOT NULL, record_json TEXT NOT NULL CHECK(json_valid(record_json))
) STRICT;
CREATE INDEX sync_operations_recovery ON sync_operations(phase,updated_at_ms);
CREATE INDEX sync_operations_source ON sync_operations(repository_id,source_root,generation);
CREATE TABLE sync_attempts (
 id TEXT PRIMARY KEY, operation_id TEXT NOT NULL REFERENCES sync_operations(id), number INTEGER NOT NULL,
 generation INTEGER NOT NULL, dispatch_key TEXT NOT NULL UNIQUE, session_create_key TEXT NOT NULL UNIQUE,
 status TEXT NOT NULL, expires_at_ms INTEGER NOT NULL, record_json TEXT NOT NULL CHECK(json_valid(record_json)),
 UNIQUE(operation_id,number)
) STRICT;
CREATE INDEX sync_attempts_recovery ON sync_attempts(status,expires_at_ms);
CREATE TABLE sync_leases (
 repository_id TEXT NOT NULL, resource_key TEXT NOT NULL, generation INTEGER NOT NULL,
 token TEXT, operation_id TEXT REFERENCES sync_operations(id), attempt_id TEXT REFERENCES sync_attempts(id),
 expires_at_ms INTEGER, PRIMARY KEY(repository_id,resource_key)
) STRICT;
CREATE INDEX sync_leases_owner ON sync_leases(token);
CREATE TABLE sync_apply_journals (
 id TEXT PRIMARY KEY, operation_id TEXT NOT NULL REFERENCES sync_operations(id), attempt_id TEXT NOT NULL REFERENCES sync_attempts(id),
 effect_key TEXT NOT NULL UNIQUE, payload_digest TEXT NOT NULL, status TEXT NOT NULL,
 receipt_id TEXT UNIQUE, record_json TEXT NOT NULL CHECK(json_valid(record_json))
) STRICT;
CREATE INDEX sync_apply_journals_recovery ON sync_apply_journals(status);
CREATE TABLE sync_baseline_pairs (
 id TEXT PRIMARY KEY, repository_id TEXT NOT NULL, source_key TEXT NOT NULL,
 receipt_id TEXT NOT NULL REFERENCES sync_apply_journals(receipt_id), settled_at_ms INTEGER NOT NULL,
 record_json TEXT NOT NULL CHECK(json_valid(record_json))
) STRICT;
CREATE INDEX sync_baseline_pairs_source ON sync_baseline_pairs(repository_id,source_key,settled_at_ms);
` }, { version: 2, sql: `
CREATE TABLE sync_resources (
 id TEXT PRIMARY KEY, operation_id TEXT NOT NULL REFERENCES sync_operations(id),
 attempt_id TEXT NOT NULL REFERENCES sync_attempts(id), generation INTEGER NOT NULL,
 resource_key TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('verification','native_session')),
 input_id TEXT NOT NULL, candidate_digest TEXT, payload_digest TEXT NOT NULL,
 phase TEXT NOT NULL CHECK(phase IN ('planned','created','terminal','removed')),
 checkpoint_sha TEXT NOT NULL, created_at_ms INTEGER NOT NULL, updated_at_ms INTEGER NOT NULL,
 record_json TEXT NOT NULL CHECK(json_valid(record_json)), UNIQUE(attempt_id,resource_key)
) STRICT;
CREATE INDEX sync_resources_recovery ON sync_resources(operation_id,attempt_id) WHERE phase!='removed';
` }, { version: 3, sql: 'SELECT 1; -- requestBlob is an optional immutable user-input reference in operation record_json; old writers must refuse this component version.' }, { version: 4, sql: 'SELECT 1; -- planBlob pins the immutable policy bytes in operation record_json; old writers must refuse this component version.' }, { version: 5, sql: 'SELECT 1; -- origin participates in admission identity; dispatch is routed to repository-scoped protocol addresses.', afterApply: { key: 'spec-sync-repository-dispatch-v1', run(tx) {
  const pending = tx.query('SELECT message_id,kind,body,headers_json,sender_session_id,protocol_version FROM protocol_messages WHERE target_session_id=? AND dequeued_at_ms IS NULL ORDER BY enqueue_seq', SYNC_COORDINATOR_ADDRESS)
  for (const row of pending) {
    const envelope = JSON.parse(Buffer.from(row.body as Uint8Array).toString('utf8')) as SyncDispatchEnvelope
    const stored = tx.query('SELECT repository_id,record_json FROM sync_operations WHERE id=?', envelope.operationId)[0]
    if (!stored) throw new Error('SYNC_DISPATCH_BINDING: legacy operation missing')
    const operation = JSON.parse(String(stored.record_json)) as SyncOperation
    if (row.kind !== 'sync.dispatch.v1' || envelope.version !== 1 || envelope.type !== 'sync.dispatch' || operation.dispatchMessageId !== row.message_id || envelope.inputId !== operation.input.id || stored.repository_id !== operation.input.source.repositoryId) throw new Error('SYNC_DISPATCH_BINDING: legacy dispatch differs from operation')
    const address = syncCoordinatorAddress(operation.input.source.repositoryId)
    tx.initialize(address)
    tx.dequeue(SYNC_COORDINATOR_ADDRESS, String(row.message_id))
    const migrated = tx.enqueue(address, { kind: String(row.kind), body: row.body as Uint8Array, headers: JSON.parse(String(row.headers_json)) as Record<string,string>, senderSessionId: row.sender_session_id === null ? null : String(row.sender_session_id), protocolVersion: Number(row.protocol_version), idempotencyKey: `sync-route-v5-${row.message_id}` })
    operation.dispatchMessageId = migrated.messageId; operation.revision++
    tx.exec('UPDATE sync_operations SET record_json=? WHERE id=?', JSON.stringify(operation), operation.id)
  }
} } }, { version: 6, sql: `ALTER TABLE sync_operations ADD COLUMN semantic_digest TEXT;
CREATE INDEX sync_operations_semantic ON sync_operations(semantic_digest);`, afterApply: { key: 'spec-sync-semantic-admission-v1', run(tx) {
  for (const row of tx.query('SELECT id,record_json FROM sync_operations')) {
    const operation = JSON.parse(String(row.record_json)) as SyncOperation
    tx.exec('UPDATE sync_operations SET semantic_digest=? WHERE id=?', syncSemanticDigest(operation), operation.id)
  }
} } }, { version: 7, sql: `ALTER TABLE sync_operations ADD COLUMN normalized_semantic_digest TEXT;
CREATE INDEX sync_operations_normalized_semantic ON sync_operations(normalized_semantic_digest);
CREATE TABLE sync_ingress_receipts (
 ingress_key TEXT PRIMARY KEY, operation_id TEXT NOT NULL REFERENCES sync_operations(id),
 payload_digest TEXT NOT NULL, record_json TEXT NOT NULL CHECK(json_valid(record_json))
) STRICT;` }, { version: 8, sql: 'SELECT 1; -- P3 behavior authorization, scoped decision history and retired IDs require this writer generation; old writers must refuse.' }, { version: 9, sql: 'SELECT 1; -- P3 exact structured decision authority and stable post-settlement decision identity require this writer generation.' }, { version: 10, sql: `
CREATE TABLE sync_observer_health (scope_key TEXT PRIMARY KEY, record_json TEXT NOT NULL CHECK(json_valid(record_json))) STRICT;
CREATE TABLE sync_physical_controls (scope_key TEXT PRIMARY KEY, record_json TEXT NOT NULL CHECK(json_valid(record_json))) STRICT;
CREATE TABLE sync_baseline_heads (source_key TEXT NOT NULL, resource_key TEXT NOT NULL, pair_id TEXT REFERENCES sync_baseline_pairs(id), legacy_reason TEXT, PRIMARY KEY(source_key,resource_key)) STRICT;
CREATE TABLE sync_observations (id TEXT PRIMARY KEY, source_key TEXT NOT NULL, operation_id TEXT REFERENCES sync_operations(id), record_json TEXT NOT NULL CHECK(json_valid(record_json))) STRICT;
`, afterApply: { key: 'spec-sync-resource-frontier-v1', run(tx) {
  const pairs = tx.query('SELECT record_json FROM sync_baseline_pairs').map(row => JSON.parse(String(row.record_json)) as import('./operation-types.js').BaselinePair)
  const journals = tx.query('SELECT record_json FROM sync_apply_journals').map(row => JSON.parse(String(row.record_json)) as import('./operation-types.js').ApplyJournal)
  const operations = tx.query('SELECT record_json FROM sync_operations').map(row => JSON.parse(String(row.record_json)) as SyncOperation)
  for (const journal of journals) {
    const attempt = tx.query('SELECT operation_id,generation FROM sync_attempts WHERE id=?', journal.attemptId)[0]
    if (!attempt || attempt.operation_id !== journal.operationId || Number(attempt.generation) !== journal.generation || !operations.some(operation => operation.id === journal.operationId)) throw new Error('SYNC_MIGRATION_RECOVERY_INVALID: frozen journal has no matching operation/attempt generation')
  }
  const stable = (value: unknown): string => createHash('sha256').update(JSON.stringify(value, (_key, entry: unknown) => entry && typeof entry === 'object' && !Array.isArray(entry) ? Object.fromEntries(Object.entries(entry).sort(([a], [b]) => a.localeCompare(b))) : entry)).digest('hex')
  const pairById = new Map(pairs.map(pair => [pair.id, pair]))
  const operationById = new Map(operations.map(operation => [operation.id, operation]))
  const settledByReceipt = new Map(journals.flatMap(journal => journal.status === 'settled' && journal.receipt ? [[journal.receipt.id, journal] as const] : []))
  const causalScopes = (pair: typeof pairs[number]): import('./operation-types.js').SyncScope[] => {
    const sourceKey = stable(pair.source), scopes: import('./operation-types.js').SyncScope[] = [], seen = new Set<string>()
    const visit = (current: typeof pair): void => {
      if (seen.has(current.id) || stable(current.source) !== sourceKey) return
      seen.add(current.id)
      const journal = settledByReceipt.get(current.receiptId)
      if (!journal) return
      const operation = operationById.get(journal.operationId)!
      scopes.push(current.coveredScope, operation.scope)
      const prior = operation.previousBaselinePair ? pairById.get(operation.previousBaselinePair.id) : undefined
      if (prior) for (const ancestor of pairs) if (ancestor.receiptId === prior.receiptId && stable(ancestor.source) === sourceKey) visit(ancestor)
    }
    visit(pair)
    return scopes
  }
  const uncertain = new Map<string, { sourceKey: string; resourceKey: string; reason: string }>()
  const groups = new Map<string, { sourceKey: string; resourceKey: string; pairs: typeof pairs }>()
  for (const pair of pairs) {
    const journal = journals.find(item => item.receipt?.id === pair.receiptId && item.status === 'settled')
    const sourceKey = stable(pair.source)
    if (!journal) {
      for (const resourceKey of [...pair.coveredScope.paths.map(path => `path:${path}`), ...pair.coveredScope.contractIds.map(id => `contract:${id}`), ...pair.coveredScope.flowIds.map(id => `flow:${id}`)]) uncertain.set(`${sourceKey}:${resourceKey}`, { sourceKey, resourceKey, reason: 'P3 history has no settled journal proving actual resource delivery' })
      continue
    }
    const kindScopes = causalScopes(pair)
    const retiredKeys = (pair.retiredIds ?? []).filter(id => !operations.find(item => item.id === journal.operationId)?.previousBaselinePair?.retiredIds?.includes(id)).flatMap(id => {
      const keys = [...(kindScopes.some(scope => scope.flowIds.includes(id)) ? [`flow:${id}`] : []), ...(kindScopes.some(scope => scope.contractIds.includes(id)) ? [`contract:${id}`] : [])]
      if (keys.length) return keys
      for (const resourceKey of [`flow:${id}`, `contract:${id}`]) uncertain.set(`${sourceKey}:${resourceKey}`, { sourceKey, resourceKey, reason: 'P3 retirement kind has no covered scope evidence' })
      return []
    })
    const keys = [...journal.plan.files.map(file => `path:${file.path}`), ...pair.coveredScope.contractIds.map(id => `contract:${id}`), ...pair.coveredScope.flowIds.map(id => `flow:${id}`), ...retiredKeys]
    for (const resourceKey of new Set(keys)) {
      const key = `${sourceKey}:${resourceKey}`, group = groups.get(key) ?? { sourceKey, resourceKey, pairs: [] }
      group.pairs.push(pair); groups.set(key, group)
    }
  }
  const predecessors = (pair: typeof pairs[number]): string[] => {
    const journal = journals.find(item => item.receipt?.id === pair.receiptId), operation = operations.find(item => item.id === journal?.operationId)
    const prior = operation?.previousBaselinePair?.id
    return prior ? [prior] : []
  }
  const follows = (later: typeof pairs[number], earlier: typeof pairs[number], seen = new Set<string>()): boolean => {
    if (seen.has(later.id)) return false
    seen.add(later.id)
    for (const id of predecessors(later)) {
      const prior = pairs.find(item => item.id === id)
      if (id === earlier.id || prior?.receiptId === earlier.receiptId || prior && follows(prior, earlier, seen)) return true
    }
    return false
  }
  for (const group of groups.values()) {
    const candidates = group.pairs.filter(pair => !group.pairs.some(other => other.id !== pair.id && follows(other, pair)))
    const receiptGroups = new Map<string, typeof pairs>()
    for (const pair of candidates) receiptGroups.set(pair.receiptId, [...(receiptGroups.get(pair.receiptId) ?? []), pair])
    const byReceipt = [...receiptGroups.values()].flatMap(group => {
      if (group.length === 1) return group
      const publication = group.filter(pair => pair.sourceInput.id === pair.verifiedDelivery.id && stable(pair.source) === stable(pair.verifiedDelivery.source))
      return publication.length === 1 ? publication : group
    })
    tx.exec('INSERT INTO sync_baseline_heads(source_key,resource_key,pair_id,legacy_reason) VALUES(?,?,?,?)', group.sourceKey, group.resourceKey, byReceipt.length === 1 ? byReceipt[0].id : null, byReceipt.length === 1 ? null : 'P3 frontier order cannot be proven by frozen predecessor chain')
  }
  for (const entry of uncertain.values()) tx.exec('INSERT INTO sync_baseline_heads(source_key,resource_key,pair_id,legacy_reason) VALUES(?,?,NULL,?) ON CONFLICT(source_key,resource_key) DO UPDATE SET legacy_reason=excluded.legacy_reason', entry.sourceKey, entry.resourceKey, entry.reason)
} } }, { version: 11, sql: 'SELECT 1; -- Grouped immutable history requests require this writer generation; old writers must refuse without discarding request authority.' }, { version: 12, sql: 'SELECT 1; -- Exact historical identity restoration and current per-ID retirement heads require this writer generation.' }, { version: 13, sql: 'SELECT 1; -- Immutable operation model selection requires this writer generation; old writers must not derive retries with another model.' }, { version: 14, sql: 'SELECT 1; -- Commit-bound input and partitioned execution/review require this writer generation; old writers must not admit worktree saves or ignore partition evidence.' }, { version: 15, sql: 'SELECT 1; -- Explicit unlimited operation budgets and nullable total deadlines require this writer generation; old writers must refuse.' }, { version: 16, sql: 'SELECT 1; -- ZCode namespaced structured execution and native frozen proofs require this writer generation; old writers must refuse.' }, { version: 17, sql: 'SELECT 1; -- Nullable model call deadlines require structured execution v5; old writers must refuse.' }, { version: 18, sql: 'SELECT 1; -- Native worktree stage seeds and actual Git candidate import require structured execution v6; old writers must refuse.' }, { version: 19, sql: 'SELECT 1; -- Frozen ZCode noninteractive tool policies and native plan v2 require this writer generation; old writers must refuse.' }, { version: 20, sql: 'SELECT 1; -- Explicit source continuity and enabled record v2 require this writer generation; old writers must refuse.' }, { version: 21, sql: 'SELECT 1; -- Typed checkpoint artifacts separate rejected UTF8 finals from authoritative JSON stages; old writers must refuse.' }, { version: 22, sql: 'SELECT 1; -- Owner-scoped Git draft continuation and proven-stopped native RPC failure retry require this writer generation; old writers must refuse.' }, { version: 23, sql: 'SELECT 1; -- P0 purpose-scoped Git drafts, authenticated Native material and exact analysis continuation require this writer generation; old writers must refuse before dispatch.' }, { version: 24, sql: 'SELECT 1; -- Native CLI configuration v1 and actual per-turn provider/model witnesses require this writer generation; old writers must refuse before dispatch.' }, { version: 25, sql: 'SELECT 1; -- Explicit P0 Git JSON context transport requires this writer generation; old writers must refuse before dispatch.' }, { version: 26, sql: 'SELECT 1; -- Exact stopped ZCode failure Git material observation and newer authenticated draft selection require this writer generation; old writers must refuse before dispatch.' }, { version: 27, sql: 'SELECT 1; -- Authenticated stopped physical JSON draft material requires this writer generation; old writers must refuse before dispatch.' }, { version: 28, sql: 'SELECT 1; -- Exact analysis-only P0 partition coverage in a persisted P1 aggregate requires this writer generation; old writers must refuse before dispatch.' }, { version: 29, sql: 'SELECT 1; -- Frozen native P1 generation test-binding guidance requires this writer generation; old writers must refuse before dispatch.' }, { version: 30, sql: 'SELECT 1; -- Frozen native P1 flow binding guidance requires this writer generation; old writers must refuse before writing or dispatch.' }, { version: 31, sql: 'SELECT 1; -- Frozen native P1 review test-binding guidance requires this writer generation; old writers must refuse before writing or dispatch.' }, { version: 32, sql: 'SELECT 1; -- Remote verification v2 target, effect receipts, closed drain and staging settlement require this writer generation; old writers must refuse.' }, { version: 33, sql: 'SELECT 1; -- Frozen P1 v5 readonly fact repair capability requires this writer generation; old writers must refuse before writing or dispatch.' }, // dead-words-ok: 已发布迁移 SQL 受 checksum 绑定，历史版本原文必须逐字保持。
{ version: 34, sql: `
CREATE INDEX sync_observations_committed_frontiers ON sync_observations(
 source_key,json_extract(record_json,'$.input.id'),json_extract(record_json,'$.latestDifferenceDigest'),json_extract(record_json,'$.outcome')
) WHERE json_extract(record_json,'$.input.captureKind')='commit'
 AND json_extract(record_json,'$.failure') IS NULL AND json_extract(record_json,'$.outcome')!='blocked';
` }, { version: 35, sql: 'SELECT 1; -- Protect frozen discovery packing and cross-operation approved P0 provenance from older writers.' },
{ version: 36, sql: 'SELECT 1; -- Protect P0 draft coverage guidance frozen before dispatch from older writers.' },
{ version: 37, sql: 'SELECT 1; -- Protect P0 review path preflight guidance frozen before dispatch from older writers.' },
{ version: 38, sql: 'SELECT 1; -- Protect replacement admission for unclaimed superseded committed initializations from older writers.' },
{ version: 39, sql: 'SELECT 1; -- Protect frozen stopped P0 Git draft material from older writers.' },
{ version: 40, sql: 'SELECT 1; -- Protect Grok native worktree operations and settled evidence from older writers.' },
{ version: 41, sql: 'SELECT 1; -- Protect Cursor ACP native worktree operations and settled evidence from older writers.' },
{ version: 42, sql: 'SELECT 1; -- Protect cross-operation approved P1 partition provenance from older writers.' },
{ version: 43, sql: 'SELECT 1; -- Protect explicit readonly coverage choices and their verification evidence from older writers.' },
{ version: 44, sql: 'SELECT 1; -- Protect frozen P0 analysis acceptance basis preflight from older writers.' },
{ version: 45, sql: 'SELECT 1; -- Protect publication parents bound to actual source heads or settled delivery receipts from older writers.' },
{ version: 46, sql: `
CREATE INDEX sync_operations_automatic_adoption_parent ON sync_operations(source_key,json_extract(record_json,'$.deliveryPlan.baseCommit'),generation)
 WHERE json_extract(record_json,'$.automaticSourceAdoption')='canonical-source-v1';
CREATE INDEX sync_attempts_publication_parent ON sync_attempts(json_extract(record_json,'$.publicationBase.parentCommit'),operation_id)
 WHERE status='settled';
CREATE INDEX sync_apply_journals_operation ON sync_apply_journals(operation_id,attempt_id,status);
` }, { version: 47, sql: 'SELECT 1; -- Protect frozen full-graph verification context from older writers.' },
{ version: 48, sql: 'SELECT 1; -- Protect frozen P0 current-author direction guidance and its actual reviewed version from older writers.' },
{ version: 49, sql: 'SELECT 1; -- Protect the observation baseline summary read by committed frontier consumption from older writers.' },
{ version: 50, sql: 'SELECT 1; -- Protect exact adopted historical unexecuted coverage evidence from older writers.' },
{ version: 51, sql: 'SELECT 1; -- Protect exact mixed candidate review continuation and owner-scoped contract omission repair from older writers.' },
{ version: 52, sql: 'SELECT 1; -- Protect diagnostic-only GAP reviews and owner-scoped GAP repair references from older writers.' },
{ version: 53, sql: 'SELECT 1; -- Protect explicit model handoff with inherited retry budgets and candidate review provenance from older writers.' },
{ version: 54, sql: 'SELECT 1; -- Protect frozen stopped candidate review draft evidence from older writers.' },
{ version: 55, sql: 'SELECT 1; -- Protect the frozen P1 repair diagnostics prompt projection from older writers.' },
{ version: 56, sql: 'SELECT 1; -- Protect the frozen P0 exact changed-path preflight from older writers.' },
{ version: 57, sql: 'SELECT 1; -- Protect the frozen Native parent-interface review prompt from older writers.' },
{ version: 58, sql: 'SELECT 1; -- Protect frozen Native parent-interface review-only binding repair.' },
{ version: 59, sql: 'SELECT 1; -- Protect frozen P1 inheritance of reviewed authored parent obligations.' },
{ version: 60, sql: 'SELECT 1; -- Protect the frozen P1 cold draft repair diagnostic disposition.' },
{ version: 61, sql: 'SELECT 1; -- Protect frozen P0 review coverage preflight prompts.' },
{ version: 62, sql: 'SELECT 1; -- Protect frozen Claude P0 physical draft material from older writers.' },
{ version: 63, sql: 'SELECT 1; -- Protect settled ZCode P1 review-only continuation and its reserved requests from older writers.' },
{ version: 64, sql: 'SELECT 1; -- Protect P0 review-only continuation across formal retries from older writers.' },
{ version: 65, sql: 'SELECT 1; -- Protect a pending operator P0 review challenge from older writers.' },
{ version: 66, sql: 'SELECT 1; -- Protect frozen stopped ZCode P0 commits from exact cancelled turns.' },
{ version: 67, sql: 'SELECT 1; -- Protect P0 challenges with frozen required review evidence paths.' },
{ version: 68, sql: 'SELECT 1; -- Protect stopped ZCode P1 author draft material and its reserved requests.' },
{ version: 69, sql: 'SELECT 1; -- Protect P1 stopped ZCode draft material across a formal provider retry.' },
{ version: 70, sql: 'SELECT 1; -- Protect P1 review-only continuation and quota-aware stopped draft selection.' },
{ version: 71, sql: 'SELECT 1; -- Protect frozen LLM Manager routes and quota-authorized retries.' },
{ version: 72, sql: 'SELECT 1; -- Protect the frozen P0 review duplicate preflight prompt.' },
{ version: 73, sql: 'SELECT 1; -- Protect the Manager route frozen with each new native dispatch.' },
{ version: 74, sql: 'SELECT 1; -- Protect the frozen P0 author evidence preflight.' },
{ version: 75, sql: 'SELECT 1; -- Protect the frozen P1 root applicability guidance.' },
{ version: 76, sql: 'SELECT 1; -- Protect incremental Native P1 draft editing and its reserved requests.' },
{ version: 77, sql: 'SELECT 1; -- Protect settled Manager quota continuation for the same P1 review candidate.' },
{ version: 78, sql: 'SELECT 1; -- Protect the frozen P1 review contract item ID guidance.' },
{ version: 79, sql: 'SELECT 1; -- Protect formal P1 review continuation provenance.' },
{ version: 80, sql: 'SELECT 1; -- Protect pending operator P1 review challenges from older writers.' },
{ version: 81, sql: 'SELECT 1; -- Protect cross-freeze initial bindings and partition applicability evidence.' },
{ version: 82, sql: 'SELECT 1; -- Protect the frozen reviewed owner render base for readonly candidate repair.' },
{ version: 83, sql: 'SELECT 1; -- Protect the frozen compact P1 context transport from older writers.' },
{ version: 84, sql: 'SELECT 1; -- Protect cross-freeze P0 authors authenticated through settled retry ancestry.' },
{ version: 85, sql: 'SELECT 1; -- Protect first partition impact reviews that inherit a settled formal retry source.' },
{ version: 86, sql: 'SELECT 1; -- Protect partition review approvals carried with equivalent visible Git inputs.' },
{ version: 87, sql: 'SELECT 1; -- Protect sealed P1 and prepared writer provenance on a formal pre-candidate retry.' },
{ version: 88, sql: 'SELECT 1; -- Protect the frozen owner scope of deferred P2 implementation diagnostics.' },
{ version: 89, sql: 'SELECT 1; -- Protect scoped P2 mapping repair and its frozen rejected candidate provenance.' },
{ version: 90, sql: 'SELECT 1; -- Protect scoped P2 source repair and its frozen independently reviewed candidate provenance.' },
{ version: 91, sql: 'SELECT 1; -- Protect P2 source repairs bound to frozen cross-partition review and writer provenance.' },
{ version: 92, sql: 'SELECT 1; -- Protect private delivery retries carrying the original fully verified candidate and V3 resource provenance.' },
{ version: 93, sql: 'SELECT 1; -- Protect cross-freeze review evidence that carries a prior approved draft across successive freezes.' },
{ version: 94, sql: 'SELECT 1; -- Protect the frozen repair mode for a retained elaboration draft.' },
{ version: 95, sql: 'SELECT 1; -- Protect inherited P0 approvals with a verified local test impact scope.' },
{ version: 96, sql: 'SELECT 1; -- Protect scoped cross-freeze P1, P2 and candidate review evidence.' },
{ version: 97, sql: 'SELECT 1; -- Protect P1 interface and formal retry authorship lineage across freezes.' },
{ version: 98, sql: 'SELECT 1; -- Protect committed P1 draft material recovered from settled managed Claude quota failures.' },
{ version: 99, sql: 'SELECT 1; -- Protect scoped P0 impact requests binding tests omitted from a mixed Git delta.' },
{ version: 100, sql: 'SELECT 1; -- Protect cross-stage source impact evidence and frozen P1 mixed-delta review scopes.' },
{ version: 101, sql: 'SELECT 1; -- Protect versioned repository-relative test evidence in cross-freeze approval and impact requests.' },
{ version: 102, sql: 'SELECT 1; -- Protect versioned P0 author rules excluding authenticated draft history.' },
{ version: 103, sql: 'SELECT 1; -- Protect reuse checked against Git source deltas and frozen partition dependencies.' },
{ version: 104, sql: 'SELECT 1; -- Protect P0 author rule evidence v2 for authenticated Git draft transport.' }]

/** 升级前以 SQLite online backup 保存一致性旧库；迁移本身由组件事务执行。 */
export async function migrateSyncStore(protocol: SessionProtocol, options: { backupPath?: string } = {}): Promise<number> {
  const version = protocol.withTransaction(tx => Number(tx.query('SELECT MAX(version) AS version FROM schema_migrations WHERE component=?', SYNC_COMPONENT)[0].version ?? 0))
  if (version > SYNC_MIGRATIONS.length) throw new Error(`SYNC_SCHEMA_UNSUPPORTED: generation ${version}`)
  if (version < SYNC_MIGRATIONS.length) {
    await protocol.backupTo(options.backupPath ?? `${protocol.databasePath}.spec-sync-v${version}-${Date.now()}.backup`)
  }
  return applyComponentMigrations(protocol, SYNC_COMPONENT, SYNC_MIGRATIONS)
}
