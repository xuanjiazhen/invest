# 12. 术语表

## 概述

本表的术语覆盖三个领域：ArkTS 声明文件与 Node-API（背景）、本系统的数据与产物（领域）、架构文档本身使用的工具（文档）。正文中的用词以本表为准。

---

## 12.1 Domain Terms

*本系统特有的术语。定义只在本系统内成立。*

| Term | Definition | Also Known As |
|------|-----------|---------------|
| 生成工具 | 本文档设计的对象：读取 ArkTS 接口声明文件，生成供 C++ 调用 ArkTS API 的胶水代码的命令行程序。工作名 ArkGlue | 本系统 |
| 声明文件 | SDK 中以 `.d.ts` 或 `.d.ets` 为扩展名、只含类型声明的文件，是生成的唯一输入 | — |
| 模块 | 一个声明文件所对应的 ArkTS 模块。以 `@ohos.*`、`@system.*`、`@hms.*` 命名的模块可以在运行期按模块名加载 | — |
| 类型支撑文件 | 不以 `@` 开头的声明文件，例如 `application/Context.d.ts`。它们提供被其他模块引用的类型，本身不是可加载的模块。本机 SDK 的 `openharmony/ets/api` 中有 210 个 | — |
| 中间表示 | 前端为每个声明文件产出的 JSON 文件，只含 ArkTS 侧的事实，不含 C++ 概念 | IR |
| 语料 | 一次运行的全部输入文件，连同它们的中间表示 | Corpus |
| 符号表 | Corpus Linker 建立的名称到声明的索引 | — |
| 导出可达性 | 一条顶层声明能否经模块的导出被外部取到。取值为默认导出、模块具名导出、经命名空间体内的 `export` 列表进入命名空间、未被导出引用 | `reachability` |
| 映射计划 | Type Mapper 产出的数据：每条声明对应的 C++ 名称、种类、类型与降级原因 | Mapping Plan |
| 单命名空间文件 | 恰有一个可经导出到达的顶层命名空间的声明文件。本机 SDK 中有 330 个 | — |
| 字面量参数的重载组 | 同名重载之间以字符串字面量参数相互区分的一组函数，如 `on(type: 'netAvailable', …)` | — |
| 数据结构体 | 只含属性签名的接口或类型字面量在 C++ 侧的表示，按值复制 | — |
| 对象句柄包装类 | 带方法的接口或类在 C++ 侧的表示，以强引用持有 ArkTS 对象 | 句柄类 |
| 降级 | 没有确定 C++ 对应的类型或声明被映射为 `ark::Value` 或不生成，并登记诊断 | — |
| 诊断 | 工具输出的一条信息，含严重级别、代码、消息与源位置 | — |
| 运行时支撑库 | 随生成物交付的手写 C++ 库；生成代码经它访问 Node-API | Runtime Support Library |
| 宿主应用 | 把生成物与运行时支撑库编译进自己的原生库、并在运行期调用生成接口的应用 | — |
| 生成物 | 生成工具写出的全部文件：C++ 源文件与头文件、构建描述文件、元数据清单 | — |
| 登记句柄 | 事件订阅函数返回的对象；析构或传给对应的 `off_<事件>` 函数时注销订阅 | Registration Handle |
| 元数据清单 | 每个模块一份的 JSON 文件，记录符号、`since`、`permission`、`syscap`、`deprecated`、`useinstead` 与降级条目 | manifest |
| 基线文件 | 逐字节比对用的中间表示、映射计划或生成代码的副本 | golden file |
| 参考机器 | 度量生成耗时用的机器：8 物理核、16 GB 内存、固态硬盘 | — |

---

## 12.2 Technical Terms and Abbreviations

