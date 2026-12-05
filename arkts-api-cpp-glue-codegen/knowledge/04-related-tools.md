# 相关工具与库

## 1. napi_generator（S4）

仓库：`openharmony/napi_generator`，<https://github.com/openharmony/napi_generator>，提交 `42e6d8b204ff`。

`README_zh.md` 的工作目标表：

| 工具 | 版本 | 完成情况（原文） |
|---|---|---|
| NAPI 生成工具 | V1.4.1 | 可进行小规模的自动生成，基本功能集：可通过简单 dts 或 h 文件生成对应代码 |
| TS 生成工具（h2dts） | V1.0.0 | 提供命令行和 VSCode 及 IDE 插件，可将简单的 h 文件转换为 dts 文件 |
| Gn 生成工具（cmake2gn） | V1.0.0 | 在具备 cmake 编译的环境下能实现 gn 文件的自动生成 |
| Service 生成工具（h2sa） | V1.0.0 | 通过 h 文件生成 sa 服务框架代码 |
| API 平台依赖分析扫描工具 | V1.0.0 | 扫描三方库中包含 OpenHarmony 源码不包含的接口 |
| HCS 可视化工具、IDL 生成工具 | V1.0.0 | 见 `drivers_hdf_core` 对应目录 |

模块说明（`README_zh.md`）：

| 模块 | 输入 → 输出 |
|---|---|
| dts2cpp | 指定路径下的 ts 接口文件 → NAPI 框架代码、业务代码框架、GN 文件 |
| h2dts | C++ 头文件中的接口 → TypeScript 接口文件（`.d.ts`） |
| cmake2gn | `CMakeLists.txt` → BUILD.gn |
| h2sa | 定义远程方法的 `.h` 头文件 → Service 框架代码 |
| h2dtscpp | C++ 头文件 → `.d.ts`、NAPI 框架代码、自动化测试用例代码 |
| scan | 扫描三方库中 OpenHarmony 源码不包含的接口，输出 `result.xlsx` |

仓库 `src/` 目录：`cli`、`intellij_plugin`、`skills`、`tool`、`vscode_plugin` 五个子目录；`src/cli/` 下有 `cmake2gn`、`dts2cpp`、`dts2ets`、`h2dts`、`h2dtscpp`、`h2hdf`、`h2sa`。

dts2cpp（`src/cli/dts2cpp/dts2cpp_README_ZH.md`、`docs/usage/INSTRUCTION_ZH.md`）：

- 约束：系统建议 Ubuntu 20.04 或 Windows 10；依赖 VS Code 1.62.0；在 `src/cli/dts2cpp/src` 下 `npm i typescript`。
- 命令：`node cmd_gen.js -f @ohos.napitest.d.ts -o out`。
- 参数：`-f` 待转换的 `.d.ts` 文件（多个文件以逗号分隔）；`-d` 转换文件夹中所有 `.d.ts`；`-i` 待转换文件引用非 `basic.d.ts` 的 ts 文件时打开，默认 false；`-o` 输出路径，默认当前目录；`-n` 指定 `number` 类型对应的类型，默认 `uint32_t`；`-s` 指定粘合工具代码和业务代码的配置文件。
- 输出文件：`binding.gyp`、`BUILD.gn`、`napi_gen.log`、`napitest.cpp`、`napitest.h`、`napitest_middle.h`、`napitest_middle.cpp`、`test.sh`、`tool_utility.cpp`、`tool_utility.h`。
- 预检查：`.d.ts` 存在语法错误时，命令行打印带行号与列号的错误信息。
- 三种入口：可执行程序、VS Code 插件、DevEco Studio 上使用的 IntelliJ 插件。
- 回调约定：`registerXXX` / `unRegisterXXX` 成对使用，参数为回调函数；`addXXX` / `removeXXX` 成对使用，参数为含 `onXXX` 方法的 class 对象。

## 2. 仓颉-ArkTS 互操作库 ark_interop（S5、S8）

仓库：`openharmony/arkcompiler_cangjie_ark_interop`，提交 `2c110ddda855`。`README_zh.md` 标题为"仓颉-ArkTS互操作（Beta特性）"，写明当前开放的接口仅支持 standard 设备。

`README_zh.md` 的分层：

| 层 / 部件 | 文档陈述 |
|---|---|
| 互操作库（ark_interop） | 开发者通过调用互操作提供的 API，实现跨语言参数传递、函数调用等能力 |
| JSRuntime | 用于表示 ArkTS 运行时实例，每个 ArkTS 运行时对应一个 JSRuntime 实例 |
| JSContext | 与一个 JSRuntime 关联的执行上下文，保存全局对象，提供模块加载、JSValue 访问方法 |
| JSModule | 表示一个 ArkTS 模块；可把已加载的模块转换为 JSObject，也可创建新模块并向其注册方法 |
| JSCallInfo | ArkTS 调用仓颉方法时的调用信息，用于获取参数数量和参数列表 |
| JSValue | 表示一个 ArkTS 的对象；仓颉侧取值时需用 JSValue 提供的方法转换为具体类型的实例 |
| 互操作宏（ark_interop_macro） | 用宏标注需要被 ArkTS 代码调用的仓颉接口，自动生成互操作"胶水"代码及 ArkTS 接口声明 |
| 互操作工具函数（ark_interop_helper） | 便于编写仓颉-ArkTS 互操作代码的工具函数 |
| 通用异常接口 | 通用异常类 `BusinessException` |
| 跨语言回调接口 | 用于跨语言函数回调参数的工具类 |

