import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import test from 'node:test'
import { parseFrontmatter, parseParts } from '../spec-source.js'
import { addedVerificationTargetPaths, buildContractGraph, contractDigest, contractImpact, parseContract, projectContractCoverage, validateContractGraph } from './index.js'
import type { Contract, ContractFinding, ContractKind } from './types.js'

const fixtureRoot = resolve(import.meta.dirname, '../../../..', 'spec-cli/test/fixtures/spec-sync/export-repo')
const specPath = '.spec/export/export-contract/spec.md'
const baseline = readFileSync(resolve(fixtureRoot, specPath), 'utf8')
const files = new Map(['src/export.js', 'tests/export.test.mjs'].map((path) => [path, readFileSync(resolve(fixtureRoot, path), 'utf8')]))
const parse = (source = baseline, nodeId = 'export-contract'): Contract => {
  const result = parseContract({ nodeId, path: specPath, source })
  assert.deepEqual(result.findings, [])
  assert.ok(result.contract)
  return result.contract
}
const errors = (findings: ContractFinding[]): ContractFinding[] => findings.filter((finding) => finding.severity === 'error')

test('静态必验入口只定位已登记数组的追加选择器', () => {
  const ids = new Set(['VERIFY-A'])
  const program = (targets: string, ending = 'run(suites)'): string =>
    `const suites = [{ id: 'VERIFY-A', module: 'backend', targets: [${targets}] }]; ${ending}`
  const originals = "'tests/test_a.py::test_old', 'tests/test_b.py'"
  const before = program(originals)
  const after = program(originals + ", 'tests/test_a.py::test_new', 'tests/test_c.py::test_c'")
  assert.deepEqual(addedVerificationTargetPaths(before, after, ids), ['backend/tests/test_a.py', 'backend/tests/test_c.py'])
  const advertised = program("'tests/test_a.py::test_old', 'tests/test_a.py::test_other', 'tests/test_b.py'")
  assert.deepEqual(addedVerificationTargetPaths(advertised, program("'tests/test_a.py', 'tests/test_b.py'"), ids),
    ['backend/tests/test_a.py'])
  assert.equal(addedVerificationTargetPaths(advertised, program("'tests/test_a.py::test_other', 'tests/test_b.py'"), ids), undefined)
  assert.equal(addedVerificationTargetPaths(advertised, program("'tests/test_b.py', 'tests/test_a.py'"), ids), undefined)
  assert.equal(addedVerificationTargetPaths(before, program("'tests/test_a.py', 'tests/test_b.py::test_narrow'"), ids), undefined)
  for (const changed of [
    program("'tests/test_b.py'"),
    program("'tests/test_b.py', 'tests/test_a.py::test_old'"),
    program(originals + ', ...dynamic'),
    program(originals + ", '../outside.py'"),
    program(originals + ", 'tests/test_c.py'", 'skip(suites)'),
    after.replace('VERIFY-A', 'VERIFY-B'),
  ]) assert.equal(addedVerificationTargetPaths(before, changed, ids), undefined)
})

const variant = (name: string): { source: string; files: Map<string, string> } => {
  const root = mkdtempSync(resolve(tmpdir(), 'contract-fixture-'))
  try {
    cpSync(fixtureRoot, root, { recursive: true })
    execFileSync('git', ['-C', root, 'apply', resolve(fixtureRoot, '../variants', `${name}.patch`)])
    return { source: readFileSync(resolve(root, specPath), 'utf8'), files: new Map([...files.keys()].map((path) => [path, readFileSync(resolve(root, path), 'utf8')])) }
  } finally { rmSync(root, { recursive: true, force: true }) }
}
const without = (source: string, kind: ContractKind): string => source.replace(new RegExp(`^### ${kind}\\n[\\s\\S]*?(?=^### |$(?![\\s\\S]))`, 'm'), '')

test('完整真实夹具解析、30格状态事件矩阵和argv绑定，无运行通过投影', () => {
  const contract = parse()
  const graph = buildContractGraph([contract])
  assert.deepEqual(errors(validateContractGraph(graph, { files })), [])
  assert.ok(validateContractGraph(graph, { files }).some((finding) => finding.code === 'semantic-review-required'))
  const coverage = projectContractCoverage(graph)
  assert.equal(coverage.matrix.length, 30)
  assert.ok(coverage.matrix.every((cell) => cell.status === 'bound'))
  assert.ok(coverage.items.every((item) => item.status === 'declared' || item.status === 'bound'))
  const verify = contract.items.find((item) => item.kind === 'VERIFY')!
  assert.equal(verify.kind, 'VERIFY')
  if (verify.kind === 'VERIFY') assert.deepEqual(verify.command, ['node', '--test', 'tests/export.test.mjs'])
})

test('按真实义务ID记录未执行验收，默认严格且已声明的错绑始终阻断', () => {
  const graph = buildContractGraph([parse(without(baseline, 'AC'))])
  const strict = validateContractGraph(graph, { files })
  assert.ok(errors(strict).some(finding => finding.code === 'incomplete-contract' && finding.message.includes(' AC')))
  assert.ok(errors(strict).some(finding => finding.code === 'missing-acceptance' && finding.itemId === 'REQ-EXPORT-01'))

  const recorded = validateContractGraph(graph, { files, recordUnverifiedAcceptance: id => id === 'REQ-EXPORT-01' })
  assert.deepEqual(recorded.filter(finding => finding.code === 'acceptance-not-executed').map(({ itemId, severity }) => ({ itemId, severity })), [{ itemId: 'REQ-EXPORT-01', severity: 'warning' }])
  assert.ok(errors(recorded).some(finding => finding.code === 'missing-acceptance' && finding.itemId === 'RULE-EXPORT-01'))
  assert.ok(!recorded.some(finding => finding.code === 'incomplete-contract'))
  assert.deepEqual(projectContractCoverage(graph).items.find(item => item.id === 'REQ-EXPORT-01')?.acceptanceIds, [])

  const wrongBinding = buildContractGraph([parse(baseline.replace('tests/export.test.mjs#AC-EXPORT-01', 'tests/export.test.mjs#AC-UNDECLARED-01'))])
  const bindingErrors = errors(validateContractGraph(wrongBinding, { files, recordUnverifiedAcceptance: () => true }))
  assert.ok(bindingErrors.some(finding => finding.code === 'missing-test-case' && finding.itemId === 'AC-EXPORT-01'))
})

