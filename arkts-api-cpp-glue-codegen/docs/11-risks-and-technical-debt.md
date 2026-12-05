# 11. 风险与技术债

## 概述

本章跟踪 10 个风险与 3 项技术债，没有 Critical 级别的事项：High 4 个，Medium 4 个，Low 2 个。其中 4 个风险（RISK-01、RISK-02、RISK-06、RISK-10）与运行期的线程、引用和模块加载有关，只能在设备上用端到端测试确认；第 10.3 节的全部 10 个场景都未度量，对应的复核点列在 11.4。风险与架构决策的对应见各风险的 Traces to 行。

---

## 11.1 风险与债务汇总矩阵

| ID | Title | Type | Probability | Impact | Priority | Status |
|----|-------|------|------------|--------|---------|--------|
| RISK-01 | 非环境线程的同步等待与环境线程互相等待 | Architecture | Medium | High | High | Open |
| RISK-02 | 系统模块在部分运行环境下加载失败 | Integration | Medium | High | High | Open |
| RISK-03 | SDK 语法与标签演进使覆盖率下降 | Dependency | High | Medium | High | Open |
| RISK-06 | 对象句柄的强引用使 ArkTS 对象无法回收 | Architecture | Medium | High | High | Open |
| RISK-04 | 前端对 TypeScript 编译器版本的依赖 | Dependency | Medium | Medium | Medium | Open |
| RISK-05 | 数据结构体之间的循环包含 | Architecture | Medium | Medium | Medium | Open |
| RISK-07 | 重载映射后在 C++ 侧变得相同 | Architecture | Medium | Medium | Medium | Open |
| RISK-09 | Node-API 扩展接口的最低 API 版本 | Dependency | High | Low | Medium | Open |
| RISK-08 | 全量生成物的编译时间与体积 | Architecture | Medium | Low | Low | Open |
| RISK-10 | 带默认导出的模块中，具名导出的运行期可达性未在已采集文档中确立 | Integration | Medium | Low | Low | Open |
| DEBT-01 | 类型参数所在的位置降级为 `ark::Value` | Deliberate | — | Medium | Medium | Open |
| DEBT-02 | 字符串字面量联合类型映射为 `std::string_view` | Deliberate | — | Low | Low | Open |
| DEBT-03 | 需要应用上下文的 API 依赖宿主注入 `Context` | Deliberate | — | Medium | Medium | Open |

---

## 11.2 Technical Risks

### RISK-01: 非环境线程的同步等待与环境线程互相等待

| Attribute | Value |
|-----------|-------|
| **Type** | Architecture |
| **Description** | 调用方在非环境线程上同步等待结果时，若它持有一把锁，而环境线程上正在执行的任务（包括回调）需要这把锁，双方互相等待，形成死锁。另一种表现是 C++ 回调在环境线程上阻塞，使该环境上后续的全部调用被推迟。 |
| **Probability** | Medium |
| **Impact** | High |
| **Priority** | High |
| **Mitigation** | 调用方在环境线程时直接执行，不投递；同步等待可以设置超时；使用说明写明回调中不得阻塞；同步等待超过 1 秒时输出一条运行期日志；端到端测试覆盖多线程并发调用与回调内发起调用的场景 |
| **Status** | Open |

**Context:** 线程模型把全部 Node-API 调用收敛到环境线程（ADR-008），异步接口统一为回调（ADR-005）。锁的持有关系在宿主应用中，库无法检测。

**Traces to:** ADR-005、ADR-008；第 2.1 节

---

### RISK-02: 系统模块在部分运行环境下加载失败

| Attribute | Value |
|-----------|-------|
| **Type** | Integration |
| **Description** | 按模块名加载系统模块的结果取决于运行环境。文档写明：未找到文件或 `build-profile.json5` 配置错误时返回 `napi_generic_failure`；系统侧非预期行为导致模块无法加载时抛出 cppcrash（`../knowledge/03-cpp-arkts-interop.md` 第 4 节）。加载还需要宿主给出 `bundleName/moduleName`。 |
| **Probability** | Medium |
| **Impact** | High |
| **Priority** | High |
| **Mitigation** | 模块在首次使用时才加载，失败只影响用到该模块的调用；加载失败以错误码 `-2` 返回；宿主可以用 `ark::PreloadModule` 在启动阶段集中加载并及早发现失败；元数据清单记录每个模块的加载名；`--module` 选项可以只生成目标设备上确实可用的模块；cppcrash 无法由库捕获，写进使用说明 |
| **Status** | Open |

