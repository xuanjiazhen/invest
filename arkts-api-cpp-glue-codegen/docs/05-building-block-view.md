# 5. 构建块视图

## 概述

构建期共用 HLE 的命令行入口与声明前端。C++ 分支从规范化中间表示识别 Kit 公开签名，输出应用可直接使用的绑定。运行期由生成实现与 Runtime Support Library 承担互操作。

## 5.1 整体系统白盒

### 结构图

![构建块视图 Level 1](diagrams/building-blocks-level1.svg)

[图源](diagrams/building-blocks-level1.puml)

### 包含的构建块

| Name / 名称 | Responsibility / 职责 | Interfaces / 接口 |
| --- | --- | --- |
| Command-Line Driver | 扩展 HLE 命令入口，读取 C++ 目标配置，协调输入、阶段、输出与退出状态 | IF-01, IF-02, IF-03 |
| HLE Declaration Front-End | 复用 HLE AST 和逐文件 JSON，经 IR Adapter 整理出带版本的 C++ 分支输入 | IF-01, IF-05 |
| Corpus Linker | 建立符号表与依赖图，确定目标 SDK 的 Kit 公开可达性 | — |
| Type Mapper | 为公开签名确定 C++14 类型、命名、转换与所有权，产出映射计划 | — |
| Code Generator | 输出 C++ 公开头、私有实现、宿主注册、构建描述和清单 | IF-03, IF-08 |
| Runtime Support Library | 在宿主环境执行 SDK 调用，负责会话、调度、值转换、异步结果、订阅和错误 | IF-06, IF-07, IF-08 |
| Report Generator | 汇总逐签名处置、诊断与阶段度量 | IF-04 |

### 分解理由

共享前端负责读取 SDK 语法。Corpus Linker 在 Kit 导出和跨文件依赖层复核签名。Type Mapper 和 Code Generator 分别测试类型决策和输出内容。公开 C++ 绑定与私有运行实现通过会话契约关联，业务代码仅依赖公开头的类型和函数。

## Command-Line Driver — Black-box

**Purpose**　在同一个 HLE 命令入口提供可选的 C++ 生成目标。

| Interface ID | Description | Type | Technology |
| --- | --- | --- | --- |
| IF-01 | 选定目标 SDK、Kit 声明入口和源文件搜索范围 | Required | 文件系统 |
| IF-02 | 接收目标、输入、输出及诊断配置，返回退出状态 | Provided | 命令行与工程配置 |
| IF-03 | 管理生成目录及产物 | Provided | 文件系统 |
| — | 先执行共享解析，再向 C++ 分支提交版本化中间表示 | Provided | HLE 构建期驱动 |

**Source location**　复用 `hyperlangExtension/src/main.cj` 的驱动入口并扩展目标调度。

## HLE Declaration Front-End — Black-box

**Purpose**　复用 HLE 的 AST 遍历、声明 JSON 与结构化类型节点。保留原声明身份、源位置、Kit 导出关系及结构化标签，供 C++ 分支使用。

| Interface ID | Description | Type | Technology |
| --- | --- | --- | --- |
| IF-01 | 读取 SDK 的 `.d.ts`、`.d.ets`、Kit 入口及依赖声明 | Required | 文件系统 |
| IF-05 | 构造 AST、遍历声明节点、获取诊断和语义信息 | Required | 与目标 SDK 匹配的 TypeScript 编译器 API |
| — | 提供原有 HLE JSON 及带版本的规范化数据 | Provided | 逐文件 JSON |

**Source location**　`hyperlangExtension/src/dtsparser/analysis.js` 为共享前端。IR Adapter 为 C++ 扩展构件。[HLE 源码核对](../knowledge/01-reference-hle.md)

**Open issues / known limitations**　SDK 方言必须与实际解析器匹配。语法或诊断导致声明信息缺失时记录源位置，由 C++ 分支按签名处置。

## Corpus Linker — Black-box

**Purpose**　将原声明、Kit 公开出口、导入和重导出关联，确定依赖闭包和真实调用路径。

| Interface ID | Description | Type | Technology |
| --- | --- | --- | --- |
| — | 接收规范化中间表示与选择的 Kit | Required | JSON、生成配置 |
| — | 提供公开签名、原始路径、符号引用、依赖图和链接诊断 | Provided | 链接结果 |

**Source location**　C++ 扩展 `backend/linker/`（规划）。

## Type Mapper — Black-box

**Purpose**　依据链接结果选择 C++14 表示、相应运行适配和错误契约。无安全映射的签名保留诊断和原因。

| Interface ID | Description | Type | Technology |
| --- | --- | --- | --- |
| — | 接收已解析公开签名与元数据 | Required | 链接结果 |
| — | 提供可复核的类型、名称、适配和资源计划 | Provided | 映射计划 |

**Source location**　C++ 扩展 `backend/typemap/`（规划）。

## Code Generator — Black-box

**Purpose**　按映射计划写出公开 C++ 调用面、私有实现、宿主接入和编译产物描述。

