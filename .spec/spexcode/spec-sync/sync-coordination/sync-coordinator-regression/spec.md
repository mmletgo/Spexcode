---
title: P2 中央编排集成证据
status: active
hue: 175
desc: 真实 SQLite/Git 和隔离 Docker 检查编排与恢复门禁。
code:
  - spec-cli/src/sync/coordinator.test.ts
related:
  - spec-cli/src/sync/cross-freeze-coordinator.test.ts
  - spec-cli/src/sync/cross-freeze-p1-coordinator.test.ts
  - spec-cli/src/sync/verification-transport.fixture.test.ts
---
# P2 中央编排集成证据

## raw source

中央应用编排必须由实际输入、候选、验收和交付事实证明，不能把模型 stub 的通过声明当最终产品证据。

## expanded spec

跨冻结 P0 复用回归覆盖旧 committed initial、同一冻结的正式 `retryOf`、新冻结的 committed initial。正式重试沿原引用承接旧批准，未派新作者。新冻结保持最初选出的来源，影响复核与局部稿标记证明真实祖先作者。冷开 SQLite 后同一适用分区只补当前独审，稿件字节和原轨迹保持。

跨冻结正式重试回归在新 committed initial 已固定来源、P0 或 P1 尚未开始影响复核时制造正式失败。后继保持原冻结和绑定，适用分区只派影响复核及当前独审。P1 用例保留已批准 P0，验证首次影响结算后冷开 SQLite 不重派该影响复核，所引用的原绑定和候选保持。

跨冻结 P0 回归用两次从干净主分支正式接入的 committed initial、隔离 SQLite、真实 Git 草稿与受控 Native 运行时。影响复核逐项读取第二次提交的源文件和测试变更。适用分区保留完整原稿、原作者 trace 和旧批准引用，仅派当前独审。命中影响的分区重新派发当前作者和独审。无基线路径在影响复核结算后重开 SQLite，沿同一检查点恢复且只保存一次影响复核。核对各阶段真实 Native 资源结算、历史证明和冻结源保留。冻结入口声明主分支为 main 时，干净 feature 的两次正式初始化各走普通 P0，零跨冻结影响复核和来源绑定。入口明确声明 stable 时，stable 的两次正式冻结保留同样复用资格。夹具在 P0 汇总后停止。同一尝试完成当前 P0 whole 后重开 SQLite，仅隐藏复用 owner 的当前独审资源。影响复核、原作者及已保存 whole 保留，缺原独审时不得进入 P1 或新增派发。影响复核的 Native JSON 符合 schema 但重复路径、漏精确路径时，保留该次 Native 输出和兄弟批准。下一正式尝试沿同冻结和同一作者 Git 原字节只重派此影响复核，结果满足覆盖后派当前独审，作者始终沿原会话。定向质疑在原 P0 whole、当前独审及全部 Native 资源结算后正式暂停并登记。冷开继续时保留旧作者与影响复核标记，只新增绑定诊断及证据路径的当前独审。

跨冻结 P0 范围回归使用真实测试文件和共享必验入口的选择器增加，核受影响分区保留复核，另一分区零派发且直接承接真实原作者、独审和 Git 草稿。冷重开验证同一结果，篡改原作者 Native 原件阻断进入 P1。

混合差量回归同时修改生产实现、本区业务测试及其共享必验入口，将选择器扩大为整文件。一次只读 Native 范围检查发现命中的分区，由新作者和独审处理。另一分区在 P0 零派发，沿用原稿与原批准，冷重开重验同一证据。

P1/P2 混合回归用彼此独立的源码和测试变更，验证只派发一次范围检查，其余分区保留原 P1 批准和 P2 实现者、实现规划、局部独审及 V2 依赖边。最终候选仍包含原冻结的所有真实变化。重开后用同一认证结果进入正式验证准备，无额外派发。

同次变更还修改 P1 本区断言所绑定的测试时，局部影响请求仅保留该文件。无关源码和测试各自保留排除证据，当前独审沿旧 Git 稿执行。仅移走共享范围的 Native 原件会阻断已引用该结果的批准冷验。

后续阶段以区外测试和独立兄弟区测试两种冻结差量复跑。核 P1 父与叶、P2 文件规划与构建、V2 局部及依赖边按各自范围承接，仅测试所属分区按原流程续审。历史审查或规划证据失效，以及缺少正式依赖边，均阻断进入当前 V3。

跨冻结 P1 集成回归使用两个正式、无 retryOf 的干净 committed initial，及真实 Git、隔离 SQLite 和受控 Native 会话。原作者的 Git 草稿保留正常提交和原始回执。原独审批准及结构通过后已结算且无裁决分别覆盖。新冻结对实际 Git 全量差量独立复核，最后完成当前 P1 标准只读独审。分别在保存影响复核和保存当前审批后冷开 SQLite；前者只派当前独审，后者零新增派发并保同一个局部结果引用。原本地稿、作者追踪、旧审批及所有来源记录保持。冷开后仅移走当前标准独审的 canonical 原生记录时，即使当前局部结果和旧稿及影响复核仍完整，也不能进入 P1 全树封口或新增派发。同操作正式暂停、恢复并进入新 attempt 时，原件齐全才零派发复用。缺独审原件时拒绝该局部批准，当前不得保存新的局部来源引用。成功夹具在 P1 封口后停止。

三次连续冻结的普通 P1 叶覆盖中间冻结等价承接、影响复核后承接、影响复核判定受影响并重新生成。第三次只有实际测试差量时，影响复核绑定中间冻结的局部批准与独审，保留真实作者与 Git 稿，仅补当前独审。冷开 SQLite 后不增加调用。移走最初作者原件或篡改中间独审的 Git 结果时，当前停止续验。

中间冻结暂停并恢复到第二次尝试时，夹具核对局部批准副本及同源引用，确认第二次尝试无 Native 派发。第三次冻结的复核仍绑定首次实际独审所在的尝试。移走复制来源引用后冷重开，已登记的第三次批准须停止续验。

跨冻结 P0、P1 耗尽一次尝试额度后，通过同一冻结输入的正式 retryOf 承接原分区失败检查点。两阶段在当前操作只补影响复核和独审，旧 Git 原稿、实际失败输出和兄弟批准引用保持。P1 缺少已结算失败的 canonical Native 原件时拒绝派发。仅移走祖先已审兄弟分区的原 Native 独审时，仍保留失败影响复核原件。正式重试明确拒绝缺证批准并引用原局部结果，不新增派发、来源或 P1 汇总。测试同时保留同一操作自动续审的对照。

跨冻结 P1 影响复核回归在两个旧批准分区上使用真实 Git 和隔离 Native 记录。第二分区首次返回满足 schema 的重复路径并遗漏另一条已冻结差量。正式协调器保留原失败输出、原作者稿和已审兄弟结果引用，在同一 operation 的下一次尝试只补该分区的影响复核和标准独审。两次影响复核读取逐字相同的原稿。夹具只省略第二次尝试的可选首次复用预算记录，正式预算及调用计账保持，续审仍不派发新作者。

跨冻结 P1 正式质疑回归保存当前结构通过后独审给出业务 repair 的候选。正式暂停、冷开 SQLite 后，质疑分别核验旧作者原请求和当前独审及只读 Git 树。拒绝冻结树外的证据路径和与当前实际只读 Git 对象不匹配的独审原件。绑定正确的质疑登记后只为同一候选派发当前只读独审，保留旧稿、原始作者轨迹、本次候选摘要及原拒绝记录。

P1 托管独审使用已结算 429 的精确会话后继。回归验证同候选、原草稿与作者 trace、独立后继会话、失败已落盘后重启、无后继或宿主不可达时不新增派发，以及选路可用后沿同稿恢复。

P1 中断独审回归覆盖已保存原稿、无已发布结果、原取消观察与正式停止归档。原操作继续和同冻结输入正式重试均只为该候选派发新的独立审查。缺少原取消观察时阻止该候选的新派发。候选摘要、源码和测试字节、原始作者追踪及原失败收据保持。

原生 P0 调度回归以单并发的真实 Git 草稿先触发作者证据拒绝，未派发该分区独审，随后派发并批准兄弟分区。下一 attempt 沿原拒稿的 Git 字节和逐位置诊断仅修目标区、独立审查，并从逐项预检复用兄弟批准。

原生 P0 同一 attempt 的冷重入回归用隔离 SQLite、受控 Native 和真实 Git 提交。兄弟分区已独立批准，目标作者的原会话已完成归档、草稿已保活，作者证据仍拒绝。模拟尝试失败结算前退出并两次重开 SQLite，分别重现同一拒因，调用、Native 原件和兄弟批准保持。正式暂停恢复新开 attempt 后，只有目标 owner 收到原稿字节与逐位置诊断并进行新独审。夹具在 P1 入口停止。

同一夹具另让新 attempt 的作者用正常空提交保留原稿字节，再在冷重入时令本会话的 canonical 记录缺席。原 seed 和结果树相等，已移除的完成检查点与兄弟批准保持。程序停在回放绑定门，调用计账保持。

同一夹具另在原生资源已结算归档、本次草稿检查点保存前中断。SQLite 冷重入时，承接稿仍对应上一 attempt 的 Git 提交，原 seed 含旧稿而本次 Native 结果含新版。回放保留本次真实作者追踪及新版 Git 结果，只派该 owner 的独立审查。首次写稿无旧 continuation 的对照也重新经过作者领域门，原调用和兄弟批准保持。

Manager 托管夹具让 Claude 准入、ZCode 实际独审发生已结算的 provider EPIPE。真实派发、原生原件及 Git 冷验后，同一候选只再开独审，作者和已通过结构结论保持。
v2 复审回归经 CLI/HTTP 保存精确冻结证据路径，拒绝缺失和无效路径。已提交的漏路径审查只续原独审，冷重启保持同一分析及 Git 稿。齐全的 accept 与 repair 保留真实裁决，并逐项核准兄弟分区的原引用。历史 v1 复审沿原请求重放。

同一操作冷重入时，完整 v2 局部批准可继续封 whole，兄弟来源保持原引用。仅移走原 v2 独审的冻结 schema Git 对象，后续尝试在新派发前拒绝复用局部批准或 whole，只读查询也拒绝暴露该批准。原成功阶段和证据引用保持原样。

旧只读 Native 格式拒绝按原请求字节测试两条路径。在已固定的相同 v5 业务任务中，程序冷验并沿用原拒绝正文及 provenance。新 v6 引入方向与作者意图指导，使旧分析任务和独审 schema 失配，原拒稿不进入新 seed，由新分析和独审重新产生证据。单体与分区均覆源对象、旧记录、投影及最终调用顺序。

用真实 Git、SQLite 和受控正式 Native 复查 [[sync-p0-review-challenge]]。暂停的三分区原批准不得直接放行受质疑 owner；该区同候选新独审。若新版独审返回真实业务 repair，只有该 owner 续原稿及新发现；其余原批准不派发。 最新作者完成新 Git 稿并收到新一轮 repair 后，下一次作者派发正式失败且没有新产物。SQLite 冷重启后核对原派发与 Git 稿，只有被质疑的 owner 沿最新稿及发现完成新独审。

普通正式模型切换回归用隔离 SQLite、真实 Git 稿和受控 Native 资源桥保存 Claude 作者原件。作者完成后，执行失败及覆盖协议失败分别保留待审分析。重开 SQLite 后，ZCode 只派新独审，保持兄弟批准及原输入和原稿，下一次正式重试沿混合模型原件组成完整 P0。新独审返回真实业务 repair 时，后继重新分析并得到原作者 Git 字节和原独审发现。输入、分区计划、schema、作者身份、作者模型、scope 或正式重试关系失配时不取得续审资格。上述受控调用回归在 P1 入口终止。仅分析分区另经真实 P1 封口和正式 null 扩域，实际准入 scope 含冻结计划之外已有授权的既有 RULE，SQLite 冷开后沿原 P0 批准和 P1 覆盖只派候选独审。该场景在候选独审入口终止。旧 inline 指导的普通进入路径则在首次 P1 派发前拒绝仅分析承接。

P0 传输冻结回归核新 attempt 保存 `reviewCoveragePreflight` 与 `reviewDuplicatePreflight`。已冻结覆盖自检且已有预留派发的旧 v6 继续保持重复项自检字段缺席和原请求绑定，其他历史协议沿原件恢复。

正式重试的 P1 双分区回归使用真实 Git、隔离 SQLite 与受控的原生会话。兄弟作者失败终止旧操作后，新 operation 续用 P0 与结构已通过的本区 Git 产物，只为合格稿派发新独审。验证独立身份、只读树、原拒稿字节、原记录和证据摘要，冷读必须按原失败来源认证拒稿。单个父接口失败的聚合保留真实局部引用和相同诊断副本，聚合冷读沿局部核验两次原生拒稿，篡改外层副本须拒绝。无输出的失败独审经正式恢复生成已停资源与精确只读归档后只续原候选，剔除实际失败观察的反例在该 owner 新派发前拒绝。真实原生派发记录中的托管额度失败只按源失败会话的 Manager 回执选该独审后继，同时保留兄弟分区正常组选路。 中间正式重试无可用后继且 owner 未派发时，下一次经 SQLite 冷开和新 retryOf 仍用原失败会话请求后继，原作者与兄弟已批准结果保持。Claude 缺 final 的正式续审 fixture 核对真实进程退出、canonical 回合、只读工作树和原 Git 归档，审查依据保留无 raw 的实际状态。

