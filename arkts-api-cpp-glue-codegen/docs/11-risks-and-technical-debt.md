# 11. 风险与技术债

## 概述

本章跟踪 10 个交付风险与 3 项技术债。风险或技术债的关闭以对应处置和复核证据为准。

---

## 11.1 风险与债务汇总矩阵

| ID | Title | Type | Probability | Impact | Priority | Status |
|----|-------|------|-------------|--------|----------|--------|
| RISK-01 | 环境线程阻塞与重入 | Architecture | Medium | High | High | Open |
| RISK-02 | 目标环境的 SDK 模块不可用 | Integration | Medium | High | High | Open |
| RISK-03 | SDK 语法和可见性标签演进 | Dependency | High | Medium | High | Open |
| RISK-06 | 跨边界引用跨越会话生命周期 | Architecture | Medium | High | High | Open |
| RISK-04 | 共享解析器与中间表示版本不兼容 | Dependency | Medium | Medium | Medium | Open |
| RISK-05 | 按值数据类型形成循环依赖 | Architecture | Medium | Medium | Medium | Open |
| RISK-07 | 重载映射产生相同 C++ 签名 | Architecture | Medium | Medium | Medium | Open |
| RISK-09 | 目标 SDK 的私有运行桥能力受限 | Dependency | High | Low | Medium | Open |
| RISK-08 | Kit 依赖闭包扩大生成物 | Architecture | Medium | Low | Low | Open |
| RISK-10 | 具名导出的运行期路径与声明不一致 | Integration | Medium | Low | Low | Open |
| DEBT-01 | 开放泛型的绑定范围 | Deliberate | — | Medium | Medium | Open |
| DEBT-02 | 字符串字面量联合类型的校验 | Deliberate | — | Low | Low | Open |
| DEBT-03 | 依赖应用上下文的绑定初始化 | Deliberate | — | Medium | Medium | Open |

---

## 11.2 Technical Risks

### RISK-01: 环境线程阻塞与重入

| Attribute | Value |
|-----------|-------|
| **Type** | Architecture |
| **Description** | 业务回调若阻塞或等待需要环境线程处理的任务，会延迟同一会话的完成或注销。宿主自行持有的锁也可能形成重入死锁。 |
| **Probability** | Medium |
| **Impact** | High |
| **Priority** | High |
| **Mitigation** | 同步绑定在环境线程执行，其他线程通过 `hle::Dispatcher` 显式投递。测试同线程重入、队列满载、并发注销与关闭，确认绑定没有隐式同步等待。 |
| **Owner** | Runtime Support Library |
| **Closure criteria** | 同线程重入、异步投递、注销与关闭用例通过。 |
| **Status** | Open |

**Traces to:** ADR-005、ADR-008，QS-02、QS-08、QS-11

---

### RISK-02: 目标环境的 SDK 模块不可用

| Attribute | Value |
|-----------|-------|
| **Type** | Integration |
| **Description** | 声明可解析也可能因镜像、设备能力、权限或宿主配置而无法运行。生成时的导出可达性只证明声明侧路径。 |
| **Probability** | Medium |
| **Impact** | High |
| **Priority** | High |
| **Mitigation** | 优先使用按实际公开 Kit 导入生成的注册表。目标环境验证通过后才启用按需加载后备方案。失败时保留 Kit、导出路径和错误类别，用同环境 ArkTS 直调定位。 |
| **Owner** | Code Generator、Runtime Support Library |
| **Closure criteria** | 目标镜像按 Kit 复现加载，明确失败属于工具、SDK 或运行环境。 |
| **Status** | Open |

**Traces to:** ADR-012、ADR-013，QS-01、QS-08

---

### RISK-03: SDK 语法和可见性标签演进

| Attribute | Value |
|-----------|-------|
| **Type** | Dependency |
| **Description** | 新声明语法和可见性标签可能改变共享前端的解析结果、公开导出的范围，以及已有映射的适用条件。 |
| **Probability** | High |
| **Impact** | Medium |
| **Priority** | High |
| **Mitigation** | 在固定 SDK 上重跑公开 Kit 和依赖声明扫描，比较解析与跳过诊断。新增语法或标签规则前补齐样本，并回归 C++ 和既有仓颉生成路径。 |
| **Owner** | HLE Declaration Front-End |
| **Closure criteria** | 验收 SDK 的公开声明差异均可解释，两条后端通过兼容回归。 |
| **Status** | Open |

**Traces to:** ADR-001、ADR-002、ADR-004、ADR-009，QS-01、QS-04、QS-10

---

### RISK-06: 跨边界引用跨越会话生命周期

