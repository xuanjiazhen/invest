# 9. 架构决策

## 概述

本章记录 13 个架构决策。记录新 ADR 的触发条件是：一个决策难以回退、影响两个及以上的构建块，或存在经过比较的备选方案。被取代的决策保留编号，状态写明取代它的 ADR，不从本章移除。全部决策的状态都是 Proposed：原始需求没有给出待决事项 D-01 至 D-07 的答复，各决策在得到答复后才进入 Accepted。

### Decision Log

| ID | Title | Status | Date |
|----|-------|--------|------|
| ADR-001 | 三段式流水线与语言无关的中间表示 | Proposed | 2026-12-04 |
| ADR-002 | 前端复用 SDK 自带的 TypeScript 编译器 | Proposed | 2026-12-04 |
| ADR-003 | 中间表示为带版本号的 JSON，每个声明保留 ArkTS 属性路径与源位置 | Proposed | 2026-12-04 |
| ADR-004 | 符号解析与导出可达性由独立的 Corpus Linker 完成 | Proposed | 2026-12-04 |
| ADR-005 | 异步接口统一为 C++ 回调 | Proposed | 2026-12-04 |
| ADR-006 | 接口与类按成员构成分为数据结构体与对象句柄包装类 | Proposed | 2026-12-04 |
| ADR-007 | 运行期访问 Node-API 的代码集中到一个手写的运行时支撑库 | Proposed | 2026-12-04 |
| ADR-008 | 运行期线程模型：全部 Node-API 调用在环境线程执行 | Proposed | 2026-12-04 |
| ADR-009 | 不可映射的声明逐条降级并登记，不中止所在模块 | Proposed | 2026-12-04 |
| ADR-010 | 输出确定性 | Proposed | 2026-12-04 |
| ADR-011 | 命名规则：根命名空间、文件到命名空间、标识符映射 | Proposed | 2026-12-04 |
| ADR-012 | 模块加载策略：首次使用时在环境线程加载并缓存 | Proposed | 2026-12-04 |
| ADR-013 | 同步接口的错误以 `ark::Expected<T>` 返回值表达 | Proposed | 2026-12-04 |

---

## ADR-001: 三段式流水线与语言无关的中间表示

**Status:** Proposed

**Date:** 2026-12-04

**Context:** 读懂 ArkTS 声明需要 TypeScript 的解析器，它运行在 Node.js 上；生成物与运行时支撑库是 C++，与它们最匹配的开发语言也是 C++。本机 SDK 的 749 个声明文件之间有 1,064 处 `import`，单个文件无法确定跨文件的类型引用。`#flexible` 目标要求新增输出形态时不动前端。

**Decision:** 系统分为三个阶段：前端把每个声明文件转成中间表示；Corpus Linker 与 Type Mapper 在全部中间表示上建立符号表并产出映射计划；Code Generator 只按映射计划输出文本。阶段之间只经中间表示与映射计划耦合，两者都不含 C++ 概念。

**Consequences:**

Positive:
- 前端只依赖 TypeScript，后端只依赖 C++ 标准库，两者可以分别测试与替换。
- 中间表示文件与映射计划都可以导出，作为逐字节比对的测试基线。
- 解析与生成两个阶段可以各自并行（`#efficient`）。

Negative:
- 多了一步落盘与读取。
- 中间表示需要版本管理，前后端必须约定 `irVersion`。

**Alternatives Considered:**

| Alternative | Why Rejected |
|-------------|-------------|
| 全部用 TypeScript 实现，生成代码以字符串模板输出 | 运行时支撑库仍是 C++，工具将被分成两种语言；C++ 侧的文本处理、排序与多线程在 TypeScript 中没有优势 |
| 沿用 HLE 的做法，在 Node.js 中直接由语法树生成目标代码 | 没有 language-neutral 的中间层，新增输出形态需要改前端 |

**Implications:**
- Building blocks affected (→ Section 5): 全部构建块
- Quality goals supported (→ Section 1.2): `#flexible` 后端可替换；`#efficient` 生成耗时
- Constraints created (→ Section 2): 中间表示的版本号在字段集合变化时递增
- Risks created (→ Section 11): RISK-08

---

## ADR-002: 前端复用 SDK 自带的 TypeScript 编译器

**Status:** Proposed

**Date:** 2026-12-04