同operation格式续审回归以真实只读Git工作树产生原失败收尾的 `failedWorktree`，验证首次及连续两次格式拒稿后只重审同一候选、原生成trace/Git稿不重派，拒稿附件逐字保存。正式checkpoint与canonical见证路径不一致的反例在派发前拒绝。 Spec→Code 回归另以真实 Git 候选和 SQLite 冷重开证明，原 Native 完成但拒绝结论缺少 findings 时，新尝试仅派发独审，提交树和 builder trace 维持原身份。

真实 Git 和隔离 SQLite 中，P1 候选结构通过、原独审因无效 affectedIds 被拒后，在写入结果与汇总 attempt 失败之间正式暂停。恢复后只为原候选新派独立审查，原生成 trace、候选摘要及正文一致。原审查缺失、追踪摘要失配或正式 Native 资源的原生完成记录不符时，拒绝恢复且零新增派发。

分区回归在局部候选和只读独审拒绝已正式结算后，模拟同一次尝试因其他分区停止待证而记录 `cancellation_pending`，或因原检查点不匹配而记录 `checkpoint_artifact_binding`。恢复后本分区只派新的独审，沿用原 Git 草稿对象、原生成追踪和候选摘要。拒稿原件表示不匹配时，返回 `review_retry_binding` 并保持零派发。夹具验证已结算历史的续审入口，兄弟会话停止和 Codice 全树验收由实际运行证据证明。

候选换模型的混合独审回归在真实 SQLite 冷恢复期间计数格式判据的单对象 Git 调用，保留合法 repair 与格式失败的分流。候选、已审结果及原 Native 绑定继续精确核验。

正式模型交接回归使用真实 Git、隔离 SQLite 与受控 Native 原件，先保存混合 accept、合法 repair 及格式失败的候选，再以直接父 `retryOf`、原预算族和新模型接入。现代与旧 git-json-v4/v7 两种原 P0 均保原 resultRef、原请求与调用账本，只补失败独审后进入精确 P1 owner。新独审完成但 aggregate 尚未保存时正式暂停，SQLite 冷重启沿同一 resultRef 零调用补齐聚合，并核原 publication parentCommit/tree。原 P1 为 needs_input 时逐值保留 GAP；候选、Native 或 required outcome 缺证时零新 P0/P1 派发并明确拒绝。该证据只证明编排与来源认证，不冒称真实模型、V3 或正式交付完成。

混合候选的冷验计数检查同一真实冻结 Git 树只完整读取一次。原候选、已拒稿及全部独审结论保持完整认证。

旧候选回归用真实历史程序自然产生 git-json-v4 / v7：四组 P0、三个真实 P1 与一个仅分析 owner、合法 repair / accept / 格式失败三组 P2。原轮尚无正式 attempt.candidate，经 SQLite 冷开及 canonical Native/Git 冷验，只新增原格式独审，再仅重派命中 P1；原 v7、全部旧 CAS 和 source/index 不变。另经两次真实正式retry与显式换模型继承原P0及已审P1，保部分P1后的原范围；SQLite冷续同样只补格式审查再返命中owner。逐 owner及祖先控制机会、缺 P0 原件、Native 输出身份/原生产者模型漂移、无retryOf的跨 operation、祖先结算拒绝、缺null扩域证据、缺 P2 outcome、未结算资源及 scope 退出后的普通指导版本门均有反例。旧producer另自然保留needs_input的P1与缺席GAP复核阶段，冷续须保持格式审查、owner返修、新并集GAP复核的先后。该隔离场景在 V3 前硬停，不把受控 Native 输出冒充真实模型或最终交付证据。 只替换局部读集并重算相关引用时，旧中间实现最终在独审摘要门拒绝，恢复后的门在检查原 Native 证据前，先对照原 whole 的冻结读集并报告该局部失配。

旧 Git 程序和受控 Native 响应共同产生 v8 候选回归原件。code→spec 混合 P2 候选经 SQLite 冷开，同 operation 重新执行当前 P0/P1/P2，保留仅分析分区可见的共享作者意图及原失败、CAS、Native 和 schema 字节。显式换模型交接断言 `review_handoff_binding` 和零派发。spec→code 通过公开 `SyncApplication.submit` 同模型 `retryOf`，分别核对原候选只遇 V3 预检失败时完成新分析、生成、独审与新 runId，以及旧后继已结算 V3 时在派发前返回 `candidate_retry_binding`。两路比较原记录与原件。

已在 applying 的交付对照令原分析 wrapper 缺少指导字段，在真实 Git 提交后中断 journal 结算，经 SQLite 冷开恢复同一 receipt，核对原提交、模型用量、checkpoint 和 source/index。上述交付测试的 V3 由受控驱动提供，Git、SQLite、journal 和 receipt 由实际交付路径生成。

P2 混合失败使用真实 Git/Native 资源记录与 SQLite 冷开：普通 repair 排首、后组 contract-omission、另一组格式失败和一个 accept 同轮结算。冷续只重派原格式稿，保相同 candidate、合法 repair/accept 的原 resultRef；之后只回相应 P1 owner，保未命中原件与旧 CAS。覆盖完整 aggregate 后失租约的 superseded/null、零调用中间 attempt、缺 required outcome 及资源未 removed；不得补旧失败或收据。权限回归另在同 owner 核 ordinary 白名单与 omission 的已接受字段保护，不以并集扩权。

P2 同稿续审期间让 Manager 预约返回明确拒绝，验证原 review 会话以 `notStarted` 结算。SQLite 冷启覆盖新汇总以及旧汇总只保留业务 repair 的状态。仅重派拒绝组的 review，候选、原稿及其它组的 repair、accept 引用保持，补齐独审之后才进入 P1 owner。

同一矩阵另含尚未结清的新候选 GAP，仅在隔离控制前置模拟历史可选 GAP 复核 stage 缺席，其余真实 Git、SQLite、Native 和 CAS 字节保持。冷恢复仍只续 P2 格式组；普通与遗漏 owner 新独审及严格 seal 后才派新 aggregate 的 GAP 复核，协议阶段无 P1 或 GAP 派发，原 GAP 各字段与旧 verdict/ref 保持。

同 owner 的后续 GAP 续稿分别覆盖已批准 RULE.basis 事实修正与合法新增 AC。新并集 GAP 独审后再次重开 SQLite，仅命中 owner 沿最新 acceptedRef 和 Git 草稿继续；新输入不携旧普通或遗漏权限，所有非 GAP 项、元数据、raw 与原 checkpoint 字节保持，最后重做 strict seal。回滚事实或丢弃新增 AC 的负例须以 candidate_gap_scope_changed 在独审前拒绝，不靠扩大原 P0 或合并诊断修绿。

当前协议的只读候选续审回归通过真实 Git 草稿取得当前 P0 与 P1 原件。有限预算、多个格式拒稿、独审缓存和锚点返修均从各阶段的冻结输入与精确 Git seed 检查。冻结上下文旧运输另由历史请求验证。

文件规划的续审场景从 raw-only 目标和当前 native-worktree 计划开始，P0/P1 正常提交真实 JSON，P2 再规划并正常提交原先缺席的新源码与新测试，以及获准的 Spec 映射。正式 null 扩域及 V1 通过后，格式失败只续原候选独审，不重派 P0/P1、implementation_plan 或 builder；前后 candidate 和 file-writer 证据相同，作者 HEAD、index、WIP 与新增路径的原缺席保持。引用绑定回归覆盖未知路径、未知 ID、未知 affectedIds 和跨 owner 正文。冷恢复原 Native 完成结果后，只派同候选独审并保留兄弟 accept；替换原 Native turn 或缺少聚合候选检查点时零重派，修正引用且通过完整独审门的业务 repair 继续派原精确 owner。受控 Native 回应夹具在 Docker 前停止，真实模型、运行验收和交付需另有原件。

多 owner 候选独审失败回归从全局 generation 保存到失败结算统计阶段读取。每轮局部结论只共用一份索引，完整历史对象克隆为零，继续核原预算、格式续审范围和旧审批。

正式重试回归核对普通 P1 结构诊断不会阻断已审 P0 原件复用。P1 实际使用旧稿时继续校验原 owner、schema 和 Git 引用。 两次正式重试复用的局部批准须可作为只读 V1 返修基线冷验，删除重试关系或当作当前诊断后的新独审均拒绝。

Claude P0暂停/失败与ZCode P1已提交稿经正式close后，在新attempt沿原Native/CAS/owner/schema及source/tests保护面取同一原JSON，继承未批准材料而非从零派发。私有fixture从首个session创建起固定cwd/commonDir；临时恢复后目录再移除，原record/Native文件、checkpoint/resource及archive SHA逐字不变。callback失败、restore后半失败和registry前出现matching checkout的边界由[[sync-native-run-regression]]证明；均不得启动旧Native或改旧批准。

多轮V5事实返修经真实Git/隔离SQLite及独立Native审查accept进入V3恢复债后，同attempt再次调度结算pending，再正式pause/run新fence，须保持最新已审desc/expanded/basis、完整同一候选与原Native独审provenance，零新增模型。独立旧cleared历史形态只追加受控的repairContext-only stage，原因果CAS与原件保持。缺因果及冲突base在模型派发前拒绝，既有去repairContext、模型及候选漂移反例保持。受控运输及Native fixture不代替真实产品验收。

当前有效lease的V3首次materialize SSH故障在真实临时Git/私有SQLite保存planned资源与recovery_required stage，跨过原验证deadline后仅正常runSyncOperation重调度。旧版仍planned且复用原Broken pipe。新版沿同run/resource的生产executor/helper形成closed、effect排空、精确absence、timeout terminal和cleanup/removed，保原失败CAS根、候选、请求、deadline及源码/index，无新模型/attempt/run/upload/create/start或journal，失败按原预算结算并释放租约。实际内核锁仍被持有时，新观察须为busy且保planned/容量/有效租约，当前Native资源原件保持。removed重入不访问driver/SSH或写checkpoint。共用原运输fixture，既有AC-REMOTE断言/模式不变。新增SSH包装故障及Native账本均为受控上游，不声称真实模型、远端Docker或Tiny最终验收。

原候选零调用续验实际完成隔离driver验收并正式removed后，在V3 saveStage注入记账失败，原attempt保candidate但无V3 stage/verification aggregate；同parent仍归并失败child，正式retry最新child旧版重入第七次P0，新版只读冷验所有原资源及完整祖先，零模型产生本次V3/V4/Git。旧资源checkpoint写入计数为零，原失败/资源/checkpoint逐字保持；原业务测试failed及额外未知removed资源分别在新V3前明确拒绝，零模型零派发。该受控故障只验证业务记账边界，真实内联stdout SHA故障由[[sync-checkpoint-evidence]]治理。

空失败后继整链回归先由正式续验在原P1独审证据暂不可认证时形成零调用/零派发且无candidate/verification/资源/journal的真实failed操作，恢复原证据后同parent新request仍归并原失败、不resume；随后以最新failed child为retryOf，旧版第七次调用重入P0，新版逐跳认证空后继再冷验原完整祖先，连续V3运输失败后零模型生成本次V3/V4及正常Git receipt。中间impact漂移仍拒绝，原失败及checkpoint保留，不修改store幂等或按特定failure.code授信。

正式续验的P1冷验另覆盖原Native verdict=repair且只有合法implementation-review、P1程序已structurePassed/reviewPassed的实际持久形态：六阶段真实Git/SQLite先到V3前置unsupported，旧版readonly_spec_repair_binding误拒；修复后保原repair/diagnostics/trace/CAS，零模型续验并产生本次V3/Git交付。取消批准标记、缺deferred或自定义业务repair不获资格；缺原独审Native证据仍拒绝。现场005只读原件按同一纯查询与原Native/Git绑定逐项校准，不能把受控fixture当现场最终交付。

严格续交付回归由真实临时 Git、隔离 SQLite、受控 Native 与验证驱动先完成同一冻结候选四层验证，再使实际 canonical hook 缺席。原失败只保准备所有权与原验证，无交付分支、绑定或 journal。还原原 hook，经公开正式 retryOf 承接原件，验证 V1–V3 摘要、零新增模型和隔离运行、新 V4、正常 Git receipt 及显式采纳。再次失败的后继须保同一来源。冻结 oracle 或政策变更、原 V3 阶段或正式失败原件缺失、已存在私有 Git 分支均拒绝；原源工作树和 index 在采纳前保持。

带嵌套诊断的原封口夹具先在真实 Git 中失败，再经正式重试承接原 P0/P1 并完成四层验证。后续正式准入将非直接父 writer 与原失败 attempt 置为 `superseded`，原诊断与封口引用仍能冷验。撤去原失败或结算证明时在首次派发前拒绝，下一正式重试逐跳确认该零调用失败无资源或副作用，再凭相同原件续交付。

同operation的合法deferred P1在真实Git、隔离SQLite和受控Native资源桥中先经历builder格式失败，重试及冷重启只重派builder，原P1引用保持；已有候选的独审格式失败只续对应独审，保candidate及builder traces。普通业务repair、原Native生成或独审身份漂移、Git保活缺失均不得借deferred复用批准。旧重复细化场景先保留两份相同输入但正文不同、各自通过完整独审的P1，再以后一份实际生成候选；失败前后只切换受控历史读取，不删改SQLite原件。续审须精确保留生成时的后一份P1；其原Native认证被破坏时零模型拒绝，首个批准正文不能代替候选来源。该回归在续审派发入口停止，不代表真实模型、Docker或产品交付完成。

