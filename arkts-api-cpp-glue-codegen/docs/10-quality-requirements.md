# 10. 质量需求

## 概述

第 1.2 节的手写胶水减量、生成耗时、C++14 兼容和运行性能目标分别落实到可复现的质量场景。业务边界以生成的 C++ 公开头及其调用表现验收，互操作由集成场景验证。

See Section 1.2 for the top-priority quality goals that drive the key architectural decisions.

---

## 10.1 质量需求概览

| Q42 Property | Scenarios | 验收关注点 |
| --- | --- | --- |
| `#suitable` | QS-01、QS-02 | 公开 API 可追溯，C++14 公开头可独立编译 |
| `#reliable` | QS-03、QS-04、QS-05 | 确定性、诊断和安全输出 |
| `#efficient` | QS-06、QS-07、QS-11 | 生成、增量和运行开销 |
| `#usable` | QS-08、QS-09 | 使用者的胶水减量和可定位的诊断 |
| `#flexible` | QS-10 | 共用 HLE 前端与既有后端兼容 |

---

## 10.2 质量场景

### QS-01: Top 10 Kit 声明解析与公开导出追踪

| Attribute | Value |
| --- | --- |
| **Quality property** | `#suitable` |
| **Priority** | High |
| **Source** | 生成工具使用者 |
| **Stimulus** | 选中验收 Kit 后运行 HLE 的 C++ 生成目标。 |
| **Environment** | 目标 SDK、HLE 版本及 10 个非 UI 业务场景所用 Kit 已冻结。 |
| **System response** | 记录声明解析、公开导出路径、传递类型依赖和不可支持项。 |
| **Measure** | 冻结的 10 个 Kit 均有清单。进入公开头的每条签名可回溯至目标 SDK 的原声明和公开入口。未支持项具有原因，依赖作为类型输入保留。 |

**References:** 第 6.1、6.2、8.1 节 · ADR-002、ADR-004、ADR-009

### QS-02: 公开头独立编译与生成物链接

| Attribute | Value |
| --- | --- |
| **Quality property** | `#suitable` |
| **Priority** | High |
| **Source** | 应用开发者或持续集成 |
| **Stimulus** | 持续集成使用目标 NDK 对测试工程编译生成产物。 |
| **Environment** | 应用代码的搜索路径独立于宿主和运行时实现的构建目标。 |
| **System response** | 仅包含公开头的业务源文件独立编译，宿主再链接生成实现和私有运行时支撑库。 |
| **Measure** | 业务测试以 C++14 模式编译，搜索路径只含标准库和公开绑定头，Node-API 头及私有目录不可见。所选支持样本全部通过编译，宿主集成另行完成链接。 |

**References:** 第 7.1、8.2、8.8 节 · ADR-006、ADR-007

### QS-03: 生成物确定性

| Attribute | Value |
| --- | --- |
| **Quality property** | `#reliable` |
| **Priority** | High |
| **Source** | 持续集成 |
| **Stimulus** | 固定 SDK、HLE、解析器、IR、生成规则和配置，在两个工作目录重复生成。 |
| **Environment** | 隔离工作目录，工具与输入的版本及内容一致。 |
| **System response** | 公开头、实现、构建描述和清单仅由固定输入决定。 |
| **Measure** | 产物文件清单与 SHA-256 全量一致。含采样耗时的诊断信息单独记录。 |

**References:** 第 8.6 节 · ADR-010

### QS-04: 不支持语法、版本错误和损坏输入

| Attribute | Value |
| --- | --- |
| **Quality property** | `#reliable` |
| **Priority** | High |
| **Source** | 持续集成 |
| **Stimulus** | 输入含无法解析语法、损坏的声明文件或未知 C++ 规范化 IR 版本。 |
| **Environment** | 固定的异常声明、依赖与 IR 版本测试输入。 |
| **System response** | 报告受影响的文件或签名、失败阶段和原因。符合依赖条件的其他签名可继续处理，未知 IR 版本在生成前拒绝。 |
| **Measure** | 每个异常用例的输出及退出结果符合配置约定。不可用签名未进入可调用头，报告能区分语法、版本、依赖和映射错误。 |

**References:** 第 6.2、8.1、8.4 节 · ADR-002、ADR-003、ADR-009

