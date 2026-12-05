# 9. 架构决策

## 概述

本章约定在 HLE 基础上扩展 C++ 生成目标的实现边界。业务 C++ 调用生成的公开绑定，HLE 共用声明解析能力，私有实现承担 ArkTS 互操作。第 2 章列出约束，本章决策处于 Proposed 状态。

### Decision Log

| ID | Title | Status | Date |
| --- | --- | --- | --- |
| ADR-001 | HLE 共用前端与 C++ 后端 | Proposed | 2026-12-04 |
| ADR-002 | HLE 解析器按目标 SDK 固定版本 | Proposed | 2026-12-04 |
| ADR-003 | HLE JSON 到版本化规范化 IR | Proposed | 2026-12-04 |
| ADR-004 | 按 SDK Kit 导出解析可达性 | Proposed | 2026-12-04 |
| ADR-005 | 用类型化 C++ 接口交付异步结果与事件 | Proposed | 2026-12-04 |
| ADR-006 | 按值类型与会话对象代理区分表示 | Proposed | 2026-12-04 |
| ADR-007 | Node-API 归入绑定私有实现 | Proposed | 2026-12-04 |
| ADR-008 | 所属线程直接执行，跨线程显式调度 | Proposed | 2026-12-04 |
| ADR-009 | 逐签名报告不可生成项 | Proposed | 2026-12-04 |
| ADR-010 | 输出确定性 | Proposed | 2026-12-04 |
| ADR-011 | 公开 C++ 名称沿用 SDK Kit 与导出名 | Proposed | 2026-12-04 |
| ADR-012 | 在已有 ArkTS 宿主注册 SDK 导出 | Proposed | 2026-12-04 |
| ADR-013 | 统一公开 C++ 结果与错误 | Proposed | 2026-12-04 |

---

## ADR-001: HLE 共用前端与 C++ 后端

**Status:** Proposed

**Date:** 2026-12-04

**Context:** HLE 的 `analysis.js` 为每个声明文件构造 TypeScript AST，经遍历输出 JSON，并由现有仓颉后端消费。扩展目标是从同一批声明生成 C++ 绑定。[HLE 参考实现](../knowledge/01-reference-hle.md)

**Decision:** `hle` 增设 C++ 生成目标，复用 HLE Declaration Front-End 的 AST 解析、遍历和逐文件中间表示。IR Adapter 提供规范化 JSON。HLE 驱动在构建主机启动 C++14 后端进程，由 Corpus Linker、Type Mapper 和 Code Generator 依次完成生成。

**Consequences:** SDK 语法适配由两条后端路径共享。版本化文件作为进程间契约。共享前端的改动须验证仓颉后端的既有输入契约和输出基线。

**Alternatives Considered:**

| Alternative | Why Rejected |
| --- | --- |
| 为 C++ 目标构建独立声明解析器 | 需维护两套 SDK 语法、声明身份和诊断规则。 |

**Implications:**

- Building blocks affected (→ Section 5): Command-Line Driver、HLE Declaration Front-End、Corpus Linker、Type Mapper、Code Generator、Report Generator
- Quality goals supported (→ Section 1.2): `#flexible`、`#efficient`
- Risks created (→ Section 11): RISK-03、RISK-04、RISK-08

---

## ADR-002: HLE 解析器按目标 SDK 固定版本

**Status:** Proposed

**Date:** 2026-12-04

**Context:** `.d.ets` 可以包含 ArkTS 特有语法，HLE 通过参数加载 TypeScript 模块。

**Decision:** 以第 2 章的 HLE 提交为基线，按目标 SDK 固定实际加载的 TypeScript 模块，使用 HLE 的 `createProgram`、AST 遍历和类型检查器。用目标 SDK 声明确认可解析范围，并记录语法诊断和位置。

**Consequences:** 解析行为可以按组合复现。升级 SDK 或编译器模块增加一轮语法覆盖、诊断和既有仓颉输出复核。

**Alternatives Considered:**

| Alternative | Why Rejected |
| --- | --- |
| 通用 TypeScript 发行包、自研解析或独立语法树 | 通用包的版本号不能证明 ETS 方言能力。重写解析路径会复制已有声明处理。 |

**Implications:**

- Building blocks affected (→ Section 5): HLE Declaration Front-End
- Quality goals supported (→ Section 1.2): `#suitable`、`#reliable`
- Risks created (→ Section 11): RISK-03、RISK-04

---

## ADR-003: HLE JSON 到版本化规范化 IR

**Status:** Proposed

**Date:** 2026-12-04

**Context:** HLE 逐文件 JSON 保留声明结构和以 S 表达式表示的类型节点。部分字段经过仓颉映射，原始声明身份、源位置和结构化标签需为 C++ 补齐。