真实临时Git、正常阶段提交、隔离SQLite和受控runner先完成P0分析/独审、P1生成/独审、代码生成/独审，冻结候选后由受控V3前置能力失败形成verification_unsupported且无验证资源。修复前正式retry再次进入P0的第七次调用；修复后SQLite重启并经公开SyncApplication.submit/retryOf继续同候选，连续两次运输失败仍零新增模型派发，最后重新产生本次V3/V4和正常Git交付。输入源码、oracle、配置、request/policy/impact/readSet/scope、candidate、P0/P1/最终review/V3原件或发布父树漂移须明确拒绝且不回退生成；原失败operation/attempt/CAS及source/index保持。新增同一完整六阶段场景在原HEAD提交后、capture前为只读oracle追加合法换行，真实冻结metadata publication parent：旧版正式retry误拒，新版认证新旧metadata与相同实际tree/frontier后零调用交付；伪造旧parent身份继续拒绝。双owner跨依赖场景实际完成两个local和一个edge独审，再只从aggregate删除edge member及其trace、保原Native/局部独审/预算及候选；旧版误入V3，新版按唯一dispatch精确集合拒绝，完整双owner对照仍零调用续验。另以公开入口显式选择新model，按原正常retry重新生成和独审六阶段，不复用旧候选批准；无模型/CLI/BaseURL白名单。受控Native与Docker driver只证明编排及Git/SQLite事实，不冒称真实模型、远端Docker或Tiny产品闭环。


连续返修的受控Native/Git/SQLite整链先在A3仅批准RULE-EXPORT-05并过strict seal，随后真实code_review仅指RULE-EXPORT-02。A4故意重改未命中05，在独审前以rows_patch拒绝；A5省略05只更新02，仍继承首轮05精确值，最终strict seal/V1通过。两轮当前relatedIds不累加，raw、其他业务列和全部源码/tests对象保持，aggregate.beforeDigest仍原作者摘要。最后一次完整P1已保存后模拟进程边界，SQLite再重启仍复用同attempt P1，零额外生成或独审，并在同一完整候选继续V1。

只读事实回归使用受控Native runner的真实Git草稿、隔离SQLite和已认证当前code_review：A1的V4批准owner保持原件，A2正式暂停且superseded/failure:null，SQLite重启后仅新A3冻结V5并正常重派生relatedIds、生成及独审。A3已保存只读来源provenance至首次生成派发之间，草稿查询不得再构建同A1的typed检查点视图。两条命中RULE.basis、desc及expanded修正后strict seal和最终V1通过；raw和全部业务/AC/VERIFY字段逐值保持，code_generate为零、source/tests path-mode-OID及absence不变，Docker前停止。旧A2的repair-input只保一份原ref/字节，旧relatedIds缺席可冷验但不授事实权；已存在字段或message损坏继续拒绝。V1–V4/缺席与V5的既有reserved请求矩阵逐项核prompt/inputDigest/schema/seed完全相同，不重签旧请求。

P0 transport 回归让同一 operation 的三兄弟分别精确已停 EPIPE、原业务独审拒绝和通过独审。真实 Git/隔离 SQLite 的下一 attempt 只重新分析并独审无稿失败区，业务拒绝区保 readyAnalysis 和原拒因而只续独审，已审区原 refs 承接且零派发。原端到端受控 ZCode adapter 保专用 code 和冷重放身份；普通 errno/同文本 generic、错 stop/turn、未知停止和兄弟资源未释放均拒绝自动重试。既有 P0/P1 停态稿门及完成后 events RPC 的独立回归保持。

P1追加A正常Git拒稿→B新物理EPIPE无witness→C原bytes续改并独审，以及旧物理晚观察不盖后来正常Git反向；A完整finding进入C且priorDraft角色清除。parent/新旧诊断的比较另由真实elaborate冻结任务、生产elaborationMaterialContext、原物理observer与新seed回调组合覆盖，原整树比较先fail，精确投影后pass，source/tests/非角色Spec差异配对拒绝；formalNative/stop认证复用前述coordinator真实fixture。此组合不假称现场模型全链验收。

P1 根级适用性与分批草稿回归核实新阶段同时冻结两者。writer74 已有的 v5 阶段沿原提示恢复，writer75 已有的阶段保留根级适用性指导。真实 SQLite 关闭重开后，三个版本的生成与独审均逐值重放原预留请求、schema、派发登记和检查点。

逐值相同的P1草稿及运行诊断经过真实Git与隔离SQLite的分区协调器，在新返修请求只发一组完整发现及第二角色引用。原检查点保留两组原值，短版定位及不合格owner反例继续走各自门禁。稳定派发回归同时核新attempt的提示冻结字段和历史reserved请求。 Native 父接口独审标记只在新阶段冻结，旧 reserved 请求的提示、schema 与摘要逐值重放。新父接口续审在原稿结构通过并遭完整实现绑定拒绝时验证相同候选、源码和测试 Git 对象。混合业务修复仍续生成。候选、原稿、只读树失配或重复审查身份均拒绝。 受控 Native 入口回归分别保留及省略原已完成独审的 canonical 会话见证。见证有效时仅续审原候选，缺失时返回绑定错误，零新派发且无新 provenance。三次 attempt 的回归依次保存格式拒稿原字节、核对后继只读树上的精确附件并记录绑定拒绝、只续审原候选。候选变更的 Git 对象逐值保持。

普通完整叶的同一夹具覆盖纯 `review_implementation_binding` 拒绝、原独审 canonical 见证缺失和混合业务发现。自动重试及重开 SQLite 后换模型的正式重试只续原只读 Git 候选，保留原作者、稿件 OID、提交、树和候选摘要。缺失见证时零派发，混合发现仍续生成。父接口的后继独审沿已认证的候选基础树，只携最新绑定拒绝，原格式附件仍可从前一审查原件核验。

完整叶范围绑定回归用真实 Git、隔离 SQLite 与受控 Native canonical 原件。原独审引用不存在的条目，程序确认结构通过且只记录绑定拒绝。普通可返修尝试与兄弟分区终止后冷开的正式 `retryOf` 均只续原候选独审。损坏原独审 canonical 身份时，受影响叶在派发前以 `review_retry_binding` 拒绝。混合有效业务发现时继续生成与独审。连续格式拒稿和绑定拒绝用例验证原附件字节与只读树，并在最终独审恢复候选基础树。

新增真实Git/私有SQLite/正式ZCode stop场景：EPIPE前仅有untracked invalidJSON且HEAD==seed，旧clean门重复失败，修复后新seed保原bytes；tracked/staged亦然。核较新physical承接较旧认证稿、旧physical晚观察不覆盖更新Git、review仅续审保ready及原诊断、P1物理稿续改正常commit后独立accept；source/tests/schema/context/index/owner/session/stop/seed/root/fence/CAS反例拒绝。原record/checkpoint/Native文件/raw index/HEAD/源draft逐字保持；只证明受控真实机制，不替代现场模型恢复。

已停止的 P0 分析正常提交与普通 ignored 缓存并存时，旧协调器在下一派发前拒绝。新协调器从同一真实 Git 对象冻结未批准草稿，复核新 seed 精确字节与原 Git、索引、Native 原件。新请求保留后冷重启 SQLite 并改变旧工作树，正式续入的请求与保留摘要逐字一致，仍仅一份材料证明。托管投影及伪造保护文件反例沿 [[sync-stage-worktree]] 的相同提交验证器。

ZCode停止材料回归复用真实Git/私有SQLite及正式adapter.stop/资源恢复：旧cancelling→cancelled与新failed+exactstop均在新fence续较新正常提交的原bytes，existing较旧认证draft不能遮蔽它，原业务诊断、已accept兄弟和预算保持。v3 explicit/default另以真实receipt核无messages的只读投影；session/turn/input/query/messageId/model/workspace/stop/seed/source/tests/schema/owner/request/fence错配不授材料，cancelled终态仅无进度skip，有新稿拒绝。P0和P1分别覆盖exit.json单独ENOENT：暂停首次资源、正式recover后移除exit再resume，候选须在物理/Git读取前跳过；精确对照原attempt/plan/checkpoint refs确认它没有形成新provenance，P1没有候选或验证。present-but-invalid exit、坏JSON及缺plan/send仍拒绝；已认证历史材料、错误与兄弟结果保持。旧record/Native文件、原attempt/checkpoint/resource逐字不变，不追加冷停止观察，不冒称真实模型、远端EPIPE修复或交付。

P0 历史 ZCode 结果未发布的回归使用真实 Git、私有 SQLite 和正式停止与归档。原 Native 已成功封存、正式观察到失败、最终结算为 cancelled 时，下一 attempt 跳过该来源并用无旧稿的 seed 派发。封存被改、exit 缺失或未曾正式观察失败时不得派发。原归档引用、Native 字节、原 attempt 和资源保持。尚未结算的 RPC 资源应返回 recovery_required，等待结算并保持后续派发为零。新 P0 的停止材料引用保原状态码与来源引用。损坏的旧终态 JSON 仍明确拒绝，正式失败摘要不携解析原文。

新 P0 冷恢复回归校验失败诊断正文缺席于 Git context、Native 请求、continuation 与失败证据。业务返修通过真实原审查的 Git 引用读取拒因，经过中断与承接副本仍须指向原派发。正式 retryOf 的祖先以 unsupported 结束、没有分区失败正文时，同样核对原 owner、完整输入、审核范围与原生身份，拒绝被篡改的审查。原 JSON、已校验分析与兄弟批准来源保持。

新 attempt 在真实 Git 和隔离 SQLite 首次冻结 git-json-v6，保留 v5 分析自检对未变化只读验收来源的定位，并向分析与独审传递相同的当前作者意图规则；真实 v2 计划方向进入 Native task，旧计划无方向时为 null。已有 git-json-v2/v3/v4/v5 检查点与预留记录保持原对象、原选择及对应自检范围，不补 direction 或新指导。v1、缺席与未知传输的回归保持。旧 v5 和新 v6 的正常 Git 生成与独审核对已审 wrapper 如实记录分析时的版本。v5 原 analysis 字段缺席且 wrapper 为 v7，v6 的 analysis 与 wrapper 均标记当前指导。原 P1 派发和结果内容摘要继续绑定。

P0 context运输回归在真实Git/私有SQLite核首次冻结协议、已冻结git-json-v1/v2保持原样、已有checkpoint缺席字段继续legacy，以及reserved原plan与checkpoint原bytes不改。字段存在但null、空串或未知版本在派发前明确unsupported，零runner/零dispatch。旧Native原final迁入下一精确draft，context/schema按各自角色只读；legacy→file、file→file的正式retryOf、后置分类回审、续审及完整业务finding沿同一原件认证，P1任务消费者保持原协议。模型、权限、source/tests/index、业务摘要与独审门保持；受控Native接缝不冒称真实模型或EPIPE修复。

P1范围冲突回归用真实Git/SQLite证明：冻结owner旧文案repair仅重审同candidate，多个attempt保留原generation真实dispatch/summary/Git身份；原Native请求或candidate摘要损坏时零后续派发。认证且removed/stopped的失败小回执与failedWorktree仍能精确续改原Git稿，不要求成功generation trace或继承accept。同attempt已有父接口accept且本owner为空cancelled时，正式pause/resume仍回到此前同owner局部诊断，不误取aggregate末轮。受控runner不冒称真实模型、Docker或Tiny闭环完成。

Native Spec→Code的builder冷验与受管测试null扩域夹具，其P0分析和独审也须按当前真实草稿协议写指定JSON、正常Git提交并返回summary与精确seed/result见证。新增AC.test技术绑定通过既有受控作者raw编辑冻结真实请求，保持原业务义务、断言、oracle及写路径集合，不能仅修改plan.rawSource或放松未受影响owner门来让夹具通过；后续仍证明只续原候选独审、不重新生成P1或builder。

多组格式续审交错回归除原A/B调用数、已accept原件/ref和同candidate保持外，必须实际到达夹具预期的unsupported终态，全部attempt已结算且无未恢复资源；不能把SYNC_FENCE_EXPIRED或仍running的写权异常当通过。记录原30秒租约、1秒心跳及实际续租间隔协助定位，生产调度让步而非拉长时限，原独审和写权门保持。

P0 精确变化路径自检的首次协议冻结回归核新 attempt 选择字段，已冻结 v6 及其 reserved 原件字段缺席、请求字节保持，非分区请求仍沿原提示。

P1后置分类回审回归必须覆盖单体/分区、重新判定allowed_change及维持refactor两条真实程序路径；完整finding、旧新条款、代码差量与原analysis/result/candidate引用只作为同owner的非权威质疑。新分析及独审后依赖P1重新绑定；缺ref、foreign owner、无关条款与旧reserved不取得重新授权。原Git稿、原引用和未受影响P0保持；格式失败仍续原文件。核心用例须到受控P1独审accept，旧短errors的真实caller回归单独核完整定位，不把受控runner、独审入口或零code_generate冒称真实模型与最终交付。

