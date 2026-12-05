# 参考实现：HLE（hyperlangExtension）

来源 S1：`Cangjie/cangjie_tools` 仓库 `hyperlangExtension` 目录，提交 `967ee19f23d0`，<https://gitcode.com/Cangjie/cangjie_tools/tree/main/hyperlangExtension>。源文件头部标注许可为 Apache-2.0 with Runtime Library Exception。

## 1. 定义

`doc/user_guide_zh.md` 原文：

> `HLE (HyperlangExtension)` 是一个仓颉调用ArkTS或者C语言的互操作代码模板自动生成工具。
> 该工具的输入是ArkTS或者C语言的接口声明文件，例如后缀.d.ts，.d.ets或者.h结尾的文件，输出为cj文件，其中存放生成的互操作代码。如果生成的是ArkTS到仓颉的胶水层代码，工具也会输出包含ArkTS文件的所有信息的json文件。

`doc/developer_guide_zh.md` 说明：DevEco Studio 提供两个工具，一个是通过 `@Interop` 宏展开、生成 ArkTS 调用仓颉代码与 ArkTS 侧接口文件的 Bindings generator，另一个是仓颉调用 ArkTS 的 Bindings generator（即 HLE）。

## 2. 命令行参数（`doc/user_guide_zh.md`）

| 参数 | 含义 | 必选 / 可选 |
|---|---|---|
| `-i` | d.ts、d.ets 或 .h 文件输入的绝对路径 | 可选，与 `-d` 二选一或两者同时存在 |
| `-r` | typescript 编译器的绝对路径 | 必选 |
| `-d` | 输入文件所在文件夹的绝对路径 | 可选，与 `-i` 二选一或两者同时存在 |
| `-o` | 输出保存互操作代码的目录 | 可选，缺省为当前目录 |
| `-j` | 分析 d.ts 或 d.ets 文件的脚本路径 | 可选 |
| `--module-name` | 自定义生成的仓颉包名 | 可选 |
| `--lib` | 生成三方库代码 | 可选 |
| `-c` | 生成 C 到仓颉的绑定代码 | 可选 |
| `-b` | 指定 cjbind 二进制的路径 | 可选 |
| `--clang-args` | 直接传递给 clang 的参数，可用 `-I` 指定头文件搜索路径 | 可选 |
| `--no-detect-include-path` | 禁用自动 include 路径检测 | 可选 |
| `--help` | 帮助选项 | 可选 |

