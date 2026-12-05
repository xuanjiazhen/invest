# C/C++ 与 ArkTS 的交互接口：Node-API

来源 S2（本机 SDK 头文件）、S3（`openharmony/docs` 的 N-API 指南）。

## 1. 定位（S3 `napi/napi-introduction.md`）

原文要点：

- OpenHarmony Node-API 基于 Node.js 18.x LTS 的 Node-API 规范扩展开发，为开发者提供 ArkTS/JS 与 C/C++ 模块之间的交互能力。
- 组成：Native Module、Node-API、ModuleManager、ScopeManager、ReferenceManager、NativeEngine（ArkTS 引擎抽象层）、ArkCompiler ArkTS Runtime。
- 交互流程分两步：初始化阶段，ArkTS 侧 `import` 一个 Native 模块时由 ModuleManager 加载模块及其依赖，首次加载时触发模块注册，把模块定义的方法属性挂载到 `exports` 对象上；调用阶段，ArkTS 侧调用方法时，引擎找到并调用对应的 C/C++ 方法。

S3 `napi/jsvm-introduction.md` 原文：JSVM-API 是 C 语言接口，遵循 C99 标准，是并发不安全接口；"JSVM-API仅支持JS与C/C++的交互，如果需要实现ArkTS与C/C++的交互，请参考[Node-API简介]"。

## 2. SDK 中的头文件（S2）

路径：`openharmony/native/sysroot/usr/include/`。

| 头文件 | 行数 | 以 `NAPI_EXTERN` 开头的函数声明数 | 包含关系 |
|---|---|---|---|
| `napi/native_api.h` | 3,190 | 188 | 包含 `common.h`、`node_api.h` |
| `js_native_api.h` | 561 | 115 | 包含 `js_native_api_types.h` |
| `node_api.h` | 289 | 31 | 包含 `js_native_api.h`、`node_api_types.h` |
| `ark_runtime/jsvm.h` | 4,094 | — | JSVM-API，包含 `jsvm_types.h` |

指南示例代码的头文件包含写法为 `#include "napi/native_api.h"`，CMake 链接写法为 `target_link_libraries(entry PUBLIC libace_napi.z.so libhilog_ndk.z.so)`。

## 3. 头文件中的扩展接口与 `@since`（S2 `napi/native_api.h`）

头文件注释中的 `@since` 取值为 API 版本号。

| 接口 / 类型 | `@since` | 头文件注释要点 |
|---|---|---|
| `napi_load_module(env, path, result)` | 11 | Loads an .abc file as a module. This API returns the namespace of the module. |
| `napi_load_module_with_info(env, path, module_info, result)` | 12 | The module is loaded through the NAPI. By default, the default object is exported from the module. |
| `napi_create_ark_runtime(env*)` / `napi_destroy_ark_runtime(env*)` | 12 | Create / Destroy the ark runtime. |
| `napi_run_event_loop(env, mode)` / `napi_stop_event_loop(env)` | 12 | Run the event loop by the given env and running mode in current thread；Stop the event loop in current thread. |
| `napi_create_threadsafe_function`、`napi_call_threadsafe_function`、`napi_release_threadsafe_function` | 10 | 线程安全函数的创建、调用、释放 |
| `napi_call_threadsafe_function_with_priority` | 12 | 带优先级调用线程安全函数 |
| `napi_create_promise`、`napi_resolve_deferred`、`napi_reject_deferred`、`napi_is_promise` | 10 | Promise 与 deferred |
| `napi_call_function`、`napi_new_instance`、`napi_create_function`、`napi_get_named_property`、`napi_typeof`、`napi_instanceof`、`napi_coerce_to_object` | 10 | 函数调用、实例创建、属性访问、类型判断 |
| `napi_wrap`、`napi_unwrap`、`napi_create_reference`、`napi_open_handle_scope`、`napi_open_escapable_handle_scope` | 10 | 对象关联、引用、作用域 |
| `napi_add_finalizer`、`napi_create_object_with_properties` | 11 | 终结回调、带属性对象创建 |
| `napi_create_error`、`napi_is_error`、`napi_is_exception_pending`、`napi_get_and_clear_last_exception`、`napi_module_register` | 10 | 错误与异常处理、模块注册 |
| `napi_create_arraybuffer`、`napi_create_typedarray`、`napi_get_typedarray_info`、`napi_create_dataview`、`napi_create_bigint_words`、`napi_get_value_bigint_words` | 10 | 二进制与 bigint 数据 |
| `napi_serialize` / `napi_deserialize` | 12 | 序列化 / 反序列化 |
| `napi_create_ark_context` / `napi_switch_ark_context` / `napi_destroy_ark_context` | 20 | 在当前线程创建、切换、销毁虚拟机上下文 |
| `napi_strong_ref` 类型、`napi_create_strong_reference` | 21 | Native strong reference of an ArkTS object |
| `napi_sendable_ref` 类型、`napi_finalize_callback` 类型 | 22 | sendable 对象的强引用、终结回调类型 |
| `napi_throw_business_error` | 23 | — |
| `napi_callsite_info` 类型 | 24 | Callsite info handle for caching inline cache (IC) information of property access |

