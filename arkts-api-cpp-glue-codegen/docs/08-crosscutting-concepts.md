# 8. 横切概念

## 概述

对本系统最重要的横切概念分三类。第一类决定生成物是否正确：中间表示的领域模型是全部构建块之间的数据契约，类型映射规则与标识符映射规则决定 ArkTS 的类型和名称如何落到 C++。第二类决定生成物在设备上是否可靠：运行期线程与生命周期模型、错误处理。第三类约束工具自身的行为：输出确定性、安全、持久化、可观测性；测试策略对前两类概念逐条验证。本章的技术规则均为提案，与第 4 章的说明相同。

| 概念 | 小节 | 适用的构建块 |
|------|------|-------------|
| 中间表示领域模型 | 8.1 | Declaration Front-End、Corpus Linker、Type Mapper、Code Generator、Report Generator |
| 类型映射规则 | 8.2 | Type Mapper、Code Generator |
| 运行期线程与生命周期模型 | 8.3 | Runtime Support Library、Code Generator（生成的每个函数都按该模型调用运行时支撑库） |
| 错误处理与容错 | 8.4 | 全部构建块 |
| 标识符映射与文本安全 | 8.5 | Type Mapper、Code Generator |
| 输出确定性 | 8.6 | Declaration Front-End、Code Generator、Report Generator |
| 安全 | 8.7 | Command-Line Driver、Declaration Front-End、Runtime Support Library |
| 测试策略 | 8.8 | 全部构建块 |
| 持久化与数据访问 | 8.9 | Command-Line Driver、Corpus Linker、Report Generator |
| 可观测性 | 8.10 | Report Generator、Runtime Support Library |

---

## 8.1 中间表示领域模型

**Intention:** 中间表示是前端与后端之间唯一的数据交接物，也是测试基线的比对对象。它必须完整保留生成所需的事实，并且不含任何 C++ 概念，使后端可以被替换（ADR-001、ADR-003）。

![领域模型](diagrams/domain-model.svg)

源文件：[`diagrams/domain-model.puml`](diagrams/domain-model.puml)

### 关键实体

| Entity | Description | Used In (Building Blocks Section 5) |
|--------|-------------|--------------------------------------|
| IrFile | 一个声明文件的中间表示根对象：`irVersion`、`source`（相对路径）、`parserVersion`、`declarations`、`imports`、`exports`、`diagnostics` | Declaration Front-End、Corpus Linker |
| Declaration | 一条声明的公共部分：`id`、`kind`、`name`（ArkTS 标识符）、`arktsPath`（运行期从模块对象取到它的属性路径）、`loc`、`tags`、`doc` | Declaration Front-End、Corpus Linker、Type Mapper |
| Namespace | 命名空间声明，含嵌套的 Declaration。成员分两类：直接写在命名空间体内的声明；经命名空间体内的 `export { … }` 列表进入的文件顶层声明 | Declaration Front-End、Corpus Linker |
| Callable | 函数与方法签名的共同形态：`parameters`、`returnType`、`typeParameters`、`overloadIndex`、`isStatic`、`isConstructor`、`asyncStyle`（`promise`、`asyncCallback`、`callback`、`sync`） | Type Mapper、Code Generator |
| ObjectShape | 接口与类的共同形态：`extends`、成员（属性与 Callable）、构造函数、是否抽象 | Type Mapper、Code Generator |
| EnumDecl | 枚举：是否 `const`，成员的 `name`、`value`（数值或字符串）、`valueText`（初始化式的原文） | Type Mapper、Code Generator |
| TypeNode | 类型的结构化表示，以 `kind` 区分：`ref`（名称与类型实参）、`keyword`、`literal`、`union`、`intersection`、`array`、`tuple`、`function`、`typeLiteral`、`importType`、`indexedAccess`、`keyof`、`other`（保留语法种类名） | Declaration Front-End、Type Mapper |
| Tag | JSDoc 标签的名称与文本 | Declaration Front-End、Code Generator |
| SourceLocation | 文件相对路径，加 1 起始的行与列 | 全部（诊断一律引用它） |
| Diagnostic | `severity`（`error`、`warning`、`note`）、`code`、`message`、`loc` | Report Generator |
| Symbol | Corpus Linker 产出的符号：`declId`（所指的 Declaration）、`kind`、`arktsName`、`reachability`、所属 IrFile | Corpus Linker、Type Mapper |
| MappingPlan | Type Mapper 产出的映射计划：每条声明一个条目，含 C++ 名称、C++ 种类、C++ 类型、所属头文件、降级原因 | Type Mapper、Code Generator |