P0丢稿修复的失败对照须先由真实Native资源桥持久化同一syntax/schema拒绝原final，再经authenticateNativeRejectedFinal核原schema/request/身份/停止证明；下一attempt在协调器外检查临时seed的exact原bytes、只读业务schema及原具体错误。旧实现必须在该原文缺失断言失败，新实现同例通过；仅read/edit模式前置断言失败只能说明草稿transport未启用，不能当作原JSON丢失的复现。此受控runner接缝仍不代表真实模型完成。

Grok P0 分析逾期退出的回归以真实 SQLite/Git 和受控原生资源桥记录原失败、停止及正式归档。对照原实现的续修种子未保留最新版正常提交，修复后相同正式重试须逐字续入最新草稿、继续派发分析，并保持原失败、草稿归档、源码和测试对象。此回归只证明材料接续，不表示独审或交付通过。

同一回归覆盖 Grok 完整 P1 细化。正式重试在新生成工作树逐字接续归档草稿，来源保留 `approved:false`，随后用新生成和不同的独审会话产出已审阶段结果。原失败和归档保持不变。

托管 Claude P1 作者额度回归以隔离 SQLite、真实 Git、受控 Manager 路由与原生子进程重现。作者先正常提交原草稿，进程随后以真实 429 标记自然退出。兄弟分区的独审返修成为整轮失败，另一分区已有批准。正式续跑验证失败作者的最新归档草稿逐字进入新作者工作树，保留另一分区的独审批准和两类原失败。新作者正常提交后由不同会话完成独审。

Grok P0 独审退出超时回归使用真实 SQLite、Git、原生资源桥和受控 CLI。首个独审写入并提交 accept 草稿和结束事件，进程直到退出期限之后才停止。核对原独审 failed/removed、保留停止证据、无批准结果。原 operation 下一 attempt 只派发新独审，核对两次待审分析逐值一致及独立会话身份，确认只有新独审通过后才离开 P0。分区场景分别耗尽尝试额度与返修额度，核对剩余调用可在本轮完成其他独立分区的分析与独审，失败分区仍待处理且未开启新一轮。全程保持作者工作树和索引，回归在 P0 后停止。

Grok P1 只读独审退出超时以真实 SQLite、Git、原生资源桥和受控 CLI 重现。原生成候选通过结构且有正常 Git 提交，独审成功终态后进程逾期退出，原失败经正式停止和归档。下一 attempt 复用逐值相同的候选及原生成身份，只派发新的独立只读审查。缺原启动原件时零新派发，原失败仍保留。回归在 P1 后停止。 ZCode 的错误任务反例在新 attempt 领取后才替换历史读取视图，先以原件完成资源检查，再验证候选任务绑定拒绝且零新派发。

同一 Grok P1 受控 CLI 在首次只读独审发布终态前退出，正式资源保留未发布回合的 `created/cancelling`。经正式暂停、资源结算与 SQLite 冷开后，只为原 Git 候选开启新独审。核对原失败、资源、作者追踪、只读树和最终结论。缺停止观察、取消凭据指向另一启动或已有原生结果时零新派发。

同一真 Git、SQLite 和 Native 运行夹具在首次独审进程启动后注入一次周期观测读取故障。原运行、失败和正式停止均由生产运行路径落盘，下一尝试只派发一次原候选的只读独审。历史失败观察缺失、末条停止证据缺失或归档树失配均零新派发。

同一受控 CLI 另覆盖分析退出超时。新 attempt 在同 operation 逐字读取原 Git 草稿，重新提交新分析，并由另一个会话独审。原失败保持无批准、原草稿归档和作者源码/索引保持，结果证据只引用新分析和新独审。

ZCode P1 父接口用真实 Git、SQLite 和受控 Native 资源桥保存原结构通过候选与独审 `unsupported`。验证首次失败后没有自动派发，显式暂停、关闭重开数据库和恢复后，新 fence 仅派发一个独立只读审查。原失败、候选、草稿对象、生成追踪和源索引保持。固定公开失败投影一致时，篡改 provider 归因、turn、停止或原发送输入，以及原件缺失、CAS 摘要不符和 JSON 损坏，均在新调用前以 `review_retry_binding` 停止。其他 `unsupported` 走原恢复流程。注入程序异常、只有 errno 码的错误和 Git 进程启动失败均保留原诊断和零派发。对已持久化候选来源及已保留独审派发两处分别冷重启，旧 writer62 均拒绝，新 writer63 在同 fence 仅重开精确独审。测试在父接口审查结果持久化后停止。

P1 格式失败续审回归补充并发协调异常中断。在真实 Git 和隔离 SQLite 中保存结构已通过的局部候选、原只读派发和格式拒绝，阻断聚合。显式暂停并恢复同一 operation 后只新增一条独审，比较精确候选、原作者追踪、Git OID 及独审拒绝原件。原 attempt 未自动重试，也未得到批准。

ZCode P1 作者的 provider EPIPE 回归以真实 Git、SQLite 和受控 Native 资源桥留下原 seed 上唯一未提交的 JSON。原失败不会在自动轮询时派发。显式暂停、资源结算、冷开并恢复同一操作后，新作者只续该未批准稿，正常提交后由独立会话审查。双 owner 并发中由另一 `unsupported` 主导汇总时，仍只按本 owner 的原失败认证。验证原 Git、index、Native 文件、请求、失败和资源证明逐字保留。无稿、普通模型不支持及正式跨操作重试不复制该材料。额外工作区文件、源码或 schema 变化、错误输入、归因漂移或未知停止拒绝接续。夹具在 P1 与 P2 之间停止。

物理稿来源已保存及续稿请求已保留两处冷停后，writer67 均在写入和派发前拒绝新版 SQLite。writer68 在原 attempt 恢复，使用同一未批准原稿 SHA，已保留的请求摘要逐值一致。[[sync-migrations]] 所需 online backup、事务及原历史记录由 [[sync-store-regression]] 验证。

授权稿缺席而原工作树仅留未跟踪辅助脚本时，精确 provider EPIPE 的新作者收到原 seed 和零材料，旧脚本逐字保留。同操作续跑时，夹具复现未跟踪草稿、辅助脚本和被忽略的运行日志并存曾中断编排，随后核局部拒绝的原稿及 Native/seed/index/状态摘要留证，新作者获得无违规材料的 seed 并完成结构检查和独立审查，旧工作树、原始资源和检查点逐字保留。有 tracked 源码改动或正式跨执行器重试中的混合文件继续拒绝。

正式跨执行器重试覆盖真实 Git、SQLite 及受控停止 ZCode 原生资源。从原正式失败 operation 启动独立 Cursor 夹具，查原 JSON 逐字进入新作者，正常提交后再独审。核同执行器、多跳祖先、错误原 seed/输入/模型、HTTP 429 及保护面越界不获材料。无稿沿空 seed。另以原生通用失败及已认证的嵌套 HTTP 429 覆盖旧手稿目录有未跟踪文件的情形。新作者从原空 seed 启动，原资源和辅助文件保持。登记来源及保留派发两处冷停均拒绝 writer68，同一 attempt 的新 writer 恢复保持原材料 CAS 和已保留的派发摘要。

另一路让接续的分析会话仅返回正常回执并保持原 seed。核其 Native 资源成功结算、原 Git 书证没有新提交、程序不产生批准，原 attempt 留缺少新提交的失败类别。下一 attempt 逐字续原草稿，正常提交后才开启独审；最终分析不得引用上轮无提交的回执。

Native P0单体与分区使用真实临时worktree、Git提交和SQLite检查点，分析/独审syntax或schema拒绝后沿同operation/原预算续原草稿，独审格式拒绝不重跑已校验分析。独审accept的change.id尾字抄错须先持久拒绝并关闭重开SQLite，下一attempt只新派review，原JSON/schema字节及OID、完整missing/unknown诊断与分析trace/OID保持；原accept不成为批准。完整合法业务repair仍按analyze→review→analyze→review续原分析，新review不带旧稿；三attempt兄弟已审原件及各自provenance保持。旧reserved只读派发不补协议，其认证Native错误/CAS原bytes通过原资源桥进入下一真实草稿seed，记录native-material provenance；旧原件保持，不造历史Git witness或业务批准。只读源码/tests及原index保持，回归在P1前明确停止，不调用真实模型、Docker或采纳。

P0协议续审与语义repair的组合回归关闭重开SQLite：A1分析后review协议拒绝保ready，A2仅review合法业务repair清ready，下一attempt必须续原分析JSON并收到完整finding，再派新的独立review；连续两次协议续审同样逐跳回真实分析来源。额外重放旧版本已持久的较新搬运状态：旧ready及review稿仍来自A1，新review经真实Native资源桥cancelled/removed且无result/failure，再冷恢复仍选A2最新semantic resultRef，不能认证旧review为搬运attempt的新产物。同OID的schema/resultCommit/purpose或provenance失配，以及Native原operation/inputId或内部摘要自洽但业务inputDigest不同的来源，均不得取得继承分析稿资格。已accept兄弟精确复用原ref和真实两次调用，原source/tests/index、预算与零journal保持；受控Native桥及正常Git提交只证明编排/来源认证，不冒称真实模型、Docker或最终交付。

正式已审Native JSON用真实正常Git提交与独审建立后，实际P1全null扩域改变读集/基线选择，再经真实V1锚点拒绝及正式pause/run留下无产物控制attempt。恢复后的下一Native seed须保原草稿path/OID/完整字节及当前精确schema，局部inputDigest改变不丢材料，也不继承旧accept；原已审JSON、generation失败和refs逐字不变。此受控runner只证明材料续修接缝，不冒称真实模型、Docker或交付通过；owner/schema/source及Git边界沿原草稿回归拒绝。

独立resource-only回归以真实Git/私有SQLite保存既有资源，受控Docker driver只模拟外部inspect/rm结果；精确既有容器可清理，目标缺失或labels不符继续未结算，错误runId计划在调用driver前拒绝。所有模式禁止create/start、新attempt/dispatch/资源、业务失败改写或journal交付；该接缝证据不冒称真实Docker清理。

分区内容路径越界回归先复现已独审后才partition_binding停止，再证明独审前analysis_invalid沿原预算进入下一attempt，完整诊断只回失败分区的新分析/独审，已accept区不重派；原source/index、冻结集合及全部不可变绑定门保持。

code→Spec的分区AC提案引用未变只读父规则时，完整原proposal和逐来源诊断在独审/P1前以behavior_analysis_invalid返回同区下一attempt；兄弟accept区沿原ref承接，只有该区重新分析和独审。全局较宽writePaths不能覆盖本区投影的只读父上下文。旧v3指导marker的aggregate不作为当前v4自动缓存，原件仍可显示与追溯。

有限与unlimited对照回归沿分析/细化/生成及各自独审核对真实派发timeout值，null仅由unlimited冻结预算派生；不改变租约、资源、VERIFY或交付门。

同operation局部多轮的真实Git/SQLite回归先复现已accept分析区和叶P1在兄弟失败后被重复派发，再证明下一attempt仅运行失败区；原ref/review/traces、预算/绝对deadline、source/index及零journal保持，SQLite重启和正式pause→resume后旧fence仍拒写。readSet/input/未审/foreign/ref污染拒绝承接，局部并集仍通过新的严格seal。并行分析回归核全部在途结算、原生失败身份与兄弟独审续修。新P0检查点和新请求不复制历史错误正文，旧运输沿原合同；checkpoint绑定错误仍保primary且不能借空失败列表取得有限修复权。确定性runner仅证明机制，不声称真实Native、Docker或完整交付通过。

原生 P0 续跑预检回归读取可重放的逐区清单。冷恢复重试时核原操作、attempt、checkpoint 与不变 resultRef，已批准分区的两种派发皆为零；篡改原审批的独审 thread 或计划证据时，清单记阻断且所有分区零新 reserve。正式 v2 复审授权保留两兄弟的复用及本区正式诊断引用，同候选仅续独审。

[[sync-p1-review-challenge]] 以 SQLite、Git 和受控 Native 记录验证两个正式恢复。首次复审缺少必查边界时保留原输出、候选和授权，第二次继续只读独审。核对两次均沿原候选、生成追踪与 Git 稿，原局部结果逐字可读，无新作者或交付。

正式 retryOf 的局部 P0 回归先使首分区通过独审、兄弟失败且旧 whole 缺席，关闭重开 SQLite 后换模型重试。原分区零重派，旧 trace、Git 和 resultRef 保留，新的批准来自当前模型；来源记录和未完成侧的校验保持。第二代重试经原已替代祖先取得批准，P0 零重派；混合仅分析分区扩域及冷恢复仍验原 ref，伪造来源在 P1 前拒绝。更换模型的 V3 前置失败保留已批准 P0，后续生成与独审按新模型正常执行。

局部 P1 的正式 retryOf 回归使用真实 Git 提交、隔离 SQLite 和受控 Native 资源桥，先使完整叶及可选父接口通过独审、兄弟未完成；移除已结算的原物理工作树，再冷重启并连续换模型重试。已有 accept 的 owner 零重派，resultRef、原请求和来源保持，未审 owner 使用新模型，最后重新通过全图 seal。原独审 thread 错配必须重新生成及独审；同 owner 较新的真实业务 repair 不能被更早 accept 遮蔽。原 operation、attempt、资源及 source/index 保持，不把受控记录当作真实 CLI 或现场最终验收。

正式retry全局封口回归以真实Git、SQLite和受控Native运行复用早前已批准分区。当前独审完成后以完整封口发现父REQ缺FLOW，在写入返修来源后、Native预留前模拟原身份核验中断。正式重试沿原局部resultRef与原Native身份读取Git草稿，保留原封口诊断并对命中owner实际生成、独审及重新严格封口。中断记录引用非同owner原件时零派发拒绝。