test('一次覆盖投影只索引一次阻塞引用', () => {
  const graph = buildContractGraph([parse(variant('missing-policy').source)])
  const req = graph.items.get('REQ-EXPORT-01')
  assert.ok(req?.kind === 'REQ')
  const dependencies = req.dependsOn
  let reads = 0
  Object.defineProperty(req, 'dependsOn', {
    get() { reads++; return dependencies },
  })

  const coverage = projectContractCoverage(graph)
  assert.ok(coverage.items.find((item) => item.id === req.id)?.acceptanceIds.length)
  assert.ok(coverage.gaps[0].affectedIds.includes('FLOW-EXPORT-02'))
  assert.equal(reads, 1)
})

test('缺失取消完成分支拒绝；有其他TR不能冒充完整处置', () => {
  const changed = variant('missing-branch')
  const graph = buildContractGraph([parse(changed.source)])
  assert.ok(errors(validateContractGraph(graph, { files })).some((finding) => finding.code === 'missing-event-disposition' && finding.itemId === 'STATE-EXPORT-CANCELLED' && finding.relatedIds?.includes('EVENT-EXPORT-COMPLETE')))
  assert.equal(projectContractCoverage(graph).matrix.filter((cell) => cell.status === 'missing').length, 1)
})

test('未知重试政策只扩散依赖闭包，成功流程保持独立', () => {
  const graph = buildContractGraph([parse(variant('missing-policy').source)])
  const coverage = projectContractCoverage(graph)
  assert.equal(coverage.gaps.length, 1)
  assert.ok(coverage.gaps[0].affectedIds.includes('FLOW-EXPORT-02'))
  assert.ok(coverage.gaps[0].affectedIds.includes('STEP-EXPORT-05'))
  assert.ok(!coverage.gaps[0].affectedIds.includes('FLOW-EXPORT-01'))
  assert.ok(!coverage.gaps[0].affectedIds.includes('STEP-EXPORT-03'))
  const gap = validateContractGraph(graph, { files }).find((finding) => finding.code === 'unresolved-gap')!
  assert.equal(gap.severity, 'error')
  assert.ok(gap.relatedIds?.includes('AC-EXPORT-08'))
})

test('仅TR处置GAP阻塞执行STEP，STEP和STATE导航及FLOW归属不传播', () => {
  const source = baseline.replace('| END | derived:FLOW-EXPORT-01 |', '| STATE-EXPORT-RUNNING | derived:FLOW-EXPORT-01 |')
  for (const [affected, expected] of [
    ['TR-EXPORT-RUNNING-FAIL', ['AC-EXPORT-04', 'STEP-EXPORT-03', 'TR-EXPORT-RUNNING-FAIL']],
    ['STEP-EXPORT-03', ['STEP-EXPORT-03']],
    ['STATE-EXPORT-RUNNING', ['STATE-EXPORT-RUNNING']],
  ] as const) {
    const graph = buildContractGraph([parse(`${source}\n### GAP\n| id | kind | unknown | affects | evidence | decision | source | depends-on |\n|---|---|---|---|---|---|---|---|\n| GAP-EXPORT-DISPOSITION | missing_fact | 该处置政策待决定 | ${affected} | 用户未确认 | 确认该处置政策 | decision:EXPORT-POLICY | - |\n`)])
    const coverage = projectContractCoverage(graph)
    assert.deepEqual(coverage.gaps[0].affectedIds, expected)
    assert.deepEqual(coverage.items.find((item) => item.id === 'STEP-EXPORT-03')!.blockedBy,
      affected === 'STATE-EXPORT-RUNNING' ? [] : ['GAP-EXPORT-DISPOSITION'])
    for (const id of ['STEP-EXPORT-02', 'STEP-EXPORT-04', 'FLOW-EXPORT-01']) {
      assert.deepEqual(coverage.items.find((item) => item.id === id)!.blockedBy, [])
    }
    assert.deepEqual(errors(validateContractGraph(graph, { files })).map((finding) => finding.code), ['unresolved-gap'])
  }
})

test('限定状态STEP只依赖显式TR，不被同EVENT其他状态的GAP污染', () => {
  const source = baseline.replace('| derived:FLOW-EXPORT-01 | RULE-EXPORT-03,RULE-EXPORT-05 |',
    '| derived:FLOW-EXPORT-01 | RULE-EXPORT-03,RULE-EXPORT-05,EVENT-EXPORT-FAIL |')
  const graph = buildContractGraph([parse(`${source}\n### GAP\n| id | kind | unknown | affects | evidence | decision | source | depends-on |\n|---|---|---|---|---|---|---|---|\n| GAP-EXPORT-QUEUED-FAIL | missing_fact | 排队失败处置待决定 | TR-EXPORT-QUEUED-FAIL | 用户未确认 | 确认排队失败处置 | decision:EXPORT-POLICY | - |\n`)])
  const coverage = projectContractCoverage(graph)
  assert.deepEqual(coverage.gaps[0].affectedIds, ['AC-EXPORT-04', 'TR-EXPORT-QUEUED-FAIL'])
  assert.deepEqual(coverage.items.find((item) => item.id === 'STEP-EXPORT-03')!.blockedBy, [])
  assert.deepEqual(errors(validateContractGraph(graph, { files })).map((finding) => finding.code), ['unresolved-gap'])
})

test('完成模式拒绝STEP显式EVENT缺失或错误TR桥接，草稿允许待细化', () => {
  for (const [sourceRef, dependsOn] of [
    ['derived:FLOW-EXPORT-01', 'EVENT-EXPORT-START,EVENT-EXPORT-COMPLETE'],
    ['derived:EVENT-EXPORT-START', 'RULE-EXPORT-03,RULE-EXPORT-04'],
  ]) for (const next of ['STEP-EXPORT-03', 'STEP-EXPORT-03,TR-EXPORT-RUNNING-FAIL', 'STEP-EXPORT-03,STATE-EXPORT-RUNNING']) {
    const source = baseline.replace(/^\| STEP-EXPORT-02 .*$/m,
      `| STEP-EXPORT-02 | FLOW-EXPORT-01 | 开始当前attempt | id,attempt | RUNNING或旧回调原任务 | RULE-EXPORT-03,RULE-EXPORT-04 | ${next} | ${sourceRef} | ${dependsOn} |`)
    const graph = buildContractGraph([parse(source)])
    const findings = errors(validateContractGraph(graph, { files }))
    const eventIds = dependsOn.includes('EVENT-EXPORT-COMPLETE') ? ['EVENT-EXPORT-START', 'EVENT-EXPORT-COMPLETE'] : ['EVENT-EXPORT-START']
    assert.deepEqual(findings.map((finding) => [finding.code, finding.itemId, finding.relatedIds]),
      eventIds.map((id) => ['step-event-disposition-missing', 'STEP-EXPORT-02', [id]]))
    assert.deepEqual(errors(validateContractGraph(graph, { files, mode: 'draft' })), [])
  }
})