### 规则

- **声明标识：** `id` 由文件相对路径、ArkTS 属性路径与重载序号拼成，不依赖遍历顺序。示例：`@ohos.net.connection.d.ts#getDefaultNet[1]`。
- **两个名称相互独立：** `arktsPath` 是运行期逐级取属性的路径，Code Generator 把它写成生成代码中的字符串常量；C++ 限定名只出现在 MappingPlan 中（第 8.5 节）。
- **导入说明符的解析：** 相对说明符按导入文件所在目录解析；以 `@` 开头的模块名按搜索路径解析。搜索路径依次为用户给定的输入目录与 `--sdk-dir` 给出的目录。解析到输入目录之外的文件时，该文件按类型支撑文件处理（只取类型，不生成调用入口）。本机 SDK 中有 11 条相对导入指向 `api` 目录之外（`../knowledge/02-arkts-api-declarations.md` 第 4 节）。
- **导出形态完整保留：** 默认导出、模块具名导出、再导出、命名空间体内的 `export { … }` 列表都写入 `exports`，由 Corpus Linker 计算每条顶层声明的 `reachability`（第 8.2 节）。
- **不含 C++ 概念：** 中间表示里没有任何 C++ 名称、C++ 类型或文件名。
- **版本：** `irVersion` 在字段集合变化时递增；后端拒绝处理它不认识的主版本号。

---

## 8.2 类型映射规则

**Intention:** ArkTS 类型到 C++ 类型的对应只由类型本身的语法形态决定，与声明出现在哪个文件无关。凡是没有确定对应的类型一律落到同一个不透明类型 `ark::Value`，并登记诊断，使生成代码总能编译（ADR-009）。

### 生成物形态示意

以 `@ohos.net.connection.d.ts` 中的 4 个签名为例（类型 `NetHandle`、`NetSpecifier`、`NetConnection` 的定义从略）：

```ts
function getDefaultNet(): Promise<NetHandle>;
function getDefaultNet(callback: AsyncCallback<NetHandle>): void;
function hasDefaultNetSync(): boolean;
function createNetConnection(netSpecifier?: NetSpecifier, timeout?: number): NetConnection;
```

生成的 C++ 声明：

```cpp
namespace ark::ohos::net::connection {

class NetHandle : public ark::Object { /* 接口 NetHandle 的方法逐一生成 */ };

void getDefaultNet(ark::Callback<ark::Expected<NetHandle>> callback);
ark::Expected<bool> hasDefaultNetSync();
ark::Expected<NetConnection> createNetConnection(std::optional<NetSpecifier> netSpecifier = std::nullopt,
                                                 std::optional<double> timeout = std::nullopt);
}
```

### 基本类型

| ArkTS 类型 | C++ 类型 | 说明 |
|-----------|---------|------|
| `number` | `double` | |
| `string` | 入参 `std::string_view`；返回值 `std::string` | |
| `boolean` | `bool` | |
| `bigint` | `ark::BigInt` | |
| `void` | 不生成返回值 | |
| `null`、`undefined` 单独出现 | `std::monostate` | |
| `any`、`unknown`、`object`、`Function` | `ark::Value` | 登记为降级 |

### 复合类型

