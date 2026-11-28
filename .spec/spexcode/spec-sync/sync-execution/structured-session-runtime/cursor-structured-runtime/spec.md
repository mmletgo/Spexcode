---
title: Cursor CLI 原生工作树执行
status: active
code:
  - spec-cli/src/cursor-structured.ts
related:
  - spec-cli/src/cursor-structured.test.ts
---

# Cursor CLI 原生工作树执行

## raw source

Manager 功能组选择 Cursor 时，Spec 与代码同步沿用本机 Cursor CLI 的认证和连接。模型由 Manager 选择，默认项使用 CLI 本机模型配置。

## expanded spec

新派发使用 [[llm-manager-host]] 对应 Manager 安装包中的原生 CLI 适配。Manager 通过 SpexCode 提供的工作树启动描述准备原生调用，负责版本、模型、启动参数、协议流、输入关闭、取消通知和原生终态。SpexCode 登记原进程并放行后才开始协议。宿主核对固定工作树、原请求、实际进程退出和交付证据。Manager 为热执行提供取消和额度收据内容，为冷复验核对原参数、请求、终态和额度分类。宿主保存收据，核对原取消意图及实际进程停止。

[[llm-manager-host]] 管理的 Cursor 原生调用从绑定原会话和请求的 ACP prompt RPC 错误识别 429 或明确用量受限。Cursor ACP 也可能把固定用量提示作为整个 assistant 回复，再正常结束原 prompt。仅在精确 `end_turn` 和进程完全停止后、全轮没有工具或权限活动、Git 工作树干净且提交和树与冻结 seed 相同时，才把完整匹配的 `Upgrade your plan to continue` 或 `You've hit your usage limit` 作为用量限制。含非文本内容的回复与其他原 assistant 文本继续按冻结 JSON schema 校验。原 ACP 终态在 Git 读取前保存，分类收据绑定原请求、输出摘要和停止结算。冷读沿收据复核，旧格式拒稿保留原分类。迟到通知、候选和完成门沿原契约。

`cursor:default` 沿用 Cursor CLI 的原生配置。`cursor:<模型或别名>` 的模型参数原样交给 CLI。[[structured-session-runtime]] 在托管工作树中启动 Cursor ACP stdio，每轮新建独立会话，启动目录与 `session/new.cwd` 一致。只读阶段确认会话处于 Cursor 的 `ask` 模式后才发出任务，必要时先发出 ACP 模式切换请求。编辑阶段在托管工作树内授权编辑和验证，正常 Git 交付由 [[native-worktree-runtime]] 核验。适配器沿用 CLI 的现有认证，不发起登录或新增 MCP 授权。

运行记录绑定固定请求、实际 CLI 版本、工作树、原生会话 ID 和客户端生成的 prompt 请求 ID。原生协议报告模型时保留其原值。同一会话最后一次工具活动后的 assistant 文本，随原请求的唯一成功响应结束并通过冻结 JSON schema。原生终态后关闭 ACP 输入，必要时按原启动凭据主动关闭服务。只有证明 CLI 及相关进程已停止才交付结果。格式不合格的已停止输出可交给后续修复。冷读取复验原件，未知终态禁止重发。

原 prompt 终态后，Manager 丢弃同一会话中结构有效的 [ACP v1 动态命令广告](https://agentclientprotocol.com/protocol/v1/slash-commands#dynamic-updates) 和 [会话元数据更新](https://agentclientprotocol.com/protocol/v1/session-list#updating-session-metadata)。命令列表包含字符串名称、描述及可选输入提示。元数据通知可携带标题、更新时间和扩展元数据。两类通知均不影响已冻结的输出、模型或结算。其他迟到的同会话更新和错误封包仍使原轮待结算。

取消时先向在用会话发出 ACP 取消通知，并核对原 prompt 的取消响应。正式停止还需独立确认进程组及相关进程结算。无法证明停止时保持待结算。

运行中周期进程观察暂时不可用时，沿用 [[native-worktree-runtime]] 的单个绝对恢复窗口，在同一会话内串行复验。原终态或正式取消优先，迟到的周期观察不得改变其结算。窗口耗尽或遇到非暂态错误时关闭原轮，按新鲜停止证明将其记录为已结算失败或待结算。恢复与结算均禁止重发任务。

进入终止窗口后，在原绝对截止内复验暂态停止观察故障。结果仍以原 ACP 终态和新鲜停止证明为准。

首轮进程观察完成且正式进程绑定写入后才开启 CLI 启动闸门。首轮观察失败时关闭原闸门，新鲜停止证明确立后登记失败，正式取消和超时优先。若原绑定尚未写入，正式恢复仅在 ACP 身份及其请求、终态原件均缺席时校验原计划、已核实启动身份的 receipt 和整个进程组消失。首轮观察前保存的有效空进程清单仍可取得新鲜停止证明。有已观察条目时仍核对原首领和已记录的进程，清单缺失或损坏时保持待结算。此路径只读观察进程，不发信号、不补原绑定或进程身份、不发布结果。
