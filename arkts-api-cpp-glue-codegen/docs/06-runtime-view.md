# 6. 运行视图

## 概述

本文档记录 5 个场景。前 2 个描述工具自身的运行：全量生成是主路径，含不支持语法的输入是恢复路径。后 3 个描述生成物在设备上的运行：同步调用展示线程模型，异步调用展示 Promise 与回调的处理，事件订阅展示成对接口的处理。全量生成场景直接体现 `#efficient` 与 `#reliable` 两个质量目标。

---

## 6.1 全量生成

**Purpose:** 展示 7 个构建块在一次完整运行中的协作顺序与并行位置。

**Trigger:** C++ 开发者或 CI 运行命令行，输入目录指向 SDK 的 `openharmony/ets/api`。

**Participants:** Command-Line Driver、Declaration Front-End、Corpus Linker、Type Mapper、Code Generator、Report Generator；外部：C++ 开发者、HarmonyOS SDK。

**Quality goal illustrated:** `#efficient`（全量不超过 10 秒）、`#reliable`（输出确定）

### 时序

![运行场景：全量生成](diagrams/runtime-generate-all.svg)

源文件：[`diagrams/runtime-generate-all.puml`](diagrams/runtime-generate-all.puml)

Steps:
1. C++ 开发者运行命令，给出输入目录、输出目录与选项（IF-02）。
2. Command-Line Driver 递归发现 `.d.ts`、`.d.ets` 文件并按路径排序（IF-01），创建输出目录结构。
3. Command-Line Driver 启动工作线程池，把文件依次分给 Declaration Front-End。
4. Declaration Front-End 为每个文件创建语法程序并遍历（IF-05），写出中间表示文件与诊断；文件之间互不等待。
5. Command-Line Driver 收齐文件清单后，以任务文件启动后端进程一次。
6. Corpus Linker 读入全部中间表示，建立符号表与依赖图。
7. Type Mapper 产出映射计划。
8. Code Generator 按模块并行输出 C++ 文件、构建描述与清单（IF-03；IF-08 为可选），并写出后端诊断。
9. Report Generator 汇总前端与后端的诊断和度量，写出报告并打印摘要（IF-04）。
10. Command-Line Driver 按是否存在降级决定退出码（IF-02）。

### 错误处理

| Step | Failure | System Response |
|------|---------|-----------------|
| 2 | 输入目录不存在或不含声明文件 | 退出码 1，报告写明原因 |
| 4 | 单个文件解析失败 | 该文件带诊断进入后续阶段，其余文件不受影响（见 6.2） |
| 5 | 后端进程无法启动 | 退出码 1；前端产物保留，便于定位 |
| 6–8 | 单个模块生成失败 | 记录诊断，跳过该模块，其余模块照常输出 |
| 9 | 报告写入失败 | 退出码 1，生成物保留 |

---

## 6.2 含不支持语法的输入

**Purpose:** 展示输入无法完整解析时系统如何既不中断整体、又不掩盖问题。

**Trigger:** 输入中含 TypeScript 4.9.5 解析器不接受的 `.d.ets` 文件（本机 SDK 的 `@ohos.annotation.d.ets`）。

**Participants:** Declaration Front-End、Command-Line Driver、Report Generator；外部：CI。

**Quality goal illustrated:** `#reliable`

### 时序

![运行场景：含不支持语法的输入](diagrams/runtime-degrade-unsupported.svg)

源文件：[`diagrams/runtime-degrade-unsupported.puml`](diagrams/runtime-degrade-unsupported.puml)

Steps:
1. Declaration Front-End 在创建语法程序时收到 6 条语法诊断，带行、列与错误文本。
2. Program Loader 把语法诊断写入该文件的中间表示，继续遍历可解析的声明。
3. Command-Line Driver 把该文件与其余文件一并交给后端，不做特殊分支。
4. 后端照常为可解析的声明生成代码，并输出后端诊断（降级条目）。
5. Report Generator 在报告中列出每条诊断的 `文件(行,列)`、严重级别与代码，并统计各文件的生成、降级、跳过数量（IF-04）。
6. 严格模式下 Command-Line Driver 返回退出码 3；默认模式返回 0 并在摘要中标注存在降级（IF-02）。

### 错误处理

| Step | Failure | System Response |
|------|---------|-----------------|
| 1 | 文件不是合法 UTF-8 或无法读取 | 退出码 2；该文件记为输入错误，不进入后端 |
| 1 | 语法诊断数量超过阈值 | 该文件记为跳过并给出诊断，其余文件照常 |
| 4 | 某声明的类型无法映射 | 降级为 `ark::Value` 并登记，不跳过整个模块 |

---

## 6.3 运行期同步调用

**Purpose:** 展示生成代码、Runtime Support Library 与 Node-API 在非环境线程上的一次同步调用。

**Trigger:** 宿主应用的某个 C++ 工作线程调用生成函数，例如无返回值的日志输出接口。

**Participants:** Runtime Support Library（Env & Dispatcher、Module Loader、Value & Conversion、Error Mapping）；外部：C++ 开发者的宿主应用、Node-API 运行时库、ArkTS 系统模块。

**Quality goal illustrated:** none

### 时序

![运行场景：同步调用](diagrams/runtime-sync-call.svg)

源文件：[`diagrams/runtime-sync-call.puml`](diagrams/runtime-sync-call.puml)