| ArkTS 类型 | C++ 类型 | 说明 |
|-----------|---------|------|
| `T[]`、`Array<T>` | 入参 `const std::vector<T>&`；返回值 `std::vector<T>` | |
| 元组 `[A, B]` | `std::tuple<A, B>` | |
| `Record<K, V>` | `std::unordered_map<K, V>` | |
| `ArrayBuffer`、`SharedArrayBuffer`、类型化数组、`DataView` | 入参只读视图 `ark::ArrayBufferView`；返回值副本 `ark::ArrayBuffer` | 不持有 ArkTS 内存 |
| 函数类型、`Callback<T>` | `ark::Callback<T…>` | 可由任意 C++ 可调用对象构造 |
| `ErrorCallback` | `ark::Callback<ark::Expected<void>>` | |
| `AsyncCallback<T>`（参数） | 末位参数 `ark::Callback<ark::Expected<T>>` | 首参是否为空决定成功或失败 |
| `Promise<T>`（返回类型） | 末位增加 `ark::Callback<ark::Expected<T>>`，不生成返回值 | 见"函数签名" |
| `T \| null`、`T \| undefined`、可选属性 | `std::optional<T>` | |
| 单个字符串字面量类型；成员全为字符串字面量的联合 | `std::string_view` | 允许的取值写入注释与元数据清单（DEBT-02） |
| 其他联合 | 成员映射到互不相同的 C++ 类型时为 `std::variant<…>`；否则 `ark::Value` | |
| 交叉类型 | `ark::Value` | 本机 SDK 中有 2 处 |
| `keyof T`、索引访问、`typeof x` | `ark::Value` | 登记为降级 |
| `import("…").X` | Corpus Linker 解析到的目标声明的映射结果；解析不到时为 `ark::Value` | |
| `Date`、`Map`、`Set` 等内置对象类型 | `ark::Value` | 可作为后续扩展点 |
| 类型参数 `T` 及其出现位置 | `ark::Value` | DEBT-01 |

### 枚举

| 枚举形态 | C++ 表示 |
|---------|---------|
| 成员值全部为整数且在 32 位有符号范围内 | `enum class Name : int32_t` |
| 成员值全部为整数，且有超出 32 位范围的 | `enum class Name : int64_t`（本机 SDK 中 21 个成员超出 32 位） |
| 含非整数成员值 | 不生成枚举，生成只含 `static constexpr double` 常量的结构体（本机 SDK 中 2 个成员） |
| 成员值全部为字符串 | `enum class Name`，另生成 `ToString(Name)` 与 `TryParse(std::string_view, Name&)` |
| 成员无初始化式 | 取前一个成员的值加 1，首个成员取 0；前一个成员的值未知时该成员不生成并登记 |

### 接口与类

判定只依据声明的成员构成（ADR-006）。本机 SDK 的 2,164 个接口中，只含属性签名的 1,770 个，含方法签名的 361 个（`../knowledge/02-arkts-api-declarations.md` 第 11.5 节）。

| 声明形态 | C++ 表示 | 说明 |
|---------|---------|------|
| 只含属性签名的接口；类型字面量 | 数据结构体 `struct` | 成员可以是基本类型、枚举、字符串、嵌套结构体、`std::optional`、`std::vector`、`ark::Callback`。任一成员不可映射时，整个接口降级为 `ark::Value` |
| 带 `extends` 的数据结构体 | 父接口的属性并入本结构体 | 不生成 C++ 继承 |
| 含方法签名、调用签名、构造签名或索引签名的接口；全部类 | 对象句柄包装类，基类为 `ark::Object` | 声明的方法生成为成员函数，按方法名调用 ArkTS 对象；不使用虚函数 |
| 单一 `extends` | C++ 公有继承 | 仅用于类型衔接 |
| 多个 `extends` | 第一个父接口公有继承，其余生成到父类型的转换运算符 | 本机 SDK 中 4 个接口 |
| 类的构造函数可经导出到达 | 静态成员函数 `Create(…)` | 经 Node-API 新建实例 |
| 类型别名 | `using`，指向被别名类型的映射结果 | |
| `struct`（ArkUI 组件声明） | 不生成，登记 `note` 级诊断 | 本机 SDK 中 55 个 `.d.ets` 文件含 71 处；其成员类型照常映射 |

### 函数签名

- **同步函数：** 返回 `ark::Expected<T>`；原返回类型为 `void` 时为 `ark::Expected<void>`（ADR-013）。
- **异步函数：** `Promise<T>` 与 `AsyncCallback<T>` 两种形态收敛到同一个 C++ 签名，即末位参数为回调（ADR-005）。实现在两种形态都存在时调用 `Promise` 形态。
- **回调恰好触发一次：** 每次调用都触发一次回调，发起阶段的失败（模块加载失败、参数检查抛出的 401）也经回调交付。唯一例外是回调触发前运行时环境已被销毁。
- **可选参数：** 映射为 `std::optional<T>`。仅当该名字只对应一个 C++ 签名时，尾部可选参数带 `= std::nullopt`。
- **剩余参数：** `const std::vector<T>&`。
- **`this` 参数：** 不生成。
- **字面量参数的重载组：** 同名函数的某个参数在重载之间取不同的字符串字面量时（如 `on(type: 'netAvailable', …)` 与 `on(type: 'netLost', …)`），每个重载生成一个独立函数，名称为 `<原名>_<字面量>`。字面量不生成对应的 C++ 参数。

