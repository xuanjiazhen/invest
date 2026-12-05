# 架构设计文档集

> 对象：基于 ArkTS API 的 C++ 胶水代码生成工具（工作名 ArkGlue）。
> 结构：arc42 的 12 个章节，按 [arc42-toolkit](https://github.com/MSiccDev/arc42-toolkit) 的模板组织。
> 详细程度：ESSENTIAL，另对 3 个构建块给出 Level 2。
> 状态：全部架构决策为 Proposed，质量目标的数值为草案，等待 `../requirements.md` 第 7 节待决事项的答复。

## 章节

| # | 文件 | 内容 |
|---|------|------|
| 1 | [`01-introduction-and-goals.md`](01-introduction-and-goals.md) | 需求概览、质量目标、干系人 |
| 2 | [`02-constraints.md`](02-constraints.md) | 技术约束、组织约束、约定 |
| 3 | [`03-context-and-scope.md`](03-context-and-scope.md) | 业务与技术上下文、接口 IF-01 至 IF-08、范围之外的事项 |
| 4 | [`04-solution-strategy.md`](04-solution-strategy.md) | 技术决策、分解策略、关键模式 |
| 5 | [`05-building-block-view.md`](05-building-block-view.md) | 7 个构建块的白盒描述与 3 个构建块的 Level 2 |
| 6 | [`06-runtime-view.md`](06-runtime-view.md) | 5 个运行场景：全量生成、含不支持语法的输入、同步调用、异步调用、事件订阅 |
| 7 | [`07-deployment-view.md`](07-deployment-view.md) | 开发与持续集成节点、目标设备节点 |
| 8 | [`08-crosscutting-concepts.md`](08-crosscutting-concepts.md) | 中间表示领域模型、类型映射、线程与生命周期、错误处理、命名与文本安全、确定性、安全、测试、持久化、可观测性 |
| 9 | [`09-architecture-decisions.md`](09-architecture-decisions.md) | ADR-001 至 ADR-013 |
| 10 | [`10-quality-requirements.md`](10-quality-requirements.md) | 质量场景 QS-01 至 QS-10 |
| 11 | [`11-risks-and-technical-debt.md`](11-risks-and-technical-debt.md) | RISK-01 至 RISK-10、DEBT-01 至 DEBT-03 |
| 12 | [`12-glossary.md`](12-glossary.md) | 术语表 |

## 图

全部图以 PlantUML 文本保存在 `diagrams/`，正文引用同名 `.svg`。修改 `.puml` 后用 PlantUML 重新渲染：`plantuml -charset UTF-8 -tsvg diagrams/*.puml`。

| 文件 | 内容 | 引用章节 |
|------|------|---------|
| [`context-business`](diagrams/context-business.svg) | 业务上下文 | 3.1 |
| [`context-technical`](diagrams/context-technical.svg) | 技术上下文 | 3.2 |
| [`building-blocks-level1`](diagrams/building-blocks-level1.svg) | 构建块 Level 1 | 5.1 |
| [`building-blocks-level2-dtsfe`](diagrams/building-blocks-level2-dtsfe.svg) | Declaration Front-End 内部 | 5.2 |
| [`building-blocks-level2-codegen`](diagrams/building-blocks-level2-codegen.svg) | Code Generator 内部 | 5.3 |
| [`building-blocks-level2-runtime`](diagrams/building-blocks-level2-runtime.svg) | Runtime Support Library 内部 | 5.4 |
| [`runtime-generate-all`](diagrams/runtime-generate-all.svg) | 场景：全量生成 | 6.1 |
| [`runtime-degrade-unsupported`](diagrams/runtime-degrade-unsupported.svg) | 场景：含不支持语法的输入 | 6.2 |
| [`runtime-sync-call`](diagrams/runtime-sync-call.svg) | 场景：同步调用 | 6.3 |
| [`runtime-async-call`](diagrams/runtime-async-call.svg) | 场景：异步调用 | 6.4 |
| [`runtime-event-subscription`](diagrams/runtime-event-subscription.svg) | 场景：事件订阅与注销 | 6.5 |
| [`deployment-dev`](diagrams/deployment-dev.svg) | 部署：开发与持续集成节点 | 7.1 |
| [`deployment-target`](diagrams/deployment-target.svg) | 部署：目标设备节点 | 7.2 |
| [`domain-model`](diagrams/domain-model.svg) | 中间表示领域模型 | 8.1 |

## 相关文档

| 文档 | 内容 |
|------|------|
| [`../req.spec.md`](../req.spec.md) | 原始需求与拆解 |
| [`../requirements.md`](../requirements.md) | 需求条目、质量目标草案、待决事项 |
| [`../knowledge/`](../knowledge/README.md) | 背景知识库 |
| [`../evidence/`](../evidence/) | 普查脚本与输出 |