test('STEP的next、depends-on和直接TR来源均可声明匹配EVENT处置', () => {
  for (const [next, sourceRef, dependsOn] of [
    ['STEP-EXPORT-03,TR-EXPORT-QUEUED-START', 'derived:FLOW-EXPORT-01', 'EVENT-EXPORT-START'],
    ['STEP-EXPORT-03', 'derived:FLOW-EXPORT-01', 'EVENT-EXPORT-START,TR-EXPORT-QUEUED-START'],
    ['STEP-EXPORT-03,TR-EXPORT-QUEUED-START', 'derived:EVENT-EXPORT-START', 'RULE-EXPORT-03'],
    ['STEP-EXPORT-03', 'derived:TR-EXPORT-QUEUED-START', 'EVENT-EXPORT-START'],
    ['STEP-EXPORT-03', 'derived:TR-EXPORT-QUEUED-START', 'RULE-EXPORT-03'],
  ]) {
    const source = baseline.replace(/^\| STEP-EXPORT-02 .*$/m,
      `| STEP-EXPORT-02 | FLOW-EXPORT-01 | 开始当前attempt | id,attempt | RUNNING或旧回调原任务 | RULE-EXPORT-03,RULE-EXPORT-04 | ${next} | ${sourceRef} | ${dependsOn} |`)
    const graph = buildContractGraph([parse(source)])
    assert.deepEqual(errors(validateContractGraph(graph, { files })), [])
  }
})

test('下载权限冲突留给真实运行和语义层，结构检查不伪检测', () => {
  const changed = variant('conflicting-download')
  assert.deepEqual(errors(validateContractGraph(buildContractGraph([parse(changed.source)]), { files: changed.files })), [])
  assert.notEqual(changed.files.get('src/export.js'), files.get('src/export.js'))
})

test('raw及REQ-only可细化，final另报incomplete，未启用节点不创建契约', () => {
  const raw = '---\ncontract-schema: sync-v1\n---\n## raw source\n支持计算\n'
  const contract = parse(raw)
  assert.equal(contract.rawSource, '支持计算')
  assert.deepEqual(validateContractGraph(buildContractGraph([contract]), { mode: 'draft' }), [])
  assert.ok(validateContractGraph(buildContractGraph([contract])).some((finding) => finding.code === 'incomplete-contract'))
  const reqOnly = baseline.slice(0, baseline.indexOf('### RULE'))
  assert.equal(parse(reqOnly).items.length, 1)
  assert.deepEqual(parseContract({ nodeId: 'legacy', path: 'spec.md', source: '# legacy' }), { contract: null, findings: [] })
})

test('围栏、转义pipe、code spans、CRLF共享纯正文解析，行号定位真实源', () => {
  const source = baseline.replace('### REQ', '~~~~markdown\n### REQ\n| bogus |\n```\n~~~~\n\n### REQ').replace('遵守显式演示政策', '文本\\|值和 ``a|b``').replace(/\n/g, '\r\n')
  const contract = parse(source)
  const req = contract.items.find((item) => item.kind === 'REQ')!
  if (req.kind === 'REQ') assert.equal(req.constraints, '文本|值和 ``a|b``')
  assert.equal(parseFrontmatter(source).fm['contract-schema'], 'sync-v1')
  assert.ok(parseParts(parseFrontmatter(source).body)?.rawSource.includes('用户可以'))
  assert.equal(source.split('\r\n')[req.line - 1].split('|')[1].trim(), req.id)
})

test('列数、来源、bool、argv、仓库路径、空表和多文件治理快速拒绝', () => {
  for (const [source, code] of [
    [baseline.replace('| id | goal |', '| id | nope |'), 'table-header'],
    [baseline.replace('user:raw', 'invented:raw'), 'invalid-source'],
    [baseline.replace('| true | false |', '| yes | false |'), 'invalid-boolean'],
    [baseline.replace('["node","--test","tests/export.test.mjs"]', 'node --test tests/export.test.mjs'), 'invalid-command'],
    [baseline.replace('["node","--test","tests/export.test.mjs"]', '["sh","-c","node --test tests/export.test.mjs"]'), 'shell-command'],
    [baseline.replace('tests/export.test.mjs#AC-EXPORT-01', '../tests/export.test.mjs#AC-EXPORT-01'), 'invalid-test-binding'],
    [baseline.replace('  - src/export.js#ExportService', '  - src/export.js#ExportService\n  - src/other.js#Other'), 'multiple-governed-files'],
    [baseline.replace(/^\| VERIFY-EXPORT-01 .*\n/m, ''), 'empty-table'],
  ]) {
    const result = parseContract({ nodeId: 'export-contract', path: specPath, source })
    assert.equal(result.contract, null, code)
    assert.ok(result.findings.some((finding) => finding.code === code), code)
  }
})

test('代码来源解析保留仓库相对文件路径，可选的符号不得为空', () => {
  for (const ref of ['src/pkg/module.py', 'src/export.js#ExportService']) {
    const contract = parse(baseline.replace('decision:EXPORT-POLICY | REQ-EXPORT-01', `code:${ref} | REQ-EXPORT-01`))
    const rule = contract.items.find(item => item.id === 'RULE-EXPORT-01')
    assert.ok(rule?.kind === 'RULE')
    assert.deepEqual(rule.source, { kind: 'code', ref })
  }
  for (const ref of ['src/pkg/module.py#', '#ExportService', '/src/pkg/module.py', 'src/../module.py', 'src/pkg/', 'src/*.py']) {
    const source = baseline.replace('decision:EXPORT-POLICY | REQ-EXPORT-01', `code:${ref} | REQ-EXPORT-01`)
    const result = parseContract({ nodeId: 'export-contract', path: specPath, source })
    assert.equal(result.contract, null, ref)
    assert.deepEqual(result.findings.map(finding => finding.code), ['invalid-source'], ref)
  }
})