### 重载

| 情形 | 处理 |
|------|------|
| 同名的 `Promise<T>` 版与 `AsyncCallback<T>` 版 | 只生成一个 C++ 函数（本机 SDK 中 1,358 个名字） |
| 映射后参数列表互不相同 | 全部保留，构成 C++ 重载 |
| 映射后参数列表相同 | 保留源顺序靠前者，其余不生成并登记 `warning`（参数类型列表在 ArkTS 中就相同的重载组有 6 组） |

### 导出可达性

Corpus Linker 依据 IrFile 的 `exports` 为每条顶层声明计算 `reachability`，四个取值的处理如下（ADR-004）：

| 取值 | 含义 | 处理 |
|------|------|------|
| `default` | 默认导出 | 生成调用入口 |
| `named` | 模块具名导出 | 生成调用入口 |
| `namespaceMember` | 经命名空间体内的 `export { … }` 进入命名空间 | 作为该命名空间的成员生成调用入口 |
| `private` | 未被任何导出引用 | 不生成调用入口；被可达声明引用时按类型映射规则生成类型并在元数据清单中标注；未被引用时不生成，登记 `note` |

本机 SDK 中 `private` 的顶层声明有 115 个（`../knowledge/02-arkts-api-declarations.md` 第 11.3 节）。

---

## 8.3 运行期线程与生命周期模型

**Intention:** Node-API 的调用、ArkTS 对象的引用都与创建它们的线程绑定，模块加载接口另有线程与调用时机的限制（第 2.1 节）。运行时支撑库把这些限制封装在一处，对生成代码呈现为"任何线程都可以调用"的接口（ADR-008）。

### 线程规则

| 规则 | 内容 | 依据 |
|------|------|------|
| R-1 | 全部 Node-API 调用只在环境线程执行 | `../knowledge/03-cpp-arkts-interop.md` 第 10 节（`napi_value` 的生命周期与垃圾回收） |
| R-2 | `ark::Initialize` 必须在环境线程调用。它记录环境线程、创建向环境线程投递任务用的线程安全函数、登记环境清理回调 | `../knowledge/03-cpp-arkts-interop.md` 第 7 节 |
| R-3 | 调用方在环境线程时直接执行；否则经 Env & Dispatcher 投递到环境线程 | `../knowledge/03-cpp-arkts-interop.md` 第 7 节（线程安全函数） |
| R-4 | 同步调用在投递后等待结果，可设置超时；超时返回错误而不取消任务 | ADR-008 |
| R-5 | 回调在环境线程触发，C++ 回调不得阻塞等待需要环境线程的任务 | RISK-01 |
| R-6 | 每个任务恰好打开一个句柄作用域，并在返回前关闭；任务内部不再嵌套打开 | `../knowledge/03-cpp-arkts-interop.md` 第 10 节（作用域只支持单层嵌套） |
| R-7 | 跨任务存活的 ArkTS 对象一律以 `napi_ref` 强引用持有，不保存 `napi_value` | `../knowledge/03-cpp-arkts-interop.md` 第 10 节 |
| R-8 | 引用的创建与删除都在环境线程。非环境线程上的对象析构把引用放入待释放队列，由环境线程在下一个任务开始时删除 | `../knowledge/03-cpp-arkts-interop.md` 第 10 节（强引用须手动管理引用计数与释放） |
| R-9 | 库代码在进入 C 回调的边界处捕获全部异常并转为 `ArkError`，不让异常穿过 C 调用栈 | ADR-008 |

### 模块加载

- 模块对象在首次使用时加载，加载在环境线程执行，结果以强引用缓存（ADR-012）。
- 加载接口以 `napi_load_module_with_info` 为准（API 12），模块名是生成代码中的字符串常量，`module_info` 由宿主在 `ark::Initialize` 时以 `bundleName/moduleName` 的形式给出。
- `napi_load_module`（API 11）只作为显式的后备：文档写明它禁止在非主线程、模块 Init 函数与线程安全函数回调中按文件路径加载（`../knowledge/03-cpp-arkts-interop.md` 第 4 节）。因此它只在宿主声明环境线程为主线程、且加载不发生在投递任务之内时使用；其余情况加载失败直接以 `ArkError` 返回。
- 宿主可以在自己选择的时机调用 `ark::PreloadModule(模块名)` 提前加载，用于避开首次调用时的加载开销。

