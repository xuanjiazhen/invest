# 12. 术语表

## 概述

本章定义 SDK 声明、生成工具和 C++ 绑定的术语。构建块使用第 5 章中的英文名称。

---

## 12.1 Domain Terms

| 术语 | 定义 | 常用写法 |
|------|------|----------|
| 生成工具 | 扩展 HyperlangExtension 的 `hle` 命令行工具。C++ 模式读取目标 SDK 公开 API 声明，生成供 C++ 调用的绑定与接入产物。 | HLE、`hle` |
| Kit | SDK 提供的公开导入入口，例如 `@kit.ArkTS`。一个 Kit 可以重导出多个 SDK 模块的符号。 | 公开 Kit |
| SDK 模块 | SDK 中具有独立标识的声明或运行模块，例如 `@ohos.util`。公开调用以实际 Kit 导出路径识别。 | 模块 |
| 声明文件 | SDK 中描述模块、类型、导出和标签的输入文件，扩展名包括 `.d.ts` 和 `.d.ets`。 | SDK 声明 |
| 类型支撑文件 | 由声明依赖引用的文件。其声明可用于补全公共签名，例如应用上下文类型。 | Type-support Declaration File |
| 语法树 | HLE 的 `analysis.js` 使用 TypeScript 解析器得到的声明结构。 | AST |
| HLE 中间表示 | 共享前端按声明文件写出的 JSON S-expression，继续满足既有仓颉生成路径的读取契约。 | HLE IR |
| C++ 规范化模型 | IR Adapter 依据 HLE 中间表示映射出的带版本 JSON，保留 SDK 声明身份、位置、导入导出和生成所需标签。 | C++ 扩展中间表示 |
| 依赖闭包 | 从所选 Kit 的公开导出开始，沿导入、重导出和签名类型引用解析得到的依赖集合。 | — |
| 导出可达性 | 一个符号能否沿指定 Kit 的公开导出链访问，连同它的实际导出路径。 | Export Reachability |
| 映射计划 | Type Mapper 产出的接口生成依据，包含 C++ 名称、类型、调用语义、所有权及不支持项的理由。 | Mapping Plan |
| 生成的 C++ 绑定 | 面向业务使用者的 C++14 公开头和相应实现。业务侧包含生成头，按 Kit 和 SDK 导出命名空间调用。 | C++ 绑定 |
| 生成产物 | 由工具产出的绑定、工程接入文件、报告和清单。 | — |
| 宿主应用 | 使用生成的绑定和接入产物的鸿蒙 PC 应用。宿主提供已有的 ArkTS 运行环境及适用的应用上下文。 | 宿主 |
| 会话 | 宿主接入后提供给业务调用的有类型 C++ 会话，关联模块、对象与回调生命周期。 | `hle::Session` |
| 调用结果 | 公开绑定返回的有类型成功值或结构化错误。 | `hle::Result<T>`、`hle::Error` |
| 按值数据类型 | 由 C++ 字段组成的值类型，按 API 映射规则转换，可独立于当前调用保存。 | — |
| 强类型对象代理 | 用 C++ 类型表示具有 ArkTS 对象身份的实例。资源由运行时支撑库按会话管理。 | 对象代理 |
| C++ Promise | SDK Promise 重载返回的 C++14 共享结算句柄。应用通过 `then` 处理成功值，通过 `catchError` 处理拒绝，独立工作线程可按规格限时等待。 | `hle::Promise<T>` |
| 异步操作 | SDK 单次回调重载返回的操作句柄。底层取消能力由 SDK 接口契约决定。 | `hle::Operation` |
| 事件订阅 | 表示一项已注册监听的 C++ 对象，按绑定约定注销和释放。 | `hle::Subscription` |
| 调度器 | 将另一线程提交的 C++ 调用显式投递到会话所属环境线程的公开接口。 | `hle::Dispatcher` |
| 不支持签名 | 当前规则不足以可靠生成可调用绑定的签名。工具在报告中给出源位置和原因。 | — |
| 诊断 | 定位解析、映射、生成或调用问题的信息，包含适用的错误类别和出处。 | — |
| 产物清单 | 记录生成配置、版本、声明来源、输出文件和签名生成状态的机器可读文件。 | Manifest |
| 基线文件 | 用于对照共享中间表示、规范化模型或生成结果的固定样本。 | Golden File |

