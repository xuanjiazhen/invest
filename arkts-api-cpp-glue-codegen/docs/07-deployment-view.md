# 7. 部署视图

## 概述

开发机和 CI 运行扩展了 C++ 目标的 HLE。生成的 C++14 绑定及运行时支撑随宿主应用构建和发布，在目标设备的现有 ArkTS 环境中调用 SDK。业务 C++ 编译单元使用生成的公开头。

---

## 7.1 开发与持续集成节点

![部署视图：开发与持续集成节点](diagrams/deployment-dev.svg)

图源：[PlantUML](diagrams/deployment-dev.puml)

| 部署单元 | 依赖与用途 |
| --- | --- |
| HLE 工具 | 开发机或 CI 上的构建期工具。复用现有命令行驱动，调度 Node.js 声明前端和 C++14 生成后端。沿用已有仓颉目标的解析输入契约。 |
| Node.js 与目标 SDK 的 TypeScript 模块 | 运行 HLE 声明解析器。记录实际选用的模块版本、SDK 版本和 HLE 基线。 |
| HarmonyOS SDK | 为共享前端提供声明与 Kit 导出，为宿主构建提供 Native SDK 和目标 ABI 工具链。 |
| 宿主工程构建 | 把生成的公开头、私有实现、注册代码和运行时支撑接入 DevEco、CMake 等已有构建链。 |

| 构建块（第 5 章） | 部署位置 | 职责 |
| --- | --- | --- |
| Command-Line Driver | HLE 工具 | 选择生成目标、调度共享解析和 C++ 后端。 |
| HLE Declaration Front-End | Node.js 解析单元及其 IR 适配 | 解析 AST，复用逐文件 JSON，交付版本化规范 IR。 |
| Corpus Linker | 构建主机上的 C++14 后端进程 | 解析 Kit 导出与跨模块依赖。 |
| Type Mapper | 构建主机上的 C++14 后端进程 | 生成 C++ 绑定映射计划。 |
| Code Generator | 构建主机上的 C++14 后端进程 | 写出公开头、私有实现、构建描述和注册产物。 |
| Report Generator | HLE 工具 | 汇总诊断和度量。 |
| Runtime Support Library | 宿主构建的原生模块 | 随应用部署到目标设备。 |

CI 固定输入声明、HLE 和解析器版本。共享前端变更执行已有仓颉后端回归，同时验证 C++ 目标的生成确定性和公开头的独立编译。单 Kit 生成墙钟与宿主编译、打包分别计量。

---

## 7.2 目标设备节点

![部署视图：目标设备节点](diagrams/deployment-target.svg)

图源：[PlantUML](diagrams/deployment-target.puml)

| 部署单元 | 职责 |
| --- | --- |
| 鸿蒙 PC 应用 | 使用带 ArkTS 入口的 DevEco Native C++ 模板，或已接入 ArkTS 宿主的工程。业务 C++ 代码包含生成的公开头，调用已编入应用的绑定（IF-08）。 |
| 宿主集成与生成绑定 | 在有效 ArkTS 环境中交接注册数据和会话。常规接入由模板及生成产物完成。自定义宿主按现有生命周期完成一次适配。 |
| Runtime Support Library | 与生成实现一起编入应用原生模块。管理调用所属线程、模块注册、值转换、对象引用和错误交付。 |
| Node-API 系统库 | `libace_napi.z.so` 是运行库私有实现的链接依赖（IF-06）。各 API 仍受目标 SDK 版本、SysCap、授权与镜像实现约束。 |
| ArkTS SDK 模块 | 在宿主所属环境中执行前端选定的公开 API（IF-07）。 |

---

## 7.3 环境差异

| 环境 | 主要验证 |
| --- | --- |
| 开发机 | HLE 生成、C++14 公开头隔离编译、宿主构建接入。 |
| CI | 共享前端兼容性、诊断定位、生成结果确定性、可复现构建。 |
| 鸿蒙 PC 模拟器 | Top 10 Kit 非 UI 代表用例安装与实跑、行为一致性、胶水减量和同条件性能对照。 |