正式实现重试首个 P2 派发在候选形成前报额度失败时，下一尝试保留原分区计划、P0 及全图 P1 摘要，只登记 P2 派发。若封口副本指向原操作的其他尝试，零派发拒绝。

正式重试中，若测试替换原 P0 已批准分区的计划摘要或阶段读取集，协调器返回 `p0_approval_evidence_invalid`，保留原批准引用并停止。新尝试的派发记录和调用计数均为零。

正式重试夹具另覆盖已有真实Native生成及独审的返修中断，保留已修复分区的批准，仅派发剩余受影响分区。改动旧Native请求摘要的对照在派发前拒绝。

同一正式封口返修夹具核对新提示仅带摘要绑定的目录入口。真实 Git seed 包含完整失败并集的诊断文件，原生成草稿字节、独审、封口及错误原件拒绝继续核验。

混合行为分析失败回归证明业务拒绝与unsupported并存时仍不自动续修；同operation经显式pause→resume、且旧资源已结算后启动新attempt，只有已保存的 `behavior_analysis_invalid` / `behavior_review_failed` 原件按partitionId进入对应失败分区，unsupported/基础设施失败不进入诊断，已accept分区沿原ref复用而不重新派发。资源仍未知时沿原 `recovery_required` 门禁停止且不运行新attempt；本用例不扩大自动修复资格或预算。

ZCode 严格 JSON 文本格式失败以精确错误码验证同预算有限重试、逐轮完整反馈及分区隔离；失败区的新分析和独审收到原格式诊断，已接受区不重派发，普通 stale_result 不取得修复资格。确定性接缝测试不冒充真实 Native 完成。

Claude 已确证的结构输出重试耗尽按 [[claude-structured-runtime]] 的精确错误码进入原冻结预算：三个独立 attempt 消耗三次分析调用及两次续修后耗尽，失败不产出已审分析、P1、candidate 或交付。旧 native 资源尚未 removed 时保持 recovery_required 且不新派发；普通 failed、unsupported、cancellation_pending 不取得该自动修复分类。

精确schema反馈用真实Git/SQLite与确定性runner先复现单体及analysis-schema分区下一attempt丢原错误文本，再验证两个精确结构码逐轮原样反馈，失败分区的新分析及独审收到自己的原code/message、已accept兄弟区不重派。夹具诊断包含未批准的authority建议，冻结policy/authority仍不变；缺错误码、普通Error伪精确码及StructuredSessionError的未知failed/stale继续单attempt停止。此证据不声称真实Native字段诊断已认证或业务交付通过。

固定模型的分阶段派发回归同时核 P1 生成和独审收到由冻结计划派生的完整写路径集合及真实非空只读 oracle 文件清单，不能遗漏技术权限后让 P1 批准要求 P2 越权修改的测试绑定。

完整候选的不存在 related 路径由 V1 与严格 lint 同源拒绝，断言不进入 code_review、V3 或 journal。历史合成 created 记录若被原生创建层的精确 notStarted、cleanupComplete 与 nativeStopped 回执消歧，应安全标记 removed，不能把合成 phase 当作真实已派发证明；真正未知创建继续由 [[sync-native-run]] 的未决事务回归证明保留资源。

P4 精确 queued 场景必须先消费真实 FIFO 并确认；未确认零模型调用。首轮已审 P1 追加未来 null ID 后，重新绑定实际选择/readSet，经过真实 Docker、四层证据、可信 Git hooks 与 receipt；journal 绑定最终 selection，外部 oracle 不进入本轮写入，原 source/index 保持。原生生成与独审可由确定性 runner 控制，此场景不冒充真实模型执行。

P4 精确接入测试使用真实 Git 快照和 SQLite 基线读取：完整读取选择可含只读 oracle，实际写入范围只含目标文件；同一 InputSnapshot 直接进入 admission，不重新捕获或修改作者 index/字节。缺少实际执行范围时拒绝把目录授权自动当成写锁。

P4 显式重试回归先经实际 P1 扩展源码路径和业务 ID，再以明确生成执行失败停止；同一冻结计划、原 impact 及最终 selection/readSet 可重新接入，重试不再派发 P1，批准正文逐字不变，source/index 及零 journal 保持。省略已审扩展的旧实现真实失败，模型和生成执行接缝明确受控，不冒称 Docker 或真实模型完成。

当前版本测试用真实无关文件提交改变全局快照 ID，证明精确操作仍有效且查询不写 index；同一 working tree 的相关 staged 对象变化仍使其过期。历史 P3 完整快照判据保持，不能由新 helper 授予旧操作更宽写权。

针对性测试使用真实 SQLite 与临时Git，可明确注入模型行但V1/意图/diff/独立身份程序门禁保留。真实Docker完整成功、真实断言失败及有限修复；保护AC与命令、GAP独立分支、输入中途变化无交付、取消/重入不重复native或commit，以及source/index原样保留。完成状态重入读取真实receipt。预算和未知资源终态不能假通过。命令：`npx tsx --import ./scripts/test-home.mjs --test spec-cli/src/sync/coordinator.test.ts`；Docker cases由 `SPEX_DOCKER_VERIFICATION_TEST=1` 启用。

当前独立证据：真实Linux/arm64 Node固定镜像的完整成功链（真实CLI init与正常hooks、source/index保留、receipt重入）、断言失败新attempt修复、V4中途输入变化、Git commit后DB未结算恢复、GAP独立完整FLOW部分receipt均通过。明确注入模型业务行，V1使用实际Tree-sitter/图/意图门禁，V2程序检查独立session/thread/result摘要，V3与Git均实际执行；不声称已跑真实LLM或P3–P5。未知历史native创建终态保留resource与recovery_required，不假removed。

`code_to_spec` 的同候选 V3 续验回归由临时 Git、隔离 SQLite 及受控验证驱动先产生真实编排的失败阶段和结算回执。经公开提交入口两次正式重试，第一次仍失败，第二次以新 V3 结果完成同候选 Git 交付。两次均为零模型调用，原资源与失败原件保持。删除原 V3 失败阶段时须在新验证和模型派发前拒绝。

V3失败后修复的模型若再次收到P1会返回弱化AC，因此测试必须证明不会再次派发P1、后续生成prompt使用精确相同accepted契约/AC内容摘要，callsUsed仅计两次代码调用不重置。数据库重启后失败attempt同样从原P1 evidence复用，不依赖内存状态。

P3 容量失败回归使用真实 SQLite/Git 及明确 native 接缝：已通过行为独审，P1 合法候选仅有 warning/deferredImplementation 缺测试时，独审基础设施失败不能成为业务 seed。live 与 SQLite 重启均在同预算和冻结 inputDigest 内重新生成及独审；此前具体业务拒绝先经 seed 续修，随后容量失败必须清 seed，不借旧 review。取消/总调用预算耗尽及终态重入不增加 calls，source/index/快照身份不变；用例在独立 code review 停止，不冒称 Docker 或交付成功。

高层raw输入没有REQ/FLOW/AC，初始scope只含目录前缀；通过真实细化登记未来业务ID、生成此前absent的新源码模块及可信原意已登记的新治理节点，再经真实Docker/normal Git hooks交付。任意reader-app根通过真实CLI init，作者managed投影不入候选，source/index保持；用户入口无需填写未来实现文件或AC。

raw-only 冲突/GAP 以真实 Git/SQLite 和明确 native 接缝回归：空旧/当前图中的空关联发现先由独立会话接受，随后明确 conflicted/needs_input，并保原 finding 全文与已审 analysis 引用。只消耗一次 attempt 和分析/独审两次调用，P1/生成不派发，candidate/verification/receipt/journal 均不产生，source/index 保持。该场景不冒充真实模型语义判断、Docker 或产品交付。

第一次V4后、Git准备前人类再次编辑source，beforeApply复采仍拒绝且持久conflicted/input_changed，无业务journal/commit；不被private catch降成environment或FENCE_EXPIRED。

AC-SYNC-02/03使用真实已有详细契约，分别经readonly prepareSpecBodyEdit+requestBlob修改高层raw和具体TR，source/index全程不写。独立模型会话返回固定业务表并检查新意图和旧验收对照；真实V1保护accepted新契约，V3 Docker运行新/旧实际断言，固定CLI hooks/Git交付，receipt覆盖新验收。未受影响作者prose与原ID行保留，旧oracle文件不可改，不把成功从空Spec用例当修改既有契约证据。

真实受控编辑首次30秒租约在连续同步Git/结构微任务阶段过期并返回recovery_required；默认120秒及持权阶段让步后，用未显式指定lease的同一AC02/03场景验证完整Docker/Git交付。已有1500ms短lease/50ms heartbeat取消用例保持，默认调整不放宽过期fence或总deadline。

attempt心跳生命周期回归只控制setInterval，不伪造Date或延长原30秒租约、1秒心跳：先证明活跃fence真实续租，再在已持久失败的旧attempt资源恢复窗口触发timer，后继attempt须实际派发且signal未被旧timer中止。当前执行期间真实失权或外部cancel仍Abort并禁止后继派发；原短租约长调用取消与三项父接口fresh scope-v2断言保持，未知资源仍阻断新attempt。

受控model夹具按原生strict wire返回每个changes行mode:null（沿用或默认100644），包含新文件和既有文件，不以省略optional域掩盖原生服务schema拒绝；业务断言与预算不变。

显式retryOf在真实SQLite重启后复用高层无未来ID输入已通过真实P1程序/独立identity审查的证据；再次P1会返回弱化AC的runner不得收到P1请求，新代码prompt义务摘要相同，新预算只计新dispatch，未输出候选时不伪造V3/交付。另用真实Docker/Git完成后prepare最新baseline、新ingress/allocation/预算证明仍归并原operation，alias沿原完整payload重放。

recoveryOnly真实SQLite证明queued无attempt与paused已计划未原生派发的资源均不新call/attempt/apply；paused/cancel未知创建窗口保持resource未removed与原control/input/budget。真实Docker planned create回执丢失后只inspect/stop/rm既有容器、不create/start；planned目标实际不存在时保持recovery_required，不虚构removed。真实已commit未settle journal恢复只同receipt结算，不新native或commit。

旧 planless 恢复夹具使用明确独立旧政策身份，避免普通相同输入去重命中已取消现代 operation；仍核 plan_missing 持久失败且零 native 派发。

P3真实code来源沿analyzing独立会话、同attempt checkpoint与冻结policy进入P1/生成；refactor保持正文，未完整checkedPaths的独审不得晋级。接缝在生成独审明确终止，不冒称V3或receipt。短租约长调用的真实heartbeat/cancel及重入不重派继续保持。

原raw及TR明确作者编辑场景复用新行为分析/独审并保持真实Docker、原oracle、源码/index和未影响作者内容的完整断言。新裁决独审仍发现同历史ID互斥时不得生成或写journal。

公开buildSyncApplicationPlan无手工退役授权完成新叶→实际receipt→git ff→治理目录搬迁→新叶ID公共入口→实际Docker/receipt→git ff→删能力/治理叶→逐项退役→旧保护oracle及真实负向AC Docker→新receipt/退役累计。未暂存搬迁保稳定业务ID，旧位置删除与新位置创建均进入可信范围；产品交付及重入保source/index、不新增call/commit。receipt后fixture作者显式接受交付，先将未跟踪草稿移到外部保留目录并核对原字节，再以普通ff接受候选，不把该作者动作冒称自动写源。部分正文A实际Docker交付后，B原immutable作者patch同行真重叠；受审整合的精确raw进入P1及实际候选，独审接受后经真实Docker、普通hooks结算receipt。receipt实际tree与deliverySnapshot保A/B及全部原业务义务，source/index保留，重入不新增call/commit。

P3 oracle 绑定负例从真实 Git/SQLite 受控 decision 进入生成独审，错误当前 decision、非 mandatory test、未选 RULE、规则未改或 keep 选择都必须 review_invalid；原版同输入/finding 泛 missing_input 的 fail→pass 成对保存。原 source/index/预算/输入身份与零 receipt 保持。

P3生成诊断在真实SQLite/Git复现普通contract引用错误回P1和symbol修复丢完整finding；live及重开SQLite后均只一次P1、下一代码生成逐字收到全部finding（含重复完成先突变的反例），完整已批准正文/预算/deadline/source/index保持。专用contract-omission绑定真实path/existingID/affectedIds仍回原refinement，代码独审在V3前明确停止，不冒称运行或交付通过；终态重入不增call。

P2 `anchor-dead` 来源修复回归从真实 P1 输出含测试用例 ID 的错误 `source=code` 开始，证明 V1 finding 原样进入下一代码生成；将来源仅修正为冻结源码中的真实声明后通过硬门禁，保持完整 sync-v1 正文、业务稳定 ID、AC 断言及 `AC.test`。裸 `code:path` 仍报 `invalid-source`，改动 AC 断言仍触发保护项门禁；独立审查由夹具明确停止，不冒称 V3 或交付通过。

旧refinement stage与已保存repair-input分别经SQLite重启证明合法旧marker不再派P1，仍从实际generation独审恢复全部具体findings；新marker错existingID及损坏JSON保留失败、零新call/receipt。首轮规范P1 implementation-review通过原P1独审defer后，实际code_generate收到完整ContractFinding（证据/修复决定/relatedIds）及previousOutput:null，完整批准义务不改。

