# 2. 约束

## 概述

约束主要来自运行环境：ArkTS 与 C/C++ 之间只有 Node-API 这一条交互通道，它对线程、模块加载时机和 API 版本有硬性规定。声明文件的形态由 SDK 决定，本系统只能适配。组织与合规类约束较少。

---

## 2.1 技术约束

| Constraint | Background / Reason |
|-----------|---------------------|
| 生成代码与 ArkTS 的交互只能经由 Node-API（头文件 `napi/native_api.h`，链接 `libace_napi.z.so`） | 官方文档写明 JSVM-API 仅支持 JS 与 C/C++ 的交互，ArkTS 与 C/C++ 的交互须使用 Node-API（`../knowledge/03-cpp-arkts-interop.md` 第 1 节） |
| 模块加载的线程与时机限制：`napi_load_module` 只能在主线程调用，不得在模块 Init 函数中调用，不得在线程安全函数的回调中按文件路径加载 | Node-API 指南的使用限制（`../knowledge/03-cpp-arkts-interop.md` 第 4 节）。解除该约束需运行时行为变化 |
| 生成代码可用的扩展接口受设备 API 版本约束：`napi_load_module` 为 11；`napi_load_module_with_info`、`napi_create_ark_runtime`、`napi_run_event_loop` 为 12；`napi_create_ark_context` 为 20 | 头文件中的 `@since` 标注（`../knowledge/03-cpp-arkts-interop.md` 第 3 节） |
| 一个进程最多创建 64 个 ArkTS 运行时环境 | Node-API 指南的约束限制（`../knowledge/03-cpp-arkts-interop.md` 第 5 节） |
| 输入文件的语法由 SDK 决定：`.d.ts` 为 TypeScript 声明语法，`.d.ets` 含 ArkTS 特有语法 | 本机 SDK 实测：`@ohos.annotation.d.ets` 含 `export @interface` 声明，TypeScript 4.9.5 解析器报 6 处错误（`../knowledge/02-arkts-api-declarations.md` 第 10 节） |
| 生成代码与运行时支撑库只能用 OpenHarmony NDK 自带的工具链编译 | 生成物要并入宿主应用的原生库，NDK 是宿主应用的原生工具链 |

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
| 生成代码与运行时支撑库采用 C++17 | `std::optional`、`std::variant`、`std::string_view` 可用的最低语言标准；只读视图等 C++20 才有的类型由运行时支撑库自带 |