| Attribute | Value |
|-----------|-------|
| **Type** | Architecture |
| **Description** | 对象引用、订阅和异步操作若在关闭后仍保留，可能阻止资源回收，或在 C++ 对象销毁后触发回调。 |
| **Probability** | Medium |
| **Impact** | High |
| **Priority** | High |
| **Mitigation** | 运行时支撑库按会话跟踪对象、操作和订阅。测试反复创建和关闭、注销与投递竞争、迟到完成，以及关闭后的内存和回调状态。 |
| **Owner** | Runtime Support Library |
| **Closure criteria** | 关闭和注销后的回调与对象资源释放通过重复及并发用例。 |
| **Status** | Open |

**Traces to:** ADR-005、ADR-006、ADR-007、ADR-008，QS-02、QS-08、QS-11

---

### RISK-04: 共享解析器与中间表示版本不兼容

| Attribute | Value |
|-----------|-------|
| **Type** | Dependency |
| **Description** | TypeScript 解析器、HLE 每文件中间表示或 C++ 扩展模型升级后，未识别的节点与字段会使解析结果、中间表示缓存或既有后端发生偏差。 |
| **Probability** | Medium |
| **Impact** | Medium |
| **Priority** | Medium |
| **Mitigation** | 锁定 HLE 基线、解析器和模型版本，将影响结果的版本纳入缓存键。遇到不兼容版本明确报错。升级时复跑模型快照与既有仓颉后端样例。 |
| **Owner** | HLE Declaration Front-End |
| **Closure criteria** | 兼容版本可复现，未知版本产生明确诊断且隔离缓存。 |
| **Status** | Open |

**Traces to:** ADR-002、ADR-003、ADR-010，QS-03、QS-04、QS-07、QS-09、QS-10

---

### RISK-05: 按值数据类型形成循环依赖

| Attribute | Value |
|-----------|-------|
| **Type** | Architecture |
| **Description** | 互相引用的声明可能无法生成为可在 C++ 中完整定义的按值数据结构，也可能在转换时形成循环。 |
| **Probability** | Medium |
| **Impact** | Medium |
| **Priority** | Medium |
| **Mitigation** | 映射前检测递归关系。只有 SDK 对象身份和生命周期契约明确时才使用强类型对象代理。其余受影响的签名跳过并标明类型路径。 |
| **Owner** | Type Mapper |
| **Closure criteria** | 递归样本按值或对象方案可以编译和调用，其余签名有可定位诊断。 |
| **Status** | Open |

**Traces to:** ADR-006、ADR-009，QS-02、QS-04

---

### RISK-07: 重载映射产生相同 C++ 签名

| Attribute | Value |
|-----------|-------|
| **Type** | Architecture |
| **Description** | 联合类型、可选参数或字面量重载在映射后可能具有相同参数列表，导致 C++ 重定义或调用歧义。 |
| **Probability** | Medium |
| **Impact** | Medium |
| **Priority** | Medium |
| **Mitigation** | 按最终 C++ 签名检查冲突。存在明确的语义区分规则时生成可区分接口，其余冲突签名逐条诊断。保留原始签名与位置。 |
| **Owner** | Type Mapper、Code Generator |
| **Closure criteria** | 重载冲突样本可稳定区分或跳过，公开头可独立编译。 |
| **Status** | Open |

**Traces to:** ADR-009、ADR-011，QS-02、QS-09

---

### RISK-09: 目标 SDK 的私有运行桥能力受限

| Attribute | Value |
|-----------|-------|
| **Type** | Dependency |
| **Description** | 运行时依赖的 Node-API 扩展可能随 SDK 和镜像而异。模块加载、线程调度和关闭行为都需满足宿主环境的实际能力。 |
| **Probability** | High |
| **Impact** | Low |
| **Priority** | Medium |
| **Mitigation** | 优先复用宿主已有环境及生成的导入注册。仅在目标 SDK 声明和运行行为均有证据时启用可选私有能力。以不含 Node-API 头文件搜索路径的 C++14 编译检查守住公开边界。 |
| **Owner** | Runtime Support Library |
| **Closure criteria** | 所用私有能力在目标 SDK 和镜像上有证据，公开头隔离编译通过。 |
| **Status** | Open |

**Traces to:** ADR-007、ADR-008、ADR-012，QS-02、QS-08

---

### RISK-08: Kit 依赖闭包扩大生成物

| Attribute | Value |
|-----------|-------|
| **Type** | Architecture |
| **Description** | 单一 Kit 的导出可能引用大量跨模块类型，使声明扫描、生成耗时和生成物体积增长，也增加项目后续的编译成本。 |
| **Probability** | Medium |
| **Impact** | Low |
| **Priority** | Low |
| **Mitigation** | 以所选 Kit 的可达导出和依赖闭包限定产物。单列冷启动和增量生成耗时、生成文件数及大小。将项目构建耗时和调用性能分开复核。 |
| **Owner** | Corpus Linker、Code Generator |
| **Closure criteria** | 冻结 Kit 生成墙钟、闭包规模和产物体积已分别核查。 |
| **Status** | Open |

