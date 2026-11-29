---
title: 私有交付工作树与提交结算
status: active
hue: 175
desc: 从持久交付计划创建私有工作树，经真实独占、严格hooks、journal和receipt交付完整候选。
code:
  - spec-cli/src/sync/private-delivery.ts
---
# 私有交付工作树与提交结算

## raw source

验证通过的 Spec、代码和测试必须实际落盘为完整受管交付版本。原工作树与 index 保留；文件写入或 Git 提交中断后核实真实结果，不重复提交、不把半成品公开为已同步。

## expanded spec

planPrivateDelivery 从受管根、实际 source 身份和稳定 ingressKey 得到 source 外的固定 parent/worktree 与 refs/heads/codex 分支。deliverVerifiedAttempt 只消费 [[sync-store]] 中的已验证或已进入 applying 的同一 attempt；不生成模型结果、不补造验证通过。固定发布 runtime 由调用者提供，按 [[sync-trusted-hooks]] 在准备和提交前精确核验。

受管根在 source 外、非 symlink 且仅为当前用户所有。[[sync-file-mutex]] 在根下独立锁目录持有实际跨进程锁；parent ownership 在第一次 Git/文件副作用前 durable 保存 operation、attempt、input、交付计划、父目录及 sibling staging 物理身份。恢复只能使用同一记录和身份，未知目录内容或第三方变更拒绝。Agent 只有结构化只读执行权，尚未结算的树不向普通编辑、session close 或归档入口公开。所有者文件不是第二份可编辑业务事实。

无 owner 的任何既存 parent 都拒绝，包括空目录。mkdir 到 owner 持久化之间若中断且无法证明目录归属，保留现场并报告 UNOWNED，不收养或删除它。已登记 prepare 失败可以由重新 claim、重新验证的新 attempt 接管：旧 attempt 必须 failed/superseded，owner 无 journal、commit intent 或 published；当前 registered worktree 的真实 HEAD/ref、工作文件 tree 和 index tree 必须全部精确等于原 base，或者 worktree 尚未创建；目录物理身份及独占锁均保持。转移前持久保存旧所有者及实际 base 证据，再更新 owner.attemptId；旧 fence 始终失权。有任何业务写入或第三方值时不转移，继续按原 journal 恢复或报冲突。

父目录同时持有 sibling footprint 私有指令投影目录，其物理身份写入 version 2 ownership 并逐次复核；privateFootprintDir 从所有权记录得到，不能由候选选择。严格 materialize 的产物通过此入口与冻结业务工作树分离，具体绑定由 [[sync-trusted-hooks]] 验证。

创建 fresh worktree 使用 prepare 模式的真实 Git/hooks；失败后检查实际 registered worktree/ref，不以退出码推测无副作用。关联物理 delivery 后，由 [[sync-private-file-apply]] 的真实 journal 逐文件写入，staging 在树外且同 filesystem。暂停或取消前未进入 applying 时不写业务文件；applying 中结算既定完整单元后再停。

Git prepare 的路径/ref 检查和 worktree add 复用 [[record-lock]] 的物理 commonDir registry fence，和普通会话创建、回收、关闭及恢复互斥。此 fence 以输入登记的 commonDir 为准，不取协调进程的 cwd 或运行时 home；add 仍运行严格 hooks，成功后立即释放，再绑定交付、写候选或提交。私有交付独占锁仍先于 registry fence，registry fence 本身不授予交付或删除资源的权限。

取得 registry fence 后，prepare 在任何 Git 副作用前通过 [[sync-store]] 的 assertWriteFence 读取当前完整写权，再核当前 attempt 仍 verified 与 publication base/frontier；等待期间取消、失效/释放 lease、物理暂停、超时或发布权变化均不得新增 branch/worktree。门槛检查至同步 Git add 之间无 await；publication BUSY/stale 原样返回，不把等待发布权登记成环境失败。