旧规则引用RULE位置而affectedIds仅有关联AC的真实历史形态单独回归：先复现误套新omission includes(ID)造成unsupported，再验证只撤细化权、完整独审发现不丢且不再派P1。

合法增补链用真实Git/SQLite及独立native接缝验证：首P1批准后专用遗漏触发第二P1实际新增FLOW/STEP/TR/AC并连入原主流程，经结构和独审批准后再遇普通测试repair；第三次实际code_generate仍收到新增全文、原raw/REQ/RULE/AC/VERIFY义务及第二批准attempt的provenance。live、SQLite重启及同绑定显式retryOf均不再派P1。旧contract:权限证据和未审增补候选不得升级冻结正文；原source/index/预算/deadline、固定验证定义及零receipt断言保持。该接缝在code_review终止，不冒称Docker或交付通过。


已解决诊断GAP定向回归使用真实SQLite、不可变Git裁决、真实dispatch记录和normal hooks私有Git交付，验证部分baseline含旧诊断→keep精确清理→verification/receipt/baseline累计retiredIds→重开SQLite后禁止复用；P1独审拒绝保持无新receipt和无退役记录。V3 adapter与测试report明确模拟，只证明协调/持久化边界，不作为Docker执行或实际产品运行通过的证据；当前产品Docker验收仍另行完成。


真实Git/SQLite及明确native接缝复现reviewPassed conflict→重复AC非法P1→执行failed/预算耗尽、资源清零，却丢blockedReason的失败。修复后保原failure/预算/source/index，正式application.decide精确绑定当前analysis/finding并建立新不可变操作；unreviewed/无conflict不记原因，foreign/stale/finding及活动P1仍拒。无Docker/native实际执行或receipt成功声明。


应用detail的decisionEligibility投影在活动P1为false、结清的已审冲突failed/budget为true、无合格业务原因的失败为false；它直接复用实际store判断，无额外模型调用。

P3 code来源的真实Git/SQLite回归核独立analysis/review先于细化与生成，最终conflict候选不产生journal；持久analysis的policyDigest、readSetDigest及reviewPassed须与当前operation绑定，检查须经checkpoint证据读取层展开typed artifacts。

准入readSet闭包正控在真实Git快照中省略目标Spec所引用的源码显式readPath，仍须把其真实源码与AC测试闭包纳入可信读取；源码对象变化必须改变readSetDigest，且不扩大writePaths、scope或政策。闭包之外且不在可信写路径中的新dirty文件继续以uncovered_source_change拒绝；独立测试进入写路径仍以oracle_binding拒绝，源文件和index保持原字节。

新增治理叶的真实模块抽取场景沿固定夹具的actor/key逐层Map查询，不复制已发现的JSON组合键碰撞；新的helper仍经过完整源码读取、治理绑定和真实Docker既有八项验收。

公开计划无精确资源选择的生命周期回归保留目录准入范围，真实新增治理叶、移动和退役仍经既有独审与Docker，精确P4范围门禁不被放宽。

旧已冻结运输的真实 Git/SQLite 与明确 native 接缝回归复现显式 retryOf 丢失旧行为失败诊断：连续两代同绑定重试的分析及独审收到全部原 code/message，完整旧 proposal/review 仍为未批准数据，不派 P1 或产生 receipt。不同 input/policy/readset 的准入继续拒绝，协调器读取旧链时再核读集合；祖先读集合较旧时，新分析/独审继续但不接收该祖先诊断，当前操作的新失败仍完整传给下一次分析和独审。P4 边界通过真实 claim/bind/startElaboration/expandContractScope、同冻结计划重算读集合和 bindComposedInput 重绑，再持久保存 scope_context_expanded；祖先 SQLite 原摘要不动，不模拟 readOperation，下一次协调仍分析和独审。既有 P4 合法作用域扩展回归保持。每个操作仍保正式准入预算、deadline、调用上限和 attempt 数，未修改预算策略；不是实际模型或 Docker 业务通过证明。

固定模型覆盖行为/P1/P2六种实际请求、独立会话创建键与调用计费；SQLite旧版重启后的accepted P1在换模型显式retry仍继承且不再细化原AC。遵循 [[sync-model-selection]]。


v2定向回归在真实Git/SQLite证明code_to_spec只有行为分析/独审、P1/独审及最终候选独审，无可写code_generate；完整最低5调用而原预算4时零模型派发、零超扣。新功能精确scope场景从raw-only细化无code锚点起，经implementation_plan提出此前absent文件、真实P4 scope/lease/null基线和readSet重绑、生成新增模块及映射，V1通过到最终候选独审；测试明确在Docker之前停止，无source/index写入及journal，不冒充完整产品交付。

v2生命周期集成回归让旧Spec的`related: [src/helpers/**/*.js]`命中全局`readPaths`之外、但真实before tree中存在的helper；协调器须以`historical_context_binding`拒绝构造局部历史上下文，不能让分区投影绕过全局read授权。

纯父接口与真实源码叶的Git/SQLite回归检查最终预算键与实际生成、文件规划及独立审查请求集合相等，不列已跳过父接口的虚构工作。全局目录授权与局部精确文件范围求交后，合法目标Spec仍可由程序装配，只读上游不取得写权；测试在Docker前明确终止，原source/index与零journal保持。

两区均有独立ready分支、跨边重试义务被真实GAP完全阻断时，在真实Git/SQLite复现最终误计6调用而仅余4调用的失败；同一冻结8调用预算修复后完成4次P1及实际4次P2派发，两区均到达最终独审。预算requiredKeys与实际dispatch记录精确相等，完整契约边仍保留；明确native接缝在Docker前停止，预算/deadline/source/index不变且无journal，不声称真实模型、V3或交付通过。

同operation跨attempt父接口承接使用真实Git/SQLite/fence和确定性独立模型接缝：第一轮父接口经真实结构校验与独审accept，单叶故意遗漏applicability后结构repair，下一轮父生成/独审若再派发即失败；live、精确基线选择及SQLite重启均只修叶，保原父resultRef/review/traces及fromAttempt provenance，重新通过完整strict全局seal。raw、祖先context、授权/技术政策摘要、plan/analysisRef/descendants绑定改变，失败/未审seed、全局结果、缺失/不同readSet、不同基线选择或外operation stage均不得承接。原预算/deadline/source/index与零journal保持；机制测试在Docker前停止，不作为真实Native或小项目产品通过证据。 精确基线用当前 v9 的原生 Git P0 草稿冻结分析，断言第二个 attempt 继续原 whole ref 且 P0 零新增派发，沿原 16 次预算检验父接口复用和拒绝。

分区续修用真实Git/SQLite/fence及明确确定性模型接缝先复现父接口dependency-cycle或review repair之后下一attempt仍无seed的失败，再验证原完整候选和具体结构/独审发现实际进入新prompt，requestDigest改变、local prior与fromAttempt/resultRef/traces一致，新的独审及strict全图seal仍运行。两个叶同时失败时只读自己的候选诊断，父/叶SQLite重启均可恢复；changed local input、祖先、readSet/selection、policy/foreign provenance、未结算来源及全树aggregate不能作为local seed。三attempt的业务拒绝→新独审容量失败→重新生成，以及真实claim后在local P1前租约过期→recovery_required→新claim的SQLite恢复，都证明无当前局部业务拒绝时不复活更早seed；既有18项accepted父承接回归继续保持；测试在真实Native/Docker前停止，不作为实际小项目业务通过证明。

局部生成未产出任何输出的failed checkpoint以真实Git/SQLite四attempt回归：A1/A2各有具体独审拒绝，A3仅一个空round，A4及SQLite重启后须收到最近A2的原候选与完整独审诊断，保原ref/traces/fromAttempt，不退回A1或把A3失败当seed。A3局部input/readSet/partitionBinding变化、有候选的review容量失败及needs_input/conflict均停止回溯；既有无局部stage的租约失败与容量清seed断言保持，原预算/deadline及最终strict seal仍核验。

unlimited回归用确定性独立模型接缝完成三attempt P1独审及v2两处调用预检，再经真实Docker、正常固定CLI hooks/Git交付；真实commit后结算中断，SQLite重启沿原journal恢复同receipt，无额外模型或commit，期限保持null、用量/source/index与最终验证保持。有限完整交付对照仍核精确alias自己的admission重放，不把原operation预算替换为alias请求身份。该证据不冒充真实Native语义通过。

A7形状的真实Git/SQLite回归使用native-worktree-v1与真实冻结的旧git-json-v5或当前git-json-v6，经正常Git JSON提交和独立审查保存含无IDcoverage_gap的aggregate。历史对照首轮保旧v5/指导v7，恢复的新attempt真实冻结v6与当前指导，不能只改wrapper制造指导变化却借同输入readyAnalysis跳过新生成。正式pause/resume后，旧指导aggregate/local checkpoint（包括v5 whole与local accept）不能在当前指导下直接复用，必须实际新分析+独审后进入P1；旧failure/ref/输入/预算与失效fence保持。同指导对照必须核真实请求运输及程序analysis/wrapper均自然绑定当前版本，禁止把legacy/v7夹具的wrapper手改为全局版本冒充同指导；其aggregate/local仍零额外Native承接并继续按unbound_behavior_finding阻塞无ID发现，不能免审放行P1。完整applying/receipt恢复不因自动分析指导更新重做生成，旧不可变decision来源仍沿原ref验证。

旧 inline 的混合 V1 引用错误回归使用真实 Git、隔离 SQLite 及受控 runner。首轮真实 P1 扩域后，原 P0 计划和批准保持同一 refs，下一轮只派对应 owner；越权差量遭拒后继续正确返修并重新通过 V1。缺正式扩域或扩域引用失配、非空新增基线、原计划读集/选择/来源或 owner 漂移均在新派发前拒绝。原失败、兄弟批准及源码、测试和 index 字节保持。原生变体由实际 createAttemptRunner 和受控 runtime 产出原派发、会话记录及已移除资源。同操作冻结 P0 用正式 reader 重建有效读取证据并完成返修；P0 分析和独审中任一请求带工作树，或原 whole、owner 指向正式重试祖先，均在新派发前拒绝。缺请求、未移除、模型漂移、冻结读取证据缺席及 scope 退出的拒绝仍核验。

只读代码来源返修的定向回归用真实 Git/隔离 SQLite 及受控 Native runner 生成两处冻结 Shell 锚点。正式 V1 失败后仅派发原合格 P1 owner，新生成与独审取得原候选、批准和错误引用。真正新叶的两行可换为已有依赖的 REQ 来源。纯重构及另一 owner 有允许变更的混合场景中，旧行更换来源类型均在独审前被拒，恢复原合法代码来源后通过独审及完整 V1。兄弟批准和源码、测试、原意、VERIFY 字节保持。回归止于完整 V1 后的候选审查边界。

只读全候选V1有效而真实normalized code_review repair的Git/SQLite定向回归先复现零owner调用重复独审，再证明裸Spec路径及正式contract:引用都按实际candidate ID/path回到唯一P1 owner；单区/多区连续修复、兄弟P1拒绝后承接本轮已新独审owner、正式pause/run空generation结算后的精确原repairContext桥均保原ref/failure/预算。其余分区缓存、source/tests的Git对象及index保持，code_generate为零，全图seal/V1及新独审重跑；外来review或无实际owner定位拒绝。新叶错误AC证据表述可按原source=null和raw/facts纠正，既有作者AC不得无授权降义、缺readonly oracle不得靠重写测试通过，本轮稳定ID不得删除或改类。机制接缝在Docker前停止，不宣称真实模型或产品交付。

只读候选二次修复回归令新P1增加真实新AC，经正式expandContractScope追加null资源并改变readSet/selection；新whole P2再次repair以及独审原生失败两路，都必须重验旧supplement原basis并承接最新accepted链，不因当前绑定扩展误报unsupported。旧source/ref/failure不改，readonly源码/tests及零code_generate保护保持；绑定改变/删项/非null/source/policy反例仍拒。

真实格式的两条expanded spec prose独审发现以Git/SQLite定向回归复现无#ID造成unsupported，再证明只有同candidate路径和全体同owner affectedIds的反馈进入新P1生成/独审；完整原JSON、其余三owner refs、raw/facts/授权、只读源码/tests及零code_generate保持。外来路径/ID、跨owner ID及空正文定位拒绝，不把prose定位补成虚构itemId。

待处理review回归先由真实Git/SQLite及受控独立会话产生两条prose repair，再构造旧版本已结算的映射unsupported、正式pause/run和同candidate原生失败/空findings审查记录；新attempt必须先只对原owner生成及独审，不能重复全缓存P2吞掉旧意见。旧finding/ref/failure与source/tests/OID保持，其他owner按最新合法whole承接；新P1明确响应诊断且全局批准后，即使正文同字节也不得再次派发。历史异candidate、错owner/ref/input/policy/selection、不完整或未结算来源、cancel及未知资源不能获得自动新派发。后补历史stage明确为机制夹具，不冒称真实Native新执行；真实运行原件另行审计。

同candidate A/B source交叉响应负例让旧A被遗漏而新owner只响应B，必须在新dispatch前明确拒绝；缺失待处理owner同样拒绝。正例连续同正文O0→O1响应A→O2响应B，经合法whole lineage及两份after-source真实gen/review证据结算，current只携B也不能使A复活。来源与装配base分别绑定、其他owner最新ref不回退；lineage仅运行内派生。