`native_api.h` 中还有 `napi_define_sendable_class`、`napi_wrap_sendable`、`napi_create_sendable_arraybuffer`、`napi_create_strong_sendable_reference`、`napi_open_critical_scope`、`napi_get_property_with_callsite_info` 等接口声明。

## 4. 模块加载（S3 `napi/use-napi-load-module.md`、`napi/use-napi-load-module-with-info.md`）

`napi_load_module`：在主线程中进行模块加载，加载后可用 `napi_get_property` 获取模块导出的变量，用 `napi_get_named_property` 获取模块导出的函数。文档列出的使用限制：

- 禁止在非主线程当中使用该接口。
- 禁止在 Init 函数中使用该接口。
- 禁止在线程安全函数的回调函数当中进行文件路径的加载。
- 在信号函数中调用不安全，直接调用可能导致栈溢出。

`napi_load_module` 支持的场景：系统模块（`@ohos.*` 或 `@system.*`）；本地工程模块（ets 目录下文件中的模块，要求路径以 `ets` 开头；模块内文件路径，要求路径以 `moduleName` 开头；HAR 模块名；HSP 模块名）；远程包（远程 HAR 模块名；ohpm 包名）；模块 Native 库（`.so` 文件）。文档写明"建议使用 napi_load_module_with_info 来进行模块加载，该接口支持了更多的场景"。

`napi_load_module_with_info(env, path, module_info, result)`：`path` 为文件路径或模块名，`module_info` 为 `bundleName/moduleName` 的路径拼接。支持场景：模块内文件路径（路径以 `moduleName` 开头）、HAR 模块名、远程 HAR 模块名、ohpm 包名、API（`@ohos.*` 或 `@system.*`）、模块 Native 库。该接口可在 `napi_create_ark_runtime` 创建的运行时环境中使用。文档注意事项：

1. 加载一个模块名，实际的行为是加载该模块的入口文件，一般为 index.ets/ts。
2. 在 HAR 中加载另外一个 HAR 时，`module_info` 应为 HAP 的 moduleName 或 HSP 的 moduleName。
3. HAP/HSP 直接或间接使用的三方包中若用该接口加载其他模块 A，则 HAP/HSP 中也要添加 A 的依赖。
4. 在信号函数中调用不安全，直接调用可能导致栈溢出。

异常场景：模块加载中未找到文件或 `build-profile.json5` 配置错误时返回 `napi_generic_failure` 并打印报错日志；系统侧非预期行为导致模块无法加载时抛出 cppcrash。

指南示例的调用序列：`napi_load_module(env, "@ohos.hilog", &result)` → `napi_get_named_property(env, result, "info", &infoFn)` → `napi_create_string_utf8` / `napi_create_int32` 构造参数 → `napi_call_function(env, result, infoFn, 3, args, nullptr)`。

## 5. ArkTS 运行时环境（S3 `napi/use-napi-ark-runtime.md`）

通过 `napi_create_ark_runtime` 在新线程创建 ArkTS 基础运行时环境，并通过该环境加载 ArkTS 模块；使用结束后通过 `napi_destroy_ark_runtime` 销毁。约束：一个进程最多只能创建 64 个运行时环境。示例序列：`pthread_create` → `napi_create_ark_runtime(&env)` → `napi_open_handle_scope` → `napi_load_module_with_info(env, "entry/src/main/ets/pages/ObjectUtils", "com.example.myapplication/entry", &objUtils)` → `napi_get_named_property` / `napi_call_function` → `napi_close_handle_scope` → `napi_destroy_ark_runtime(&env)`。