**Context:** 模块加载策略见 ADR-012。生成工具无法在生成时验证目标设备上的模块可用性。

**Traces to:** ADR-012；IF-06

---

### RISK-03: SDK 语法与标签演进使覆盖率下降

| Attribute | Value |
|-----------|-------|
| **Type** | Dependency |
| **Description** | 新版本 SDK 引入新的声明语法、新的 JSDoc 标签或新的 `@since` 写法时，解析覆盖率或元数据完整性下降。本机 SDK 已有 22 种类型节点语法，`.d.ets` 含 ArkTS 特有语法，其中 `@ohos.annotation.d.ets` 有 6 处语法被解析器拒绝。 |
| **Probability** | High |
| **Impact** | Medium |
| **Priority** | High |
| **Mitigation** | 前端使用 SDK 自带的编译器，随 SDK 一起更新（ADR-002）；不可映射的声明逐条降级（ADR-009）；覆盖率以 `evidence/dts-census.json` 与 `evidence/export-census.json` 为基线，普查脚本可以在新 SDK 上重跑；报告按文件给出解析、降级、跳过的计数，持续集成中比较相邻两个 SDK 版本的报告 |
| **Status** | Open |

**Context:** 输入文件的形态由 SDK 决定，本系统只能适配（第 2.1 节）。

**Traces to:** ADR-002、ADR-009；QS-01、QS-02、QS-04

---

### RISK-06: 对象句柄的强引用使 ArkTS 对象无法回收

| Attribute | Value |
|-----------|-------|
| **Type** | Architecture |
| **Description** | 对象句柄包装类以 `napi_ref` 强引用持有 ArkTS 对象。强引用阻止垃圾回收（`../knowledge/03-cpp-arkts-interop.md` 第 10 节）。包装类被长期保存或忘记释放时，对应的 ArkTS 对象与其占用的内存一直存活。 |
| **Probability** | Medium |
| **Impact** | High |
| **Priority** | High |
| **Mitigation** | 包装类只可移动，析构即释放引用；引用的释放经待释放队列在环境线程执行；调试构建提供查询存活引用数量的接口；使用说明写明包装类的生命周期规则；端到端测试覆盖反复创建与释放对象后的引用计数 |
| **Status** | Open |

**Context:** 对象接口的表示见 ADR-006。

**Traces to:** ADR-006、ADR-008

---

### RISK-04: 前端对 TypeScript 编译器版本的依赖

| Attribute | Value |
|-----------|-------|
| **Type** | Dependency |
| **Description** | 解析器行为随 TypeScript 版本变化：语法接受范围、诊断文本、枚举常量求值都可能不同。`.d.ets` 的解析依赖 SDK 分支对编译器的扩展（`ScriptKind.ETS`），该扩展不在 TypeScript 的公开发行版中。 |
| **Probability** | Medium |
| **Impact** | Medium |
| **Priority** | Medium |
| **Mitigation** | npm 包锁定 `typescript` 的确切版本，编译器模块的路径可以用选项指定；中间表示写入 `parserVersion`；中间表示的基线比对可以在升级编译器时定位受影响的声明 |
| **Status** | Open |

**Context:** 前端的解析器选择见 ADR-002。

**Traces to:** ADR-002；QS-04、QS-09

---

### RISK-05: 数据结构体之间的循环包含