部分P2组合回归先产生真实候选、一分区原生失败且review=null、另一分区三条独审repair，aggregate实际status=failed/failure保留；先复现旧semantic guard丢失三条诊断，再证明下一attempt仅受影响owner新生成与独审，其余原ref/raw/facts/授权/source/tests不变且code_generate为零。原失败partition仍无review，不冒充accept；完整候选及全部P2继续新审，旧generation/failure/ref保持。

普通RULE anchor不在affectedIds的真实形状回归在已验证部分P2失败组合中，保三条规范repair及原JSON，先复现误判unsupported，再证明只对anchor owner新P1生成/独审；affectedIds不补假RULE。空/重复/候选外ID及外来anchor仍拒绝，prose同owner限制与contract-omission特殊成员门不变。

真实Git/SQLite的P2跨轮回归保留已审及失败分区原件；无诊断首轮与带诊断后轮不能误复用，精确同冻结输入后只重跑失败审查，原accept ref/traces及源/tests不变。历史accept与本轮repair共存时仍精确反馈owner，不把失败或旧dispatch伪造成当前调用。

无历史评审和已有accept的多owner候选场景同时记录真实P2窗口内的历史克隆次数：不克隆终结attempt的完整正文，同一当前attempt最多建立一次各历史索引。原调用数、接受来源、候选、请求与失败结论继续逐项校验，不用计时阈值代替复杂度证明。接受和失败来源的紧凑读取与完整读取返回同一原件；命中已读索引后改变当前scope、readSet、selection、输入或Native停止证明仍沿原门拒绝。真实Native格式拒稿的紧凑读取同样排除伪stage原文；坏canonical停止原件、未知JSON和伪raw角色仍明确拒绝。

普通P2失败后的承接同时核原partition-plan引用及局部analysis身份，accepted-review维持4→4→1且兄弟零P1重派；同正文pending/lineage和新增AC的null扩域两路仍只返修精确owner，原raw/facts/授权/冻结源码tests输入逐字保持。传入selection自身摘要损坏必须拒绝。错owner/ref或local input破坏聚合强认证时可在下一attempt领取前停止：返回本次checkpoint_artifact_binding精确拒因，旧持久failure/refs不改、无后续派发和journal；跨owner raw身份负控核稳定错误码及原失败身份拒因，不依赖历史文案正则。

指导cache回归同时保留旧code-behavior-guidance-v1/v2/v3及缺marker的历史原件，当前v4指导必须重新派发；同指导且精确绑定的已审局部仍按既有来源证明承接，不重做已进入applying的实际交付。


whole缓存回归使用真实Git/SQLite的null资源扩域，先bind新composed再记录scope_context_expanded，证明来源attempt最终ref已与下一attempt相同但不能替旧seal补签；历史selected与真实claimQueuedAttempt注入的当前cached wrapper均须拒旧whole，严格全图看到新独立REQ未被承接。新wrapper二字段绑定产生seal时的原tree/contentDigest；缺字段只沿完整精确局部原件重seal，内容相同仍复制原binding/resultRef。局部业务输入相同时P1不增加派发；真实analysis/inputDigest变化仍重新生成独审，不能为零调用放松绑定。原wrapper/ref、readonlyBase owner/provenance、active owner排除及零journal保持，机制夹具不冒称真实Native或交付通过。

same-content分区whole回归不得直接继承whole级elaboration-provenance；必须沿原attempt的accepted owner-local provenance重组并strict reseal，保存的新whole wrapper绑定当前composed tree/contentDigest，且局部输入相同时不增加P1派发。全树seal与local/Git/schema门保持，不能恢复whole快速复用。

P1格式反馈定向回归先复现候选前格式失败下一attempt使用相同prompt/摘要且丢code/message，再用真实Git/私有SQLite的live与重启证明只向对应失败owner传递原code/message/resultRef；另一区生成已完成但独审格式失败仍重新生成及独审，不升为accept。已accept父接口按真实原ref承接，新业务inputDigest不变但模型requestDigest随诊断变化。确定性runner仅证明反馈、缓存和持久化机制，不冒称真实Native模型或产品交付通过。

正式pause/resume回归在A2原生调用中通过requestControl暂停，验证其真实superseded/failure:null且无owner结果；A3经live/SQLite重启仍收到A1失败ref。中间plan wrapper读取/selection变化不能越过，父accept及未审产物门禁保持。Native二轮只读诊断标签限定原写权允许才交P2，readonly_implementation_gap继续阻断，Legacy有效文本保持。

重复REQ更新行在render前rows_patch且无candidate的回归先证下一attempt丢具体错误，再证同一诊断接缝按真实旧ref/round反馈并经新生成与独审推进；不放宽重复行、schema或既有演进门禁。

单体whole的正式pause/live与SQLite重启同样先复现无partition-plan导致旧格式诊断被遮蔽，再核原composed/selection、analysis有无、来源readSet及完整业务摘要接续，仍以新生成/独审证明推进。

candidate-present控制桥回归先以真实Git/私有SQLite生成FLOW.req误引RULE的reference-kind拒绝，确认已记录candidate、output及具体发现；A2通过正式requestControl暂停成为superseded/failure:null且无新owner结果，A3在live及SQLite冷恢复均须收到原完整candidate/JSON/结构错误并重新生成独审。中间readSet/selection变化仍拒绝旧seed，父accept原ref保持，原capacity-clear/lease-clear及未审产物断言不弱化。单体whole沿同一来源选择器覆盖此可达路径，机制证据不冒称真实模型或交付通过。

冷中断恢复回归使用真实Git/SQLite，在SavedElaboration结果及sync-stage-v1 wrapper已CAS保存、但attempt.failure尚未提交时模拟进程终止；推进时钟使running attempt过期，由下一claim自然标为superseded/failure:null。Whole与分区P1均覆盖repair_budget_exhausted且有candidate的拒绝seed，以及structured_output_format_invalid且无candidate的诊断；只允许沿同operation/input/policy/readSet/selection/composed/P0和分区plan/owner绑定进入下一attempt，seed原候选与diagnostic原code/message/resultRef各自进入本owner新prompt。要求真正创建新attempt、仍跑新P1独审；不得改写旧failure、旧CAS或预算。source、policy、selection、plan、input、composed或owner任一失配必须拒绝；普通无结果cancelled控制attempt的既有跳过资格保持。机制测试不冒充真实Native或产品交付通过。

真实Git/私有SQLite的全局seal回归先复现局部父/叶accept后因父REQ缺FLOW而零调用重播；修后同operation下一attempt向父接口与真实承接叶发新生成及独审，严格seal通过。多轮未修好继续扣原calls/attempts/repairs，错误input/policy/readSet/plan/composed/legacy缺绑定、候选自摘要/局部并集串线、局部ref/独审摘要失配、缺owner及无法路由均有负例；无新派发的同候选同error明确typed停止。新的全局accept阻止早期seal反馈复活，后续只读owner修复保无关最新accept。受控runner仅证明通用编排机制，不冒称真实Native模型、Docker或交付通过。

Code→Spec 稀疏返修回归在 P1 改写一行，最终独审只退回同 owner 另一行。原生作者提交仅含退回行的真实 Git 草稿，SQLite 重开后沿同一保留请求核验局部批准、严格封口及最终 Git 树。新版本继承第一行已审字节，缺席版本重放原字节。两者保留原 beforeDigest 及非 Spec 对象，受控夹具在 V3 前结算。

全局seal返修回归同时保纯父和full owner的不同门：原父REQ缺FLOW允许父先真实生成/独审，程序以完整真实全图文件集校验，不因父局部files省略叶源码制造missing-governed-file；Agent父任务投影及冻结摘要不扩。纯父新增REQ造成的新完成性错误及真实不存在源码治理仍在新独审前拒绝。原错误未修的full叶只真实生成，不获得review或accept；最终仍计算strict全图失败seal，不取得全局批准；四attempt实际派发为4→3→1→1、总9调用，A2已审父原ref与完整provenance在A3/A4承接，叶每轮真实返修且原预算如实结算，不能强制重派合法父accept来凑旧调用数。

父RULE真实缺代码来源回归先由叶FLOW.req/AC.covers完整承接父REQ/RULE，独立断言首轮strict aggregate只有父RULE的missing-source-file。下一父稿保持坏来源时，旧门先复现父独审accept及后代耗预算；收窄委派完成性后，每轮仅真实父生成，原完整来源finding在父新独审前阻断，不派无父写权的叶代修，四attempt总7调用如实结算；source/index/tests与零candidate/verification/journal保持。不能把最终strict失败替代父局部早门证明。

缺owner、串线local ref或改局部review导致聚合rounds不再是原局部精确有序并集时，claim前即返回本次checkpoint_artifact_binding/unsupported及原认证message；原已结算attempt.failure、全部checkpoint/CAS、source/index/tests与零journal保持，不创建新attempt或后续owner dispatch，不能以旧partition_final_seal_failed遮蔽认证拒因。

正式pause/resume在绑定前留下的superseded/failure:null空控制attempt，仅当checkpointRefs/dispatchPlans均空、composed/candidate/verification/currentSession均null、publicationBase缺席且原selectionDigest与当前一致时可越过；它不产生授权、不补签绑定，旧真实seal仍须完整匹配当前operation/input/policy/plan/composed/readSet/selection。任何业务/会话锚、非空产物或选择冲突仍是回溯屏障，空attempt仍消耗原计数。

partition_seal反馈不能删除此前已接受的稳定ID，也不能弱化作者既有AC：两种负例仍在新独审前被原结构/授权门拒绝，源码及外部oracle字节保持。

正式重试等待已结算的封口来源时收到取消，保持暂停状态，零新预留、零新派发、零新封口返修来源写入。旧封口和局部原件仍可供之后正式重试。

两分区 P1 回归比较连续三次真实派发的在途量。首次原生周期进程观测失败后下一次串行；其后仅有普通执行失败时第三次恢复计划并发。持续观测故障和普通失败为主错误的混合情形每次重新触发串行，始终仅普通失败则始终并行。分别在收紧前插入无派发的正式暂停 attempt，以及收紧后插入只复用冻结协议检查点的控制 attempt，再经 SQLite 冷恢复，仍保持真实派发的 2→1→2 顺序。原控制记录零调用，三次真实派发共六次调用；冻结输入、模型、政策、预算、source/index 与资源结算检查保持。

正式复用含原格式拒稿的局部批准后，回归通过原全局 P1 证据扩域并重绑组合。扩域前批准及原文在完整和紧凑读取中保持；缺正式扩域证据和组合树改变均拒绝，读取过程零新增模型调用。

扩域后的历史读取也覆盖尚无全局聚合的早期 attempt。其原 selection 与原组合绑定必须同时匹配记录的扩域起点；绑定漂移仍被拒绝。

真实Git/隔离SQLite与createAttemptRunner受控原生record贯通P1失败保存及正式readCurrentSyncAnalysis、readOperation/detail、readEvidence：语法坏、schema坏和伪stage raw均以untrusted证据可读，legacy flat引用不改，正式cancelled/removed保旧错误仍可读；新wrapper每次发布后即可读取且全部JSON/raw refs保活。后续非elaboration checkpoint嵌套旧repairDiagnostics同样认证；generic failed可读不改续修资格，unknown损坏JSON、伪role和坏canonical packet拒绝。生成成功后review raw失败仍保原generation/candidate/digest，review不升accept；raw正文伪sha不扩BFS可达范围。此证据不冒充真实模型、实际Scene恢复或完整Native协议positive。

旧raw packet只有正文摘要而无ref时，collector不发明CAS pin，正式证据查询仍可读原JSON且缺席raw摘要返回404，读取不改历史记录。

真实Coordinator v2通过createAttemptRunner生成父接口accept及两个独立叶syntax/schema拒绝，产出真实聚合后，全部checkpoint发布窗口、正式readCurrent/app详情与raw/普通JSON证据均可读。聚合副本的错ref、错输入、重排或删除accepted round、重复owner负例须失败；早父失败及嵌套repair-input保原绑定。仅原三local子集通过不足以证明完整操作可读，归档复核必须明确覆盖全部当前checkpoint及完整历史attempt集合，且不得冒充实际API/模型验收。

格式续审回归以真实Git/SQLite、受控Native记录和停止原件复现首次P1合法null扩域后六组独审中一个格式失败；修复后五份accept保原resultRef且继续严格Native请求校验，仅失败组取得完整旧final并新派；带诊断的重试再次格式失败时仍为6→1→1，唯一candidate不换，P1不重派、原plan wrapper/digest不改签且零journal。定向反例拒source/input、composed、readSet、scope、policy、原意/model/plan、非null扩域/错误扩域evidence、跨owner原文及未知停止；ZCode显式read policy与旧缺席均按exact saved重建，真实prompt/schema/model/seed/policy差异仍拒。受控接缝不冒称真实模型或Docker/adopt完成。

多轮来源回归必须通过真实Coordinator：Native Spec→Code首轮真实scratch Git构建后6→1→1且后轮无伪prepared记录；两组交错失败为6→2→1→1，A的accept原ref/请求不变；合法文件规划新增源码和测试路径后保持同candidate只续审，不能以P1 evidence重新扩scope。有限预算剩1允许5cache+1failed，剩0由原硬限拒绝。受控Native6-owner长回归保持原30s lease及生产心跳代码，并记录续租间隔验证逐组yield，不调大生产期限。