**Decision:** 通过同一次 AST 遍历补采 C++ 所需的源信息。IR Adapter 读取共享 HLE JSON 和补充信息，输出带 `irVersion` 的 UTF-8 JSON，保留结构化类型、声明身份、真实 ArkTS 路径、参数顺序、位置和 JSDoc 标签。兼容性检查通过后才交给 C++ 后端。

**Consequences:** 保留 `typeNode`、`returnTypeNode` 的信息。采用版本校验和共享输入回归，缓存键纳入输入 SDK、HLE、解析器、IR 与生成规则版本。

**Alternatives Considered:**

| Alternative | Why Rejected |
| --- | --- |
| 直接按 HLE 的文本字段出码 | 文本可能含仓颉类型改写，且不足以区分公开导出、源位置与重载。 |

**Implications:**

- Building blocks affected (→ Section 5): HLE Declaration Front-End、Corpus Linker、Type Mapper
- Quality goals supported (→ Section 1.2): `#flexible`、`#reliable`
- Risks created (→ Section 11): RISK-03、RISK-04

---

## ADR-004: 按 SDK Kit 导出解析可达性

**Status:** Proposed

**Date:** 2026-12-04

**Context:** 源文件路径、Kit 导出的公开路径与运行期真实接收对象可能不同。关联类型也可能来自其他模块。

**Decision:** Corpus Linker 基于规范化 IR 建立跨模块符号表和依赖图。以所选 Kit 的公开入口为根，解析默认、具名和跨文件重导出并保留原声明身份。仅生成明确可达、依赖可解析的公共调用入口。未选 Kit 的关联声明可作为类型依赖纳入。

**Consequences:** 生成清单可定位到真实 SDK 声明和公开 Kit 路径。需要维护跨文件重导出和依赖解析规则，缺失或歧义会限制可生成签名。

**Alternatives Considered:**

| Alternative | Why Rejected |
| --- | --- |
| 根据文件名或 HLE `info.name` 推断公开模块路径 | 别名和重导出改写可使推断的路径与 SDK 公开入口不一致。 |

**Implications:**

- Building blocks affected (→ Section 5): Corpus Linker、Code Generator
- Quality goals supported (→ Section 1.2): `#suitable`、`#usable`
- Risks created (→ Section 11): RISK-05、RISK-10

---

## ADR-005: 用类型化 C++ 接口交付异步结果与事件

**Status:** Proposed

**Date:** 2026-12-04

**Context:** SDK 声明能描述 `Promise<T>`、`AsyncCallback<T>` 或事件的类型形态，完成次数、注销和取消能力依赖 SDK 行为契约。

**Decision:** SDK 的 `Promise<T>` 映射为直接返回的 `hle::Promise<TCpp>`，其中 `TCpp` 是 `T` 的 C++ 映射类型。可区分的重载沿用 SDK 函数名。发起校验失败、SDK 同步抛错和异步拒绝均通过 Promise 拒绝交付。SDK 单次回调重载保留 `hle::Result<hle::Operation>` 和完成回调。事件订阅使用 `hle::Subscription`，注销沿用原监听身份。

**Consequences:** `then` 将回调返回值或 `void` 映射为后继 Promise 的成功结果，也可接续同会话的 Promise。拒绝沿链传播，`catchError` 可返回相同值类型或对应的同会话 Promise 恢复。回调异常使后继 Promise 拒绝。运行库持有共享结算状态，首个终态生效，销毁业务句柄不会取消 SDK 调用。

**Alternatives Considered:**

| Alternative | Why Rejected |
| --- | --- |
| 把 Promise 重载统一生成为带完成回调的入口 | 会让业务额外构造回调并适配重载，原 SDK 的调用与后续处理结构难以保留。 |
| 直接公开 ArkTS Promise | 会把跨语言运行时对象和引用寿命交给业务。 |

**Implications:**

- Building blocks affected (→ Section 5): Type Mapper、Code Generator、Runtime Support Library
- Quality goals supported (→ Section 1.2): `#suitable`、`#reliable`
- Risks created (→ Section 11): RISK-01、RISK-06

---

## ADR-006: 按值类型与会话对象代理区分表示

**Status:** Proposed

**Date:** 2026-12-04

**Context:** 可独立复制的数据与需要保持对象身份、接收者或引用语义的 SDK 对象具有不同生命周期。

**Decision:** 可验证的纯数据映射为拥有数据的 C++ 类型。带行为或需要对象身份的类型由与 `hle::Session` 关联的类型化代理表示，显式约束移动、关闭及跨线程使用。私有运行时负责持有对象引用与释放。