### QS-05: 声明文本的安全输出

| Attribute | Value |
| --- | --- |
| **Quality property** | `#reliable` |
| **Priority** | Medium |
| **Source** | 持续集成 |
| **Stimulus** | 声明注释和字符串字面量含注释结束符、行尾反斜杠、控制字符或预处理文本。 |
| **Environment** | 固定的声明文本、标识符和字面量测试语料。 |
| **System response** | 输出器按目标文本规则编码，保留原声明追踪信息。 |
| **Measure** | 测试语料生成的源文件通过 C++14 编译。注释或字面量里的文本未形成额外指令，每个转义符号可查原 SDK 名称。 |

**References:** 第 8.5、8.7 节 · ADR-010

### QS-06: 单 Kit 全量生成耗时

| Attribute | Value |
| --- | --- |
| **Quality property** | `#efficient` |
| **Priority** | High |
| **Source** | 持续集成 |
| **Stimulus** | 指定一个验收 Kit，进行无缓存全量生成。 |
| **Environment** | 固定 SDK、依赖闭包、生成配置与参考机器。 |
| **System response** | 报告 HLE 解析和 IR 适配、依赖解析及出码开销。 |
| **Measure** | 多次测量生成墙钟，按 Kit 报告条目规模、中位数与离散程度。以第 1.2 节的单 Kit 秒级目标核查生成墙钟，计时范围从工具启动到生成产物写入完成。 |

**References:** 第 5.1、7.1、8.10 节 · ADR-001

### QS-07: 增量生成与产物一致性

| Attribute | Value |
| --- | --- |
| **Quality property** | `#efficient` |
| **Priority** | Medium |
| **Source** | 持续集成 |
| **Stimulus** | 在热缓存下分别执行无变更重跑和修改一个声明的重跑。 |
| **Environment** | 同一 SDK、生成工具和配置，分别准备全量输出与可复用缓存。 |
| **System response** | 共享前端与 C++ 扩展按其版本、输入和依赖范围失效，便于核查受影响的产物。 |
| **Measure** | 没有受影响声明时产物内容与修改时间保持一致。发生变更时，增量输出与同输入的干净全量输出摘要一致。增量耗时独立上报。 |

**References:** 第 7.1、8.9 节 · ADR-003、ADR-010

### QS-08: Top 10 Kit 手写胶水减量

| Attribute | Value |
| --- | --- |
| **Quality property** | `#usable` |
| **Priority** | High |
| **Source** | 验收人员 |
| **Stimulus** | 对手写桥接工程与生成绑定工程验证相同的输入、行为与错误。 |
| **Environment** | 冻结的非 UI Top 10 Kit 用例、同一目标 SDK 与鸿蒙 PC 模拟器。 |
| **System response** | 应用选择 Kit、接入生成产物、包含公开 C++ 头并调用。工具和默认集成承担相应跨语言适配。 |
| **Runtime assertions** | 普通同步绑定从错误线程调用返回 `WrongThread`，经 `hle::Dispatcher` 显式投递在所属线程执行。单次回调以首个终态结算。事件注销沿用原监听身份并丢弃迟到事件。 |
| **Promise assertions** | `fileIo.readText` 的 Promise 和回调重载保持同名且可区分。验证成功值变换、拒绝传播与恢复、同会话 Promise 接续及回调异常。已结算后登记的续接也须在会话线程排队，每个续接最多执行一次。工作线程超时后原操作仍可完成。关闭后在途等待收到 `Closed`，处置后的环境停止交付回调。 |
| **Measure** | 冻结用例全部通过后，按 1 − 工具组手写胶水有效行数 ÷ 基线组手写胶水有效行数计算，总体至少 80%。两组只统计有实际逻辑的手写跨语言适配，包括额外宿主初始化、封送和生命周期适配。生成文件、业务逻辑、测试夹具、注释和空行独立列示。逐 Kit 保存运行证据和行数。 |

**References:** 第 1.2、1.4、6.3–6.5、7.2 节 · IF-08 · ADR-005、ADR-007、ADR-008、ADR-012 · RISK-01、RISK-06

### QS-09: 按签名定位生成诊断