### 运行时环境的来源

| 来源 | 适用情况 | 事件循环 |
|------|---------|---------|
| 宿主注入 `napi_env` | 宿主是带 ArkTS 侧的应用 | 由宿主保证环境线程上的事件循环持续运行 |
| Standalone Runtime | 进程内没有 ArkTS 侧 | 在专用线程上调用 `napi_create_ark_runtime`（API 12）创建环境，并以 `napi_event_mode_default` 运行事件循环；每进程最多 64 个环境（第 2.1 节） |

### 需要应用上下文的 API

部分 API 的首参是 ArkTS 的 `Context`。运行时支撑库不提供获取应用上下文的办法；宿主应用从 ArkTS 侧取得该对象，经 `ark::Object` 交给 C++ 侧后作为参数传入（DEBT-03）。元数据清单为每个需要 `Context` 的函数加标记。

### 对象生命周期

- 对象句柄包装类只可移动，不可复制；析构时按 R-8 释放引用。
- 环境销毁时，环境清理回调把 Env 标记为失效：之后的所有调用返回环境失效错误；未完成的回调被丢弃并记录日志；待释放队列中的引用随环境一并释放。

---

## 8.4 错误处理与容错

**Intention:** 工具一侧对输入中的问题"继续并报告"，不让单个文件的问题中断整体；运行时一侧把 ArkTS 侧的异常统一转为带错误码的 C++ 错误对象。

### 工具：诊断与退出码

| 严重级别 | 含义 | 示例 |
|---------|------|------|
| `error` | 该文件整体无法处理，或输入无法读取 | 编码非法；语法诊断超过阈值 |
| `warning` | 输出可用，但与声明不完全等价 | 重载被折叠；类型降级；数据结构体成员被降级 |
| `note` | 说明性信息 | 命名空间之外另有导出；`struct` 声明不生成；`private` 声明未被引用 |

诊断代码按产生阶段分段：`FE-` 前端解析，`LNK-` 链接，`MAP-` 映射，`GEN-` 生成。每条诊断都带 SourceLocation。

| 退出码 | 条件 | 优先级 |
|-------|------|-------|
| 1 | 用法错误，生成不开始 | 最高 |
| 2 | 存在整文件无法读取或整体无法解析的输入文件；其余文件照常处理 | 次之 |
| 3 | 严格模式下存在任何 `warning` 或 `note` | 再次 |
| 0 | 其余情况 | 最低 |

### 运行时：错误对象

- `ArkError` 含 `code`（`int32_t`）与 `message`（`std::string`）。ArkTS 抛出的 `BusinessError` 取其 `code` 与 `message`；其他抛出值把 `code` 记为 `-1`，`message` 为值的字符串形式。
- 库自身的错误使用负数错误码：`-2` 模块加载失败，`-3` 运行时环境未初始化或已失效，`-4` 同步等待超时，`-5` 参数或返回值无法转换，`-6` 当前 API 版本不支持该接口。
- 同步函数以 `ark::Expected<T>` 返回错误；需要异常的调用方使用 `ark::Unwrap`，它在该值为错误时抛出 `ark::ErrorException`（ADR-013）。
- 异步函数的错误一律经回调交付（第 8.2 节）。
- C++ 回调抛出的异常在回调边界处被捕获并记录日志，不向 ArkTS 侧传播。

### 容错

- 单个文件、单个模块的失败只影响该文件、该模块（第 6.1、6.2 节）。
- 工具不做重试：输入是本地文件，失败原因是确定性的。
- 运行时对模块加载失败不做自动重试；再次调用时重新尝试加载。

---

## 8.5 标识符映射与文本安全

**Intention:** 生成物中的每个名称都能对应回声明文件中的原名，同时保证生成物是合法的 C++。从声明文件进入生成物的一切文本都经过转义。

### 名称规则（ADR-011）