**Consequences:** C++14 公开签名可以表达所有权。字节或结构复制的成本与对象引用寿命分别验证。

**Alternatives Considered:**

| Alternative | Why Rejected |
| --- | --- |
| 统一复制对象或公开不透明运行时值 | 复制会丢失对象身份和方法接收者，原始运行时值会泄露互操作边界。 |

**Implications:**

- Building blocks affected (→ Section 5): Type Mapper、Code Generator、Runtime Support Library
- Quality goals supported (→ Section 1.2): `#suitable`、`#reliable`
- Risks created (→ Section 11): RISK-05、RISK-06

---

## ADR-007: Node-API 归入绑定私有实现

**Status:** Proposed

**Date:** 2026-12-04

**Context:** 应用的开发入口是生成的 C++ 绑定。模块注册、转换和调用需要目标 SDK 的 Node-API。

**Decision:** 公开头只依赖 C++14 标准库和 `hle::` 公共类型。生成的实现文件和 Runtime Support Library 私有处理 Node-API 的注册、加载、参数与结果转换、错误及引用。由 CMake 接入生成产物和私有链接依赖。

**Consequences:** 业务源文件可以独立编译。工程必须为生成实现和支撑库配置目标 NDK、ABI 和私有链接依赖。

**Alternatives Considered:**

| Alternative | Why Rejected |
| --- | --- |
| 在公开声明暴露 Node-API 类型或要求逐个 API 提供手写适配 | 调用方要承担值转换和生命周期等重复工作，绑定无法独立消费。 |

**Implications:**

- Building blocks affected (→ Section 5): Code Generator、Runtime Support Library
- Quality goals supported (→ Section 1.2): `#suitable`、`#usable`
- Risks created (→ Section 11): RISK-06、RISK-09

---

## ADR-008: 所属线程直接执行，跨线程显式调度

**Status:** Proposed

**Date:** 2026-12-04

**Context:** SDK 运行环境和对象句柄具有线程亲和性，环境线程上的阻塞也会延迟回调。

**Decision:** 绑定在会话所属线程发起，其他线程通过 `hle::Dispatcher` 显式投递。Promise 续接在所属线程排队，普通结算后登记也采用相同方式。对可复制且可跨线程使用的值及 `void`，独立工作线程可调用 `waitFor(std::chrono::milliseconds)` 得到 `hle::Result<T>`。等待超时仅结束本次等待。会话关闭时未结算的 Promise 以 `Closed` 拒绝并唤醒等待者，释放环境前停止向业务交付旧回调。

**Consequences:** C++ 类型可以描述投递失败和上下文失效。跨线程调用者须显式处理投递结果，运行时须协调回调与关闭。

**Alternatives Considered:**

| Alternative | Why Rejected |
| --- | --- |
| 把工作线程同步调用隐式投递并阻塞等待 | 隐式等待可能与宿主持有的锁、回调或环境事件循环形成循环等待。 |

**Implications:**

- Building blocks affected (→ Section 5): Runtime Support Library
- Quality goals supported (→ Section 1.2): `#reliable`、`#efficient`
- Risks created (→ Section 11): RISK-01、RISK-06

---

## ADR-009: 逐签名报告不可生成项

**Status:** Proposed

**Date:** 2026-12-04

**Context:** 目标 SDK 更新可引入无法可靠表示的类型、无法消歧的重载或缺少可验证语义的调用。

**Decision:** 输出保留语义且可以验证的 C++ 入口。其余签名在清单中登记 Kit、符号、源位置、原因和支持状态，并省略可调用入口。其他可独立处理的签名继续生成。

**Consequences:** 应用和维护者可按真实签名识别接入限制。未支持签名若纳入业务范围，需单独适配并计入手写胶水。

**Alternatives Considered:**

| Alternative | Why Rejected |
| --- | --- |
| 生成通用运行时值入口或空实现 | 会把类型转换的责任交给业务，还可能把不可调用的签名标为已支持。 |

**Implications:**

- Building blocks affected (→ Section 5): HLE Declaration Front-End、Corpus Linker、Type Mapper、Code Generator、Report Generator
- Quality goals supported (→ Section 1.2): `#suitable`、`#reliable`、`#usable`
- Risks created (→ Section 11): RISK-03、RISK-05、RISK-07

---

## ADR-010: 输出确定性

**Status:** Proposed

**Date:** 2026-12-04

**Context:** 生成物需要纳入使用者的版本管理。SDK 更新后重新生成时，差异应当只来自固定输入或规则的变化。