| Attribute | Value |
|-----------|-------|
| **Type** | Architecture |
| **Description** | 两个只含属性的接口互相包含（可以直接包含，也可以经由第三个接口或另一个模块间接包含）时，按值复制的结构体在 C++ 中需要对方是完整类型，无法编译。本机 SDK 中接口之间的嵌套引用很普遍，是否存在环尚未逐项核对。 |
| **Probability** | Medium |
| **Impact** | Medium |
| **Priority** | Medium |
| **Mitigation** | Corpus Linker 在依赖图上检测环；检测到环时，把环中源顺序最后的一条包含关系降级为 `ark::Value` 并登记 `warning`；测试语料中加入循环包含的样本 |
| **Status** | Open |

**Context:** 数据结构体的判定见 ADR-006；依赖图由 Corpus Linker 提供（ADR-004）。

**Traces to:** ADR-004、ADR-006；QS-02

---

### RISK-07: 重载映射后在 C++ 侧变得相同

| Attribute | Value |
|-----------|-------|
| **Type** | Architecture |
| **Description** | ArkTS 中参数类型不同的两个重载，映射后参数列表可能相同：两个类型都降级为 `ark::Value`，或者参数只是字符串字面量不同。后者只按字面量拆分函数名的规则处理；前者保留源顺序靠前的重载，其余不可调用。参数类型列表完全相同的重载组在本机 SDK 中有 6 组。 |
| **Probability** | Medium |
| **Impact** | Medium |
| **Priority** | Medium |
| **Mitigation** | 被折叠的重载逐条登记 `warning`，附原签名；映射计划可以导出审查；字面量参数的重载组按字面量生成独立函数（第 8.2 节） |
| **Status** | Open |

**Context:** 降级策略见 ADR-009；类型映射规则见第 8.2 节。

**Traces to:** ADR-009；QS-02

---

### RISK-09: Node-API 扩展接口的最低 API 版本

| Attribute | Value |
|-----------|-------|
| **Type** | Dependency |
| **Description** | 生成物用到的扩展接口中，`napi_load_module_with_info`、`napi_create_ark_runtime`、`napi_run_event_loop` 自 API 12 起提供。系统版本低于 12 的设备上，生成物无法加载模块。 |
| **Probability** | High |
| **Impact** | Low |
| **Priority** | Medium |
| **Mitigation** | 版本要求集中在运行时支撑库内，生成代码不直接调用扩展接口；Build Emitter 在构建描述中写入最低版本；使用说明写明该要求 |
| **Status** | Open |

**Context:** 约束见第 2.1 节；模块加载策略见 ADR-012。

**Traces to:** ADR-007、ADR-012；QS-08

---

### RISK-08: 全量生成物的编译时间与体积

| Attribute | Value |
|-----------|-------|
| **Type** | Architecture |
| **Description** | 对全量目录生成的代码包含数百个编译单元，而宿主应用通常只用到其中少数模块。全部编译会拖慢宿主应用的构建。 |
| **Probability** | Medium |
| **Impact** | Low |
| **Priority** | Low |
| **Mitigation** | `--module` 选项只生成指定的模块；每个声明文件是一个编译单元，头文件只包含它依赖的声明；构建描述以模块为目标粒度；原型阶段实测全量编译时间 |
| **Status** | Open |

**Context:** 全量目录是首期输入的量级参照（第 3.1 节、第 6.1 节）。

**Traces to:** ADR-001；QS-06、QS-07

---

### RISK-10: 带默认导出的模块中，具名导出的运行期可达性未在已采集文档中确立

| Attribute | Value |
|-----------|-------|
| **Type** | Integration |
| **Description** | 头文件注释写明 `napi_load_module_with_info` 默认返回模块的默认导出对象（`../knowledge/03-cpp-arkts-interop.md` 第 3 节）。模块同时有默认导出与具名导出时，具名导出的运行期值如何取得，已采集的文档没有说明。本机 SDK 中这种情况只涉及 4 个类：`SimpleAnimatorOptions`、`TaskSignal`、`AtomicFile`、`LevelOrder`；`hms-api` 中 1 个类。 |
| **Probability** | Medium |
| **Impact** | Low |
| **Priority** | Low |
| **Mitigation** | 中间表示保留每条声明的到达方式（ADR-004），元数据清单记录它，查找方式可以在运行时支撑库内调整；原型阶段在设备上验证；无法取得时这 5 个类不生成调用入口并登记诊断 |
| **Status** | Open |