| Term / Acronym | Expanded Form | Definition |
|----------------|--------------|-----------|
| ArkTS | — | HarmonyOS 的应用开发语言，在 TypeScript 的基础上加入了约束。本文档中指 SDK 提供的 ArkTS API |
| ArkUI | — | HarmonyOS 的 UI 框架。其组件在声明文件中以 `struct` 声明 |
| Node-API | — | OpenHarmony 上 ArkTS 与 C/C++ 交互的接口，由 Node.js 的 Node-API 扩展而来。头文件为 `napi/native_api.h`，链接 `libace_napi.z.so` |
| JSVM-API | — | OpenHarmony 上 JS 与 C/C++ 交互的另一组接口。文档写明它不支持 ArkTS，本系统不使用 |
| `napi_env` | — | 表示一个 ArkTS 运行时环境（上下文环境）的不透明指针，多数 Node-API 接口的第一个参数 |
| `napi_value` | — | 表示一个 ArkTS 值的句柄，只在句柄作用域内有效 |
| `napi_ref` | — | 对 ArkTS 值的引用。引用计数为 0 时是弱引用，大于 0 时是强引用；强引用阻止垃圾回收 |
| 环境线程 | Env thread | 创建某个 `napi_env` 的线程，即该环境中唯一可以调用 Node-API 的线程。应用主线程与 Worker 线程各自是一个环境线程 |
| 句柄作用域 | Handle scope | 控制 `napi_value` 生存期的范围，以 `napi_open_handle_scope` 与 `napi_close_handle_scope` 界定 |
| 线程安全函数 | Thread-safe function | 以 `napi_create_threadsafe_function` 创建的对象，使其他线程可以向环境线程投递回调 |
| `napi_load_module_with_info` | — | 按模块名或路径加载模块的扩展接口，自 API 12 起提供；第二个参数为 `bundleName/moduleName` |
| `napi_create_ark_runtime` | — | 在当前线程创建 ArkTS 运行时环境的扩展接口，自 API 12 起提供；每进程最多 64 个 |
| `AsyncCallback<T>` | — | ArkTS API 中以回调形式返回结果的参数类型，首参为 `BusinessError` |
| `Callback<T>` | — | ArkTS API 中普通的回调参数类型 |
| `BusinessError` | — | ArkTS API 抛出的错误对象，含 `code` 与 `message`。401 表示参数检查失败 |
| JSDoc 标签 | — | 声明文件注释中以 `@` 开头的标记，如 `@since`、`@syscap`、`@permission`、`@deprecated`、`@useinstead`、`@throws` |
| syscap | SystemCapability | 系统能力。不同设备支持的系统能力集不同 |
| `.d.ets` | — | ArkTS 声明文件的扩展名，可以包含 ArkTS 特有语法 |
| HLE | HyperlangExtension | `Cangjie/cangjie_tools` 中的参考实现：读 ArkTS 声明文件，生成仓颉封装层代码 |
| dts2cpp | — | `openharmony/napi_generator` 中的工具：读 `.d.ts`，生成供 ArkTS 调用 C++ 的 N-API 框架代码。方向与本系统相反 |
| ark_interop | — | 仓颉与 ArkTS 之间的互操作库，HLE 的运行时依赖 |
| cjbind | — | 仓颉的绑定生成器：读 C 头文件，生成仓颉的 `foreign` 绑定 |
| NDK | Native Development Kit | OpenHarmony 的原生开发工具链，含 clang 与 C++ 标准库 |
| CMake、GN | — | 构建描述文件的格式。DevEco 的原生工程使用 CMake；系统侧仓库使用 GN |
| ABI | Application Binary Interface | 二进制接口。本文档中"C ABI"指只含 C 类型的接口头文件，供其他语言的绑定生成器使用 |
| CI | Continuous Integration | 持续集成。本文档中指在 SDK 更新后运行生成工具并比对基线的流水线任务 |
| UTF-8、ASCII、BOM、LF | — | 文件的字符编码与换行形式。中间表示与生成物都是不带 BOM 的 UTF-8、LF 换行；生成的字符串字面量只含 ASCII 字符 |
| LEAN、ESSENTIAL、THOROUGH | — | arc42-toolkit 定义的三档详细程度，依次递增。本文档集为 ESSENTIAL |
| IF-xx、QS-xx、RISK-xx、DEBT-xx | — | 本文档集的标识前缀：接口、质量场景、风险、技术债 |
| RAII | Resource Acquisition Is Initialization | 以对象的构造与析构管理资源生命周期的做法 |
| SHA-256 | — | 一种哈希函数。本系统用它比对输出目录、给中间表示缓存定键 |
| arc42 | — | 架构文档模板，共 12 章。本文档集按它组织 |
| C4 模型 | — | 上下文、容器、组件、代码四级架构图模型。本文档集的图按它绘制 |
| PlantUML | — | 绘图工具。本文档集的图以它的文本形式保存 |
| ADR | Architecture Decision Record | 架构决策记录，见第 9 章 |
| Q42 | — | 质量属性模型，以 `#suitable`、`#reliable` 等标签表示质量属性。本文档集使用其中 5 个 |

