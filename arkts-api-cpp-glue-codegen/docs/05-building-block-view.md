# 5. 构建块视图

## 概述

系统按生成流程拆为 5 个串联阶段与 2 个支撑组件。拆分的准则是语言环境与数据形态：前 2 个阶段需要 TypeScript，后 3 个阶段只依赖中间表示。这一结构支持 `#flexible` 目标——更换输出形态只动后端；也支持 `#efficient` 目标——解析与生成两个阶段各自可以并行。

---

## 5.1 整体系统白盒

### 结构图

![构建块视图 Level 1](diagrams/building-blocks-level1.svg)

源文件：[`diagrams/building-blocks-level1.puml`](diagrams/building-blocks-level1.puml)

### 包含的构建块

| Name / 名称 | Responsibility / 职责 | Interfaces / 接口 |
|------|---------------|------------|
| Command-Line Driver | 解析命令行参数，发现输入文件，调度前端与后端，决定退出码 | IF-01, IF-02, IF-03 |
| Declaration Front-End | 把每个声明文件解析为带源位置与标签的中间表示文件 | IF-01, IF-05 |
| Corpus Linker | 汇总全部中间表示，建立跨模块符号表与依赖图，标注每个类型引用的归属 | — |
| Type Mapper | 为每个声明决定 C++ 表示方式与名称，产出映射计划 | — |
| Code Generator | 按映射计划输出 C++ 头文件、实现文件、C 接口头文件、构建描述与元数据清单 | IF-03, IF-08 |
| Runtime Support Library | 手写的 C++ 库；生成代码在运行期经它访问 Node-API | IF-06, IF-07 |
| Report Generator | 汇总各阶段的诊断与度量，输出控制台摘要与 JSON 报告 | IF-04 |

### 分解理由

- **解析与生成分离：** 两者的语言环境不同，数据只在中间表示处交接。
- **链接独立成块：** 单个文件无法确定跨文件的类型引用（本机 SDK 中 `import` 声明 1,064 处），符号表必须在全部中间就绪后一次建立。
- **映射与生成分离：** 映射决策是需要单独测试的复杂逻辑；文本输出是简单逻辑。两者分开后，映射计划可以导出比对。
- **运行期支撑库独立：** 749 个文件若各自内嵌辅助代码，辅助逻辑会重复数百份；集中到一个库后只链接一次，缺陷只修一处。

---

## Command-Line Driver — Black-box

**Purpose:** 提供唯一入口，把用户的意图（输入范围、输出目录、选项）转成对各阶段的调用，并把结果归约为退出码。

**Interfaces:**

| Interface ID | Description | Type | Technology |
|-------------|-------------|------|-----------|
| IF-01 | 递归读取输入目录中的 `.d.ts`、`.d.ets`，交由前端处理 | Required | 文件系统 |
| IF-02 | 接收命令行参数，返回退出码 | Provided | 进程命令行 |
| IF-03 | 在输出目录中创建前端、后端所需的子目录，并把后端的产出落盘 | Provided | 文件系统 |
| — | 启动前端工作线程池 | Provided | Node.js `worker_threads` |
| — | 以任务文件启动后端原生进程一次 | Required | 子进程 |

**Source location:** `cli/`（规划）

**Open issues / known limitations:** 输入发现规则只按扩展名匹配；符号链接文件的处理方式待定（HLE 跳过符号链接）。

---

## Declaration Front-End — Black-box

**Purpose:** 把声明文件的全部可生成信息——声明、类型、标签、源位置、导入导出关系、解析诊断——完整地写入中间表示，使后端不必接触 TypeScript。

**Interfaces:**

| Interface ID | Description | Type | Technology |
|-------------|-------------|------|-----------|
| IF-01 | 读取单个声明文件 | Required | 文件系统 |
| IF-05 | 创建语法程序、遍历语法树、求枚举成员常量值 | Required | TypeScript 编译器 API |
| — | 接收任务：文件路径与前端选项 | Required | 线程消息 |
| — | 输出 `<文件名>.ir.json` 与诊断列表 | Provided | 文件系统、线程消息 |

**Source location:** `frontend/`（规划）

**Open issues / known limitations:** 解析器不接受的语法（如 `export @interface`）只产生诊断，对应声明无法进入中间表示。