**Context:** 导出形态的统计见 `../knowledge/02-arkts-api-declarations.md` 第 11.3 节。

**Traces to:** ADR-004、ADR-012

---

## 11.3 Technical Debt

### DEBT-01: 类型参数所在的位置降级为 `ark::Value`

| Attribute | Value |
|-----------|-------|
| **Type** | Deliberate |
| **Affected component** | Type Mapper |
| **Priority** | Medium |
| **Status** | Open |

**Description:** 带类型参数的声明，其类型参数出现的全部位置映射为 `ark::Value`。本机 SDK 中带类型参数的签名有 58 个，带类型参数的接口 23 个、类 32 个、类型别名 12 个。

**Why it exists:** C++ 模板无法在运行期与 ArkTS 的类型实参对应；映射为 `ark::Value` 可以让这些声明进入生成物并保持可编译（ADR-009）。

**Impact if unaddressed:** 这些接口在 C++ 侧没有静态类型约束，调用方需要自行转换。

**Remediation:** 为类型参数引入 C++ 模板包装，在调用点由调用方给出目标类型；需要先在测试语料上验证类型实参在运行期的形态。

---

### DEBT-02: 字符串字面量联合类型映射为 `std::string_view`

| Attribute | Value |
|-----------|-------|
| **Type** | Deliberate |
| **Affected component** | Type Mapper |
| **Priority** | Low |
| **Status** | Open |

**Description:** 成员全为字符串字面量的联合类型映射为 `std::string_view`，允许的取值只写在注释与元数据清单中。作为参数的这类联合在本机 SDK 中有 21 个签名。

**Why it exists:** 取值清单可能很大，逐一生成枚举会让接口体积膨胀；字符串字面量在 ArkTS 侧也只是字符串。

**Impact if unaddressed:** 传入未列出的取值时，错误由 ArkTS 侧在运行期以 401 报告，C++ 侧没有编译期检查。

**Remediation:** 为成员数不超过阈值的联合生成枚举类与转换函数。

---

### DEBT-03: 需要应用上下文的 API 依赖宿主注入 `Context`

| Attribute | Value |
|-----------|-------|
| **Type** | Deliberate |
| **Affected component** | Runtime Support Library、Code Generator |
| **Priority** | Medium |
| **Status** | Open |

**Description:** 首参为 ArkTS `Context` 的 API，要求宿主应用先从 ArkTS 侧取得该对象并交给 C++ 侧。运行时支撑库不提供取得应用上下文的办法。

**Why it exists:** 应用上下文由 ArkTS 侧的应用框架创建；`Context` 在声明文件中是 `application/Context.d.ts` 中的类，运行时支撑库没有可以创建它的接口。

**Impact if unaddressed:** 没有 ArkTS 侧的进程（使用 Standalone Runtime 的进程）无法调用这部分 API；有 ArkTS 侧的宿主需要写一段把 `Context` 传下来的桥接代码。

**Remediation:** 在使用说明中给出桥接代码的写法；评估能否经运行时环境取得全局对象中的应用上下文，需要设备上的验证。

---

## 11.4 质量场景的复核点

第 10.3 节的全部场景尚未度量。下表给出每个场景度量的前提，以及度量结果会触发复核的风险或技术债；与风险和技术债无直接对应的场景记为"—"。

| 场景 | 度量的前提 | 相关的风险与技术债 |
|------|-----------|------------------|
| QS-01 | 前端可用 | RISK-03、RISK-04 |
| QS-02 | 类型映射与生成器可用 | RISK-05、RISK-07、DEBT-01 |
| QS-03 | 输出链路完整 | — |
| QS-04 | 诊断与恢复路径可用 | RISK-03、RISK-04 |
| QS-05 | Text Sanitizer 可用 | — |
| QS-06 | 前后端并行可用 | RISK-08 |
| QS-07 | 中间表示缓存可用 | RISK-08 |
| QS-08 | npm 包与预编译后端可用 | RISK-09 |
| QS-09 | 中间表示携带源位置 | RISK-04 |
| QS-10 | 映射计划接口稳定 | — |