**Context:** 声明文件的语法由 TypeScript 定义，`.d.ets` 另有 ArkTS 特有语法。SDK 自带 `ets-loader` 使用的 TypeScript 4.9.5，它能解析 `.d.ets`；本机 SDK 中只有 `@ohos.annotation.d.ets` 的 `export @interface` 声明被它报 6 处语法错误（`../knowledge/02-arkts-api-declarations.md` 第 10 节）。HLE 与 dts2cpp 都用 TypeScript 编译器解析声明文件。

**Decision:** 前端以 SDK `ets-loader` 自带的 TypeScript 编译器为解析器，模块路径可由选项指定；枚举成员的常量值向类型检查器求取。不自研解析器。

**Consequences:**

Positive:
- 声明语法随 SDK 演进时，使用 SDK 自带的编译器版本即可跟进。
- 语法树、诊断信息与枚举常量值都来自同一实现，不产生两套解析结果。

Negative:
- 前端必须在 Node.js 上运行，每个工作线程各加载一份编译器模块。
- 解析器的行为随 TypeScript 版本变化。
- 解析器不接受的语法只产生诊断，对应声明无法进入中间表示。

**Alternatives Considered:**

| Alternative | Why Rejected |
|-------------|-------------|
| 自研解析器 | 需要独立跟进 TypeScript 与 ArkTS 的全部语法；本机 SDK 已出现 22 种类型节点语法 |
| tree-sitter 等通用语法解析工具 | 只提供语法树，没有类型检查器；枚举成员常量值需要另行求值 |

**Implications:**
- Building blocks affected (→ Section 5): Declaration Front-End
- Quality goals supported (→ Section 1.2): `#suitable` 覆盖与可编译
- Constraints created (→ Section 2): npm 包锁定 `typescript` 的确切版本
- Risks created (→ Section 11): RISK-03, RISK-04

---

## ADR-003: 中间表示为带版本号的 JSON，每个声明保留 ArkTS 属性路径与源位置

**Status:** Proposed

**Date:** 2026-12-04

**Context:** 中间表示要同时满足三个用途：供后端生成代码；作为测试基线逐字节比对；让诊断能指回声明文件。运行期取到一条声明所走的属性路径（如命名空间内的函数）与它在 C++ 中的名称无关，两者都必须保留。

**Decision:** 中间表示是 UTF-8 编码的 JSON，带 `irVersion`。类型以结构化节点表示，未识别的语法保留其种类名。每条声明带：由文件路径、ArkTS 属性路径与重载序号拼成的 `id`、运行期使用的 `arktsPath`、源位置、JSDoc 标签。中间表示不含任何 C++ 名称或类型。

**Consequences:**

Positive:
- JSON 可以被任何语言读取，后端更换语言时中间表示不变。
- 文件本身就是可直接比对的基线。
- 源位置使每条诊断都能定位到 `文件(行,列)`（`#usable`）。

Negative:
- JSON 体积大于二进制格式；全量输入的中间表示文件需要占用的磁盘空间待原型测量。
- 字段集合一旦发布就不能随意变动。

**Alternatives Considered:**

| Alternative | Why Rejected |
|-------------|-------------|
| 沿用 HLE 的中间表示格式 | 它以 S 表达式表示类型，目标语言是仓颉，不含导出可达性与元数据清单所需的字段 |
| 二进制格式（如 Protocol Buffers） | 不可直接阅读与比对，需要在前后端各维护一份模式定义 |

**Implications:**
- Building blocks affected (→ Section 5): Declaration Front-End、Corpus Linker、Type Mapper、Report Generator
- Quality goals supported (→ Section 1.2): `#reliable` 确定性；`#usable` 上手与定位
- Constraints created (→ Section 2): 无
- Risks created (→ Section 11): 无

---

## ADR-004: 符号解析与导出可达性由独立的 Corpus Linker 完成

**Status:** Proposed

**Date:** 2026-12-04

**Context:** 本机 SDK 中 `import` 有 1,064 处，其中 11 条指向输入目录之外，另有 52 条以 `@` 开头的模块名需要按搜索路径解析。顶层声明能否被调用取决于导出形态：466 个文件有默认导出；219 个函数经命名空间体内的 `export { … }` 进入命名空间；115 个顶层声明未被任何导出引用（`../knowledge/02-arkts-api-declarations.md` 第 11 节）。只按语法逐文件生成，会为不可调用的声明生成入口，也会漏掉命名空间体内的导出。