完整文件通过复核后，先持久 commit intent（journal/effectKey、固定 tree/parent/ref、消息及工具绑定），再以 read-tree 精确建立私有 index，不执行 git add 或候选过滤脚本。普通 git commit 仍执行严格 canonical hooks。提交返回任何退出码都核真实 raw commit/tree/单parent/分支和 effectKey；满足 intent 的已提交结果补 receipt，不盲重提、不回滚共享历史。无提交且失败保留恢复证据；实际 index/worktree/HEAD 不属于计划的前后状态则拒绝覆盖。

receipt 使用真实最终 InputSnapshot，要求 tree/manifest 完全等于冻结候选且 index tree 等于 commit tree；所有文件步骤已完成后才能 recordReceipt/settleApply。已结算的重入只核对并返回原结果。结算前 owner 保持私有；结算后标记 published 并返回实际交付身份、commit 与 receipt，主分支合并由上层另行治理。此节点不宣称原 source 或主分支已经同步，不自动删除未知残片或用户产物。

已结算的完整 receipt 可由 [[sync-source-adoption]] 在当前授权及干净原树上明确采纳；该入口沿用此处原实际 commit/plan/验证证明，不能借采纳重新生成或补造结算证据。

首次可信 hook 预检失败可以保留私有准备所有权。另一个正式重试的重新认证由 [[sync-coordinator]] 处理，必须得到新的当前验证引用和交付写权，沿既有严格 hook、全量 Git 树、journal 和 receipt 结算。原私有准备与失败原件继续归原尝试。

候选 tree 与既有 parent tree 完全相同则登记明确 unchanged intent，复用实际 parent commit，不制造空提交；验证与receipt仍不可省略。publish 的 prepared 已成功后 Git 后续 AUTO_MERGE 清理可返回非零，即使退出128也必须先核实际结果；只有 tree、单parent、分支及 effectKey 都匹配才补结算。

新建 apply journal 前，若冻结候选 tree 等于实际绑定 parent tree，必须先确认私有工作树 HEAD、工作文件 tree 和 index tree 都等于冻结 parent，再通过私有根的已绑定 compiled runtime 执行完整 `spec lint --pending <parent>`；命令启动错误或非零结果均 fail-closed，且不创建 journal 或 receipt。每次 no-op lint 都以 typed checkpoint 保存 parent/tree、退出码、signal、原始 stdout/stderr 与启动错误。已有 journal 的恢复沿原结算流程；非同树候选仍由真实 strict publish hook 完成提交前完整检查。

Git worktree 准备与提交各自持久保存带种类的真实退出码、signal、stdout/stderr 与启动错误，错误路径也可在 attempt 检查点追溯。准备失败的诊断不能只剩笼统 PREPARE_FAILED；不把非零退出解释为已撤销实际目录/ref。

beforeApply的可信V4 guard可先通过store登记typed冲突/预算结果再抛原错误；catch遇attempt已failed/superseded/settled时保留该持久结论，不用失权fence再登记environment而遮蔽原因。非applying的过期attempt也不取得新失败写权；已applying的真实副作用仍走既有恢复结算。

P4 attempt 带 [[sync-publication-base]] 时，实际 delivery plan 只把 baseCommit 绑定到该冻结 parentCommit；ownership、Git prepare、trusted hooks、commit intent、实际 target 与提交单 parent 全部核同一有效 plan。原 operation.deliveryPlan 不改写，旧 P3 缺字段沿原 base。恢复只用已冻结 parent，不从后来的 path heads 换树；完整最终 receipt 必须等于已验证实际候选。

带 publication base 的 verified 尝试在任何新交付目录/Git 副作用前调用 store.assertPublicationBaseCurrent；BUSY/stale 在失败登记 try 之外原样返回，不能把等待发布权持久成 environment failure。真实 applying 恢复沿既有 owner/journal/parent 结算，不用后来 frontier 换树。新 beginApply 在同事务再核，不能凭早期只读检查绕过持久 gate。

operation期限为null仅表示无总时间cap；准备交付仍核有效lease/fence、control、publication与完整验证，不能把null当零时间或跳过实际交付结算。有限deadline过期仍拒绝新交付准备。