## 6. 事件循环（S3 `napi/use-napi-event-loop.md`）

在自己创建的 ArkTS 运行环境中调用异步 ArkTS 接口时，用 `napi_run_event_loop` 与 `napi_stop_event_loop` 运行和停止事件循环。两种模式：

- `napi_event_mode_nowait`：尝试从事件队列取出一个任务并处理，完成后事件循环停止；队列中没有任务则立刻停止，线程不被阻塞。
- `napi_event_mode_default`：阻塞当前线程，持续从事件队列取任务并处理；可用 `napi_stop_event_loop` 停止。

示例代码在 Promise 的 resolved / rejected 回调中调用 `napi_stop_event_loop(env)`。

## 7. 线程安全（S3 `napi/use-napi-thread-safety.md`）

`napi_create_threadsafe_function` 用于创建线程安全的 JS 函数，可在多个线程之间共享和调用。文档列出的场景：异步计算、数据共享、多线程编程。示例用法：工作线程中 `napi_acquire_threadsafe_function` → `napi_call_threadsafe_function(tsfn, &data, napi_tsfn_nonblocking)` → `napi_release_threadsafe_function(tsfn, napi_tsfn_release)`；回调在 JS 线程执行，经 `napi_get_cb_info` 取得数据指针。文档另给出基于 Worker 与基于 Taskpool 的 C++ 子线程与 ArkTS 子线程交互场景。

## 8. 上下文环境（S3 `napi/use-napi-about-context.md`）

- 应用主线程即一个 ArkTS 线程，其中的上下文环境由系统管理；C/C++ 侧以 `napi_env` 表示上下文环境，每个上下文环境有独立的 globalThis 对象。
- `napi_create_ark_context` 在当前线程创建新的上下文环境，与线程原有上下文环境共用一个运行时虚拟机；需用 `napi_destroy_ark_context` 销毁，否则内存泄漏；线程原有的上下文环境不能被销毁。
- `napi_switch_ark_context` 切换到指定上下文环境。文档写明：从 C++/C 侧回到 ArkTS 侧时要主动调用 `napi_switch_ark_context` 切回对应上下文。
- 文档以表格列出支持多运行时上下文环境调用的 N-API 接口及是否主动切换上下文，其中 `napi_async_init`、`napi_make_callback`、`napi_create_buffer`、`napi_create_async_work`、`napi_create_threadsafe_function`、`napi_create_function`、`napi_create_error` 等会主动切换，`napi_call_threadsafe_function`、`napi_open_callback_scope`、`napi_typeof` 等不涉及主动切换。

## 9. Promise（S3 `napi/use-napi-method-promise.md`）

ArkTS 方法返回 Promise 时，示例做法：`napi_call_function(env, nullptr, argv[0], 0, nullptr, &promise)` 取得 Promise → `napi_get_named_property(env, promise, "then", &thenFunc)` → `napi_create_function` 创建 `onResolve` 与 `onReject` 两个回调 → `napi_call_function(env, promise, thenFunc, 2, thenArgv, nullptr)`。回调中用 `napi_get_cb_info` 取参数，rejected 分支用 `napi_coerce_to_string` 与 `napi_get_value_string_utf8` 读取错误信息。

## 10. 生命周期（S3 `napi/use-napi-life-cycle.md`）

- `napi_value` 的生命周期与它在 ArkTS 中对应值的生命周期相关；ArkTS 值被垃圾回收后，对应的 `napi_value` 不再有效。
- 作用域：`napi_open_handle_scope` / `napi_close_handle_scope` 管理句柄生命周期；文档写明接口仅支持单层嵌套的 scope 结构，scope 须按与打开相反的顺序关闭，native 方法中创建的所有 scope 必须在方法返回前关闭。
- 可逃逸作用域：`napi_open_escapable_handle_scope` / `napi_close_escapable_handle_scope`，用 `napi_escape_handle` 把对象返回到父作用域。
- `napi_ref`：引用计数为 0 时是弱引用，大于 0 时是强引用；强引用阻止垃圾回收，须手动管理引用计数与释放；文档写明弱引用的释放与 GC 回收 JS 对象并非同时发生，经弱引用取值可能得到空指针。
- 垃圾回收回调：`napi_add_finalizer`。
- 框架层在进入开发者编写的 native 函数前自动 open scope，函数结束后自动 close scope；接口映射表中登记的函数不需要手动管理作用域。