Steps:
1. 宿主应用的工作线程调用生成函数。
2. 生成函数向 Module Loader 请求模块对象；首次访问时 Module Loader 在环境线程加载模块并以 `napi_ref` 缓存（IF-06）。
3. Env & Dispatcher 判断当前线程不是环境线程，把"执行调用"任务投递到环境线程，工作线程等待结果。
4. 环境线程打开句柄作用域，Value & Conversion 把 C++ 实参转成 `napi_value`。
5. 环境线程经 Node-API 调用模块上的方法（IF-06、IF-07）。
6. ArkTS 模块执行：正常返回则把结果值转换为 C++ 类型；抛出异常则 Error Mapping 读取 `code` 与 `message`，清除待决异常，构造 `ArkError`。
7. 环境线程关闭句柄作用域，把结果交回工作线程。

### 错误处理

| Step | Failure | System Response |
|------|---------|-----------------|
| 2 | 模块加载返回 `napi_generic_failure` | 转为加载失败的 `ArkError`，本次与后续调用直接返回该错误 |
| 3 | 环境线程的事件循环未运行 | 调用挂起；初始化文档要求宿主保证事件循环运行（独立运行时由 Standalone Runtime 负责） |
| 5 | 调用返回待决异常状态 | Error Mapping 转为 `ArkError`；生成函数以返回值或异常形式交给调用方（见 8.4） |
| 5 | 参数类型不匹配被 ArkTS 拒绝（错误码 401） | 同上，`ArkError.code` 为 401 |

---

## 6.4 运行期异步调用

**Purpose:** 展示返回 Promise 的 API 与 `AsyncCallback` 形态的 API 如何统一为 C++ 回调。

**Trigger:** 宿主应用调用一个返回 `Promise<T>` 的生成函数，并传入 C++ 回调。

**Participants:** Runtime Support Library（Env & Dispatcher、Async Bridge、Value & Conversion、Error Mapping）；外部：宿主应用、ArkTS 系统模块。

**Quality goal illustrated:** none

### 时序

![运行场景：异步调用](diagrams/runtime-async-call.svg)

源文件：[`diagrams/runtime-async-call.puml`](diagrams/runtime-async-call.puml)

Steps:
1. 宿主应用在任意线程调用生成函数，最后一个参数是 C++ 回调。
2. Env & Dispatcher 把发起调用的任务投递到环境线程；投递成功后调用立即返回，不等待 API 完成。投递失败（如运行时环境已失效）时，在调用方线程直接以错误调用回调。
3. 环境线程上，Async Bridge 用 Node-API 创建 onResolve 与 onReject 两个回调函数（IF-06）。
4. 生成代码调用模块方法得到 Promise，再调用其 `then(onResolve, onReject)`（IF-07）。
5. 事件循环推进，ArkTS 侧 resolve：onResolve 在环境线程执行，结果转换为 C++ 类型（接口与类转为对象句柄），随后调用 C++ 回调。
6. ArkTS 侧 reject：onReject 在环境线程执行，Error Mapping 构造 `ArkError`，C++ 回调收到错误。
7. `AsyncCallback<T>` 形态的 API 走同一入口：Async Bridge 只创建一个回调函数，按首参是否为空分别走 resolve 或 reject 分支。

### 错误处理

| Step | Failure | System Response |
|------|---------|-----------------|
| 4 | ArkTS 在返回 Promise 之前同步抛出异常（通常为 401 参数错误） | Error Mapping 构造 `ArkError`，经回调交付；回调仍然只触发一次 |
| 5、6 | C++ 回调抛出异常 | 在回调边界捕获并记录日志，不向 ArkTS 侧传播 |
| 5、6 | 回调触发时环境已销毁 | Async Bridge 丢弃该次回调并记录日志 |

---

## 6.5 事件订阅与注销

**Purpose:** 展示成对出现的 `on` / `off` 接口在 C++ 侧的形态，以及订阅的登记与注销方式。

**Trigger:** 宿主应用调用生成的事件订阅函数。

**Participants:** Runtime Support Library（Env & Dispatcher、Async Bridge、Event Registry）；外部：宿主应用、ArkTS 系统模块。

**Quality goal illustrated:** none

### 时序

![运行场景：事件订阅与注销](diagrams/runtime-event-subscription.svg)

源文件：[`diagrams/runtime-event-subscription.puml`](diagrams/runtime-event-subscription.puml)

Steps:
1. 宿主应用调用生成的 `on_netAvailable(C++ 回调)`。事件名成为函数名的一部分（第 8.2 节）。
2. Async Bridge 为该回调创建对应的 ArkTS 回调函数；Event Registry 登记这条订阅并生成登记句柄。
3. 生成代码在环境线程调用 ArkTS 对象的 `on`，传入事件名 `'netAvailable'` 与该 ArkTS 回调（IF-07）；登记句柄返回给宿主应用。
4. 事件发生时，ArkTS 回调在环境线程执行，参数转换为 C++ 类型后调用 C++ 回调。
5. 宿主应用析构登记句柄，或调用 `off_netAvailable(登记句柄)`：Event Registry 移除登记，生成代码调用 ArkTS 的 `off` 并传入同一个 ArkTS 回调。
6. 宿主应用调用不带参数的 `off_netAvailable()` 时，注销该事件的全部回调，对应的登记句柄随之失效。

### 错误处理

| Step | Failure | System Response |
|------|---------|-----------------|
| 3 | ArkTS 的 `on` 抛出异常 | `ArkError` 返回给调用方，登记被撤销 |
| 4 | 回调执行中抛出异常 | 记录日志，事件循环继续运行 |
| 5 | 登记句柄已经失效 | 不调用 ArkTS 的 `off`，按成功返回 |