| 对象 | 规则 | 示例 |
|------|------|------|
| 根命名空间 | 固定为 `ark`，可用 `--root-namespace` 指定 | `ark` |
| 文件到命名空间 | `@a.b.c.d.ts` 对应 `ark::a::b::c`；其他文件对应 `ark::<相对目录>::<文件名>`；各段去掉前导 `@` | `@ohos.net.connection.d.ts` → `ark::ohos::net::connection`；`application/Context.d.ts` → `ark::application` |
| 文件到头文件 | 路径与命名空间一致 | `ark/ohos/net/connection.h` |
| 单命名空间文件 | 文件恰有一个可经导出到达的顶层命名空间时，该命名空间的成员直接位于文件命名空间 | `@ohos.data.preferences.d.ts` 的 `preferences.getPreferences` → `ark::ohos::data::preferences::getPreferences` |
| 嵌套命名空间 | 嵌套在外层命名空间内 | `@ohos.bluetooth.d.ts` 的 `bluetooth.BLE` → `ark::ohos::bluetooth::BLE` |
| 声明名称 | 大小写与拼写保持不变，不转换为下划线风格 | `hasDefaultNetSync` → `hasDefaultNetSync` |
| 与 C++ 关键字同名 | 追加 `_` | `register` → `register_` |
| 含非法字符 | 每个非法字符替换为 `_u` 加 4 位十六进制码元 | `$items` → `_u0024items` |
| 映射后重名 | 同一作用域内两个名称映射后相同时，保留源顺序靠前者，其余追加 `_2`、`_3` … 并登记 `warning` | |

依据：本机 SDK 中与 C++ 关键字同名的标识符有 63 处（`delete` 30、`and` 6、`or` 6、`register` 5、`this` 5、`template` 4、`default` 3、`namespace` 2、`switch` 1、`union` 1）；含 `$` 或 `#` 的 83 处都在含 `struct` 的 `.d.ets` 文件中；映射后在同一作用域内重名的为 0 处；由文件路径推导的输出路径没有重名（`../knowledge/02-arkts-api-declarations.md` 第 9、11 节）。

### 文本安全

| 来源 | 风险 | 处理（Text Sanitizer） |
|------|------|----------------------|
| JSDoc 注释 | 含 `*/`；行尾的反斜杠使下一行并入注释；控制字符 | 只输出 `//` 行注释；删除行尾反斜杠与控制字符；按换行逐行输出 |
| 字符串字面量（模块名、方法名、枚举值） | 引号、反斜杠、非 ASCII 字符、控制字符 | 输出为纯 ASCII：`\\`、`\"` 转义；控制字符用八进制转义；非 ASCII 字节用八进制转义 |
| 生成文件头 | 无 | 固定注释：工具名、模块名、来源文件相对路径；不含时间戳、绝对路径、用户名 |

---

## 8.6 输出确定性

**Intention:** 相同的输入与工具版本必须产生逐字节相同的输出，使生成物可以纳入版本管理并做差异审查（ADR-010）。

- 输出中不出现时间戳、绝对路径、用户名、主机名与环境变量的值。
- 声明在各自命名空间内保持源顺序；重载保持源顺序；跨文件的列表（包含指令、依赖图、元数据清单条目、符号表遍历）按名称的码位顺序排序。
- 数值一律以十进制整数输出；文件为 UTF-8 编码、LF 换行、不带 BOM。
- 并行只影响速度，不影响内容：每个输出文件由一个任务完整写出；共享文件只由一个任务写出。
- 构建描述文件中的路径一律相对于输出目录。
- 报告中的耗时字段是唯一随运行而变的内容，不属于生成物。

---

## 8.7 安全

### Authentication

不适用：工具在本地运行，没有用户账户；运行时支撑库不涉及身份。

### Authorisation

工具只读写用户在命令行指定的目录：输入目录只读，输出目录可写。输出路径由模块名推导，推导结果落在输出目录之外时拒绝写出。

### Data Protection

- **静态数据：** 工具不保存任何密钥或凭据。签名文件中出现的 `@permission` 标签只是文本，原样进入元数据清单。
- **传输：** 工具运行时不访问网络；只有安装 npm 包时经包仓库获取。
- **输入的信任级别：** 声明文件按不可信文本处理。前端只用 TypeScript 编译器解析它，不执行其中任何代码；枚举成员的常量值由编译器的常量求值得到（ADR-002）。
- **运行时：** 运行时支撑库不调用 `eval`；加载的模块名是生成代码中的常量，不取自运行期输入。
- **依赖：** npm 包锁定 `typescript` 的确切版本；后端只依赖 C++14 标准库。