**Decision:** 符号表、类型引用的归属、依赖图与每条顶层声明的 `reachability` 由 Corpus Linker 在全部中间表示就绪后一次计算。搜索路径依次为输入目录与 `--sdk-dir` 给出的目录。只有可达的声明生成调用入口。

**Consequences:**

Positive:
- 生成的入口都对应运行期确实可以取到的声明。
- 依赖图使数据结构体之间的循环引用可以在映射阶段发现。
- 可达性规则集中在一处，测试可以用导出普查的数字做基线。

Negative:
- 后端必须等全部文件的中间表示就绪，不能逐文件流式生成。
- 可达性判断依赖对 TypeScript 导出语义的复现，规则需要随语法演进维护。

**Alternatives Considered:**

| Alternative | Why Rejected |
|-------------|-------------|
| 在前端用 TypeScript 检查器的符号表直接得到可达性 | 需要为每个工作线程建立覆盖全部输入的程序；检查器的符号模型不能落盘，后端无法复用 |
| 生成全部顶层声明，由使用者自行分辨 | `@ohos.file.fs.d.ts` 等文件会多出 219 个重复入口 |

**Implications:**
- Building blocks affected (→ Section 5): Corpus Linker、Type Mapper、Code Generator
- Quality goals supported (→ Section 1.2): `#suitable` 覆盖与可编译
- Constraints created (→ Section 2): 输入目录之外的被引用文件必须可读
- Risks created (→ Section 11): RISK-05, RISK-10

---

## ADR-005: 异步接口统一为 C++ 回调

**Status:** Proposed

**Date:** 2026-12-04

**Context:** 本机 SDK 有 2,949 个签名返回 `Promise<T>`，1,725 个签名含 `AsyncCallback<T>` 参数，1,358 个名字同时有 `Promise` 版与 `AsyncCallback` 版重载。Node-API 处理 Promise 的做法是取其 `then` 属性并挂接两个回调函数（`../knowledge/03-cpp-arkts-interop.md` 第 9 节）。C++ 侧可以选回调、future 或协程作为异步形式（待决事项 D-07）。

**Decision:** 两种 ArkTS 异步形态收敛为同一个 C++ 签名：末位参数为 `ark::Callback<ark::Expected<T>>`，不生成返回值。回调对每次调用恰好触发一次，发起阶段的失败也经回调交付。future 适配器作为可选的辅助函数；协程不作为第一期的形式。

**Consequences:**

Positive:
- 同名的两种重载在 C++ 侧只出现一次，重载数量不因异步形态翻倍。
- 回调在环境线程触发，回调内可以直接发起下一次调用，不需要再切换线程。
- 签名形态统一，使用者的心智模型只有一种。

Negative:
- 调用方要写回调，代码风格与顺序写法不同。
- 回调中阻塞会阻塞环境线程（RISK-01）。
- 回调恰好触发一次的约定在环境销毁时不成立，需要写明。

**Alternatives Considered:**

| Alternative | Why Rejected |
|-------------|-------------|
| 返回 `std::future<T>` | 需要额外线程或事件循环推进才能完成 future；在非环境线程上等待 future 容易与环境线程互相等待 |
| C++20 协程 | 约定的语言标准是 C++17（第 2.4 节） |

**Implications:**
- Building blocks affected (→ Section 5): Type Mapper、Code Generator、Runtime Support Library
- Quality goals supported (→ Section 1.2): `#suitable` 覆盖与可编译
- Constraints created (→ Section 2): 回调中不得阻塞等待需要环境线程的任务
- Risks created (→ Section 11): RISK-01

---

## ADR-006: 接口与类按成员构成分为数据结构体与对象句柄包装类

**Status:** Proposed

**Date:** 2026-12-04

**Context:** 本机 SDK 有 2,164 个接口、708 个类。接口中只含属性签名的 1,770 个，含方法签名的 361 个，含调用、构造或索引签名的 33 个。属性对象多为选项与结果；带方法的对象的生命周期由 ArkTS 侧管理。对象接口在 C++ 侧的表示有待决事项 D-07。

**Decision:** 只含属性签名的接口与类型字面量映射为 C++ 结构体，按值复制；带方法的接口、带其他签名的接口与全部类映射为继承自 `ark::Object` 的句柄包装类，以强引用持有 ArkTS 对象。判定只依据声明的成员构成，不依据名称。类的构造函数可经导出到达时生成静态成员函数 `Create`。

**Consequences:**