`doc/user_guide_zh.md` 注明：Windows 环境下文件目录不支持符号 `\`，仅支持 `/`。

## 3. 目录与依赖

| 目录 / 文件 | 内容 |
|---|---|
| `build/build.py` | 构建脚本，提供 `build`（`debug` / `release`，支持 Linux 交叉编译 `windows-x86_64`）、`install`、`clean` |
| `doc/` | 用户指南、开发指南 |
| `src/main.cj` | 命令行解析、文件收集、调用解析器、驱动生成 |
| `src/entry/hle.cj` | 生成文件的组织（`A2CJ` 类） |
| `src/dtsparser/analysis.js` | 基于 TypeScript 编译器 API 的声明文件解析器 |
| `src/dtsparser/download-binary.js` | 下载 cjbind 二进制 |
| `src/dtsparser/package.json` | 依赖 `typescript@4.9.5`、`https-proxy-agent@7.0.6` |
| `src/tool/*.cj` | 类型模型、类型转换、方法 / 对象 / 枚举转换、运行时辅助代码生成 |
| `tests/` | 测试用例与期望输出 |

`doc/developer_guide_zh.md` 列出的依赖部件：`cangjie_compiler`（提供编译构建 HLE 的能力）、`cangjie_stdx`（提供 JSON 库解析能力，HLE 使用 JSON 作为中间解析语言）。运行依赖 Node.js，版本建议 v18.14.1 及以上；构建依赖 OpenHarmony SDK 与配套的 `cangjie stdx` 二进制库、python3。

## 4. 处理流程

`doc/developer_guide_zh.md` 给出的四个步骤：工具参数解析 → ArkTS 语言接口解析 → 接口抽象描述生成 → 代码生成。

`src/main.cj` 中的对应实现：

1. 递归收集输入目录下全部 `.d.ts` / `.d.ets` 文件，每个文件由独立任务（`spawn`）处理。
2. 对每个文件执行 `node <analysis.js> <输入文件> <json 输出目录> <typescript 路径> <文件名前缀>`。
3. JSON 输出位于 `<输出目录>/json/arkts/`，文件名由前缀与输入文件名组成；不同子目录下的同名文件靠前缀区分。
4. 用 `stdx.encoding.json` 读入 JSON，深度优先遍历（`dfs`）填充 `GlobalConfig`；遍历时用名字栈记录命名空间层级，层级路径以下划线连接。
5. 以 `TreeMap` 按模块名排序保证输出顺序确定，收集父类属性与方法后，由 `A2CJ.transfer()` 生成仓颉文件。

`parseFile` 中的命名规则：输入文件名以 `@ohos.` 开头时去掉该前缀得到模块名并置 `isOhos`；以 `@hms.` 开头时去掉该前缀；其他情况取文件名本身。第三方库模式下，若文件名与 `oh-package.json5` 的 `types` / `typings` 字段指定的入口文件不同，包名带上文件名后缀。

## 5. 中间表示（`analysis.js`）

顶层结构：`{ type, info, method, class, interface, struct, enum, variable, module, import, symbols, exports }`。命名空间、类、接口的每个节点自身也是一个同样的结构，并以 `info` 字段承载自身信息。

| `info` 所属 | 字段 |
|---|---|
| 函数、方法 | `name`、`param`（参数原文列表）、`return`、`modifier`、`isConstructor`、`parameters`（`name` / `type` / `optional`）、`returnTypeNode`、`typeParameters`、`comment` |
| 类、接口 | `name`、`modifier`、`father`、`typeParameters`、`comment` |
| 枚举 | `name`、`item-value`、`modifier`、`comment` |
| 类型别名 | `name`、`type`、`typeNode`、`comment` |
| 属性、变量 | `name`、`value`、`type`、`typeNode`、`inferredType`、`modifier`、`isOptional`、`comment` |
| 命名空间 | `name`、`comment` |
| 导入 | `name`（导入语句原文）、`comment` |

`symbols` 记录枚举符号及其取值类别：`enum`、`enum-numeric`、`enum-string`。`exports` 记录 `export { a as b }` 形式的别名，并在解析结束时回填到对应声明的 `name`。

类型节点序列化为 S 表达式，写入 `typeNode` / `returnTypeNode`：

| TypeScript 类型节点 | S 表达式 |
|---|---|
| `number` `string` `boolean` `bigint` `object` `symbol` `void` `undefined` `any` `unknown` `never` | `(number)` 等同名形式 |
| 类型引用 | `(ref 名称 类型实参…)`，限定名中的点保留 |
| 字面量类型 | `(StringLiteral "文本")`、`(NumericLiteral 数值)`、`(null)` |
| 函数类型 | `(function (类型参数…) 返回类型 (parameter 名 类型 [optional])…)` |
| 数组、元组、可选、联合、交叉 | `(array T)`、`(tuple T…)`、`(optional T)`、`(union T…)`、`(intersection T…)` |
| 类型字面量 | `(literal (prop 名 类型 [optional]) (index 键类型 值类型) (call …))` |
| 其他 | `(unsupported <SyntaxKind 名称>)` |

`serializeType` 有专门分支的种类：`NumberKeyword`、`StringKeyword`、`BooleanKeyword`、`BigIntKeyword`、`ObjectKeyword`、`SymbolKeyword`、`VoidKeyword`、`UndefinedKeyword`、`AnyKeyword`、`UnknownKeyword`、`NeverKeyword`、`TypeReference`、`LiteralType`、`FunctionType`、`ArrayType`、`OptionalType`、`UnionType`、`IntersectionType`、`ParenthesizedType`、`TupleType`、`TypeLiteral`。源码注释把 `MappedType`、`IndexedAccessType`、`TypeOperator`、`ImportType` 列在不支持项下；类型字面量中的方法签名带 TODO，未支持。

其他解析行为：

- 带 `private` 修饰符的成员被跳过。
- 函数的必选参数先于可选参数写入 `param` 列表。
- 返回类型文本中的 `string` 被替换为 `String`，`Readonly<T>` 被替换为 `T`；`this` 类型取所在类的符号名。
- 只处理 `ts.createProgram` 的根文件，即命令行给出的那个文件。
- `populateJsDoc` 是空函数，JSDoc 标签不进入中间表示；注释原文保存在 `comment` 字段。
- 版权头注释被从 `comment` 中去除。

## 6. 类型模型与类型映射（`ts_type.cj`、`type_conversion.cj`、`common.cj`）

`TsType` 枚举：`TsTypeRef`（带与不带泛型实参两种）、`TsUnion`、`TsIntersection`、`TsTuple`、`TsFunction`、`TsArray`、`TsOptional`、`TsNumber`、`TsString`、`TsBoolean`、`TsBigInt`、`TsSymbol`、`TsStringLiteral`、`TsNumberLiteral`、`TsTypeLiteral`、`TsRawObjectType`、`TsUnknown`、`TsAny`、`TsUndefined`、`TsNull`、`TsVoid`、`TsNever`、`TsUnsupportedType`。`TsType.fromSExp` 由 `TypeParser` 解析 S 表达式。

`toCJType` 的映射：

| TypeScript 类型 | 仓颉类型 |
|---|---|
| `number` | `Float64` |
| `string` | `String` |
| `boolean` | `Bool` |
| `void` | `Unit` |
| `bigint` | `BigInt` |
| `any` | `JSValue`，附 `/* FIXME */` 注释 |
| 函数类型 | `(参数…) -> 返回类型` |
| `Array<T>` | `Array<T>` |
| 可选类型；`T \| null`；`T \| undefined` | `Option<T>` |
| 元组 | 仓颉元组类型 |
| 含两个及以上非空成员的联合类型 | `JSValue`，附 `/* FIXME */` 注释 |
| 用户自定义类型引用 | 同名类型，泛型实参随附 |
| 其他类型引用；`Promise<T>` | `JSValue`，附 `/* FIXME */` 注释 |

`normalize` 在映射前做的替换：`common.UIAbilityContext` → `UIAbilityContext`、`common.Context` → `Context`、`Record` → `HashMap`、`Uint8Array` 与 `ArrayBuffer` → `Array<UInt8>`、`Float32Array` → `Array<Float32>`。

值转换由 `toJSValue` / `fromJSValue` 生成的表达式完成，涉及 `JSContext`、`JSValue`（来自 `ohos.ark_interop`）与辅助函数 `toJSArray`、`fromJSArray`、`hashmap2Record`、`record2Hashmap`、`asyncCallbackWrapper`、`checkThreadAndCall`。`genFunction` 把 JS 函数值包装为仓颉函数类型，调用时经 `fun.asFunction().call([...])`。

联合类型另有一条路径：`UnionType.genTokens()` 为联合类型生成仓颉 `enum`，每个成员携带其类型的值，并提供 `toJSValue` 与 `fromJSValue`；`nativeTypeMap` 列出可直接识别的成员种类：`null`、`undefined`、`number`、`string`、`boolean`、`bigint`、`Uint8Array`、`Int8Array` … `Float64Array` 共 9 种 TypedArray。

## 7. 生成模式（`hle.cj`、`trans_method.cj`、`trans_object.cj`、`util.cj`）

输出文件：`<输出目录>/cj/<模块>/src/<文件名>.cj`（三方库模式为 `<输出目录>/<文件名>.cj`），以及同目录的 `ark_api_call_async.cj`、`business_exception.cj`、`callback_manager.cj`。文件名由模块名按驼峰转下划线得到。`create_build_gn.cj` 生成 `ohos_cj_library` 形式的 BUILD.gn，`cj_deps` 列出 `ohos.base`、`ohos.hilog`、`ohos.ark_interop`、`ohos.ark_interop_helper`、`ohos.ability`。

生成代码的 `import`：非三方库模式带 `import tpc.*`；始终带 `ohos.ark_interop.*`、`ohos.ark_interop_helper.*`、`ohos.base.*`；出现 bigint 时带 `std.math.numeric.*`；出现 Context 类型时带 `tpc.AbilityKit.common`；出现 Record 类型时带 `std.collection.HashMap`。源文件中的导入语句以注释形式输出，并附 `FIXME: Import details need to be verified and rewritten by user.`。

| 声明形态 | 生成结果 |
|---|---|
| 普通函数、静态方法 | 调用 `ohosGlobalApiCall` 或 `hmsGlobalApiCall`（按 `isOhos` 选择），静态方法先以 `getClassConstructorObj(模块, 类名)` 取得构造对象 |
| 实例方法 | 调用 `jsObjApiCall`，第一个参数为持有的 `arkts_object` |
| 返回 `Promise` 的函数 | 生成带 `callback: AsyncCallback<T>` 参数的函数，内部调用 `*ApiCallPromise`；同一名字下存在参数列表为该 Promise 版参数列表前缀的非 Promise 重载、且 Promise 版参数多于 1 个时，不为 Promise 版生成函数 |
| 含 `AsyncCallback<T>` 参数的函数 | 以 `asyncCallbackWrapper` 包装回调后传入 |
| 名为 `on` / `off`、参数不少于 2 个的非静态方法 | `on` 经 `callbackManager.put` 登记 JS 回调，同一键下已有同一回调对象时直接返回；`off` 经 `callbackManager.findCallbackObject(…, remove: true)` 查找，找不到时抛 `BusinessException(401, "Callback does not exist.")` |
| 构造函数 | 经 `getClassConstructorObj` 取得构造对象后调用 `new(参数数组)` |
| 含方法的接口、类 | 生成仓颉 `class`，持有 `arkts_object: JSObject`；属性读写转发到 `arkts_object[属性名]`；提供 `toJSValue` / `fromJSValue` |
| 只含属性的接口、匿名类型字面量 | 生成带字段的仓颉 `class`，`toJSValue` 逐字段构造 JS 对象，`fromJSValue` 逐字段读取；匿名类型的类名形如 `AutoGenType<N>In<文件名>` |
| 继承 | 子类构造时调用 `super(...)`；父类持有 `arkts_object` 时原样传递，父类为纯属性接口时按属性读取后传递 |
| 枚举 | 生成带 `get` / `parse` / `tryParse` / `toString` / `==` / `!=` 的仓颉 `enum`；字符串枚举以 `String` 为底层值，其余以 `Int32` 为底层值 |
| 联合类型参数 | `splitUnionParams` 按成员拆成多个重载（`T \| null`、`T \| undefined`、`T \| void` 形式不拆） |

注释中含 `@systemapi` 的 API 以注释形式输出，标注 `this is systemapi`；含 `@deprecated` 的 API 以注释形式输出，标注 `this api is deprecated`。

## 8. 标识符与注释处理

- `cangjieKeyword` 列出仓颉关键字，`checkCangjieKeyword` 对同名标识符做转义。
- `dedupFuncName` / `dedupVarName` 处理重名。
- `@default` 值从属性注释中提取；未加引号且含块注释定界符（`/*` 或 `*/`）的值被丢弃并打印警告（`isSafeDefaultValue`）。
- 无初始化表达的变量以 `0/* FIXME: Initialization is required */` 作为值。
- 生成文件带版权头与免责声明注释块（`disclaimer`，注明 `This code was generated by HLE.`）。

## 9. 生成的运行时辅助代码（`create_ark_api_call_async.cj`、`create_business_exception.cj`、`create_callback_manager.cj`）

- `getMainContext()`：混合模式下取 `JSModule.registerModule` 回调给出的上下文；否则在主线程以 `Mutex` 保护创建 `JSRuntime` 并取其 `mainContext`，非主线程调用时经 `spawn (UIThread)` 切换后执行。
- `checkThreadAndCall<T>(ctx, f)`：`ctx.isInBindThread()` 为真时直接执行，否则经 `spawn (UIThread)` 执行并等待结果。
- `handleError`：把 JS 侧错误对象转换为 `BusinessException`，读取其 `code` 与 `message` 字段；`code` 为字符串时经 `Int32.tryParse`；无法识别时取 `JS_INTERNAL_ERROR = -1`。
- `jsGlobalApiCallPromise` / `jsObjApiCallPromise`：取返回值的 Promise，调用 `promise.then(onResolved, onRejected)`。
- `BusinessException` 继承 `Exception`，带 `code: Int32` 与 `getData<T>()`。通用错误码表：`201` 权限校验失败、`202` 非系统应用调用系统接口、`401` 参数错误、`801` 设备能力不支持。
- `CallbackManager<K, V>`：以 `ReentrantMutex` 保护的 `HashMap<K, ArrayList<(CallbackObject, V)>>`，提供 `put`、`isCallbackExist`、`clear`、`findCallbackObject`；`findCallbackObject` 以 `refEq` 比较回调对象。抽象类 `Callback0Argument` … `Callback4Argument`、`CallbackWithReturn`、`Callback1ArgumentWithReturn` … 继承 `CallbackObject`。
- `instanceof`：以 `Object.getPrototypeOf` 取构造函数的 `name` 比较，或以模块中的类做 `instanceOf`。

## 10. C 到仓颉模式（`main.cj`、`download-binary.js`）

`-c` 模式对每个 `.h` 文件执行 cjbind，固定参数为 `--auto-cstring --array-pointers-in-args --no-layout-test`，另带 `-p <包名> -o <输出.cj> <头文件> -- <clang 参数>`。cjbind 二进制的下载地址为 `Cangjie-TPC/cjbind` 的 `v0.3.7` 版本，覆盖 linux-x64、windows-x64、darwin-arm64。cjbind 的非零返回码作为 hle 的退出码。

## 11. 测试语料

| 目录 | 文件数 | 内容 |
|---|---|---|
| `tests/cases/*.d.ts`、`*.d.ets` | 36 | 语法特性用例：类、接口、枚举、命名空间、联合类型、泛型函数、异步函数、`.d.ets` 等 |
| `tests/cases/issue/` | 18 | 问题修复用例，其中 8 个为注释注入用例 |
| `tests/expected/my_module/` | 58 | ArkTS 输入的期望输出 `.cj` 文件 |
| `tests/c_cases/` | 17 | C 头文件输入 |
| `tests/expected/c_module/` | 17 | C 输入的期望输出 |

`tests/test.sh` 在 Linux 上以 `cjc` 把每个期望输出文件连同三个辅助文件编译为静态库，`--import-path` 指向 `$CANGJIE_HOME/../api/lib/linux_ohos_x86_64_cjnative/ohos`；`tests/test.py` 编译 `expected/c_module` 下的 `.cj` 文件。`doc/developer_guide_zh.md` 的测试说明要求执行者自行判断输出是否符合预期。