---

## 12.2 Technical Terms and Abbreviations

| 术语 | 定义 |
|------|------|
| ArkTS | 鸿蒙应用开发语言。本文关注目标 SDK 暴露给应用的公开语言接口。 |
| TypeScript 解析器 | 上游 HLE 解析声明使用的编译器 API，以第 2 章锁定的兼容组合为准。 |
| JSON S-expression | HLE 现有中间表示中用 JSON 表达树形类型节点的结构。 |
| Node-API | 生成绑定的私有实现和运行时支撑库用于与 ArkTS 交互的接口。包含路径、调用和资源的管理均由内部实现负责。 |
| 环境线程 | ArkTS 运行环境及其相关对象所属的线程。会话上的直接同步调用由该线程执行。 |
| 应用上下文 | SDK 在应用生命周期内提供的 `Context` 对象，仅在 SDK 契约要求时由宿主接入提供。 |
| JSDoc 标签 | 声明注释携带的版本、权限、能力、弃用及错误元数据，例如 `@since`、`@permission`、`@syscap`、`@deprecated` 和 `@throws`。 |
| SysCap | SystemCapability，决定一组 SDK API 的平台能力要求。 |
| `AsyncCallback<T>`、`Callback<T>` | SDK 声明中的回调类型，具体实参与完成语义由原签名和相关 SDK 契约确定。 |
| `BusinessError` | SDK 定义的 ArkTS 错误类型。绑定在有相应信息时保留原始错误码和消息。 |
| C++14 | 应用侧公开绑定的最低 C++ 标准。 |
| NDK | Native Development Kit，提供目标平台的 C/C++ 工具链和开发接口。 |
| ABI | Application Binary Interface，描述调用约定、数据布局等二进制接口规则。 |
| RAII | Resource Acquisition Is Initialization，通过 C++ 对象的生命周期管理资源。 |
| ADR、IF、QS、RISK、DEBT | 本文档中架构决策、外部接口、质量场景、风险、技术债的标识前缀。 |
| arc42 | 本文档采用的架构描述结构。 |
| Q42 | 质量属性模型，用 `#suitable` 等标签关联质量目标和场景。 |

---

## 12.3 Ambiguous Terms

| 术语 | 在本文中的含义 |
|------|----------------|
| HLE | 上游仓库中的工具称为 HyperlangExtension 或上游 HLE。本方案扩展的同一工具称为生成工具或 HLE 的 C++ 模式。 |
| 模块 | SDK 模块按 SDK 声明标识。宿主应用的模块、构建目标与生成文件分别使用其完整称谓。 |
| 中间表示 | HLE 中间表示指共享前端的每文件数据。C++ 规范化模型指 IR Adapter 输出的版本化数据。 |
| 会话与环境 | 会话是 C++ 绑定的调用上下文。运行环境是宿主提供的 ArkTS 执行上下文。 |
| 回调 | 业务回调指调用者传给 C++ 绑定的函数。SDK 回调指 ArkTS 声明描述的参数或异步完成协议。 |
| 生成器 | Code Generator 指按映射计划输出源码和接入文件的构建块。生成工具包括驱动、前端、映射、生成和报告。 |
| 胶水代码 | 指用于跨语言调用的接入、类型转换或生命周期处理代码。第 10 章以仍需手写的代码衡量减量。 |

---

## 12.4 Translations

| 构建块或术语 | 中文 |
|--------------|------|
| Command-Line Driver | 命令行驱动 |
| HLE Declaration Front-End | HLE 声明前端 |
| IR Adapter | 中间表示适配器 |
| Corpus Linker | 声明语料链接器 |
| Type Mapper | 类型映射器 |
| Code Generator | 代码生成器 |
| Runtime Support Library | 运行时支撑库 |
| Report Generator | 报告生成器 |
| Export Reachability | 导出可达性 |
| Mapping Plan | 映射计划 |
| Manifest | 产物清单 |