| Interface ID | Description | Type | Technology |
| --- | --- | --- | --- |
| IF-03 | 输出 `.h`、`.cpp`、宿主接入文件、CMake、运行时支撑库及元数据清单 | Provided | 文件系统 |
| IF-08 | 提供按公开 Kit 路径和 SDK 原函数名组织的类型化入口 | Provided | C++14 生成声明与实现 |
| — | 接收映射计划，报告生成期冲突 | Required / Provided | 内部数据结构 |

**Source location**　C++ 扩展 `backend/codegen/`（规划）。

## Runtime Support Library — Black-box

**Purpose**　在已有宿主 ArkTS 环境执行绑定调用。常规工程由生成的 SDK 注册与模板启动接入交付 C++ 会话。应用通过 `hle::Session&` 使用绑定，按签名取得 `hle::Result<T>`、`hle::Promise<T>`、类型化代理或句柄。

| Interface ID | Description | Type | Technology |
| --- | --- | --- | --- |
| IF-06 | 执行私有的值转换、平台调用、引用管理与线程投递 | Required | SDK Node-API |
| IF-07 | 调用目标 SDK 接收者并接收异步结果与事件 | Required | ArkTS SDK 运行契约 |
| IF-08 | 为生成声明和调用代码提供会话、结果、Promise、操作和订阅的公共类型 | Provided | C++14 公开头 |

**Source location**　C++ 扩展 `runtime/`（规划）。Node-API 相关头文件随私有实现编译。

**Open issues / known limitations**　自定义宿主通过集成层提供会话及所需上下文。运行能力、权限、模块是否可用以目标 SDK 和镜像为准。[线程与生命周期](08-crosscutting-concepts.md)

## Report Generator — Black-box

**Purpose**　提供支持清单、源位置、不可生成的原因及阶段耗时。

| Interface ID | Description | Type | Technology |
| --- | --- | --- | --- |
| IF-04 | 输出控制台摘要与 `report.json` | Provided | 标准输出与文件系统 |
| — | 接收解析、链接、映射及生成诊断 | Required | 阶段记录 |

**Source location**　C++ 扩展 `cli/report/`（规划）。

## 5.2 Level 2 · HLE Declaration Front-End

![构建块视图 Level 2，HLE 声明前端](diagrams/building-blocks-level2-dtsfe.svg)

[图源](diagrams/building-blocks-level2-dtsfe.puml)

| 构建块 | 职责 |
| --- | --- |
| Program Loader | 复用 HLE 前端和选定的 TypeScript 解析器构造 AST，保留解析诊断。 |
| Declaration Visitor | 复用 HLE 遍历并输出逐文件声明。 |
| Type Serializer | 复用 HLE 类型节点的 S 表达式。 |
| Metadata Extractor | 在同一次 AST 遍历中补充原声明身份、参数顺序、源位置、导出关系与 JSDoc 标签。 |
| IR Adapter | 校验共享 JSON 的兼容性，读取结构化类型与补充元数据，交付带版本的规范化 C++ 分支输入。 |

## 5.3 Level 2 · Code Generator

![构建块视图 Level 2，C++ 绑定生成](diagrams/building-blocks-level2-codegen.svg)

[图源](diagrams/building-blocks-level2-codegen.puml)

| 构建块 | 职责 |
| --- | --- |
| Header Emitter | 输出 C++14 公开头、具名签名、类型化代理和 SDK 契约注释。 |
| Impl Emitter | 生成私有调用适配，委托运行库完成 SDK 调用与转换。 |
| Host Emitter | 生成 SDK 注册与标准宿主启动接入。 |
| Build Emitter | 生成 CMake 构建描述，按公共头与私有实现组织交付。 |
| Manifest Emitter | 登记 Kit、符号、SDK 版本、权限、生成状态和诊断。 |
| Text Sanitizer | 统一转义注释、字符串字面量与标识符。 |

## 5.4 Level 2 · Runtime Support Library

![构建块视图 Level 2，私有运行时支撑](diagrams/building-blocks-level2-runtime.svg)

[图源](diagrams/building-blocks-level2-runtime.puml)

| 构建块 | 职责 |
| --- | --- |
| Session Bootstrap | 在标准宿主入口接收生成的 SDK 注册及有效环境，对应用交付 C++ 会话。 |
| Env & Dispatcher | 标记所属线程并序列化投递及关闭。原生环境句柄停留在私有状态。 |
| Module Resolver | 优先查找生成的 SDK 注册。对已验证的模块路径按需加载并按会话缓存。 |
| Value Conversion | 执行参数与结果转换。独立值交付为 C++ 自有数据。 |
| Object Proxy | 在所属会话管理 SDK 引用。向业务提供类型化代理。 |
| Async Bridge | 结算 C++ Promise 或单次回调操作，负责继续处理排队、结果传递和关闭回收。 |
| Event Registry | 保留同一回调身份以注销订阅，关闭时间以会话契约为准。 |
| Error Mapping | 把 SDK 异常、失败及绑定错误转换为 `hle::Error`。 |