test('ID全局唯一、引用类型/归属、依赖循环；正常失败重试业务循环合法', () => {
  const contract = parse()
  assert.ok(buildContractGraph([contract, { ...contract, nodeId: 'copy', path: 'copy/spec.md' }]).findings.some((finding) => finding.code === 'duplicate-id'))
  const wrongType = parse(baseline.replace('| REQ-EXPORT-01 | 所有者,worker |', '| RULE-EXPORT-01 | 所有者,worker |'))
  assert.ok(validateContractGraph(buildContractGraph([wrongType])).some((finding) => finding.code === 'reference-kind'))
  const cycle = structuredClone(contract)
  const req = cycle.items.find((item) => item.kind === 'REQ')!
  if (req.kind === 'REQ') req.dependsOn = ['RULE-EXPORT-01']
  assert.ok(validateContractGraph(buildContractGraph([cycle])).some((finding) => finding.code === 'dependency-cycle'))
  assert.ok(!validateContractGraph(buildContractGraph([contract])).some((finding) => finding.code === 'dependency-cycle'))
  const bad = parse(baseline.replace('| export-contract | decision:', '| other-node | decision:'))
  assert.ok(validateContractGraph(buildContractGraph([bad])).some((finding) => finding.code === 'rule-authority'))
})

 test('无文件context明确未验证；真实测试标题/argv/治理文件必须匹配', () => {
  const graph = buildContractGraph([parse()])
  assert.ok(validateContractGraph(graph).some((finding) => finding.code === 'bindings-unverified'))
  const missing = new Map(files)
  missing.delete('tests/export.test.mjs')
  assert.ok(validateContractGraph(graph, { files: missing }).some((finding) => finding.code === 'missing-test-file'))
  const fake = new Map(files)
  for (const source of ["// test('AC-EXPORT-01 注释', () => {})", "/* test('AC-EXPORT-01 注释', () => {}) */", 'const text = "test(\'AC-EXPORT-01 示例\', () => {})"', "test('AC-EXPORT-01-OTHER 不同稳定ID', () => {})"]) {
    fake.set('tests/export.test.mjs', source)
    assert.ok(validateContractGraph(graph, { files: fake }).some((finding) => finding.code === 'missing-test-case' && finding.itemId === 'AC-EXPORT-01'))
  }
  fake.set('tests/export.test.mjs', 'test("AC-EXPORT-01 owner\'s result", () => {})')
  assert.ok(!validateContractGraph(graph, { files: fake }).some((finding) => finding.code === 'missing-test-case' && finding.itemId === 'AC-EXPORT-01'))
  const command = parse(baseline.replace('["node","--test","tests/export.test.mjs"]', '["node","--test","tests/other.mjs"]'))
  assert.ok(validateContractGraph(buildContractGraph([command]), { files }).some((finding) => finding.code === 'verification-selection-unverified' && finding.severity === 'warning'))
  const unrelated = parse(baseline.replace('code:', 'related:'))
  assert.ok(validateContractGraph(buildContractGraph([unrelated]), { files }).some((finding) => finding.code === 'missing-implementation'))
})

 test('输入不变、摘要确定性与影响包含裸代码/测试路径及共享文件治理', () => {
  const contract = parse()
  const before = JSON.stringify(contract)
  const graph = buildContractGraph([contract])
  projectContractCoverage(graph); validateContractGraph(graph, { files })
  const impact = contractImpact(graph, ['RULE-EXPORT-06'])
  assert.deepEqual(impact.codePaths, ['src/export.js'])
  assert.deepEqual(impact.testPaths, ['tests/export.test.mjs'])
  assert.ok(impact.itemIds.includes('FLOW-EXPORT-02'))
  assert.equal(JSON.stringify(contract), before)
  const other = { ...parse('---\ncontract-schema: sync-v1\ncode: src/export.js#Other\n---\n## raw source\n其他职责\n', 'other'), path: 'other/spec.md' }
  const shared = contractImpact(buildContractGraph([contract, other]), ['RULE-EXPORT-06'])
  assert.ok(shared.nodeIds.includes('other'))
  assert.equal(contractDigest([contract, other]), contractDigest([other, contract]))
  assert.match(contractDigest([contract]), /^[a-f0-9]{64}$/)
  const changed = structuredClone(contract)
  changed.rawSource += '修改业务事实'
  assert.notEqual(contractDigest([changed]), contractDigest([contract]))
})

 test('高层REQ无需治理文件，通过跨节点依赖、规则及AC绑定叶实现', () => {
  const contract = parse()
  const req = contract.items.find((item) => item.kind === 'REQ')!
  const parent: Contract = { ...contract, nodeId: 'parent', path: '.spec/export/spec.md', code: [], items: [{ ...req, nodeId: 'parent', path: '.spec/export/spec.md' }] }
  const leaf: Contract = { ...contract, items: contract.items.filter((item) => item.kind !== 'REQ') }
  const graph = buildContractGraph([parent, leaf])
  assert.deepEqual(errors(validateContractGraph(graph, { files })), [])
  const row = projectContractCoverage(graph).items.find((item) => item.id === req.id)!
  assert.equal(row.status, 'bound')
  assert.deepEqual(row.code, ['src/export.js#ExportService'])
  assert.ok(row.acceptanceIds.length > 0)
})

test('REQ、实现及验收各自归属节点时，推导关系仍绑定叶实现', () => {
  const contract = parse()
  const req = contract.items.find((item) => item.kind === 'REQ')!
  const parent: Contract = { ...contract, nodeId: 'parent', path: 'parent/spec.md', code: [],
    items: [{ ...req, nodeId: 'parent', path: 'parent/spec.md' }] }
  const leaf: Contract = { ...contract, items: contract.items.filter((item) => !['REQ', 'AC', 'VERIFY'].includes(item.kind)) }
  const acceptance: Contract = { ...contract, nodeId: 'acceptance', path: 'acceptance/spec.md', code: [],
    items: contract.items.filter((item) => ['AC', 'VERIFY'].includes(item.kind)).map((item) => ({ ...item, nodeId: 'acceptance', path: 'acceptance/spec.md' })) }
  const unrelated: Contract = { ...contract, nodeId: 'unrelated', path: 'unrelated/spec.md', code: ['src/unrelated.js'],
    items: [{ ...req, id: 'REQ-OTHER-01', nodeId: 'unrelated', path: 'unrelated/spec.md' }] }
  const graph = buildContractGraph([parent, leaf, acceptance, unrelated])
  const row = projectContractCoverage(graph).items.find((item) => item.id === req.id)!
  assert.equal(row.status, 'bound')
  assert.deepEqual(row.code, ['src/export.js#ExportService'])
  assert.ok(!validateContractGraph(graph, { files }).some((finding) => finding.itemId === req.id && finding.code === 'missing-implementation'))
  assert.deepEqual(errors(validateContractGraph(buildContractGraph([parent, leaf, acceptance]), { files })), [])
})