---

## Corpus Linker — Black-box

**Purpose:** 在全部中间就绪后建立全局符号表，回答"这个名字定义在哪个模块的哪个声明"，并给出模块之间的依赖图与循环依赖清单。

**Interfaces:**

| Interface ID | Description | Type | Technology |
|-------------|-------------|------|-----------|
| — | 读取全部中间表示文件 | Required | 文件系统、JSON |
| — | 输出链接结果：符号表、已标注类型引用的中间表示、依赖图 | Provided | 进程内数据结构 |

**Source location:** `backend/linker/`（规划）

**Open issues / known limitations:** 同名声明在不同文件中的聚合规则（TypeScript 对同名声明的聚合语义）需要与解析器的规则保持一致。

---

## Type Mapper — Black-box

**Purpose:** 对每个声明做出可测试的决定：C++ 类型、C++ 名称、归属的文件、重载的处理方式、是否降级。输出映射计划。

**Interfaces:**

| Interface ID | Description | Type | Technology |
|-------------|-------------|------|-----------|
| — | 接收链接结果 | Required | 进程内数据结构 |
| — | 输出映射计划；可按选项导出为 JSON | Provided | 进程内数据结构、文件系统 |

**Source location:** `backend/typemap/`（规划）

**Open issues / known limitations:** 只含属性的接口被判为数据结构体，这一判断只依据声明的成员构成（取舍见 ADR-006）。

---

## Code Generator — Black-box

**Purpose:** 把映射计划转成文本：每个模块的头文件与实现文件、可选的 C 接口头文件、构建描述文件、元数据清单。

**Interfaces:**

| Interface ID | Description | Type | Technology |
|-------------|-------------|------|-----------|
| IF-03 | 写出 `.h`、`.cpp`、`CMakeLists.txt`、`BUILD.gn`、元数据清单 | Provided | 文件系统 |
| IF-08 | 写出 C 接口头文件（选项开启时） | Provided | 文件系统 |
| — | 接收映射计划 | Required | 进程内数据结构 |
| — | 输出诊断（生成阶段发现的冲突） | Provided | 进程内数据结构、JSON |

**Source location:** `backend/codegen/`（规划）

**Open issues / known limitations:** C 接口头文件只覆盖可表达为 C 类型的子集；对象句柄以不透明指针传递。

---

## Runtime Support Library — Black-box

**Purpose:** 以少量 C++ 类型封装 Node-API：环境与线程调度、模块加载与缓存、值转换、对象包装、Promise 与回调、事件登记、错误映射。它不参与生成流程，是随生成物一起编译的手写库；源码放在 npm 包内，生成时由 Build Emitter 复制到输出目录。

**Interfaces:**

| Interface ID | Description | Type | Technology |
|-------------|-------------|------|-----------|
| IF-06 | 调用 Node-API 扩展接口 | Required | `napi/native_api.h`、`libace_napi.z.so` |
| IF-07 | 经已加载的模块对象调用 ArkTS 函数、注册回调 | Required | Node-API 的函数调用 |
| — | 向生成代码提供 C++ 接口：`Env`、`Scope`、`Value`、`Object`、`Callback`、`Expected`、`ArkError` 等 | Provided | C++ 头文件 |
| — | 接收初始化：由宿主应用注入 `napi_env`，或创建独立运行时 | Required | C++ 函数调用 |

**Source location:** `runtime/`（规划）

**Open issues / known limitations:** 需要应用上下文（ArkTS `Context`）的 API 依赖宿主应用在初始化时注入该对象（见第 8.3 节）。

---

## Report Generator — Black-box

**Purpose:** 把前端、后端各自产生的诊断与度量合成一份报告，并归约出控制台摘要。

**Interfaces:**

| Interface ID | Description | Type | Technology |
|-------------|-------------|------|-----------|
| IF-04 | 写出 `report.json` 与控制台摘要 | Provided | 文件系统、标准输出 |
| — | 接收前端诊断（随中间表示返回）与后端诊断（JSON 文件） | Required | 线程消息、文件系统 |

**Source location:** `cli/report/`（规划）

**Open issues / known limitations:** —

---

## 5.2 Level 2：Declaration Front-End 内部结构

