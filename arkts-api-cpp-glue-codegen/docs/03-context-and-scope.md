# 3. 上下文与范围

## 3.1 业务上下文

本系统介于 SDK 与 C++ 开发者之间：一边读取 SDK 提供的 ArkTS 接口声明，另一边向开发者交付可编译的胶水代码与诊断报告。生成物在运行期由宿主应用带入设备，代表宿主应用调用 ArkTS API。

![业务上下文](diagrams/context-business.svg)

源文件：[`diagrams/context-business.puml`](diagrams/context-business.puml)

### 外部接口

| Interface ID | Partner | What Goes In (to system) | What Goes Out (from system) |
|-------------|---------|--------------------------|----------------------------|
| IF-01 | HarmonyOS SDK | ArkTS 接口声明文件 `.d.ts`、`.d.ets` | — |
| IF-02 | C++ 开发者、CI | 命令行参数：输入路径、输出目录、模块名、过滤与输出选项 | 退出码 |
| IF-03 | C++ 开发者 | — | C++ 头文件与实现文件、构建描述文件、元数据清单 |
| IF-04 | C++ 开发者、CI | — | 诊断与度量报告（控制台摘要、JSON） |
| IF-05 | TypeScript 编译器 | 中间表示生成所需的语言服务请求 | 声明文件的语法树与枚举常量值 |
| IF-06 | Node-API 运行时库 | 运行期支撑库发出的 C 接口调用 | ArkTS 值、状态码 |
| IF-07 | ArkTS 系统模块 | 运行期的函数调用、回调注册 | 调用结果、抛出的错误、回调触发 |
| IF-08 | C 接口使用方（如 cjbind） | — | C 接口头文件（可选输出） |

### 接口细节

#### IF-01：声明文件输入
**Partner:** HarmonyOS SDK
**Purpose:** 提供 ArkTS API 的签名、类型与标签，是生成的唯一依据
**Input:** 开发者指定目录下的全部 `.d.ts`、`.d.ets` 文件，以及它们引用到的其他声明文件（经 `--sdk-dir` 给出的搜索路径）
**Output:** —

#### IF-02：命令行调用
**Partner:** C++ 开发者、CI
**Purpose:** 触发一次生成并控制范围与输出
**Input:** 输入目录、输出目录、搜索路径 `--sdk-dir`、模块过滤 `--module`、根命名空间 `--root-namespace`、严格模式 `--strict`、输出选项（C 接口头文件、GN、导出映射计划）、并行度
**Output:** 退出码：0 成功；1 用法错误；2 存在整文件无法读取或整体无法解析的输入文件；3 严格模式下存在降级或警告

#### IF-03：生成的代码
**Partner:** C++ 开发者
**Purpose:** 供宿主应用编译、链接后调用 ArkTS API
**Input:** —
**Output:** 每个声明文件对应的头文件与实现文件、总体的构建描述文件、每个模块的元数据清单、运行时支撑库的源码

#### IF-04：诊断与度量报告
**Partner:** C++ 开发者、CI
**Purpose:** 说明哪些声明被生成、降级或跳过，以及各阶段耗时
**Input:** —
**Output:** 控制台摘要；`report.json`

#### IF-05：TypeScript 编译器
**Partner:** `typescript` npm 包
**Purpose:** 解析声明语法并求枚举常量值
**Input:** 声明文件内容
**Output:** 语法树、诊断信息、枚举成员常量

#### IF-06：Node-API 接口
**Partner:** `libace_napi.z.so`
**Purpose:** 运行期支撑库访问 ArkTS 运行时的唯一通道
**Input:** `napi_env`、`napi_value` 与调用参数
**Output:** 状态码与结果值

#### IF-07：ArkTS API 调用
**Partner:** 设备上的 ArkTS 系统模块
**Purpose:** 实际执行被调用的 API
**Input:** 函数名、实参、回调函数
**Output:** 返回值、`BusinessError` 形式的错误、事件回调

#### IF-08：C 接口头文件
**Partner:** 仓颉 `foreign` 绑定生成器 cjbind 及其他 C 接口使用方
**Purpose:** 让非 C++ 语言经 C 接口复用同一套胶水代码
**Input:** —
**Output:** 只含 C 类型的头文件

---

## 3.2 技术上下文

前端在 Node.js 进程中调用 TypeScript 编译器接口，各输入文件在独立工作线程中解析；后端是独立的原生进程，读取中间表示文件并输出 C++ 源码。生成物在目标设备上经 Node-API 访问 ArkTS 运行时。

![技术上下文](diagrams/context-technical.svg)

源文件：[`diagrams/context-technical.puml`](diagrams/context-technical.puml)

### 技术接口细节

| Interface ID | Technology | Protocol | Format | Endpoint / Port | Authentication |
|-------------|-----------|----------|--------|-----------------|----------------|
| IF-01 | 文件系统 | 本地读 | UTF-8 文本 | 开发者指定的目录 | 不适用 |
| IF-02 | 进程启动 | 命令行参数与标准输出 | 参数文本 | 可执行文件 `arkglue` | 不适用 |
| IF-03 | 文件系统 | 本地写 | C++17 源码、CMake、GN、JSON | 输出目录 | 不适用 |
| IF-04 | 文件系统、标准输出 | 本地写 | 文本、JSON | 输出目录下的 `report.json` | 不适用 |
| IF-05 | Node.js 模块加载 | 进程内调用 | TypeScript 编译器 API | `typescript` 包 | 不适用 |
| IF-06 | C 接口 | 进程内调用 | Node-API | `libace_napi.z.so` | 不适用 |
| IF-07 | Node-API 的函数调用 | 运行时内部调用 | `napi_value` | 已加载的模块对象 | 不适用 |
| IF-08 | 文件系统 | 本地写 | C 头文件 | 输出目录 | 不适用 |

---

## 3.3 不在本系统范围内

- ArkTS 调用 C++ 方向的代码生成：由 dts2cpp 与仓颉 `@Interop[ArkTS]` 宏覆盖。
- 仓颉调用 ArkTS 方向的代码生成：由 HLE 覆盖。
- ArkTS 侧业务代码的编写，以及向 C++ 侧注入应用上下文（`Context`）的代码：由宿主应用负责。
- 编译、打包与部署生成物：由 NDK 构建系统与 DevEco 工程负责。
- ArkUI 组件声明（`ets/component`）与三方库声明：首期不覆盖，但语法处理方式不排斥它们（见 ADR-002、ADR-009）。