test('AC可覆盖全部业务项，VERIFY仍不能冒充业务覆盖', () => {
  const contract = parse()
  const ac = contract.items.find((item) => item.kind === 'AC')!
  if (ac.kind !== 'AC') throw new Error('夹具缺少 AC')
  for (const kind of ['FLOW', 'STEP', 'STATE', 'EVENT'] as const) {
    const covered = contract.items.find((item) => item.kind === kind)!
    ac.covers.push(covered.id)
    const graph = buildContractGraph([contract])
    assert.deepEqual(errors(validateContractGraph(graph, { files })), [])
    assert.ok(projectContractCoverage(graph).items.find((item) => item.id === covered.id)!.acceptanceIds.includes(ac.id))
  }
  ac.covers.push('VERIFY-EXPORT-01')
  assert.ok(validateContractGraph(buildContractGraph([contract]), { files }).some((finding) => finding.code === 'reference-kind' && finding.itemId === ac.id))
})

test('真实Node测试导入别名保留静态标题，注释和字符串不能声明别名', () => {
  const graph = buildContractGraph([parse()])
  const fake = new Map(files)
  for (const source of [
    "import { test as check } from 'node:test'; check('AC-EXPORT-01 创建并完成', () => {});",
    "import { it as check } from 'node:test'; check('AC-EXPORT-01 创建并完成', () => {});",
    "import check from 'node:test'; check('AC-EXPORT-01 创建并完成', () => {});",
    "check('AC-EXPORT-01 创建并完成', () => {}); import { test as check } from 'node:test';",
  ]) {
    fake.set('tests/export.test.mjs', source)
    assert.ok(!validateContractGraph(graph, { files: fake }).some((finding) => finding.code === 'missing-test-case' && finding.itemId === 'AC-EXPORT-01'))
    const output = execFileSync(process.execPath, ['--test-reporter=tap', '--input-type=module', '-e', source], {
      encoding: 'utf8', env: { ...process.env, NODE_TEST_CONTEXT: undefined },
    })
    assert.match(output, /ok 1 - AC-EXPORT-01 创建并完成/)
  }
  for (const source of [
    "// import { test as check } from 'node:test';\ncheck('AC-EXPORT-01 注释', () => {});",
    "/* import { test as check } from 'node:test'; */ check('AC-EXPORT-01 注释', () => {});",
    'const example = "import { test as check } from \'node:test\';"; check("AC-EXPORT-01 示例", () => {});',
    "import { test as check } from 'unrelated-library'; check('AC-EXPORT-01 非测试API', () => {});",
    "import { test as check } from 'node:test'; check('AC-EXPORT-01-OTHER 其他ID', () => {});",
  ]) {
    fake.set('tests/export.test.mjs', source)
    assert.ok(validateContractGraph(graph, { files: fake }).some((finding) => finding.code === 'missing-test-case' && finding.itemId === 'AC-EXPORT-01'))
  }
})

test('封闭const数据及for-of绑定组成的真实测试标题可静态归因', () => {
  const graph = buildContractGraph([parse()])
  const fake = new Map(files)
  for (const source of [
    "const IDS = ['AC-EXPORT-01']; test(`${IDS[0]} candidate`, () => {});",
    "const ID = 'AC-EXPORT-01'; test(`${ID} candidate`, () => {});",
    "const SUITES = [{ id: 'AC-EXPORT-01', module: 'backend' }]; for (const suite of SUITES) test(`${suite.id} ${suite.module} existing CI pytest targets`, () => {});",
    "import { test as check } from 'node:test'; const SUITES = [{ id: 'AC-EXPORT-01' }]; for (const suite of SUITES) { check(`${suite['id']} candidate`, () => {}); }",
    "const IDS: readonly string[] = ['AC-EXPORT-01']; test(`${IDS[0]} candidate`, () => {});",
    "const ID = 'AC-EXPORT-01' as const; const view = <span>preview</span>; test(`${ID} candidate`, () => {});",
    "const ID = <string>'AC-EXPORT-01'; test(`${ID} candidate`, () => {});",
    "import { test as check } from 'node:test'; check.only('AC-EXPORT-01 candidate', () => {});",
    "const IDS = ['AC-EXPORT-01']; for (const id of IDS) { const title = `${id} candidate`; test(title, () => {}); }",
    "const ID = 'AC-EXPORT-01'; { const ID = 'other'; } test(`${ID} candidate`, () => {});",
    "const IDS = ['AC-EXPORT-01']; function registered(id) { const ids = new Set(IDS); return ids.has(id); } test(`${IDS[0]} candidate`, () => {});",
    "const SUITE = { id: 'AC-EXPORT-01', optional: null }; test(`${SUITE.id} ${SUITE.optional} candidate`, () => {});",
    "const IDS = ['AC-EXPORT-01']; const made = helper(IDS); made.inspect(); test(`${IDS[0]} candidate`, () => {});",
    "const IDS = ['AC-EXPORT-01']; const made = helper?.(IDS); made.inspect(); test(`${IDS[0]} candidate`, () => {});",
    "const IDS = ['AC-EXPORT-01']; const make = () => IDS; make.inspect(); test(`${IDS[0]} candidate`, () => {});",
    "const IDS = ['AC-EXPORT-01']; const copy = { IDS: [] }; copy.extra = 'other'; test(`${IDS[0]} candidate`, () => {});",
    "const IDS = ['AC-EXPORT-01']; const copy = external.IDS; copy.extra = 'other'; test(`${IDS[0]} candidate`, () => {});",
    "const IDS = ['AC-EXPORT-01']; const copy = ({ unrelated: [] } as unknown as typeof IDS); copy.extra = 'other'; test(`${IDS[0]} candidate`, () => {});",
  ]) {
    fake.set('tests/export.test.mjs', source)
    assert.ok(!validateContractGraph(graph, { files: fake }).some((finding) => finding.code === 'missing-test-case' && finding.itemId === 'AC-EXPORT-01'), source)
  }
})