**Decision:** 相同 SDK、HLE、解析器、IR 和生成规则，以及相同配置与声明输入，应产生相同输出。规则见第 8.6 节。生成文件避免时间戳、绝对路径和用户名，声明与跨文件遍历有确定顺序。

**Consequences:** 生成差异可以直接审查，基线以文件摘要核对。生成器须规范化输出顺序与路径，耗时和环境信息单独记录。

**Alternatives Considered:**

| Alternative | Why Rejected |
| --- | --- |
| 作业完成顺序决定文件内容 | 同一输入重复执行会产生难以复核的差异。 |

**Implications:**

- Building blocks affected (→ Section 5): HLE Declaration Front-End、Code Generator、Report Generator
- Quality goals supported (→ Section 1.2): `#reliable`
- Risks created (→ Section 11): —

---

## ADR-011: 公开 C++ 名称沿用 SDK Kit 与导出名

**Status:** Proposed

**Date:** 2026-12-04

**Context:** 开发者从 SDK 的 Kit 和导出路径查找函数。后端内部文件名和重导出关系可能改变。

**Decision:** 公开入口采用 `hle::<Kit>::<SDK 导出>::<函数>`，成员函数保留在类型化对象代理上。命名空间函数直接接收 `hle::Session&`。例如 `hle::ArkTS::util::parseUUID(session, uuid)`。保留合法的 SDK 原名，遇到 C++ 关键字、非法标识符或重载冲突时按确定性规则处理，并在清单留对应关系。

**Consequences:** 业务代码可从 SDK 文档定位到生成声明。需稳定维护 C++ 保留字、非法字符和冲突映射。

**Alternatives Considered:**

| Alternative | Why Rejected |
| --- | --- |
| 以声明文件名推导名称或统一引入 `Api` 包装类 | 路径难以对应 SDK 公共用法，还会增加业务调用所需的无关标识。 |

**Implications:**

- Building blocks affected (→ Section 5): Type Mapper、Code Generator
- Quality goals supported (→ Section 1.2): `#usable`、`#suitable`
- Risks created (→ Section 11): RISK-07

---

## ADR-012: 在已有 ArkTS 宿主注册 SDK 导出

**Status:** Proposed

**Date:** 2026-12-04

**Context:** 首期场景具备 ArkTS 入口。真实 Kit 的具名导出和应用上下文受 SDK 与目标环境约束。

**Decision:** 默认接入从已有 ArkTS 入口交付会话所需的环境和 SDK 导出。优先生成 ArkTS 导入与注册代码，按公开路径取得 SDK 对象。生成的注册属于宿主接入，由模板或集成层调用。需要动态加载的路径必须单独验证，私有实现遵守调用时机和最低 API 版本。会话按其宿主生命周期关闭。

**Consequences:** 同一集成覆盖后续多项业务调用。目标缺少模块、权限不足或宿主不匹配时，以生成诊断或 C++ 错误提供定位。自定义宿主的额外接入按工程记录。

**Alternatives Considered:**

| Alternative | Why Rejected |
| --- | --- |
| 每次业务调用手动加载模块或创建 ArkTS 运行环境 | 前者会泄露宿主和加载细节，后者超出已有 ArkTS 入口的首期范围。 |

**Implications:**

- Building blocks affected (→ Section 5): Code Generator、Runtime Support Library
- Quality goals supported (→ Section 1.2): `#reliable`、`#usable`
- Risks created (→ Section 11): RISK-02、RISK-09、RISK-10

---

## ADR-013: 统一公开 C++ 结果与错误

**Status:** Proposed

**Date:** 2026-12-04

**Context:** SDK 错误、值转换、宿主状态和调用环境错误需要在业务 C++ 中可区分。

**Decision:** 同步绑定返回 C++14 兼容的 `hle::Result<T>`，无业务值的调用使用 `hle::Result<void>`。Promise 拒绝使用 `hle::Error`，单次回调和 Promise 的阻塞等待使用 `hle::Result<T>` 交付同样的值或错误。保留可取得的 SDK 业务码、签名及诊断。

**Consequences:** 应用可在 C++ 中统一处理成功与异常。公开值需稳定维护成功或失败的分支。私有运行时要区分 SDK 错误与封送、宿主或线程错误。

**Alternatives Considered:**

| Alternative | Why Rejected |
| --- | --- |
| 要求业务处理原始 Node-API 状态或统一抛出语言运行时异常 | 调用方必须理解互操作实现或启用特定异常策略。 |

**Implications:**

- Building blocks affected (→ Section 5): Code Generator、Runtime Support Library
- Quality goals supported (→ Section 1.2): `#suitable`、`#reliable`
- Risks created (→ Section 11): RISK-02、RISK-06
