---
title: 原生结构化派发的持久资源桥
status: active
hue: 175
desc: 将协调派发、固定原生会话身份、运行观测和真实终态证据连接到既有结构化会话执行。
code:
  - spec-cli/src/sync/native-run.ts
related:
  - spec-cli/src/sync/native-run.test.ts
---
# 原生结构化派发的持久资源桥

## raw source

协调尝试的原生推理必须在调用前登记意图，取消、过期和进程重启后仍能核对与结算实际执行资源，而不能只相信本地Promise完成。

## expanded spec

P1 托管额度续审只允许只读候选请求，使用精确已结算失败会话及路线在原组选择后继。选路返回后仍核当前取消状态和写 fence，实际后继与完整新请求一起预留，冷重放复用该请求。组内无法选到后继时不预留新调用。

显式额度重试刚准入时，首个原生派发兑现 Manager 在准入时选择的后继。Store 用该 operation 自己的首次调用预留原子确认资格。并发不同键只有首个胜出可用后继绑定，其他新键重新从原组首位选路。同键重放沿原请求摘要和执行路线。
Manager 托管的原生工作树会话在首次预留派发前从原功能组重新选路。实际路线和完整请求摘要在同一 `reserveDispatch` 事务中冻结，据此应用对应 CLI 的原生工具与配置政策。已预留但尚未创建资源的请求在冷恢复时仍校验完整原请求并重用原路线。已有资源使用原 Native 计划，原会话的观察、恢复、结算及 Git 证据继续绑定该次实际派发。首次同键并发共用已冻结请求与一次调用预算。历史派发缺少实际路线字段时沿原准入模型认证。

正式协调器继续观察和结算已有派发。历史操作尚未预留的新请求须具有 Manager 准入绑定，缺失时在预留和原生调用前明确停止。原生工作树操作可通过正式 retryOf 取得当前组的 Manager 路线。

并发冷却后的预约拒绝由原会话返回 `llm_manager_route_unavailable`。资源桥核验固定请求、会话及 `notStarted` 证明，原失败经 terminal→removed 结算。冷读复核同一原件并保留失败。同候选新派发须另用合法请求与创建键，由 Manager 按原组当前顺序选路。原拒绝无原生调用用量、额度游标、输出或 Git 结果授权；既有预算预留及不明停止保护仍生效。

协调器显式启用已结算工作树回收：原请求、派发、removed checkpoint与canonical Native身份必须完全相同，当前Git须clean。completed另核不可变Git结果与output；failed/cancelled另核原停止全值、error/code及允许缺席的thread/turn身份，不要求不存在的turn。复用[[archive]]的正式close先保活archive，再归档record并回收目录/登记，保留branch、原result/checkpoint、Native历史及JSON对象。返回原成功结果或抛原失败，close失败只打印pending，不增加调用或制造批准/success/failedWorktree。已归档成功仍按原请求冷重放；已归档失败的P0/P1材料观察沿原Native/CAS/owner/schema/source/tests门临时还原同一checkout，原稿续入新seed而非从零开始，观察后复用原close的物理回收段。dirty、未知停止或身份漂移保留；removed仍只表示执行/停止资源结算，不新增持久cleanup状态。

ZCode 原生工作树 native_turn_transport_failed 须绑定精确非空 thread/turn、固定 requestKey/inputDigest、canonical failed/stop 及原派发身份。正式 terminal/removed 资源保原 code/message，无成功、raw 或 Git witness。同键冷重放重验 canonical 请求和 stop，不再派发。P0 重试复用既有 Native RPC 的当前 operation、lease/control、资源全 removed、原 CAS 与 checkpoint 认证；已接受 turn 的专用 code 还须 nativeStarted 和 nativeStatus=stopped。普通失败、未知 stop 及其它阶段重试政策保持。

Grok 原生工作树的 P0 `code_behavior_review` 在收到 `end_turn` 后未按期观察到进程退出，只有固定原失败、当前写 fence、剩余预算和全部派发资源正式 removed 均已认证时，才可进入同 operation、同模型的新独审尝试。旧 review 的 dispatch 须已绑定精确 session，thread/turn 尚未发布，checkpoint 与 canonical Grok record 保留同一 failed 错误和已确认停止。原创建请求、工作树 seed 及模型按冻结计划逐项核对，已归档记录沿原身份读取。旧轮次及其草稿保持未批准，成功、拒稿和 failed-worktree 证据均不属于此资格。

在当前 P0 尝试内为 [[sync-partition-execution]] 认证 Grok 原生退出逾期时，以失败会话的正式派发和已结算资源为边界。核对有效写 fence、冻结请求、精确停止与 canonical 失败记录。局部认证仅允许本轮继续处理其余独立分区，每次新派发仍由预留事务核对调用额度和截止时间。下一尝试须核对尝试和返修额度，且全部派发资源正式结算。