P1生成的ZCode `session/events` 超时续稿回归使用真实Git、私有SQLite和受控Native资源桥。验证单体及code_to_spec分区的正式失败与positive stopped原件，下一生成的Git种子须逐字复用原提交草稿、原schema和保护树，并携带原RPC诊断，后续正常提交及独审。校验其他RPC方法、派发身份缺失、缺exit/terminal、失败或取消终态、未提交修改、无新提交及保护路径变化均不能带入材料。原记录、Native原件、Git/index及已通过的P0保持。

P1 `session/events` 独审超时回归用真实Git提交、隔离SQLite及受控Native资源桥。单体和分区仅新派发独审，原候选摘要、Git OID、生成trace及只读seed保持，新会话使用当前完整审查。覆盖v2原请求到v3独审、局部原件已落盘后的暂停、同一生成的仅续审暂停及较新生成保留优先权。错误停止、不同候选和任务末段不匹配在剩余预算内也不取得仅续审或重新生成资格。

P1独审格式失败回归使用真实Git、隔离SQLite及受控Native资源桥，覆盖单体、Code→Spec分区连续两次失败、原正式拒稿失配和候选正文失配。候选、Git生成对象、原生成追踪、review schema与保护树保持，只读seed每轮只增加当轮所需的上一份拒稿原字节，后续正常审查返回前无批准。原checkpoint未存CAS ref时仍原样保留；错packet不能派发新会话；Code→Spec零代码生成。已有V3超时请求与同策略新独审在相同候选下提示逐字相等。

P1 停态 provider 作者续稿回归使用真实 Git 和隔离 SQLite，核对原物理稿字节、本轮编辑描述的唯一请求键变化及后续独审。保护文件或编辑描述的其他字段变化、外来请求键、编辑描述缺失或损坏继续拒绝。

P1 Manager 预约拒绝回归用真实 Git、隔离 SQLite 和受控运行时覆盖作者及独审。原 Grok 预约以 `notStarted` 结算，冷启后用新键按原组普通选路取得 ZCode。作者核对原 Git seed 与输入摘要，独审核对同一候选摘要、作者轨迹和只读 seed。拒绝记录与额度游标分离，旧请求和原证据保持。

定向独审跨兄弟失败的回归为已登记原候选授权插入同冻结计划、已结算但无本分区派发的失败尝试。只读续审须沿原授权和原作者证据。第一次新独审故意缺边界，正式恢复后仍续审同一候选。

兄弟资源待停止留下整轮 `cancellation_pending` 时，局部结构通过的格式失败分区在正式暂停恢复后仅新派独审。回归保留原 Git 候选、作者追踪和只读树，验证拒稿失配或原派发资源尚未结算时零新派发，同 owner 已预留较新生成时不回退原候选。

正式换模型 retryOf 复制含已拒格式原文的已审 P1 分区时，用真实 Git 提交、隔离 SQLite、受控 Native 格式失败及后续独审，按生产 wrapper 写入同一原局部 resultRef 和来源。冷读保留批准与原失败 owner、原文和摘要，拒稿只能从 untrusted_final 读取。缺失来源、来源不在重试链、未批准来源 attempt、缺失或替换来源 resultRef、读集漂移、转接给其它 owner 或直接把同一拒稿 SHA 绑定为新轮失败证据均拒绝。

历史检查点索引回归对照完整读取的根wrapper与拒稿SHA，验证候选正文无需留在索引中。改动返回值、错误role、正文CAS损坏、累计缓存越界及单份超大原件各有针对性断言。

已有code映射、P1新增managed AC.test时无需implementation_plan；Native scratch实际创建测试后若评审格式失败，P1映射的原null扩域仍可承接，只续review，保持原candidate及原oracle/source/index。该路径与真实file-writer扩域分别证明，不借related或source字段取得写权。

正式retryOf的真实Git/隔离SQLite回归先生成P0独审通过、P1八项真实refactor业务拒绝，再经正式换模型接入与SQLite重启；whole与partition的新Native请求必须含原JSON字节/OID、精确只读schema与完整finding，重跑分析及独审并到新P1独审入口。正式pause→run恢复同retry时，较新未认证Git见证不得遮蔽祖先原稿。旧只读Native成功输出须由原请求/资源/结果认证并标native_output，不冒充历史Git稿；已认证syntax/schema拒绝原文沿相同接缝续修。schema、owner、plan及readSet失配拒绝；来源认证不改旧CAS/Git/wrapper或在正式接入后的历史记录，接入本身的状态变化单独留证。schema选源回调只在进程内，未进入持久wrapper或receipt；不放宽原兄弟归属、接受缓存、独审、V1–V4或Docker门，此受控回归不代表真实模型或正式交付完成。

普通正式重试遇到旧 v7 P0 时，以 v6 Git 传输重新分析及独立审查，产生新的 v8 批准。新 P0 作者 seed 缺旧输出，旧 P0 批准不能提供 P0 后置修复授权。P1 仍可按自身证据承接已认证材料。

旧只读 Native P1 原稿与较新认证 Git 语法坏稿共存时，同一 retry 的下一 attempt 续较新 Git 字节、OID、schema 及自己的具体错误。较早 Native 标签、错误和来源记录停留在原轮。另一路先完成原 Native P1 作者，再由独立审查产生真实格式拒绝。正式 retry 的业务 JSON 与原 P1 作者 Native 计划及终态绑定，独审原文留作诊断，随后仍派新 P1 独审。两个夹具的历史 P0 均使用现行 v8，另核格式拒绝场景换模型只续 P0 独审时原分析完整保持。两条均经真实 Git 提交、隔离 SQLite 重启及受控 Native 原件验证。无工作树的旧冻结执行继续沿旧恢复路径。

已认证Native completed但ruleLocation字段无效的完整协调回归覆盖新早验与旧已归一化成功原件：旧版须复现下一attempt零派发并unsupported/readonly_spec_repair_binding；修复后只给原失败组同candidate原JSON/schema/错误/trace临时稿，连续两次正常Git续稿且清空进程内旧会话后仍能从原CAS/dispatch冷验。兄弟accept原ref跨轮不变，严格位置修好后仅原owner进入P1，code_generate为零、源码/tests对象不变；缺Native原件、非completed和伪thread不取得稿权限。该真实Git/私有SQLite及受控Native资源桥在P1入口停止，不修改实际Scene或宣称真实Agent、Docker、正式重试/采纳通过。

完整未采纳settled重验以真实临时Native工作树、正常Git提交/交付hooks与隔离SQLite验证：父自身receipt推进CAS而业务基线保持；首次新P0/P1和独审真实派发，原Git JSON作为未批准材料续修，旧候选不进入业务读取。新P1能力失败后再走普通failed→retry，最早原业务selection仍递归保持；已审P0只可沿该次首次重验的新operation/attempt/resultRef复用，不能取未采纳settled祖先。受控V3 driver明确只证明协议与编排，不声称真实模型、Docker或用户场景通过；Source HEAD/index及父全部历史原值保持。

历史checkpoint性能回归使用14attempt、1790唯一CAS及101分区的真实SQLite/Git协调路径，记录原30秒lease/1秒heartbeat、扫描中的控制机会和首次受控reserveDispatch；必须在同attempt/leaseToken有效时推进，零额外attempt/journal且source/index保持。从分区预算到P0协议冻结的准备窗口须单独计历史CAS读取，并限制在分类质疑、原P0复用与P0诊断各一次历史规模之和。纯读取对照同时计CAS读取和JSON解码：单次root/artifact/inspect每SHA读取解码一次，下次仍重读SHA而不再解码；命中后坏CAS、当前refs移除/伪raw role和返回对象污染反例继续拒绝或隔离；同一store先warm认证，再改变canonical Native停止状态或清除原resource的failed观察仍须拒绝，恢复精确原件后重新认证。受控runner仅证明引擎首派发，不冒称真实模型、业务结果或最终交付。

ZCode P0 completed/events-RPC定向回归以真实分区协调器、Git/隔离SQLite及受控原生资源桥，先证A1的精确typed失败/removed/stop、原无draft/ready/result及唯一正常提交4228字节未批准稿，A2真实派发但seed漏稿；修后同场景以精确原HEAD/OID/SHA及checkpoint refs续稿，原record/Native文件/source/tests/index/failure不改，不读终态response取得成功。续稿保原业务错误与精确typed RPC诊断。错request/thread/turn/model/version、缺完整派发身份或canonical harness线程冲突、其它RPC、未结算或原失败观察/stop不符、缺/非法exit、非同turn idle、未close、坏terminal/未知结果、dirty/source/tests/schema及无新提交/失fence分别明确拒绝或沿原跳过，仅新分类的缺terminal和精确同身份失败/取消不授材料并沿原重试，即使非成功exit；普通pause/历史failed/缺exit保持。真实配置default/显式模型公开材料另走同adapter回归；受控执行不冒称实际模型、Docker或产品交付。

ZCode P0 正常取消回归以真实分区调度、Git 提交和归档、隔离 SQLite 及受控原生资源桥，记录完整派发后经正式 pause/stop/removed。续跑以原 Git OID、字节和来源进入同 owner 新分析。用旧版复现无新派发的 stale_result。新版冷重启后保留请求摘要，同时重验原 Native，原 idle 失真则停在派发前。正常取消仅有未提交正文时，旧版返回 stale_result 且零派发。修复后，若存在较早的合格 Git 稿，新分析沿其原 OID、字节和来源续稿；否则以无旧稿的 seed 派发。两种情况均不产生物理草稿来源。缺取消证明、越界路径、原身份不符或当前 fence 失效均无材料资格。原 Native/Git/index、source 和 tests 保持，原稿没有 ready 或独审批准。该回归验证恢复机制，真实模型运行证据单独留存。

缺final回归同时覆盖typed格式失败无packet的已停Git稿，以及旧无errorCode/failedWorktree的真实SQLite资源。后者经正式pause/cancel/recover到removed，再由新attempt从最新两次正常提交的59388等价正文续修，不能回早seed。普通安全暂停走相同材料入口但无格式分类；新观察后旧record、Native原件、全部旧attempt/checkpoint/resource及source/index逐字保持。受控公开Native fixture不调用实际模型，不代表全树、Docker或正式采纳通过。

同一通用owner夹具先正常提交85970等价seed，再实际normal Git续到92755等价正文；原Native为exit1/is_error:true且无sealed/errorCode/witness，经正式stop/removed后新attempt仍必须从最新OID/SHA续改，原失败不升格format/success。缺prior与已有prior两场景先失败再通过；错root/user、未知subtype、停止不实、source/tests越界继续不授材料，旧原件和既有兄弟refs保持。

原request/plan/init/echo/正式stop、source/schema与当前fence均认证后，实际干净HEAD仍等于原seed的无进度候选先沿既有分支跳过，再判断输出终态形状；不将无JSON的exit143旧失败误判为missing-final阻断新任务。该skip不代表成功或格式资格，foreign身份、未知停止/进程与真实新提交仍不得借此越过认证；exit143已有新稿不取得本轮明确exit1错误材料资格。

真实 Docker 回归覆盖只读未执行声明的交付与保护测试失败。核对 V1–V4、未执行清单、实际测试运行原件、源码和测试 Git 对象，以及失败没有交付。

Claude P0 物理原稿回归使用真实分区协调器、Git、隔离 SQLite 和受控原生资源桥。复现原失败已正式结算且未提交时换模型正式 retryOf 的新 seed 缺稿，验证修复后截断 UTF-8 原字节及 SHA 进入新 seed。原分析须在新工作树正常提交，随后由独立会话复核。早于非零退出的重复 init、外来终态身份、缺失原 failed 观察或已知停止、保护的源文件／schema／index 改动及失效 fence 均不得授材料。原会话、Git、index、checkpoint 和 CAS 保持。 SQLite 冷启覆盖物理材料冻结后请求 reserve 前后的两个窗口、新分析 Git 草稿写入后及 ready 之前的窗口，以及 writer61 已 reserve 或已持久化原 NativePlan 的无稿请求。新版重放不得为原请求重取后来改动的物理字节、改变 seed 或额外占用调用。

候选 GAP 的 Native 作者夹具按冻结编辑协议生成 VERIFY 技术行。GAP 与候选独审续修沿对应已审局部原件保留这些登记，最终严格封口验证唯一归属。

P1候选GAP回归用真实Git提交、两owner和隔离SQLite先证旧accept封口后仍持续blocked，再经一次只读完整并集复核、原owner原JSON字节续稿、新独审与严格seal结清误报，兄弟原件保持。复核后和完整新P1后的暂停/SQLite重启均保旧attempt及CAS字节；needs_input、conflict、无新发现和作者既有GAP不重复派发，mixed诊断只处理typed repair而保真实未知。未知ID和复用原线程先拒绝，下一原预算attempt仅沿previousReviewRef重审同一候选，合法前不派owner；候选/result refs失配及借诊断修改业务列继续拒绝。新独审实际seed须含原并集诊断文件；持久新增checkpoint不得复制review/findings正文。正常Native资源桥另核原只读请求、canonical结果及removed原件，后续P2回授仍绑定已结清GAP的新P1批准。全部场景保原预算、截止时间、source/index、非Spec Git对象与零交付journal；受控模型和Docker前停止不声称真实模型、V3或产品交付已通过。