Positive:
- 选项与结果对象在 C++ 侧是普通值，不涉及引用管理。
- 带方法的对象保留 ArkTS 侧的身份，方法调用按方法名分派。
- 规则只看成员构成，可以机械判定，结果可复现。

Negative:
- 按值复制的结构体与 ArkTS 对象之间没有同步：ArkTS 侧之后的修改不会反映到 C++ 的副本。
- 强引用阻止垃圾回收，对象包装类的生命周期需要使用者明确结束（RISK-06）。
- 属性接口之间出现循环包含时，必须把其中一边降级（RISK-05）。

**Alternatives Considered:**

| Alternative | Why Rejected |
|-------------|-------------|
| 全部接口与类都映射为句柄包装类 | 1,770 个只含属性的接口都要经属性读写访问，选项对象构造繁琐 |
| 全部接口与类都映射为结构体 | 带方法的对象无法在副本上调用方法 |

**Implications:**
- Building blocks affected (→ Section 5): Type Mapper、Code Generator、Runtime Support Library
- Quality goals supported (→ Section 1.2): `#suitable` 覆盖与可编译
- Constraints created (→ Section 2): 数据结构体的成员类型限于第 8.2 节列出的种类
- Risks created (→ Section 11): RISK-05, RISK-06

---

## ADR-007: 运行期访问 Node-API 的代码集中到一个手写的运行时支撑库

**Status:** Proposed

**Date:** 2026-12-04

**Context:** 生成代码在运行期要做的事对所有 API 是相同的：加载模块、转换参数、调用、处理 Promise 与回调、切换线程、转换错误。本机 SDK 有 12,490 个函数签名。

**Decision:** 这些逻辑写在一个手写的 C++ 库中，生成代码只调用它。库不参与生成流程，随生成物一起交付源码。

**Consequences:**

Positive:
- 线程、生命周期与错误映射的规则只有一份实现，缺陷只修一处。
- 生成代码的体积小：每个函数只有参数转换与调用。
- 库可以脱离生成器单独测试。

Negative:
- 生成物对库有编译期与链接期依赖，两者的接口需要共同演进。
- 库中的缺陷影响全部生成物。

**Alternatives Considered:**

| Alternative | Why Rejected |
|-------------|-------------|
| 把辅助代码内嵌到每个生成文件 | 相同的辅助代码重复数百份，缺陷修复需要重新生成全部文件 |
| 依赖第三方 Node-API 封装库 | OpenHarmony 的 Node-API 是 Node.js 规范的扩展，通用封装库不包含模块加载、ArkTS 运行时环境等扩展接口 |

**Implications:**
- Building blocks affected (→ Section 5): Runtime Support Library、Code Generator
- Quality goals supported (→ Section 1.2): `#reliable` 确定性与健壮性；`#suitable` 覆盖与可编译
- Constraints created (→ Section 2): 运行时支撑库只依赖 C++17 标准库与 NDK 头文件
- Risks created (→ Section 11): RISK-09

---

## ADR-008: 运行期线程模型：全部 Node-API 调用在环境线程执行

**Status:** Proposed

**Date:** 2026-12-04

**Context:** `napi_value` 的生命周期与它对应的 ArkTS 值绑定，受垃圾回收影响；强引用须手动管理引用计数与释放（`../knowledge/03-cpp-arkts-interop.md` 第 10 节）。宿主应用的 C++ 代码可能在任意线程上调用生成接口。

**Decision:** 运行时支撑库记录环境线程。调用方在环境线程时直接执行；不在时经线程安全函数把任务投递到环境线程。同步调用等待结果，可设超时；异步调用不等待。引用的创建与删除都在环境线程。库在 C 回调边界处捕获全部异常。

**Consequences:**

Positive:
- 生成代码与使用者都不需要判断当前线程。
- 线程规则集中在一个构件（Env & Dispatcher）中。

Negative:
- 非环境线程上的同步调用会阻塞调用方，直到环境线程完成任务。
- 调用方持锁等待环境线程，而环境线程又在等这把锁时，会死锁；库无法检测这种情况。
- 环境线程被回调阻塞时，所有投递的任务都被推迟。

**Alternatives Considered:**

| Alternative | Why Rejected |
|-------------|-------------|
| 要求使用者只在环境线程调用 | 把线程判断留给每一个使用者，误用在运行期才暴露 |
| 使用 API 20 的上下文切换接口在任意线程创建上下文 | 最低 API 版本升到 20（第 2.1 节） |