P0 `code_behavior_analyze` 的原生退出故障按相同结算与会话证据准入分析重跑。未批准的原 Git 草稿只能走独立的材料认证接缝，须产生新分析及独审证据才可批准。

原生错误携rejectedOutput时，仅在本资源精确record为failed、证据与错误相同且固定创建请求/schema/input/purpose/thread/turn逐项一致后，经现有blobIO保存完整被拒final原文字节，并携原文ref/SHA传回；不读取provider协议目录。原error/code/身份保持，资源停止仍走原正式结算，不因诊断取得成功或removed。旧无证据不扫描补读。

真正新建的 Claude/ZCode worktree 资源在 reserveDispatch/requestDigest/plan 之前冻结 nativeConfiguration:cli-config-v1，ZCode read 工具策略独立冻结。新配置同步请求在冻结前省略各业务阶段内部默认high，让原生CLI配置决定执行强度；本桥没有用户effort入口，不用内部提示限制模型资格。已有资源及reserved请求按原完整摘要保留其effort或缺席，包括已带配置标记的原件，独立结构化API显式effort仍按原请求透传。协调器对实际持久Native原件的冷验复用同一规范化接缝，不能漏配置字段或按今天默认重签历史。已有 resource 只沿原 plan.request 的字段或缺席；仅 reserved 的冷恢复先核调用者完整请求摘要；上一代只冻结 ZCode 工具策略的请求可经原工具策略重建，但只有完整摘要精确匹配原 dispatch 才保留其原配置缺席。字段参与资源 payloadDigest 与创建 execution 哈希；不能重签旧 plan/receipt、补旧缺席或只凭 key 采纳。显式变更配置、model、source/input、prompt、schema 或 seed 仍经原完整摘要拒绝，预算和停止门禁保持。

新 ZCode worktree read 资源在 requestDigest/plan 登记前冻结可选 zcodeToolPolicy，策略见 [[zcode-structured-runtime]]；已登记资源只从原 plan.request 恢复其字段或缺席，显式换策略拒绝，不能给尚无 Native session/send 的旧请求补工具控制。恢复仍完整核其余请求、原 payloadDigest 与创建哈希。worktree 与 frozen 请求统一保留业务 requestKey，并通过已有 sessionCreateKey 传递精确原创建键和已冻结语义；inputDigest 不改，NativeRunPlan schemaVersion 保持1。

reserveDispatch 已提交而 resource 尚未登记的冷恢复窗口同样属于已冻结请求：只有调用者完整请求 hash 精确等于原 dispatch.requestDigest 时，保留该请求的原工具字段或缺席；否则按当前规则重建后仍须经原 reserveDispatch 的完整 digest/purpose 校验，绝不只凭 key 采纳或清空策略。旧缺席与新已冻结 policy 都保持原 requestDigest、sessionCreateKey、callsUsed；prompt/schema/worktree 等任一变化仍拒绝，不能创建 Native 或重发旧 turn。

新操作通过plan.agentWorkflow=native-worktree-v1及sync-tools-v3固定工作流。各阶段请求携明确worktree:{baseCommit,tree,mode}，复用原资源桥、创建键、预算、取消与terminal→removed；不再prepareFrozenPrompt、不安装frozen reader、不要求frozenReadProof。固定策略由真实结构化运行时version6提供，创建及恢复的payload hash使用同一nativeWorktreePrompt纯函数，base为精确seed。成功及冷重放都核result.worktree精确seed/baseTree、真实HEAD tree及祖先关系，并与durable resultWorktree逐字一致；只读阶段HEAD/tree保持seed。历史worktree关闭后只核保活Git对象和原Native终态，不要求目录仍在，也不重派发。旧无工作流标记的操作与既有已持久frozen请求继续按下文原策略恢复，不能补签读取proof冒充新工作树结果。

模型调用 timeoutMs:null 原样进入固定请求和资源计划，取消/创建清理等待仍保持独立最多15秒预算，不能对null执行Math.min而变为零等待。精确nativeStopped与terminal→removed门禁保持。

明确 ZCode 版本4只进入 [[zcode-structured-runtime]]，不准备 Codex reader catalog。新结果和已结算资源重放都核对 [[zcode-frozen-evidence]] 的精确 provider/model 与原始输出，沿用同一 reserveDispatch、sessionCreateKey、完整 terminal→removed 和正式取消，不另建队列或伪装其它执行器。

执行器选择只由已冻结 model 命名空间进入 [[structured-session-runtime]]；Claude 版本3结果还核对明确 provider/model 的原生 proof，不准备 Codex reader catalog。共享资源计划、checkpoint、完整 terminal→removed、预算、sessionCreateKey 及恢复门禁保持同一份，旧已持久 Codex 请求和 proof 原样重放。