权限申请不在本系统范围内：调用需要权限的 API 时，宿主应用仍须在自己的配置文件中声明权限。

---

## 8.8 测试策略

| Test Type | Scope | Tooling | Coverage Target | Ownership |
|-----------|-------|---------|-----------------|-----------|
| 单元 | 每条类型映射规则、每条名称规则；每个声明的中间表示 | 前端与后端各自的测试框架；基线文件逐字节比对 | 每条规则至少一个正例与一个反例 | 工具维护者 |
| 集成 | 前端到后端的完整流水线 | 同上；对中间表示、映射计划、生成代码三类产物做基线比对 | 固定的测试语料 | 工具维护者 |
| 编译 | 生成代码在 NDK 下可编译 | NDK clang；`-Wall -Wextra` | 测试语料上通过率 100%、零警告（QS-02） | 工具维护者 |
| 运行时单元 | 运行时支撑库的调度、转换、错误映射 | 以 C 实现的 Node-API 替身（不需要设备） | 每条线程规则至少一个用例 | 工具维护者 |
| 端到端 | 设备上经生成接口调用 ArkTS API | 含原生模块的测试应用；覆盖同步、异步、事件订阅三类调用 | 每类至少 10 个 API | 工具维护者 |
| 确定性 | 两次运行的输出 | 对输出目录做 SHA-256 比对（QS-03） | 全量输入 | 工具维护者 |
| 负向 | 非法输入不使工具崩溃 | 截断、乱码、注释注入样本、关键字同名、循环引用 | 退出码只取 0 至 3（QS-04、QS-05） | 工具维护者 |
| 性能 | 全量与增量生成耗时 | 参考机器上的计时（QS-06、QS-07） | 每个版本一次 | 工具维护者 |

测试语料分三层：为每条规则手工编写的最小声明；从本机 SDK 中选取的不少于 30 个模块；SDK 的 `openharmony/ets/api` 全量目录。覆盖率的基线取自 `../evidence/dts-census.json` 与 `../evidence/export-census.json`。

---

## 8.9 持久化与数据访问

- **模式：** 全部持久化都是输出目录下的普通文件，没有数据库。

| 文件 | 内容 | 写入者 | 读取者 |
|------|------|--------|--------|
| `.arkglue/ir/<相对路径>.ir.json` | 每个声明文件的中间表示 | Declaration Front-End | Corpus Linker |
| `.arkglue/mapping-plan.json` | 映射计划（可按选项导出） | Type Mapper | 人工审查、测试比对 |
| `manifest/<模块>.json` | 每个模块的元数据清单：符号、`since`、`permission`、`syscap`、`deprecated`、`useinstead`、降级条目 | Code Generator | 使用者、宿主应用 |
| `report.json` | 诊断与度量 | Report Generator | 使用者、持续集成 |
| `ark/**/*.h`、`ark/**/*.cpp`、`CMakeLists.txt`、`BUILD.gn` | 生成物 | Code Generator | 宿主应用的构建 |
| `runtime/` | 运行时支撑库的源码，从 npm 包原样复制，内容不随输入变化 | Code Generator（Build Emitter） | 宿主应用的构建 |

- **增量：** 中间表示文件以输入文件内容的 SHA-256 为键缓存；内容未变的文件不重新解析。后端对每个输出文件先在内存中生成，与已有文件内容相同则不写。
- **数据归属：** 每类文件只有一个写入者。输出目录中不被本工具写出的文件一律不动。
- **版本：** 中间表示带 `irVersion`，元数据清单与报告带 `formatVersion`；格式变化时递增，旧版本的文件不兼容。

---

## 8.10 可观测性

- **日志（工具）：** 控制台摘要列出各阶段耗时、每个严重级别的诊断数、降级最多的 10 个文件。`--verbose` 输出逐文件的诊断；`--log-file` 把完整日志写入文件。
- **度量（工具）：** `report.json` 记录输入文件数与字节数、各阶段耗时与并行度、每个文件的声明数与生成、降级、跳过计数、输出文件清单。
- **日志（运行时）：** 运行时支撑库不直接打印。`ark::SetLogHandler` 登记一个接收（级别，文本）的函数；默认的处理函数把内容写到标准错误，宿主可以接到自己的日志系统。
- **追踪与告警：** 不适用。工具是短命的命令行程序；运行时支撑库没有外部依赖可监视。