test('动态测试标题只采信边界确定的静态用例前缀', () => {
  const graph = buildContractGraph([parse()])
  const fake = new Map(files)
  for (const [source, declared] of [
    ["import { SUITES } from './suites.js'; for (const id of ['AC-EXPORT-01']) { const suite = SUITES.find(entry => entry.id === id); test(`${id} ${suite.module} targets`, () => {}); }", true],
    ["const ID = 'AC-EXPORT-01'; const title = `${ID} ${dynamic()} targets`; test(title, () => {});", true],
    ["const ID = 'AC-EXPORT-01'; test(`${ID}${dynamic()} targets`, () => {});", false],
    ["const ID = 'AC-EXPORT-01'; test(`${dynamic()} ${ID} targets`, () => {});", false],
    ["test(`AC-EXPORT-01-OTHER ${dynamic()} targets`, () => {});", false],
    ["const titles = { 'case ': 'AC-EXPORT-01 targets' }; test(titles[`case ${dynamic()}`], () => {});", false],
    ["const ids = ['AC-EXPORT-01']; ids.pop(); test(`${ids[0]} ${dynamic()} targets`, () => {});", false],
  ] as const) {
    fake.set('tests/export.test.mjs', source)
    assert.equal(!validateContractGraph(graph, { files: fake }).some(finding => finding.code === 'missing-test-case' && finding.itemId === 'AC-EXPORT-01'), declared, source)
  }
})

test('稳定测试标题可拼接两个闭合字符串', () => {
  const graph = buildContractGraph([parse()])
  const sources = new Map(files)
  for (const [source, declared] of [
    ["const cases = [{ id: 'AC-EXPORT-01', path: 'export.test.mjs' }]; for (const entry of cases) test(entry.id + ' wrapper ' + entry.path, () => {});", true],
    ["const title = 'AC-EXPORT-' + '01 export'; test(title, () => {});", true],
    ["test('AC-EXPORT-01' + '-OTHER', () => {});", false],
    ["test('AC-EXPORT-01' + dynamic(), () => {});", false],
    ["test('AC-EXPORT-01 ' + 3, () => {});", false],
    ["const ids = ['AC-EXPORT-01']; ids[0] = 'OTHER'; test(ids[0] + ' export', () => {});", false],
  ] as const) {
    sources.set('tests/export.test.mjs', source)
    const diagnostics = validateContractGraph(graph, { files: sources })
    assert.equal(!diagnostics.some(({ code, itemId }) => code === 'missing-test-case' && itemId === 'AC-EXPORT-01'), declared, source)
  }
})

test('Vitest each注册不抹去同一TSX文件中的直接it标题', () => {
  const graph = buildContractGraph([parse()])
  const fake = new Map(files)
  fake.set('tests/export.test.mjs', `
    import { describe, it } from 'vitest'
    import type { ReactNode } from 'react'
    const panel: ReactNode = <NodeDetailPanel />
    describe('NodeDetailPanel', () => {
      it.each(['source_failed', 'evidence_pending'] as const)('等待时禁止 %s finalize', (status) => { render(panel) })
      it('AC-EXPORT-01 已剪枝时拒绝恢复', () => { render(<NodeDetailPanel />) })
      it.each(['failed', 'cancelled'] as const)('%s 不显示取消入口', (status) => {})
    })
  `)
  assert.ok(!validateContractGraph(graph, { files: fake }).some((finding) => finding.code === 'missing-test-case' && finding.itemId === 'AC-EXPORT-01'))
  for (const source of [
    "import { it } from 'vitest'; it.each([1])('AC-EXPORT-01 row %s', () => {});",
    "const IDS = ['AC-EXPORT-01']; IDS.each(() => {}); test(`${IDS[0]} candidate`, () => {});",
    "import { it } from 'vitest'; const each = 'unrelated'; it[each](); it('AC-EXPORT-01 direct', () => {});",
  ]) {
    fake.set('tests/export.test.mjs', source)
    assert.ok(validateContractGraph(graph, { files: fake }).some((finding) => finding.code === 'missing-test-case' && finding.itemId === 'AC-EXPORT-01'), source)
  }
})

test('optional成员调用及赋值或解构别名的可见写入使标题失效', () => {
  const graph = buildContractGraph([parse()])
  const sources = [
    "const IDS = ['AC-EXPORT-01']; IDS?.pop(); test(`${IDS[0]} candidate`, () => {});",
    "const IDS = ['AC-EXPORT-01']; IDS.pop?.(); test(`${IDS[0]} candidate`, () => {});",
    "const IDS = ['AC-EXPORT-01']; IDS?.pop?.(); test(`${IDS[0]} candidate`, () => {});",
    "const IDS = ['AC-EXPORT-01']; IDS?.['pop'](); test(`${IDS[0]} candidate`, () => {});",
    "const IDS = ['AC-EXPORT-01']; let alias; alias = IDS; alias[0] = 'other'; test(`${IDS[0]} candidate`, () => {});",
    "const IDS = ['AC-EXPORT-01']; const [alias] = [IDS]; alias[0] = 'other'; test(`${IDS[0]} candidate`, () => {});",
    "const IDS = ['AC-EXPORT-01']; const { ids: alias } = { ids: IDS }; alias[0] = 'other'; test(`${IDS[0]} candidate`, () => {});",
    "const IDS = ['AC-EXPORT-01']; let alias; [alias] = [IDS]; alias[0] = 'other'; test(`${IDS[0]} candidate`, () => {});",
    "const IDS = ['AC-EXPORT-01']; let alias; ({ ids: alias } = { ids: IDS }); alias[0] = 'other'; test(`${IDS[0]} candidate`, () => {});",
    "const IDS = ['AC-EXPORT-01']; const [alias = IDS] = []; alias[0] = 'other'; test(`${IDS[0]} candidate`, () => {});",
    "const IDS = ['AC-EXPORT-01']; const alias = ({ ids: IDS } as const); alias.ids[0] = 'other'; test(`${IDS[0]} candidate`, () => {});",
    "const IDS = ['AC-EXPORT-01']; let alias; [alias = IDS] = []; alias[0] = 'other'; test(`${IDS[0]} candidate`, () => {});",
  ]
  const declared = sources.map((source) => {
    const fake = new Map(files).set('tests/export.test.mjs', source)
    return !validateContractGraph(graph, { files: fake }).some((finding) => finding.code === 'missing-test-case' && finding.itemId === 'AC-EXPORT-01')
  })
  assert.deepEqual(declared, sources.map(() => false))
})