原生执行权威属于 [[structured-session-runtime]]，资源CAS与恢复记录属于 [[sync-store]]。createAttemptRunner复用runStructuredSession/cancelStructuredSession/readRecord、sessionIdForCreateKey和正式创建恢复入口recoverSessionCreateTermination。每个请求保存完整root/base/prompt/schema/input/purpose/timeout/model/effort摘要，reserveDispatch同键同载荷不重复计费；返回sessionCreateKey是唯一原生创建键，不另造会话ID。资源计划在调用前持久固定key、预期sessionId、原source input和当次durable attempt候选摘要；正文只进既有commonDir evidence blob。

传输阈值更新不能改变已登记资源的固定请求。仅当该 attempt/key 已存在 resource，且调用者除 signal 外的完整请求摘要精确等于原 plan.payloadDigest 时，沿原请求恢复，不再转换 prompt 或重新准备 reader runtime。新请求或摘要不匹配仍执行正常冻结、完整绑定和同键异载荷拒绝；不能只凭 key 跳过摘要。旧大 inline 请求可在已 aborted 的正式恢复中只取消并结算到 removed，原计划、会话身份、callsUsed 不变，不重新调用 native；显式新 retry 使用当前 reader 阈值。

只观察精确预期session ID，不扫session树或造第二队列。published record创建载荷和固定结构化策略匹配时资源进入created，即使仍queued、thread/turn未知；nativeStarted仅表示实际turn实锚已出现，不把queued当原生执行。thread/turn出现后同phase CAS保存实锚，只有当前fence可bindSession。错误身份或摘要拒绝，已绑定身份不可退回或替换。

等待原生执行时，轮询通过 [[sync-store]] 观察同一份已预留派发的写权。首次派发、绑定新会话身份和接收本轮成功结果前核当前完整 fence。暂停、过期、基线推进及原停止证据继续按各自门禁处理。

暂停、取消、过期或新attempt替换时Abort精确调用，再通过正式取消入口与持久record核对nativeStopped。回执丢失可使用同精确身份的持久终态证明；普通错误、本地Promise结束或已发送interrupt都不证明停止，未知终态保留资源给恢复。

正式新请求可在 [[llm-manager-host]] 的租约容量等待中取消。选路尚未返回时停止等待，保留节流期间未创建 Native 资源的事实。已经登记的派发仍沿精确原身份恢复。

成功结果必须完整匹配原生session/thread/turn、schema与实际output hash，先保存完整terminal证据再removed；removed仅表示该turn执行容量结算，原会话和worktree历史保留。精确同键重入复用已持久结果，核blob哈希和完整请求绑定后重放，不再派发；未结算资源重入既有同键结构化执行或精确取消，不重复创建原生turn。旧generation只能登记资源观测，不能重新取得候选/验证/apply写权。

终态result或精确停止证明已持久、removed尚未登记的窗口可仅据内容hash核验的terminal证据补removed，不重复原生调用。外层request.inputDigest属于冻结推理请求，不冒充source snapshot id；资源inputId始终来自operation原source输入，candidateDigest从实际durable attempt获取。

创建已派发但会话尚未发布时，缺失 record 不能证明停止。同进程取消在固定预算内等待原创建事务；只有正式创建事务在 request-key 锁内完成清理、且 version/sessionId/requestDigest/payloadHash 与冻结计划一致的结构化终止收据才证明 notStarted。收据及精确停止事实先进入 terminal 再 removed；收据不存在、错配、创建仍在进行或清理失败时保留资源用于恢复。重启读取该精确收据即可结算，即使原 fence 仍有效也不再调用 runStructuredSession，不复活同键取消或重复计费。

仅`session_create_timeout`的精确未启动receipt在终态与`removed`均已提交后映射为`SettledSessionCreateTimeoutError`，让上层区别已清理的创建期限耗尽与普通timeout。此错误携带原receipt，仍保留原调用与预算计数；一般执行超时、caller取消、已启动或未证明清理不得转换为该类别。同一资源从`removed`重放，或从`terminal`恢复到`removed`时，须重新核验canonical receipt后保留相同子类；不重派发旧sessionCreateKey。

原创建调用已结束或重启后的取消恢复没有本地创建 Promise 时，桥可按冻结计划向 [[session-create-authority]] 请求精确候选清理恢复，再重读 canonical record 与正式终止收据。桥不把 Promise 结束当成证明，不自行删除 Git/FS 资源；正式入口拒绝未知/错配/已发布候选时资源仍保留。清理完成后仍经同一 terminal→removed 与完整收据校验，不增加调用次数；另一个创建者锁内发布的会话转走正式原生取消路径。