**Motivation:** 该构建块决定中间表示的完整性，是覆盖率目标的起点。只看黑盒描述无法判断"哪些信息被丢弃"。

### 结构图

![构建块视图 Level 2 — Declaration Front-End](diagrams/building-blocks-level2-dtsfe.svg)

源文件：[`diagrams/building-blocks-level2-dtsfe.puml`](diagrams/building-blocks-level2-dtsfe.puml)

### 内部构建块

| Name | Responsibility |
|------|---------------|
| Program Loader | 为单个声明文件创建语法程序，收集语法诊断并随中间表示输出；不在此处过滤任何声明 |
| Declaration Visitor | 遍历语法树，产出模块、命名空间、函数、接口、类、枚举、类型别名、变量、属性、方法、构造函数的声明节点 |
| Type Serializer | 把类型节点转写为结构化的中间表示类型（引用、联合、数组、元组、函数、字面量、类型字面量等），未识别的节点保留其语法种类名 |
| JSDoc Extractor | 提取 `since`、`syscap`、`permission`、`deprecated`、`useinstead`、`throws`、`default`、`form`、`crossplatform`、`atomicservice`、`StageModelOnly` 标签及其文本 |
| IR Writer | 写出 JSON，写入 `irVersion`、TypeScript 版本与每个声明的源位置 |

---

## 5.3 Level 2：Code Generator 内部结构

**Motivation:** 输出文件有 5 种形态，各自的转义与排序规则不同；把它们分开才能保证每种输出可单独测试。

### 结构图

![构建块视图 Level 2 — Code Generator](diagrams/building-blocks-level2-codegen.svg)

源文件：[`diagrams/building-blocks-level2-codegen.puml`](diagrams/building-blocks-level2-codegen.puml)

### 内部构建块

| Name | Responsibility |
|------|---------------|
| Header Emitter | 输出公共头文件：命名空间、枚举、数据结构体、对象句柄包装类、自由函数的声明，以及由标签生成的文档注释 |
| Impl Emitter | 输出实现文件：每个函数经运行时支撑库完成参数转换、方法调用、结果转换 |
| C ABI Emitter | 输出 C 接口头文件与对应的 `extern "C"` 包装函数（选项开启） |
| Build Emitter | 输出 CMake 与 GN 构建描述；声明对 `libace_napi.z.so` 与运行时支撑库的依赖；把运行时支撑库的源码复制到输出目录的 `runtime/` |
| Manifest Emitter | 输出每个模块的元数据清单：符号、`since`、`permission`、`syscap`、`deprecated`、`useinstead` |
| Text Sanitizer | 注释转义、字符串字面量转义、标识符转义，供以上各输出组件共用 |

---

## 5.4 Level 2：Runtime Support Library 内部结构

**Motivation:** 该库是生成代码在运行期全部行为的所在，线程与生命周期规则集中于此。

### 结构图

![构建块视图 Level 2 — Runtime Support Library](diagrams/building-blocks-level2-runtime.svg)

源文件：[`diagrams/building-blocks-level2-runtime.puml`](diagrams/building-blocks-level2-runtime.puml)

### 内部构建块

| Name | Responsibility |
|------|---------------|
| Env & Dispatcher | 持有 `napi_env`；判断当前线程是否为环境线程；把任务投递到环境线程并支持同步等待 |
| Module Loader | 按逻辑模块名加载 ArkTS 模块对象，以强引用缓存，保证只加载一次 |
| Value & Conversion | `Value` 封装 `napi_value`；基本类型、字符串、数组、缓冲区、bigint 与 C++ 类型之间的双向转换 |
| Object Wrapper | 对象句柄的基类：持有强引用，提供取属性、设属性、调用方法、新建实例 |
| Async Bridge | 把 Promise 的完成与拒绝转成 C++ 回调；把 C++ 回调包装成 ArkTS 可调用的函数；线程安全函数的创建与释放 |
| Event Registry | 以（事件键，回调标识）登记事件回调，供 `on` / `off` 成对调用 |
| Error Mapping | 读取 ArkTS 错误对象的 `code` 与 `message`，构造 `ArkError`；处理待决异常 |
| Standalone Runtime | 在专用线程上创建 ArkTS 运行时环境并运行事件循环，供没有 ArkTS 宿主的进程使用 |