| Attribute | Value |
| --- | --- |
| **Quality property** | `#usable` |
| **Priority** | Medium |
| **Source** | 生成工具使用者 |
| **Stimulus** | 输入含不可映射的类型、歧义重导出或映射后无法区分的重载。 |
| **Environment** | 存在可定位源码的声明级诊断样本。 |
| **System response** | 报告指出原 SDK 签名、公开路径、失败阶段和主要原因。 |
| **Measure** | 有源码位置的声明级诊断 100% 含文件、行、列，位置与目标 SDK 声明一致。可能涉及多个声明时列出候选身份。 |

**References:** 第 8.1、8.4、8.10 节 · ADR-003、ADR-009

### QS-10: 共享前端保持已有仓颉后端兼容

| Attribute | Value |
| --- | --- |
| **Quality property** | `#flexible` |
| **Priority** | High |
| **Source** | HLE 维护者 |
| **Stimulus** | 在同一 HLE 和 SDK 基线上分别执行既有仓颉生成与扩展后的仓颉生成，并执行 C++ 目标。 |
| **Environment** | 固定目标 SDK 和 HLE 基线，在同一解析器版本运行两条后端路径。 |
| **System response** | 保留共享 HLE JSON 的原有字段语义。C++ 补充信息由 IR Adapter 处理，后端各自出码。 |
| **Measure** | 既有仓颉用例和输出基线通过。C++ 后端特有的命名或类型规则变更在 C++ 映射与出码层验证。 |

**References:** 第 5.2、8.1 节 · ADR-001、ADR-003

### QS-11: 与 ArkTS 直调对照的同步运行开销

| Attribute | Value |
| --- | --- |
| **Quality property** | `#efficient` |
| **Priority** | High |
| **Source** | 验收人员 |
| **Stimulus** | 交替执行业务 C++ 绑定与 ArkTS 直调，记录批大小、预热与调用阶段。 |
| **Environment** | 同一鸿蒙 PC 模拟器、SDK、构建配置、输入和输出校验。 |
| **System response** | 输出相同的业务结果，保存运行时间和测试环境。 |
| **Measure** | 分场景报告至少 10 对样本的中位数、配对差、IQR 和原始记录。批量稳态与首次调用分别统计。发布预算按接口和使用场景确定。 |

**References:** 第 1.2、6.3、7.2、8.8 节 · ADR-007、ADR-008、ADR-012

---

## 10.3 Aspirational Scenarios (Not Yet Met)

按目标 SDK、集成后的 HLE C++ 后端及其运行库执行正式验收。第 1.2 节列出质量目标及其依据。

| ID | Scenario | Current State | Target | What Needs to Change |
| --- | --- | --- | --- | --- |
| QS-01 | 公开声明解析与追踪 | not measured | 冻结 Top 10 Kit 有完整的状态清单 | 在共享前端、IR Adapter 和 Corpus Linker 联合采证 |
| QS-02 | 公开头编译与生成物链接 | not measured | 测试语料通过 C++14 独立编译及宿主链接 | 使用正式版本及隔离搜索路径复验 |
| QS-03 | 产物确定性 | not measured | 两次生成摘要一致 | 比对正式构建产物 |
| QS-04 | 异常输入处置 | not measured | 故障处置和预期一致 | 注入坏声明、IR 版本错误与缺少依赖 |
| QS-05 | 声明文本安全输出 | not measured | 转义后可编译 | 增加恶意注释和字面量语料 |
| QS-06 | 单 Kit 全量生成耗时 | not measured | 秒级 | 在正式生成链上固定输入和机器采数 |
| QS-07 | 增量生成 | not measured | 增量产物与干净全量一致 | 比对产物并记录耗时 |
| QS-08 | 手写胶水减量 | not measured | 总体至少 80% | 冻结用例与有效行统计口径，双路径实跑 |
| QS-09 | 诊断定位 | not measured | 声明级诊断定位率 100% | 比对 SDK 原声明位置 |
| QS-10 | 共享前端兼容 | not measured | 既有仓颉用例和输出基线通过 | 运行双后端回归 |
| QS-11 | 同步运行开销 | not measured | 保留同环境对照数据并满足冻结预算 | 按正式产物执行同环境复测 |
