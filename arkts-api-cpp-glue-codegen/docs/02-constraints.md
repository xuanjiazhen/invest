# 2. 约束

## 概述

本章的技术约束适用于在 HLE（HyperlangExtension）上扩展 ArkTS 到 C++ 后端的方案。构建期复用 HLE 的 AST 解析和逐文件中间表示，运行期复用宿主应用提供的 ArkTS 环境。

---

## 2.1 技术约束

| 技术约束 | 依据与影响 |
| --- | --- |
| **共用 HLE 声明前端。** 对 `.d.ts` 和 `.d.ets` 复用 `src/dtsparser/analysis.js` 的 TypeScript AST 构造、遍历和逐文件 JSON 输出。C++ 所需的补充信息从同一 AST 提取。 | 归档以 HLE `967ee19f23d0` 为基线。现有仓颉后端继续消费原有字段及语义，共享前端变更须通过既有用例回归。[HLE 前端实现](../knowledge/01-reference-hle.md) |
| **解析器随目标 SDK 核验。** 固定 HLE 版本、目标 SDK 和实际加载的 TypeScript 模块。`.d.ets` 采用具备相应 ArkTS 方言的解析器。 | HLE 由调用方指定 TypeScript 模块。`4.9.5` 是归档记录的版本，语法覆盖仍须在目标 SDK 上验证。无法解析的声明记录源位置及原因。[HLE 工具说明](https://docs.cangjie-lang.cn/docs/1.1.0/tools/source_zh_cn/cmd-tools/HLE_manual.html) · [SDK 声明证据](../knowledge/02-arkts-api-declarations.md) |
| **以 HLE 中间表示为输入。** 复用声明结构和 `typeNode`、`returnTypeNode` 中的 S 表达式。C++ 适配层以带版本的 JSON 交付规范化数据，并校验输入兼容性。 | HLE 的部分文本字段已按仓颉生成规则处理，例如返回类型文本中的 `string` 会写成 `String`。C++ 映射使用结构化类型节点和保留的原声明信息。[HLE 中间表示](../knowledge/01-reference-hle.md) |
| **公开签名须可追溯。** 在共享前端保留原声明名、参数顺序和源位置，为 C++ 侧补齐 Kit 公开导出路径、重导出和依赖解析所需的信息，以及公开性、版本、SysCap 和权限标签。 | HLE 现有 JSON 记录部分导出别名和注释原文。公开可达性须依据目标 SDK 的 Kit 导出关系确定。信息缺失或存在歧义的声明按签名诊断，暂停生成该调用入口。[HLE 导出与标签处理](../knowledge/01-reference-hle.md) |
| **运行语义依据 SDK 契约。** Promise 和回调的声明形态用于识别调用形式。完成次数、注销、取消、线程和对象寿命按 SDK 契约确定，由 C++ 运行时支撑。 | HLE 的既有类型映射和运行时辅助代码服务于仓颉后端。C++ 后端维护自己的封送、错误和资源协议。[HLE 类型映射](../knowledge/01-reference-hle.md) · [ArkTS 与 C++ 互操作](../knowledge/03-cpp-arkts-interop.md) |
| **复用宿主提供的 ArkTS 环境。** C++ 私有实现使用目标 SDK 的公开 Node-API，链接 `libace_napi.z.so`。环境和对象句柄在所属线程和有效作用域内使用。 | 动态加载受 API 版本与时机约束。`napi_load_module` 自 API 11 提供，限在主线程的有效时机调用，模块 `Init` 阶段须避开。`napi_load_module_with_info` 自 API 12 提供。实际可达性取决于宿主权限和目标镜像。[Node-API 约束](../knowledge/03-cpp-arkts-interop.md) |
| **交付物兼容 C++14。** 公开头只暴露 C++14 可用的标准库类型及绑定公共类型。生成实现与运行时支撑库使用匹配目标 ABI 的鸿蒙 NDK，并在 C++14 模式下验证。 | §1.2 规定 C++14 为最低兼容版本。可选值、联合值和字符串视图须使用 C++14 可用的表示。Node-API 头及句柄留在私有实现。[目标与验收](01-introduction-and-goals.md) |

---

## 2.2 组织与政治约束

| Constraint | Background / Reason |
|-----------|---------------------|
| 本任务只产出设计文档，不写工具实现代码 | 原始需求的明确限制（`../req.spec.md` 第 R7 项） |
| 设计文档按 arc42 模板组织，并遵循仓库 `AGENTS.md` 的调研流水线 | 原始需求指定模板；`AGENTS.md` 是仓库级规范 |

---

## 2.3 法规与合规约束

目前未识别。

---

## 2.4 约定

| Convention | Background / Reason |
|-----------|---------------------|
| 架构文档采用 arc42-toolkit 的约定：C4 PlantUML 图、`IF-xx` / `QS-xx` / `ADR-xxx` / `RISK-xx` / `DEBT-xx` 标识、Q42 质量属性标签 | 原始需求指定以该工具包的模板内容为依据 |
| 交付到 OpenHarmony 系统侧编译的 C++ 代码遵循 OpenHarmony C++ 语言编程规范 | 系统侧代码仓的准入要求；面向应用的生成代码以此为同一基线 |
| 生成文件带固定的生成标识注释，不写入时间戳、绝对路径与用户名 | 确定性目标（第 1.2 节第 2 项）与代码评审惯例 |