test('不求值的表达式及展开包装仍保守保留可能的别名来源', () => {
  const graph = buildContractGraph([parse()])
  const sources = [
    "const IDS = ['AC-EXPORT-01']; let alias; alias = true ? IDS : []; alias[0] = 'other'; test(`${IDS[0]} candidate`, () => {});",
    "const IDS = ['AC-EXPORT-01']; const alias = (0, IDS); alias[0] = 'other'; test(`${IDS[0]} candidate`, () => {});",
    "const SUITES = [{ id: 'AC-EXPORT-01' }]; const copy = [...SUITES]; copy[0].id = 'other'; test(`${SUITES[0].id} candidate`, () => {});",
    "const IDS = ['AC-EXPORT-01']; const alias = IDS || []; alias[0] = 'other'; test(`${IDS[0]} candidate`, () => {});",
    "const IDS = ['AC-EXPORT-01']; const alias = await IDS; alias[0] = 'other'; test(`${IDS[0]} candidate`, () => {});",
    "const SOURCE = { ids: ['AC-EXPORT-01'] }; const copy = { ...SOURCE }; copy.ids[0] = 'other'; test(`${SOURCE.ids[0]} candidate`, () => {});",
    "const IDS = ['AC-EXPORT-01']; const alias = ((0, IDS) satisfies string[]); alias[0] = 'other'; test(`${IDS[0]} candidate`, () => {});",
  ]
  const declared = sources.map((source) => {
    const fake = new Map(files).set('tests/export.test.mjs', source)
    return !validateContractGraph(graph, { files: fake }).some((finding) => finding.code === 'missing-test-case' && finding.itemId === 'AC-EXPORT-01')
  })
  assert.deepEqual(declared, sources.map(() => false))
})

