# 基于 ArkTS API 的 C++ 胶水代码生成工具 · 需求

> 原始需求，不可篡改。

## 原始需求

```
https://github.com/MSiccDev/arc42-toolkit   首先安装该仓库相关的skill。其次基于里面的模板内容，进行一款基于arkts api的C++胶水代码生成工具的设计，现有的一些参考https://gitcode.com/Cangjie/cangjie_tools/tree/main/hyperlangExtension   请你先进行需求和相关背景知识库的收集建立阶段，然后再动手进行架构设计，先不要写代码，仅做设计
```

提交日期：2026-12-04。

## 需求拆解

> 以下为对原始需求的逐句拆解，仅复述原话含义，不扩展范围。

| 序号 | 原话 | 动作 | 对象 | 约束 |
|---|---|---|---|---|
| R1 | 首先安装该仓库相关的skill | 安装 | `MSiccDev/arc42-toolkit` 仓库中的 skill | 先于其余动作 |
| R2 | 基于里面的模板内容 | 遵循 | arc42-toolkit 的模板内容 | 设计文档的依据 |
| R3 | 进行一款……的设计 | 设计 | 基于 ArkTS API 的 C++ 胶水代码生成工具 | 产物是设计 |
| R4 | 现有的一些参考 | 参考 | `Cangjie/cangjie_tools` 的 `hyperlangExtension` | 参考材料 |
| R5 | 先进行需求和相关背景知识库的收集建立阶段 | 先做 | 需求收集、背景知识库建立 | 阶段一，在前 |
| R6 | 然后再动手进行架构设计 | 后做 | 架构设计 | 阶段二，在后 |
| R7 | 先不要写代码，仅做设计 | 限制 | 本任务全部产物 | 不写工具实现代码 |

## 需求澄清记录

> 原始需求未给出的信息，以及这些信息的来源。未列入本表的内容视为尚未确认。
> 下列事项均未得到答复。设计按表中"工作假设"一栏展开，对应的架构决策状态为 Proposed；得到答复后回填"来源"并更新决策状态。

| 事项 | 状态 | 工作假设 | 落点 |
|---|---|---|---|
| 生成的 C++ 胶水代码由谁调用、以何种接口形态对外提供 | 未答复 | 调用方是 C++ 开发者的宿主应用；以 C++ 接口为主，C 接口头文件为可选输出 | `docs/09-architecture-decisions.md` 的 ADR-005、ADR-006、ADR-013 |
| 工具自身的实现语言 | 未答复 | 前端为 Node.js 上的 TypeScript 编译器调用，后端为 C++17 原生进程 | ADR-001、ADR-002 |
| 首期输入的声明文件范围 | 未答复 | 以 `openharmony/ets/api` 全量目录为量级参照，HMS API 为同一语法的扩展；ArkUI `struct` 声明不生成 | `docs/03-context-and-scope.md` 第 3.3 节，ADR-009 |
| 质量目标及其量化场景 | 未答复 | 5 项质量目标、10 个场景，数值为草案 | `docs/10-quality-requirements.md` |
| arc42 详细程度（LEAN / ESSENTIAL / THOROUGH） | 未答复 | ESSENTIAL，另对 3 个构建块给出 Level 2 | `docs/README.md` |
| 工具名称 | 未答复 | 以工作名 ArkGlue 指代 | ADR-011 |
| 异步接口在 C++ 侧的形式；对象接口的表示 | 未答复 | 异步接口为回调；同步接口的错误以 `ark::Expected<T>` 返回；对象分为数据结构体与对象句柄包装类 | ADR-005、ADR-006、ADR-013 |