**Implications:**
- Building blocks affected (→ Section 5): Runtime Support Library
- Quality goals supported (→ Section 1.2): `#reliable` 确定性与健壮性
- Constraints created (→ Section 2): 环境线程上的事件循环须持续运行
- Risks created (→ Section 11): RISK-01

---

## ADR-009: 不可映射的声明逐条降级并登记，不中止所在模块

**Status:** Proposed

**Date:** 2026-12-04

**Context:** 本机 SDK 中出现了 22 种类型节点语法；含类型参数的签名有 58 个；55 个 `.d.ets` 文件含 71 处 `struct` 声明。HLE 对不支持的类型输出 `JSValue/* FIXME */`，对带 `@systemapi` 标签的 API 以注释形式输出。

**Decision:** 没有确定 C++ 对应的类型映射为不透明类型 `ark::Value`，该声明照常生成，并在诊断与元数据清单中登记降级原因。`struct` 声明不生成，登记 `note` 级诊断。单个声明的降级不影响同一模块的其他声明。

**Consequences:**

Positive:
- 覆盖率不受少数复杂类型影响，全量输入总能产出可编译的代码（`#suitable`）。
- 每一处信息损失都有记录，可以逐条复查。

Negative:
- 降级后的接口失去类型约束，调用方拿到的是 `ark::Value`。
- 参数被降级后，在 ArkTS 中互不相同的重载可能在 C++ 侧变得相同（RISK-07）。

**Alternatives Considered:**

| Alternative | Why Rejected |
|-------------|-------------|
| 遇到不可映射的声明即中止该文件 | 全量输入中任何一个复杂类型都会让整个模块没有输出 |
| 对降级的声明不生成任何代码并静默跳过 | 使用者无法区分"API 不存在"与"未被生成" |

**Implications:**
- Building blocks affected (→ Section 5): Type Mapper、Code Generator、Report Generator
- Quality goals supported (→ Section 1.2): `#suitable` 覆盖与可编译；`#reliable` 确定性与健壮性
- Constraints created (→ Section 2): 无
- Risks created (→ Section 11): RISK-07

---

## ADR-010: 输出确定性

**Status:** Proposed

**Date:** 2026-12-04

**Context:** 生成物需要纳入使用者的版本管理。SDK 更新后重新生成时，差异应当只来自声明文件的变化。工具内部是并行的。

**Decision:** 输出内容只取决于输入内容与工具版本。规则见第 8.6 节：不输出时间戳、绝对路径与用户名；遍历顺序有明确约定；并行不影响内容。

**Consequences:**

Positive:
- 重新生成的差异可以直接审查。
- 可以用输出目录的哈希做回归测试（QS-03）。

Negative:
- 调试时不能从生成文件看出它是在哪台机器、什么时候生成的。
- 报告中的耗时字段不能进入生成物。

**Implications:**
- Building blocks affected (→ Section 5): Declaration Front-End、Code Generator、Report Generator
- Quality goals supported (→ Section 1.2): `#reliable` 确定性与健壮性
- Constraints created (→ Section 2): 生成文件不写入时间戳、绝对路径与用户名
- Risks created (→ Section 11): 无

---

## ADR-011: 命名规则：根命名空间、文件到命名空间、标识符映射

**Status:** Proposed

**Date:** 2026-12-04

**Context:** 749 个声明文件中有 330 个恰有一个可经导出到达的顶层命名空间，其中 308 个的命名空间名与文件名末段相同。文件分布在 `@ohos.*`、`@system.*`、`@internal` 等多个顶层路径下。与 C++ 关键字同名的标识符有 63 处。工具名称尚未确定（待决事项 D-06）。

**Decision:** 全部生成代码位于根命名空间 `ark` 内（可用选项指定）。文件路径映射为命名空间：`@ohos.net.connection.d.ts` 对应 `ark::ohos::net::connection`。单命名空间文件的成员直接位于文件命名空间。声明名称保持原样，只在与 C++ 关键字同名或含非法字符时转义。完整规则见第 8.5 节。

**Consequences:**

Positive:
- C++ 限定名与 ArkTS 的模块路径一一对应，可以从 `import` 语句直接推出生成代码的位置。
- 路径推导在本机 SDK 上没有重名。
- 名称保持原样，可以按 ArkTS 名称检索生成代码。