恢复参数携带同一次冻结推理的结构化策略，由正式创建入口重建外部runtime候选路径；缺少该策略不得把结构化收据解释为普通主checkout内候选。路径仍由创建事务内部推导，资源桥不接受任意恢复目录。

冻结读取的业务 requestKey 与清单绑定保持不变，内部 sessionCreateKey 承接 reserveDispatch 返回值；实际 attemptId 与 policyDigest 存在时在派发前严格核对，冻结 ref 及读取证明参与计划和原生固定策略摘要。调用者携带的纯 JSON frozenEntries 由 prepareFrozenPrompt 在 reserveDispatch 与计划摘要之前、用本次真实 attempt/policy 冻结；这里不解析行为 JSON，也不按 code-behavior 写分支。持久 plan 只保存去掉条目载荷后的最终 ref。调用者除 signal 外的请求摘要与原 payloadDigest 精确相等时，沿原 prompt、hash 和策略恢复，不重新准备、不重写旧证明。未知工具响应或未证实原生停止继续保留资源，不把本地报错作为释放容量的依据。

已aborted的清理观察只更新精确资源checkpoint；即使旧业务fence仍有效，也不调用authority/reserveDispatch/bindSession或登记新plan，不改变attempt业务状态。原NativePlan/创建键、session/thread/turn、结果与停止证明仍逐项核验，真实未停止或未知继续保留资源；没有收据不能靠缺席伪造nativeStopped。正常未aborted执行的业务绑定与预算门保持。

仅独立资源入口通过非持久runner选项禁止精确取消主动drain队列；原request/NativePlan摘要、candidate刷新与停止证明保持，普通runner和cancel默认不变。

已认证rejectedOutput原文是UTF8诊断artifact，保留精确ref/SHA/text及原失败身份；它不具有JSON stage角色，即使正文可解析且伪装sync-stage-v1也不能取得阶段、候选或引用可达权限。只读恢复以原failed观察与canonical失败/后续精确cancelled停止记录核验，不把后续清理改签为原通过。

已失败且 canonical record 确证 nativeStopped 的资源与成功资格分离：沿原计划/创建键、请求摘要和 session/thread/turn 重核原错误、packet 与可选 failedWorktree，再保存 failed terminal→removed；同键或 terminal 冷恢复重放原失败且不重发。failedWorktree 仍须原 request/seed、已拒 final 和不可变 Git 对象验证，不成为成功 result。Native checkpoint 保留 packet 正文/SHA，Saved round 原子发布前不授独立 raw ref 可达权；live/cold 出站错误可物化精确 ref，不能修改历史 checkpoint 或跳过 owner/round 认证。typed RPC 仅在当前 run/有效 fence、全部派发资源精确 removed、故障 request/dispatch/plan/候选与原 stop 三方一致时为协调器提供已结算资格；未知、错配、旧缺席不得推断或补签。

仅既有 resourceRecoveryOnly 显式资源入口将同名非持久选项传到创建恢复，允许精确未发布候选保留场地、结算执行容量。桥严格区分 v1 cleanupComplete:true 与 v2 disposition:preserved/cleanupComplete:false，不把保留冒充删除。v2 仍核完整 session/key/payload、notStarted、无 thread/turn/nativeStarted，并冷验原私有收据摘要、物理身份与登记。原收据先进入 terminal，再 CAS 到 removed；terminal 与 removed 冷重放重核 canonical receipt，缺失、错配，或本 session 的 publication/generation、原 prepared 收据、物理登记/fork 漂移均拒绝，不重派发。其他 owner 的完整异步拥有权门在首次签发保留终止时执行；签发后另一个合法 owner 引用保留场地，不改变旧 session 永久未启动终止的事实，旧收据重放只结算旧容量，不能取消、修改或删除该 owner 及其场地。removed 仅表示执行容量，原 worktree/branch/index/锁/私有收据保留且未采纳，不能据此触发删除；原 plan、pause、callsUsed、attempt/failure 不改。普通恢复仍沿未知内容保护。

已认证structured_output_format_invalid或structured_output_retries_exhausted的failedWorktree可以独立于可选rejectedOutput。live出站与removed冷重放均核原request/seed、canonical失败身份与停止、原Git对象，先failed terminal再removed；缺原文不物化raw、不合成成功。旧有raw的读取权限与缺席字段保持，新增Git资格不要求旧nullable旁证被补写。

运行中的观察仍核对原会话、线程、turn 和派发写权。已绑定身份不变时仅观察，首次发布及线程/turn补全才更新派发记录。冷重入从正式派发读取已绑定身份，若 checkpoint 先于绑定落地仍补全同一正式会话。