test('动态或错绑定标题、未使用ID及作用域阴影不计测试声明', () => {
  const graph = buildContractGraph([parse()])
  const fake = new Map(files)
  for (const source of [
    "const ID = 'AC-EXPORT-01'; test('unrelated title', () => {});",
    "const ID = 'AC-EXPORT-01'; const example = `test('${ID}', () => {})`;",
    "// const ID = 'AC-EXPORT-01';\ntest(`${ID} candidate`, () => {});",
    "const ID = makeId('AC-EXPORT-01'); test(`${ID} candidate`, () => {});",
    "const IDS = ['AC-EXPORT-01']; test(`${IDS[missing]} candidate`, () => {});",
    "const SUITES = [{ id: 'AC-EXPORT-01' }]; for (const other of SUITES) test(`${suite.id} candidate`, () => {});",
    "const ID = 'AC-EXPORT-01'; { const ID = dynamic(); test(`${ID} candidate`, () => {}); }",
    "const ID = 'AC-EXPORT-01'; function nested(ID) { test(`${ID} candidate`, () => {}); }",
    "import { test as check } from 'node:test'; function nested(check) { check('AC-EXPORT-01 candidate', () => {}); }",
    "const test = unrelated; test('AC-EXPORT-01 candidate', () => {});",
    "const IDS = ['AC-EXPORT-01']; IDS[0] = 'other'; test(`${IDS[0]} candidate`, () => {});",
    "const IDS = ['AC-EXPORT-01']; const alias = IDS; alias[0] = 'other'; test(`${IDS[0]} candidate`, () => {});",
    "const IDS = ['AC-EXPORT-01']; const alias = IDS as string[]; alias[0] = 'other'; test(`${IDS[0]} candidate`, () => {});",
    "const IDS = ['AC-EXPORT-01']; const alias = { ids: IDS }; alias.ids[0] = 'other'; test(`${IDS[0]} candidate`, () => {});",
    "const IDS = ['AC-EXPORT-01']; [IDS[0]] = ['other']; test(`${IDS[0]} candidate`, () => {});",
    "const SUITE = { id: 'AC-EXPORT-01' }; ({ id: SUITE.id } = { id: 'other' }); test(`${SUITE.id} candidate`, () => {});",
    "const SUITES = [{ id: 'AC-EXPORT-01' }]; for (const suite of SUITES) { suite.id = 'other'; test(`${suite.id} candidate`, () => {}); }",
    "const IDS = ['AC-EXPORT-01']; IDS.pop(); test(`${IDS[0]} candidate`, () => {});",
    "const ID = 'AC-EXPORT-01'; { test(`${ID} candidate`, () => {}); const ID = dynamic(); }",
    "const ID = 'AC-EXPORT-01'; const nested = ({ ID }) => test(`${ID} candidate`, () => {});",
    "const ID = 'AC-EXPORT-01'; try {} catch (ID) { test(`${ID} candidate`, () => {}); }",
    "const ID = 'AC-EXPORT-01'; function nested() { test(`${ID} candidate`, () => {}); var ID; }",
    "import { test as check } from 'unrelated-library'; check('AC-EXPORT-01 candidate', () => {});",
    "const example = /test\\('AC-EXPORT-01',/;",
    "test = unrelated; test('AC-EXPORT-01 candidate', () => {});",
    "import { test as check } from 'node:test'; function nested(check: Function) { check('AC-EXPORT-01 candidate', () => {}); }",
    "with ({ test: unrelated }) { test('AC-EXPORT-01 candidate', () => {}); }",
    "test('AC-EXPORT-01 candidate', () => {}); const = ;",
    "enum test { unrelated }; test('AC-EXPORT-01 candidate', () => {});",
    "declare function test(title: string, run: Function): void; test('AC-EXPORT-01 candidate', () => {});",
  ]) {
    fake.set('tests/export.test.mjs', source)
    assert.ok(validateContractGraph(graph, { files: fake }).some((finding) => finding.code === 'missing-test-case' && finding.itemId === 'AC-EXPORT-01'), source)
  }
})

 test('非终态无出口、不可达状态、跨对象事件和未解释无状态分支被拒绝', () => {
  const contract = parse()
  const changed = structuredClone(contract)
  const state = changed.items.find((item) => item.id === 'STATE-EXPORT-CANCELLED')!
  if (state.kind === 'STATE') { state.terminal = false; state.object = 'other-object' }
  const findings = validateContractGraph(buildContractGraph([changed]), { files })
  assert.ok(findings.some((finding) => finding.code === 'transition-object'))
  assert.ok(findings.some((finding) => finding.code === 'nonterminal-no-exit'))
  assert.ok(findings.some((finding) => finding.code === 'unreachable-state'))
  const noState = parse(without(without(without(baseline, 'STATE'), 'EVENT'), 'TR'))
  for (const item of noState.items) if (item.kind === 'FLOW') item.terminal = 'END'
  assert.ok(validateContractGraph(buildContractGraph([noState]), { files }).some((finding) => finding.code === 'missing-stateless-rationale'))
})

 test('无状态完整计算契约保留输入、失败规则、结束结果及AC', () => {
  const source = `---
contract-schema: sync-v1
code: src/math.js#compute
---
## raw source
计算正整数翻倍，非法输入拒绝。
## expanded spec
无状态纯计算，持久状态不适用。
### REQ
| id | goal | source | constraints | success | depends-on |
|---|---|---|---|---|---|
| REQ-MATH-01 | 翻倍 | user:raw | 正整数 | 返回两倍 | - |
### RULE
| id | scope | constraint | basis | authority | source | depends-on |
|---|---|---|---|---|---|---|
| RULE-MATH-01 | 输入与结果 | 正整数翻倍，其余拒绝 | 用户输入 | math | user:REQ-MATH-01 | REQ-MATH-01 |
### FLOW
| id | req | actors | entry | preconditions | steps | terminal | source | depends-on |
|---|---|---|---|---|---|---|---|---|
| FLOW-MATH-01 | REQ-MATH-01 | 调用者 | 计算调用 | - | STEP-MATH-01 | END | derived:REQ-MATH-01 | REQ-MATH-01 |
### STEP
| id | flow | action | input | output | rules | next | source | depends-on |
|---|---|---|---|---|---|---|---|---|
| STEP-MATH-01 | FLOW-MATH-01 | 校验并翻倍 | 正整数或非法值 | 两倍或拒绝错误 | RULE-MATH-01 | END | derived:FLOW-MATH-01 | RULE-MATH-01 |
### AC
| id | covers | preconditions | action | assertion | test | command | source | depends-on |
|---|---|---|---|---|---|---|---|---|
| AC-MATH-01 | REQ-MATH-01,RULE-MATH-01 | - | 输入正数、零和负数 | 正数返回两倍，其余拒绝 | tests/math.test.js#AC-MATH-01 | VERIFY-MATH-01 | derived:REQ-MATH-01 | RULE-MATH-01 |
### VERIFY
| id | command | cwd | timeout-ms |
|---|---|---|---|
| VERIFY-MATH-01 | ["node","--test","tests/math.test.js"] | . | 1000 |
`
  const graph = buildContractGraph([parse(source, 'math')])
  assert.deepEqual(errors(validateContractGraph(graph, { files: new Map([['src/math.js', 'export const compute = n => n * 2'], ['tests/math.test.js', "test('AC-MATH-01 正数、非法输入', () => {})"]]) })), [])
  assert.deepEqual(projectContractCoverage(graph).matrix, [])

  const context = { files: new Map([['src/math.js', 'export const compute = n => n * 2'], ['tests/math.test.js', "test('AC-MATH-01 正数、非法输入', () => {})"]]) }
  for (const rationale of [
    '本能力不承载可变业务状态；输入为正整数，返回翻倍结果或拒绝错误后结束。',
    '本能力不承载业务状态；输入为正整数，返回翻倍结果或拒绝错误后结束。',
    '本能力不承载可变业务状态：输入为正整数，返回翻倍结果或拒绝错误后结束。',
    '本能力不承载可变业务状态，输入为正整数，返回翻倍结果或拒绝错误后结束。',
    '本能力不承载可变业务状态。',
    '本能力不承载可变业务状态',
    '本能力不承载可变业务状态 \t，输入为正整数，返回翻倍结果或拒绝错误后结束。',
    '本能力不承载可变业务状态\n：输入为正整数，返回翻倍结果或拒绝错误后结束。',
    '本能力不承载可变业务状态 \t\n',
  ]) {
    const explainedSource = rationale.trim().endsWith('业务状态')
      ? `${source.replace('无状态纯计算，持久状态不适用。', '')}\n${rationale}`
      : source.replace('无状态纯计算，持久状态不适用。', rationale)
    const explained = parse(explainedSource, 'math')
    const findings = validateContractGraph(buildContractGraph([explained]), context)
    assert.deepEqual(errors(findings), [], rationale)
    assert.ok(findings.some(finding => finding.code === 'semantic-review-required'), rationale)
    assert.deepEqual(errors(validateContractGraph(buildContractGraph([explained]), { ...context, mode: 'draft' })), [])
    for (const field of ['input', 'output', 'rules'] as const) {
      const incomplete = structuredClone(explained)
      const step = incomplete.items.find(item => item.kind === 'STEP')!
      assert.equal(step.kind, 'STEP')
      if (step.kind === 'STEP') {
        if (field === 'rules') step.rules = []
        else step[field] = ''
      }
      assert.ok(validateContractGraph(buildContractGraph([incomplete]), context).some(finding => finding.code === 'incomplete-stateless-step'), field)
    }
    const noExit = structuredClone(explained)
    const step = noExit.items.find(item => item.kind === 'STEP')!
    if (step.kind === 'STEP') step.next = [step.id]
    assert.ok(validateContractGraph(buildContractGraph([noExit]), context).some(finding => finding.code === 'flow-no-exit'))
  }
  for (const rationale of [
    '无中间持久状态。',
    '纯计算，不持久化。',
    '不承载持久状态，仍有可变业务状态。',
    '本能力承载可变业务状态。',
    '能力有状态，状态机在内存中推进。',
    '不承载可变业务状态机，其他业务对象仍有状态。',
    '本能力不承载可变业务状态表，状态仍在内存中更新。',
    '本能力不承载业务状态持久化，状态仍在内存中更新。',
    '尚不能确认本能力是否不承载可变业务状态。',
    '本能力并非不承载可变业务状态，而是仅无持久化。',
    '本能力不是不承载业务状态，状态仍在内存中。',
    '本能力不承载可变业务状态？',
    '本能力不承载可变业务状态 ？',
    '本能力不承载可变业务状态?',
    '不承载可变业务状态 表，状态仍在内存中更新。',
    '不承载可变业务状态\n表，状态仍在内存中更新。',
    '本能力不承载可变业务状态\n？',
    '尚不能确认本能力是否 不承载可变业务状态。',
    '本能力并非 不承载可变业务状态，而是仅无持久化。',
    '',
  ]) {
    const unexplained = parse(source.replace('无状态纯计算，持久状态不适用。', rationale), 'math')
    assert.ok(validateContractGraph(buildContractGraph([unexplained]), context).some(finding => finding.code === 'missing-stateless-rationale'), rationale)
  }
})

test('纯契约入口可以从无Git仓库目录导入，不触发fs/git/root初始化', () => {
  const root = mkdtempSync(resolve(tmpdir(), 'contract-pure-'))
  try {
    const entry = new URL('./index.js', import.meta.url).href
    const output = execFileSync(process.execPath, ['--input-type=module', '-e',
      `const api = await import(${JSON.stringify(entry)}); console.log(api.parseContract({nodeId:'x',path:'spec.md',source:'# plain'}).contract)`], { cwd: root, encoding: 'utf8' })
    assert.equal(output.trim(), 'null')
  } finally { rmSync(root, { recursive: true, force: true }) }
})