---

## 12.3 Ambiguous Terms

*这些术语在不同上下文中含义不同。下表是本文档集中的权威定义。*

| Term | Meaning in This System | NOT to Be Confused With |
|------|------------------------|--------------------------|
| 模块 | 一个声明文件对应的 ArkTS 模块，或它对应的生成物 | `napi_load_module_with_info` 参数中的 `moduleName`（宿主应用的模块名）；CMake 或 GN 中的构建目标；npm 包 |
| 上下文 | ArkTS 的 `Context` 对象（应用上下文）；或"上下文与范围"这一章 | 上下文环境（`napi_env` 对应的运行时环境） |
| 环境 | 环境线程所属的 ArkTS 运行时环境 | 开发机、持续集成节点、目标设备这三种运行位置 |
| 线程 | 环境线程 | 进程主线程（应用的主线程只是一个环境线程）；前端的工作线程池；后端的生成线程 |
| 句柄 | 对象句柄包装类对 ArkTS 对象的持有关系；句柄作用域中的 `napi_value` | 登记句柄（事件订阅的返回值） |
| 回调 | 使用者传入生成接口的 C++ 回调 | 运行时支撑库挂到 Promise 上的 ArkTS 回调函数；ArkTS API 的 `Callback<T>` 参数 |
| 前端、后端 | 生成工具的前端（Node.js 侧）与后端（C++ 原生进程） | 应用的界面端与服务端 |
| 生成器 | Code Generator 这个构建块 | 整个生成工具 |
| 输出 | 生成物与报告所在的目录，或生成物本身 | 标准输出 |
| 降级 | 一条声明或类型被映射为 `ark::Value` 或不生成并登记 | 整个文件被跳过（文件级失败） |

---

## 12.4 Translations

正文以中文书写，构建块名称、诊断代码与标识保留英文。对照如下。

| English Term | 中文 |
|-------------|------|
| Building Block | 构建块 |
| Command-Line Driver | 命令行入口 |
| Declaration Front-End | 前端、声明前端 |
| Corpus Linker | 语料链接器 |
| Type Mapper | 类型映射器 |
| Code Generator | 代码生成器 |
| Runtime Support Library | 运行时支撑库 |
| Report Generator | 报告生成器 |
| Program Loader | 程序加载器 |
| Declaration Visitor | 声明遍历器 |
| Type Serializer | 类型序列化器 |
| JSDoc Extractor | JSDoc 标签提取器 |
| IR Writer | 中间表示写出器 |
| Header Emitter | 头文件输出器 |
| Impl Emitter | 实现文件输出器 |
| C ABI Emitter | C 接口输出器 |
| Build Emitter | 构建描述输出器 |
| Manifest Emitter | 元数据清单输出器 |
| Text Sanitizer | 文本转义器 |
| Env & Dispatcher | 环境与调度器 |
| Module Loader | 模块加载器 |
| Value & Conversion | 值与转换器 |
| Object Wrapper | 对象包装器 |
| Async Bridge | 异步桥 |
| Event Registry | 事件登记表 |
| Error Mapping | 错误映射 |
| Standalone Runtime | 独立运行时 |
| Intermediate Representation (IR) | 中间表示 |
| Mapping Plan | 映射计划 |
| Export Reachability | 导出可达性 |
| Data Struct | 数据结构体 |
| Object Handle Wrapper | 对象句柄包装类 |
| Registration Handle | 登记句柄 |
| Generated Code | 生成物 |
| Degrade | 降级 |
| Env Thread | 环境线程 |
| Type-support Declaration File | 类型支撑文件 |
| Manifest | 元数据清单 |
| Baseline | 基线文件 |