Negative:
- 限定名较长，如 `ark::ohos::data::preferences::getPreferences`。
- `ark::ohos::file::fs::TaskSignal` 这类命名空间之外的导出与命名空间成员处于同一 C++ 作用域，出现重名时需要按规则加后缀（本机 SDK 中为 0 处）。

**Alternatives Considered:**

| Alternative | Why Rejected |
|-------------|-------------|
| 不设根命名空间，以路径首段为顶层命名空间 | `system`、`application`、`bundle` 等名称直接占用全局命名空间 |
| 单命名空间文件的成员嵌套在声明名之下 | 308 个文件出现 `ark::ohos::data::preferences::preferences` 形式的重复 |

**Implications:**
- Building blocks affected (→ Section 5): Type Mapper、Code Generator
- Quality goals supported (→ Section 1.2): `#usable` 上手与定位
- Constraints created (→ Section 2): 无
- Risks created (→ Section 11): 无

---

## ADR-012: 模块加载策略：首次使用时在环境线程加载并缓存

**Status:** Proposed

**Date:** 2026-12-04

**Context:** 文档建议使用 `napi_load_module_with_info`（API 12）进行模块加载，并写明它支持的模块类型包含 `@ohos.*` 与 `@system.*`（`../knowledge/03-cpp-arkts-interop.md` 第 4 节）。`napi_load_module`（API 11）禁止在非主线程、模块 Init 函数与线程安全函数回调中按文件路径加载。一个使用到的模块可能只是全量生成物中的一小部分。

**Decision:** 模块对象在首次使用时加载，加载在环境线程执行，以 `napi_load_module_with_info` 为准，结果以强引用缓存，每个环境只加载一次。`napi_load_module` 只作为显式的后备，且只在满足其线程与调用时机限制的条件下使用。宿主可以调用 `ark::PreloadModule` 提前加载。

**Consequences:**

Positive:
- 没有用到的模块不产生加载开销。
- 每个模块每个环境只加载一次。

Negative:
- 首次调用的耗时包含模块加载。
- 模块加载是否成功取决于运行环境，工具无法在生成时验证（RISK-02）。
- 最低 API 版本为 12（RISK-09）。

**Alternatives Considered:**

| Alternative | Why Rejected |
|-------------|-------------|
| 在初始化时加载全部生成模块 | 全量生成物对应数百个模块，初始化耗时不可接受 |
| 以 `napi_load_module` 为准 | 线程与调用时机的限制更多；文档建议使用 `napi_load_module_with_info` |

**Implications:**
- Building blocks affected (→ Section 5): Runtime Support Library
- Quality goals supported (→ Section 1.2): `#reliable` 确定性与健壮性
- Constraints created (→ Section 2): 宿主须在初始化时给出 `bundleName/moduleName`
- Risks created (→ Section 11): RISK-02, RISK-09

---

## ADR-013: 同步接口的错误以 `ark::Expected<T>` 返回值表达

**Status:** Proposed

**Date:** 2026-12-04

**Context:** ArkTS 侧的同步接口以异常报告错误；本机 SDK 中带 `@throws` 的声明有 25,656 处。运行期另有与 API 无关的失败来源：模块加载失败、运行时环境失效、参数无法转换。生成接口的返回值形态一旦发布就难以变更。

**Decision:** 每个同步生成函数返回 `ark::Expected<T>`：要么是值，要么是 `ArkError`。库另提供 `ark::Unwrap`，在值为错误时抛出 `ark::ErrorException`，供偏好异常的调用方使用。

**Consequences:**

Positive:
- 调用方必须处理返回值，错误不会被忽略。
- 不在生成代码的接口签名中出现异常规范，使用者可以自行选择错误处理风格。

Negative:
- 不关心错误的调用方也要写出接收返回值的代码。
- `ark::Expected<void>` 对无返回值的函数略有噪音。

**Alternatives Considered:**

| Alternative | Why Rejected |
|-------------|-------------|
| 生成函数直接抛出 `ark::ErrorException` | 强制全部使用者启用异常；在关闭异常的工程中不可用 |
| 同时生成返回值版本与抛出版本两套函数 | 接口数量翻倍 |

**Implications:**
- Building blocks affected (→ Section 5): Code Generator、Runtime Support Library
- Quality goals supported (→ Section 1.2): `#reliable` 确定性与健壮性
- Constraints created (→ Section 2): 无
- Risks created (→ Section 11): 无