**Traces to:** ADR-004、ADR-010，QS-06、QS-07、QS-11

---

### RISK-10: 具名导出的运行期路径与声明不一致

| Attribute | Value |
|-----------|-------|
| **Type** | Integration |
| **Description** | 同一 SDK 模块同时存在默认导出和具名导出时，按模块名取得的运行期对象可能无法提供声明标记的具名导出。 |
| **Probability** | Medium |
| **Impact** | Low |
| **Priority** | Low |
| **Mitigation** | 按公开 Kit 的真实导出路径生成注册表。可选按需加载路径在验证默认导出与具名导出行为后启用。失败时记录具体路径及运行检查结果。 |
| **Owner** | Code Generator、Runtime Support Library |
| **Closure criteria** | 使用真实 Kit 导入复验默认和具名导出，记录加载失败归因。 |
| **Status** | Open |

**Traces to:** ADR-004、ADR-012，QS-01、QS-08

---

## 11.3 Technical Debt

### DEBT-01: 开放泛型的绑定范围

| Attribute | Value |
|-----------|-------|
| **Type** | Deliberate |
| **Affected component** | Type Mapper |
| **Description** | 未绑定类型参数或未实现约束的泛型签名无法建立稳定的 C++14 接口。只在类型实参和约束均可落实为已支持映射时生成，其他签名保留源位置和诊断。 |
| **Impact** | Medium |
| **Priority** | Medium |
| **Resolution** | 根据目标 Kit 中的实际签名补齐约束与实例化规则，验证公开类型、所有权和运行时转换一致后再加入支持。 |
| **Status** | Open |

**Traces to:** ADR-006、ADR-009，QS-02、QS-04、QS-08

---

### DEBT-02: 字符串字面量联合类型的校验

| Attribute | Value |
|-----------|-------|
| **Type** | Deliberate |
| **Affected component** | Type Mapper、Runtime Support Library |
| **Description** | 字符串字面量集合可能用于值约束或重载区分。公开绑定需在 C++14 中保留 SDK 给出的取值边界。 |
| **Impact** | Low |
| **Priority** | Low |
| **Resolution** | 根据实际用法生成带校验的 C++ 字符串接口或强类型表示。重载依赖字面量区分时增加冲突检查和非法值用例。缺少可靠转换规则的签名单独诊断。 |
| **Status** | Open |

**Traces to:** ADR-009、ADR-011，QS-02、QS-04

---

### DEBT-03: 依赖应用上下文的绑定初始化

| Attribute | Value |
|-----------|-------|
| **Type** | Deliberate |
| **Affected component** | Code Generator、Runtime Support Library |
| **Description** | 需要应用上下文的调用依赖宿主提供真实的上下文及生命周期。不同宿主入口可能需要补充初始化配置。 |
| **Impact** | Medium |
| **Priority** | Medium |
| **Resolution** | 默认生成宿主初始化和导出注册。特殊宿主通过项目级适配传入可验证的上下文。C++ 业务调用使用同一绑定接口。Top 10 Kit 验收时计入范围内仍需手写的适配。 |
| **Status** | Open |

**Traces to:** ADR-007、ADR-012，QS-02、QS-08

---

## 11.4 质量场景的复核点

| 场景 | 复核点 | 关联风险与技术债 |
|------|--------|------------------|
| QS-01 | 公开 Kit 与依赖闭包是否匹配目标 SDK | RISK-02、RISK-03、RISK-10 |
| QS-02 | 生成绑定是否以独立的 C++14 公开头编译并链接 | RISK-05、RISK-06、RISK-07、RISK-09、DEBT-03 |
| QS-03 | 生成物及清单的可复现性 | RISK-04 |
| QS-04 | 未支持语法和版本错误能否定位 | RISK-03、RISK-04、RISK-05、DEBT-01、DEBT-02 |
| QS-05 | 声明文本是否正确转义 | — |
| QS-06 | 单 Kit 生成耗时 | RISK-08 |
| QS-07 | 增量产物与全量生成是否一致 | RISK-04、RISK-08 |
| QS-08 | 同范围手写胶水的剩余量、调用一致性与生命周期 | RISK-01、RISK-02、RISK-06、RISK-09、RISK-10、DEBT-01、DEBT-03 |
| QS-09 | 诊断能否追溯到声明级位置 | RISK-04、RISK-07 |
| QS-10 | 共享前端升级是否影响既有后端 | RISK-03、RISK-04 |
| QS-11 | 生成绑定与 ArkTS 直调的运行时对照 | RISK-01、RISK-06、RISK-08 |