`README_zh.md` 对框架层的陈述：

- 模块加载：提供在 ArkTS 侧加载仓颉模块的能力。
- 运行时管理：提供创建 ArkTS 运行时的能力。
- 跨语言函数调用：仓颉调用 ArkTS 场景通过 C 语言互操作 ArkTS 运行时接口实现调用 ArkTS 函数；ArkTS 调用仓颉场景通过互操作接口注册仓颉函数到 ArkTS 运行时。
- 跨语言类型转换：主要类型有 JSUndefined、JSNull、JSBoolean、JSNumber、JSString、JSObject、JSArray、JSFunction、JSBigInt 等。
- 跨语言异常处理：ArkTS 未捕获异常转换成仓颉异常传播到仓颉侧；仓颉未捕获异常转换成 JS 异常传播到 ArkTS 侧。
- 跨语言引用管理：在仓颉侧用仓颉对象映射 ArkTS 运行时对象，保证跨语言调用时对象不被垃圾回收。
- 跨语言线程协同：仓颉与 ArkTS 互操作逻辑要求运行在 ArkTS 运行时绑定的系统线程上，互操作库提供切换到 ArkTS 线程执行的能力。

依赖部件：`ability_runtime`（提供加载动态库的能力）、`napi`（提供调用 ArkTS 虚拟机接口的能力，通过 C 语言互操作调用 napi 提供的接口完成互操作功能）。

使用场景（`README_zh.md`）：场景一，ArkTS 开发时调用仓颉代码模块；场景二，仓颉开发时调用 ArkTS 库。声明式互操作宏：以 `@Interop[ArkTS]` 标注仓颉代码中需要导出给 ArkTS 使用的函数或类型，在编译阶段自动生成互操作"胶水层"代码及 ArkTS 接口声明。

本机仓颉 SDK（S8）：`<CANGJIE_SDK>/26.0.0/cangjie/api/lib/linux_ohos_{aarch64,x86_64}_cjnative/ohos/` 下存在 `ohos.ark_interop.cjo`、`ohos.ark_interop_helper.cjo`、`libohos.ark_interop.so`、`libohos.ark_interop_helper.so`；`api/macro/ohos/` 下存在 `ohos.ark_interop_macro.cjo` 与 `lib-macro_ohos.ark_interop_macro.dll`。`ohos.ark_interop.cjo` 中出现的类型与函数名包括：`JSValue`、`JSContext`、`JSRuntime`、`JSModule`、`JSCallInfo`、`JSObject`、`JSFunction`、`JSPromise`、`JSArray`、`JSArrayBuffer`、`JSBigInt`、`JSBoolean`、`JSNumber`、`JSString`、`JSSymbol`、`JSNull`、`JSUndefined`、`JSInteropType`、`JSKeyable`、`JSType`、`toJSValue`、`fromJSValue`、`callMethod`、`asPromise`、`registerModule`、`isInBindThread`。

## 3. cjbind（S6）

仓库：`Cangjie-TPC/cjbind`，<https://gitcode.com/Cangjie-TPC/cjbind>，提交 `0805bbe3be61`，许可证 MIT。

`README.md` 定义：自动生成仓颉到 C 库的 FFI 绑定代码。用法：`cjbind <OPTIONS> <HEADER> -- <CLANG_ARGS>`，`<HEADER>` 为 C 头文件路径，`<CLANG_ARGS>` 直接传递给 clang。

与输出形态相关的选项（`README.md` 参数列表）：

| 选项 | 含义 |
|---|---|
| `--no-enum-prefix` | 生成枚举时不使用枚举名称作为枚举值的前缀 |
| `--no-comment` | 不生成代码中的注释 |
| `--no-layout-test` | 不生成布局测试代码 |
| `--make-func-wrapper` | 生成 foreign 函数包装器以允许包外调用 |
| `--wrap-static-fns` | 为 `static` / `static inline` 函数生成可编译的 C/C++ 外部桥接函数 |
| `--auto-cstring` | 把 `char*` 映射为 `CString` 而不是 `CPointer<UInt8>` |
| `--array-pointers-in-args` | 把数组 `T arr[size]` 转换为 `VArray<T, $size>` |
| `--make-cjstring` | 把字符串常量生成为 `String` |
| `--default-enum-style <STYLE>` | 枚举生成风格：`consts`（默认）或 `newtype` |
| `--default-alias-style <STYLE>` | 别名生成风格：`type_alias`（默认）、`new_type`、`new_type_deref` |

仓库目录：`cjbind`、`cjbind_cli`、`cjbind_token`、`cjbind_test`、`lib`、`scripts`。
